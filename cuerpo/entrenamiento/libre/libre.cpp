// La misma física y la misma red, para cuerpos de cualquier forma: varios centros, hasta doce
// patas, cada una de su medida y enganchada donde se quiera.
// Los cuerpos los reparte y los monta cuerpos.js. Cada lote lleva cuatro criaturas con las mismas
// piezas (las medidas pueden cambiar de una a otra).
#include "mano.h"
#define EX extern "C" __attribute__((visibility("default")))
EX __attribute__((no_builtin)) void* memcpy(void* d, const void* s, size_t n) {
  char* a = (char*)d;
  const char* b = (const char*)s;
  typedef float v4 __attribute__((vector_size(16), aligned(1)));
  while (n >= 16) {
    *(v4*)a = *(const v4*)b;
    a += 16;
    b += 16;
    n -= 16;
  }
  while (n--) *a++ = *b++;
  return d;
}
EX __attribute__((no_builtin)) void* memset(void* d, int c, size_t n) {
  char* a = (char*)d;
  while (n--) *a++ = (char)c;
  return d;
}
enum { MAXLOTE = 8, EDADES = 24 };
static Mundo M[MAXLOTE], V;
static Pesos P[EDADES];
static Suelos su;
static Mando md;
static float alt[NSUELO * NSUELO];
static Paso z;
static int edad[MAXLOTE], vistas[MAXLOTE], aMano[MAXLOTE];
static float ruido[MAXLOTE], relojM[MAXLOTE];
static double hechas = 0;
struct Mano {
  int b;
  float l[3], t[3], k, tira;
};
static Mano mano[4];  // el dedo, solo en el primer lote
static float sal[MAXLOTE * W * NB * 8], mente[NB * (MEM + 4)];
static int apagada[NB];
EX float* suelo() {
  return alt;
}
EX float* pesos(int i) {
  return (float*)&P[i];
}
EX int npesos() {
  return NACT;
}
EX float* salida() {
  return sal;
}
EX float* memoria() {
  return mente;
}
EX float* manos() {
  return (float*)mano;
}
EX int piezas() {
  return NB;
}
EX void ponEdad(int l, int e) {
  edad[l] = e;
}
EX void ponNervio(float v) {
  NERVIO = v;
}
EX void ponRumbo(float v) {
  RUMBO = v;
}
EX void ponRuido(int l, float v) {
  ruido[l] = v;
}
EX void ponVistas(int l, int n) {
  vistas[l] = n;
}
EX double cuenta() {
  double h = hechas;
  hechas = 0;
  return h;
}
EX void ponMano(int l, int v) {
  aMano[l] = v;
  relojM[l] = 0;
}  // para comparar: la mueve la marcha escrita a mano en vez de la red
EX void mundo(int l, int k, float mu, float g) {
  M[l].c.mu[k] = mu;
  M[l].c.g[k] = g;
}
EX void apaga(int j, int v) {
  apagada[j] = v;
}
// ---------- montar ----------
EX void vacia(int l, int sem) {
  su.h.x[0].p = alt;
  md = {0, 0, 0, 0};
  Mundo& m = M[l];
  memset(&m, 0, sizeof m);
  for (auto& r : m.rod) r = F(1);
  m.z.s = sem * 2654435761u + 17;
  m.su = &su;
  m.md = &md;
  m.c.t.vacio();
  vistas[l] = W;
  for (int k = 0; k < W; k++) {
    m.c.alt[k] = alt;
    m.c.amp[k] = 1;
    m.c.mu[k] = .9f;
    m.c.g[k] = 9.81f;
  }
  for (int i = 0; i <= PATAS; i++)
    for (int k = 0; k < W; k++) pon3(m.meta[i], k, 1, 0, 0);
}
EX int centro(int l, int de) {
  return M[l].c.t.centro(de);
}
EX int pata(int l, int de) {
  Cuerpo& c = M[l].c;
  int i = c.t.mete(de);
  c.L = c.t.np;
  return c.t.cad[i];
}
EX void ponCentro(int l, int k, int q, float R, float x, float y, float esc) {
  Forma& f = M[l].f[k];
  f.rara = true;
  if (!q) {
    f.esc = esc;
    f.R = R;
  }
  f.cR[q] = R;
  f.can[q][0] = x;
  f.can[q][1] = y;
  f.can[q][2] = 0;
  f.cgira[q] = 0;
}
EX void ponPata(int l, int k, int i, float x, float y, float zz, float gira, float elev,
                float ladeo) {
  Forma& f = M[l].f[k];
  f.an[i][0] = x;
  f.an[i][1] = y;
  f.an[i][2] = zz;
  f.gira[i] = f.ang[i] = gira;
  f.elev[i] = elev;
  f.ladeo[i] = ladeo;
}
EX void mide(int l, int k, int i, float l0, float l1, float l2, float esc, float fu) {
  Forma& f = M[l].f[k];
  const float R0[SEG] = {.062f, .050f, .038f};
  f.pl[i][0] = l0;
  f.pl[i][1] = l1;
  f.pl[i][2] = l2;
  for (int s = 0; s < SEG; s++) f.pr[i][s] = R0[s] * esc;
  f.pe[i] = esc;
  f.pf[i] = fu;
}
EX void pesa(int l, int k) {
  masasRaras(M[l].c, k, M[l].f[k]);
}
EX float medio(int l, int k, int b) {
  return M[l].c.hl[b][k];
}
EX float grueso(int l, int k, int b) {
  return M[l].c.r[b][k];
}
static void quieta(Mundo& m, int k, int b) {
  for (int j = 0; j < MEM; j++) m.s[b][j][k] = 0;
  for (int a = 0; a < 2; a++) m.act0[b][a][k] = m.act1[b][a][k] = 0;
}
EX void olvida(int l, int k) {
  for (int b = 0; b < NB; b++) quieta(M[l], k, b);
}
EX void coloca(int l, int k, float x, float y, float zz, float yaw, float vuelta) {
  Mundo& m = M[l];
  Cuerpo& c = m.c;
  q4 a{0, 0, sinf(yaw / 2), cosf(yaw / 2)}, b{sinf(vuelta / 2), 0, 0, cosf(vuelta / 2)};
  ponq(c.q[0], k, qm(a, b));
  pon3(c.p[0], k, x, y, zz);
  pon3(c.v[0], k, 0, 0, 0);
  pon3(c.w[0], k, 0, 0, 0);
  for (int q = 1; q < c.t.nc; q++) {
    c.att[c.t.cen[q]][k] = 1;
    c.rig[c.t.cen[q]][k] = 1;
    colocaCentro(c, k, q);
  }
  for (int i = 0; i < c.t.np; i++) {
    for (int s = 0; s < SEG; s++) {
      c.att[c.t.cad[i] + s][k] = 1;
      c.rig[c.t.cad[i] + s][k] = 1;
    }
    colocaPata(c, k, i, 0, 0, 0);
  }
}
// cambiar de cuerpo sin parar: se guarda el de antes, se monta el nuevo y cada pieza que ya estaba
// se trae tal como iba
EX void guarda() {
  V = M[0];
}
#define TRAE(x) c.x[b] = o.x[a]
EX void trae(int b, int a) {
  Cuerpo& c = M[0].c;
  const Cuerpo& o = V.c;
  TRAE(p);
  TRAE(v);
  TRAE(w);
  TRAE(ex);
  TRAE(q);
  TRAE(att);
  TRAE(rig);
  TRAE(ty);
  TRAE(tz);
  TRAE(py);
  TRAE(pz);
  TRAE(jl);
  TRAE(jt);
  TRAE(jy);
  TRAE(jz);
  for (int e = 0; e < 2; e++) {
    c.ln[b][e] = o.ln[a][e];
    c.l1[b][e] = o.l1[a][e];
    c.l2[b][e] = o.l2[a][e];
    c.toca[b][e] = o.toca[a][e];
  }
  c.esf[b] = o.esf[a];
  for (int j = 0; j < MEM; j++) M[0].s[b][j] = V.s[a][j];
  for (int x = 0; x < 2; x++) {
    M[0].act0[b][x] = V.act0[a][x];
    M[0].act1[b][x] = V.act1[a][x];
  }
  M[0].rod[b] = V.rod[a];
}
EX void ambiente() {
  for (int k = 0; k < W; k++) {
    M[0].c.mu[k] = V.c.mu[k];
    M[0].c.g[k] = V.c.g[k];
  }
  M[0].z = V.z;
}
EX void brota(int i, float x, float y) {
  Cuerpo& c = M[0].c;
  for (int s = 0; s < SEG; s++) {
    c.att[c.t.cad[i] + s][0] = 1;
    c.rig[c.t.cad[i] + s][0] = .06f;
  }
  colocaPata(c, 0, i, 0, x, y);
  int P = c.padre(c.t.cad[i]);
  for (int s = 0; s < SEG; s++) {
    int j = c.t.cad[i] + s;
    pon3(c.v[j], 0, c.v[P].x[0], c.v[P].y[0], c.v[P].z[0]);
  }
}
static inline float std_clamp(float v, float a, float b) {
  return v < a ? a : v > b ? b : v;
}
EX void brotaCentro(int q) {
  Cuerpo& c = M[0].c;
  int b = c.t.cen[q], P = c.padre(b);
  c.att[b][0] = 1;
  c.rig[b][0] = .06f;
  colocaCentro(c, 0, q); /* si ella está inclinada, el nuevo no nace bajo tierra ni en el aire */
  {
    V3 n;
    vf h;
    c.suelo(c.p[b], h, n);
    c.p[b].z[0] =
        std_clamp(c.p[b].z[0], h[0] + .28f, h[0] + .85f > c.p[P].z[0] ? h[0] + .85f : c.p[P].z[0]);
  }
  pon3(c.v[b], 0, c.v[P].x[0], c.v[P].y[0], c.v[P].z[0]);
}
// ---------- vivir ----------
EX void meta(int l, int k, int cual, float x, float y, float r) {
  pon3(M[l].meta[cual], k, x, y, 0);
  M[l].rapido[cual][k] = r;
}
EX void suelta(int l, int k, int j) {
  M[l].c.att[j][k] = 0;
}
EX void une(int l, int k, int j) {
  Cuerpo& c = M[l].c;
  c.att[j][k] = 1;
  c.rig[j][k] = .004f;
  c.jt[j][k] = c.jy[j][k] = c.jz[j][k] = 0;
  pon3(c.jl[j], k, 0, 0, 0);
}
EX void lanza(int l, int k, int b, float vx, float vy, float vz) {
  Cuerpo& c = M[l].c;
  c.v[b].x[k] += vx;
  c.v[b].y[k] += vy;
  c.v[b].z[k] += vz;
}
EX void rodillas(float v) {
  for (int l = 0; l < MAXLOTE; l++)
    for (int i = 0; i < M[l].c.t.np; i++) M[l].rod[M[l].c.t.cad[i] + 1] = F(v);
}
EX void afloja(int j, float v) {
  M[0].c.rig[j][0] = v;
}
EX float altura(float x, float y) {
  V3 n;
  vf h;
  M[0].c.suelo(v3(F(x), F(y), F(0)), h, n);
  return h[0];
}
static void agarra(float h) {
  Cuerpo& c = M[0].c;
  for (int i = 0; i < 4; i++) {
    Mano& a = mano[i];
    if (a.b < 0 || a.k <= 0 || a.b >= c.t.n) continue;
    int b = a.b;
    q4 q{c.q[b].x[0], c.q[b].y[0], c.q[b].z[0], c.q[b].w[0]};
    float o[3];
    rq(q, a.l, o);
    float px = c.p[b].x[0] + o[0], py = c.p[b].y[0] + o[1], pz = c.p[b].z[0] + o[2];
    float wx = c.w[b].x[0], wy = c.w[b].y[0], wz = c.w[b].z[0];
    float vx = c.v[b].x[0] + wy * o[2] - wz * o[1], vy = c.v[b].y[0] + wz * o[0] - wx * o[2],
          vz = c.v[b].z[0] + wx * o[1] - wy * o[0];
    float D = a.k * .045f, fx = a.k * (a.t[0] - px) - D * vx, fy = a.k * (a.t[1] - py) - D * vy,
          fz = a.k * (a.t[2] - pz) - D * vz;
    float f = sqrtf(fx * fx + fy * fy + fz * fz), mx = a.tira;
    if (f > mx) {
      fx *= mx / f;
      fy *= mx / f;
      fz *= mx / f;
    }
    float im = c.im[b][0] * h, ia = c.ia[b][0] * h, ib = c.ib[b][0] * h;
    c.v[b].x[0] += fx * im;
    c.v[b].y[0] += fy * im;
    c.v[b].z[0] += fz * im;
    float tx = o[1] * fz - o[2] * fy, ty = o[2] * fx - o[0] * fz, tz = o[0] * fy - o[1] * fx;
    float d = (tx * c.ex[b].x[0] + ty * c.ex[b].y[0] + tz * c.ex[b].z[0]) * ib;
    c.w[b].x[0] += tx * ia + c.ex[b].x[0] * d;
    c.w[b].y[0] += ty * ia + c.ex[b].y[0] * d;
    c.w[b].z[0] += tz * ia + c.ex[b].z[0] * d;
  }
}
static vf s1[NB][MEM], mu[NB][2];
// una decisión de todas las criaturas de los lotes a..b: treinta por segundo
EX void tic(int a, int b) {
  for (int l = a; l < b; l++) {
    Mundo& m = M[l];
    Cuerpo& c = m.c;
    const int n = c.nb();
    m.mide();
    HECHAS = 0;
    piensa(P[edad[l]], c.t, m.obs, c.att, m.s, s1, mu, z);
    hechas += HECHAS * vistas[l];
    if (l == 0)
      for (int j = 1; j < n; j++)
        if (apagada[j]) mu[j][0][0] = mu[j][1][0] = 0;
    if (l == 0)
      for (int j = 0; j < n; j++) {
        float q = 0;
        for (int k = 0; k < MEM; k++) {
          float d = s1[j][k][0] - m.s[j][k][0];
          q += d * d;
          mente[j * (MEM + 4) + k] = s1[j][k][0];
        }
        mente[j * (MEM + 4) + MEM] = sqrtf(q);
      }
    memcpy(m.s, s1, sizeof s1);
    if (ruido[l] > 0)
      for (int j = 1; j < n; j++)
        for (int x = 0; x < 2; x++)
          for (int k = 0; k < W; k++) mu[j][x][k] += ruido[l] * m.z.n();
    if (aMano[l]) {
      for (int j = 0; j < n; j++) mu[j][0] = mu[j][1] = F(0);
      marcha(m, MARCHA, relojM[l], mu);
      relojM[l] += DT;
    }
    m.actua(mu);
    c.planos();
    float h = DT / SUB;
    for (int s = 0; s < SUB; s++) {
      if (l == 0) agarra(h);
      c.subpaso(h, (s + 1.f) / SUB);
    }
    for (int j = 1; j < n; j++) {
      c.py[j] = c.ty[j];
      c.pz[j] = c.tz[j];
      c.esf[j] *= 1.f / SUB;
      c.rig[j] = vmin(c.rig[j] * F(1.32f), F(1));
    }
    for (int j = 0; j < n; j++) {
      c.toca[j][0] *= 1.f / SUB;
      c.toca[j][1] *= 1.f / SUB;
      c.ex[j] = rot(c.q[j], v3(F(1), F(0), F(0)));
    }
    if (l == 0)
      for (int j = 0; j < n; j++) {
        mente[j * (MEM + 4) + MEM + 1] = c.toca[j][0][0];
        mente[j * (MEM + 4) + MEM + 2] = c.toca[j][1][0];
        mente[j * (MEM + 4) + MEM + 3] = c.esf[j][0];
      }
    for (int k = 0; k < W; k++) {
      float q = 0;
      for (int j = 0; j < n; j++) q += fabsf(c.v[j].x[k]) + fabsf(c.v[j].z[k]) + fabsf(c.v[j].y[k]);
      if (!(q < 50.f * n)) {  // si las cuentas se disparan, vuelve a empezar donde estaba
        float x = c.p[0].x[k], y = c.p[0].y[k];
        if (!(fabsf(x) < 1e4f) || !(fabsf(y) < 1e4f)) x = y = 0;
        for (int j = 0; j < n; j++) {
          pon3(c.w[j], k, 0, 0, 0);
          for (int e = 0; e < 2; e++) c.ln[j][e][k] = c.l1[j][e][k] = c.l2[j][e][k] = 0;
          c.ty[j][k] = c.tz[j][k] = c.py[j][k] = c.pz[j][k] = 0;
        }
        olvida(l, k);
        coloca(l, k, x, y, altura(x, y) + .6f, 0, 0);
      }
      float* o = sal + (l * W + k) * NB * 8;
      for (int j = 0; j < n; j++) {
        o[0] = c.p[j].x[k];
        o[1] = c.p[j].y[k];
        o[2] = c.p[j].z[k];
        o[3] = c.q[j].x[k];
        o[4] = c.q[j].y[k];
        o[5] = c.q[j].z[k];
        o[6] = c.q[j].w[k];
        o[7] = c.att[j][k] + 2.f * (c.toca[j][0][k] > 2.f);
        o += 8;
      }
    }
  }
}
