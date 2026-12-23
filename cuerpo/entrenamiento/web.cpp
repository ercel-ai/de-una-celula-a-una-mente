// La misma física y la misma red del entrenador, para el navegador. Cada lote lleva cuatro
// criaturas a la vez.
#include "mundo.h"
#define EX extern "C" __attribute__((visibility("default")))
EX __attribute__((no_builtin)) void* memcpy(void* d, const void* s, size_t n) {
__builtin_memory_copy_: {
  char* a = (char*)d;
  const char* b = (const char*)s;
  while (n >= 16) {
    typedef float v4 __attribute__((vector_size(16), aligned(1)));
    *(v4*)a = *(const v4*)b;
    a += 16;
    b += 16;
    n -= 16;
  }
  while (n--) *a++ = *b++;
}
  return d;
}
EX __attribute__((no_builtin)) void* memset(void* d, int c, size_t n) {
  char* a = (char*)d;
  while (n--) *a++ = (char)c;
  return d;
}
enum { MAXLOTE = 260, EDADES = 24 };
static Mundo M[MAXLOTE];
static Pesos P[EDADES];
static Suelos su;
static Mando md;
static float alt[NSUELO * NSUELO];
static Paso z;
static int edad[MAXLOTE], vistas[MAXLOTE], nl = 0;
static float ruido[MAXLOTE];
static double hechas = 0;
struct Mano {
  int b;
  float l[3], t[3], k, tira;
};
static Mano mano[4];  // el dedo, solo en el primer lote
static float sal[MAXLOTE * W * NB * 8], mente[NB * (MEM + 4)], fuerza[NB];
EX float* suelo() {
  return alt;
}
EX float* pesos(int i) {
  return (float*)&P[i];
}
EX int npesos() {
  return NACT;
}
EX int ntodo() {
  return NP;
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
EX int crea(int lote, int L, int e, int sem, float soltura) {
  if (lote >= MAXLOTE) return 0;
  su.h.x[0].p = alt;
  md = {soltura, soltura, 0};
  Mundo& m = M[lote];
  m.crea(L, sem * 2654435761u + 17, &su, &md);
  edad[lote] = e;
  vistas[lote] = W;
  if (lote >= nl) nl = lote + 1;
  for (int k = 0; k < W; k++) {
    m.c.amp[k] = 1;
    m.c.mu[k] = .9f;
    m.c.g[k] = 9.81f;
  }
  return nl;
}
EX void lotes(int n) {
  nl = n;
}
EX void ponEdad(int l, int e) {
  edad[l] = e;
}
EX void ponNervio(int, float v) {
  NERVIO = v;
}
// cuántas de las cuatro criaturas de un lote se ven: las demás no se cuentan. hechas():
// multiplicaciones de la red desde la última vez
EX void ponVistas(int l, int n) {
  vistas[l] = n;
}
EX double cuenta() {
  double h = hechas;
  hechas = 0;
  return h;
}
EX void ponRuido(int l, float v) {
  ruido[l] = v;
}
EX void rigida(int l, int k, int j) {
  M[l].c.rig[j][k] = 1;
}
EX void olvida(int l, int k) {
  for (int b = 0; b < NB; b++)
    for (int m = 0; m < MEM; m++) M[l].s[b][m][k] = 0;
}
EX void mundo(int l, int k, float mu, float g) {
  M[l].c.mu[k] = mu;
  M[l].c.g[k] = g;
}
EX void relieve(int l, int k, float a) {
  M[l].c.amp[k] = a;
}
// para el control de la pata suelta: apaga los músculos de una pieza de la primera criatura
static bool apagada[NB];
EX void apaga(int j, int v) {
  apagada[j] = v;
}
// cuerpo a medida: radio del centro, largos y ángulos de cada pata; patas que no existen quedan
// aparcadas lejos
EX void forma(int l, int k, float e, float R, float l0, float l1, float l2, float fu) {
  Forma& f = M[l].f[k];
  f.esc = e;
  f.R = R * e;
  f.l[0] = l0 * e;
  f.l[1] = l1 * e;
  f.l[2] = l2 * e;
  f.r[0] = .062f * e;
  f.r[1] = .050f * e;
  f.r[2] = .038f * e;
  masas(M[l].c, k, f, fu);
}
EX void angulo(int l, int k, int i, float a) {
  M[l].f[k].ang[i] = a;
  anclaPata(M[l].c, k, i, M[l].f[k]);
}
EX void coloca(int l, int k, float x, float y, float zz, float yaw, float vuelta) {
  Mundo& m = M[l];
  Cuerpo& c = m.c;
  q4 a{0, 0, sinf(yaw / 2), cosf(yaw / 2)}, b{sinf(vuelta / 2), 0, 0, cosf(vuelta / 2)};
  ponq(c.q[0], k, qm(a, b));
  pon3(c.p[0], k, x, y, zz);
  pon3(c.v[0], k, 0, 0, 0);
  pon3(c.w[0], k, 0, 0, 0);
  for (int i = 0; i < c.L; i++)
    if (c.att[1 + i * SEG][k] > .5f) colocaPata(c, k, i, 0, 0, 0);
}
EX void meta(int l, int k, int cual, float x, float y, float r) {
  pon3(M[l].meta[cual], k, x, y, 0);
  M[l].rapido[cual][k] = r;
}
EX void suelta(int l, int k, int j) {
  M[l].c.att[j][k] = 0;
}
EX void une(int l, int k, int j, float ang) {
  Cuerpo& c = M[l].c;
  int i = (j - 1) / SEG;
  if ((j - 1) % SEG == 0 && ang > -99) {
    M[l].f[k].ang[i] = ang;
    anclaPata(c, k, i, M[l].f[k]);
  }
  c.att[j][k] = 1;
  c.rig[j][k] = .004f;
  c.jt[j][k] = c.jy[j][k] = c.jz[j][k] = 0;
  pon3(c.jl[j], k, 0, 0, 0);
}
EX void aparca(int l, int k, int i, float x, float y) {
  Cuerpo& c = M[l].c;
  int j = 1 + i * SEG;
  c.att[j][k] = 0;
  for (int s = 0; s < SEG; s++) {
    pon3(c.p[j + s], k, x + s * .3f, y, .1f);
    ponq(c.q[j + s], k, {0, 0, 0, 1});
    pon3(c.v[j + s], k, 0, 0, 0);
    pon3(c.w[j + s], k, 0, 0, 0);
  }
}
EX void traslada(int l, int k, int b, float x, float y, float zz, float vx, float vy, float vz) {
  Cuerpo& c = M[l].c;
  c.p[b].x[k] += x;
  c.p[b].y[k] += y;
  c.p[b].z[k] += zz;
  c.v[b].x[k] += vx;
  c.v[b].y[k] += vy;
  c.v[b].z[k] += vz;
}
EX void ponRumbo(float v) {
  RUMBO = v;
}
// la altura del suelo para una criatura concreta: en las medidas, cada una puede llevar su relieve
EX float alturaDe(int l, int k, float x, float y) {
  V3 n;
  vf h;
  M[l].c.suelo(v3(F(x), F(y), F(0)), h, n);
  return h[k];
}
EX float altura(float x, float y) {
  V3 n;
  vf h;
  M[0].c.suelo(v3(F(x), F(y), F(0)), h, n);
  return h[0];
}
EX float angulos(int l, int k, int j, int q) {
  return q == 0   ? M[l].c.aq[j][k]
         : q == 1 ? M[l].c.ar[j][k]
         : q == 2 ? M[l].c.esf[j][k]
                  : M[l].c.att[j][k];
}
static void agarra(float h) {
  Cuerpo& c = M[0].c;
  for (int i = 0; i < 4; i++) {
    Mano& a = mano[i];
    if (a.b < 0 || a.k <= 0) continue;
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
#include "vivo.h"
// una decisión de todas las criaturas de los lotes a..b: treinta por segundo
EX void tic(int a, int b) {
  vivo_abre();
  for (int l = a; l < b; l++) {
    Mundo& m = M[l];
    Cuerpo& c = m.c;
    vf s1[NB][MEM], mu[NB][2];
    m.mide();
    int iv = l - v0;
    bool viv = vivos && iv >= 0 && iv < vn;
    Cinta *C = viv && gb >= 0 ? &ci[gb * vn + iv] : 0,
          *D = viv && cierra >= 0 ? &ci[cierra * vn + iv] : 0;
    int nn = c.nb();
    if (viv) {
      m.premia();
      for (int j = 0; j < nn; j++) {
        vf re = clampv(m.rec[j], -1, 1);
        if (D)
          D->r[TV - 1][j] = re;
        else if (C && tv > 0)
          C->r[tv - 1][j] = re;
      }
    }
    const Pesos& red = P[edad[l]];
    HECHAS = 0;
    piensa(red, c.L, m.obs, c.att, m.s, s1, mu, z);
    hechas += HECHAS * vistas[l];
    if (l == 0)
      for (int j = 1; j < c.nb(); j++)
        if (apagada[j]) mu[j][0][0] = mu[j][1][0] = 0;
    if (C || D) valora(red, c.L, m.pv, z);
    if (D) vivo_salda(*D, z.v, nn);
    if (C) {
      if (tv == 0) memcpy(C->s0, m.s, sizeof m.s);
      memcpy(C->obs[tv], m.obs, sizeof m.obs);
      memcpy(C->pv[tv], m.pv, sizeof m.pv);
      memcpy(C->att[tv], c.att, sizeof c.att);
      memcpy(C->v[tv], z.v, sizeof z.v);
    }
    if (l == 0)
      for (int j = 0; j < c.nb(); j++) {
        float q = 0;
        for (int k = 0; k < MEM; k++) {
          float d = s1[j][k][0] - m.s[j][k][0];
          q += d * d;
          mente[j * (MEM + 4) + k] = s1[j][k][0];
        }
        mente[j * (MEM + 4) + MEM] = sqrtf(q);
      }
    memcpy(m.s, s1, sizeof s1);
    if (viv) {
      float sg[2] = {expf(red.ls[0]), expf(red.ls[1])};
      for (int j = 0; j < nn; j++) {
        vf lp = F(0);
        for (int x = 0; x < 2; x++) {
          vf e;
          for (int k = 0; k < W; k++) e[k] = m.z.n();
          mu[j][x] += e * sg[x];
          lp -= e * e * .5f + F(red.ls[x]);
          if (C) C->a[tv][j][x] = mu[j][x];
        }
        if (C) C->lp[tv][j] = lp;
      }
    } else if (ruido[l] > 0)
      for (int j = 1; j < c.nb(); j++)
        for (int a = 0; a < 2; a++)
          for (int k = 0; k < W; k++) mu[j][a][k] += ruido[l] * m.z.n();
    m.actua(mu);
    c.planos();
    float h = DT / SUB;
    for (int s = 0; s < SUB; s++) {
      if (l == 0) agarra(h);
      c.subpaso(h, (s + 1.f) / SUB);
    }
    int n = c.nb();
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
      if (!(q < 900)) {
        float x = c.p[0].x[k], y = c.p[0].y[k];
        if (!(fabsf(x) < 1e4f)) x = y = 0;
        for (int j = 0; j < n; j++) {
          pon3(c.w[j], k, 0, 0, 0);
          c.ln[j][0][k] = c.l1[j][0][k] = c.l2[j][0][k] = c.ln[j][1][k] = c.l1[j][1][k] =
              c.l2[j][1][k] = 0;
        }
        olvida(l, k);
        for (int j = 1; j < n; j++) {
          c.jt[j][k] = c.jy[j][k] = c.jz[j][k] = 0;
          pon3(c.jl[j], k, 0, 0, 0);
          c.ty[j][k] = c.tz[j][k] = c.py[j][k] = c.pz[j][k] = 0;
          for (int a = 0; a < 2; a++) m.act0[j][a][k] = m.act1[j][a][k] = 0;
        }
        ponq(c.q[0], k, {0, 0, 0, 1});
        pon3(c.p[0], k, x, y, altura(x, y) + .5f);
        pon3(c.v[0], k, 0, 0, 0);
        for (int i = 0; i < c.L; i++) {
          if (c.att[1 + i * SEG][k] > .5f)
            colocaPata(c, k, i, 0, 0, 0);
          else
            aparca(l, k, i, x + 1, y + i * .2f);
        }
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
  vivo_cierra();
}
EX void lanza(int l, int k, int b, float vx, float vy, float vz) {
  traslada(l, k, b, 0, 0, 0, vx, vy, vz);
}
