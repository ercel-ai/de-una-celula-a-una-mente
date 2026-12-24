// La red de red.py con la vuelta atrás escrita a mano. Cada hilo procesa su propio puñado de
// dibujos.
// Las fichas de todos los dibujos van seguidas, sin relleno; cada dibujo empieza en posición par.
#pragma once
#include "nucleos.h"
#include <vector>
#include <string>
#include <algorithm>
#ifndef ANCHO
#  define ANCHO 192
#endif
#ifndef CAPAS
#  define CAPAS 6
#endif
constexpr int D = ANCHO, NL = CAPAS, DH = 32, NH = D / DH, ML = 3 * D, NC = 256, NF = 96, RX = 288,
              NB = 128, TX = 104, ST = 112;
constexpr float ISQ = 0.17677669529663687f;  // 1/raíz(32)

// --- tabla de parámetros. Las matrices marcadas tr se guardan traspuestas (entrada × salida) ---
struct Tens {
  std::string nom;
  int f, c;
  bool tr, muon;
  int r, cp;
  size_t o, n;
};
struct Tabla {
  std::vector<Tens> t;
  size_t tot = 0;
  int ENT, EC, NFG, HPW, HPB, HCW, HCB, EP, AXW, AXB, AYW, AYB, RXW, RXB, RYW, RYB, EX, MX, EQ, HQW,
      HQB;
  int T[NL], N1[NL], N2[NL], QKV[NL], O[NL], A[NL], B[NL];
  int mete(std::string n, int f, int c, bool tr = false, bool mu = false) {
    int r = tr ? c : f, cc = tr ? f : c, cp = cc == 257 ? RX : (cc + 15) & ~15;
    Tens x{n, f, c, tr, mu, r, cp, tot, (size_t)r * cp};
    x.n = (x.n + 63) & ~size_t(63);
    tot += x.n;
    t.push_back(x);
    return t.size() - 1;
  }
  Tabla() {
    ENT = mete("ent.weight", D, 99, true);
    EC = mete("ec.weight", NC, D);
    for (int l = 0; l < NL; l++) {
      std::string b = "bl." + std::to_string(l) + ".";
      T[l] = mete(b + "t", 1, 1);
      N1[l] = mete(b + "n1.g", 1, D);
      N2[l] = mete(b + "n2.g", 1, D);
      QKV[l] = mete(b + "qkv.weight", ML, D, true, true);
      O[l] = mete(b + "o.weight", D, D, false, true);
      A[l] = mete(b + "a.weight", ML, D, true, true);
      B[l] = mete(b + "b.weight", D, ML, false, true);
    }
    NFG = mete("nf.g", 1, D);
    HPW = mete("hp.weight", 3, D);
    HPB = mete("hp.bias", 1, 3);
    HCW = mete("hc.weight", NC, D, true);
    HCB = mete("hc.bias", 1, NC);
    EP = mete("ep.weight", 2, D);
    AXW = mete("ax.weight", 256, D, true);
    AXB = mete("ax.bias", 1, 256);
    AYW = mete("ay.weight", 256, D, true);
    AYB = mete("ay.bias", 1, 256);
    RXW = mete("rx.weight", 257, D, true);
    RXB = mete("rx.bias", 1, 257);
    RYW = mete("ry.weight", 257, D, true);
    RYB = mete("ry.bias", 1, 257);
    EX = mete("ex.weight", D, 16, true);
    MX = mete("mx.weight", D, D);
    EQ = mete("eq.weight", 4, D);
    HQW = mete("hq.weight", 1, D);
    HQB = mete("hq.bias", 1, 1);
  }
};
static const Tabla TB;

// --- constantes: frecuencias y giros ---
struct Fijos {
  alignas(64) float fr2[16];
  alignas(64) float C[160][16], S[160][16];
  alignas(64) float F[256][16];
  Fijos() {
    for (int k = 0; k < 8; k++) fr2[k] = fr2[k + 8] = float(M_PI / 256 * std::pow(2.0, k) * .5);
    for (int p = 0; p < 160; p++)
      for (int k = 0; k < 16; k++) {
        double a = p * std::pow(1000.0, -k / 16.0);
        C[p][k] = cos(a);
        S[p][k] = sin(a);
      }
    for (int v = 0; v < 256; v++)
      for (int k = 0; k < 8; k++) {
        double a = (v + .5) * (double)fr2[k];
        F[v][k] = sin(a);
        F[v][k + 8] = cos(a);
      }
  }
};
static const Fijos FJ;

// --- pesos en bf16 empaquetados: f para la ida (X·Wᵀ), v para la vuelta (dY·W) ---
struct Paq {
  bf *f = 0, *v = 0;
};
struct Paquetes {
  std::vector<Paq> q;
  float* E;  // E: tabla 256×D con ex(x siguiente)
  Paquetes() {
    q.resize(TB.t.size());
    E = reserva<float>(256 * D);
    for (size_t i = 0; i < q.size(); i++) {
      const Tens& t = TB.t[i];
      if (usa(i)) {
        q[i].f = reserva<bf>((size_t)t.r * t.cp + 4096);
        if ((int)i != TB.ENT) q[i].v = reserva<bf>((size_t)t.r * t.cp + 4096);
      }
    }
  }
  static bool usa(int i) {
    return TB.t[i].muon || i == TB.ENT || i == TB.HCW || i == TB.AXW || i == TB.AYW ||
           i == TB.RXW || i == TB.RYW || i == TB.MX;
  }
  void arma(int i, const float* p, bf* tmp) {
    const Tens& t = TB.t[i];
    p += t.o;
    if (i == TB.EX) {
      for (int v = 0; v < 256; v++)
        for (int j = 0; j < D; j += 16) {
          v16 a = _mm512_setzero_ps();
          for (int k = 0; k < 16; k++) a = _mm512_fmadd_ps(uno(FJ.F[v][k]), ld(p + k * D + j), a);
          st(E + v * D + j, a);
        }
    }
    if (!usa(i)) return;
    if (i == TB.ENT) {
      conv(p, tmp, (size_t)NF * D);
      empaca(tmp, D, NF, D, q[i].f, NF * 16);
      return;
    }
    conv(p, tmp, (size_t)t.r * t.cp);
    bf *a = t.tr ? q[i].f : q[i].v, *b = t.tr ? q[i].v : q[i].f;
    empaca(tmp, t.cp, t.r, t.cp, a, t.r * 16);
    empaca_t(tmp, t.cp, t.r, t.cp, b, t.cp * 16);
  }
};

// --- un dibujo ya convertido en fichas ---
struct Dibujo {
  int T, c, hh, des = 0; /* des: desde qué ficha cuenta; lo de antes lo puso otro */
  int q = 0;             /* q: 0 sin nota, 1 bueno, 2 regular, 3 flojo */
  float y = NAN;         /* nota del maestro, si la hay */
  float xy[TX][2], ini[TX][2];
  uint8_t pen[TX];
  int8_t obp[TX];
  uint8_t ob[TX][2];
};
struct Suma {
  double lp = 0, lx = 0, ly = 0, lc = 0, ac = 0, lq = 0;
  void mas(const Suma& o) {
    lq += o.lq;
    lp += o.lp;
    lx += o.lx;
    ly += o.ly;
    lc += o.lc;
    ac += o.ac;
  }
};

SI v16 cero() {
  return _mm512_setzero_ps();
}
SI float red_(v16 a) {
  return _mm512_reduce_add_ps(a);
}
// Normaliza una ficha: xh=x/rms (se guarda en bf16), u=xh·g en bf16
SI void norma_ida(const float* x, bf* xh, float& s, const float* g, bf* u) {
  v16 a = cero(), b = cero();
  for (int j = 0; j < D; j += 32) {
    v16 p = ld(x + j), q = ld(x + j + 16);
    a = _mm512_fmadd_ps(p, p, a);
    b = _mm512_fmadd_ps(q, q, b);
  }
  s = 1.f / sqrtf(red_(_mm512_add_ps(a, b)) * (1.f / D) + 1e-6f);
  v16 e = uno(s);
  for (int j = 0; j < D; j += 32) {
    v16 p = _mm512_mul_ps(ld(x + j), e), q = _mm512_mul_ps(ld(x + j + 16), e);
    a_bf(xh + j, p, q);
    a_bf(u + j, _mm512_mul_ps(p, ld(g + j)), _mm512_mul_ps(q, ld(g + j + 16)));
  }
}
// Vuelta de la normalización: dx += s(g·du - xh·<xh,g·du>/D); dg += xh·du. De paso rehace u=xh·g
SI void norma_vuelta(const bf* xh, float s, const float* g, const float* du, float* dx, float* dg,
                     bf* u) {
  v16 e[D / 16], h[D / 16], p = cero();
  for (int j = 0; j < D / 16; j++) {
    v16 d = ld(du + j * 16), q = ld(g + j * 16);
    h[j] = de_bf(xh + j * 16);
    e[j] = _mm512_mul_ps(q, d);
    p = _mm512_fmadd_ps(h[j], e[j], p);
    st(dg + j * 16, _mm512_fmadd_ps(h[j], d, ld(dg + j * 16)));
  }
  v16 r = uno(red_(p) * (1.f / D)), vs = uno(s);
  for (int j = 0; j < D / 16; j++)
    st(dx + j * 16, _mm512_fmadd_ps(_mm512_fnmadd_ps(h[j], r, e[j]), vs, ld(dx + j * 16)));
  for (int j = 0; j < D / 16; j += 2)
    a_bf(u + j * 16, _mm512_mul_ps(h[j], ld(g + j * 16)),
         _mm512_mul_ps(h[j + 1], ld(g + j * 16 + 16)));
}
// Trenza filas de dos en dos sin paneles: X[n×D] -> [n/2 × D pares]
SI void pares(const bf* X, bf* o) {
  for (int j = 0; j < D; j += 32) {
    __m512i lo, hi;
    trenza(_mm512_loadu_si512(X + j), _mm512_loadu_si512(X + D + j), lo, hi);
    _mm512_store_si512(o + 2 * j, lo);
    _mm512_store_si512(o + 2 * j + 32, hi);
  }
}

// Ciclos por tramo, solo si se compila con -DPERFIL
#ifdef PERFIL
static uint64_t CIC[16];
static uint64_t c_ant;
#  define TIC c_ant = __rdtsc();
#  define TOC(k)               \
    {                          \
      uint64_t c_ = __rdtsc(); \
      CIC[k] += c_ - c_ant;    \
      c_ant = c_;              \
    }
#else
#  define TIC
#  define TOC(k)
#endif
struct Hilo {
  int cap;
  float *G, *dE;  // gradiente propio y el de la tabla E
  int N, ns;
  std::vector<int> so, sT, sc, sh;
  std::vector<size_t> sw;
  std::vector<const Dibujo*> sd;
  int *pos, *im, *ic, *ccl;
  uint8_t* pen;
  float *x, *dx, *H, *sf, *s1[NL], *s2[NL], *sqk[NL];
  bf *F, *xh1[NL], *xh2[NL], *Q[NL], *K[NL], *V[NL], *Y[NL], *R[NL], *W[NL];
  bf *VV, *QV, *KV, *dYn, *dYv, *dqkv;
  float *t0, *t1, *dq, *dk, *dv;
  bf *b0, *b1, *b2, *b3, *b4, *b5, *b6, *AT, *BV, *ZV, *HV, *KT, *DS, *DT, *WT;
  float* S;
  Suma sum;
  double nq = 0;  // nq: dibujos con nota en el lote global
  Hilo(int cap_) : cap(cap_ + 256) {
    size_t c = cap;
    G = reserva<float>(TB.tot);
    dE = reserva<float>(256 * D);
    pos = reserva<int>(c);
    im = reserva<int>(c);
    ic = reserva<int>(c);
    ccl = reserva<int>(c);
    pen = reserva<uint8_t>(c);
    x = reserva<float>(c * D);
    dx = reserva<float>(c * D);
    H = reserva<float>(c * D);
    sf = reserva<float>(c);
    F = reserva<bf>(c * NF);
    for (int l = 0; l < NL; l++) {
      xh1[l] = reserva<bf>(c * D);
      xh2[l] = reserva<bf>(c * D);
      s1[l] = reserva<float>(c);
      s2[l] = reserva<float>(c);
      sqk[l] = reserva<float>(c * 2 * NH);
      Q[l] = reserva<bf>(c * D);
      K[l] = reserva<bf>(c * D);
      V[l] = reserva<bf>(c * D);
      Y[l] = reserva<bf>(c * D);
      R[l] = reserva<bf>(c * ML);
      W[l] = reserva<bf>(c * 217 * NH);
    }
    VV = reserva<bf>(c * D);
    QV = reserva<bf>(c * D);
    KV = reserva<bf>(c * D);
    dYn = reserva<bf>(c * D);
    dYv = reserva<bf>(c * D);
    dqkv = reserva<bf>(c * ML);
    t0 = reserva<float>(NB * ML);
    t1 = reserva<float>(NB * ML);
    dq = reserva<float>(128 * D);
    dk = reserva<float>(128 * D);
    dv = reserva<float>(128 * D);
    for (bf** b : {&b0, &b1, &b2, &b3, &b4, &b5, &b6, &BV, &ZV, &HV}) *b = reserva<bf>(NB * ML);
    AT = reserva<bf>(ML * (NB + 32));
    KT = reserva<bf>(8 * 512);
    S = reserva<float>(128 * ST);
    DS = reserva<bf>(128 * 128);
    DT = reserva<bf>(128 * 128);
    WT = reserva<bf>(128 * 128);
  }
  // G[r×c] += Aᵀ·B, con A por fichas (n filas en bf16) y B ya trenzada en paneles
  void grad(const bf* A, int r, const bf* Bt, int c, int n, float* g, bool nuevaA = true) {
    if (nuevaA) traspone(A, r, n, r, AT, NB + 32);
    mm(AT, NB + 32, Bt, NB * 16, g, c, r, n, c, true);
  }
  const bf* trenzada(const bf* B, int c, int n) {
    empaca(B, c, n, c, BV, NB * 16);
    return BV;
  }

  // ===== atención =====
  // S = X·Yᵀ por cabezas, solo la parte causal
  void puntua(const bf* X, const bf* Yk, int B) {
    __m512i r[16];
    for (int b = 0; b < B; b++) {
      for (int i = 0; i < 16; i++) r[i] = _mm512_loadu_si512(Yk + (16 * b + i) * D);
      t16(r);
      for (int i = 0; i < 16; i++) _mm512_store_si512(KT + b * 512 + i * 32, r[i]);
    }
    for (int i = 0; i < B; i++) {
      _tile_loadd(4, X + 16 * i * D, 2 * D);
      for (int c = 0; c <= i; c++) {
        _tile_loadd(6, KT + c * 512, 64);
        _tile_zero(0);
        _tile_dpbf16ps(0, 4, 6);
        _tile_stored(0, S + 16 * i * ST + 16 * c, ST * 4);
      }
    }
  }
  // Las matrices triangulares se guardan por bloques de 32 filas: el bloque m tiene 32(m+1)
  // columnas
  static size_t tri_ini(int m) { return (size_t)512 * m * (m + 1); }
  // C[T×32] = A·B, con A triangular baja por bloques (BAJA) o su traspuesta en un cuadrado de lado
  // P
  template <bool BAJA>
  void tri(const bf* A, int T, int P, const bf* Bv, float* C) {
    const int M = P / 32;
    const long sb = 4 * D, sc = 4 * D;
    for (int m = 0; m < M; m++) {
      const long la = BAJA ? 32 * (m + 1) : P, sa = 2 * la;
      const bf* a = A + (BAJA ? tri_ini(m) : (size_t)32 * m * P);
      const bool dos = T > 32 * m + 16;
      float* c = C + 32 * m * D;
      _tile_zero(0);
      _tile_zero(1);
      if (dos) {
        _tile_zero(2);
        _tile_zero(3);
      }
      for (int k = BAJA ? 0 : m; k < (BAJA ? m + 1 : M); k++) {
        const bf* b = Bv + (size_t)16 * k * 2 * D;
        _tile_loadd(4, a + 32 * k, sa);
        _tile_loadd(6, b, sb);
        _tile_dpbf16ps(0, 4, 6);
        _tile_loadd(7, b + 32, sb);
        _tile_dpbf16ps(1, 4, 7);
        if (dos) {
          _tile_loadd(5, a + 16 * la + 32 * k, sa);
          _tile_dpbf16ps(2, 5, 6);
          _tile_dpbf16ps(3, 5, 7);
        }
      }
      _tile_stored(0, c, sc);
      _tile_stored(1, c + 16, sc);
      if (dos) {
        _tile_stored(2, c + 16 * D, sc);
        _tile_stored(3, c + 16 * D + 16, sc);
      }
    }
  }
  // Traspone una triangular baja de T filas -> cuadrado P×P (la mitad inferior no se toca: nadie la
  // lee)
  static void traspone_tri(const bf* X, int T, int P, bf* o) {
    __m512i a[16], b[16];
    for (int m = 0; 32 * m < T; m++)
      for (int c = 0; c <= m; c++) {
        const bf* x = X + tri_ini(m) + 32 * c;
        const int la = 32 * (m + 1), n = std::min(16, (T - 32 * m + 1) / 2);
        for (int k = 0; k < n; k++)
          trenza(_mm512_load_si512(x + 2 * k * la), _mm512_load_si512(x + (2 * k + 1) * la), a[k],
                 b[k]);
        for (int k = n; k < 16; k++) a[k] = b[k] = _mm512_setzero_si512();
        t16(a);
        t16(b);
        for (int k = 0; k < 16; k++) {
          _mm512_store_si512(o + (32 * c + k) * P + 32 * m, a[k]);
          _mm512_store_si512(o + (32 * c + 16 + k) * P + 32 * m, b[k]);
        }
      }
  }
  // Fila i de una triangular por bloques
  SI size_t tri_fila(int i) {
    int m = i >> 5;
    return tri_ini(m) + (size_t)(i & 31) * 32 * (m + 1);
  }
  void aten_ida(int l, int o, int T, float t, bf* w, float* yt) {
    const int P = (T + 31) & ~31, B = (T + 15) >> 4;
    const v16 esc = uno(t * ISQ);
    const size_t W1 = tri_ini(P / 32);
    for (int j = 0; j < NH; j++, w += W1) {
      puntua(Q[l] + (size_t)o * D + 32 * j, K[l] + (size_t)o * D + 32 * j, B);
      for (int i = 0; i < T; i++) {
        const float* s = S + i * ST;
        const int nv = i / 16 + 1;
        const __mmask16 u = (2u << (i & 15)) - 1;
        v16 z[8], mx = uno(-1e30f), q = cero();
        for (int c = 0; c < nv - 1; c++) {
          z[c] = _mm512_mul_ps(ld(s + 16 * c), esc);
          mx = _mm512_max_ps(mx, z[c]);
        }
        z[nv - 1] = _mm512_mul_ps(ld(s + 16 * (nv - 1)), esc);
        mx = _mm512_mask_max_ps(mx, u, mx, z[nv - 1]);
        mx = uno(_mm512_reduce_max_ps(mx));
        for (int c = 0; c < nv; c++) {
          z[c] = exp16(_mm512_sub_ps(z[c], mx));
          if (c == nv - 1) z[c] = _mm512_maskz_mov_ps(u, z[c]);
          q = _mm512_add_ps(q, z[c]);
        }
        const v16 inv = uno(1.f / red_(q));
        z[nv] = cero();
        bf* f = w + tri_fila(i);
        for (int c = 0; c < nv; c += 2)
          a_bf(f + 16 * c, _mm512_mul_ps(z[c], inv), _mm512_mul_ps(z[c + 1], inv));
      }
      if (T & 1) memset(w + tri_fila(T), 0, 2 * P);
      tri<true>(w, T, P, VV + (size_t)o * D + 64 * j, yt + 32 * j);
    }
  }
  void aten_vuelta(int l, int o, int T, float t, const bf* w, float& dt) {
    const int P = (T + 31) & ~31, B = (T + 15) >> 4;
    const size_t W1 = tri_ini(P / 32);
    for (int j = 0; j < NH; j++, w += W1) {
      puntua(dYn + (size_t)o * D + 32 * j, V[l] + (size_t)o * D + 32 * j, B);  // dw = dY·Vᵀ
      for (int i = 0; i < T; i++) {
        const float* s = S + i * ST;
        const int nv = i / 16 + 1;
        v16 wv[8], z[8], m = cero(), q = cero();
        const size_t f = tri_fila(i);
        for (int c = 0; c < nv; c++) {
          wv[c] = de_bf(w + f + 16 * c);
          z[c] = ld(s + 16 * c);
          m = _mm512_fmadd_ps(wv[c], z[c], m);
          q = _mm512_add_ps(q, wv[c]);
        }
        const v16 me = uno(red_(m) / red_(q)), e = uno(ISQ);
        for (int c = 0; c < nv; c++)
          z[c] = _mm512_mul_ps(_mm512_mul_ps(wv[c], e), _mm512_sub_ps(z[c], me));
        z[nv] = cero();
        for (int c = 0; c < nv; c += 2) a_bf(DS + f + 16 * c, z[c], z[c + 1]);
      }
      if (T & 1) memset(DS + tri_fila(T), 0, 2 * P);
      traspone_tri(w, T, P, WT);
      traspone_tri(DS, T, P, DT);
      tri<true>(DS, T, P, KV + (size_t)o * D + 64 * j, dq + 32 * j);
      tri<false>(DT, T, P, QV + (size_t)o * D + 64 * j, dk + 32 * j);
      tri<false>(WT, T, P, dYv + (size_t)o * D + 64 * j, dv + 32 * j);
    }
    v16 vt = cero();
    for (int i = 0; i < T; i++) {
      size_t n = o + i;
      const v16 c = ld(FJ.C[i]), s = ld(FJ.S[i]);
      bf* z = dqkv + n * ML;
      const float* e = sqk[l] + n * 2 * NH;
      for (int j = 0; j < NH; j++)
        for (int g = 0; g < 2; g++) {
          const bf* q = (g ? K[l] : Q[l]) + n * D + 32 * j;
          const float* d = (g ? dk : dq) + i * D + 32 * j;
          v16 q0 = de_bf(q), q1 = de_bf(q + 16), d0 = ld(d), d1 = ld(d + 16);
          v16 r = _mm512_fmadd_ps(q0, d0, _mm512_mul_ps(q1, d1));
          if (!g) vt = _mm512_add_ps(vt, r);
          r = uno(red_(r) * (1.f / DH));
          v16 f = uno(t * e[g * NH + j]);
          d0 = _mm512_mul_ps(_mm512_fnmadd_ps(q0, r, d0), f);
          d1 = _mm512_mul_ps(_mm512_fnmadd_ps(q1, r, d1), f);
          a_bf(z + g * D + 32 * j, _mm512_fmadd_ps(d0, c, _mm512_mul_ps(d1, s)),
               _mm512_fmsub_ps(d1, c, _mm512_mul_ps(d0, s)));
        }
      conv(dv + i * D, z + 2 * D, D);
    }
    dt += red_(vt);
  }

  // ===== entrada =====
  void coloca(const Dibujo* const* d, int n) {
    ns = n;
    so.resize(n);
    sT.resize(n);
    sc.resize(n);
    sh.resize(n);
    sw.resize(n);
    sd.assign(d, d + n);
    int o = 0;
    size_t w = 0;
    for (int i = 0; i < n; i++) {
      int T = d[i]->T, P = (T + 31) & ~31;
      so[i] = o;
      sT[i] = T;
      sc[i] = d[i]->c;
      sh[i] = std::min(d[i]->hh, T);
      sw[i] = w;
      o += (T + 1) & ~1;
      w += NH * tri_ini(P / 32);
    }
    N = (o + 31) & ~31;
    if (N + 32 > cap || w > (size_t)cap * 217 * NH) {
      fprintf(stderr, "puñado demasiado grande\n");
      exit(1);
    }
  }
  void entra(const Paquetes& w, const float* p) {
    TIC const float* P = p + TB.t[TB.ENT].o + (size_t)NF * D;
    const float *ec = p + TB.t[TB.EC].o, *eq = p + TB.t[TB.EQ].o;
    const v16 fr = _mm512_load_ps(FJ.fr2);
    int o = 0;
    auto vacia = [&](int n) {
      memset(F + (size_t)n * NF, 0, NF * 2);
      pos[n] = 0;
    };
    for (int i = 0; i < ns; i++) {
      const Dibujo& d = *sd[i];
      o = so[i];
      for (int k = 0; k < d.T; k++) {
        int n = o + k;
        bf* f = F + (size_t)n * NF;
        pos[n] = k;
        pen[n] = d.pen[k];
        if (d.pen[k] == 2) {
          memset(f, 0, NF * 2);
          continue;
        }
        float x = d.xy[k][0], y = d.xy[k][1], ax = k ? d.xy[k - 1][0] : x,
              ay = k ? d.xy[k - 1][1] : y;
        float v[6] = {x, y, (x - ax) * 4, (y - ay) * 4, x - d.ini[k][0], y - d.ini[k][1]};
        for (int g = 0; g < 3; g++) {
          v16 a = _mm512_mul_ps(fr,
                                _mm512_insertf32x8(uno(v[2 * g]), _mm256_set1_ps(v[2 * g + 1]), 1)),
              s, c;
          sencos(a, s, c);
          const v16 e = uno(.35f);
          s = _mm512_mul_ps(s, e);
          c = _mm512_mul_ps(c, e);
          a_bf(f + 32 * g, _mm512_shuffle_f32x4(s, c, 0x44), _mm512_shuffle_f32x4(s, c, 0xee));
        }
      }
      o += d.T;
      if (d.T & 1) vacia(o++);
    }
    for (int n = o; n < N; n++) vacia(n);
    mm(F, NF, w.q[TB.ENT].f, NF * 16, x, D, N, NF, D, false);
    for (int i = 0; i < ns; i++)
      for (int k = 0; k < sT[i]; k++) {
        float* z = x + (size_t)(so[i] + k) * D;
        const float *a = P + pen[so[i] + k] * D, *b = ec + sc[i] * D, *bq = eq + sd[i]->q * D;
        bool sb = k >= sh[i], sq = sb && sd[i]->q;
        const v16 e = uno(.35f);
        for (int j = 0; j < D; j += 16) {
          v16 v = _mm512_fmadd_ps(ld(a + j), e, ld(z + j));
          if (sb) v = _mm512_add_ps(v, ld(b + j));
          if (sq) v = _mm512_add_ps(v, ld(bq + j));
          st(z + j, v);
        }
      }
    TOC(0)
  }

  // ===== ida por las capas =====
  void capas(const Paquetes& w, const float* p) {
    for (int l = 0; l < NL; l++) {
      const float *g1 = p + TB.t[TB.N1[l]].o, *g2 = p + TB.t[TB.N2[l]].o;
      const float t = p[TB.t[TB.T[l]].o];
      for (int n = 0; n < N; n += 32) {
        TIC for (int r = 0; r < 32; r++) norma_ida(
            x + (size_t)(n + r) * D, xh1[l] + (size_t)(n + r) * D, s1[l][n + r], g1, b0 + r * D);
        TOC(1) mm(b0, D, w.q[TB.QKV[l]].f, D * 16, t0, ML, 32, D, ML, false);
        TOC(2)
        for (int r = 0; r < 32; r++) {
          const size_t m = n + r;
          const float* z = t0 + r * ML;
          float* e = sqk[l] + m * 2 * NH;
          const v16 c = ld(FJ.C[pos[m]]), s = ld(FJ.S[pos[m]]);
          for (int g = 0; g < 2; g++)
            for (int j = 0; j < NH; j++) {
              const float* q = z + g * D + 32 * j;
              v16 a = ld(q), b = ld(q + 16);
              float f = 1.f / sqrtf(red_(_mm512_fmadd_ps(a, a, _mm512_mul_ps(b, b))) * (1.f / DH) +
                                    1e-6f);
              e[g * NH + j] = f;
              v16 vf = uno(f);
              a = _mm512_mul_ps(a, vf);
              b = _mm512_mul_ps(b, vf);
              a_bf((g ? K[l] : Q[l]) + m * D + 32 * j, _mm512_fmsub_ps(a, c, _mm512_mul_ps(b, s)),
                   _mm512_fmadd_ps(a, s, _mm512_mul_ps(b, c)));
            }
          conv(z + 2 * D, V[l] + m * D, D);
        }
        for (int r = 0; r < 32; r += 2) pares(V[l] + (size_t)(n + r) * D, VV + (size_t)(n + r) * D);
        TOC(3)
      }
      for (int i = 0; i < ns; i++) {
        aten_ida(l, so[i], sT[i], t, W[l] + sw[i], t1);
        for (int k = 0; k < sT[i]; k++) conv(t1 + k * D, Y[l] + (size_t)(so[i] + k) * D, D);
        if (sT[i] & 1) memset(Y[l] + (size_t)(so[i] + sT[i]) * D, 0, D * 2);
      }
      {
        int u = ns ? so[ns - 1] + ((sT[ns - 1] + 1) & ~1) : 0;
        if (u < N) memset(Y[l] + (size_t)u * D, 0, (size_t)(N - u) * D * 2);
      }
      TOC(4)
      for (int n = 0; n < N; n += 32) {
        float* X = x + (size_t)n * D;
        mm(Y[l] + (size_t)n * D, D, w.q[TB.O[l]].f, D * 16, X, D, 32, D, D, true);
        for (int r = 0; r < 32; r++)
          norma_ida(X + r * D, xh2[l] + (size_t)(n + r) * D, s2[l][n + r], g2, b0 + r * D);
        mm(b0, D, w.q[TB.A[l]].f, D * 16, t0, ML, 32, D, ML, false);
        bf* R_ = R[l] + (size_t)n * ML;
        for (int j = 0; j < 32 * ML; j += 32) {
          v16 a = _mm512_max_ps(ld(t0 + j), cero()), b = _mm512_max_ps(ld(t0 + j + 16), cero());
          __m512i q = (__m512i)_mm512_cvtne2ps_pbh(b, a);
          _mm512_store_si512(R_ + j, q);
          a = de_bf(R_ + j);
          b = de_bf(R_ + j + 16);
          a_bf(b1 + j, _mm512_mul_ps(a, a), _mm512_mul_ps(b, b));
        }
        mm(b1, ML, w.q[TB.B[l]].f, ML * 16, X, D, 32, ML, D, true);
      }
      TOC(5)
    }
    const float* g = p + TB.t[TB.NFG].o;
    for (int n = 0; n < N; n++) {
      float *z = x + (size_t)n * D, *h = H + (size_t)n * D;
      v16 a = cero();
      for (int j = 0; j < D; j += 16) a = _mm512_fmadd_ps(ld(z + j), ld(z + j), a);
      sf[n] = 1.f / sqrtf(red_(a) * (1.f / D) + 1e-6f);
      for (int j = 0; j < D; j += 16) {
        v16 v = _mm512_mul_ps(ld(z + j), uno(sf[n]));
        st(z + j, v);
        st(h + j, _mm512_mul_ps(v, ld(g + j)));
      }
    }  // x queda normalizada
  }

  // ===== cabezas y pérdida =====
  // Entropía cruzada de 256 opciones; z pasa a ser esc·(p - objetivo)
  SI float ce(float* z, int t, float esc, bool* acierto = nullptr) {
    v16 m = ld(z);
    for (int j = 16; j < 256; j += 16) m = _mm512_max_ps(m, ld(z + j));
    const float mx = _mm512_reduce_max_ps(m);
    m = uno(mx);
    if (acierto) {
      *acierto = false;
      for (int j = 0; j < 256; j += 16) {
        int k = _mm512_cmpeq_ps_mask(ld(z + j), m);
        if (k) {
          *acierto = j + __builtin_ctz(k) == t;
          break;
        }
      }
    }
    const float zt = z[t];
    v16 q = cero();
    for (int j = 0; j < 256; j += 16) {
      v16 e = exp16(_mm512_sub_ps(ld(z + j), m));
      q = _mm512_add_ps(q, e);
      st(z + j, e);
    }
    const float s = red_(q);
    v16 f = uno(esc / s);
    for (int j = 0; j < 256; j += 16) st(z + j, _mm512_mul_ps(ld(z + j), f));
    z[t] -= esc;
    return logf(s) + mx - zt;
  }
  // z = a + sesgo + r desplazada por la posición actual (con los extremos repetidos)
  SI void junta(float* z, const float* ba, const float* r, const float* br, int cur) {
    const v16 lo = uno(r[0] + br[0]), hi = uno(r[256] + br[256]);
    for (int i = 0; i < 256; i += 16) {
      int k = i - cur + 128;
      __mmask16 a = k < 0 ? (k <= -16 ? 0xffff : (1u << -k) - 1) : 0,
                b = k > 241 ? (k > 256 ? 0xffff : (uint16_t)(0xffffu << (257 - k))) : 0,
                c = ~(a | b);
      v16 v = _mm512_maskz_loadu_ps(c, r + k);
      v = _mm512_add_ps(v, _mm512_maskz_loadu_ps(c, br + k));
      v = _mm512_mask_mov_ps(v, a, lo);
      v = _mm512_mask_mov_ps(v, b, hi);
      st(z + i, _mm512_add_ps(v, _mm512_add_ps(ld(z + i), ld(ba + i))));
    }
  }
  // Reparte dz entre los sesgos y la cabeza relativa
  SI void separa(const float* z, float* gba, float* dr, float* gbr, int cur) {
    for (int i = 0; i < RX; i += 16) st(dr + i, cero());
    v16 lo = cero(), hi = cero();
    for (int i = 0; i < 256; i += 16) {
      int k = i - cur + 128;
      __mmask16 a = k < 0 ? (k <= -16 ? 0xffff : (1u << -k) - 1) : 0,
                b = k > 241 ? (k > 256 ? 0xffff : (uint16_t)(0xffffu << (257 - k))) : 0,
                c = ~(a | b);
      v16 v = ld(z + i);
      st(gba + i, _mm512_add_ps(ld(gba + i), v));
      _mm512_mask_storeu_ps(dr + k, c, v);
      lo = _mm512_mask_add_ps(lo, a, lo, v);
      hi = _mm512_mask_add_ps(hi, b, hi, v);
    }
    dr[0] += red_(lo);
    dr[256] += red_(hi);
    for (int i = 0; i < RX; i += 16) st(gbr + i, _mm512_add_ps(ld(gbr + i), ld(dr + i)));
  }
  // n: fichas con objetivo de pluma en el lote global; nc: fichas que adivinan la clase
  void cabezas(const Paquetes& w, const float* p, double n_, double nc_, bool atras) {
    auto P = [&](int i) { return p + TB.t[i].o; };
    auto g = [&](int i) { return G + TB.t[i].o; };
    const float en = float(1 / n_), ec = nc_ > 0 ? float(.25 / nc_) : 0;
    int nm = 0, nk = 0;
    TIC if (atras) memset(dx, 0, (size_t)N * D * 4);
    // pluma
    const float *hw = P(TB.HPW), *hb = P(TB.HPB);
    float *gw = g(TB.HPW), *gb = g(TB.HPB);
    for (int i = 0; i < ns; i++) {
      const Dibujo& d = *sd[i];
      for (int k = d.des; k < sT[i]; k++) {
        int m = so[i] + k;
        const float* h = H + (size_t)m * D;
        float z[3];
        for (int q = 0; q < 3; q++) {
          v16 a = cero();
          for (int j = 0; j < D; j += 16) a = _mm512_fmadd_ps(ld(h + j), ld(hw + q * D + j), a);
          z[q] = red_(a) + hb[q];
        }
        float mx = std::max(z[0], std::max(z[1], z[2])), e[3], s = 0;
        for (int q = 0; q < 3; q++) s += e[q] = expf(z[q] - mx);
        int t = d.obp[k];
        sum.lp += logf(s) + mx - z[t];
        if (atras) {
          float* dh = dx + (size_t)m * D;
          for (int q = 0; q < 3; q++) {
            float v = (e[q] / s - (q == t)) * en;
            gb[q] += v;
            v16 vv = uno(v);
            for (int j = 0; j < D; j += 16) {
              st(dh + j, _mm512_fmadd_ps(vv, ld(hw + q * D + j), ld(dh + j)));
              st(gw + q * D + j, _mm512_fmadd_ps(vv, ld(h + j), ld(gw + q * D + j)));
            }
          }
        }
        if (t < 2) {
          im[nm++] = m;
        }
        if (k < sh[i]) {
          ccl[nk] = sc[i];
          ic[nk++] = m;
        }
      }
    }
    // nota: una sola neurona que dice, en cada ficha ya con la cosa sabida, qué nota sacará el
    // dibujo; la mitad del peso, en la última
    if (nq > 0) {
      const float *q1 = P(TB.HQW), q0 = *P(TB.HQB);
      float *g1 = g(TB.HQW), *g0 = g(TB.HQB);
      const float eq = float(.25 / nq);
      for (int i = 0; i < ns; i++) {
        const float y = sd[i]->y;
        const int T = sT[i], m0 = T - sh[i];
        if (!(y == y) || m0 < 1) continue;
        for (int k = sh[i]; k < T; k++) {
          const int m = so[i] + k;
          const float* h = H + (size_t)m * D;
          v16 a = cero();
          for (int j = 0; j < D; j += 16) a = _mm512_fmadd_ps(ld(h + j), ld(q1 + j), a);
          const float e = red_(a) + q0 - y, c = .5f / m0 + (k == T - 1 ? .5f : 0.f);
          sum.lq += c * e * e;
          if (atras) {
            const float v = 2 * c * e * eq;
            const v16 vv = uno(v);
            float* dh = dx + (size_t)m * D;
            *g0 += v;
            for (int j = 0; j < D; j += 16) {
              st(g1 + j, _mm512_fmadd_ps(vv, ld(h + j), ld(g1 + j)));
              st(dh + j, _mm512_fmadd_ps(vv, ld(q1 + j), ld(dh + j)));
            }
          }
        }
      }
    }
    TOC(6)  // clase
    for (int a = 0; a < nk; a += NB) {
      int nb = std::min(NB, nk - a), np = (nb + 31) & ~31;
      float* gs = g(TB.HCB);
      for (int r0 = 0; r0 < np; r0 += 32) {
        for (int r = 0; r < 32; r++)
          if (r0 + r < nb)
            conv(H + (size_t)ic[a + r0 + r] * D, b0 + (r0 + r) * D, D);
          else
            memset(b0 + (r0 + r) * D, 0, D * 2);
        mm(b0 + r0 * D, D, w.q[TB.HCW].f, D * 16, t0, 256, 32, D, 256, false);
        for (int r = 0; r < 32; r++) {
          float* z = t0 + r * 256;
          if (r0 + r >= nb) {
            memset(b1 + (r0 + r) * 256, 0, 512);
            continue;
          }
          const float* bi = P(TB.HCB);
          for (int j = 0; j < 256; j += 16) st(z + j, _mm512_add_ps(ld(z + j), ld(bi + j)));
          bool ok;
          sum.lc += ce(z, ccl[a + r0 + r], ec, &ok);
          sum.ac += ok;
          if (atras) {
            for (int j = 0; j < 256; j += 16) st(gs + j, _mm512_add_ps(ld(gs + j), ld(z + j)));
            conv(z, b1 + (r0 + r) * 256, 256);
          }
        }
        if (!atras) continue;
        mm(b1 + r0 * 256, 256, w.q[TB.HCW].v, 256 * 16, t1, D, 32, 256, D, false);
        for (int r = 0; r < 32 && r0 + r < nb; r++) {
          float* h = dx + (size_t)ic[a + r0 + r] * D;
          for (int j = 0; j < D; j += 16) st(h + j, _mm512_add_ps(ld(h + j), ld(t1 + r * D + j)));
        }
      }
      if (atras) grad(b0, D, trenzada(b1, 256, np), 256, np, g(TB.HCW));
    }
    TOC(7)  // x y luego y
    const float* ep = P(TB.EP);
    float *q = t1, *q2 = t1 + 32 * D, *d2 = t1 + 64 * D, *dm = t1 + 96 * D, *zr = t0 + 32 * 256;
    alignas(64) float dr[RX + 16];
    int tx[32], ty[32], cx[32], cy[32], pp[32];
    for (int a = 0; a < nm; a += NB) {
      int nb = std::min(NB, nm - a), np = (nb + 31) & ~31;
      for (int r0 = 0; r0 < np; r0 += 32) {
        const int rr = std::min(32, nb - r0);
        bf *bq = b0 + r0 * D, *ba = b1 + r0 * 256, *br = b2 + r0 * RX, *bi = b3 + r0 * D,
           *bq2 = b4 + r0 * D, *ba2 = b5 + r0 * 256, *br2 = b6 + r0 * RX, *bd = dYn + r0 * D;
        for (int r = 0; r < 32; r++) {
          if (r >= rr) {
            memset(q + r * D, 0, D * 4);
            continue;
          }
          int m = im[a + r0 + r],
              s = (int)(std::upper_bound(so.begin(), so.end(), m) - so.begin()) - 1, k = m - so[s];
          const Dibujo& d = *sd[s];
          pp[r] = d.obp[k];
          tx[r] = d.ob[k][0];
          ty[r] = d.ob[k][1];
          cx[r] = std::clamp((int)d.xy[k][0], 0, 255);
          cy[r] = std::clamp((int)d.xy[k][1], 0, 255);
          const float *h = H + (size_t)m * D, *e = ep + pp[r] * D;
          for (int j = 0; j < D; j += 16) st(q + r * D + j, _mm512_add_ps(ld(h + j), ld(e + j)));
        }
        auto cab = [&](const bf* Bq, int AW, int AB, int RW, int RB, const int* t, const int* c,
                       double& l, bf* oa, bf* orr) {
          mm(Bq, D, w.q[AW].f, D * 16, t0, 256, 32, D, 256, false);
          mm(Bq, D, w.q[RW].f, D * 16, zr, RX, 32, D, RX, false);
          for (int r = 0; r < 32; r++) {
            if (r >= rr) {
              if (atras) {
                memset(oa + r * 256, 0, 512);
                memset(orr + r * RX, 0, RX * 2);
              }
              continue;
            }
            float* z = t0 + r * 256;
            junta(z, P(AB), zr + r * RX, P(RB), c[r]);
            l += ce(z, t[r], en);
            if (atras) {
              separa(z, g(AB), dr, g(RB), c[r]);
              conv(z, oa + r * 256, 256);
              conv(dr, orr + r * RX, RX);
            }
          }
        };
        conv(q, bq, 32 * D);
        cab(bq, TB.AXW, TB.AXB, TB.RXW, TB.RXB, tx, cx, sum.lx, ba, br);
        for (int r = 0; r < 32; r++) {
          if (r >= rr) {
            memset(bi + r * D, 0, D * 2);
            continue;
          }
          const float* e = w.E + tx[r] * D;
          for (int j = 0; j < D; j += 32)
            a_bf(bi + r * D + j, _mm512_max_ps(cero(), _mm512_add_ps(ld(q + r * D + j), ld(e + j))),
                 _mm512_max_ps(cero(), _mm512_add_ps(ld(q + r * D + j + 16), ld(e + j + 16))));
        }
        memcpy(q2, q, 32 * D * 4);
        mm(bi, D, w.q[TB.MX].f, D * 16, q2, D, 32, D, D, true);
        conv(q2, bq2, 32 * D);
        cab(bq2, TB.AYW, TB.AYB, TB.RYW, TB.RYB, ty, cy, sum.ly, ba2, br2);
        if (!atras) continue;
        mm(ba2, 256, w.q[TB.AYW].v, 256 * 16, d2, D, 32, 256, D, false);
        mm(br2, RX, w.q[TB.RYW].v, RX * 16, d2, D, 32, RX, D, true);
        conv(d2, bd, 32 * D);
        mm(bd, D, w.q[TB.MX].v, D * 16, dm, D, 32, D, D, false);
        for (int r = 0; r < rr; r++) {
          float* e = dE + tx[r] * D;
          for (int j = 0; j < D; j += 16) {
            __mmask16 k = _mm512_cmp_ps_mask(de_bf(bi + r * D + j), cero(), _CMP_GT_OQ);
            v16 v = _mm512_maskz_loadu_ps(k, dm + r * D + j);
            st(e + j, _mm512_add_ps(ld(e + j), v));
            st(d2 + r * D + j, _mm512_add_ps(ld(d2 + r * D + j), v));
          }
        }
        mm(ba, 256, w.q[TB.AXW].v, 256 * 16, d2, D, 32, 256, D, true);
        mm(br, RX, w.q[TB.RXW].v, RX * 16, d2, D, 32, RX, D, true);
        for (int r = 0; r < rr; r++) {
          float *e = g(TB.EP) + pp[r] * D, *h = dx + (size_t)im[a + r0 + r] * D;
          for (int j = 0; j < D; j += 16) {
            v16 v = ld(d2 + r * D + j);
            st(e + j, _mm512_add_ps(ld(e + j), v));
            st(h + j, _mm512_add_ps(ld(h + j), v));
          }
        }
      }
      if (!atras) continue;
      grad(b0, D, trenzada(b1, 256, np), 256, np, g(TB.AXW));
      grad(b0, D, trenzada(b2, RX, np), RX, np, g(TB.RXW), false);
      grad(b4, D, trenzada(b5, 256, np), 256, np, g(TB.AYW));
      grad(b4, D, trenzada(b6, RX, np), RX, np, g(TB.RYW), false);
      grad(dYn, D, trenzada(b3, D, np), D, np, g(TB.MX));
    }
    TOC(8) if (!atras) return;
    // gradiente de ex a partir de la tabla, y vuelta de la última normalización
    float* ge = g(TB.EX);
    for (int k = 0; k < 16; k++)
      for (int j = 0; j < D; j += 16) {
        v16 v = ld(ge + k * D + j);
        for (int c = 0; c < 256; c++) v = _mm512_fmadd_ps(uno(FJ.F[c][k]), ld(dE + c * D + j), v);
        st(ge + k * D + j, v);
      }
    memset(dE, 0, 256 * D * 4);
    const float* gf = P(TB.NFG);
    float* gg = g(TB.NFG);
    for (int n = 0; n < N; n++) {
      float *d = dx + (size_t)n * D, *h = x + (size_t)n * D;
      v16 p = cero();
      for (int j = 0; j < D; j += 16) {
        v16 e = _mm512_mul_ps(ld(d + j), ld(h + j));
        st(gg + j, _mm512_add_ps(ld(gg + j), e));
        p = _mm512_fmadd_ps(e, ld(gf + j), p);
      }
      v16 r = uno(red_(p) * (1.f / D)), e = uno(sf[n]);
      for (int j = 0; j < D; j += 16)
        st(d + j,
           _mm512_mul_ps(e, _mm512_fmsub_ps(ld(d + j), ld(gf + j), _mm512_mul_ps(ld(h + j), r))));
    }
  }

  // ===== vuelta =====
  void vuelta(const Paquetes& w, const float* p) {
    auto P = [&](int i) { return p + TB.t[i].o; };
    auto g = [&](int i) { return G + TB.t[i].o; };
    for (int l = NL - 1; l >= 0; l--) {
      const float *g1 = P(TB.N1[l]), *g2 = P(TB.N2[l]);
      const float t = *P(TB.T[l]);
      TIC  // capa densa
          for (int a = 0; a < N; a += NB) {
        int nb = std::min(NB, N - a);
        for (int r0 = 0; r0 < nb; r0 += 32) {
          size_t n = a + r0;
          conv(dx + n * D, b0 + r0 * D, 32 * D);
          mm(b0 + r0 * D, D, w.q[TB.B[l]].v, D * 16, t0, ML, 32, D, ML, false);
          // z=r² y dh=2r·dz: en filas para seguir hacia atrás y trenzados para los gradientes
          for (int r = 0; r < 32; r += 2) {
            const bf* R_ = R[l] + (n + r) * ML;
            const float* z = t0 + r * ML;
            bf* d = b2 + r * ML;
            const int f = (r0 + r) * 16;
            for (int j = 0; j < ML; j += 32) {
              __m512i q[2], h[2], lo, hi;
              for (int k = 0; k < 2; k++) {
                v16 a = de_bf(R_ + k * ML + j), b = de_bf(R_ + k * ML + j + 16);
                q[k] = (__m512i)_mm512_cvtne2ps_pbh(_mm512_mul_ps(b, b), _mm512_mul_ps(a, a));
                h[k] = (__m512i)_mm512_cvtne2ps_pbh(
                    _mm512_mul_ps(_mm512_add_ps(b, b), ld(z + k * ML + j + 16)),
                    _mm512_mul_ps(_mm512_add_ps(a, a), ld(z + k * ML + j)));
                _mm512_store_si512(d + k * ML + j, h[k]);
              }
              bf *pz = ZV + (size_t)j * NB + f, *ph = HV + (size_t)j * NB + f;
              trenza(q[0], q[1], lo, hi);
              _mm512_store_si512(pz, lo);
              _mm512_store_si512(pz + NB * 16, hi);
              trenza(h[0], h[1], lo, hi);
              _mm512_store_si512(ph, lo);
              _mm512_store_si512(ph + NB * 16, hi);
            }
          }
          mm(b2, ML, w.q[TB.A[l]].v, ML * 16, t1, D, 32, ML, D, false);
          for (int r = 0; r < 32; r++)
            norma_vuelta(xh2[l] + (n + r) * D, s2[l][n + r], g2, t1 + r * D, dx + (n + r) * D,
                         g(TB.N2[l]), b3 + (r0 + r) * D);
        }
        TOC(9) grad(b0, D, ZV, ML, nb, g(TB.B[l]));
        grad(b3, D, HV, ML, nb, g(TB.A[l]));
        TOC(10)
      }
      // atención
      for (int a = 0; a < N; a += NB) {
        int nb = std::min(NB, N - a);
        conv(dx + (size_t)a * D, b0, nb * D);
        for (int r0 = 0; r0 < nb; r0 += 32) {
          size_t n = a + r0;
          mm(b0 + r0 * D, D, w.q[TB.O[l]].v, D * 16, t0, D, 32, D, D, false);
          conv(t0, dYn + n * D, 32 * D);
          for (int r = 0; r < 32; r += 2) {
            pares(dYn + (n + r) * D, dYv + (n + r) * D);
            pares(Q[l] + (n + r) * D, QV + (n + r) * D);
            pares(K[l] + (n + r) * D, KV + (n + r) * D);
          }
        }
        grad(b0, D, trenzada(Y[l] + (size_t)a * D, D, nb), D, nb, g(TB.O[l]));
      }
      TOC(11) float dt = 0;
      int u = 0;
      for (int i = 0; i < ns; i++) {
        aten_vuelta(l, so[i], sT[i], t, W[l] + sw[i], dt);
        u = so[i] + sT[i];
        if (sT[i] & 1) memset(dqkv + (size_t)u++ * ML, 0, ML * 2);
      }
      if (u < N) memset(dqkv + (size_t)u * ML, 0, (size_t)(N - u) * ML * 2);
      TOC(12) * g(TB.T[l]) += dt;
      for (int a = 0; a < N; a += NB) {
        int nb = std::min(NB, N - a);
        for (int r0 = 0; r0 < nb; r0 += 32) {
          size_t n = a + r0;
          mm(dqkv + n * ML, ML, w.q[TB.QKV[l]].v, ML * 16, t1, D, 32, ML, D, false);
          for (int r = 0; r < 32; r++)
            norma_vuelta(xh1[l] + (n + r) * D, s1[l][n + r], g1, t1 + r * D, dx + (n + r) * D,
                         g(TB.N1[l]), b0 + (r0 + r) * D);
        }
        grad(b0, D, trenzada(dqkv + (size_t)a * ML, ML, nb), ML, nb, g(TB.QKV[l]));
      }
    }
    TOC(13)  // entrada
    for (int a = 0; a < N; a += NB) {
      int nb = std::min(NB, N - a);
      conv(dx + (size_t)a * D, b0, nb * D);
      grad(F + (size_t)a * NF, NF, trenzada(b0, D, nb), D, nb, g(TB.ENT));
    }
    float *gp = g(TB.ENT) + (size_t)NF * D, *gc = g(TB.EC), *gq = g(TB.EQ);
    for (int i = 0; i < ns; i++)
      for (int k = 0; k < sT[i]; k++) {
        const float* z = dx + (size_t)(so[i] + k) * D;
        float *a = gp + pen[so[i] + k] * D, *b = gc + sc[i] * D, *bq = gq + sd[i]->q * D;
        bool sb = k >= sh[i], sq = sb && sd[i]->q;
        const v16 e = uno(.35f);
        for (int j = 0; j < D; j += 16) {
          v16 v = ld(z + j);
          st(a + j, _mm512_fmadd_ps(v, e, ld(a + j)));
          if (sb) st(b + j, _mm512_add_ps(ld(b + j), v));
          if (sq) st(bq + j, _mm512_add_ps(ld(bq + j), v));
        }
      }
    TOC(14)
  }
  void pasa(const Paquetes& w, const float* p, const Dibujo* const* d, int n, double nn, double nc,
            bool atras) {
    coloca(d, n);
    entra(w, p);
    capas(w, p);
    cabezas(w, p, nn, nc, atras);
    if (atras) vuelta(w, p);
  }
};
