#pragma once
// «La que caza» en mundos grandes y con más cazadoras: de tres a ocho, hasta 1.024 sitios. Es la misma red, con los
// mismos números; no se entrena nada. Lo único que cambia es cómo se le enseña el mundo:
//  - mira solo el barrio de la presa (los VENTANA sitios más cercanos a ella), del tamaño de los mundos en que practicó;
//  - de cada sitio ve las tres cazadoras que antes llegan, haya las que haya;
//  - a la que está lejos se le acortan las distancias, para que lo que ve sea como lo que vio al practicar.
#include "../cerebro.h"
constexpr int GN = 1024, GC = 1728, KM = 8, GV = 256 + 7 * KM;
struct Ajustes {
  int ventana = 146, lejos = 20, activas = KM, juntas = 0, raiz = 0; // juntas: cuántas jugadas de las seis a la vez se comparan, y en la primera, raiz
  float suma = 1; // 146: sitios que tenían de media los mundos en que practicó
};
static Ajustes AJ;
struct MundoG {
  int W, H, N;
  u8 libre[GC];
  short id[GC], celda[GN];
  short v[GN][7];
  u8 nv[GN], s1[GN], s2[GN], s3[GN];
  alignas(64) u8 D[GN][GN];
  short cerca[GN][256];
  static int vec(int W, int H, int c, int k) { return Mundo::vec(W, H, c, k); }
  bool cierra() {
    N = 0;
    for (int i = 0; i < W * H; i++) {
      id[i] = -1;
      if (libre[i]) {
        if (N >= GN) return false;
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
    static thread_local short q[GN];
    for (int s = 0; s < N; s++) {
      u8 *d = D[s];
      for (int i = 0; i < GN; i++) d[i] = 255;
      int a = 0, b = 0, c2 = 0, suma = 0, cu = 0;
      q[b++] = s;
      d[s] = 0;
      while (a < b) {
        int x = q[a++];
        if (d[x] <= 2) c2++;
        if (cu < 146) suma += d[x], cu++;
        for (int k = 1; k < nv[x]; k++) {
          int y = v[x][k];
          if (d[y] == 255) {
            d[y] = mn(254, d[x] + 1);
            q[b++] = y;
          }
        }
      }
      if (b < N) return false;
      for (int i = 0; i < 256; i++) cerca[s][i] = i < N ? q[i] : -1;
      s2[s] = mn(c2, 19);
      s3[s] = mn(suma * 2 / cu, 31);
    }
    return true;
  }
};
struct EstadoG {
  short h[KM];
  short p;
  u8 tipo;
}; // tipo: como en cerebro.h
SIEMPRE bool cogida(const EstadoG &s, int K) {
  for (int i = 0; i < K; i++)
    if (s.h[i] == s.p) return true;
  return false;
}
// VEL: pasos que da la presa por cada uno de ellas. tipo 0: mueve ella y luego ellas; 1: mueven ellas; 2: mueve ella y
// descansan; 3: descansan dos. adelanto(): turnos que llevan andados ellas según a quién le toque
static int VEL = 2;
SIEMPRE int adelanto(int tipo) { return tipo == 1 ? VEL : VEL - 1 - (tipo ? tipo - 1 : 0); }
SIEMPRE int sigue(int tipo) { return tipo == 0 ? 1 : tipo == 1 ? (VEL == 1 ? 0 : VEL) : tipo == 2 ? 0 : 2; }
typedef u8 b64 __attribute__((vector_size(64)));
SIEMPRE b64 bmin(b64 a, b64 b) { return a < b ? a : b; }
SIEMPRE b64 bmax(b64 a, b64 b) { return a > b ? a : b; }
struct BaseG {
  alignas(64) float b[3][GN][D1];
};
static void preparaG(const Red &R, const MundoG &m, BaseG &B) {
  for (int t = 0; t < 3; t++)
    for (int c = 0; c < m.N; c++)
      for (int r = 0; r < D1; r++)
        B.b[t][c][r] = R.e1[m.s1[c]][r] + R.e2[m.s2[c]][r] + R.e3[m.s3[c]][r] + R.eT[t][r];
}
struct TrazaG {
  alignas(64) u8 b0[GN], b1[GN], b2[GN], seg[GN]; // las tres que antes llegan a cada sitio, y hasta dónde llega la presa
  short en[GN], sit[GV];                          // dónde está cada sitio en el barrio
  short cola[GN];
  alignas(64) float x[GV][D1], y[GV][D2], z[GV][D2], q[GV][K], w[GV][K];
  alignas(64) float g[D2], G[DG], r[4 * D2], v[DV];
  float o, lg[KM][7];
  int M;
};
template <int I, int O> static void densaG(const float *X, const float *W, const float *b, float *Y,
                                           int N) {
  densa<I, O>(X, W, b, Y, N);
}
static float adelanteG(const Red &R, const MundoG &m, int KK, const EstadoG &s, TrazaG &t,
                       const BaseG &B) {
  const int N = m.N, tp = s.tipo, NB = (N + 63) / 64;
  const u8 *a = m.D[s.p];
  { // las tres más cercanas, de todos los sitios a la vez
    b64 *A0 = (b64 *)t.b0, *A1 = (b64 *)t.b1, *A2 = (b64 *)t.b2;
    for (int k = 0; k < NB; k++) {
      b64 u0 = (b64{} == 0), u1 = u0, u2 = u0;
      u0 = u1 = u2 = b64{} + (u8)255;
      for (int i = 0; i < KK; i++) {
        b64 q = ((const b64 *)m.D[s.h[i]])[k], n0 = bmin(u0, q), x0 = bmax(u0, q),
            n1 = bmin(u1, x0), x1 = bmax(u1, x0);
        u0 = n0;
        u1 = n1;
        u2 = bmin(u2, x1);
      }
      A0[k] = u0;
      A1[k] = u1;
      A2[k] = u2;
    }
  }
  // el barrio: los sitios más cercanos a la presa, y luego los que pisan o pueden pisar ellas y ella
  int M = mn(N, AJ.ventana), T = M;
  const short *ce = m.cerca[s.p];
  for (int i = 0; i < N; i++) t.en[i] = -1;
  for (int i = 0; i < M; i++) t.sit[i] = ce[i], t.en[ce[i]] = i;
  auto mete = [&](int c) {
    if (t.en[c] < 0) t.en[c] = T, t.sit[T++] = c;
  };
  if (M < N) {
    if (tp == 1) {
      for (int i = 0; i < KK; i++)
        for (int j = 0; j < m.nv[s.h[i]]; j++) mete(m.v[s.h[i]][j]);
    } else {
      for (int i = 0; i < KK; i++) mete(s.h[i]);
    }
  }
  { // hasta dónde llega la presa sin pasar por donde una cazadora llegaría antes
    int k0 = adelanto(tp), q = 0, n = 0;
    for (int k = 0; k < NB; k++) ((b64 *)t.seg)[k] = b64{} + (u8)255;
    t.cola[n++] = s.p;
    t.seg[s.p] = 0;
    while (q < n) {
      int x = t.cola[q++], d = t.seg[x] + 1;
      if (d >= ND) break;
      for (int i = 1; i < m.nv[x]; i++) {
        int y = m.v[x][i];
        if (t.seg[y] == 255 && d < t.b0[y] * VEL - k0) {
          t.seg[y] = d;
          t.cola[n++] = y;
        }
      }
    }
  }
  const int LE = AJ.lejos;
  v16 cero = {};
  for (int u = 0; u < T; u++) {
    int c = t.sit[u], A = mn(a[c], 31), b0 = mn(t.b0[c], LE), b1 = mn(t.b1[c], LE),
        b2 = mn(t.b2[c], LE);
    const v16 *e[9] = {(v16 *)R.eS[mn(t.seg[c], ND - 1)],
                       (v16 *)R.eA[A],
                       (v16 *)R.eB[0][b0],
                       (v16 *)R.eB[1][b1],
                       (v16 *)R.eB[2][b2],
                       (v16 *)R.eM[0][mx(0, mn(63, 2 * b0 - A + 24))],
                       (v16 *)R.eM[1][mx(0, mn(63, 2 * b1 - A + 24))],
                       (v16 *)R.eM[2][mx(0, mn(63, 2 * b2 - A + 24))],
                       (v16 *)B.b[tp][c]};
    v16 *x = (v16 *)t.x[u];
    for (int r = 0; r < D1 / 16; r++) {
      v16 q = e[0][r];
      for (int k = 1; k < 9; k++) q += e[k][r];
      x[r] = q > cero ? q : cero;
    }
  }
  const float esc = AJ.suma;
  alignas(64) float b[D2];
  densa<D1, D2>(t.x[0], R.W2[0], R.b2, t.y[0], T);
  resume(t.y[0], t.g, M);
  for (int i = 0; i < D2; i++) t.g[i] *= esc;
  densa<D2, DG>(t.g, R.Wg[0], R.bg[tp], t.G, 1);
  reparte(R, t.G, b);
  densa<D2, D2>(t.y[0], R.W3[0], b, t.z[0], T);
  // el mundo, su resumen, la presa y las tres cazadoras que tiene más cerca
  resume(t.z[0], t.r, M);
  int tres[3] = {0, 1, 2};
  if (KK > 3) {
    int n = 0;
    for (int i = 0; i < KK; i++) {
      int d = m.D[s.h[i]][s.p], j = n < 3 ? n++ : 2;
      if (j == 2 && n == 3 && i >= 3 && d >= m.D[s.h[tres[2]]][s.p]) continue;
      while (j > 0 && m.D[s.h[tres[j - 1]]][s.p] > d) tres[j] = tres[j - 1], j--;
      tres[j] = i;
    }
  }
  for (int r = 0; r < D2; r++) {
    t.r[r] *= esc;
    t.r[D2 + r] = t.g[r];
    t.r[2 * D2 + r] = t.z[t.en[s.p]][r];
    t.r[3 * D2 + r] = t.z[t.en[s.h[tres[0]]]][r] + t.z[t.en[s.h[tres[1]]]][r] + t.z[t.en[s.h[tres[2]]]][r];
  }
  densa<4 * D2, DV>(t.r, R.V1[0], R.c1[tp], t.v, 1);
  float o = R.c2;
  for (int i = 0; i < DV; i++) o += t.v[i] * R.V2[i];
  t.o = o;
  // qué jugada prefiere cada una
  const int L = tp == 1;
  for (int u = 0; u < M; u++) {
    v16 q = {};
    for (int i = 0; i < D2; i++) q += t.z[u][i] * ((v16 *)R.Q[L][i])[0];
    *(v16 *)t.q[u] = q;
  }
  for (int i = 0; i < (L ? KK : 1); i++) {
    int n0 = L ? s.h[i] : s.p, off = 0;
    const u8 *hi = m.D[n0];
    if (L) {
      off = mx(0, hi[s.p] - LE + 4);
      for (int u = 0; u < M; u++) {
        int c = t.sit[u];
        *(v16 *)t.w[u] = *(v16 *)t.q[u] * *(v16 *)R.gat[mx(0, mn(hi[c] - t.b0[c], 7))] *
                         *(v16 *)R.own[mx(0, mn(hi[c] - off, ND - 1))];
      }
    } else
      for (int u = 0; u < M; u++) *(v16 *)t.w[u] = *(v16 *)t.q[u];
    for (int j = 0; j < m.nv[n0]; j++) {
      int n = m.v[n0][j];
      const u8 *d = m.D[n];
      v16 f = {};
      for (int u = 0; u < M; u++) f += *(v16 *)t.w[u] * *(v16 *)R.kap[L][mx(0, mn(d[t.sit[u]] - off, ND - 1))];
      float l = 0;
      for (int k = 0; k < K; k++) l += f[k];
      l *= esc / 16.f;
      for (int k = 0; k < D2; k++) l += t.z[t.en[n]][k] * R.loc[L][k];
      if (!j) l += R.quieta[tp];
      t.lg[i][j] = l;
    }
  }
  return aT(o);
}
// La regla a mano, para las que haya: cuántos sitios alcanza la presa antes que nadie y lo lejos que están
struct ReglaG {
  float libres = 1, lejos = .6f;
  int cerca = KM; // cuántas cuentan en «lo lejos que están» (las más cercanas a la presa)
  float turnos(const MundoG &m, int KK, const EstadoG &s) const {
    alignas(64) u8 b0[GN], vis[GN];
    short cola[GN];
    int NB = (m.N + 63) / 64, k0 = adelanto(s.tipo);
    for (int k = 0; k < NB; k++) {
      b64 u = ((const b64 *)m.D[s.h[0]])[k];
      for (int i = 1; i < KK; i++) u = bmin(u, ((const b64 *)m.D[s.h[i]])[k]);
      ((b64 *)b0)[k] = u;
      ((b64 *)vis)[k] = b64{};
    }
    int n = 0, q = 0, d = 0, fin = 1;
    cola[n++] = s.p;
    vis[s.p] = 1;
    while (q < n) {
      if (q == fin) fin = n;
      d++;
      for (int hasta = n; q < hasta;) {
        int x = cola[q++];
        for (int i = 1; i < m.nv[x]; i++) {
          int y = m.v[x][i];
          if (!vis[y] && d < b0[y] * VEL - k0) vis[y] = 1, cola[n++] = y;
        }
      }
    }
    int dd[KM], S = 0;
    for (int i = 0; i < KK; i++) dd[i] = m.D[s.h[i]][s.p];
    if (cerca < KK) {
      for (int i = 1; i < KK; i++) {
        int x = dd[i], j = i;
        while (j > 0 && dd[j - 1] > x) dd[j] = dd[j - 1], j--;
        dd[j] = x;
      }
      for (int i = 0; i < cerca; i++) S += dd[i];
    } else
      for (int i = 0; i < KK; i++) S += dd[i];
    return libres * n + lejos * S;
  }
};
