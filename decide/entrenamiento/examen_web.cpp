// El examen de medir.cpp dentro del navegador: genera un mundo nuevo, lo resuelve entero y juega
// contra la presa perfecta. Mismo generador, mismas salidas y mismo orden de azar que medir.cpp.
// Cada Worker lleva un mundo.
//
// La página llama a: mundo(), empieza() y paso() hasta que dé 0; y por cada partida, partida() y
// juega() hasta que no dé 0.
#include "arbol.h"
#include "resuelve.h"
#include "mundos.h"
#define EXPORTA(nombre) extern "C" __attribute__((export_name(#nombre)))
// En WebAssembly no hay biblioteca, y estas dos funciones las pide el compilador
extern "C" void* memset(void* destino, int valor, unsigned long n) {
  u8* p = (u8*)destino;
  while (n--) *p++ = valor;
  return destino;
}
extern "C" void* memcpy(void* destino, const void* origen, unsigned long n) {
  u8* p = (u8*)destino;
  const u8* q = (const u8*)origen;
  while (n--) *p++ = *q++;
  return destino;
}
typedef Arbol<120000, 20000> Busqueda;
constexpr int MAX_SITIOS_EXAMEN = 158;  // los mundos con más quedan fuera
constexpr int LIMITE = 300;             // turnos: un minuto
static Red pesos_red;
static Mundo mapa;
static Traza traza;
static Base base;
static Busqueda arbol;
static Historia ya_vistas;
static Resuelve exacta;
static Azar azar;  // el de la partida
static Estado situacion;
static int numero_mundo = 0, turnos = 0, futuros_por_jugada = 1200, salida[8];
static double n_multiplicaciones = 0;

// Lo que el árbol pregunta en cada nodo: turnos que faltan y probabilidad de cada jugada
static float evalua(const Estado& s, float politica[3][7]) {
  n_multiplicaciones += cuenta_multiplicaciones(mapa, s);
  float turnos = adelante(pesos_red, mapa, s, traza, &base);
  int cuerpos = s.tipo == 1 ? 3 : 1;
  for (int i = 0; i < cuerpos; i++)
    Busqueda::a_probabilidades(traza.preferencia[i], politica[i],
                               mapa.n_vecinos[cuerpos == 3 ? s.cazadora[i] : s.presa]);
  return turnos;
}
static auto evaluador = [](const Estado& s, float politica[3][7]) { return evalua(s, politica); };

// ---------- direcciones de memoria y datos que lee la página ----------
EXPORTA(pesos) float* pesos() {
  return (float*)&pesos_red;
}
EXPORTA(npesos) int npesos() {
  return NPAR;
}
// celdas de las tres cazadoras y de la presa, y turnos que van
EXPORTA(sal) int* sal() {
  return salida;
}
EXPORTA(libre) u8* libre() {
  return mapa.libre;
}
EXPORTA(ancho) int ancho() {
  return mapa.ancho;
}
EXPORTA(alto) int alto() {
  return mapa.alto;
}
EXPORTA(operaciones) double operaciones() {
  return n_multiplicaciones;
}

// ---------- el mundo ----------
// Genera el mundo número 'numero' de una semilla. Devuelve cuántos sitios tiene
EXPORTA(mundo) int mundo(int semilla, int numero) {
  Azar azar_mundo;
  azar_mundo.estado = MEZCLA * semilla;
  for (int i = 0; i < 20; i++) azar_mundo.crudo();
  for (int i = 0; i <= numero; i++) {
    do {
      genera(mapa, azar_mundo);
    } while (mapa.N > MAX_SITIOS_EXAMEN);
  }
  numero_mundo = numero;
  prepara(pesos_red, mapa, base);
  return mapa.N;
}
// Resolverlo entero: empieza() y luego paso() hasta que dé 0. empieza() devuelve 0 si no cabe
EXPORTA(empieza) int empieza() {
  static u64 desde = 0;  // la memoria se pide una vez y se aprovecha en los mundos siguientes
  u64 hay = __builtin_wasm_memory_size(0) * 65536ull;
  if (!desde) desde = (hay + 63) & ~63ull;
  u64 hasta = desde + Resuelve::memoria(mapa.N);
  if (hasta > hay && __builtin_wasm_memory_grow(0, (hasta - hay + 65535) / 65536) == -1ul) return 0;
  return exacta.empieza(mapa, (u8*)desde);
}
EXPORTA(paso) int paso() {
  return exacta.paso();
}

// ---------- la partida ----------
static void apunta() {
  for (int i = 0; i < 3; i++) salida[i] = mapa.celda_de[situacion.cazadora[i]];
  salida[3] = mapa.celda_de[situacion.presa];
}
// Salida número 'numero': las tres al azar y la presa donde más aguanta. Devuelve los turnos que
// tardarían unas cazadoras perfectas
EXPORTA(partida) int partida(int numero, int futuros) {
  azar.estado = (numero_mundo * 1000003ull + numero * 7919ull + 1) * MEZCLA | 1;
  for (int i = 0; i < 20; i++) azar.crudo();
  for (int i = 0; i < 3; i++) situacion.cazadora[i] = azar.entero(mapa.N);
  situacion.tipo = 0;
  int mayor = -1, empatadas = 0, donde = 0;
  for (int p = 0; p < mapa.N; p++) {
    situacion.presa = p;
    int aguanta = exacta.turnos(situacion);
    if (aguanta > mayor) {
      mayor = aguanta;
      empatadas = 0;
    }
    if (aguanta == mayor && azar.entero(++empatadas) == 0) donde = p;
  }
  situacion.presa = donde;
  // medir.cpp gasta aquí tres situaciones al azar; el examen de verdad sigue igual
  for (int i = 0; i < 3; i++) {
    Estado s;
    do {
      for (int k = 0; k < 3; k++) s.cazadora[k] = azar.entero(mapa.N);
      s.presa = azar.entero(mapa.N);
      s.tipo = azar.entero(3);
    } while (cazada(s));
  }
  futuros_por_jugada = futuros;
  turnos = 0;
  ya_vistas.limpia();
  ya_vistas.mete(situacion);
  arbol.historia = &ya_vistas;
  apunta();
  return mayor;
}
// La presa va a donde más aguanta; si hay varias iguales, a una al azar
static void mueve_presa_perfecta(Estado& s) {
  int mayor = -1, empatadas = 0, mejor = s.presa;
  for (int i = 0; i < mapa.n_vecinos[s.presa]; i++) {
    Estado e = s;
    e.presa = mapa.vecinos[s.presa][i];
    e.tipo = s.tipo == 0 ? 1 : 0;
    int aguanta = cazada(e) ? 0 : exacta.turnos(e);
    if (aguanta > mayor) {
      mayor = aguanta;
      empatadas = 0;
    }
    if (aguanta == mayor && azar.entero(++empatadas) == 0) mejor = e.presa;
  }
  s.presa = mejor;
}
// Las tres cazadoras imaginan y van a donde más futuros han ido
static void mueve_cazadoras(Estado& s) {
  arbol.reinicia(mapa, s);
  arbol.simula(mapa, evaluador);
  for (int i = 1; i < futuros_por_jugada; i++)
    if (arbol.simula(mapa, evaluador) < 0) break;
  int k = 0;  // el nodo por el que se va bajando; -1, el árbol ya no llega
  for (int i = 0; i < 3; i++) {
    int hijo = k >= 0 ? arbol.mas_visitado(k) : -1;
    if (hijo < 0) {  // no ha imaginado nada: la jugada que prefiere la red
      int mejor = 0;
      const float* prob = arbol.politica[0][i];
      for (int j = 1; j < mapa.n_vecinos[s.cazadora[i]]; j++)
        if (prob[j] > prob[mejor]) mejor = j;
      s.cazadora[i] = mapa.vecinos[s.cazadora[i]][mejor];
      k = -1;
      continue;
    }
    k = hijo;
    s.cazadora[i] = arbol.a[hijo].cazadora[i];
  }
}
// Una jugada. 0: sigue; 1: cazada; 2: se acabó el minuto
EXPORTA(juega) int juega() {
  if (situacion.tipo == 1)
    mueve_cazadoras(situacion);
  else {
    turnos++;
    mueve_presa_perfecta(situacion);
  }
  situacion.tipo = (situacion.tipo + 1) % 3;
  ya_vistas.mete(situacion);
  apunta();
  salida[4] = turnos;
  if (cazada(situacion)) return 1;
  return turnos >= LIMITE ? 2 : 0;
}
