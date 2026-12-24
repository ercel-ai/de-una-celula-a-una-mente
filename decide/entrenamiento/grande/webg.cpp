// El motor de los mundos grandes en el navegador: la misma red, la misma búsqueda y la misma regla
// con que se mide en medirg.cpp, compiladas a WebAssembly con compilag.sh. La página llama a las
// funciones marcadas con EXPORTA, por su nombre; igualweb.mjs es un ejemplo.
//
// Lleva una partida. Primero, mundo() o inventa(); luego, pon(), con la situación que escriba la
// página o la que haya dejado salida(). Cada jugada: empieza(), piensa() hasta tener los futuros
// que se quieran y mueveellas() o muevepresa(). Con regla() mueven ellas sin pensar.
#include "mira.h"
#include "mundosg.h"
#define EXPORTA(nombre) extern "C" __attribute__((export_name(#nombre)))
// Con -DNATIVO se compila dentro de otro programa. En WebAssembly no hay biblioteca, y estas dos
// funciones las pide el compilador
#ifndef NATIVO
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
#endif
typedef ArbolG<60000, 6000> Busqueda;
constexpr int HORIZONTE = 48;  // turnos hacia delante que se pueden dibujar
constexpr int MAX_TRAMOS = 24000;

// ---------- la partida ----------
static RedG redes[2];  // solo se usa la 0
static MundoG mapa;
static Reparto repartidos;
static BaseR base;
static TrazaR traza;
static Busqueda arbol;
static HistoriaG ya_vistas;
static EstadoG situacion;

// ---------- lo que se cambia con la página ----------
static u8 suelo[MAX_CELDAS_G];  // la página escribe aquí el mundo, 1 o 0 por celda
// La situación, para pon() y como queda tras cada jugada: los sitios de las cazadoras, el de la
// presa y, solo a la vuelta, el tipo (a quién le toca)
static int n_cazadoras = 6, intercambio[64];
// pasadas de la red y multiplicaciones que han costado
static double n_pasadas = 0, n_multiplicaciones = 0;
// Un paso imaginado que se dibuja
struct Tramo {
  float parte;       // de los futuros, los que pasan por él, de 0 a 1
  u32 quien_cuando;  // quién << 16 | turno. Quién: de 0 a n_cazadoras - 1, ellas; luego, la presa
  u32 de_donde_a_donde;  // sitio del que sale << 16 | sitio al que va
};
static Tramo lista_tramos[MAX_TRAMOS];

// Las multiplicaciones de la última pasada, contadas capa a capa
static int cuenta_multiplicaciones(const EstadoG& s) {
  int n_filas = traza.n_filas, n_resumen = traza.n_cerca + repartidos.n, ellas = s.tipo == 1;
  int cuerpos = ellas ? n_cazadoras : 1, jugadas = 0;
  for (int i = 0; i < cuerpos; i++) jugadas += mapa.n_vecinos[ellas ? s.cazadora[i] : s.presa];
  return n_filas * D1 * D2 + 2 * n_resumen * D2 + (2 * D2 + N_MEDIDAS) * DG + DG * D2 +
         n_filas * D2 * D2 + 2 * n_resumen * D2 + (7 * D2 + N_MEDIDAS) * DV + DV +
         n_resumen * (D2 * CANALES + CANALES) + (ellas ? cuerpos * n_resumen * 2 * CANALES : 0) +
         jugadas * (n_resumen * CANALES + D2);
}
// Lo que el árbol pregunta en cada nodo: turnos que faltan y probabilidad de cada jugada
struct Evaluador {
  float operator()(const EstadoG& s, float politica[MAX_CAZADORAS][7]) {
    n_pasadas++;
    float turnos = adelanteR(redes[0], mapa, repartidos, n_cazadoras, s, traza, &base);
    n_multiplicaciones += cuenta_multiplicaciones(s);
    for (int i = 0; i < (s.tipo == 1 ? n_cazadoras : 1); i++)
      Busqueda::a_probabilidades(traza.preferencia[i], politica[i],
                                 mapa.n_vecinos[s.tipo == 1 ? s.cazadora[i] : s.presa]);
    return turnos;
  }
};
static Evaluador evaluador;

// ---------- direcciones de memoria que lee o escribe la página ----------
EXPORTA(pesos) float* pesos() {
  return (float*)&redes[0];
}
EXPORTA(npesos) int npesos() {
  return NPAR_G;
}
EXPORTA(libre) u8* libre() {
  return suelo;
}
EXPORTA(sal) int* sal() {
  return intercambio;
}
EXPORTA(ids) short* ids() {
  return mapa.sitio_de;
}
EXPORTA(celdas) short* celdas() {
  return mapa.celda_de;
}
EXPORTA(dist) u8* dist() {
  return mapa.distancia[0];
}
EXPORTA(tramos) Tramo* tramos() {
  return lista_tramos;
}
EXPORTA(evaluaciones) double evaluaciones() {
  return n_pasadas;
}
EXPORTA(operaciones) double operaciones() {
  return n_multiplicaciones;
}

// ---------- preparar la partida ----------
// Prepara el mundo que la página ha dejado en libre(). velocidad: pasos de la presa por cada uno
// de ellas. Devuelve cuántos sitios tiene, o 0 si no vale
EXPORTA(mundo) int mundo(int ancho, int alto, int cazadoras, int velocidad) {
  mapa.ancho = ancho;
  mapa.alto = alto;
  n_cazadoras = cazadoras;
  VEL = velocidad;
  for (int i = 0; i < ancho * alto; i++) mapa.libre[i] = suelo[i];
  if (!mapa.cierra()) return 0;
  reparto(mapa, repartidos);
  preparaR(redes[0], mapa, n_cazadoras, base);
  return mapa.N;
}
// Empieza una partida en la situación que hay en sal()
EXPORTA(pon) void pon(int tipo) {
  for (int i = 0; i < n_cazadoras; i++) situacion.cazadora[i] = intercambio[i];
  situacion.presa = intercambio[n_cazadoras];
  situacion.tipo = tipo;
  ya_vistas.limpia();
  ya_vistas.mete(situacion, n_cazadoras);
}

// ---------- pensar ----------
// Un árbol nuevo para la situación de ahora. La presa no se fija en si repite; ellas, sí
EXPORTA(empieza) void empieza() {
  arbol.n_cazadoras = n_cazadoras;
  arbol.reloj = LARGO;
  arbol.historia = situacion.tipo == 1 ? &ya_vistas : nullptr;
  arbol.reinicia(situacion);
}
// Imagina n futuros más, o los que quepan. Devuelve los que lleva
EXPORTA(piensa) int piensa(int n) {
  for (int i = 0; i < n; i++)
    if (arbol.simula(mapa, evaluador) < 0) break;
  return arbol.a[0].n;
}
// Turnos que calcula que faltan para cazarla
EXPORTA(valor) float valor() {
  return arbol.turnos();
}

// ---------- mover ----------
static void escribe_situacion() {
  for (int i = 0; i < n_cazadoras; i++) intercambio[i] = situacion.cazadora[i];
  intercambio[n_cazadoras] = situacion.presa;
  intercambio[n_cazadoras + 1] = situacion.tipo;
}
// Tras mover: pasa el turno y apunta la situación. Devuelve 1 si la han cazado
static int acaba_turno() {
  situacion.tipo = tipo_siguiente(situacion.tipo);
  ya_vistas.mete(situacion, n_cazadoras);
  escribe_situacion();
  return cazada(situacion, n_cazadoras);
}
// La presa va al sitio que se diga, o a donde diga el árbol si es -1
EXPORTA(muevepresa) int muevepresa(int sitio) {
  if (sitio >= 0)
    situacion.presa = sitio;
  else {
    int hijo = arbol.a[0].n > 1 ? arbol.mas_visitado(0) : -1;
    if (hijo >= 0)
      situacion.presa = arbol.a[hijo].presa;
    else {  // no ha imaginado nada: la jugada que prefiere la red
      if (!arbol.a[0].n) arbol.simula(mapa, evaluador);
      int mejor = 0;
      const float* prob = arbol.politica[0][0];
      for (int j = 1; j < mapa.n_vecinos[situacion.presa]; j++)
        if (prob[j] > prob[mejor]) mejor = j;
      situacion.presa = mapa.vecinos[situacion.presa][mejor];
    }
  }
  return acaba_turno();
}
// Las cazadoras van a donde más futuros han ido
EXPORTA(mueveellas) int mueveellas() {
  if (!arbol.a[0].n) arbol.simula(mapa, evaluador);
  int k = 0;  // el nodo por el que se va bajando; -1, el árbol ya no llega
  for (int i = 0; i < n_cazadoras; i++) {
    int hijo = k >= 0 && arbol.a[k].h0 >= 0 && arbol.a[k].n > 1 ? arbol.mas_visitado(k) : -1;
    if (hijo < 0) {  // no ha imaginado nada: la jugada que prefiere la red
      int mejor = 0;
      const float* prob = arbol.politica[0][i];
      for (int j = 1; j < mapa.n_vecinos[situacion.cazadora[i]]; j++)
        if (prob[j] > prob[mejor]) mejor = j;
      situacion.cazadora[i] = mapa.vecinos[situacion.cazadora[i]][mejor];
      k = -1;
      continue;
    }
    k = hijo;
    situacion.cazadora[i] = arbol.a[hijo].cazadora[i];
  }
  return acaba_turno();
}
// Mueven ellas con la regla escrita a mano, sin la red, tal como se mide: AManoG y mira.h.
// peso_lejos: el de AManoG; cuantas_mira: jugadas que compara mirando la respuesta de la presa
EXPORTA(regla) int regla(float peso_lejos, int cuantas_mira) {
  AManoG a_mano;
  a_mano.peso_lejos = peso_lejos;
  a_mano.cuantas = 8;
  caza_mirando(a_mano, mapa, n_cazadoras, situacion, ya_vistas, cuantas_mira);
  return acaba_turno();
}

// ---------- sortear ----------
// Un mundo nuevo, sorteado como los del examen; queda en libre(). Devuelve cuántos sitios tiene
EXPORTA(inventa) int inventa(int semilla, int ancho, int alto, int cazadoras, int velocidad) {
  Azar azar;
  azar.estado = MEZCLA * (u64)(u32)semilla;
  for (int i = 0; i < 20; i++) azar.crudo();
  n_cazadoras = cazadoras;
  VEL = velocidad;
  generaG(mapa, azar, ancho, alto);
  for (int i = 0; i < ancho * alto; i++) suelo[i] = mapa.libre[i];
  reparto(mapa, repartidos);
  preparaR(redes[0], mapa, n_cazadoras, base);
  return mapa.N;
}
// Una salida: ellas al azar y la presa donde más turnos le quedan, según la regla. La deja en
// sal(), sin empezar la partida: para eso, pon(0). Devuelve cuántos sitios tiene el mundo
EXPORTA(salida) int salida(int semilla) {
  Azar azar;
  azar.estado = (u64)(u32)semilla * MEZCLA | 1;
  for (int i = 0; i < 20; i++) azar.crudo();
  EstadoG s;
  for (int i = 0; i < n_cazadoras; i++) s.cazadora[i] = azar.entero(mapa.N);
  s.tipo = 0;
  s.presa = 0;
  AManoG a_mano;
  float mayor = -1;
  int empatadas = 0;
  for (int p = 0; p < mapa.N; p++) {
    EstadoG e = s;
    e.presa = p;
    float turnos = cazada(e, n_cazadoras) ? -1 : a_mano.turnos(mapa, n_cazadoras, e);
    if (turnos > mayor) {
      mayor = turnos;
      empatadas = 0;
    }
    if (turnos == mayor && azar.entero(++empatadas) == 0) s.presa = p;
  }
  situacion = s;
  escribe_situacion();
  return mapa.N;
}

// ---------- lo que se dibuja ----------
static u8 llega_presa[MAX_SITIOS_G];
// [sitio]: a cuáles llega la presa antes que nadie, y en cuántos turnos; 255, a los que no
EXPORTA(terreno) u8* terreno() {
  alignas(64) u8 pasos_1[MAX_SITIOS_G];  // pasos hasta la cazadora más cercana
  short cola[MAX_SITIOS_G];
  int ventaja_ahora = ventaja(situacion.tipo), puestos = 0, leidos = 0;
  for (int c = 0; c < mapa.N; c++) {
    int menor = 255;
    for (int i = 0; i < n_cazadoras; i++)
      menor = minimo(menor, mapa.distancia[situacion.cazadora[i]][c]);
    pasos_1[c] = menor;
    llega_presa[c] = 255;
  }
  cola[puestos++] = situacion.presa;
  llega_presa[situacion.presa] = 0;
  while (leidos < puestos) {
    int sitio = cola[leidos++], turno = llega_presa[sitio] + 1;
    for (int i = 1; i < mapa.n_vecinos[sitio]; i++) {
      int vecino = mapa.vecinos[sitio][i];
      if (llega_presa[vecino] == 255 && turno < 255 &&
          turno < pasos_1[vecino] * VEL - ventaja_ahora) {
        llega_presa[vecino] = turno;
        cola[puestos++] = vecino;
      }
    }
  }
  return llega_presa;
}
// Los futuros del árbol: por cada paso imaginado de cada cuerpo, qué parte de ellos pasa por
// ahí. Deja los pasos en tramos() y devuelve cuántos son. minimo_futuros: no cuenta los nodos por
// los que ha pasado menos de esa parte
EXPORTA(calculaflujo) int calculaflujo(float minimo_futuros) {
  // tabla hash: el puesto de cada paso en lista_tramos, más uno; 0, libre
  static int tabla[1 << 15];
  memset(tabla, 0, sizeof tabla);
  int n = 0;
  float total = fmaximo(1, arbol.a[0].n);
  for (int i = 1; i < arbol.n_nodos; i++) {
    const NodoG& x = arbol.a[i];
    if (x.n < minimo_futuros * total || x.pa < 0) continue;
    const NodoG& padre = arbol.a[x.pa];
    int quien, turno, desde, hasta;
    if (padre.tipo == 0 || padre.tipo > n_cazadoras) {
      quien = n_cazadoras;
      turno = x.profundidad - 1;
      desde = padre.presa;
      hasta = x.presa;
    } else {
      quien = padre.tipo - 1;
      turno = x.profundidad;
      desde = padre.cazadora[quien];
      hasta = x.cazadora[quien];
    }
    if (turno >= HORIZONTE) continue;
    u32 quien_cuando = (u32)quien << 16 | turno, de_donde_a_donde = (u32)desde << 16 | hasta;
    u32 h = (quien_cuando * 0x9E3779B1u ^ de_donde_a_donde * 0x85EBCA6Bu);  // hueco de la tabla
    h ^= h >> 15;
    h &= (1 << 15) - 1;
    while (tabla[h] && (lista_tramos[tabla[h] - 1].quien_cuando != quien_cuando ||
                        lista_tramos[tabla[h] - 1].de_donde_a_donde != de_donde_a_donde))
      h = (h + 1) & ((1 << 15) - 1);
    if (!tabla[h]) {
      if (n >= MAX_TRAMOS) continue;
      lista_tramos[n] = {0, quien_cuando, de_donde_a_donde};
      tabla[h] = ++n;
    }
    lista_tramos[tabla[h] - 1].parte += x.n / total;
  }
  return n;
}
