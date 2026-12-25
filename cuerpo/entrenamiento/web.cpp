// La misma física y la misma red del entrenador, para el navegador. Cada lote lleva cuatro
// criaturas a la vez.
//
// La página llama a las funciones marcadas con EXPORTA. En sus parámetros, 'lote' dice qué Mundo
// y 'criatura', cuál de las W que lleva. Las piezas se numeran como en cuerpo.h.
// En los bucles, l es el lote, k la criatura (o el número de la memoria), b la pieza e i la pata.
//
// Con CON_TERRENO sale el motor de la página de ahora, que lleva suelos rotos; sin él, el de antes.
// Ver compila.sh.
#include "mundo.h"
#ifdef CON_TERRENO
#  include "terreno/terreno.h"
#endif
#define EXPORTA extern "C" __attribute__((visibility("default")))

// ---------- lo que pondría la biblioteca de C, que aquí no está ----------
EXPORTA __attribute__((no_builtin)) void* memcpy(void* destino, const void* origen, size_t n) {
  char* a = (char*)destino;
  const char* b = (const char*)origen;
  while (n >= 16) {
    typedef float v4 __attribute__((vector_size(16), aligned(1)));  // 16 bytes de una vez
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
enum {
  MAX_LOTES = 260,
  EDADES = 24,         // redes que caben: la misma, con más o menos práctica
  POR_PIEZA = 8,       // números que se dan de cada pieza para dibujarla
  POR_MENTE = MEM + 4  // y de cada pieza de la primera criatura, para ver lo que piensa
};
static Mundo mundos[MAX_LOTES];
static Pesos redes[EDADES];
static Suelos suelos;
static Mando mando;
static float alturas_suelo[CASILLAS_SUELO * CASILLAS_SUELO];
static Paso paso;
// de cada lote: con qué red piensa y cuántas de sus criaturas se ven
static int edad[MAX_LOTES], vistas[MAX_LOTES], n_lotes = 0;
static float ruido[MAX_LOTES];  // cuánto azar se suma a lo que pide la red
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
static float fuerza[PIEZAS];  // nadie la usa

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
EXPORTA int ntodo() {
  return N_PESOS;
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

// ---------- el suelo roto (terreno/) ----------
#ifdef CON_TERRENO
// el suelo de todos, tal como lo nota un centro, y un lienzo donde se pinta el que viene
static float suelo_de_bola[CASILLAS_SUELO * CASILLAS_SUELO];
static float suelo_pintado[CASILLAS_SUELO * CASILLAS_SUELO];
static int roto = 0;  // ¿van todos los lotes por suelo roto?
EXPORTA int lados() {
  return CASILLAS_SUELO;
}
EXPORTA float* lienzo() {
  return suelo_pintado;
}
EXPORTA float* bola() {
  return suelo_de_bola;
}
// pinta un suelo roto en el lienzo, y hace en él una plazoleta llana: ver terreno/terreno.h
EXPORTA void pinta(int clase, float dureza, int semilla) {
  pinta_terreno(suelo_pintado, clase, dureza, (uint64_t)(unsigned)semilla);
}
EXPORTA void alisa(float x, float y, float llano, float borde) {
  allana(suelo_pintado, x, y, llano, borde);
}
// hay que llamarla cada vez que cambia el suelo de todos, si es de los rotos
EXPORTA void engordaSuelo() {
  engorda(alturas_suelo, suelo_de_bola);
}
EXPORTA void ponRoto(int si) {
  roto = si;
  for (auto& m : mundos) {
    m.cuerpo.suelo_roto = si;
    for (int k = 0; k < W; k++) m.cuerpo.alturas_de_bola[k] = si ? suelo_de_bola : nullptr;
  }
}
#endif

// ---------- los lotes ----------
// Llena un lote de criaturas al azar. soltura, de 0 a 1: con qué frecuencia nacen sin alguna pata.
// Devuelve cuántos lotes hay, o 0 si no cabe
EXPORTA int crea(int lote, int n_patas, int que_edad, int semilla, float soltura) {
  if (lote >= MAX_LOTES) return 0;
  suelos.relieves.x[0].alturas = alturas_suelo;
  mando = {soltura, soltura, 0};
  Mundo& m = mundos[lote];
  m.crea(n_patas, semilla * 2654435761u + 17, &suelos, &mando);
  edad[lote] = que_edad;
  vistas[lote] = W;
  if (lote >= n_lotes) n_lotes = lote + 1;
#ifdef CON_TERRENO
  m.cuerpo.suelo_roto = roto;
#endif
  for (int k = 0; k < W; k++) {
#ifdef CON_TERRENO
    m.cuerpo.alturas_de_bola[k] = roto ? suelo_de_bola : nullptr;
#endif
    m.cuerpo.escala_suelo[k] = 1;
    m.cuerpo.roce[k] = .9f;
    m.cuerpo.gravedad[k] = 9.81f;
  }
  return n_lotes;
}
EXPORTA void lotes(int n) {
  n_lotes = n;
}
EXPORTA void ponEdad(int lote, int que_edad) {
  edad[lote] = que_edad;
}
EXPORTA void ponNervio(int, float valor) {
  NERVIO = valor;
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
EXPORTA void ponRuido(int lote, float valor) {
  ruido[lote] = valor;
}

// ---------- una criatura ----------
// deja del todo firme la unión de una pieza que se acaba de unir
EXPORTA void rigida(int lote, int criatura, int pieza) {
  mundos[lote].cuerpo.rigidez[pieza][criatura] = 1;
}
EXPORTA void olvida(int lote, int criatura) {
  for (int b = 0; b < PIEZAS; b++)
    for (int m = 0; m < MEM; m++) mundos[lote].memoria[b][m][criatura] = 0;
}
EXPORTA void mundo(int lote, int criatura, float roce, float gravedad) {
  mundos[lote].cuerpo.roce[criatura] = roce;
  mundos[lote].cuerpo.gravedad[criatura] = gravedad;
}
// por cuánto se multiplican las alturas del suelo
EXPORTA void relieve(int lote, int criatura, float escala) {
  mundos[lote].cuerpo.escala_suelo[criatura] = escala;
}
// para el control de la pata suelta: apaga los músculos de una pieza de la primera criatura
static bool apagada[PIEZAS];
EXPORTA void apaga(int pieza, int si) {
  apagada[pieza] = si;
}
// Cuerpo a medida: tamaño, radio del centro, largo de cada tramo (los mismos en todas las patas) y
// fuerza de los músculos. En metros, para un cuerpo de escala 1. Dónde va cada pata lo dice
// angulo()
EXPORTA void forma(int lote, int criatura, float escala, float radio_centro, float largo0,
                   float largo1, float largo2, float fuerza_musculos) {
  Forma& f = mundos[lote].forma[criatura];
  f.escala = escala;
  f.radio_centro = radio_centro * escala;
  f.largo[0] = largo0 * escala;
  f.largo[1] = largo1 * escala;
  f.largo[2] = largo2 * escala;
  f.radio[0] = .062f * escala;
  f.radio[1] = .050f * escala;
  f.radio[2] = .038f * escala;
  masas(mundos[lote].cuerpo, criatura, f, fuerza_musculos);
}
// en qué ángulo del centro va una pata
EXPORTA void angulo(int lote, int criatura, int pata, float radianes) {
  mundos[lote].forma[criatura].angulo[pata] = radianes;
  anclaPata(mundos[lote].cuerpo, criatura, pata, mundos[lote].forma[criatura]);
}
// La pone quieta en un sitio, con las patas que tenga unidas en reposo. rumbo: hacia dónde mira;
// vuelta: cuánto se la vuelca alrededor de su eje x. En radianes
EXPORTA void coloca(int lote, int criatura, float x, float y, float z, float rumbo, float vuelta) {
  Mundo& m = mundos[lote];
  Cuerpo& c = m.cuerpo;
  Cuaternion1 a{0, 0, sinf(rumbo / 2), cosf(rumbo / 2)};
  Cuaternion1 b{sinf(vuelta / 2), 0, 0, cosf(vuelta / 2)};
  pon(c.orientacion[0], criatura, compone(a, b));
  pon(c.pos[0], criatura, x, y, z);
  pon(c.vel[0], criatura, 0, 0, 0);
  pon(c.vel_giro[0], criatura, 0, 0, 0);
  for (int i = 0; i < c.n_patas; i++)
    if (c.unida[1 + i * SEG][criatura] > .5f) colocaPata(c, criatura, i, 0, 0, 0);
}
// a dónde va una parte (0, el cuerpo; 1+i, la pata i si va suelta): dirección y m/s
EXPORTA void meta(int lote, int criatura, int parte, float x, float y, float metros_por_segundo) {
  pon(mundos[lote].meta[parte], criatura, x, y, 0);
  mundos[lote].rapidez[parte][criatura] = metros_por_segundo;
}
EXPORTA void suelta(int lote, int criatura, int pieza) {
  mundos[lote].cuerpo.unida[pieza][criatura] = 0;
}
// Vuelve a unir una pieza a su padre, al principio casi sin apretar (ver rigidez). Si es la primera
// de la pata y se da un ángulo (más de -99), la une al centro por ahí
EXPORTA void une(int lote, int criatura, int pieza, float radianes) {
  Cuerpo& c = mundos[lote].cuerpo;
  int pata = (pieza - 1) / SEG;
  if ((pieza - 1) % SEG == 0 && radianes > -99) {
    mundos[lote].forma[criatura].angulo[pata] = radianes;
    anclaPata(c, criatura, pata, mundos[lote].forma[criatura]);
  }
  c.unida[pieza][criatura] = 1;
  c.rigidez[pieza][criatura] = .004f;
  c.impulso_torsion[pieza][criatura] = c.impulso_y[pieza][criatura] = c.impulso_z[pieza][criatura] =
      0;
  pon(c.impulso_union[pieza], criatura, 0, 0, 0);
}
// suelta una pata y la deja tumbada y quieta en un sitio
EXPORTA void aparca(int lote, int criatura, int pata, float x, float y) {
  Cuerpo& c = mundos[lote].cuerpo;
  int cadera = 1 + pata * SEG;
  c.unida[cadera][criatura] = 0;
  for (int s = 0; s < SEG; s++) {
    pon(c.pos[cadera + s], criatura, x + s * .3f, y, .1f);
    pon(c.orientacion[cadera + s], criatura, {0, 0, 0, 1});
    pon(c.vel[cadera + s], criatura, 0, 0, 0);
    pon(c.vel_giro[cadera + s], criatura, 0, 0, 0);
  }
}
// suma lo que se le da a la posición y a la velocidad de una pieza
EXPORTA void traslada(int lote, int criatura, int pieza, float x, float y, float z, float vx,
                      float vy, float vz) {
  Cuerpo& c = mundos[lote].cuerpo;
  c.pos[pieza].x[criatura] += x;
  c.pos[pieza].y[criatura] += y;
  c.pos[pieza].z[criatura] += z;
  c.vel[pieza].x[criatura] += vx;
  c.vel[pieza].y[criatura] += vy;
  c.vel[pieza].z[criatura] += vz;
}
EXPORTA void ponRumbo(float valor) {
  RUMBO = valor;
}

// ---------- medidas ----------
// la altura del suelo para una criatura concreta: en las medidas, cada una puede llevar su relieve
EXPORTA float alturaDe(int lote, int criatura, float x, float y) {
  Vec3 normal;
  vf alturas;
  mundos[lote].cuerpo.mide_suelo(vec3(F(x), F(y), F(0)), alturas, normal);
  return alturas[criatura];
}
EXPORTA float altura(float x, float y) {
  Vec3 normal;
  vf alturas;
  mundos[0].cuerpo.mide_suelo(vec3(F(x), F(y), F(0)), alturas, normal);
  return alturas[0];
}
// de una pieza: 0 y 1, los ángulos de su unión; 2, el esfuerzo de su músculo; otro, si está
// unida
EXPORTA float angulos(int lote, int criatura, int pieza, int cual) {
  return cual == 0   ? mundos[lote].cuerpo.angulo_y[pieza][criatura]
         : cual == 1 ? mundos[lote].cuerpo.angulo_z[pieza][criatura]
         : cual == 2 ? mundos[lote].cuerpo.esfuerzo[pieza][criatura]
                     : mundos[lote].cuerpo.unida[pieza][criatura];
}

// ---------- un tic ----------
// tira de las piezas que tienen cogidas los dedos, durante dt segundos
static void agarra(float dt) {
  Cuerpo& c = mundos[0].cuerpo;
  for (int i = 0; i < 4; i++) {
    Dedo& dedo = dedos[i];
    if (dedo.pieza < 0 || dedo.dureza <= 0) continue;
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
#include "vivo.h"
// Si la física se ha roto (números imposibles), la criatura vuelve a empezar donde estaba. n:
// cuántas piezas tiene
EN_LINEA void recupera(int l, int k, int n) {
  Mundo& m = mundos[l];
  Cuerpo& c = m.cuerpo;
  float x = c.pos[0].x[k], y = c.pos[0].y[k];
  if (!(fabsf(x) < 1e4f)) x = y = 0;
  for (int b = 0; b < n; b++) {
    pon(c.vel_giro[b], k, 0, 0, 0);
    c.impulso_normal[b][0][k] = c.impulso_roce1[b][0][k] = c.impulso_roce2[b][0][k] =
        c.impulso_normal[b][1][k] = c.impulso_roce1[b][1][k] = c.impulso_roce2[b][1][k] = 0;
  }
  olvida(l, k);
  for (int b = 1; b < n; b++) {
    c.impulso_torsion[b][k] = c.impulso_y[b][k] = c.impulso_z[b][k] = 0;
    pon(c.impulso_union[b], k, 0, 0, 0);
    c.objetivo_y[b][k] = c.objetivo_z[b][k] = c.objetivo_previo_y[b][k] =
        c.objetivo_previo_z[b][k] = 0;
    for (int a = 0; a < 2; a++) m.accion[b][a][k] = m.accion_previa[b][a][k] = 0;
  }
  pon(c.orientacion[0], k, {0, 0, 0, 1});
  pon(c.pos[0], k, x, y, altura(x, y) + .5f);
  pon(c.vel[0], k, 0, 0, 0);
  for (int i = 0; i < c.n_patas; i++) {
    if (c.unida[1 + i * SEG][k] > .5f)
      colocaPata(c, k, i, 0, 0, 0);
    else
      aparca(l, k, i, x + 1, y + i * .2f);
  }
}
// deja lo que hace falta para dibujarla: ver salida()
EN_LINEA void dibuja(int l, int k, int n) {
  const Cuerpo& c = mundos[l].cuerpo;
  float* o = para_dibujar + (l * W + k) * PIEZAS * POR_PIEZA;
  for (int b = 0; b < n; b++) {
    o[0] = c.pos[b].x[k];
    o[1] = c.pos[b].y[k];
    o[2] = c.pos[b].z[k];
    o[3] = c.orientacion[b].x[k];
    o[4] = c.orientacion[b].y[k];
    o[5] = c.orientacion[b].z[k];
    o[6] = c.orientacion[b].w[k];
    o[7] = c.unida[b][k] + 2.f * (c.apoyo[b][0][k] > 2.f);
    o += POR_PIEZA;
  }
}
// graba en la cinta el principio de este tic: con qué se ha decidido. Lo decidido viene después
EN_LINEA void graba(Cinta* actual, const Mundo& m) {
  const Cuerpo& c = m.cuerpo;
  if (tic_cinta == 0) memcpy(actual->memoria_inicial, m.memoria, sizeof m.memoria);
  memcpy(actual->sentidos[tic_cinta], m.sentidos, sizeof m.sentidos);
  memcpy(actual->sentidos_critico[tic_cinta], m.sentidos_critico, sizeof m.sentidos_critico);
  memcpy(actual->unida[tic_cinta], c.unida, sizeof c.unida);
  memcpy(actual->valor[tic_cinta], paso.valor, sizeof paso.valor);
}
// lo mismo que Cuerpo::tic, pero en el primer lote tiran además los dedos. Lo que se ha ido
// sumando en los subpasos se divide después, en tic()
EN_LINEA void mueve(int l, Mundo& m, const vf (&pide)[PIEZAS][2]) {
  Cuerpo& c = m.cuerpo;
  m.actua(pide);
  c.planos();
  float dt = DT / SUBPASOS;
  for (int s = 0; s < SUBPASOS; s++) {
    c.repasa_planos(s);
    if (l == 0) agarra(dt);
    c.subpaso(dt, (s + 1.f) / SUBPASOS);
  }
}
// lo que se enseña de la primera criatura: su memoria y cuánto ha cambiado. Ver memoria()
EN_LINEA void ensena_memoria(const Mundo& m, const vf (&memoria_nueva)[PIEZAS][MEM]) {
  const Cuerpo& c = m.cuerpo;
  for (int b = 0; b < c.n_piezas(); b++) {
    float cambio2 = 0;
    for (int k = 0; k < MEM; k++) {
      float d = memoria_nueva[b][k][0] - m.memoria[b][k][0];
      cambio2 += d * d;
      mente[b * POR_MENTE + k] = memoria_nueva[b][k][0];
    }
    mente[b * POR_MENTE + MEM] = sqrtf(cambio2);
  }
}
// una decisión de todas las criaturas de los lotes desde..hasta-1: treinta por segundo
EXPORTA void tic(int desde, int hasta) {
  vivo_abre();
  for (int l = desde; l < hasta; l++) {
    Mundo& m = mundos[l];
    Cuerpo& c = m.cuerpo;
    vf memoria_nueva[PIEZAS][MEM], pide[PIEZAS][2];
    m.mide();

    // ---------- si este lote aprende (ver vivo.h): el premio de lo que hizo en el tic anterior
    int en_cinta = l - primer_lote;
    bool vive = aprendiendo && en_cinta >= 0 && en_cinta < n_grabados;
    // la cinta que se graba ahora, y la que se llenó en el tic anterior y solo espera su final
    Cinta *actual = vive && grabando >= 0 ? &cintas[grabando * n_grabados + en_cinta] : 0,
          *anterior = vive && por_cerrar >= 0 ? &cintas[por_cerrar * n_grabados + en_cinta] : 0;
    int n_piezas = c.n_piezas();
    if (vive) {
      m.premia();
      for (int b = 0; b < n_piezas; b++) {
        vf premio = acota(m.premio[b], -1, 1);
        if (anterior)
          anterior->premio[TICS_CINTA - 1][b] = premio;
        else if (actual && tic_cinta > 0)
          actual->premio[tic_cinta - 1][b] = premio;
      }
    }

    // ---------- pensar
    const Pesos& red = redes[edad[l]];
    MULTIPLICACIONES = 0;
    piensa(red, c.n_patas, m.sentidos, c.unida, m.memoria, memoria_nueva, pide, paso);
    multiplicaciones += MULTIPLICACIONES * vistas[l];
    if (l == 0)
      for (int b = 1; b < c.n_piezas(); b++)
        if (apagada[b]) pide[b][0][0] = pide[b][1][0] = 0;
    if (actual || anterior) valora(red, c.n_patas, m.sentidos_critico, paso);
    if (anterior) vivo_salda(*anterior, paso.valor, n_piezas);
    if (actual) graba(actual, m);
    if (l == 0) ensena_memoria(m, memoria_nueva);
    memcpy(m.memoria, memoria_nueva, sizeof memoria_nueva);

    // ---------- sumarle azar: si aprende, el que dice la red (log_desv); si no, el de ponRuido
    if (vive) {
      float desv[2] = {expf(red.log_desv[0]), expf(red.log_desv[1])};
      for (int b = 0; b < n_piezas; b++) {
        vf log_prob = F(0);
        for (int x = 0; x < 2; x++) {
          vf suerte;
          for (int k = 0; k < W; k++) suerte[k] = m.azar.normal();
          pide[b][x] += suerte * desv[x];
          log_prob -= suerte * suerte * .5f + F(red.log_desv[x]);
          if (actual) actual->accion[tic_cinta][b][x] = pide[b][x];
        }
        if (actual) actual->log_prob[tic_cinta][b] = log_prob;
      }
    } else if (ruido[l] > 0)
      for (int b = 1; b < c.n_piezas(); b++)
        for (int a = 0; a < 2; a++)
          for (int k = 0; k < W; k++) pide[b][a][k] += ruido[l] * m.azar.normal();

    // ---------- moverse, y afirmar poco a poco las uniones recién hechas
    mueve(l, m, pide);
    int n = c.n_piezas();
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
      if (!(velocidades < 900)) recupera(l, k, n);
      dibuja(l, k, n);
    }
  }
  vivo_cierra();
}
// le da un golpe a una pieza: m/s que se suman a su velocidad
EXPORTA void lanza(int lote, int criatura, int pieza, float vx, float vy, float vz) {
  traslada(lote, criatura, pieza, 0, 0, 0, vx, vy, vz);
}
