// La misma física y la misma red, para cuerpos de cualquier forma: varios centros, hasta doce
// patas, cada una de su medida y enganchada donde se quiera. Es ../web.cpp llevado a un árbol de
// piezas. Los cuerpos los reparte y los monta cuerpos.js.
//
// La página llama a las funciones marcadas con EXPORTA. En sus parámetros, 'lote' dice qué Mundo
// y 'criatura', cuál de las W que lleva: todas con las mismas piezas, cada una con sus medidas.
// Una pieza se nombra por su número en el Arbol (cuerpo.h); un centro y una pata, por su orden.
// En los bucles, l es el lote, k la criatura (o el número de la memoria), b la pieza, e el extremo
// y s el tramo.
//
// Con SIN_TERRENO sale el motor de antes del suelo roto: ver compila.sh.
#include "mano.h"
#ifndef SIN_TERRENO
#  include "../terreno/regla.h"
#endif
#define EXPORTA extern "C" __attribute__((visibility("default")))

// ---------- lo que pondría la biblioteca de C, que aquí no está ----------
EXPORTA __attribute__((no_builtin)) void* memcpy(void* destino, const void* origen, size_t n) {
  char* a = (char*)destino;
  const char* b = (const char*)origen;
  typedef float v4 __attribute__((vector_size(16), aligned(1)));  // 16 bytes de una vez
  while (n >= 16) {
    *(v4*)a = *(const v4*)b;
    a += 16;
    b += 16;
    n -= 16;
  }
  while (n--) *a++ = *b++;
  return destino;
}
EXPORTA __attribute__((no_builtin)) void* memset(void* destino, int valor, size_t n) {
  char* a = (char*)destino;
  while (n--) *a++ = (char)valor;
  return destino;
}

// ---------- lo que hay ----------
constexpr int MAX_LOTES = 8;
constexpr int EDADES = 24;                 // redes que caben: la misma, con más o menos práctica
constexpr int POR_PIEZA = 8;               // números que se dan de cada pieza para dibujarla
constexpr int POR_MENTE = MEM + 4;         // y de cada pieza de la primera criatura: lo que piensa
static Mundo mundos[MAX_LOTES], anterior;  // anterior: el primer lote, antes de cambiar de cuerpo
static Pesos redes[EDADES];
static Suelos suelos;
static Mando mando;
static float alturas_suelo[CASILLAS_SUELO * CASILLAS_SUELO];
static Paso paso;
// de cada lote: con qué red piensa, cuántas de sus criaturas se ven, y si lo mueve la marcha
// escrita a mano en vez de la red (0, no; 1 o 2, con qué modo de reparte_rumbo)
static int edad[MAX_LOTES], vistas[MAX_LOTES], a_mano[MAX_LOTES];
// cuánto azar se suma a lo que pide la red, y los segundos que lleva la marcha a mano
static float ruido[MAX_LOTES], reloj_a_mano[MAX_LOTES];
static double multiplicaciones = 0;
// Un dedo que tira de una pieza de la primera criatura del primer lote, como con una goma
struct Dedo {
  int pieza;            // negativa: ninguna
  float agarre[3];      // por dónde la coge, en los ejes de la pieza
  float destino[3];     // a dónde quiere llevar ese punto
  float dureza;         // N/m
  float fuerza_maxima;  // N
};
static Dedo dedos[4];
static float para_dibujar[MAX_LOTES * W * PIEZAS * POR_PIEZA], mente[PIEZAS * POR_MENTE];
// de la primera criatura: a qué piezas no les llega lo que pide la red (el azar de ponRuido, sí)
static int apagada[PIEZAS];

// ---------- memoria compartida: dónde escribe la página y dónde lee ----------
EXPORTA float* suelo() {
  return alturas_suelo;
}
EXPORTA float* pesos(int que_edad) {
  return (float*)&redes[que_edad];
}
EXPORTA int npesos() {
  return N_PESOS_ACTOR;
}
// [lote][criatura][pieza][POR_PIEZA]: posición (3), orientación (4) y un número que vale 1 si
// está unida, más 2 si apoya el extremo de fuera
EXPORTA float* salida() {
  return para_dibujar;
}
// [pieza][POR_MENTE]: su memoria, cuánto ha cambiado en este tic, la fuerza de apoyo de cada
// extremo (N) y el esfuerzo de su músculo (N·m)
EXPORTA float* memoria() {
  return mente;
}
// los cuatro Dedo, uno detrás de otro: 'pieza' es un entero y lo demás, números con decimales
EXPORTA float* manos() {
  return (float*)dedos;
}
EXPORTA int piezas() {
  return PIEZAS;
}

// ---------- mandos ----------
EXPORTA void ponEdad(int lote, int que_edad) {
  edad[lote] = que_edad;
}
EXPORTA void ponNervio(float valor) {
  NERVIO = valor;
}
EXPORTA void ponRumbo(float valor) {
  RUMBO = valor;
}
EXPORTA void ponRuido(int lote, float valor) {
  ruido[lote] = valor;
}
// cuántas de las cuatro criaturas de un lote se ven: las demás no se cuentan. cuenta():
// multiplicaciones de la red desde la última vez
EXPORTA void ponVistas(int lote, int n) {
  vistas[lote] = n;
}
EXPORTA double cuenta() {
  double hechas = multiplicaciones;
  multiplicaciones = 0;
  return hechas;
}
// para comparar: la mueve la marcha escrita a mano en vez de la red
EXPORTA void ponMano(int lote, int modo) {
  a_mano[lote] = modo;
  reloj_a_mano[lote] = 0;
  for (auto& de_un_centro : oidos[lote].saltos)
    for (int& saltos : de_un_centro) saltos = SIN_NOTICIAS;
}
EXPORTA void mundo(int lote, int criatura, float roce, float gravedad) {
  mundos[lote].cuerpo.roce[criatura] = roce;
  mundos[lote].cuerpo.gravedad[criatura] = gravedad;
}
EXPORTA void apaga(int pieza, int si) {
  apagada[pieza] = si;
}

// ---------- el suelo roto y la fórmula que corre por él (../terreno/) ----------
#ifndef SIN_TERRENO
constexpr int CASILLAS2 = CASILLAS_SUELO * CASILLAS_SUELO, SITIOS_PROPIOS = 16;
// El suelo de todos, tal como lo nota un centro; un lienzo donde se pinta el que viene; y para el
// examen, suelos que son de una sola criatura, cada uno con el suyo para los centros
static float suelo_de_bola[CASILLAS2], suelo_pintado[CASILLAS2];
static float suelo_propio[SITIOS_PROPIOS][2][CASILLAS2];
// de cada lote: si va por suelo roto, y quién mueve a cada criatura (ver ponRegla)
static int roto[MAX_LOTES], con_regla[MAX_LOTES];
static EstadoR estado_regla[MAX_LOTES];
static float numeros_regla[NREG * JUEGOS], numeros_de_antes[NREG];

EXPORTA int lados() {
  return CASILLAS_SUELO;
}
EXPORTA float* lienzo() {
  return suelo_pintado;
}
EXPORTA float* bola() {
  return suelo_de_bola;
}
// 0, los de la fórmula con reflejos: tres juegos; 1, los de la marcha de antes
EXPORTA float* numerosRegla(int de_antes) {
  return de_antes ? numeros_de_antes : numeros_regla;
}
EXPORTA int nregla() {
  return NREG * JUEGOS;
}
// pinta un suelo roto en el lienzo, y hace en él una plazoleta llana: ver ../terreno/terreno.h
EXPORTA void pinta(int clase, float dureza, int semilla) {
  pinta_terreno(suelo_pintado, clase, dureza, (uint64_t)(unsigned)semilla);
}
EXPORTA void alisa(float x, float y, float llano, float borde) {
  allana(suelo_pintado, x, y, llano, borde);
}
// hay que llamarla cada vez que cambia el suelo de todos, si hay algún lote en suelo roto
EXPORTA void engordaSuelo() {
  engorda(alturas_suelo, suelo_de_bola);
}
EXPORTA void ponRoto(int lote, int si) {
  roto[lote] = si;
  mundos[lote].cuerpo.suelo_roto = si;
  for (int k = 0; k < W; k++) mundos[lote].cuerpo.alturas_de_bola[k] = si ? suelo_de_bola : nullptr;
}
// lo que hay en el lienzo pasa a ser el suelo de una criatura, y solo de ella
EXPORTA void ponSitio(int lote, int criatura, int sitio) {
  memcpy(suelo_propio[sitio][0], suelo_pintado, sizeof suelo_pintado);
  engorda(suelo_pintado, suelo_propio[sitio][1]);
  mundos[lote].cuerpo.alturas_suelo[criatura] = suelo_propio[sitio][0];
  mundos[lote].cuerpo.alturas_de_bola[criatura] = suelo_propio[sitio][1];
}
// quién mueve a una criatura: 0, la red; 1, la fórmula con reflejos; 2, la marcha de antes
EXPORTA void ponRegla(int lote, int criatura, int quien) {
  int bits = 2 * criatura;  // dos bits de con_regla cada una
  con_regla[lote] = (con_regla[lote] & ~(3 << bits)) | (quien << bits);
  estado_regla[lote].nace(criatura);
}
static int quien_mueve(int lote, int criatura) {
  return con_regla[lote] >> 2 * criatura & 3;
}
#endif

// ---------- montar ----------
// Un cuerpo se monta así: vacia; centro y pata, por cada uno que tenga; ponCentro, ponPata y mide,
// con las medidas de cada criatura; pesa, y coloca
EXPORTA void vacia(int lote, int semilla) {
#ifndef SIN_TERRENO
  regla_de_antes(numeros_de_antes);
#endif
  suelos.relieves.x[0].alturas = alturas_suelo;
  mando = {0, 0, 0, 0};
  Mundo& m = mundos[lote];
  memset(&m, 0, sizeof m);
  for (auto& sentido : m.sentido_rodilla) sentido = F(1);
  m.azar.estado = semilla * 2654435761u + 17;
  m.suelos = &suelos;
  m.mando = &mando;
  m.cuerpo.arbol.vacia();
  vistas[lote] = W;
  for (int k = 0; k < W; k++) {
    m.cuerpo.alturas_suelo[k] = alturas_suelo;
#ifndef SIN_TERRENO  // si el lote era de suelo roto, lo sigue siendo
    m.cuerpo.alturas_de_bola[k] = roto[lote] ? suelo_de_bola : nullptr;
#endif
    m.cuerpo.escala_suelo[k] = 1;
    m.cuerpo.roce[k] = .9f;
    m.cuerpo.gravedad[k] = 9.81f;
  }
#ifndef SIN_TERRENO
  m.cuerpo.suelo_roto = roto[lote];
#endif
  for (int parte = 0; parte <= PATAS; parte++)
    for (int k = 0; k < W; k++) pon(m.meta[parte], k, 1, 0, 0);
  for (int k = 0; k < W; k++) m.centro_que_ve[k] = -1;
}
// qué centro ve la luz; -1, todos
EXPORTA void ponVe(int lote, int criatura, int que_centro) {
  mundos[lote].centro_que_ve[criatura] = que_centro;
}
// cuelga un centro, o una pata, de la pieza 'de'. Devuelven qué pieza es: de la pata, su primer
// tramo
EXPORTA int centro(int lote, int de) {
  return mundos[lote].cuerpo.arbol.cuelga_centro(de);
}
EXPORTA int pata(int lote, int de) {
  Cuerpo& c = mundos[lote].cuerpo;
  int i = c.arbol.cuelga_pata(de);
  c.n_patas = c.arbol.n_patas;
  return c.arbol.cadera[i];
}
// medidas de un centro: su radio y dónde se une al que lo sujeta, en metros. escala: la de todo el
// cuerpo; solo se mira en el primer centro
EXPORTA void ponCentro(int lote, int criatura, int que_centro, float radio, float x, float y,
                       float escala) {
  Forma& f = mundos[lote].forma[criatura];
  f.a_medida = true;
  if (!que_centro) {
    f.escala = escala;
    f.radio_centro = radio;
  }
  f.radio_de_centro[que_centro] = radio;
  f.anclaje_centro[que_centro][0] = x;
  f.anclaje_centro[que_centro][1] = y;
  f.anclaje_centro[que_centro][2] = 0;
  f.giro_centro[que_centro] = 0;
}
// dónde se une una pata a la pieza que la sujeta, en metros, y cómo sale, en radianes (ver Forma)
EXPORTA void ponPata(int lote, int criatura, int que_pata, float x, float y, float z, float giro,
                     float elevacion, float ladeo) {
  Forma& f = mundos[lote].forma[criatura];
  f.anclaje_pata[que_pata][0] = x;
  f.anclaje_pata[que_pata][1] = y;
  f.anclaje_pata[que_pata][2] = z;
  f.giro_pata[que_pata] = f.angulo[que_pata] = giro;
  f.elevacion_pata[que_pata] = elevacion;
  f.ladeo_pata[que_pata] = ladeo;
}
// medidas de una pata: el largo de cada tramo (metros), su escala y su fuerza
EXPORTA void mide(int lote, int criatura, int que_pata, float largo0, float largo1, float largo2,
                  float escala, float fuerza) {
  Forma& f = mundos[lote].forma[criatura];
  const float RADIO[SEG] = {.062f, .050f, .038f};
  f.largo_pata[que_pata][0] = largo0;
  f.largo_pata[que_pata][1] = largo1;
  f.largo_pata[que_pata][2] = largo2;
  for (int tramo = 0; tramo < SEG; tramo++) f.radio_pata[que_pata][tramo] = RADIO[tramo] * escala;
  f.escala_pata[que_pata] = escala;
  f.fuerza_pata[que_pata] = fuerza;
}
// calcula masas, músculos y uniones con las medidas que se han dado
EXPORTA void pesa(int lote, int criatura) {
  masas_a_medida(mundos[lote].cuerpo, criatura, mundos[lote].forma[criatura]);
}
// medio largo y radio de una pieza, en metros
EXPORTA float medio(int lote, int criatura, int pieza) {
  return mundos[lote].cuerpo.medio_largo[pieza][criatura];
}
EXPORTA float grueso(int lote, int criatura, int pieza) {
  return mundos[lote].cuerpo.radio[pieza][criatura];
}
// una pieza sin memoria y sin gesto anterior; y una criatura entera
static void olvida_pieza(Mundo& m, int k, int b) {
  for (int j = 0; j < MEM; j++) m.memoria[b][j][k] = 0;
  for (int x = 0; x < 2; x++) m.accion[b][x][k] = m.accion_previa[b][x][k] = 0;
}
EXPORTA void olvida(int lote, int criatura) {
  for (int b = 0; b < PIEZAS; b++) olvida_pieza(mundos[lote], criatura, b);
}
// La pone quieta y entera en un sitio, con las patas en reposo. rumbo: hacia dónde mira; vuelta:
// cuánto se la vuelca alrededor de su eje x. En radianes
EXPORTA void coloca(int lote, int criatura, float x, float y, float z, float rumbo, float vuelta) {
  Mundo& m = mundos[lote];
  Cuerpo& c = m.cuerpo;
  Cuaternion1 a{0, 0, sinf(rumbo / 2), cosf(rumbo / 2)};
  Cuaternion1 b{sinf(vuelta / 2), 0, 0, cosf(vuelta / 2)};
  pon(c.orientacion[0], criatura, compone(a, b));
  pon(c.pos[0], criatura, x, y, z);
  pon(c.vel[0], criatura, 0, 0, 0);
  pon(c.vel_giro[0], criatura, 0, 0, 0);
  for (int i = 1; i < c.arbol.n_centros; i++) {
    c.unida[c.arbol.centro[i]][criatura] = 1;
    c.rigidez[c.arbol.centro[i]][criatura] = 1;
    colocaCentro(c, criatura, i);
  }
  for (int i = 0; i < c.arbol.n_patas; i++) {
    for (int s = 0; s < SEG; s++) {
      c.unida[c.arbol.cadera[i] + s][criatura] = 1;
      c.rigidez[c.arbol.cadera[i] + s][criatura] = 1;
    }
    colocaPata(c, criatura, i, 0, 0, 0);
  }
}

// ---------- cambiar de cuerpo sin parar ----------
// Solo en el primer lote. Se guarda el de antes, se monta el nuevo y cada pieza que ya estaba se
// trae tal como iba; las nuevas brotan
EXPORTA void guarda() {
  anterior = mundos[0];
}
// la pieza 'nueva' sigue como iba la 'vieja' del cuerpo guardado
EXPORTA void trae(int nueva, int vieja) {
  Cuerpo& c = mundos[0].cuerpo;
  const Cuerpo& antes = anterior.cuerpo;
  c.pos[nueva] = antes.pos[vieja];
  c.vel[nueva] = antes.vel[vieja];
  c.vel_giro[nueva] = antes.vel_giro[vieja];
  c.eje[nueva] = antes.eje[vieja];
  c.orientacion[nueva] = antes.orientacion[vieja];
  c.unida[nueva] = antes.unida[vieja];
  c.rigidez[nueva] = antes.rigidez[vieja];
  c.objetivo_y[nueva] = antes.objetivo_y[vieja];
  c.objetivo_z[nueva] = antes.objetivo_z[vieja];
  c.objetivo_previo_y[nueva] = antes.objetivo_previo_y[vieja];
  c.objetivo_previo_z[nueva] = antes.objetivo_previo_z[vieja];
  c.impulso_union[nueva] = antes.impulso_union[vieja];
  c.impulso_torsion[nueva] = antes.impulso_torsion[vieja];
  c.impulso_y[nueva] = antes.impulso_y[vieja];
  c.impulso_z[nueva] = antes.impulso_z[vieja];
  for (int e = 0; e < 2; e++) {
    c.impulso_normal[nueva][e] = antes.impulso_normal[vieja][e];
    c.impulso_roce1[nueva][e] = antes.impulso_roce1[vieja][e];
    c.impulso_roce2[nueva][e] = antes.impulso_roce2[vieja][e];
    c.apoyo[nueva][e] = antes.apoyo[vieja][e];
  }
  c.esfuerzo[nueva] = antes.esfuerzo[vieja];
  for (int j = 0; j < MEM; j++) mundos[0].memoria[nueva][j] = anterior.memoria[vieja][j];
  for (int x = 0; x < 2; x++) {
    mundos[0].accion[nueva][x] = anterior.accion[vieja][x];
    mundos[0].accion_previa[nueva][x] = anterior.accion_previa[vieja][x];
  }
  mundos[0].sentido_rodilla[nueva] = anterior.sentido_rodilla[vieja];
}
// el roce del suelo, la gravedad, el azar y quién ve la luz siguen como estaban
EXPORTA void ambiente() {
  for (int k = 0; k < W; k++) {
    mundos[0].cuerpo.roce[k] = anterior.cuerpo.roce[k];
    mundos[0].cuerpo.gravedad[k] = anterior.cuerpo.gravedad[k];
  }
  mundos[0].azar = anterior.azar;
  for (int k = 0; k < W; k++)
    mundos[0].centro_que_ve[k] = anterior.centro_que_ve[k] < mundos[0].cuerpo.arbol.n_centros
                                     ? anterior.centro_que_ve[k]
                                     : 0;
}
// Una pata nueva, casi sin apretar aún (ver rigidez), con esos dos ángulos y a la velocidad de la
// pieza que la sujeta. Como brotaCentro y afloja, solo a la primera criatura del primer lote
EXPORTA void brota(int que_pata, float angulo_y, float angulo_z) {
  Cuerpo& c = mundos[0].cuerpo;
  for (int s = 0; s < SEG; s++) {
    c.unida[c.arbol.cadera[que_pata] + s][0] = 1;
    c.rigidez[c.arbol.cadera[que_pata] + s][0] = .06f;
  }
  colocaPata(c, 0, que_pata, 0, angulo_y, angulo_z);
  int sujeta = c.padre(c.arbol.cadera[que_pata]);
  for (int s = 0; s < SEG; s++)
    pon(c.vel[c.arbol.cadera[que_pata] + s], 0, c.vel[sujeta].x[0], c.vel[sujeta].y[0],
        c.vel[sujeta].z[0]);
}
// y un centro nuevo
EXPORTA void brotaCentro(int que_centro) {
  Cuerpo& c = mundos[0].cuerpo;
  int pieza = c.arbol.centro[que_centro], sujeta = c.padre(pieza);
  c.unida[pieza][0] = 1;
  c.rigidez[pieza][0] = .06f;
  colocaCentro(c, 0, que_centro);
  {  // si ella está inclinada, el nuevo no nace bajo tierra ni en el aire
    Vec3 normal;
    vf suelo;
    c.mide_suelo(c.pos[pieza], suelo, normal);
    float techo = suelo[0] + .85f > c.pos[sujeta].z[0] ? suelo[0] + .85f : c.pos[sujeta].z[0];
    c.pos[pieza].z[0] = limita(c.pos[pieza].z[0], suelo[0] + .28f, techo);
  }
  pon(c.vel[pieza], 0, c.vel[sujeta].x[0], c.vel[sujeta].y[0], c.vel[sujeta].z[0]);
}

// ---------- vivir ----------
// a dónde va una parte (0, el cuerpo; 1+i, la pata i si va suelta): dirección y m/s
EXPORTA void meta(int lote, int criatura, int parte, float x, float y, float metros_por_segundo) {
  pon(mundos[lote].meta[parte], criatura, x, y, 0);
  mundos[lote].rapidez[parte][criatura] = metros_por_segundo;
}
// separa una pieza de la que la sujeta
EXPORTA void suelta(int lote, int criatura, int pieza) {
  mundos[lote].cuerpo.unida[pieza][criatura] = 0;
}
// vuelve a unir una pieza a su padre, al principio casi sin apretar (ver rigidez)
EXPORTA void une(int lote, int criatura, int pieza) {
  Cuerpo& c = mundos[lote].cuerpo;
  c.unida[pieza][criatura] = 1;
  c.rigidez[pieza][criatura] = .004f;
  c.impulso_torsion[pieza][criatura] = c.impulso_y[pieza][criatura] = c.impulso_z[pieza][criatura] =
      0;
  pon(c.impulso_union[pieza], criatura, 0, 0, 0);
}
// le da un golpe a una pieza: m/s que se suman a su velocidad
EXPORTA void lanza(int lote, int criatura, int pieza, float vx, float vy, float vz) {
  Cuerpo& c = mundos[lote].cuerpo;
  c.vel[pieza].x[criatura] += vx;
  c.vel[pieza].y[criatura] += vy;
  c.vel[pieza].z[criatura] += vz;
}
// cómo están los cables de todas las rodillas: 1, bien; -1, cruzados
EXPORTA void rodillas(float sentido) {
  for (int l = 0; l < MAX_LOTES; l++) {
    const Arbol& arbol = mundos[l].cuerpo.arbol;
    for (int i = 0; i < arbol.n_patas; i++)
      mundos[l].sentido_rodilla[arbol.cadera[i] + 1] = F(sentido);
  }
}
// cambia cuánto aprieta una unión, de 0 a 1. Sola vuelve a 1 en cosa de medio segundo
EXPORTA void afloja(int pieza, float rigidez) {
  mundos[0].cuerpo.rigidez[pieza][0] = rigidez;
}
// la del suelo en un punto, en metros
EXPORTA float altura(float x, float y) {
  Vec3 normal;
  vf alturas;
  mundos[0].cuerpo.mide_suelo(vec3(F(x), F(y), F(0)), alturas, normal);
  return alturas[0];
}
// tira de las piezas que tienen cogidas los dedos, durante dt segundos
static void agarra(float dt) {
  Cuerpo& c = mundos[0].cuerpo;
  for (int i = 0; i < 4; i++) {
    Dedo& dedo = dedos[i];
    if (dedo.pieza < 0 || dedo.dureza <= 0 || dedo.pieza >= c.arbol.n_piezas) continue;
    int b = dedo.pieza;
    Cuaternion1 giro = lee(c.orientacion[b], 0);
    // el punto cogido: del centro de la pieza a él (o), dónde está (p) y a qué velocidad va (v)
    float o[3];
    gira(giro, dedo.agarre, o);
    float px = c.pos[b].x[0] + o[0], py = c.pos[b].y[0] + o[1], pz = c.pos[b].z[0] + o[2];
    float wx = c.vel_giro[b].x[0], wy = c.vel_giro[b].y[0], wz = c.vel_giro[b].z[0];
    float vx = c.vel[b].x[0] + wy * o[2] - wz * o[1];
    float vy = c.vel[b].y[0] + wz * o[0] - wx * o[2];
    float vz = c.vel[b].z[0] + wx * o[1] - wy * o[0];
    // un muelle con freno, sin pasar de la fuerza máxima
    float freno = dedo.dureza * .045f;
    float fx = dedo.dureza * (dedo.destino[0] - px) - freno * vx;
    float fy = dedo.dureza * (dedo.destino[1] - py) - freno * vy;
    float fz = dedo.dureza * (dedo.destino[2] - pz) - freno * vz;
    float tira = sqrtf(fx * fx + fy * fy + fz * fz), maxima = dedo.fuerza_maxima;
    if (tira > maxima) {
      fx *= maxima / tira;
      fy *= maxima / tira;
      fz *= maxima / tira;
    }
    // cuánto cambian la velocidad y el giro: t es el par que hace la fuerza
    float por_masa = c.inv_masa[b][0] * dt, por_inercia = c.inv_inercia[b][0] * dt;
    float por_inercia_extra = c.inv_inercia_extra[b][0] * dt;
    c.vel[b].x[0] += fx * por_masa;
    c.vel[b].y[0] += fy * por_masa;
    c.vel[b].z[0] += fz * por_masa;
    float tx = o[1] * fz - o[2] * fy, ty = o[2] * fx - o[0] * fz, tz = o[0] * fy - o[1] * fx;
    float d = (tx * c.eje[b].x[0] + ty * c.eje[b].y[0] + tz * c.eje[b].z[0]) * por_inercia_extra;
    c.vel_giro[b].x[0] += tx * por_inercia + c.eje[b].x[0] * d;
    c.vel_giro[b].y[0] += ty * por_inercia + c.eje[b].y[0] * d;
    c.vel_giro[b].z[0] += tz * por_inercia + c.eje[b].z[0] * d;
  }
}
static vf memoria_nueva[PIEZAS][MEM], pide[PIEZAS][2];
// lo que se enseña de la primera criatura: su memoria y cuánto ha cambiado. Ver memoria()
EN_LINEA void ensena_memoria(const Mundo& m, int n) {
  for (int b = 0; b < n; b++) {
    float cambio2 = 0;
    for (int k = 0; k < MEM; k++) {
      float d = memoria_nueva[b][k][0] - m.memoria[b][k][0];
      cambio2 += d * d;
      mente[b * POR_MENTE + k] = memoria_nueva[b][k][0];
    }
    mente[b * POR_MENTE + MEM] = sqrtf(cambio2);
  }
}
// La criatura vuelve a empezar donde estaba. Se usa si la física se ha roto: números imposibles,
// o más de 50 m/s por pieza, de media. n: cuántas piezas tiene
EN_LINEA void recupera(int l, int k, int n) {
  Cuerpo& c = mundos[l].cuerpo;
  float x = c.pos[0].x[k], y = c.pos[0].y[k];
  if (!(fabsf(x) < 1e4f) || !(fabsf(y) < 1e4f)) x = y = 0;
  for (int b = 0; b < n; b++) {
    pon(c.vel_giro[b], k, 0, 0, 0);
    for (int e = 0; e < 2; e++)
      c.impulso_normal[b][e][k] = c.impulso_roce1[b][e][k] = c.impulso_roce2[b][e][k] = 0;
    c.objetivo_y[b][k] = c.objetivo_z[b][k] = c.objetivo_previo_y[b][k] =
        c.objetivo_previo_z[b][k] = 0;
  }
  olvida(l, k);
  coloca(l, k, x, y, altura(x, y) + .6f, 0, 0);
}
// deja en o lo que hace falta para dibujar una pieza: ver salida()
EN_LINEA void dibuja(const Cuerpo& c, int k, int b, float* o) {
  o[0] = c.pos[b].x[k];
  o[1] = c.pos[b].y[k];
  o[2] = c.pos[b].z[k];
  o[3] = c.orientacion[b].x[k];
  o[4] = c.orientacion[b].y[k];
  o[5] = c.orientacion[b].z[k];
  o[6] = c.orientacion[b].w[k];
  o[7] = c.unida[b][k] + 2.f * (c.apoyo[b][0][k] > 2.f);
}
#ifndef SIN_TERRENO
// Lo que pide la fórmula, para las criaturas que mueve ella en vez de la red. Se calcula para las
// cuatro, en una copia de lo que recuerda, y se queda solo lo de las suyas
static EstadoR copia_estado;
EN_LINEA void mueve_la_formula(const Mundo& m, int l, int n, EstadoR& estado) {
  for (int quien = 1; quien < 4; quien++) {
    int alguna = 0;
    for (int k = 0; k < W; k++) alguna |= quien_mueve(l, k) == quien;
    if (!alguna) continue;
    vf pide_ella[PIEZAS][2];
    memset(pide_ella, 0, sizeof pide_ella);
    estado = estado_regla[l];
    const bool con_reflejos = quien == 1;
    regla(m, con_reflejos ? numeros_regla : numeros_de_antes, estado, pide_ella, false,
          con_reflejos);
    for (int k = 0; k < W; k++)
      if (quien_mueve(l, k) == quien) {
        for (int b = 0; b < n; b++)
          for (int x = 0; x < 2; x++) pide[b][x][k] = pide_ella[b][x][k];
        estado_regla[l].trae(estado, k);
      }
  }
}
#endif
// una decisión de todas las criaturas de los lotes desde..hasta-1: treinta por segundo
EXPORTA void tic(int desde, int hasta) {
  for (int l = desde; l < hasta; l++) {
    Mundo& m = mundos[l];
    Cuerpo& c = m.cuerpo;
    const int n = c.n_piezas();
    m.mide();

    // ---------- pensar
    MULTIPLICACIONES = 0;
    piensa(redes[edad[l]], c.arbol, m.sentidos, c.unida, m.memoria, memoria_nueva, pide, paso);
    multiplicaciones += MULTIPLICACIONES * vistas[l];
    if (l == 0)
      for (int b = 1; b < n; b++)
        if (apagada[b]) pide[b][0][0] = pide[b][1][0] = 0;
    if (l == 0) ensena_memoria(m, n);
    memcpy(m.memoria, memoria_nueva, sizeof memoria_nueva);
    if (ruido[l] > 0)
      for (int b = 1; b < n; b++)
        for (int x = 0; x < 2; x++)
          for (int k = 0; k < W; k++) pide[b][x][k] += ruido[l] * m.azar.normal();
    if (a_mano[l]) {
      for (int b = 0; b < n; b++) pide[b][0] = pide[b][1] = F(0);
      reparte_rumbo(m, l, a_mano[l]);
      marcha(m, MARCHA, reloj_a_mano[l], pide);
      reloj_a_mano[l] += DT;
#ifdef MANO_CON_AZAR
      // control: la fórmula, con el mismo azar en los gestos que la red
      for (int b = 1; b < n; b++)
        for (int x = 0; x < 2; x++)
          for (int k = 0; k < W; k++) pide[b][x][k] += .15f * m.azar.normal();
#endif
    }
#ifndef SIN_TERRENO
    if (con_regla[l]) mueve_la_formula(m, l, n, copia_estado);
#endif

    // ---------- moverse: lo mismo que Cuerpo::tic, pero en el primer lote tiran además los dedos,
    // ---------- y las uniones recién hechas van apretando poco a poco
    m.actua(pide);
    c.planos();
    float dt = DT / SUBPASOS;
    for (int s = 0; s < SUBPASOS; s++) {
      c.repasa_planos(s);
      if (l == 0) agarra(dt);
      c.subpaso(dt, (s + 1.f) / SUBPASOS);
    }
    for (int b = 1; b < n; b++) {
      c.objetivo_previo_y[b] = c.objetivo_y[b];
      c.objetivo_previo_z[b] = c.objetivo_z[b];
      c.esfuerzo[b] *= 1.f / SUBPASOS;
      c.rigidez[b] = minimo(c.rigidez[b] * F(1.32f), F(1));
    }
    for (int b = 0; b < n; b++) {
      c.apoyo[b][0] *= 1.f / SUBPASOS;
      c.apoyo[b][1] *= 1.f / SUBPASOS;
      c.eje[b] = gira(c.orientacion[b], vec3(F(1), F(0), F(0)));
    }

    // ---------- contar cómo ha quedado
    if (l == 0)
      for (int b = 0; b < n; b++) {
        mente[b * POR_MENTE + MEM + 1] = c.apoyo[b][0][0];
        mente[b * POR_MENTE + MEM + 2] = c.apoyo[b][1][0];
        mente[b * POR_MENTE + MEM + 3] = c.esfuerzo[b][0];
      }
    for (int k = 0; k < W; k++) {
      float velocidades = 0;
      for (int b = 0; b < n; b++)
        velocidades += fabsf(c.vel[b].x[k]) + fabsf(c.vel[b].z[k]) + fabsf(c.vel[b].y[k]);
      if (!(velocidades < 50.f * n)) recupera(l, k, n);
      float* o = para_dibujar + (l * W + k) * PIEZAS * POR_PIEZA;
      for (int b = 0; b < n; b++) {
        dibuja(c, k, b, o);
        o += POR_PIEZA;
      }
    }
  }
}
