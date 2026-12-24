#pragma once
// La red de los mundos grandes: seis cazadoras, hasta mil sitios y una presa el triple de rápida. Mismo tamaño de red haya lo
// que haya: mira MC sitios junto a la presa y ML repartidos por todo el mundo, cada uno con el peso de los que representa.
#include "grande.h"
constexpr int NR = 64, MC = 48, ML = 96, MS = MC + ML, MT = MS + 7 * KM, NF = 32; // NF: medidas del conjunto: el terreno justo, por dónde se escapa y lo lejos que está cada una
struct Reloj { float gam, lg, tmax, escala, nunca; };
constexpr Reloj CORTO = {GAM, LG, 120, 5, .0139f}, LARGO = {.985f, .0151136f, 300, 10, .01074f};
// lo que se calcula una vez por mundo: los sitios repartidos (cada uno, el más lejano a los anteriores) y a cuántos representa
struct Reparto { short s[ML]; float w[ML]; int n; };
static void reparto(const MundoG &m, Reparto &r) {
  static thread_local u8 d[GN]; static thread_local short de[GN];
  int x = 0;
  for (int i = 0; i < m.N; i++) d[i] = 255, x = m.D[0][i] > m.D[0][x] ? i : x;
  r.n = mn(ML, m.N);
  for (int k = 0; k < r.n; k++) {
    r.s[k] = x; r.w[k] = 0;
    int b = 0;
    for (int i = 0; i < m.N; i++) { if (m.D[x][i] < d[i]) d[i] = m.D[x][i], de[i] = k; if (d[i] > d[b]) b = i; }
    x = b;
  }
  for (int i = 0; i < m.N; i++) r.w[de[i]] += 1;
  for (int k = 0; k < r.n; k++) r.w[k] *= 98.f / m.N;
}
struct alignas(64) RedG {
  float eS[NR][D1], eA[NR][D1], eB[3][NR][D1], eM[3][NR][D1], eC[8][D1], eR[16][D1], e1[64][D1], e2[20][D1], e3[32][D1], eT[4][D1], eH[KM + 1][D1], eN[16][D1];
  float W2[D1][D2], b2[D2], Wg[2 * D2 + NF][DG], bg[4][DG], W3[D2][D2], Ug[DG][D2], b3[D2];
  float V1[7 * D2 + NF][DV], c1[4][DV], V2[DV], pad0[14], c2, c3;
  float Q[2][D2][K], kap[2][2][NR][K], gat[16][K], own[2][NR][K], loc[2][D2], quieta[16];
};
constexpr int NPG = sizeof(RedG) / 4;
struct BaseR { alignas(64) float b[4][GN][D1]; };
static void preparaR(const RedG &R, const MundoG &m, int KK, BaseR &B) {
  int n = mn(15, m.N / 64);
  for (int t = 0; t < 4; t++) for (int c = 0; c < m.N; c++) for (int r = 0; r < D1; r++)
    B.b[t][c][r] = R.e1[m.s1[c]][r] + R.e2[m.s2[c]][r] + R.e3[m.s3[c]][r] + R.eT[t][r] + R.eH[KK][r] + R.eN[n][r];
}
SIEMPRE int margen(int x) { return x < -24 ? 0 : x < 24 ? x + 24 : mn(63, 48 + (x - 24) / 4); }
SIEMPRE int tope(int d) { return d < NR ? d : NR - 1; }
struct TrazaR {
  alignas(64) u8 b0[GN], b1[GN], b2[GN], cu[GN], seg[GN];
  short en[GN], sit[MT], cola[GN];
  u8 ix[MT][13];
  alignas(64) float x[MT][D1], y[MT][D2], z[MT][D2], q[MS][K], w[MS][K], pes[MS];
  alignas(64) float g[2 * D2 + NF], G[DG], r[7 * D2 + NF], v[DV];
  float o, lg[KM][7];
  int T, nl, n, tres[3];
  u8 ga[KM][MS], ow[KM][MS]; int off[KM];
};
static float adelanteR(const RedG &R, const MundoG &m, const Reparto &rp, int KK, const EstadoG &s, TrazaR &t, const BaseR *B) {
  const int N = m.N, tp = s.tipo, NB = (N + 63) / 64, L = tp == 1;
  { // las tres que antes llegan a cada sitio, y cuántas llegan casi a la vez
    b64 *A0 = (b64 *)t.b0, *A1 = (b64 *)t.b1, *A2 = (b64 *)t.b2, *CU = (b64 *)t.cu;
    for (int k = 0; k < NB; k++) {
      b64 u0 = b64{} + (u8)200, u1 = u0, u2 = u0, c = {};
      for (int i = 0; i < KK; i++) { b64 q = ((const b64 *)m.D[s.h[i]])[k], n0 = bmin(u0, q), x0 = bmax(u0, q), n1 = bmin(u1, x0), x1 = bmax(u1, x0); u0 = n0; u1 = n1; u2 = bmin(u2, x1); }
      b64 l = u0 + (u8)3, uno = b64{} + (u8)1;
      for (int i = 0; i < KK; i++) { b64 q = ((const b64 *)m.D[s.h[i]])[k]; c += q < l ? uno : b64{}; }
      A0[k] = u0; A1[k] = u1; A2[k] = u2; CU[k] = c;
    }
  }
  int n = 0, puertas = 0, hondo = 0, cerca12 = 0;
  { int k0 = adelanto(tp), q = 0; for (int k = 0; k < NB; k++) ((b64 *)t.seg)[k] = b64{} + (u8)255;
    t.cola[n++] = s.p; t.seg[s.p] = 0;
    while (q < n) { int x = t.cola[q++], d = mn(t.seg[x] + 1, 250); hondo = d; cerca12 += d <= 12; for (int i = 1; i < m.nv[x]; i++) { int y = m.v[x][i]; if (t.seg[y] == 255) { if (d < t.b0[y] * VEL - k0) t.seg[y] = d, t.cola[n++] = y; else puertas++; } } } }
  t.n = n;
  int T = 0, nc = mn(N, MC);
  for (int k = 0; k < N; k++) t.en[k] = -1;
  const short *ce = m.cerca[s.p];
  for (int i = 0; i < nc; i++) t.pes[T] = 1, t.en[ce[i]] = T, t.sit[T++] = ce[i];
  t.nl = T;
  for (int i = 0; i < rp.n; i++) { int c = rp.s[i]; t.pes[T] = rp.w[i]; if (t.en[c] < 0) t.en[c] = T; t.sit[T++] = c; }
  const int M = T;
  auto mete = [&](int c) { if (t.en[c] < 0) t.en[c] = T, t.sit[T++] = c; };
  for (int j = 0; j < m.nv[s.p]; j++) mete(m.v[s.p][j]);
  if (L) for (int i = 0; i < KK; i++) for (int j = 0; j < m.nv[s.h[i]]; j++) mete(m.v[s.h[i]][j]);
  else for (int i = 0; i < KK; i++) mete(s.h[i]);
  t.T = T;
  const u8 *a = m.D[s.p];
  int rr = mn(15, (int)(raiz((float)n) * .5f)), nn = mn(15, N / 64);
  v16 cero = {};
  for (int u = 0; u < T; u++) {
    int c = t.sit[u], A = a[c], b0 = t.b0[c], b1 = t.b1[c], b2 = t.b2[c];
    u8 *i = t.ix[u];
    i[0] = t.seg[c] == 255 ? 63 : mn(t.seg[c], 62); i[1] = tope(A); i[2] = tope(b0); i[3] = tope(b1); i[4] = tope(b2);
    i[5] = margen(VEL * b0 - A); i[6] = margen(VEL * b1 - A); i[7] = margen(VEL * b2 - A); i[8] = mn(t.cu[c], 7); i[9] = rr; i[10] = m.s1[c]; i[11] = m.s2[c]; i[12] = m.s3[c];
    const v16 *e[16] = {(v16 *)R.eS[i[0]], (v16 *)R.eA[i[1]], (v16 *)R.eB[0][i[2]], (v16 *)R.eB[1][i[3]], (v16 *)R.eB[2][i[4]], (v16 *)R.eM[0][i[5]], (v16 *)R.eM[1][i[6]], (v16 *)R.eM[2][i[7]], (v16 *)R.eC[i[8]], (v16 *)R.eR[rr]};
    int ne = 10;
    if (B) e[ne++] = (v16 *)B->b[tp][c];
    else e[10] = (v16 *)R.e1[i[10]], e[11] = (v16 *)R.e2[i[11]], e[12] = (v16 *)R.e3[i[12]], e[13] = (v16 *)R.eT[tp], e[14] = (v16 *)R.eH[KK], e[15] = (v16 *)R.eN[nn], ne = 16;
    v16 *x = (v16 *)t.x[u];
    for (int r = 0; r < D1 / 16; r++) { v16 q = e[0][r]; for (int k = 1; k < ne; k++) q += e[k][r]; x[r] = q > cero ? q : cero; }
  }
  auto junta2 = [&](const float (*Y)[D2], float *o) { // el promedio de cerca y el de todo el mundo
    v16 S[2][D2 / 16] = {};
    for (int u = 0; u < M; u++) for (int r = 0; r < D2 / 16; r++) S[u >= t.nl][r] += t.pes[u] * ((v16 *)Y[u])[r];
    for (int k = 0; k < 2; k++) for (int r = 0; r < D2 / 16; r++) ((v16 *)(o + k * D2))[r] = S[k][r] * (1 / 64.f);
  };
  { // las medidas del conjunto
    float *f = t.g + 2 * D2, rn = raiz((float)n); int dd[KM], S = 0;
    for (int i = 0; i < NF; i++) f[i] = 0;
    f[0] = rn / 16; f[1] = (float)n / N; f[18] = fmn(1, n / 64.f);
    { float c = fmn(rn / 2, 14.999f); int b = (int)c; f[2 + b] = 1 - (c - b); f[3 + b] = c - b; }
    for (int i = 0; i < KK; i++) { int d = a[s.h[i]], j = i; S += d; while (j > 0 && dd[j - 1] > d) dd[j] = dd[j - 1], j--; dd[j] = d; }
    int c10 = 0; for (int i = 0; i < KK; i++) { if (i < 6) f[19 + i] = dd[i] / 32.f; c10 += dd[i] <= 10; }
    f[25] = S / (32.f * KK); f[26] = hondo / 48.f; f[27] = (float)c10 / KK; f[28] = N / 1024.f; f[29] = raiz((float)puertas) / 8; f[30] = cerca12 / 128.f; f[31] = fmn(1, puertas / 24.f);
    for (int i = 0; i < NF; i++) t.r[7 * D2 + i] = f[i];
  }
  densa<D1, D2>(t.x[0], R.W2[0], R.b2, t.y[0], T);
  junta2(t.y, t.g);
  densa<2 * D2 + NF, DG>(t.g, R.Wg[0], R.bg[tp], t.G, 1);
  alignas(64) float b[D2];
  { v16 q[D2 / 16]; for (int r = 0; r < D2 / 16; r++) q[r] = ((v16 *)R.b3)[r]; for (int i = 0; i < DG; i++) for (int r = 0; r < D2 / 16; r++) q[r] += t.G[i] * ((v16 *)R.Ug[i])[r]; for (int r = 0; r < D2 / 16; r++) ((v16 *)b)[r] = q[r]; }
  densa<D2, D2>(t.y[0], R.W3[0], b, t.z[0], T);
  junta2(t.z, t.r);
  { int o[KM]; for (int i = 0; i < KK; i++) { int d = a[s.h[i]], j = i; while (j > 0 && a[s.h[o[j - 1]]] > d) o[j] = o[j - 1], j--; o[j] = i; } for (int k = 0; k < 3; k++) t.tres[k] = o[k]; }
  for (int r = 0; r < D2; r++) {
    t.r[2 * D2 + r] = t.g[r]; t.r[3 * D2 + r] = t.g[D2 + r]; t.r[4 * D2 + r] = t.z[t.en[s.p]][r];
    t.r[5 * D2 + r] = t.z[t.en[s.h[t.tres[0]]]][r] + t.z[t.en[s.h[t.tres[1]]]][r] + t.z[t.en[s.h[t.tres[2]]]][r];
    float S = 0; for (int i = 0; i < KK; i++) S += t.z[t.en[s.h[i]]][r]; t.r[6 * D2 + r] = S * (3.f / KK);
  }
  densa<7 * D2 + NF, DV>(t.r, R.V1[0], R.c1[tp], t.v, 1);
  float o = R.c2;
  for (int i = 0; i < DV; i++) o += t.v[i] * R.V2[i];
  t.o = o;
  for (int u = 0; u < M; u++) { v16 q = {}; for (int i = 0; i < D2; i++) q += t.z[u][i] * ((v16 *)R.Q[L][i])[0]; *(v16 *)t.q[u] = q * t.pes[u]; }
  for (int i = 0; i < (L ? KK : 1); i++) {
    int n0 = L ? s.h[i] : s.p; const u8 *hi = m.D[n0];
    for (int u = 0; u < M; u++) {
      v16 q = *(v16 *)t.q[u];
      if (L) { int c = t.sit[u], d = hi[c] - t.b0[c], g = d > 0 ? 8 + mn(d - 1, 7) : mn(t.b1[c] - t.b0[c], 7), w = tope(hi[c]); t.ga[i][u] = g; t.ow[i][u] = w; q *= *(v16 *)R.gat[g] * *(v16 *)R.own[u >= t.nl][w]; }
      *(v16 *)t.w[u] = q;
    }
    for (int j = 0; j < m.nv[n0]; j++) {
      int n = m.v[n0][j]; const u8 *d = m.D[n]; v16 f = {};
      for (int u = 0; u < t.nl; u++) f += *(v16 *)t.w[u] * *(v16 *)R.kap[L][0][tope(d[t.sit[u]])];
      for (int u = t.nl; u < M; u++) f += *(v16 *)t.w[u] * *(v16 *)R.kap[L][1][tope(d[t.sit[u]])];
      float l = 0; for (int k = 0; k < K; k++) l += f[k];
      l *= 1 / 16.f; const float *zn = t.z[t.en[n]];
      for (int k = 0; k < D2; k++) l += zn[k] * R.loc[L][k];
      if (!j) l += R.quieta[tp];
      t.lg[i][j] = l;
    }
  }
  float oo = fmx(o, 0);
  return fmn((oo + 1) * (oo + 1) - 1, LARGO.tmax);
}
#ifdef ENTRENA
// objetivo: turnos objT (en raíz) y, por cada una que mueve, a qué jugada ir (pi) y cuánto fiarse (fe)
static void aprendeR(const RedG &R, const MundoG &m, const Reparto &rp, int KK, const EstadoG &s, const float *pi, const float *fe, float objT, float pv, float pp, TrazaR &t, RedG &g, Perd &P) {
  adelanteR(R, m, rp, KK, s, t, nullptr);
  int T = t.T, M = t.nl + rp.n, tp = s.tipo, L = tp == 1;
  static thread_local TrazaR b;
  memset(b.x, 0, T * D1 * 4); memset(b.y, 0, T * D2 * 4); memset(b.z, 0, T * D2 * 4); memset(b.q, 0, M * K * 4); memset(b.g, 0, sizeof b.g); memset(b.G, 0, sizeof b.G); memset(b.r, 0, sizeof b.r);
  float ob = raiz(objT + 1) - 1, e = t.o - ob; P.v += e * e;
  float ge = 2 * (e > 1 ? 1 : e < -1 ? -1 : e) * pv; g.c2 += ge;
  alignas(64) float gv[DV];
  for (int i = 0; i < DV; i++) g.V2[i] += ge * t.v[i], gv[i] = ge * R.V2[i];
  atras<7 * D2 + NF, DV>(t.r, R.V1[0], t.v, gv, g.V1[0], g.c1[tp], b.r, 1);
  for (int i = 0; i < (L ? KK : 1); i++) {
    int n0 = L ? s.h[i] : s.p, nn = m.nv[n0]; if (fe[i] <= 0) continue;
    float mxl = -1e9, S = 0, p[7], med = 0; const float *o = pi + i * 7;
    for (int j = 0; j < nn; j++) mxl = fmx(mxl, t.lg[i][j]);
    for (int j = 0; j < nn; j++) S += p[j] = expo(t.lg[i][j] - mxl), med += t.lg[i][j] / nn;
    static thread_local v16 gw[MS], w[MS];
    for (int u = 0; u < M; u++) { gw[u] = v16{}; w[u] = *(v16 *)t.q[u]; if (L) w[u] *= *(v16 *)R.gat[t.ga[i][u]] * *(v16 *)R.own[u >= t.nl][t.ow[i][u]]; }
    for (int j = 0; j < nn; j++) {
      p[j] /= S;
      if (o[j] > 0) P.p -= fe[i] * o[j] * __builtin_logf(p[j] + 1e-9f), P.e -= fe[i] * o[j] * __builtin_logf(o[j]);
      float d = (p[j] - o[j] + .004f * (t.lg[i][j] - med)) * pp * fe[i], f = d / 16;
      int n = m.v[n0][j], en = t.en[n]; const u8 *dd = m.D[n];
      if (!j) g.quieta[tp] += d;
      for (int k = 0; k < D2; k++) g.loc[L][k] += d * t.z[en][k], b.z[en][k] += d * R.loc[L][k];
      for (int u = 0; u < M; u++) { int q = tope(dd[t.sit[u]]), l = u >= t.nl; *(v16 *)g.kap[L][l][q] += f * w[u]; gw[u] += f * *(v16 *)R.kap[L][l][q]; }
    }
    for (int u = 0; u < M; u++) {
      if (L) { v16 q = *(v16 *)t.q[u], G1 = *(v16 *)R.gat[t.ga[i][u]], G2 = *(v16 *)R.own[u >= t.nl][t.ow[i][u]]; *(v16 *)g.gat[t.ga[i][u]] += gw[u] * q * G2; *(v16 *)g.own[u >= t.nl][t.ow[i][u]] += gw[u] * q * G1; *(v16 *)b.q[u] += gw[u] * G1 * G2; }
      else *(v16 *)b.q[u] += gw[u];
    }
  }
  for (int u = 0; u < M; u++) { v16 qq = *(v16 *)b.q[u] * t.pes[u]; for (int i = 0; i < D2; i++) { *(v16 *)g.Q[L][i] += t.z[u][i] * qq; v16 a = *(v16 *)R.Q[L][i] * qq; float s2 = 0; for (int k = 0; k < K; k++) s2 += a[k]; b.z[u][i] += s2; } }
  auto suelta = [&](const float *gr, float (*Y)[D2]) { for (int u = 0; u < M; u++) for (int i = 0; i < D2; i++) Y[u][i] += gr[(u >= t.nl) * D2 + i] * t.pes[u] * (1 / 64.f); };
  suelta(b.r, b.z);
  for (int i = 0; i < D2; i++) {
    b.g[i] += b.r[2 * D2 + i]; b.g[D2 + i] += b.r[3 * D2 + i]; b.z[t.en[s.p]][i] += b.r[4 * D2 + i];
    for (int k = 0; k < 3; k++) b.z[t.en[s.h[t.tres[k]]]][i] += b.r[5 * D2 + i];
    for (int k = 0; k < KK; k++) b.z[t.en[s.h[k]]][i] += b.r[6 * D2 + i] * (3.f / KK);
  }
  alignas(64) float gb[D2] = {};
  atras<D2, D2>(t.y[0], R.W3[0], t.z[0], b.z[0], g.W3[0], gb, b.y[0], T);
  for (int i = 0; i < D2; i++) g.b3[i] += gb[i];
  for (int i = 0; i < DG; i++) for (int k = 0; k < D2; k++) g.Ug[i][k] += t.G[i] * gb[k], b.G[i] += R.Ug[i][k] * gb[k];
  atras<2 * D2 + NF, DG>(t.g, R.Wg[0], t.G, b.G, g.Wg[0], g.bg[tp], b.g, 1);
  suelta(b.g, b.y);
  atras<D1, D2>(t.x[0], R.W2[0], t.y[0], b.y[0], g.W2[0], g.b2, b.x[0], T);
  int nb = mn(15, m.N / 64);
  for (int u = 0; u < T; u++) {
    const u8 *i = t.ix[u];
    float *e2[16] = {g.eS[i[0]], g.eA[i[1]], g.eB[0][i[2]], g.eB[1][i[3]], g.eB[2][i[4]], g.eM[0][i[5]], g.eM[1][i[6]], g.eM[2][i[7]], g.eC[i[8]], g.eR[i[9]], g.e1[i[10]], g.e2[i[11]], g.e3[i[12]], g.eT[tp], g.eH[KK], g.eN[nb]};
    for (int r = 0; r < D1 / 16; r++) { v16 x = ((v16 *)t.x[u])[r], z = {}, d = x > z ? ((v16 *)b.x[u])[r] : z; for (int k = 0; k < 16; k++) ((v16 *)e2[k])[r] += d; }
  }
}
#endif
