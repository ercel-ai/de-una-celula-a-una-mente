// La red: una sola, copiada en cada trozo. Cada copia lee sus sentidos, su memoria y la de los
// trozos que toca.
#pragma once
#include "cuerpo.h"
enum {
  SENT = 32,
  MEM = 24,
  ENT = SENT + 3 * MEM,
  H1 = 48,
  H2 = 48,
  SAL = MEM + 2,
  PV = 16,
  HV = 32
};
struct Pesos {  // lo que viaja al navegador: hasta 'fin'
  float W1[ENT][H1], b1[H1], W2[H1][H2], b2[H2], Wo[H2][SAL], bo[SAL], al[MEM];
  float ls[2];
  float V1[H2 + PV][HV], c1[HV], V2[HV][1], c2[1];
};
constexpr int NP = sizeof(Pesos) / 4, NACT = (ENT + 1) * H1 + (H1 + 1) * H2 + (H2 + 1) * SAL + MEM;
#if W == 16
enum { BLQ = 24 };
#else
enum { BLQ = 8 };
#endif
template <int B>
IN void mk(const vf* __restrict x, int ni, const float* __restrict w, int no, vf* __restrict y) {
  vf a[B];
#pragma clang loop unroll(full)
  for (int o = 0; o < B; o++) a[o] = y[o];
  for (int i = 0; i < ni; i++) {
    vf xi = x[i];
    const float* wi = w + (long)i * no;
#pragma clang loop unroll(full)
    for (int o = 0; o < B; o++) a[o] += xi * wi[o];
  }
#pragma clang loop unroll(full)
  for (int o = 0; o < B; o++) y[o] = a[o];
}
static void mulsuma(const vf* x, int ni, const float* w, int no, vf* y) {
  int o = 0;
  for (; o + BLQ <= no; o += BLQ) mk<BLQ>(x, ni, w + o, no, y + o);
  for (; o + 8 <= no; o += 8) mk<8>(x, ni, w + o, no, y + o);
  for (; o < no; o++) mk<1>(x, ni, w + o, no, y + o);
}
IN vf act(vf x) {
  return sel(x > F(0), x, x / (F(1) - x));
}  // recta por arriba, se satura en -1 por abajo
IN vf dact(vf x) {
  vf d = F(1) / (F(1) - x);
  return sel(x > F(0), F(1), d * d);
}
#if W == 16
#  include <immintrin.h>
// gradiente: G[i][o] += suma por mundo de x[i]*d[o]
static void tras16(const vf* in, float* out, int paso) {  // 16x16
  __m512 r[16], t[16];
  for (int i = 0; i < 16; i++) r[i] = (__m512)in[i];
  for (int i = 0; i < 8; i++) {
    t[2 * i] = _mm512_unpacklo_ps(r[2 * i], r[2 * i + 1]);
    t[2 * i + 1] = _mm512_unpackhi_ps(r[2 * i], r[2 * i + 1]);
  }
  for (int i = 0; i < 4; i++) {
    __m512d a = _mm512_castps_pd(t[4 * i]), b = _mm512_castps_pd(t[4 * i + 2]),
            c = _mm512_castps_pd(t[4 * i + 1]), d = _mm512_castps_pd(t[4 * i + 3]);
    r[4 * i] = _mm512_castpd_ps(_mm512_unpacklo_pd(a, b));
    r[4 * i + 1] = _mm512_castpd_ps(_mm512_unpackhi_pd(a, b));
    r[4 * i + 2] = _mm512_castpd_ps(_mm512_unpacklo_pd(c, d));
    r[4 * i + 3] = _mm512_castpd_ps(_mm512_unpackhi_pd(c, d));
  }
  for (int i = 0; i < 4; i++) {
    t[i] = _mm512_shuffle_f32x4(r[i], r[i + 4], 0x88);
    t[i + 4] = _mm512_shuffle_f32x4(r[i], r[i + 4], 0xdd);
    t[i + 8] = _mm512_shuffle_f32x4(r[i + 8], r[i + 12], 0x88);
    t[i + 12] = _mm512_shuffle_f32x4(r[i + 8], r[i + 12], 0xdd);
  }
  for (int i = 0; i < 4; i++) {
    r[i] = _mm512_shuffle_f32x4(t[i], t[i + 8], 0x88);
    r[i + 4] = _mm512_shuffle_f32x4(t[i + 4], t[i + 12], 0x88);
    r[i + 8] = _mm512_shuffle_f32x4(t[i], t[i + 8], 0xdd);
    r[i + 12] = _mm512_shuffle_f32x4(t[i + 4], t[i + 12], 0xdd);
  }
  for (int i = 0; i < 16; i++) _mm512_storeu_ps(out + i * paso, r[i]);
}
#else
static void tras16(const vf* in, float* out, int paso) {
  for (int i = 0; i < W; i++)
    for (int o = 0; o < W; o++) out[i * paso + o] = in[o][i];
}
#endif
static void grad(const vf* x, int ni, const vf* d, int no, float* G) {
  alignas(64) float D[W][64 + W];
  int nv = (no + W - 1) / W;
  vf tmp[W];
  for (int b = 0; b < nv; b++) {
    for (int o = 0; o < W; o++) tmp[o] = b * W + o < no ? d[b * W + o] : F(0);
    tras16(tmp, &D[0][b * W], 64 + W);
  }
  constexpr int NI = W == 16 ? 6 : 2;
  for (int b = 0; b < nv; b += (W == 16 ? 4 : 4)) {
    int e = nv - b < 4 ? nv - b : 4;
    auto k = [&]<int E>() {
      for (int i = 0; i < ni; i += NI) {
        int q = ni - i < NI ? ni - i : NI;
        vf a[NI][E];
        for (auto& f : a)
          for (auto& g : f) g = F(0);
        const float* xp = (const float*)(x + i);
        if (q == NI)
          for (int l = 0; l < W; l++) {
            vf d_[E];
#pragma clang loop unroll(full)
            for (int z = 0; z < E; z++) d_[z] = *(const vf*)&D[l][(b + z) * W];
#pragma clang loop unroll(full)
            for (int r = 0; r < NI; r++) {
              vf bx = F(xp[r * W + l]);
#pragma clang loop unroll(full)
              for (int z = 0; z < E; z++) a[r][z] += bx * d_[z];
            }
          }
        else
          for (int l = 0; l < W; l++)
            for (int r = 0; r < q; r++)
              for (int z = 0; z < E; z++)
                a[r][z] += F(xp[r * W + l]) * *(const vf*)&D[l][(b + z) * W];
        for (int r = 0; r < q; r++)
          for (int z = 0; z < E; z++) {
            float* g = G + (i + r) * no + (b + z) * W;
            int m = no - (b + z) * W;
            if (m >= W) {
              vf t;
              memcpy(&t, g, sizeof t);
              t += a[r][z];
              memcpy(g, &t, sizeof t);
            } else
              for (int o = 0; o < m; o++) g[o] += a[r][z][o];
          }
      }
    };
    if (e == 4)
      k.template operator()<4>();
    else if (e == 3)
      k.template operator()<3>();
    else if (e == 2)
      k.template operator()<2>();
    else
      k.template operator()<1>();
  }
}
struct Tras {
  float W1[H1][ENT], W2[H2][H1], Wo[SAL][H2], V1[HV][H2 + PV], V2[1][HV];
};
static void trasponer(const Pesos& p, Tras& t) {
  for (int i = 0; i < ENT; i++)
    for (int o = 0; o < H1; o++) t.W1[o][i] = p.W1[i][o];
  for (int i = 0; i < H1; i++)
    for (int o = 0; o < H2; o++) t.W2[o][i] = p.W2[i][o];
  for (int i = 0; i < H2; i++)
    for (int o = 0; o < SAL; o++) t.Wo[o][i] = p.Wo[i][o];
  for (int i = 0; i < H2 + PV; i++)
    for (int o = 0; o < HV; o++) t.V1[o][i] = p.V1[i][o];
  for (int i = 0; i < HV; i++) t.V2[0][i] = p.V2[i][0];
}
struct Paso {  // lo que hay que recordar para aprender de una decisión
  vf u[NB][ENT], a1[NB][H1], h1[NB][H1], a2[NB][H2], h2[NB][H2 + PV], o[NB][SAL], c[NB][MEM],
      va[NB][HV], vh[NB][HV], v[NB];
};
constexpr float ENTRE = 1.f / 3.f;  // peso de lo que cuentan los hijos
#ifdef __wasm__
static double HECHAS =
    0;  // multiplicaciones hechas por la red, por criatura: las que se enseñan en la página
#  define CUENTA(n) HECHAS += (n)
#else
#  define CUENTA(n)
#endif
// clang-format off
//<<oye
static float NERVIO = 1.00f;  // 1: se oyen entre ellas. 0: mensajes cortados

// Lo que oye una pieza: la memoria de la que la sujeta y la de las que cuelgan
// de ella. Hacia dónde hay que ir solo lo sabe el centro: a las patas les tiene
// que llegar por aquí, de tramo en tramo.
static void escucha(int b, const Arbol &t, const vf s[][MEM], const vf *unida,
                    vf *arriba, vf *abajo) {
  for (int k = 0; k < MEM; k++) arriba[k] = abajo[k] = F(0);
  const bool centro = t.niv[b] == 0;
  if (b > 0) {  // la que la sujeta. Entre centros se oyen como iguales
    vf *u = centro ? abajo : arriba;
    for (int k = 0; k < MEM; k++) u[k] = s[t.pad[b]][k] * (unida[b] * NERVIO);
  }
  for (int j = b + 1; j < t.n; j++) if (t.pad[j] == b) {  // y las que cuelgan de ella
    // las patas, a un tercio: son varias
    vf m = centro && t.niv[j] ? unida[j] * ENTRE * NERVIO : unida[j] * NERVIO;
    for (int k = 0; k < MEM; k++) abajo[k] += s[j][k] * m;
  }
}
//>>
// clang-format on
static void capa(const vf* x, int ni, const float* w, const float* b, int no, vf* y) {
  for (int k = 0; k < no; k++) y[k] = F(b[k]);
  mulsuma(x, ni, w, no, y);
  CUENTA(ni * no);
}
static void activa(const vf* x, int n, vf* y) {
  for (int k = 0; k < n; k++) y[k] = act(x[k]);
}
static void copia(vf* d, const vf* o, int n) {
  memcpy(d, o, n * sizeof(vf));
}
static void ritmos(const Pesos& p, float* a) {
  for (int k = 0; k < MEM; k++) a[k] = 1 / (1 + expf(-p.al[k]));
}
// clang-format off
//<<piensa
// Una decisión de una criatura. Todas sus piezas hacen esta misma cuenta con los
// mismos 8690 números: 32 sentidos, su memoria y lo que oye; 48; 48; y salen
// su memoria nueva y los dos ángulos que le pide al músculo.
static void piensa(const Pesos &p, const Arbol &t, const vf obs[][SENT], const vf *unida,
                   const vf s[][MEM], vf s1[][MEM], vf mu[][2], Paso &z) {
  float a[MEM];
  ritmos(p, a);  // cada número de la memoria olvida a su propio ritmo
  for (int b = 0; b < t.n; b++) {
    vf *u = z.u[b];
    copia(u, obs[b], SENT);
    copia(u + SENT, s[b], MEM);
    escucha(b, t, s, unida, u + SENT + MEM, u + SENT + 2 * MEM);
    capa(u, ENT, p.W1[0], p.b1, H1, z.a1[b]);
    activa(z.a1[b], H1, z.h1[b]);
    capa(z.h1[b], H1, p.W2[0], p.b2, H2, z.a2[b]);
    activa(z.a2[b], H2, z.h2[b]);
    capa(z.h2[b], H2, p.Wo[0], p.bo, SAL, z.o[b]);
    for (int k = 0; k < MEM; k++) {
      z.c[b][k] = vtanh(z.o[b][k]);
      s1[b][k] = s[b][k] + (z.c[b][k] - s[b][k]) * a[k];
    }
    copia(mu[b], z.o[b] + MEM, 2);
  }
}
//>>
// clang-format on
static void valora(const Pesos& p, const Arbol& t, const vf pv[][PV], Paso& z) {
  int n = t.n;
  for (int b = 0; b < n; b++) {
    memcpy(z.h2[b] + H2, pv[b], PV * sizeof(vf));
    for (int k = 0; k < HV; k++) z.va[b][k] = F(p.c1[k]);
    mulsuma(z.h2[b], H2 + PV, p.V1[0], HV, z.va[b]);
    for (int k = 0; k < HV; k++) z.vh[b][k] = act(z.va[b][k]);
    z.v[b] = F(p.c2[0]);
    mulsuma(z.vh[b], HV, p.V2[0], 1, &z.v[b]);
  }
}
// vuelta atrás de un tic. gs1: derivada respecto a la memoria nueva. gs: acumula la de la vieja.
// dm, dv: de los ángulos y del valor.
static void aprende(const Pesos& p, const Tras& t, const Arbol& ar, const vf* att, Paso& z,
                    const vf gs1[][MEM], vf gs[][MEM], const vf dm[][2], const vf* dv, Pesos& G) {
  int n = ar.n;
  float al[MEM];
  for (int k = 0; k < MEM; k++) al[k] = 1 / (1 + expf(-p.al[k]));
  for (int b = 0; b < n; b++) {
    vf d[SAL];
    for (int k = 0; k < MEM; k++) {
      vf g = gs1[b][k];
      {
        vf x = clampv(z.o[b][k], -3.f, 3.f), x2 = x * x, q = (x2 - F(9)) / (x2 + F(3));
        d[k] = g * al[k] * q * q * (1.f / 9);
      }
      gs[b][k] += g * (1 - al[k]);
      G.al[k] += suma(g * (z.c[b][k] - z.u[b][SENT + k])) * al[k] * (1 - al[k]);
    }
    d[MEM] = dm[b][0];
    d[MEM + 1] = dm[b][1];
    vf dh[H2 + PV];
    for (auto& x : dh) x = F(0);
    {
      vf dv1 = dv[b];
      G.c2[0] += suma(dv1);
      grad(z.vh[b], HV, &dv1, 1, G.V2[0]);
      vf dd[HV];
      for (int k = 0; k < HV; k++) {
        dd[k] = dv1 * p.V2[k][0] * dact(z.va[b][k]);
        G.c1[k] += suma(dd[k]);
      }
      grad(z.h2[b], H2 + PV, dd, HV, G.V1[0]);
      mulsuma(dd, HV, t.V1[0], H2 + PV, dh);
    }
    for (int k = 0; k < SAL; k++) G.bo[k] += suma(d[k]);
    grad(z.h2[b], H2, d, SAL, G.Wo[0]);
    mulsuma(d, SAL, t.Wo[0], H2, dh);
    for (int k = 0; k < H2; k++) {
      dh[k] *= dact(z.a2[b][k]);
      G.b2[k] += suma(dh[k]);
    }
    grad(z.h1[b], H1, dh, H2, G.W2[0]);
    vf d1[H1];
    for (auto& x : d1) x = F(0);
    mulsuma(dh, H2, t.W2[0], H1, d1);
    for (int k = 0; k < H1; k++) {
      d1[k] *= dact(z.a1[b][k]);
      G.b1[k] += suma(d1[k]);
    }
    grad(z.u[b], ENT, d1, H1, G.W1[0]);
    vf du[ENT];
    for (auto& x : du) x = F(0);
    mulsuma(d1, H1, t.W1[0], ENT, du);
    vf *pa = du + SENT + MEM, *hi = pa + MEM;
    for (int k = 0; k < MEM; k++) gs[b][k] += du[SENT + k];
    const bool ce = ar.niv[b] == 0;
    if (b) {
      int P = ar.pad[b];
      const vf* de = ce ? hi : pa;
      for (int k = 0; k < MEM; k++) gs[P][k] += de[k] * att[b] * NERVIO;
    }
    for (int j = b + 1; j < n; j++)
      if (ar.pad[j] == b) {
        float m = ce && ar.niv[j] ? ENTRE * NERVIO : NERVIO;
        for (int k = 0; k < MEM; k++) gs[j][k] += hi[k] * att[j] * m;
      }
  }
}
