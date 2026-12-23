// Motor en el navegador: el mismo cerebro y el mismo arbol del entrenamiento, compilados a WebAssembly.
#include "arbol.h"
#define SALE(n) extern "C" __attribute__((export_name(#n)))
#ifndef NATIVO
extern "C" void *memset(void *d, int c, unsigned long n) {
  u8 *p = (u8 *)d;
  while (n--) *p++ = c;
  return d;
}
extern "C" void *memcpy(void *d, const void *s, unsigned long n) {
  u8 *p = (u8 *)d;
  const u8 *q = (const u8 *)s;
  while (n--) *p++ = *q++;
  return d;
}
#endif
#ifndef NODOS
#define NODOS 240000
#endif
constexpr int EVALS = NODOS / 7, HOR = 64; // HOR: turnos hacia delante que se pueden dibujar
typedef Arbol<NODOS, EVALS> A;
static Red R;
static Mundo M;
static Traza T;
static Base B;
static A a1, a2, *t = &a1, *u = &a2;
static Azar z;
static u8 LIB[CMAX];
static int io[64];
static float campoT[NMAX];
static u8 suenyo[4 * (HOR + 2)];
static double evs = 0, ops = 0; // pasadas de la red y multiplicaciones que han costado
static float flujo[2][HOR][NMAX][7];
struct Tramo {
  float w;
  u32 k;
};
static Tramo lista[24000];
// toda pasada de la red va por aquí: así las cuentas salen exactas
static float red(const Estado &s, Traza &t) {
  evs++;
  ops += multiplica(M, s);
  return adelante(R, M, s, t, &B);
}
struct Ev {
  float operator()(const Estado &s, float pol[3][7]) {
    float v = red(s, T);
    int k = s.tipo == 1 ? 3 : 1;
    for (int i = 0; i < k; i++) A::blando(T.lg[i], pol[i], M.nv[k == 3 ? s.h[i] : s.p]);
    return v;
  }
};
static Ev ev;
static bool lleno = false;
static bool fin(const Estado &s) { return s.p == s.h[0] || s.p == s.h[1] || s.p == s.h[2]; }
static Estado S;
static Historia HI;
SALE(pesos) float *pesos() { return (float *)&R; }
SALE(npesos) int npesos() { return NPAR; }
SALE(libre) u8 *libre() { return LIB; }
SALE(sal) int *sal() { return io; }
SALE(ids) short *ids() { return M.id; }
SALE(celdas) short *celdas() { return M.celda; }
SALE(dist) u8 *dist() { return M.D[0]; }
SALE(vecinos) u8 *vecinos() { return M.v[0]; }
SALE(nvecinos) u8 *nvecinos() { return M.nv; }
SALE(campo) float *campo() { return campoT; }
SALE(camino) u8 *camino() { return suenyo; }
SALE(tramos) Tramo *tramos() { return lista; }
SALE(semilla) void semilla(int s) {
  z.s = (u64)(u32)s * 0x9E3779B97F4A7C15ull | 1;
  for (int i = 0; i < 20; i++) z.n();
}
SALE(mundo) int mundo(int W, int H) {
  static Mundo N;
  N.W = W;
  N.H = H;
  for (int i = 0; i < W * H; i++) N.libre[i] = LIB[i];
  if (!N.cierra()) return 0;
  M = N;
  prepara(R, M, B);
  return M.N;
}
SALE(olvida) void olvida() { HI.limpia(); }
SALE(gemela) void gemela(int v) { GEMELA = v; }
SALE(cambiapesos) void cambiapesos() { prepara(R, M, B); }
SALE(pon) void pon(int a, int b, int c, int p, int tipo) {
  S.h[0] = a;
  S.h[1] = b;
  S.h[2] = c;
  S.p = p;
  S.tipo = tipo;
  HI.mete(S);
  a1.his = a2.his = &HI;
  t->reinicia(M, S);
  lleno = false;
}
SALE(futuros) void futuros(int n) { A::FUTUROS = n; }
SALE(piensa) int piensa(int n) {
  if (t->a[0].fin) return t->a[0].n;
  if (!t->piensa(M, ev, n)) lleno = true;
  return t->a[0].n;
}
SALE(cabe) int cabe() { return !lleno; }
SALE(simulaciones) int simulaciones() { return t->a[0].n; }
SALE(evaluaciones) double evaluaciones() { return evs; }
SALE(operaciones) double operaciones() { return ops; }
SALE(profundidad) int profundidad() {
  int m = 0;
  for (int i = 0; i < t->nn; i++)
    if (t->a[i].n) m = mx(m, t->a[i].prof);
  return m;
}
SALE(valor) float valor() {
  if (t->a[0].n == 0) t->simula(M, ev);
  return t->valor();
}
// conserva la parte del arbol que sigue siendo verdad; el resto de futuros ha dejado de existir
static void injerta(int k) {
  const A &o = *t;
  A &d = *u;
  d.nn = 1;
  d.ne = 0;
  static int cola[NODOS], de[NODOS];
  int a = 0, b = 0;
  d.a[0] = o.a[k];
  d.a[0].pa = -1;
  cola[b] = 0;
  de[b++] = k;
  int prof = o.a[k].prof;
  d.a[0].prof = 0;
  while (a < b) {
    int n = cola[a], v = de[a++];
    Nodo &x = d.a[n];
    if (x.ev >= 0) {
      int e;
      if (x.pa >= 0 && d.a[x.pa].tipo >= 1 && d.a[x.pa].tipo <= 2 && o.a[v].ev == o.a[o.a[v].pa].ev)
        e = d.a[x.pa].ev;
      else {
        e = d.ne++;
        for (int i = 0; i < 3; i++)
          for (int j = 0; j < 7; j++) d.pol[e][i][j] = o.pol[o.a[v].ev][i][j];
      }
      x.ev = e;
    }
    if (o.a[v].h0 >= 0) {
      x.h0 = d.nn;
      for (int i = 0; i < x.nh; i++) {
        int c = d.nn++;
        d.a[c] = o.a[o.a[v].h0 + i];
        d.a[c].pa = n;
        d.a[c].prof -= prof;
        if (d.a[c].n > 0 || d.a[c].h0 >= 0) {
          cola[b] = c;
          de[b++] = o.a[v].h0 + i;
        } else {
          d.a[c].h0 = -1;
          if (d.a[c].tipo <= 1 || d.a[c].tipo == 4) d.a[c].ev = -1;
          else {
            cola[b] = c;
            de[b++] = o.a[v].h0 + i;
          }
        }
      }
    }
  }
  u = t;
  t = &d;
  lleno = false;
}
SALE(muevepresa) int muevepresa(int p) {
  int k = -1;
  const Nodo &r = t->a[0];
  if (r.h0 >= 0)
    for (int i = 0; i < r.nh; i++)
      if (t->a[r.h0 + i].p == p) k = r.h0 + i;
  S.p = p;
  S.tipo = S.tipo == 0 ? 1 : 0;
  HI.mete(S);
  if (k >= 0 && t->a[k].n > 0 && t->a[k].fin != 2) injerta(k);
  else pon(S.h[0], S.h[1], S.h[2], S.p, S.tipo);
  return fin(S);
}
SALE(eligepresa) int eligepresa() {
  if (t->a[0].n < 1) t->simula(M, ev); // sin futuros, lo que diga la red
  int b = t->masvisto(0);
  return b < 0 ? S.p : t->a[b].p;
}
// movimiento conjunto de los tres cuerpos: io[0..2]. Devuelve 1 si caza
SALE(mueveellas) int mueveellas() {
  if (t->a[0].n < 1) t->simula(M, ev);
  int k = 0;
  Estado n = S;
  for (int i = 0; i < 3; i++) {
    if (i == 2 && GEMELA) {
      n.h[2] = n.h[1];
      if (k >= 0) k = t->a[k].h0 >= 0 ? t->a[k].h0 : -1;
      break;
    }
    int b = k >= 0 && t->a[k].h0 >= 0 ? t->masvisto(k) : -1;
    if (b >= 0 && t->a[b].n == 0 && i > 0) b = -1;
    if (b < 0) {
      const float *P = t->pol[t->a[0].ev][i];
      int j = 0;
      for (int q = 1; q < M.nv[S.h[i]]; q++)
        if (P[q] > P[j]) j = q;
      n.h[i] = M.v[S.h[i]][j];
      k = -1;
    } else {
      n.h[i] = t->a[b].h[i];
      k = b;
    }
  }
  n.tipo = 2;
  S = n;
  for (int i = 0; i < 3; i++) io[i] = n.h[i];
  HI.mete(S);
  if (k > 0 && t->a[k].n > 0 && !t->a[k].fin && !fin(S)) injerta(k);
  else pon(S.h[0], S.h[1], S.h[2], S.p, 2);
  return fin(S);
}
// tejido de la intuicion: cuanto aguantarias en cada casilla
SALE(calculacampo) void calculacampo(int de, int cada) {
  Estado s = S;
  if (s.tipo == 1) s.tipo = 0;
  for (int p = de; p < M.N; p += cada) {
    s.p = p;
    if (fin(s)) {
      campoT[p] = 0;
      continue;
    }
    campoT[p] = red(s, T);
  }
}
// un futuro hasta el final: primero por donde va la busqueda; donde ya no llega, la red juega por los dos bandos. Tampoco aqui se repite una situacion. Devuelve los turnos; io[0]=1 si acaba en captura
#ifndef CANDI
#define CANDI 6
#endif
static Traza TB;
SALE(suenya) int suenya(int maxT, float temp) {
  static Historia HS;
  HS = HI;
  Estado s = S;
  int n = 0, k = 0;
  auto pon4 = [&] {
    for (int i = 0; i < 3; i++) suenyo[n * 4 + i] = s.h[i];
    suenyo[n * 4 + 3] = s.p;
  };
  pon4();
  io[0] = fin(s);
  auto saca = [&](const float *l, int k, float te) {
    float p[7], q[7];
    for (int i = 0; i < k; i++) q[i] = l[i] / te;
    A::blando(q, p, k);
    float r = z.u();
    int i = 0;
    for (; i < k - 1; i++) {
      r -= p[i];
      if (r < 0) break;
    }
    return i;
  };
  // jugada desde el nodo k del arbol si se ha mirado bastante; si no, por la intuicion l
  auto da = [&](int &k, int de, const float *l, float te) {
    if (k >= 0) {
      const Nodo &x = t->a[k];
      if (x.h0 >= 0 && x.nh == M.nv[de] && x.n >= 10) {
        float q[7];
        for (int j = 0; j < x.nh; j++) q[j] = lnat((float)t->a[x.h0 + j].n + .05f);
        int j = saca(q, x.nh, fmx(te, .6f));
        k = x.h0 + j;
        return (int)M.v[de][j];
      }
    }
    k = -1;
    return (int)M.v[de][saca(l, M.nv[de], te)];
  };
  while (n < maxT && !fin(s)) {
    red(s, T);
    float te = temp;
    const int k0 = k;
    Estado e;
    if (s.tipo ==
        1) { // varias jugadas posibles de los tres cuerpos; gana la que la red valora mejor
      Estado mej = s;
      float mv = 1e9f;
      int mk = -1;
      u32 ya[8];
      int ny = 0;
      static float lg0[3][7];
      for (int i = 0; i < 3; i++)
        for (int j = 0; j < 7; j++) lg0[i][j] = T.lg[i][j];
      for (int v = 0; v < CANDI * 3 && ny < CANDI; v++, te *= 1.12f) {
        e = s;
        k = k0;
        for (int i = 0; i < 3; i++) {
          if (i == 2 && GEMELA) {
            e.h[2] = e.h[1];
            if (k >= 0) k = t->a[k].h0;
            break;
          }
          e.h[i] = da(k, s.h[i], lg0[i], te);
        }
        e.tipo = 2;
        u32 c = clave(e.h, e.p);
        bool rep = !fin(e) && HS.hay(2, c);
        for (int i = 0; i < ny; i++) rep |= ya[i] == c;
        if (rep) continue;
        ya[ny++] = c;
        float V = fin(e) ? -1 : k >= 0 && t->a[k].n >= 10 ? t->valor(k) - 2 : red(e, TB);
        if (V < mv) {
          mv = V;
          mej = e;
          mk = k;
        }
      }
      if (mk < 0 && mv > 1e8f) {
        mej = s;
        mej.tipo = 2;
      }
      k = mk;
      s = mej;
      HS.mete(s);
      pon4();
    } else {
      for (int v = 0; v < 6; v++, te *= 1.3f) {
        e = s;
        k = k0;
        e.p = da(k, s.p, T.lg[0], te);
        e.tipo = s.tipo == 0 ? 1 : 0;
        if (!fin(e) && !HS.hay(e.tipo, clave(e.h, e.p))) break;
      }
      s = e;
      HS.mete(s);
      n++;
      pon4();
    }
  }
  io[0] = fin(s);
  return n;
}
// flujo de futuros del arbol: por cada paso imaginado de cada cuerpo, cuantas simulaciones pasan por el
SALE(calculaflujo) int calculaflujo(float minimo) {
  static int tocados[60000];
  int nt = 0;
  float tot = fmx(1, t->a[0].n);
  auto suma = [&](int e, int pr, int de, int a, float w) {
    if (pr >= HOR) return;
    int j = 0;
    for (; j < M.nv[de]; j++)
      if (M.v[de][j] == a) break;
    if (j == M.nv[de]) return;
    float &f = flujo[e][pr][de][j];
    if (f == 0 && nt < 60000) tocados[nt++] = (e * HOR + pr) * NMAX * 8 + de * 8 + j;
    f += w;
  };
  for (int i = 1; i < t->nn; i++) {
    const Nodo &x = t->a[i];
    if (!x.n) continue;
    const Nodo &p = t->a[x.pa];
    float w = x.n / tot;
    if (p.tipo == 0 || p.tipo == 4) suma(1, x.prof - 1, p.p, x.p, w);
    else {
      int q = p.tipo - 1;
      suma(0, x.prof, p.h[q], x.h[q], w);
    }
  }
  int n = 0;
  for (int i = 0; i < nt; i++) {
    int k = tocados[i], j = k & 7, de = (k >> 3) % NMAX, ep = (k >> 3) / NMAX, e = ep / HOR,
        pr = ep % HOR;
    float &f = flujo[e][pr][de][j];
    if (f >= minimo && n < 24000) {
      lista[n].w = f;
      lista[n].k = (u32)e << 24 | (u32)pr << 16 | (u32)de << 8 | M.v[de][j];
      n++;
    }
    f = 0;
  }
  return n;
}
