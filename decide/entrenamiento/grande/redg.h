// La red entrenada para los mundos grandes: hasta ocho cazadoras y una presa que corre VEL veces
// más (VEL, en grande.h). Son 79.378 números, mida lo que mida el mundo: en vez de mirar todos
// los sitios mira 48 junto a la presa y 96 repartidos por todo él, y cada repartido cuenta por los
// que representa.
//
// Lo que acaba en R es de esta red: TrazaR, BaseR, preparaR(), adelanteR() y aprendeR() hacen lo
// que Traza, Base, prepara(), adelante() y aprende() en ../cerebro.h. Ahí están explicadas las
// letras, menos una: f, una fila, que es uno de los sitios que se miran (ver TrazaR).
#pragma once
#include "grande.h"
constexpr int N_DIST_G = 64;  // filas de cada tabla de distancias: 0, 1... y la última, 63 o más
constexpr int N_CERCA = 48;   // sitios que mira junto a la presa
constexpr int N_REPARTIDOS = 96;                            // y repartidos por todo el mundo
constexpr int MAX_RESUMEN = N_CERCA + N_REPARTIDOS;         // los que entran en el resumen
constexpr int MAX_FILAS = MAX_RESUMEN + 7 * MAX_CAZADORAS;  // y con a donde pueden ir los cuerpos
// Medidas del conjunto, que se dan hechas: el terreno justo, por dónde se le escapa y lo lejos que
// está cada una. Ver «las medidas del conjunto» en adelanteR()
constexpr int N_MEDIDAS = 32;
// Cómo se cuenta lo que falta. gam: lo que se descuenta por turno; menos_ln_gam: -ln(gam);
// max_turnos: los que se dicen cuando no se ve la caza; nunca: gam^max_turnos. escala: cuántos
// turnos entre dos jugadas pesan 1 al elegir; si ancha no es 0, la escala es ancha * raíz(turnos +
// 1): a la red se le escapan más turnos cuanto más lejos ve la caza
struct Reloj {
  float gam, menos_ln_gam, max_turnos, escala, nunca, ancha;
};
// CORTO: el de la red de la obra. LARGO: el de esta red. MEDIO: con el que se entrenó la primera
constexpr Reloj CORTO = {GAM, MENOS_LN_GAM, 120, 5, .0139f, 0};
constexpr Reloj MEDIO = {.985f, .0151136f, 300, 10, .01074f, 0};
constexpr Reloj LARGO = {.994f, .00601807f, 900, 10, .00444f, 3};
// Los sitios repartidos: cada uno, el más lejano a los anteriores. Se calcula una vez por mundo
struct Reparto {
  short sitio[N_REPARTIDOS];
  float peso[N_REPARTIDOS];  // a cuántos representa, en proporción: entre todos suman 98
  int n;
};
static void reparto(const MundoG& m, Reparto& repartidos) {
  static thread_local u8 dist[MAX_SITIOS_G];     // de cada sitio al repartido más cercano
  static thread_local short suyo[MAX_SITIOS_G];  // y cuál es
  int elegido = 0;                               // el primero, el más lejano al sitio 0
  for (int c = 0; c < m.N; c++) {
    dist[c] = 255;
    elegido = m.distancia[0][c] > m.distancia[0][elegido] ? c : elegido;
  }
  repartidos.n = minimo(N_REPARTIDOS, m.N);
  for (int k = 0; k < repartidos.n; k++) {
    repartidos.sitio[k] = elegido;
    repartidos.peso[k] = 0;
    int mas_lejano = 0;
    for (int c = 0; c < m.N; c++) {
      if (m.distancia[elegido][c] < dist[c]) {
        dist[c] = m.distancia[elegido][c];
        suyo[c] = k;
      }
      if (dist[c] > dist[mas_lejano]) mas_lejano = c;
    }
    elegido = mas_lejano;
  }
  for (int c = 0; c < m.N; c++) repartidos.peso[suyo[c]] += 1;
  for (int k = 0; k < repartidos.n; k++) repartidos.peso[k] *= 98.f / m.N;
}

// ---------- red ----------
// Los números que se aprenden. Las matrices van [lo que entra][lo que sale].
struct alignas(64) RedG {
  // Primera capa: tablas. Cada dato de un sitio elige una fila de la suya, y las filas se suman
  float tabla_terreno[N_DIST_G][D1];      // turnos en que llega la presa; 63, no llega
  float tabla_presa[N_DIST_G][D1];        // a cuántos pasos está la presa
  float tabla_cazadora[3][N_DIST_G][D1];  // la cazadora más cercana, la segunda y la tercera
  float tabla_carrera[3][N_DIST_G][D1];   // quién llega antes, la presa o cada una de ellas
  float tabla_a_la_vez[8][D1];            // cuántas cazadoras llegan casi a la vez que la primera
  float tabla_alcance[16][D1];            // media raíz de los sitios que alcanza la presa
  float tabla_forma[64][D1];              // qué vecinas son suelo (MundoG::forma)
  float tabla_dos_pasos[20][D1];          // cuántos sitios tiene a dos pasos
  float tabla_lejania[32][D1];            // lo lejos que quedan sus 146 más cercanos
  float tabla_tipo[4][D1];                // a quién le toca
  float tabla_cuantas[MAX_CAZADORAS + 1][D1];   // cuántas cazadoras hay
  float tabla_sitios[16][D1];                   // cuántos sitios tiene el mundo, de 64 en 64
  float W2[D1][D2], b2[D2];                     // segunda capa
  float Wg[2 * D2 + N_MEDIDAS][DG], bg[4][DG];  // el resumen; sesgos según a quién le toque
  float W3[D2][D2], Ug[DG][D2], b3[D2];         // tercera: lo de la casilla (W3) y el resumen (Ug)
  // El valor: cuánto queda. Una capa oculta (V1, c1) y un solo número de salida (V2, c2)
  float V1[7 * D2 + N_MEDIDAS][DV], c1[4][DV], V2[DV], relleno[14], c2, relleno2;
  // La política: qué jugada prefiere. El primer [2]: 0, si mueve la presa; 1, si mueven ellas. En
  // tiron_destino y tiron_propio, además: 0, sitios junto a la presa; 1, repartidos
  float W_tiron[2][D2][CANALES];                 // de lo que sabe un sitio a cuánto atrae
  float tiron_destino[2][2][N_DIST_G][CANALES];  // según lo lejos que quede de él el destino
  float tiron_relevo[16][CANALES];  // según los pasos que saque a la segunda, o que le saque otra
  float tiron_propio[2][N_DIST_G][CANALES];  // según lo lejos que esté la que mueve
  float W_destino[2][D2];                    // lo que vale el destino por sí mismo
  float quieta[16];                          // lo que se suma a quedarse, por tipo; usa 4
};
constexpr int NPAR_G = sizeof(RedG) / 4;
// La parte de la primera capa que solo depende del mapa, [tipo][sitio]: se calcula una vez
struct BaseR {
  alignas(64) float suma[4][MAX_SITIOS_G][D1];
};
static void preparaR(const RedG& R, const MundoG& m, int n_cazadoras, BaseR& B) {
  int fila_sitios = minimo(15, m.N / 64);
  for (int tipo = 0; tipo < 4; tipo++)
    for (int c = 0; c < m.N; c++)
      for (int k = 0; k < D1; k++)
        B.suma[tipo][c][k] = R.tabla_forma[m.forma[c]][k] + R.tabla_dos_pasos[m.a_dos_pasos[c]][k] +
                             R.tabla_lejania[m.lejania[c]][k] + R.tabla_tipo[tipo][k] +
                             R.tabla_cuantas[n_cazadoras][k] + R.tabla_sitios[fila_sitios][k];
}
// Fila de tabla_carrera para los turnos que les saca la presa: de uno en uno entre -24 y 24, y de
// cuatro en cuatro desde ahí
EN_LINEA int fila_carrera(int turnos) {
  return turnos < -24 ? 0 : turnos < 24 ? turnos + 24 : minimo(63, 48 + (turnos - 24) / 4);
}
EN_LINEA int fila_dist(int dist) {
  return dist < N_DIST_G ? dist : N_DIST_G - 1;
}
// Lo que se calcula en una pasada, que hace falta entero para la derivada. Los sitios que se miran
// van en filas: primero los n_cerca que están junto a la presa, luego los repartidos y, hasta
// n_filas, a donde puede ir cada cuerpo si no estaba ya
struct TrazaR {
  // [sitio]: pasos hasta la cazadora más cercana, la segunda y la tercera, 200 como mucho;
  // cuántas llegan casi a la vez que la primera, y turnos en que llega la presa (255, no llega)
  alignas(64) u8 pasos_1[MAX_SITIOS_G], pasos_2[MAX_SITIOS_G], pasos_3[MAX_SITIOS_G],
      a_la_vez[MAX_SITIOS_G], llega_presa[MAX_SITIOS_G];
  // de sitio a fila (-1, no se mira) y al revés. Un sitio puede estar en dos: junto a la presa y
  // repartido. fila_de da la primera
  short fila_de[MAX_SITIOS_G], sitio_en[MAX_FILAS], cola[MAX_SITIOS_G];
  u8 entrada[MAX_FILAS][13];  // qué fila de cada tabla le toca a cada sitio
  alignas(64) float x[MAX_FILAS][D1], y[MAX_FILAS][D2], z[MAX_FILAS][D2];  // las tres capas
  // cuánto atrae cada sitio: en general y al cuerpo que se esté mirando
  alignas(64) float tiron[MAX_RESUMEN][CANALES], tiron_cuerpo[MAX_RESUMEN][CANALES];
  alignas(64) float peso[MAX_RESUMEN];  // lo que cuenta cada fila en el resumen y en los tirones
  // g y G: el resumen, antes y después de su capa. r: lo que lee el valor; v: su capa oculta
  alignas(64) float g[2 * D2 + N_MEDIDAS], G[DG], r[7 * D2 + N_MEDIDAS], v[DV];
  float o;                              // salida del valor: raíz(turnos + 1) - 1
  float preferencia[MAX_CAZADORAS][7];  // [cuerpo][jugada], sin normalizar
  int n_filas, n_cerca;
  int alcanza;  // sitios a los que la presa llega antes que nadie
  int tres[3];  // las tres cazadoras más cercanas a la presa
  // [cazadora][fila]: qué fila de tiron_relevo y de tiron_propio le toca
  u8 fila_relevo[MAX_CAZADORAS][MAX_RESUMEN], fila_propio[MAX_CAZADORAS][MAX_RESUMEN];
  int sin_usar[MAX_CAZADORAS];  // hueco: sin él, el código máquina sale otro
};
// Una pasada de la red. Entran sus números (R), el mapa (m), los sitios repartidos, la situación
// (s) y, si se tiene, la parte ya sumada del mapa (B). Devuelve los turnos que faltan y deja en t
// todo lo demás
static float adelanteR(const RedG& R, const MundoG& m, const Reparto& repartidos, int n_cazadoras,
                       const EstadoG& s, TrazaR& t, const BaseR* B) {
  const int N = m.N, tipo = s.tipo, grupos = (N + 63) / 64, ellas = tipo == 1;
  // ---- las tres cazadoras que antes llegan a cada sitio, y cuántas llegan casi a la vez (menos
  // de tres pasos después que la primera), de 64 sitios en 64 ----
  {
    v64 *pasos_1 = (v64*)t.pasos_1, *pasos_2 = (v64*)t.pasos_2, *pasos_3 = (v64*)t.pasos_3,
        *a_la_vez = (v64*)t.a_la_vez;
    for (int k = 0; k < grupos; k++) {
      v64 primera = v64{} + (u8)200, segunda = primera, tercera = primera, cuantas = {};
      for (int i = 0; i < n_cazadoras; i++) {
        v64 dist = ((const v64*)m.distancia[s.cazadora[i]])[k];
        v64 menor_1 = vminimo(primera, dist), resto_1 = vmaximo(primera, dist);
        v64 menor_2 = vminimo(segunda, resto_1), resto_2 = vmaximo(segunda, resto_1);
        primera = menor_1;
        segunda = menor_2;
        tercera = vminimo(tercera, resto_2);
      }
      v64 casi = primera + (u8)3, uno = v64{} + (u8)1;
      for (int i = 0; i < n_cazadoras; i++) {
        v64 dist = ((const v64*)m.distancia[s.cazadora[i]])[k];
        cuantas += dist < casi ? uno : v64{};
      }
      pasos_1[k] = primera;
      pasos_2[k] = segunda;
      pasos_3[k] = tercera;
      a_la_vez[k] = cuantas;
    }
  }
  // ---- hasta dónde llega la presa sin pasar por donde una cazadora llega antes o a la vez ----
  // puertas: pasos por los que saldría de ahí, si no llegasen antes ellas. hondo: turnos hasta el
  // sitio más lejano al que llega, más uno. en_once: sitios a los que llega en 11 turnos o menos
  int alcanza = 0, puertas = 0, hondo = 0, en_once = 0;
  {
    int ventaja_ahora = ventaja(tipo), leidos = 0;
    for (int k = 0; k < grupos; k++) ((v64*)t.llega_presa)[k] = v64{} + (u8)255;
    t.cola[alcanza++] = s.presa;
    t.llega_presa[s.presa] = 0;
    while (leidos < alcanza) {
      int sitio = t.cola[leidos++], turno = minimo(t.llega_presa[sitio] + 1, 250);
      hondo = turno;
      en_once += turno <= 12;
      for (int i = 1; i < m.n_vecinos[sitio]; i++) {
        int vecino = m.vecinos[sitio][i];
        if (t.llega_presa[vecino] == 255) {
          if (turno < t.pasos_1[vecino] * VEL - ventaja_ahora) {
            t.llega_presa[vecino] = turno;
            t.cola[alcanza++] = vecino;
          } else
            puertas++;
        }
      }
    }
  }
  t.alcanza = alcanza;
  // ---- los sitios que se miran ----
  int n_filas = 0, n_cerca = minimo(N, N_CERCA);
  for (int c = 0; c < N; c++) t.fila_de[c] = -1;
  const short* cerca = m.cerca[s.presa];
  for (int i = 0; i < n_cerca; i++) {
    t.peso[n_filas] = 1;
    t.fila_de[cerca[i]] = n_filas;
    t.sitio_en[n_filas++] = cerca[i];
  }
  t.n_cerca = n_filas;
  for (int i = 0; i < repartidos.n; i++) {
    int c = repartidos.sitio[i];
    t.peso[n_filas] = repartidos.peso[i];
    if (t.fila_de[c] < 0) t.fila_de[c] = n_filas;
    t.sitio_en[n_filas++] = c;
  }
  const int n_resumen = n_filas;
  auto mete = [&](int c) {
    if (t.fila_de[c] < 0) {
      t.fila_de[c] = n_filas;
      t.sitio_en[n_filas++] = c;
    }
  };
  for (int j = 0; j < m.n_vecinos[s.presa]; j++) mete(m.vecinos[s.presa][j]);
  if (ellas)
    for (int i = 0; i < n_cazadoras; i++)
      for (int j = 0; j < m.n_vecinos[s.cazadora[i]]; j++) mete(m.vecinos[s.cazadora[i]][j]);
  else
    for (int i = 0; i < n_cazadoras; i++) mete(s.cazadora[i]);
  t.n_filas = n_filas;
  // ---- la primera capa: solo se suman tablas. Con B, la parte que solo depende del mapa ya viene
  // sumada ----
  const u8* dist_presa = m.distancia[s.presa];
  int fila_alcance = minimo(15, (int)(raiz((float)alcanza) * .5f)),
      fila_sitios = minimo(15, N / 64);
  v16 cero = {};
  for (int f = 0; f < n_filas; f++) {
    int c = t.sitio_en[f], a_la_presa = dist_presa[c];
    int d0 = t.pasos_1[c], d1 = t.pasos_2[c], d2 = t.pasos_3[c];
    u8* fila = t.entrada[f];
    fila[0] = t.llega_presa[c] == 255 ? 63 : minimo(t.llega_presa[c], 62);
    fila[1] = fila_dist(a_la_presa);
    fila[2] = fila_dist(d0);
    fila[3] = fila_dist(d1);
    fila[4] = fila_dist(d2);
    fila[5] = fila_carrera(VEL * d0 - a_la_presa);
    fila[6] = fila_carrera(VEL * d1 - a_la_presa);
    fila[7] = fila_carrera(VEL * d2 - a_la_presa);
    fila[8] = minimo(t.a_la_vez[c], 7);
    fila[9] = fila_alcance;
    fila[10] = m.forma[c];
    fila[11] = m.a_dos_pasos[c];
    fila[12] = m.lejania[c];
    // e: las filas que se suman
    const v16* e[16] = {(v16*)R.tabla_terreno[fila[0]],     (v16*)R.tabla_presa[fila[1]],
                        (v16*)R.tabla_cazadora[0][fila[2]], (v16*)R.tabla_cazadora[1][fila[3]],
                        (v16*)R.tabla_cazadora[2][fila[4]], (v16*)R.tabla_carrera[0][fila[5]],
                        (v16*)R.tabla_carrera[1][fila[6]],  (v16*)R.tabla_carrera[2][fila[7]],
                        (v16*)R.tabla_a_la_vez[fila[8]],    (v16*)R.tabla_alcance[fila_alcance]};
    int n_sumadas = 10;
    if (B)
      e[n_sumadas++] = (v16*)B->suma[tipo][c];
    else {
      e[10] = (v16*)R.tabla_forma[fila[10]];
      e[11] = (v16*)R.tabla_dos_pasos[fila[11]];
      e[12] = (v16*)R.tabla_lejania[fila[12]];
      e[13] = (v16*)R.tabla_tipo[tipo];
      e[14] = (v16*)R.tabla_cuantas[n_cazadoras];
      e[15] = (v16*)R.tabla_sitios[fila_sitios];
      n_sumadas = 16;
    }
    v16* x = (v16*)t.x[f];
    for (int r = 0; r < D1 / 16; r++) {
      v16 suma = e[0][r];
      for (int k = 1; k < n_sumadas; k++) suma += e[k][r];
      x[r] = suma > cero ? suma : cero;
    }
  }
  // El resumen, en dos mitades: la suma de los sitios de junto a la presa y la de los repartidos,
  // cada uno por su peso, partidas por 64
  auto resume_en_dos = [&](const float(*casillas)[D2], float* resumen) {
    v16 suma[2][D2 / 16] = {};
    for (int f = 0; f < n_resumen; f++)
      for (int r = 0; r < D2 / 16; r++)
        suma[f >= t.n_cerca][r] += t.peso[f] * ((v16*)casillas[f])[r];
    for (int k = 0; k < 2; k++)
      for (int r = 0; r < D2 / 16; r++) ((v16*)(resumen + k * D2))[r] = suma[k][r] * (1 / 64.f);
  };
  // ---- las medidas del conjunto, detrás del resumen y de lo que lee el valor ----
  {
    float *medida = t.g + 2 * D2, lado = raiz((float)alcanza);
    int pasos[MAX_CAZADORAS], suma_pasos = 0;
    for (int i = 0; i < N_MEDIDAS; i++) medida[i] = 0;
    medida[0] = lado / 16;
    medida[1] = (float)alcanza / N;
    medida[18] = fminimo(1, alcanza / 64.f);
    {  // de la 2 a la 17, una escala: se encienden las dos marcas entre las que cae 'lado'
      float altura = fminimo(lado / 2, 14.999f);
      int marca = (int)altura;
      medida[2 + marca] = 1 - (altura - marca);
      medida[3 + marca] = altura - marca;
    }
    for (int i = 0; i < n_cazadoras; i++) {  // pasos de cada una a la presa, de menos a más
      int dist = dist_presa[s.cazadora[i]], j = i;
      suma_pasos += dist;
      while (j > 0 && pasos[j - 1] > dist) {
        pasos[j] = pasos[j - 1];
        j--;
      }
      pasos[j] = dist;
    }
    int a_diez = 0;  // cuántas están a diez pasos o menos
    for (int i = 0; i < n_cazadoras; i++) {
      if (i < 6) medida[19 + i] = pasos[i] / 32.f;
      a_diez += pasos[i] <= 10;
    }
    medida[25] = suma_pasos / (32.f * n_cazadoras);
    medida[26] = hondo / 48.f;
    medida[27] = (float)a_diez / n_cazadoras;
    medida[28] = N / 1024.f;
    medida[29] = raiz((float)puertas) / 8;
    medida[30] = en_once / 128.f;
    medida[31] = fminimo(1, puertas / 24.f);
    for (int i = 0; i < N_MEDIDAS; i++) t.r[7 * D2 + i] = medida[i];
  }
  // ---- la segunda capa, el resumen y la tercera ----
  densa<D1, D2>(t.x[0], R.W2[0], R.b2, t.y[0], n_filas);
  resume_en_dos(t.y, t.g);
  densa<2 * D2 + N_MEDIDAS, DG>(t.g, R.Wg[0], R.bg[tipo], t.G, 1);
  alignas(64) float b[D2];  // el sesgo de la tercera: el resumen vuelve a cada sitio
  {
    v16 suma[D2 / 16];
    for (int r = 0; r < D2 / 16; r++) suma[r] = ((v16*)R.b3)[r];
    for (int i = 0; i < DG; i++)
      for (int r = 0; r < D2 / 16; r++) suma[r] += t.G[i] * ((v16*)R.Ug[i])[r];
    for (int r = 0; r < D2 / 16; r++) ((v16*)b)[r] = suma[r];
  }
  densa<D2, D2>(t.y[0], R.W3[0], b, t.z[0], n_filas);
  // ---- lo que lee el valor, seguido en t.r: el resumen en dos de la tercera capa, el de la
  // segunda, la presa, las tres cazadoras que tiene más cerca, la media de todas (por tres) y las
  // medidas ----
  resume_en_dos(t.z, t.r);
  {
    int orden[MAX_CAZADORAS];  // de la más cercana a la presa a la más lejana
    for (int i = 0; i < n_cazadoras; i++) {
      int dist = dist_presa[s.cazadora[i]], j = i;
      while (j > 0 && dist_presa[s.cazadora[orden[j - 1]]] > dist) {
        orden[j] = orden[j - 1];
        j--;
      }
      orden[j] = i;
    }
    for (int k = 0; k < 3; k++) t.tres[k] = orden[k];
  }
  for (int k = 0; k < D2; k++) {
    t.r[2 * D2 + k] = t.g[k];
    t.r[3 * D2 + k] = t.g[D2 + k];
    t.r[4 * D2 + k] = t.z[t.fila_de[s.presa]][k];
    t.r[5 * D2 + k] = t.z[t.fila_de[s.cazadora[t.tres[0]]]][k] +
                      t.z[t.fila_de[s.cazadora[t.tres[1]]]][k] +
                      t.z[t.fila_de[s.cazadora[t.tres[2]]]][k];
    float suma = 0;
    for (int i = 0; i < n_cazadoras; i++) suma += t.z[t.fila_de[s.cazadora[i]]][k];
    t.r[6 * D2 + k] = suma * (3.f / n_cazadoras);
  }
  densa<7 * D2 + N_MEDIDAS, DV>(t.r, R.V1[0], R.c1[tipo], t.v, 1);
  float o = R.c2;
  for (int i = 0; i < DV; i++) o += t.v[i] * R.V2[i];
  t.o = o;
  // ---- qué jugada prefiere cada una, como en opina() ----
  for (int f = 0; f < n_resumen; f++) {
    v16 suma = {};
    for (int i = 0; i < D2; i++) suma += t.z[f][i] * ((v16*)R.W_tiron[ellas][i])[0];
    *(v16*)t.tiron[f] = suma * t.peso[f];
  }
  for (int i = 0; i < (ellas ? n_cazadoras : 1); i++) {
    int desde = ellas ? s.cazadora[i] : s.presa;
    const u8* dist_cuerpo = m.distancia[desde];
    for (int f = 0; f < n_resumen; f++) {
      v16 tiron = *(v16*)t.tiron[f];
      if (ellas) {
        int c = t.sitio_en[f], retraso = dist_cuerpo[c] - t.pasos_1[c];
        // filas 8 a 15: otra llega 'retraso' pasos antes. 0 a 7: llega ella, y los que saca a la
        // segunda
        int relevo =
            retraso > 0 ? 8 + minimo(retraso - 1, 7) : minimo(t.pasos_2[c] - t.pasos_1[c], 7);
        int propio = fila_dist(dist_cuerpo[c]);
        t.fila_relevo[i][f] = relevo;
        t.fila_propio[i][f] = propio;
        tiron *= *(v16*)R.tiron_relevo[relevo] * *(v16*)R.tiron_propio[f >= t.n_cerca][propio];
      }
      *(v16*)t.tiron_cuerpo[f] = tiron;
    }
    for (int j = 0; j < m.n_vecinos[desde]; j++) {
      int destino = m.vecinos[desde][j];
      const u8* dist_destino = m.distancia[destino];
      v16 suma = {};
      for (int f = 0; f < t.n_cerca; f++)
        suma += *(v16*)t.tiron_cuerpo[f] *
                *(v16*)R.tiron_destino[ellas][0][fila_dist(dist_destino[t.sitio_en[f]])];
      for (int f = t.n_cerca; f < n_resumen; f++)
        suma += *(v16*)t.tiron_cuerpo[f] *
                *(v16*)R.tiron_destino[ellas][1][fila_dist(dist_destino[t.sitio_en[f]])];
      float total = 0;
      for (int k = 0; k < CANALES; k++) total += suma[k];
      total *= 1 / 16.f;
      const float* z_destino = t.z[t.fila_de[destino]];
      for (int k = 0; k < D2; k++) total += z_destino[k] * R.W_destino[ellas][k];
      if (!j) total += R.quieta[tipo];
      t.preferencia[i][j] = total;
    }
  }
  float o_positiva = fmaximo(o, 0);  // y a turnos, como aT()
  return fminimo((o_positiva + 1) * (o_positiva + 1) - 1, LARGO.max_turnos);
}

// ---------- la derivada ----------
#ifdef ENTRENA
// Una pasada, su pérdida y su derivada, que se suma a 'gradiente'. politica: la que se quiere,
// [cuerpo * 7 + jugada]; confianza: cuánto fiarse de ella, por cuerpo, de 0 a 1; turnos: los que
// se quieren. Como en aprende(), van en la derivada y no en la pérdida que se apunta el recorte
// del error del valor a ±1 y un pequeño castigo a las preferencias extremas
static void aprendeR(const RedG& R, const MundoG& m, const Reparto& repartidos, int n_cazadoras,
                     const EstadoG& s, const float* politica, const float* confianza, float turnos,
                     float peso_valor, float peso_politica, TrazaR& t, RedG& gradiente,
                     Perdida& perdida) {
  adelanteR(R, m, repartidos, n_cazadoras, s, t, nullptr);
  int n_filas = t.n_filas, n_resumen = t.n_cerca + repartidos.n, tipo = s.tipo, ellas = tipo == 1;
  static thread_local TrazaR d;  // la derivada respecto a cada número de t
  memset(d.x, 0, n_filas * D1 * 4);
  memset(d.y, 0, n_filas * D2 * 4);
  memset(d.z, 0, n_filas * D2 * 4);
  memset(d.tiron, 0, n_resumen * CANALES * 4);
  memset(d.g, 0, sizeof d.g);
  memset(d.G, 0, sizeof d.G);
  memset(d.r, 0, sizeof d.r);
  // ---- el valor ----
  float o_buena = raiz(turnos + 1) - 1, error = t.o - o_buena;
  perdida.valor += error * error;
  float d_o = 2 * (error > 1 ? 1 : error < -1 ? -1 : error) * peso_valor;
  gradiente.c2 += d_o;
  alignas(64) float d_v[DV];
  for (int i = 0; i < DV; i++) {
    gradiente.V2[i] += d_o * t.v[i];
    d_v[i] = d_o * R.V2[i];
  }
  atras<7 * D2 + N_MEDIDAS, DV>(t.r, R.V1[0], t.v, d_v, gradiente.V1[0], gradiente.c1[tipo], d.r,
                                1);
  // ---- la política ----
  for (int i = 0; i < (ellas ? n_cazadoras : 1); i++) {
    int desde = ellas ? s.cazadora[i] : s.presa, jugadas = m.n_vecinos[desde];
    if (confianza[i] <= 0) continue;
    float mayor = -1e9, suma = 0, p[7], media = 0;  // p: probabilidad que da la red a cada jugada
    const float* objetivo = politica + i * 7;
    for (int j = 0; j < jugadas; j++) mayor = fmaximo(mayor, t.preferencia[i][j]);
    for (int j = 0; j < jugadas; j++) {
      suma += p[j] = expo(t.preferencia[i][j] - mayor);
      media += t.preferencia[i][j] / jugadas;
    }
    // [fila]: el tirón de cada sitio para el cuerpo i, y su derivada
    static thread_local v16 d_tiron[MAX_RESUMEN], tiron[MAX_RESUMEN];
    for (int f = 0; f < n_resumen; f++) {
      d_tiron[f] = v16{};
      tiron[f] = *(v16*)t.tiron[f];
      if (ellas)
        tiron[f] *= *(v16*)R.tiron_relevo[t.fila_relevo[i][f]] *
                    *(v16*)R.tiron_propio[f >= t.n_cerca][t.fila_propio[i][f]];
    }
    for (int j = 0; j < jugadas; j++) {
      p[j] /= suma;
      if (objetivo[j] > 0) {
        perdida.politica -= confianza[i] * objetivo[j] * __builtin_logf(p[j] + 1e-9f);
        perdida.entropia -= confianza[i] * objetivo[j] * __builtin_logf(objetivo[j]);
      }
      float d_preferencia = (p[j] - objetivo[j] + .004f * (t.preferencia[i][j] - media)) *
                            peso_politica * confianza[i],
            d_canal = d_preferencia / 16;
      int destino = m.vecinos[desde][j], fila_destino = t.fila_de[destino];
      const u8* dist_destino = m.distancia[destino];
      if (!j) gradiente.quieta[tipo] += d_preferencia;
      for (int k = 0; k < D2; k++) {
        gradiente.W_destino[ellas][k] += d_preferencia * t.z[fila_destino][k];
        d.z[fila_destino][k] += d_preferencia * R.W_destino[ellas][k];
      }
      for (int f = 0; f < n_resumen; f++) {
        int dist = fila_dist(dist_destino[t.sitio_en[f]]), repartido = f >= t.n_cerca;
        *(v16*)gradiente.tiron_destino[ellas][repartido][dist] += d_canal * tiron[f];
        d_tiron[f] += d_canal * *(v16*)R.tiron_destino[ellas][repartido][dist];
      }
    }
    for (int f = 0; f < n_resumen; f++) {
      if (ellas) {
        v16 tiron_casilla = *(v16*)t.tiron[f], relevo = *(v16*)R.tiron_relevo[t.fila_relevo[i][f]],
            propio = *(v16*)R.tiron_propio[f >= t.n_cerca][t.fila_propio[i][f]];
        *(v16*)gradiente.tiron_relevo[t.fila_relevo[i][f]] += d_tiron[f] * tiron_casilla * propio;
        *(v16*)gradiente.tiron_propio[f >= t.n_cerca][t.fila_propio[i][f]] +=
            d_tiron[f] * tiron_casilla * relevo;
        *(v16*)d.tiron[f] += d_tiron[f] * relevo * propio;
      } else
        *(v16*)d.tiron[f] += d_tiron[f];
    }
  }
  for (int f = 0; f < n_resumen; f++) {
    v16 d_atrae = *(v16*)d.tiron[f] * t.peso[f];
    for (int i = 0; i < D2; i++) {
      *(v16*)gradiente.W_tiron[ellas][i] += t.z[f][i] * d_atrae;
      v16 producto = *(v16*)R.W_tiron[ellas][i] * d_atrae;
      float suma = 0;
      for (int k = 0; k < CANALES; k++) suma += producto[k];
      d.z[f][i] += suma;
    }
  }
  // La vuelta atrás de resume_en_dos()
  auto devuelve_resumen = [&](const float* d_resumen, float(*d_casillas)[D2]) {
    for (int f = 0; f < n_resumen; f++)
      for (int i = 0; i < D2; i++)
        d_casillas[f][i] += d_resumen[(f >= t.n_cerca) * D2 + i] * t.peso[f] * (1 / 64.f);
  };
  // ---- lo que leía el valor ----
  devuelve_resumen(d.r, d.z);
  for (int i = 0; i < D2; i++) {
    d.g[i] += d.r[2 * D2 + i];
    d.g[D2 + i] += d.r[3 * D2 + i];
    d.z[t.fila_de[s.presa]][i] += d.r[4 * D2 + i];
    for (int k = 0; k < 3; k++) d.z[t.fila_de[s.cazadora[t.tres[k]]]][i] += d.r[5 * D2 + i];
    for (int k = 0; k < n_cazadoras; k++)
      d.z[t.fila_de[s.cazadora[k]]][i] += d.r[6 * D2 + i] * (3.f / n_cazadoras);
  }
  // ---- la tercera capa y el resumen ----
  alignas(64) float d_sesgo[D2] = {};
  atras<D2, D2>(t.y[0], R.W3[0], t.z[0], d.z[0], gradiente.W3[0], d_sesgo, d.y[0], n_filas);
  for (int i = 0; i < D2; i++) gradiente.b3[i] += d_sesgo[i];
  for (int i = 0; i < DG; i++)
    for (int k = 0; k < D2; k++) {
      gradiente.Ug[i][k] += t.G[i] * d_sesgo[k];
      d.G[i] += R.Ug[i][k] * d_sesgo[k];
    }
  atras<2 * D2 + N_MEDIDAS, DG>(t.g, R.Wg[0], t.G, d.G, gradiente.Wg[0], gradiente.bg[tipo], d.g,
                                1);
  devuelve_resumen(d.g, d.y);
  // ---- la segunda capa y las tablas ----
  atras<D1, D2>(t.x[0], R.W2[0], t.y[0], d.y[0], gradiente.W2[0], gradiente.b2, d.x[0], n_filas);
  int fila_sitios = minimo(15, m.N / 64);
  for (int f = 0; f < n_filas; f++) {
    const u8* fila = t.entrada[f];
    // las filas que se sumaron: a todas les toca la misma derivada
    float* e[16] = {gradiente.tabla_terreno[fila[0]],     gradiente.tabla_presa[fila[1]],
                    gradiente.tabla_cazadora[0][fila[2]], gradiente.tabla_cazadora[1][fila[3]],
                    gradiente.tabla_cazadora[2][fila[4]], gradiente.tabla_carrera[0][fila[5]],
                    gradiente.tabla_carrera[1][fila[6]],  gradiente.tabla_carrera[2][fila[7]],
                    gradiente.tabla_a_la_vez[fila[8]],    gradiente.tabla_alcance[fila[9]],
                    gradiente.tabla_forma[fila[10]],      gradiente.tabla_dos_pasos[fila[11]],
                    gradiente.tabla_lejania[fila[12]],    gradiente.tabla_tipo[tipo],
                    gradiente.tabla_cuantas[n_cazadoras], gradiente.tabla_sitios[fila_sitios]};
    for (int r = 0; r < D1 / 16; r++) {
      v16 x = ((v16*)t.x[f])[r], cero = {}, d_suma = x > cero ? ((v16*)d.x[f])[r] : cero;
      for (int k = 0; k < 16; k++) ((v16*)e[k])[r] += d_suma;
    }
  }
}
#endif
