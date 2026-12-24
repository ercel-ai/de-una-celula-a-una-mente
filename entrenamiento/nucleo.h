// La red de «la que escribe», solo hacia delante, y la regla de dormirse.
//
// Lo incluyen los cuatro programas que la hacen correr: el examen (examen/examen.cpp), la medida del
// símbolo en nueve placas (placas/mide_placas.cpp), el que apaga números (poda/apaga.cpp) y el motor
// del navegador (nav/nav.cpp). Cada uno dice arriba cómo se compila y cómo se usa.
//
// Es la misma red y el mismo paso que en el entrenador (nca.cpp) y en el shader de la página
// (pPaso, en vida.js). Cambian el azar, el redondeo de cada máquina y el tope de los números de una
// célula: aquí 9, en la página 64 y en el entrenador, ninguno.
//
// Después de tocar algo aquí hay que recompilar nav.cpp y ver que sale el mismo nav.wasm, byte a
// byte: es el que lleva la página.
//
// La hoja son 40 x 40 células con un marco vacío alrededor, para no preguntar por los bordes. Cada
// célula son 16 números: 0 cuánta letra hay (el alfa), 1 relieve, 2 tono, y trece más que la red
// usa como quiere.
#pragma once
#include <stdint.h>

constexpr int LADO = 40;
constexpr int CELULAS = LADO * LADO;
constexpr int ANCHO = LADO + 2;  // el lado, con el marco
constexpr int CANALES = 16;
constexpr int NUMEROS_HOJA = ANCHO * ANCHO * CANALES;
constexpr int ENTRADAS = 3 * CANALES;
constexpr int OCULTAS = 128;
constexpr int FORMAS_MAX = 64;

constexpr float SE_VE = .5f;    // con más alfa que esto, la célula se ve
constexpr float DA_VIDA = .1f;  // con más alfa que esto, mantiene vivas a sus vecinas y a sí misma
constexpr int TOPE = 9;         // los números de una célula se recortan a más y menos esto

// Los 16 números de una célula, en un solo registro donde los hay de ese tamaño. aligned(4) permite
// leerlos de cualquier sitio de la memoria.
typedef float Vector16 __attribute__((vector_size(64), aligned(4)));

// Números de la capa oculta que se calculan de una vez, según los registros que haya: con AVX-512
// caben 16 en cada uno, y con el SIMD de WebAssembly, 4.
#ifdef __wasm__
constexpr int TANDA = 16;
#else
constexpr int TANDA = 64;
#endif
constexpr int VECTORES_TANDA = TANDA / 16;

// Los números que se aprenden, en el orden en que los guarda el entrenador.
struct Red {
  float entrada[ENTRADAS][OCULTAS];
  float sesgo[OCULTAS];
  float salida[OCULTAS][CANALES];
  float genes[FORMAS_MAX][OCULTAS];  // lo único propio de cada forma: se suma al sesgo
};

// ---- el azar

// Generador xorshift de 64 bits. El estado no puede ser cero.
struct Azar {
  uint64_t estado;
  uint32_t entero() {
    estado ^= estado << 13;
    estado ^= estado >> 7;
    estado ^= estado << 17;
    return estado >> 32;
  }
  float entre_0_y_1() { return entero() * 2.3283064e-10f; }  // dividido entre 2^32
};

// Reparte los bits de un número (splitmix64): dos semillas seguidas dan azares que no se parecen.
inline uint64_t mezcla(uint64_t z) {
  z += 0x9e3779b97f4a7c15ull;
  z = (z ^ z >> 30) * 0xbf58476d1ce4e5b9ull;
  z = (z ^ z >> 27) * 0x94d049bb133111ebull;
  return z ^ z >> 31;
}

// El azar de un caso: uno para los pasos y otro, aparte, para la herida. Solo dependen de la
// semilla, la forma y la repetición, así que dos redes examinadas con la misma semilla reciben el
// mismo azar y la misma herida.
//
// always_inline es por nav.wasm: si el compilador la deja como función aparte, salen otros bytes.
__attribute__((always_inline)) inline void prepara_azar(uint64_t semilla, int forma, int repeticion,
                                                        Azar& azar, Azar& azar_herida) {
  azar.estado = mezcla(semilla * 1000003 + forma * 4099 + repeticion) | 1;
  azar_herida.estado = mezcla(azar.estado ^ 0xabcdef) | 1;
  // los primeros se tiran, como en el entrenador
  for (int i = 0; i < 8; i++) {
    azar.entero();
    azar_herida.entero();
  }
}

// ---- la hoja

// Posición en la hoja con marco de la célula de esa fila y esa columna.
inline int posicion(int fila, int columna) {
  return (fila + 1) * ANCHO + columna + 1;
}

inline Vector16 carga(const float* p) {
  return *(const Vector16*)p;
}
inline void guarda(float* p, Vector16 v) {
  *(Vector16*)p = v;
}
inline Vector16 mayor(Vector16 a, Vector16 b) {
  return a > b ? a : b;
}
inline Vector16 menor(Vector16 a, Vector16 b) {
  return a < b ? a : b;
}
// El mismo número en los 16 sitios.
inline Vector16 repite(float x) {
  return x - (Vector16){};
}

// Una célula está viva si ella o alguna de sus ocho vecinas tiene bastante alfa. El máximo de las
// nueve se saca en dos pasadas de tres, primero por filas y luego por columnas.
inline void busca_vivas(const float* hoja, uint8_t* viva) {
  float alfa[ANCHO * ANCHO], mayor_de_fila[ANCHO * ANCHO];
  for (int k = 0; k < ANCHO * ANCHO; k++) alfa[k] = hoja[k * CANALES];
  for (int i = 0; i < ANCHO; i++)
    for (int j = 1; j <= LADO; j++) {
      const int k = i * ANCHO + j;
      float maximo = alfa[k - 1];
      const float centro = alfa[k], derecha = alfa[k + 1];
      maximo = maximo > centro ? maximo : centro;
      mayor_de_fila[k] = maximo > derecha ? maximo : derecha;
    }
  for (int i = 0; i < LADO; i++)
    for (int j = 0; j < LADO; j++) {
      const int k = posicion(i, j);
      const float arriba = mayor_de_fila[k - ANCHO], centro = mayor_de_fila[k];
      const float abajo = mayor_de_fila[k + ANCHO];
      float maximo = arriba > centro ? arriba : centro;
      maximo = maximo > abajo ? maximo : abajo;
      viva[i * LADO + j] = maximo > DA_VIDA;
    }
}

// Vacía la hoja y enciende una sola célula, la semilla.
inline void siembra(float* hoja, int fila, int columna) {
  for (int k = 0; k < NUMEROS_HOJA; k++) hoja[k] = 0;
  for (int c = 0; c < CANALES; c++) hoja[posicion(fila, columna) * CANALES + c] = 1;
}

// Parecido de lo escrito con el mapa de su forma: células que se ven en los dos entre las que se
// ven en alguno. 1 es calcada.
inline float parecido(const float* hoja, const uint8_t* mapa) {
  int en_los_dos = 0, en_alguno = 0;
  for (int i = 0; i < CELULAS; i++) {
    const bool se_ve = hoja[posicion(i / LADO, i % LADO) * CANALES] > SE_VE;
    en_los_dos += se_ve && mapa[i];
    en_alguno += se_ve || mapa[i];
  }
  return en_alguno ? float(en_los_dos) / en_alguno : 0;
}

// ---- las heridas

// La herida es un disco de células que se quedan en blanco. El centro y el radio, en células.
struct Disco {
  float fila, columna, radio;
  bool tapa(int i, int j) const {
    return (i - fila) * (i - fila) + (j - columna) * (j - columna) < radio * radio;
  }
};

// La avería del entrenamiento (radio de 4 a 12, centro entre 6 y 34), sorteada otra vez hasta que
// el centro cae sobre la forma.
inline Disco sortea_herida(Azar& azar, const uint8_t* mapa) {
  Disco disco;
  do {
    disco.radio = 4 + azar.entre_0_y_1() * 8;
    disco.fila = 6 + azar.entre_0_y_1() * (LADO - 12);
    disco.columna = 6 + azar.entre_0_y_1() * (LADO - 12);
  } while (!mapa[int(disco.fila + .5f) * LADO + int(disco.columna + .5f)]);
  return disco;
}

inline void arranca(float* hoja, const Disco& disco) {
  for (int i = 0; i < LADO; i++)
    for (int j = 0; j < LADO; j++)
      if (disco.tapa(i, j)) guarda(hoja + posicion(i, j) * CANALES, Vector16{});
}

// ---- dormirse
//
// Cada célula lleva la cuenta de los pasos que le quedan despierta, su vigilia. En cada paso, cada
// una se queda con lo suyo o con lo de su vecina más despierta menos el desgaste, y gasta uno. A
// cero, deja de calcular. La semilla nace con unos cuantos. Después, nadie le dice a ninguna cuándo
// despertarse: si su luz da un salto de un paso al siguiente, vuelve a tenerlos todos. Así nota sola
// que está creciendo o que le han arrancado un trozo. Es una regla escrita a mano, no algo que la
// red haya aprendido.
//
// Un reloj que no se acabe nunca no es lo mismo que no tener reloj: al nacer solo está despierta la
// semilla, y sus vecinas, que sin reloj ya calculan en el primer paso, esperan a que les llegue.

// Lo publicado es 90, 0, 1 y 0,3. La regla de antes, 120, 120, 1 y 0: avisaba a las células heridas.
struct ReglaDeSueno {
  int vigilia_al_nacer;     // y la que recupera la que nota un salto
  int vigilia_tras_herida;  // la que se le da desde fuera a la herida; 0: no se le avisa
  int desgaste;             // vigilia que se pierde al pasar de una célula a su vecina
  float salto;              // cuánto tiene que cambiar su luz para despertarla; 0: no lo nota
};

// La vigilia de cada célula de la hoja, marco incluido, y la luz que tenía hace un paso.
struct Reloj {
  short vigilia[ANCHO * ANCHO], siguiente[ANCHO * ANCHO];
  float luz[ANCHO * ANCHO];
};

inline void reloj_nace(Reloj& reloj, int fila, int columna, const ReglaDeSueno& regla) {
  for (int k = 0; k < ANCHO * ANCHO; k++) reloj.vigilia[k] = 0, reloj.luz[k] = 0;
  reloj.vigilia[posicion(fila, columna)] = regla.vigilia_al_nacer;
}

// Despierta a las que notan un salto en su luz desde la última vez que se miraron.
inline void reloj_nota(Reloj& reloj, const float* hoja, const ReglaDeSueno& regla) {
  for (int i = 1; i <= LADO; i++)
    for (int j = 1; j <= LADO; j++) {
      const int k = i * ANCHO + j;
      const float luz = hoja[k * CANALES], cambia = luz - reloj.luz[k];
      if (cambia > regla.salto || cambia < -regla.salto) reloj.vigilia[k] = regla.vigilia_al_nacer;
      reloj.luz[k] = luz;
    }
}

inline void reloj_anda(Reloj& reloj, int desgaste) {
  for (int i = 1; i <= LADO; i++)
    for (int j = 1; j <= LADO; j++) {
      const int k = i * ANCHO + j;
      int contagiada = 0;
      for (int a = -1; a <= 1; a++)
        for (int b = -1; b <= 1; b++) {
          const int vecina = reloj.vigilia[k + a * ANCHO + b];
          if (vecina > contagiada) contagiada = vecina;
        }
      contagiada -= desgaste;
      int queda = reloj.vigilia[k];
      if (contagiada > queda) queda = contagiada;
      reloj.siguiente[k] = queda > 0 ? queda - 1 : 0;
    }
  for (int i = 1; i <= LADO; i++)
    for (int j = 1; j <= LADO; j++) reloj.vigilia[i * ANCHO + j] = reloj.siguiente[i * ANCHO + j];
}

inline void reloj_hiere(Reloj& reloj, const Disco& disco, const ReglaDeSueno& regla) {
  for (int i = 0; i < LADO; i++)
    for (int j = 0; j < LADO; j++)
      if (regla.vigilia_tras_herida > 0 && disco.tapa(i, j))
        reloj.vigilia[posicion(i, j)] = regla.vigilia_tras_herida;
}

// ---- un paso

// Lo que ve una célula: sus 16 números y cuánto cambian de izquierda a derecha y de arriba abajo
// (filtros de Sobel, divididos entre 8).
inline void mira(const float* celula, float* ve) {
  constexpr int FILA = ANCHO * CANALES;
  const Vector16 arriba_izquierda = carga(celula - FILA - CANALES);
  const Vector16 arriba = carga(celula - FILA);
  const Vector16 arriba_derecha = carga(celula - FILA + CANALES);
  const Vector16 izquierda = carga(celula - CANALES);
  const Vector16 derecha = carga(celula + CANALES);
  const Vector16 abajo_izquierda = carga(celula + FILA - CANALES);
  const Vector16 abajo = carga(celula + FILA);
  const Vector16 abajo_derecha = carga(celula + FILA + CANALES);
  guarda(ve, carga(celula));
  guarda(ve + CANALES, .125f * ((2 * derecha + arriba_derecha + abajo_derecha) -
                                (2 * izquierda + arriba_izquierda + abajo_izquierda)));
  guarda(ve + 2 * CANALES, .125f * ((2 * abajo + abajo_izquierda + abajo_derecha) -
                                    (2 * arriba + arriba_izquierda + arriba_derecha)));
}

// La red entera para una célula: de lo que ve a la capa oculta, donde los negativos se quedan en
// cero, y de ahí a cuánto tiene que cambiar cada uno de sus 16 números.
inline Vector16 calcula_cambio(const Red& red, const float* genes, const float* celula) {
  alignas(64) float ve[ENTRADAS], oculta[OCULTAS];
  mira(celula, ve);
  for (int o = 0; o < OCULTAS; o += TANDA) {
    Vector16 suma[VECTORES_TANDA];
    for (int v = 0; v < VECTORES_TANDA; v++)
      suma[v] = carga(red.sesgo + o + v * 16) + carga(genes + o + v * 16);
    for (int e = 0; e < ENTRADAS; e++)
      for (int v = 0; v < VECTORES_TANDA; v++)
        suma[v] += ve[e] * carga(red.entrada[e] + o + v * 16);
    for (int v = 0; v < VECTORES_TANDA; v++)
      guarda(oculta + o + v * 16, mayor(suma[v], Vector16{}));
  }
  Vector16 cambio = Vector16{};
  for (int o = 0; o < OCULTAS; o++) cambio += oculta[o] * carga(red.salida[o]);
  return cambio;
}

// Lo que cambia en un paso, apartado hasta que han calculado todas: así ninguna ve a una vecina que
// ya ha cambiado. Lo guarda quien llama, para no reservar 100 KB en cada paso.
struct Cambios {
  int donde[CELULAS];
  Vector16 cuanto[CELULAS];
};

// Un paso de la hoja: calcula la mitad de las células vivas, elegida al azar, y al acabar borra lo
// que no esté vivo. Con DUERMEN, de esa mitad solo calculan las que siguen despiertas; sin él, el
// reloj ni se mira ni se mueve. Devuelve cuántas han calculado: cada una, 8.192 multiplicaciones.
template <bool DUERMEN>
inline int paso(const Red& red, const float* genes, float* hoja, Azar& azar, Cambios& cambios,
                Reloj& reloj, const ReglaDeSueno& regla) {
  uint8_t viva_antes[CELULAS], viva_despues[CELULAS];
  if constexpr (DUERMEN)
    if (regla.salto > 0) reloj_nota(reloj, hoja, regla);
  busca_vivas(hoja, viva_antes);
  int calculan = 0;
  for (int i = 0; i < CELULAS; i++) {
    // También se sortea para las dormidas: el azar de las demás no depende de quién duerma.
    const uint32_t sorteo = viva_antes[i] ? azar.entero() : 0;
    const int k = posicion(i / LADO, i % LADO);
    const int vigilia = DUERMEN ? reloj.vigilia[k] : 1;
    if (!viva_antes[i] || !(sorteo & 1) || vigilia <= 0) continue;
    cambios.donde[calculan] = k;
    cambios.cuanto[calculan] = calcula_cambio(red, genes, hoja + k * CANALES);
    calculan++;
  }
  for (int i = 0; i < calculan; i++) {
    float* celula = hoja + cambios.donde[i] * CANALES;
    guarda(celula, carga(celula) + cambios.cuanto[i]);
  }
  busca_vivas(hoja, viva_despues);
  for (int i = 0; i < CELULAS; i++) {
    float* celula = hoja + posicion(i / LADO, i % LADO) * CANALES;
    if (viva_antes[i] && viva_despues[i])
      guarda(celula, mayor(menor(carga(celula), repite(TOPE)), repite(-TOPE)));
    else
      guarda(celula, Vector16{});
  }
  if constexpr (DUERMEN) reloj_anda(reloj, regla.desgaste);
  return calculan;
}
