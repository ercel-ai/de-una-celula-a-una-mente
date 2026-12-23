// Aprender en el aparato del visitante: el mismo método del entrenador, repartido entre obreros.
// Cada obrero graba lo que viven sus criaturas, calcula hacia dónde mover los números y lo manda;
// la página junta y reparte.
#pragma once
enum { TV = 16, VIVA = EDADES - 1 };
struct Cinta {
  vf s0[NB][MEM], obs[TV][NB][SENT], pv[TV][NB][PV], att[TV][NB], a[TV][NB][2], lp[TV][NB],
      v[TV + 1][NB], r[TV][NB], adv[TV][NB], ret[TV][NB];
};
static Cinta* ci = 0;
static Paso* zv = 0;
static Pesos G;
static Tras tr;
static int v0 = 0, vn = 0, vivos = 0, gb = -1, tv = 0, cierra = -1, llena = -1, ocup[2] = {0, 0};
static int orden_[MAXLOTE];
static float med_, des_, na_, nt_;
static Azar zo{77};
static void vivo_reinicia() {
  gb = cierra = llena = -1;
  tv = 0;
  ocup[0] = ocup[1] = 0;
}
EX int vivo(int ini, int n, int si) {
  if (!si) {
    vivos = 0;
    vivo_reinicia();
    return 1;
  }
  if (!ci) {
    size_t b = 2 * (size_t)n * sizeof(Cinta) + TV * sizeof(Paso) + 256;
    long p = __builtin_wasm_memory_grow(0, (b + 65535) >> 16);
    if (p < 0) return 0;
    size_t d = ((size_t)p << 16) + 63 & ~(size_t)63;
    zv = (Paso*)d;
    ci = (Cinta*)(d + TV * sizeof(Paso) + 63 & ~(size_t)63);
    vn = n;
    v0 = ini;
  }
  vivo_reinicia();
  for (int l = v0; l < v0 + vn; l++)
    for (int b = 0; b < NB; b++) M[l].aire[b] = F(0);
  vivos = 1;
  return vn;
}
static void vivo_abre() {
  if (!vivos || gb >= 0) return;
  for (int i = 0; i < 2; i++)
    if (!ocup[i]) {
      gb = i;
      ocup[i] = 1;
      tv = 0;
      return;
    }
}
static void vivo_cierra() {
  if (!vivos) return;
  if (cierra >= 0) {
    llena = cierra;
    cierra = -1;
  }
  if (gb >= 0 && ++tv == TV) {
    cierra = gb;
    gb = -1;
    tv = 0;
  }
}
constexpr float GAM = .98f, LAM = .95f;
static void vivo_salda(Cinta& q, const vf* v, int n) {
  for (int b = 0; b < n; b++) {
    q.v[TV][b] = v[b];
    vf g = F(0);
    for (int t = TV - 1; t >= 0; t--) {
      vf d = q.r[t][b] + q.v[t + 1][b] * GAM - q.v[t][b];
      g = d + g * (GAM * LAM);
      q.adv[t][b] = g;
      q.ret[t][b] = g + q.v[t][b];
    }
  }
}
EX int cinta() {
  return llena;
}
EX void libera() {
  if (llena >= 0) {
    ocup[llena] = 0;
    llena = -1;
  }
}
EX void baraja() {
  for (int i = 0; i < vn; i++) orden_[i] = i;
  for (int i = vn - 1; i > 0; i--) {
    int j = zo.u() % (i + 1);
    int t = orden_[i];
    orden_[i] = orden_[j];
    orden_[j] = t;
  }
}
// un puñado de lotes: primero se mide cuánto se sale cada decisión de lo normal
EX float punado(int a, int b) {
  memset(&G, 0, sizeof G);
  trasponer(P[VIVA], tr);
  double sa = 0, sq = 0, na = 0, nt = 0;
  for (int i = a; i < b; i++) {
    int l = orden_[i];
    Cinta& r = ci[llena * vn + l];
    int n = M[v0 + l].c.nb();
    nt += TV * W * n;
    for (int t = 0; t < TV; t++)
      for (int k = 1; k < n; k++) {
        vf w = r.att[t][k], x = r.adv[t][k];
        sa += suma(x * w);
        sq += suma(x * x * w);
        na += suma(w);
      }
  }
  med_ = sa / na;
  float q = sq / na - med_ * med_;
  des_ = sqrtf(q > 1e-8f ? q : 1e-8f);
  na_ = na;
  nt_ = nt;
  return na;
}
EX float* gradiente() {
  return (float*)&G;
}
EX void estudia(int i, float suave) {
  const Pesos& P_ = P[VIVA];
  int l = orden_[i];
  Cinta& r = ci[llena * vn + l];
  int L = M[v0 + l].c.L, n = 1 + L * SEG;
  vf s[NB][MEM], s1[NB][MEM], mu[NB][2];
  memcpy(s, r.s0, sizeof s);
  static vf dm[TV][NB][2], dv[TV][NB];
  float is2[2] = {expf(-2 * P_.ls[0]), expf(-2 * P_.ls[1])};
  for (int t = 0; t < TV; t++) {
    Paso& q = zv[t];
    piensa(P_, L, r.obs[t], r.att[t], s, s1, mu, q);
    valora(P_, L, r.pv[t], q);
    memcpy(s, s1, sizeof s);
    for (int b = 0; b < n; b++) {
      vf w = b ? r.att[t][b] : F(0);
      vf lp = F(0), d[2];
      for (int x = 0; x < 2; x++) {
        d[x] = r.a[t][b][x] - mu[b][x];
        lp -= d[x] * d[x] * (.5f * is2[x]) + F(P_.ls[x]);
      }
      vf dif = clampv(lp - r.lp[t][b], -3, 3), ra;
      for (int k = 0; k < W; k++) ra[k] = expf(dif[k]);
      vf A = (r.adv[t][b] - F(med_)) * (1 / des_);
      vi lib = ((A > F(0)) & (ra < F(1.2f))) | ((A <= F(0)) & (ra > F(.8f)));
      vf g = sel(lib, -A * ra, F(0)) * w * (1 / na_);
      for (int x = 0; x < 2; x++) {
        dm[t][b][x] = g * d[x] * is2[x];
        vf ex = mu[b][x] - clampv(mu[b][x], -1, 1);
        dm[t][b][x] += ex * w * (.02f / na_);
      }
      dv[t][b] = (q.v[b] - r.ret[t][b]) * (1 / nt_);
    }
  }
  for (int t = 1; t < TV; t++)
    for (int b = 1; b < n; b++)
      for (int x = 0; x < 2; x++) {
        vf e = (zv[t].o[b][MEM + x] - zv[t - 1].o[b][MEM + x]) * r.att[t][b] * (suave / na_);
        dm[t][b][x] += e;
        dm[t - 1][b][x] -= e;
      }
  vf g1[NB][MEM], g0[NB][MEM];
  memset(g1, 0, sizeof g1);
  for (int t = TV - 1; t >= 0; t--) {
    memset(g0, 0, sizeof g0);
    aprende(P_, tr, L, r.att[t], zv[t], g1, g0, dm[t], dv[t], G);
    memcpy(g1, g0, sizeof g0);
  }
}
EX void rodillas(float v) {
  for (int l = 0; l < nl; l++)
    for (int b = 2; b < NB; b += SEG) M[l].rod[b] = F(v);
}
// a qué parte del paso pedido van, de media, los cuerpos de los lotes a..b
EX float ritmo(int a, int b) {
  float s = 0, n = 0;
  for (int l = a; l < b; l++) {
    Mundo& m = M[l];
    for (int k = 0; k < W; k++) {
      float r = m.rapido[0][k];
      if (r < .3f) continue;
      float v = (m.cv[0][0][k] * m.meta[0].x[k] + m.cv[0][1][k] * m.meta[0].y[k]) / r;
      s += v < -1 ? -1 : v > 1.3f ? 1.3f : v;
      n++;
    }
  }
  return n > 0 ? s / n : 0;
}
