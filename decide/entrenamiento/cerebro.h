#pragma once
// Motor de «decide»: mundo, red y arbol de busqueda. Sin biblioteca estandar: el mismo fichero entrena (AVX-512) y corre en el navegador (WebAssembly).
typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long long u64;
typedef signed char i8;
typedef float v16 __attribute__((vector_size(64)));
#define SIEMPRE static inline __attribute__((always_inline))
#ifndef D2_
#define D2_ 32
#endif
constexpr int NMAX = 256, D1 = 64, D2 = D2_, DG = 64, DV = 64, K = 16,
              CMAX = 512; // K: canales de objetivo de la politica
constexpr float TMAX = 120.f;
SIEMPRE int mn(int a, int b) { return a < b ? a : b; }
SIEMPRE int mx(int a, int b) { return a > b ? a : b; }
SIEMPRE float fmx(float a, float b) { return a > b ? a : b; }
SIEMPRE float fmn(float a, float b) { return a < b ? a : b; }
SIEMPRE float raiz(float x) { return __builtin_sqrtf(x); }
static float expo(float x) {
  if (x < -60) return 0;
  if (x > 60) x = 60;
  float k = (float)(int)(x * 1.44269504f + (x < 0 ? -.5f : .5f));
  float r = x - k * .693147181f;
  float s = 1 + r * (1 + r * (.5f + r * (.166666667f + r * (.0416666667f + r * .00833333f))));
  union {
    int i;
    float f;
  } u;
  u.i = ((int)k + 127) << 23;
  return s * u.f;
}
static float lnat(float x) {
  union {
    float f;
    int i;
  } u;
  u.f = x;
  int e = ((u.i >> 23) & 255) - 127;
  u.i = (u.i & 0x7fffff) | 0x3f800000;
  float m = u.f;
  if (m > 1.41421356f) {
    m *= .5f;
    e++;
  }
  float y = (m - 1) / (m + 1), z = y * y;
  return e * .693147181f +
         2 * y * (1 + z * (.333333333f + z * (.2f + z * (.142857143f + z * .111111111f))));
}
// valor descontado: w=GAM^T. Promediar w (y no T) hace que un futuro que acaba en captura cuente, aunque otros mil fallen.
constexpr float GAM = .965f, LG = .0356272f;
SIEMPRE float aW(float T) { return expo(-LG * T); }
SIEMPRE float deW(float w) { return fmn(-lnat(fmx(w, 1e-9f)) / LG, TMAX); }
struct Azar {
  u64 s = 88172645463325252ull;
  u32 n() {
    s ^= s << 13;
    s ^= s >> 7;
    s ^= s << 17;
    return (u32)(s >> 32);
  }
  float u() { return n() * 2.3283064e-10f; }
  int k(int m) { return (int)(((u64)n() * m) >> 32); }
};

// ---------- mundo ----------
struct Mundo {
  int W, H, N;
  u8 libre[CMAX];
  short id[CMAX], celda[NMAX];
  u8 v[NMAX][7], nv[NMAX];
  u8 D[NMAX][NMAX];
  u8 s1[NMAX], s2[NMAX], s3[NMAX];
  static int vec(int W, int H, int c, int k) {
    static const i8 dr[6] = {0, -1, -1, 0, 1, 1},
                    dc[2][6] = {{1, 0, -1, -1, -1, 0}, {1, 1, 0, -1, 0, 1}};
    int r = c / W, x = c % W, a = r + dr[k], b = x + dc[r & 1][k];
    return a < 0 || b < 0 || a >= H || b >= W ? -1 : a * W + b;
  }
  bool cierra() {
    N = 0;
    for (int i = 0; i < W * H; i++) {
      id[i] = -1;
      if (libre[i]) {
        if (N >= NMAX - 1) return false;
        celda[N] = i;
        id[i] = N++;
      }
    }
    if (!N) return false;
    for (int n = 0; n < N; n++) {
      nv[n] = 0;
      v[n][nv[n]++] = n;
      int pat = 0;
      for (int k = 0; k < 6; k++) {
        int c = vec(W, H, celda[n], k);
        if (c >= 0 && libre[c]) {
          v[n][nv[n]++] = id[c];
          pat |= 1 << k;
        }
      }
      s1[n] = pat;
    }
    static thread_local u8 q[NMAX];
    for (int s = 0; s < N; s++) {
      u8 *d = D[s];
      for (int i = 0; i < N; i++) d[i] = 255;
      int a = 0, b = 0, suma = 0, c2 = 0;
      q[b++] = s;
      d[s] = 0;
      while (a < b) {
        int x = q[a++];
        suma += d[x];
        if (d[x] <= 2) c2++;
        for (int k = 1; k < nv[x]; k++) {
          int y = v[x][k];
          if (d[y] == 255) {
            d[y] = d[x] + 1;
            q[b++] = y;
          }
        }
      }
      if (b < N) return false;
      s2[s] = mn(c2, 19);
      s3[s] = mn(suma * 2 / N, 31);
    }
    return true;
  }
};

// ---------- red ----------
constexpr int ND = 32; // casillas de cada tabla de distancias
struct alignas(64) Red {
  float eS[ND][D1], eA[ND][D1], eB[3][ND][D1], eM[3][64][D1], e1[64][D1], e2[20][D1], e3[32][D1],
      eT[3][D1]; // primera capa: tablas
  float W2[D1][D2], b2[D2];
  float Wg[D2][DG], bg[3][DG];
  float W3[D2][D2], Ug[DG][D2], b3[D2];
  float V1[4 * D2][DV], c1[3][DV], V2[DV], pad0[14], c2, c3;                       // valor
  float Q[2][D2][K], kap[2][ND][K], gat[8][K], own[ND][K], loc[2][D2], quieta[16]; // politica
};
constexpr int NPAR = sizeof(Red) / 4;
struct Estado {
  u8 h[3], p, tipo;
}; // tipo 0: mueve la presa y luego ellas; 1: mueven ellas; 2: mueve la presa y ellas descansan
struct Traza {
  int N;
  u8 ix[NMAX][11];
  u8 ord[NMAX][3];
  alignas(64) float x[NMAX][D1], y[NMAX][D2], z[NMAX][D2], q[NMAX][K];
  alignas(64) float g[D2], G[DG], r[4 * D2], v[DV];
  float o;
  float lg[3][7];
};
template <int I, int O> SIEMPRE void densa(const float *__restrict X, const float *__restrict W,
                                           const float *__restrict b, float *__restrict Y,
                                           int N) { // Y=relu(XW+b)
  constexpr int R = O / 16;
  const v16 *w = (const v16 *)W, *bb = (const v16 *)b;
  v16 cero = {};
  int c = 0;
  for (; c + 4 <= N; c += 4) {
    v16 a[4][R];
    for (int u = 0; u < 4; u++)
      for (int r = 0; r < R; r++) a[u][r] = bb[r];
    const float *x = X + c * I;
    for (int i = 0; i < I; i++)
      for (int u = 0; u < 4; u++) {
        float s = x[u * I + i];
        for (int r = 0; r < R; r++) a[u][r] += s * w[i * R + r];
      }
    for (int u = 0; u < 4; u++)
      for (int r = 0; r < R; r++) ((v16 *)(Y + (c + u) * O))[r] = a[u][r] > cero ? a[u][r] : cero;
  }
  for (; c < N; c++) {
    v16 a[R];
    for (int r = 0; r < R; r++) a[r] = bb[r];
    for (int i = 0; i < I; i++) {
      float s = X[c * I + i];
      for (int r = 0; r < R; r++) a[r] += s * w[i * R + r];
    }
    for (int r = 0; r < R; r++) ((v16 *)(Y + c * O))[r] = a[r] > cero ? a[r] : cero;
  }
}
struct Base {
  alignas(64) float b[3][NMAX][D1];
}; // parte que solo depende del mapa: se calcula una vez
static void prepara(const Red &R, const Mundo &m, Base &B) {
  for (int t = 0; t < 3; t++)
    for (int c = 0; c < m.N; c++)
      for (int r = 0; r < D1; r++)
        B.b[t][c][r] = R.e1[m.s1[c]][r] + R.e2[m.s2[c]][r] + R.e3[m.s3[c]][r] + R.eT[t][r];
}
SIEMPRE float aT(float o) {
  o = fmx(o, 0);
  return fmn((o + 1) * (o + 1) - 1, TMAX);
} // la red predice raiz(T+1)-1
// Qué ve cada casilla: lo lejos que está de todos y quién llega antes a ella. Solo se suman tablas
SIEMPRE void mira(const Red &R, const Mundo &m, const Estado &s, Traza &t, const Base *B) {
  int N = m.N, tp = s.tipo;
  t.N = N;
  const u8 *a = m.D[s.p], *h[3] = {m.D[s.h[0]], m.D[s.h[1]], m.D[s.h[2]]};
  v16 cero = {};
  // hasta donde llega la presa sin pasar por donde una cazadora llegaria antes
  u8 seg[NMAX], cola[NMAX], lle[NMAX];
  {
    static const i8 ant[3] = {1, 2, 0};
    int k0 = ant[tp];
    for (int c = 0; c < N; c++) {
      int b = mn(h[0][c], mn(h[1][c], h[2][c])) * 2 - k0;
      lle[c] = b < 0 ? 0 : b;
      seg[c] = 255;
    }
    int q = 0, n = 0;
    cola[n++] = s.p;
    seg[s.p] = 0;
    while (q < n) {
      int x = cola[q++], d = seg[x] + 1;
      for (int i = 1; i < m.nv[x]; i++) {
        int y = m.v[x][i];
        if (seg[y] == 255 && d < lle[y]) {
          seg[y] = d;
          cola[n++] = y;
        }
      }
    }
  }
  for (int c = 0; c < N; c++) {
    int b0 = h[0][c], b1 = h[1][c], b2 = h[2][c], q;
    if (b0 > b1) q = b0, b0 = b1, b1 = q;
    if (b1 > b2) q = b1, b1 = b2, b2 = q;
    if (b0 > b1) q = b0, b0 = b1, b1 = q;
    int A = a[c];
    u8 *i = t.ix[c];
    i[0] = mn(A, ND - 1);
    i[1] = mn(b0, ND - 1);
    i[2] = mn(b1, ND - 1);
    i[3] = mn(b2, ND - 1);
    i[4] = mx(0, mn(63, 2 * b0 - A + 24));
    i[5] = mx(0, mn(63, 2 * b1 - A + 24));
    i[6] = mx(0, mn(63, 2 * b2 - A + 24));
    i[7] = m.s1[c];
    i[8] = m.s2[c];
    i[9] = m.s3[c];
    i[10] = mn(seg[c], ND - 1);
    t.ord[c][0] = b0;
    v16 *x = (v16 *)t.x[c];
    if (B) {
      const v16 *e[9] = {(v16 *)R.eS[i[10]],   (v16 *)R.eA[i[0]],    (v16 *)R.eB[0][i[1]],
                         (v16 *)R.eB[1][i[2]], (v16 *)R.eB[2][i[3]], (v16 *)R.eM[0][i[4]],
                         (v16 *)R.eM[1][i[5]], (v16 *)R.eM[2][i[6]], (v16 *)B->b[tp][c]};
      for (int r = 0; r < D1 / 16; r++) {
        v16 u =
            e[0][r] + e[1][r] + e[2][r] + e[3][r] + e[4][r] + e[5][r] + e[6][r] + e[7][r] + e[8][r];
        x[r] = u > cero ? u : cero;
      }
      continue;
    }
    const v16 *e[12] = {(v16 *)R.eS[i[10]],   (v16 *)R.eA[i[0]],    (v16 *)R.eB[0][i[1]],
                        (v16 *)R.eB[1][i[2]], (v16 *)R.eB[2][i[3]], (v16 *)R.eM[0][i[4]],
                        (v16 *)R.eM[1][i[5]], (v16 *)R.eM[2][i[6]], (v16 *)R.e1[i[7]],
                        (v16 *)R.e2[i[8]],    (v16 *)R.e3[i[9]],    (v16 *)R.eT[tp]};
    for (int r = 0; r < D1 / 16; r++) {
      v16 u = e[0][r] + e[1][r] + e[2][r] + e[3][r] + e[4][r] + e[5][r] + e[6][r] + e[7][r] +
              e[8][r] + e[9][r] + e[10][r] + e[11][r];
      x[r] = u > cero ? u : cero;
    }
  }
}
SIEMPRE void resume(const float *X, float *Y, int N) { // el promedio de todas las casillas
  v16 S[D2 / 16] = {};
  for (int c = 0; c < N; c++)
    for (int r = 0; r < D2 / 16; r++) S[r] += ((v16 *)(X + c * D2))[r];
  for (int r = 0; r < D2 / 16; r++) ((v16 *)Y)[r] = S[r] * (1 / 128.f);
}
SIEMPRE void reparte(const Red &R, const float *G, float *b) { // el resumen vuelve a cada casilla
  v16 a[D2 / 16];
  for (int r = 0; r < D2 / 16; r++) a[r] = ((v16 *)R.b3)[r];
  for (int i = 0; i < DG; i++)
    for (int r = 0; r < D2 / 16; r++) a[r] += G[i] * ((v16 *)R.Ug[i])[r];
  for (int r = 0; r < D2 / 16; r++) ((v16 *)b)[r] = a[r];
}
SIEMPRE void junta(const Estado &s, Traza &t) { // el mundo, su resumen, la presa y las cazadoras
  resume(t.z[0], t.r, t.N);
  for (int r = 0; r < D2 / 16; r++) {
    ((v16 *)(t.r + D2))[r] = ((v16 *)t.g)[r];
    ((v16 *)(t.r + 2 * D2))[r] = ((v16 *)t.z[s.p])[r];
    ((v16 *)(t.r + 3 * D2))[r] =
        ((v16 *)t.z[s.h[0]])[r] + ((v16 *)t.z[s.h[1]])[r] + ((v16 *)t.z[s.h[2]])[r];
  }
}
// Qué jugada prefiere: cada casilla del mundo tira de cada movimiento según lo lejos que la deja
SIEMPRE void opina(const Red &R, const Mundo &m, const Estado &s, Traza &t) {
  int N = m.N, tp = s.tipo;
  const u8 *h[3] = {m.D[s.h[0]], m.D[s.h[1]], m.D[s.h[2]]};
  int L = tp == 1;
  for (int c = 0; c < N; c++) {
    v16 q = {};
    for (int i = 0; i < D2; i++) q += t.z[c][i] * ((v16 *)R.Q[L][i])[0];
    *(v16 *)t.q[c] = q;
  }
  for (int i = 0; i < (L ? 3 : 1); i++) {
    int n0 = L ? s.h[i] : s.p;
    static thread_local v16 w[NMAX];
    if (L)
      for (int c = 0; c < N; c++)
        w[c] = *(v16 *)t.q[c] * *(v16 *)R.gat[mn(h[i][c] - t.ord[c][0], 7)] *
               *(v16 *)R.own[mn(h[i][c], ND - 1)];
    else
      for (int c = 0; c < N; c++) w[c] = *(v16 *)t.q[c];
    for (int j = 0; j < m.nv[n0]; j++) {
      int n = m.v[n0][j];
      const u8 *d = m.D[n];
      v16 f = {};
      for (int c = 0; c < N; c++) f += w[c] * *(v16 *)R.kap[L][mn(d[c], ND - 1)];
      float l = 0;
      for (int k = 0; k < K; k++) l += f[k];
      l *= 1 / 16.f;
      for (int k = 0; k < D2; k++) l += t.z[n][k] * R.loc[L][k];
      if (!j) l += R.quieta[tp];
      t.lg[i][j] = l;
    }
  }
}
// clang-format off
//<ver red
static float adelante(const Red &R, const Mundo &m, const Estado &s, Traza &t,
                      const Base *B = nullptr) {
  const int N = m.N, turno = s.tipo;
  alignas(64) float b[D2];
  // cada casilla mira lo lejos que está de todos y quién llega antes a ella
  mira(R, m, s, t, B);
  densa<D1, D2>(t.x[0], R.W2[0], R.b2, t.y[0], N);
  // entre todas hacen un resumen del mundo, que vuelve a cada una
  resume(t.y[0], t.g, N);
  densa<D2, DG>(t.g, R.Wg[0], R.bg[turno], t.G, 1);
  reparte(R, t.G, b);
  densa<D2, D2>(t.y[0], R.W3[0], b, t.z[0], N);
  // con el mundo y lo que hay bajo los cuatro cuerpos, calcula cuánto queda
  junta(s, t);
  densa<4 * D2, DV>(t.r, R.V1[0], R.c1[turno], t.v, 1);
  float o = R.c2;
  for (int i = 0; i < DV; i++) o += t.v[i] * R.V2[i];
  t.o = o;
  // y cada casilla tira de la jugada que más le acerca lo que quiere
  opina(R, m, s, t);
  return aT(o); // en turnos
}
//ver>
// clang-format on
// Las multiplicaciones de una pasada, contadas capa a capa
static int multiplica(const Mundo &m, const Estado &s) {
  const int N = m.N, L = s.tipo == 1;
  int n = N * D1 * D2 + D2 + D2 * DG + DG * D2 + N * D2 * D2 + D2 + 4 * D2 * DV + DV + N * D2 * K;
  for (int i = 0; i < (L ? 3 : 1); i++)
    n += (L ? 2 * N * K : 0) + m.nv[L ? s.h[i] : s.p] * (N * K + 1 + D2);
  return n;
}
#ifdef ENTRENA
#include <cstring>
// perdida: (o-objetivo)^2 * pv + entropia cruzada * pp. Devuelve las dos. g acumula.
template <int I, int O> SIEMPRE void atras(const float *X, const float *W, const float *Y,
                                           float *gY, float *gW, float *gb, float *gX, int N) {
  constexpr int R = O / 16;
  v16 *gw = (v16 *)gW;
  const v16 *w = (const v16 *)W;
  for (int c = 0; c < N; c++) {
    v16 d[R];
    for (int r = 0; r < R; r++) {
      v16 y = ((v16 *)(Y + c * O))[r], z = {};
      d[r] = y > z ? ((v16 *)(gY + c * O))[r] : z;
      ((v16 *)(gY + c * O))[r] = d[r];
      if (gb) ((v16 *)gb)[r] += d[r];
    }
    for (int i = 0; i < I; i++) {
      float x = X[c * I + i];
      if (x != 0)
        for (int r = 0; r < R; r++) gw[i * R + r] += x * d[r];
      if (gX) {
        v16 a = {};
        for (int r = 0; r < R; r++) a += d[r] * w[i * R + r];
        float s = 0;
        for (int k = 0; k < 16; k++) s += a[k];
        gX[c * I + i] += s;
      }
    }
  }
}
struct Perd {
  double v = 0, p = 0, e = 0;
};
static void aprende(const Red &R, const Mundo &m, const Estado &s, const float *pi, float objT,
                    float pv, float pp, Traza &t, Red &g, Perd &P) {
  adelante(R, m, s, t);
  int N = m.N, tp = s.tipo, L = tp == 1;
  static thread_local Traza b;
  memset(b.x, 0, N * D1 * 4);
  memset(b.y, 0, N * D2 * 4);
  memset(b.z, 0, N * D2 * 4);
  memset(b.q, 0, N * K * 4);
  memset(b.g, 0, sizeof b.g);
  memset(b.G, 0, sizeof b.G);
  memset(b.r, 0, sizeof b.r);
  float ob = raiz(objT + 1) - 1, e = t.o - ob;
  P.v += e * e;
  float ge = 2 * (e > 1 ? 1 : e < -1 ? -1 : e) * pv;
  g.c2 += ge;
  alignas(64) float gv[DV];
  for (int i = 0; i < DV; i++) {
    g.V2[i] += ge * t.v[i];
    gv[i] = ge * R.V2[i];
  }
  atras<4 * D2, DV>(t.r, R.V1[0], t.v, gv, g.V1[0], g.c1[tp], b.r, 1);
  const u8 *h[3] = {m.D[s.h[0]], m.D[s.h[1]], m.D[s.h[2]]};
  for (int i = 0; i < (L ? 3 : 1); i++) {
    int n0 = L ? s.h[i] : s.p, nn = m.nv[n0];
    float mxl = -1e9, S = 0, p[7];
    for (int j = 0; j < nn; j++) mxl = fmx(mxl, t.lg[i][j]);
    float med = 0;
    for (int j = 0; j < nn; j++) {
      S += p[j] = expo(t.lg[i][j] - mxl);
      med += t.lg[i][j] / nn;
    }
    const float *o = pi + i * 7;
    v16 gw[NMAX];
    for (int c = 0; c < N; c++) gw[c] = v16{};
    static thread_local v16 w[NMAX];
    if (L)
      for (int c = 0; c < N; c++)
        w[c] = *(v16 *)t.q[c] * *(v16 *)R.gat[mn(h[i][c] - t.ord[c][0], 7)] *
               *(v16 *)R.own[mn(h[i][c], ND - 1)];
    else
      for (int c = 0; c < N; c++) w[c] = *(v16 *)t.q[c];
    for (int j = 0; j < nn; j++) {
      p[j] /= S;
      if (o[j] > 0) {
        P.p -= o[j] * __builtin_logf(p[j] + 1e-9f);
        P.e -= o[j] * __builtin_logf(o[j]);
      }
      float d = (p[j] - o[j] + .004f * (t.lg[i][j] - med)) * pp;
      int n = m.v[n0][j];
      const u8 *dd = m.D[n];
      if (!j) g.quieta[tp] += d;
      for (int k = 0; k < D2; k++) {
        g.loc[L][k] += d * t.z[n][k];
        b.z[n][k] += d * R.loc[L][k];
      }
      float f = d / 16;
      for (int c = 0; c < N; c++) {
        int q = mn(dd[c], ND - 1);
        *(v16 *)g.kap[L][q] += f * w[c];
        gw[c] += f * *(v16 *)R.kap[L][q];
      }
    }
    for (int c = 0; c < N; c++) {
      if (L) {
        int a = mn(h[i][c] - t.ord[c][0], 7), o2 = mn(h[i][c], ND - 1);
        v16 q = *(v16 *)t.q[c], G1 = *(v16 *)R.gat[a], G2 = *(v16 *)R.own[o2];
        *(v16 *)g.gat[a] += gw[c] * q * G2;
        *(v16 *)g.own[o2] += gw[c] * q * G1;
        *(v16 *)b.q[c] += gw[c] * G1 * G2;
      } else *(v16 *)b.q[c] += gw[c];
    }
  }
  for (int c = 0; c < N; c++)
    for (int i = 0; i < D2; i++) {
      *(v16 *)g.Q[L][i] += t.z[c][i] * *(v16 *)b.q[c];
      v16 a = *(v16 *)R.Q[L][i] * *(v16 *)b.q[c];
      float s2 = 0;
      for (int k = 0; k < K; k++) s2 += a[k];
      b.z[c][i] += s2;
    }
  for (int c = 0; c < N; c++)
    for (int i = 0; i < D2; i++) b.z[c][i] += b.r[i] * (1 / 128.f);
  for (int i = 0; i < D2; i++) {
    b.g[i] += b.r[D2 + i];
    b.z[s.p][i] += b.r[2 * D2 + i];
    for (int k = 0; k < 3; k++) b.z[s.h[k]][i] += b.r[3 * D2 + i];
  }
  alignas(64) float gb[D2] = {};
  atras<D2, D2>(t.y[0], R.W3[0], t.z[0], b.z[0], g.W3[0], gb, b.y[0], N);
  for (int i = 0; i < D2; i++) g.b3[i] += gb[i];
  for (int i = 0; i < DG; i++)
    for (int k = 0; k < D2; k++) {
      g.Ug[i][k] += t.G[i] * gb[k];
      b.G[i] += R.Ug[i][k] * gb[k];
    }
  atras<D2, DG>(t.g, R.Wg[0], t.G, b.G, g.Wg[0], g.bg[tp], b.g, 1);
  for (int c = 0; c < N; c++)
    for (int i = 0; i < D2; i++) b.y[c][i] += b.g[i] * (1 / 128.f);
  atras<D1, D2>(t.x[0], R.W2[0], t.y[0], b.y[0], g.W2[0], g.b2, b.x[0], N);
  for (int c = 0; c < N; c++) {
    const u8 *i = t.ix[c];
    float *e2[12] = {g.eS[i[10]],   g.eA[i[0]],    g.eB[0][i[1]], g.eB[1][i[2]],
                     g.eB[2][i[3]], g.eM[0][i[4]], g.eM[1][i[5]], g.eM[2][i[6]],
                     g.e1[i[7]],    g.e2[i[8]],    g.e3[i[9]],    g.eT[tp]};
    for (int r = 0; r < D1 / 16; r++) {
      v16 x = ((v16 *)t.x[c])[r], z = {}, d = x > z ? ((v16 *)b.x[c])[r] : z;
      for (int k = 0; k < 12; k++) ((v16 *)e2[k])[r] += d;
    }
  }
}
#endif
