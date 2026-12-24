// La que caza: el mundo, la red que juzga cada situación y la derivada de la red, escrita a mano.
// Sin biblioteca estándar: el mismo fichero entrena (con AVX-512) y corre en el navegador (en
// WebAssembly).
//
// El juego. Tres cazadoras persiguen a una presa que corre el doble, en una rejilla de hexágonos
// con huecos. Un turno es un movimiento de la presa (0,2 segundos). Ellas mueven las tres a la vez,
// un turno sí y otro no; quien mueve puede también quedarse quieto. La cazan si coinciden.
//
// Palabras. Celda: cualquier hexágono de la rejilla, sea suelo o hueco; su número es
// fila * ancho + columna. Sitio o casilla: una celda de suelo; van numerados de 0 a N-1.
//
// Letras que se repiten. R: los números de la red. m: el mundo. s: la situación. t: lo que se
// calcula en una pasada (Traza). En los bucles: c, un sitio; i, un número de los que entran en una
// capa; r, un grupo de 16 números, que se calculan a la vez.
#pragma once
typedef unsigned char u8;
typedef unsigned int u32;
typedef unsigned long long u64;
typedef signed char i8;
typedef float v16 __attribute__((vector_size(64)));  // 16 números que se operan a la vez
#define EN_LINEA static inline __attribute__((always_inline))
#ifndef D2_
#  define D2_ 32  // se puede cambiar al compilar, con -DD2_=valor
#endif
// Tamaños de la red
constexpr int D1 = 64;       // lo que se sabe de cada casilla tras la primera capa
constexpr int D2 = D2_;      // y tras la segunda y la tercera
constexpr int DG = 64;       // neuronas por las que pasa el resumen del mundo
constexpr int DV = 64;       // neuronas de la salida que calcula cuánto queda
constexpr int CANALES = 16;  // motivos distintos por los que una casilla puede atraer a un cuerpo
constexpr int N_DIST = 32;   // filas de cada tabla de distancias: 0, 1... y la última, 31 o más
// Topes
constexpr int MAX_SITIOS = 256, MAX_CELDAS = 512;
constexpr float MAX_TURNOS = 120.f;  // lo más que se calcula que falta para cazarla

// ---------- cuentas ----------
EN_LINEA int minimo(int a, int b) {
  return a < b ? a : b;
}
EN_LINEA int maximo(int a, int b) {
  return a > b ? a : b;
}
EN_LINEA float fmaximo(float a, float b) {
  return a > b ? a : b;
}
EN_LINEA float fminimo(float a, float b) {
  return a < b ? a : b;
}
EN_LINEA float raiz(float x) {
  return __builtin_sqrtf(x);
}
// e^x: 2^entero por una serie de potencias del resto. Por debajo de -60 da 0, y de 60 no pasa
static float expo(float x) {
  if (x < -60) return 0;
  if (x > 60) x = 60;
  float entero = (float)(int)(x * 1.44269504f + (x < 0 ? -.5f : .5f));
  float r = x - entero * .693147181f;
  float serie = 1 + r * (1 + r * (.5f + r * (.166666667f + r * (.0416666667f + r * .00833333f))));
  union {
    int bits;
    float numero;
  } potencia;  // 2^entero, escrito en el exponente del número
  potencia.bits = ((int)entero + 127) << 23;
  return serie * potencia.numero;
}
// logaritmo natural de x > 0: el exponente por ln 2 y una serie para lo que queda, entre 0,7 y 1,4
static float lnat(float x) {
  union {
    float numero;
    int bits;
  } u;
  u.numero = x;
  int exponente = ((u.bits >> 23) & 255) - 127;
  u.bits = (u.bits & 0x7fffff) | 0x3f800000;
  float mantisa = u.numero;
  if (mantisa > 1.41421356f) {
    mantisa *= .5f;
    exponente++;
  }
  float y = (mantisa - 1) / (mantisa + 1), z = y * y;
  return exponente * .693147181f +
         2 * y * (1 + z * (.333333333f + z * (.2f + z * (.142857143f + z * .111111111f))));
}
// Lo que vale una situación en la que faltan T turnos: GAM^T. 1, ya está cazada; casi 0, nunca.
// Promediar esto (y no T) hace que un futuro que acaba en captura cuente, aunque otros mil fallen.
constexpr float GAM = .965f, MENOS_LN_GAM = .0356272f;
EN_LINEA float valor_de_turnos(float turnos) {
  return expo(-MENOS_LN_GAM * turnos);
}
EN_LINEA float turnos_de_valor(float valor) {
  return fminimo(-lnat(fmaximo(valor, 1e-9f)) / MENOS_LN_GAM, MAX_TURNOS);
}
// Reparte por los 64 bits semillas que se parecen, como 1, 2 y 3
constexpr u64 MEZCLA = 0x9E3779B97F4A7C15ull;
// Números al azar: xorshift de 64 bits. Para empezar una serie se pone el estado (que no sea 0) y
// se tiran los 20 primeros números, que aún se parecen a la semilla
struct Azar {
  u64 estado = 88172645463325252ull;
  u32 crudo() {
    estado ^= estado << 13;
    estado ^= estado >> 7;
    estado ^= estado << 17;
    return (u32)(estado >> 32);
  }
  float uniforme() { return crudo() * 2.3283064e-10f; }          // de 0 a 1
  int entero(int n) { return (int)(((u64)crudo() * n) >> 32); }  // de 0 a n-1
};

// ---------- mundo ----------
struct Mundo {
  int ancho, alto, N;                                // celdas de la rejilla; N: sitios
  u8 libre[MAX_CELDAS];                              // [celda]: 1 si es suelo
  short sitio_de[MAX_CELDAS], celda_de[MAX_SITIOS];  // de celda a sitio (-1, hueco) y al revés
  // [sitio]: a dónde se puede ir en un movimiento. El 0 es quedarse; luego, hasta seis vecinos
  u8 vecinos[MAX_SITIOS][7], n_vecinos[MAX_SITIOS];
  u8 distancia[MAX_SITIOS][MAX_SITIOS];  // movimientos para ir de un sitio a otro
  // Cómo es el mundo visto desde cada sitio
  u8 forma[MAX_SITIOS];        // un bit por dirección: 1 si por ahí hay suelo
  u8 a_dos_pasos[MAX_SITIOS];  // sitios a dos movimientos o menos, él incluido; 19 como mucho
  u8 lejania[MAX_SITIOS];      // el doble de la distancia media a todos los sitios; tope, 31
  // Celda vecina en una de las seis direcciones; -1 si se sale. Las filas impares van media celda
  // a la derecha, así que las columnas de sus vecinas son otras
  static int vecina(int ancho, int alto, int celda, int direccion) {
    static const i8 mueve_fila[6] = {0, -1, -1, 0, 1, 1},
                    mueve_columna[2][6] = {{1, 0, -1, -1, -1, 0}, {1, 1, 0, -1, 0, 1}};
    int fila = celda / ancho, columna = celda % ancho;
    int otra_fila = fila + mueve_fila[direccion];
    int otra_columna = columna + mueve_columna[fila & 1][direccion];
    return otra_fila < 0 || otra_columna < 0 || otra_fila >= alto || otra_columna >= ancho
               ? -1
               : otra_fila * ancho + otra_columna;
  }
  // Con ancho, alto y libre ya puestos, calcula todo lo demás. Devuelve false si el mundo no vale:
  // sin sitios, con demasiados o partido en trozos
  bool cierra() {
    N = 0;
    for (int i = 0; i < ancho * alto; i++) {
      sitio_de[i] = -1;
      if (libre[i]) {
        if (N >= MAX_SITIOS - 1) return false;
        celda_de[N] = i;
        sitio_de[i] = N++;
      }
    }
    if (!N) return false;
    for (int n = 0; n < N; n++) {
      n_vecinos[n] = 0;
      vecinos[n][n_vecinos[n]++] = n;
      int abiertas = 0;
      for (int k = 0; k < 6; k++) {
        int celda = vecina(ancho, alto, celda_de[n], k);
        if (celda >= 0 && libre[celda]) {
          vecinos[n][n_vecinos[n]++] = sitio_de[celda];
          abiertas |= 1 << k;
        }
      }
      forma[n] = abiertas;
    }
    // distancias: desde cada sitio, una búsqueda en anchura
    static thread_local u8 cola[MAX_SITIOS];
    for (int desde = 0; desde < N; desde++) {
      u8* dist = distancia[desde];
      for (int i = 0; i < N; i++) dist[i] = 255;
      int leidos = 0, puestos = 0, suma = 0, cerca = 0;
      cola[puestos++] = desde;
      dist[desde] = 0;
      while (leidos < puestos) {
        int sitio = cola[leidos++];
        suma += dist[sitio];
        if (dist[sitio] <= 2) cerca++;
        for (int k = 1; k < n_vecinos[sitio]; k++) {
          int vecino = vecinos[sitio][k];
          if (dist[vecino] == 255) {
            dist[vecino] = dist[sitio] + 1;
            cola[puestos++] = vecino;
          }
        }
      }
      if (puestos < N) return false;
      a_dos_pasos[desde] = minimo(cerca, 19);
      lejania[desde] = minimo(suma * 2 / N, 31);
    }
    return true;
  }
};
// Una situación: dónde está cada cuerpo (sitios) y a quién le toca.
// tipo 0: mueve la presa y luego ellas; 1: mueven ellas; 2: mueve la presa y ellas descansan
struct Estado {
  u8 cazadora[3], presa, tipo;
};
static bool cazada(const Estado& s) {
  return s.presa == s.cazadora[0] || s.presa == s.cazadora[1] || s.presa == s.cazadora[2];
}

// ---------- red ----------
// Los 48.800 números que se aprenden. Las matrices van [lo que entra][lo que sale]. El comentario
// empieza por el nombre corto con el que grad2.cpp y registros/gradiente.txt llaman a cada bloque
struct alignas(64) Red {
  // Primera capa: tablas. Cada dato de una casilla elige una fila de la suya, y las filas se suman
  float tabla_terreno[N_DIST][D1];       // eS: turnos en que llega la presa; 31, no llega
  float tabla_presa[N_DIST][D1];         // eA: a cuántos pasos está la presa
  float tabla_cazadora[3][N_DIST][D1];   // eB: la cazadora más cercana, la segunda y la tercera
  float tabla_carrera[3][64][D1];        // eM: quién llega antes, la presa o cada una de ellas
  float tabla_forma[64][D1];             // e1: qué vecinas son suelo (Mundo::forma)
  float tabla_dos_pasos[20][D1];         // e2: cuántos sitios tiene a dos pasos
  float tabla_lejania[32][D1];           // e3: lo lejos que queda de todo
  float tabla_tipo[3][D1];               // eT: a quién le toca
  float W2[D1][D2], b2[D2];              // segunda capa
  float Wg[D2][DG], bg[3][DG];           // el resumen del mundo; sesgos según a quién le toque
  float W3[D2][D2], Ug[DG][D2], b3[D2];  // tercera: lo de la casilla (W3) y el resumen (Ug)
  // El valor: cuánto queda. Una capa oculta (V1, c1) y un solo número de salida (V2, c2)
  float V1[4 * D2][DV], c1[3][DV], V2[DV], relleno[14], c2, relleno2;
  // La política: qué jugada prefiere. Ver opina(). [2]: 0, si mueve la presa; 1, si mueven ellas
  float W_tiron[2][D2][CANALES];            // Q: de lo que sabe una casilla a cuánto atrae
  float tiron_destino[2][N_DIST][CANALES];  // kap: según lo lejos que quede de ella el destino
  float tiron_relevo[8][CANALES];           // gat: según los pasos que le saque otra compañera
  float tiron_propio[N_DIST][CANALES];      // own: según lo lejos que esté la que mueve
  float W_destino[2][D2];                   // loc: lo que vale el destino por sí mismo
  float quieta[16];                         // quieta: lo que se suma a quedarse, por tipo; usa 3
};
constexpr int NPAR = sizeof(Red) / 4;
// Lo que se calcula en una pasada, que hace falta entero para la derivada
struct Traza {
  int N;
  u8 entrada[MAX_SITIOS][11];     // qué fila de cada tabla le toca a cada casilla; ver mira()
  u8 mas_cercana[MAX_SITIOS][3];  // [0]: pasos hasta la cazadora más cercana; el resto no se usa
  alignas(64) float x[MAX_SITIOS][D1], y[MAX_SITIOS][D2], z[MAX_SITIOS][D2];  // las tres capas
  alignas(64) float tiron[MAX_SITIOS][CANALES];  // cuánto atrae cada casilla
  // g y G: el resumen, antes y después de su capa. r: lo que lee el valor; v: su capa oculta
  alignas(64) float g[D2], G[DG], r[4 * D2], v[DV];
  float o;                  // salida del valor: raíz(turnos + 1) - 1
  float preferencia[3][7];  // [cuerpo][jugada], sin normalizar; si mueve la presa, solo la fila 0
};
// salida = relu(entrada * W + b), para n filas. De cuatro en cuatro mientras quedan
template <int ENT, int SAL>
EN_LINEA void densa(const float* __restrict entrada, const float* __restrict W,
                    const float* __restrict b, float* __restrict salida, int n) {
  constexpr int GRUPOS = SAL / 16;
  const v16 *pesos = (const v16*)W, *sesgos = (const v16*)b;
  v16 cero = {};
  int c = 0;
  for (; c + 4 <= n; c += 4) {
    v16 suma[4][GRUPOS];
    for (int f = 0; f < 4; f++)
      for (int r = 0; r < GRUPOS; r++) suma[f][r] = sesgos[r];
    const float* x = entrada + c * ENT;
    for (int i = 0; i < ENT; i++)
      for (int f = 0; f < 4; f++) {
        float xi = x[f * ENT + i];
        for (int r = 0; r < GRUPOS; r++) suma[f][r] += xi * pesos[i * GRUPOS + r];
      }
    for (int f = 0; f < 4; f++)
      for (int r = 0; r < GRUPOS; r++)
        ((v16*)(salida + (c + f) * SAL))[r] = suma[f][r] > cero ? suma[f][r] : cero;
  }
  for (; c < n; c++) {
    v16 suma[GRUPOS];
    for (int r = 0; r < GRUPOS; r++) suma[r] = sesgos[r];
    for (int i = 0; i < ENT; i++) {
      float xi = entrada[c * ENT + i];
      for (int r = 0; r < GRUPOS; r++) suma[r] += xi * pesos[i * GRUPOS + r];
    }
    for (int r = 0; r < GRUPOS; r++)
      ((v16*)(salida + c * SAL))[r] = suma[r] > cero ? suma[r] : cero;
  }
}
// La parte de la primera capa que solo depende del mapa, [tipo][sitio]: se calcula una vez
struct Base {
  alignas(64) float suma[3][MAX_SITIOS][D1];
};
static void prepara(const Red& R, const Mundo& m, Base& B) {
  for (int tipo = 0; tipo < 3; tipo++)
    for (int c = 0; c < m.N; c++)
      for (int k = 0; k < D1; k++)
        B.suma[tipo][c][k] = R.tabla_forma[m.forma[c]][k] + R.tabla_dos_pasos[m.a_dos_pasos[c]][k] +
                             R.tabla_lejania[m.lejania[c]][k] + R.tabla_tipo[tipo][k];
}
// Turnos que dice la red: predice raíz(turnos + 1) - 1, para que lo lejano no pese tanto
EN_LINEA float aT(float o) {
  o = fmaximo(o, 0);
  return fminimo((o + 1) * (o + 1) - 1, MAX_TURNOS);
}
EN_LINEA void ordena_par(int& a, int& b) {
  if (a > b) {
    int menor = b;
    b = a;
    a = menor;
  }
}
// Qué ve cada casilla: lo lejos que está de todos y quién llega antes a ella. Solo se suman
// tablas. Con B, la parte que solo depende del mapa ya viene sumada
EN_LINEA void mira(const Red& R, const Mundo& m, const Estado& s, Traza& t, const Base* B) {
  int N = m.N, tipo = s.tipo;
  t.N = N;
  const u8* dist_presa = m.distancia[s.presa];
  const u8* dist_cazadora[3] = {m.distancia[s.cazadora[0]], m.distancia[s.cazadora[1]],
                                m.distancia[s.cazadora[2]]};
  v16 cero = {};
  // Hasta dónde llega la presa sin pasar por donde una cazadora llegaría antes o a la vez.
  // 255: ahí no llega
  u8 llega_presa[MAX_SITIOS], cola[MAX_SITIOS], llegan_ellas[MAX_SITIOS];  // en turnos
  {
    static const i8 ventaja[3] = {1, 2, 0};  // turnos que llevan ganados ellas, según el tipo
    int ventaja_ahora = ventaja[tipo];
    for (int c = 0; c < N; c++) {
      int pasos = minimo(dist_cazadora[0][c], minimo(dist_cazadora[1][c], dist_cazadora[2][c]));
      int turnos = pasos * 2 - ventaja_ahora;
      llegan_ellas[c] = turnos < 0 ? 0 : turnos;
      llega_presa[c] = 255;
    }
    int leidos = 0, puestos = 0;
    cola[puestos++] = s.presa;
    llega_presa[s.presa] = 0;
    while (leidos < puestos) {
      int sitio = cola[leidos++], turno = llega_presa[sitio] + 1;
      for (int i = 1; i < m.n_vecinos[sitio]; i++) {
        int vecino = m.vecinos[sitio][i];
        if (llega_presa[vecino] == 255 && turno < llegan_ellas[vecino]) {
          llega_presa[vecino] = turno;
          cola[puestos++] = vecino;
        }
      }
    }
  }
  for (int c = 0; c < N; c++) {
    // pasos hasta las tres cazadoras, de la más cercana a la más lejana
    int d0 = dist_cazadora[0][c], d1 = dist_cazadora[1][c], d2 = dist_cazadora[2][c];
    ordena_par(d0, d1);
    ordena_par(d1, d2);
    ordena_par(d0, d1);
    int a_la_presa = dist_presa[c];
    u8* fila = t.entrada[c];
    fila[0] = minimo(a_la_presa, N_DIST - 1);
    fila[1] = minimo(d0, N_DIST - 1);
    fila[2] = minimo(d1, N_DIST - 1);
    fila[3] = minimo(d2, N_DIST - 1);
    // turnos que les saca la presa si van todas hacia esta casilla, de -24 a 39; se guarda con 24
    // más, para que sea una fila de la tabla
    fila[4] = maximo(0, minimo(63, 2 * d0 - a_la_presa + 24));
    fila[5] = maximo(0, minimo(63, 2 * d1 - a_la_presa + 24));
    fila[6] = maximo(0, minimo(63, 2 * d2 - a_la_presa + 24));
    fila[7] = m.forma[c];
    fila[8] = m.a_dos_pasos[c];
    fila[9] = m.lejania[c];
    fila[10] = minimo(llega_presa[c], N_DIST - 1);
    t.mas_cercana[c][0] = d0;
    v16* x = (v16*)t.x[c];
    // e: las filas que se suman
    if (B) {
      const v16* e[9] = {(v16*)R.tabla_terreno[fila[10]],
                         (v16*)R.tabla_presa[fila[0]],
                         (v16*)R.tabla_cazadora[0][fila[1]],
                         (v16*)R.tabla_cazadora[1][fila[2]],
                         (v16*)R.tabla_cazadora[2][fila[3]],
                         (v16*)R.tabla_carrera[0][fila[4]],
                         (v16*)R.tabla_carrera[1][fila[5]],
                         (v16*)R.tabla_carrera[2][fila[6]],
                         (v16*)B->suma[tipo][c]};
      for (int r = 0; r < D1 / 16; r++) {
        v16 suma =
            e[0][r] + e[1][r] + e[2][r] + e[3][r] + e[4][r] + e[5][r] + e[6][r] + e[7][r] + e[8][r];
        x[r] = suma > cero ? suma : cero;
      }
      continue;
    }
    const v16* e[12] = {(v16*)R.tabla_terreno[fila[10]],    (v16*)R.tabla_presa[fila[0]],
                        (v16*)R.tabla_cazadora[0][fila[1]], (v16*)R.tabla_cazadora[1][fila[2]],
                        (v16*)R.tabla_cazadora[2][fila[3]], (v16*)R.tabla_carrera[0][fila[4]],
                        (v16*)R.tabla_carrera[1][fila[5]],  (v16*)R.tabla_carrera[2][fila[6]],
                        (v16*)R.tabla_forma[fila[7]],       (v16*)R.tabla_dos_pasos[fila[8]],
                        (v16*)R.tabla_lejania[fila[9]],     (v16*)R.tabla_tipo[tipo]};
    for (int r = 0; r < D1 / 16; r++) {
      v16 suma = e[0][r] + e[1][r] + e[2][r] + e[3][r] + e[4][r] + e[5][r] + e[6][r] + e[7][r] +
                 e[8][r] + e[9][r] + e[10][r] + e[11][r];
      x[r] = suma > cero ? suma : cero;
    }
  }
}
// El resumen del mundo: la suma de todas las casillas partida por 128, sean las que sean
EN_LINEA void resume(const float* casillas, float* resumen, int N) {
  v16 suma[D2 / 16] = {};
  for (int c = 0; c < N; c++)
    for (int r = 0; r < D2 / 16; r++) suma[r] += ((v16*)(casillas + c * D2))[r];
  for (int r = 0; r < D2 / 16; r++) ((v16*)resumen)[r] = suma[r] * (1 / 128.f);
}
// El resumen vuelve a cada casilla: hace de sesgo de la tercera capa, igual para todas
EN_LINEA void reparte(const Red& R, const float* G, float* sesgo) {
  v16 suma[D2 / 16];
  for (int r = 0; r < D2 / 16; r++) suma[r] = ((v16*)R.b3)[r];
  for (int i = 0; i < DG; i++)
    for (int r = 0; r < D2 / 16; r++) suma[r] += G[i] * ((v16*)R.Ug[i])[r];
  for (int r = 0; r < D2 / 16; r++) ((v16*)sesgo)[r] = suma[r];
}
// Lo que lee el valor, seguido en t.r: el resumen de la tercera capa, el de la segunda, la casilla
// de la presa y la suma de las tres casillas de las cazadoras
EN_LINEA void junta(const Estado& s, Traza& t) {
  resume(t.z[0], t.r, t.N);
  for (int r = 0; r < D2 / 16; r++) {
    ((v16*)(t.r + D2))[r] = ((v16*)t.g)[r];
    ((v16*)(t.r + 2 * D2))[r] = ((v16*)t.z[s.presa])[r];
    ((v16*)(t.r + 3 * D2))[r] = ((v16*)t.z[s.cazadora[0]])[r] + ((v16*)t.z[s.cazadora[1]])[r] +
                                ((v16*)t.z[s.cazadora[2]])[r];
  }
}
// Qué jugada prefiere: cada casilla del mundo tira de cada movimiento según lo lejos que la deja.
// Preferencia de un destino = suma, por casillas y canales, de lo que atrae la casilla por lo que
// cuenta su distancia al destino, más lo que vale el destino por sí mismo. Si mueven ellas, cada
// una cuenta además lo lejos que está de la casilla y si otra la tiene más cerca
EN_LINEA void opina(const Red& R, const Mundo& m, const Estado& s, Traza& t) {
  int N = m.N, tipo = s.tipo;
  const u8* dist_cazadora[3] = {m.distancia[s.cazadora[0]], m.distancia[s.cazadora[1]],
                                m.distancia[s.cazadora[2]]};
  int ellas = tipo == 1;
  for (int c = 0; c < N; c++) {
    v16 suma = {};
    for (int i = 0; i < D2; i++) suma += t.z[c][i] * ((v16*)R.W_tiron[ellas][i])[0];
    *(v16*)t.tiron[c] = suma;
  }
  for (int i = 0; i < (ellas ? 3 : 1); i++) {
    int desde = ellas ? s.cazadora[i] : s.presa;
    static thread_local v16 tiron[MAX_SITIOS];  // el de cada casilla para el cuerpo i
    if (ellas)
      for (int c = 0; c < N; c++)
        tiron[c] = *(v16*)t.tiron[c] *
                   *(v16*)R.tiron_relevo[minimo(dist_cazadora[i][c] - t.mas_cercana[c][0], 7)] *
                   *(v16*)R.tiron_propio[minimo(dist_cazadora[i][c], N_DIST - 1)];
    else
      for (int c = 0; c < N; c++) tiron[c] = *(v16*)t.tiron[c];
    for (int j = 0; j < m.n_vecinos[desde]; j++) {
      int destino = m.vecinos[desde][j];
      const u8* dist_destino = m.distancia[destino];
      v16 suma = {};
      for (int c = 0; c < N; c++)
        suma += tiron[c] * *(v16*)R.tiron_destino[ellas][minimo(dist_destino[c], N_DIST - 1)];
      float total = 0;
      for (int k = 0; k < CANALES; k++) total += suma[k];
      total *= 1 / 16.f;
      for (int k = 0; k < D2; k++) total += t.z[destino][k] * R.W_destino[ellas][k];
      if (!j) total += R.quieta[tipo];
      t.preferencia[i][j] = total;
    }
  }
}
// Una pasada de la red. Entran los números (R), el mapa (m), la situación (s) y, si se tiene, la
// parte ya sumada del mapa (B). Devuelve los turnos que faltan y deja en t todo lo demás: las
// capas (x, y, z), el resumen (g, G), lo que lee el valor (r), su capa oculta (v) y las
// preferencias.
//   turno: a quién le toca, que es el tipo de la situación: 0, 1 o 2
//   b: el sesgo de la tercera capa
//   o: la salida del valor, que aT() pasa a turnos
// clang-format off
//<ver red
static float adelante(const Red &R, const Mundo &m, const Estado &s, Traza &t,
                      const Base *B = nullptr) {
  const int N = m.N, turno = s.tipo;
  alignas(64) float b[D2];
  // cada casilla mira lo lejos que está de todos y quién llega antes a ella
  mira(R, m, s, t, B);
  densa<D1, D2>(t.x[0], R.W2[0], R.b2, t.y[0], N);
  // entre todas hacen un resumen del mundo, que vuelve a cada una
  resume(t.y[0], t.g, N);
  densa<D2, DG>(t.g, R.Wg[0], R.bg[turno], t.G, 1);
  reparte(R, t.G, b);
  densa<D2, D2>(t.y[0], R.W3[0], b, t.z[0], N);
  // con el mundo y lo que hay bajo los cuatro cuerpos, calcula cuánto queda
  junta(s, t);
  densa<4 * D2, DV>(t.r, R.V1[0], R.c1[turno], t.v, 1);
  float o = R.c2;
  for (int i = 0; i < DV; i++) o += t.v[i] * R.V2[i];
  t.o = o;
  // y cada casilla tira de la jugada que más le acerca lo que quiere
  opina(R, m, s, t);
  return aT(o); // en turnos
}
//ver>
// clang-format on
// Las multiplicaciones de una pasada, contadas capa a capa
static int cuenta_multiplicaciones(const Mundo& m, const Estado& s) {
  const int N = m.N, ellas = s.tipo == 1;
  int total =
      N * D1 * D2 + D2 + D2 * DG + DG * D2 + N * D2 * D2 + D2 + 4 * D2 * DV + DV + N * D2 * CANALES;
  for (int i = 0; i < (ellas ? 3 : 1); i++)
    total += (ellas ? 2 * N * CANALES : 0) +
             m.n_vecinos[ellas ? s.cazadora[i] : s.presa] * (N * CANALES + 1 + D2);
  return total;
}

// ---------- la derivada ----------
#ifdef ENTRENA
#  include <cstring>
// La vuelta atrás de densa(). d_algo es la derivada de la pérdida respecto a ese algo. d_salida
// viene calculada, y aquí se pone a 0 donde la relu apagó la neurona; las otras tres se suman a
// lo que hubiera. d_b y d_entrada pueden faltar
template <int ENT, int SAL>
EN_LINEA void atras(const float* entrada, const float* W, const float* salida, float* d_salida,
                    float* d_W, float* d_b, float* d_entrada, int n) {
  constexpr int GRUPOS = SAL / 16;
  v16* d_pesos = (v16*)d_W;
  const v16* pesos = (const v16*)W;
  for (int c = 0; c < n; c++) {
    v16 d[GRUPOS];  // la de cada neurona, 0 si la relu la había apagado
    for (int r = 0; r < GRUPOS; r++) {
      v16 y = ((v16*)(salida + c * SAL))[r], cero = {};
      d[r] = y > cero ? ((v16*)(d_salida + c * SAL))[r] : cero;
      ((v16*)(d_salida + c * SAL))[r] = d[r];
      if (d_b) ((v16*)d_b)[r] += d[r];
    }
    for (int i = 0; i < ENT; i++) {
      float x = entrada[c * ENT + i];
      if (x != 0)
        for (int r = 0; r < GRUPOS; r++) d_pesos[i * GRUPOS + r] += x * d[r];
      if (d_entrada) {
        v16 producto = {};
        for (int r = 0; r < GRUPOS; r++) producto += d[r] * pesos[i * GRUPOS + r];
        float suma = 0;
        for (int k = 0; k < 16; k++) suma += producto[k];
        d_entrada[c * ENT + i] += suma;
      }
    }
  }
}
// Sumas para el registro. valor: (o - objetivo)^2; politica: entropía cruzada con la política
// objetivo; entropia: la de ese objetivo, que es lo menos que puede valer la otra
struct Perdida {
  double valor = 0, politica = 0, entropia = 0;
};
// Una pasada, su pérdida y su derivada, que se suma a 'gradiente'. politica: la que se quiere,
// [cuerpo * 7 + jugada]; turnos: los que se quieren. Dos cosas van en la derivada y no en la
// pérdida que se apunta: el error del valor se recorta a ±1, y las preferencias extremas llevan
// un pequeño castigo
static void aprende(const Red& R, const Mundo& m, const Estado& s, const float* politica,
                    float turnos, float peso_valor, float peso_politica, Traza& t, Red& gradiente,
                    Perdida& perdida) {
  adelante(R, m, s, t);
  int N = m.N, tipo = s.tipo, ellas = tipo == 1;
  static thread_local Traza d;  // la derivada respecto a cada número de t
  memset(d.x, 0, N * D1 * 4);
  memset(d.y, 0, N * D2 * 4);
  memset(d.z, 0, N * D2 * 4);
  memset(d.tiron, 0, N * CANALES * 4);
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
  atras<4 * D2, DV>(t.r, R.V1[0], t.v, d_v, gradiente.V1[0], gradiente.c1[tipo], d.r, 1);
  // ---- la política: la vuelta atrás de opina() ----
  const u8* dist_cazadora[3] = {m.distancia[s.cazadora[0]], m.distancia[s.cazadora[1]],
                                m.distancia[s.cazadora[2]]};
  for (int i = 0; i < (ellas ? 3 : 1); i++) {
    int desde = ellas ? s.cazadora[i] : s.presa, jugadas = m.n_vecinos[desde];
    float mayor = -1e9, suma = 0, p[7];  // p: probabilidad que da la red a cada jugada
    for (int j = 0; j < jugadas; j++) mayor = fmaximo(mayor, t.preferencia[i][j]);
    float media = 0;
    for (int j = 0; j < jugadas; j++) {
      suma += p[j] = expo(t.preferencia[i][j] - mayor);
      media += t.preferencia[i][j] / jugadas;
    }
    const float* objetivo = politica + i * 7;
    v16 d_tiron[MAX_SITIOS];
    for (int c = 0; c < N; c++) d_tiron[c] = v16{};
    static thread_local v16 tiron[MAX_SITIOS];  // el de cada casilla para el cuerpo i
    if (ellas)
      for (int c = 0; c < N; c++)
        tiron[c] = *(v16*)t.tiron[c] *
                   *(v16*)R.tiron_relevo[minimo(dist_cazadora[i][c] - t.mas_cercana[c][0], 7)] *
                   *(v16*)R.tiron_propio[minimo(dist_cazadora[i][c], N_DIST - 1)];
    else
      for (int c = 0; c < N; c++) tiron[c] = *(v16*)t.tiron[c];
    for (int j = 0; j < jugadas; j++) {
      p[j] /= suma;
      if (objetivo[j] > 0) {
        perdida.politica -= objetivo[j] * __builtin_logf(p[j] + 1e-9f);
        perdida.entropia -= objetivo[j] * __builtin_logf(objetivo[j]);
      }
      float d_preferencia =
          (p[j] - objetivo[j] + .004f * (t.preferencia[i][j] - media)) * peso_politica;
      int destino = m.vecinos[desde][j];
      const u8* dist_destino = m.distancia[destino];
      if (!j) gradiente.quieta[tipo] += d_preferencia;
      for (int k = 0; k < D2; k++) {
        gradiente.W_destino[ellas][k] += d_preferencia * t.z[destino][k];
        d.z[destino][k] += d_preferencia * R.W_destino[ellas][k];
      }
      float d_canal = d_preferencia / 16;
      for (int c = 0; c < N; c++) {
        int dist = minimo(dist_destino[c], N_DIST - 1);
        *(v16*)gradiente.tiron_destino[ellas][dist] += d_canal * tiron[c];
        d_tiron[c] += d_canal * *(v16*)R.tiron_destino[ellas][dist];
      }
    }
    for (int c = 0; c < N; c++) {
      if (ellas) {
        int retraso = minimo(dist_cazadora[i][c] - t.mas_cercana[c][0], 7);
        int dist = minimo(dist_cazadora[i][c], N_DIST - 1);
        v16 tiron_casilla = *(v16*)t.tiron[c], relevo = *(v16*)R.tiron_relevo[retraso],
            propio = *(v16*)R.tiron_propio[dist];
        *(v16*)gradiente.tiron_relevo[retraso] += d_tiron[c] * tiron_casilla * propio;
        *(v16*)gradiente.tiron_propio[dist] += d_tiron[c] * tiron_casilla * relevo;
        *(v16*)d.tiron[c] += d_tiron[c] * relevo * propio;
      } else
        *(v16*)d.tiron[c] += d_tiron[c];
    }
  }
  for (int c = 0; c < N; c++)
    for (int i = 0; i < D2; i++) {
      *(v16*)gradiente.W_tiron[ellas][i] += t.z[c][i] * *(v16*)d.tiron[c];
      v16 producto = *(v16*)R.W_tiron[ellas][i] * *(v16*)d.tiron[c];
      float suma = 0;
      for (int k = 0; k < CANALES; k++) suma += producto[k];
      d.z[c][i] += suma;
    }
  // ---- lo que leía el valor: la vuelta atrás de junta() ----
  for (int c = 0; c < N; c++)
    for (int i = 0; i < D2; i++) d.z[c][i] += d.r[i] * (1 / 128.f);
  for (int i = 0; i < D2; i++) {
    d.g[i] += d.r[D2 + i];
    d.z[s.presa][i] += d.r[2 * D2 + i];
    for (int k = 0; k < 3; k++) d.z[s.cazadora[k]][i] += d.r[3 * D2 + i];
  }
  // ---- la tercera capa y el resumen ----
  alignas(64) float d_sesgo[D2] = {};
  atras<D2, D2>(t.y[0], R.W3[0], t.z[0], d.z[0], gradiente.W3[0], d_sesgo, d.y[0], N);
  for (int i = 0; i < D2; i++) gradiente.b3[i] += d_sesgo[i];
  for (int i = 0; i < DG; i++)
    for (int k = 0; k < D2; k++) {
      gradiente.Ug[i][k] += t.G[i] * d_sesgo[k];
      d.G[i] += R.Ug[i][k] * d_sesgo[k];
    }
  atras<D2, DG>(t.g, R.Wg[0], t.G, d.G, gradiente.Wg[0], gradiente.bg[tipo], d.g, 1);
  for (int c = 0; c < N; c++)
    for (int i = 0; i < D2; i++) d.y[c][i] += d.g[i] * (1 / 128.f);
  // ---- la segunda capa y las tablas ----
  atras<D1, D2>(t.x[0], R.W2[0], t.y[0], d.y[0], gradiente.W2[0], gradiente.b2, d.x[0], N);
  for (int c = 0; c < N; c++) {
    const u8* fila = t.entrada[c];
    // las filas que se sumaron: a todas les toca la misma derivada
    float* e[12] = {gradiente.tabla_terreno[fila[10]],    gradiente.tabla_presa[fila[0]],
                    gradiente.tabla_cazadora[0][fila[1]], gradiente.tabla_cazadora[1][fila[2]],
                    gradiente.tabla_cazadora[2][fila[3]], gradiente.tabla_carrera[0][fila[4]],
                    gradiente.tabla_carrera[1][fila[5]],  gradiente.tabla_carrera[2][fila[6]],
                    gradiente.tabla_forma[fila[7]],       gradiente.tabla_dos_pasos[fila[8]],
                    gradiente.tabla_lejania[fila[9]],     gradiente.tabla_tipo[tipo]};
    for (int r = 0; r < D1 / 16; r++) {
      v16 x = ((v16*)t.x[c])[r], cero = {}, d_suma = x > cero ? ((v16*)d.x[c])[r] : cero;
      for (int k = 0; k < 12; k++) ((v16*)e[k])[r] += d_suma;
    }
  }
}
#endif
