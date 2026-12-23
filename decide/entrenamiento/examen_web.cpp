// El examen de medir.cpp dentro del navegador: genera un mundo nuevo, lo resuelve entero y juega contra la presa
// perfecta. Mismo generador, mismas salidas y mismo orden de azar que medir.cpp. Cada Worker lleva un mundo.
#include "arbol.h"
#include "resuelve.h"
#include "mundos.h"
#define SALE(n) extern "C" __attribute__((export_name(#n)))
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
typedef Arbol<120000, 20000> A;
static Red R;
static Mundo M;
static Traza T;
static Base B;
static A arbol;
static Historia H;
static Resuelve X;
static Azar y;
static Estado S;
static int mundoN = 0, turnos = 0, SIM = 1200, io[8];
static double ops = 0;

static bool fin(const Estado &s) { return s.p == s.h[0] || s.p == s.h[1] || s.p == s.h[2]; }
static float mira(const Estado &s, float pol[3][7]) {
  ops += multiplica(M, s);
  float v = adelante(R, M, s, T, &B);
  int k = s.tipo == 1 ? 3 : 1;
  for (int i = 0; i < k; i++) A::blando(T.lg[i], pol[i], M.nv[k == 3 ? s.h[i] : s.p]);
  return v;
}
static auto ojo = [](const Estado &s, float pol[3][7]) { return mira(s, pol); };
SALE(pesos) float *pesos() { return (float *)&R; }
SALE(npesos) int npesos() { return NPAR; }
SALE(sal) int *sal() { return io; }
SALE(libre) u8 *libre() { return M.libre; }
SALE(ancho) int ancho() { return M.W; }
SALE(alto) int alto() { return M.H; }
SALE(operaciones) double operaciones() { return ops; }

// el mundo número q de una semilla
SALE(mundo) int mundo(int semilla, int q) {
  Azar z;
  z.s = 0x9E3779B97F4A7C15ull * semilla;
  for (int i = 0; i < 20; i++) z.n();
  for (int i = 0; i <= q; i++) do
      genera(M, z);
    while (M.N > 158);
  mundoN = q;
  prepara(R, M, B);
  return M.N;
}
// resolverlo entero: empieza() y luego paso() hasta que dé 0
SALE(empieza) int empieza() {
  static u64 desde = 0; // la memoria se pide una vez y se aprovecha en los mundos siguientes
  u64 hay = __builtin_wasm_memory_size(0) * 65536ull;
  if (!desde) desde = (hay + 63) & ~63ull;
  u64 hasta = desde + Resuelve::memoria(M.N);
  if (hasta > hay && __builtin_wasm_memory_grow(0, (hasta - hay + 65535) / 65536) == -1ul) return 0;
  return X.empieza(M, (u8 *)desde);
}
SALE(paso) int paso() { return X.paso(); }
static void apunta() {
  for (int i = 0; i < 3; i++) io[i] = M.celda[S.h[i]];
  io[3] = M.celda[S.p];
}
// salida número g: las tres al azar y la presa donde más aguanta. Devuelve lo que tardarían unas cazadoras perfectas
SALE(partida) int partida(int g, int futuros) {
  y.s = (mundoN * 1000003ull + g * 7919ull + 1) * 0x9E3779B97F4A7C15ull | 1;
  for (int i = 0; i < 20; i++) y.n();
  for (int i = 0; i < 3; i++) S.h[i] = y.k(M.N);
  S.tipo = 0;
  int mayor = -1, n = 0, donde = 0;
  for (int p = 0; p < M.N; p++) {
    S.p = p;
    int v = X.t(S);
    if (v > mayor) mayor = v, n = 0;
    if (v == mayor && y.k(++n) == 0) donde = p;
  }
  S.p = donde;
  for (int i = 0; i < 3;
       i++) { // medir.cpp gasta aquí tres situaciones al azar; el examen de verdad sigue igual
    Estado s;
    do {
      for (int k = 0; k < 3; k++) s.h[k] = y.k(M.N);
      s.p = y.k(M.N);
      s.tipo = y.k(3);
    } while (fin(s));
  }
  SIM = futuros;
  turnos = 0;
  H.limpia();
  H.mete(S);
  arbol.his = &H;
  apunta();
  return mayor;
}
static void perfecta(Estado &s) {
  int mayor = -1, n = 0, b = s.p;
  for (int i = 0; i < M.nv[s.p]; i++) {
    Estado e = s;
    e.p = M.v[s.p][i];
    e.tipo = s.tipo == 0 ? 1 : 0;
    int v = fin(e) ? 0 : X.t(e);
    if (v > mayor) mayor = v, n = 0;
    if (v == mayor && y.k(++n) == 0) b = e.p;
  }
  s.p = b;
}
static void cazadoras(Estado &s) {
  arbol.reinicia(M, s);
  arbol.simula(M, ojo);
  for (int i = 1; i < SIM; i++)
    if (arbol.simula(M, ojo) < 0) break;
  int k = 0;
  for (int i = 0; i < 3; i++) {
    int b = k >= 0 ? arbol.masvisto(k) : -1;
    if (b < 0) { // no ha imaginado nada: la jugada que prefiere la red
      int j0 = 0;
      const float *L = arbol.pol[0][i];
      for (int j = 1; j < M.nv[s.h[i]]; j++)
        if (L[j] > L[j0]) j0 = j;
      s.h[i] = M.v[s.h[i]][j0];
      k = -1;
      continue;
    }
    k = b;
    s.h[i] = arbol.a[b].h[i];
  }
}
// una jugada. 0: sigue; 1: cazada; 2: se acabó el minuto
SALE(juega) int juega() {
  if (S.tipo == 1) cazadoras(S);
  else {
    turnos++;
    perfecta(S);
  }
  S.tipo = (S.tipo + 1) % 3;
  H.mete(S);
  apunta();
  io[4] = turnos;
  if (fin(S)) return 1;
  return turnos >= 300 ? 2 : 0;
}
