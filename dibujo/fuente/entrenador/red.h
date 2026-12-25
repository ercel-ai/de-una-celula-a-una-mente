// La red de red2.py (la de red.py, más la nota y la puntuación) con la vuelta atrás escrita a
// mano. Cada hilo procesa su propio puñado de dibujos.
// Las fichas de todos los dibujos van seguidas y cada dibujo empieza en posición par. No hay más
// relleno que una ficha tras los dibujos impares y las del final, hasta múltiplo de 32.
//
// Cada punto del dibujo es una ficha, y delante va una de inicio. Con las fichas 0..k la red dice
// cómo será el punto k: qué hace la pluma, a qué x va y, sabida la x, a qué y. La ida:
//   entra     ficha -> flujo[ANCHO], el vector que las capas van leyendo y al que van sumando
//   capas     CAPAS veces: flujo += atención(norma(flujo)); flujo += densa(norma(flujo))
//   cabezas   pluma, puntuación, clase, x e y: su pérdida y la derivada respecto al flujo final
// y `vuelta` deshace las capas y la entrada sumando los gradientes. En los nombres, d_algo es la
// derivada de la pérdida respecto a algo.
#pragma once
#include "nucleos.h"
#include <vector>
#include <string>
#include <algorithm>
#ifndef ANCHO
#  define ANCHO 192
#endif
#ifndef CAPAS
#  define CAPAS 6
#endif
constexpr int ANCHO_CABEZA = 32;  // números por cabeza de atención
constexpr int NUM_CABEZAS = ANCHO / ANCHO_CABEZA;
constexpr int ANCHO_DENSA = 3 * ANCHO;  // anchura interior de la capa densa
// consulta, clave y valor de una ficha, seguidos. Mide lo mismo que ANCHO_DENSA, y el sitio de
// trabajo reservado con esa medida sirve para las dos
constexpr int ANCHO_QKV = 3 * ANCHO;
constexpr int NUM_CLASES = 256;
constexpr int NUM_PIXELES = 256;     // valores de una coordenada: el lienzo es de 256×256
constexpr int NUM_RASGOS = 96;       // senos y cosenos con que entra una ficha
constexpr int NUM_RELATIVAS = 257;   // desplazamientos de -128 a 128 de las cabezas relativas
constexpr int ANCHO_RELATIVA = 288;  // lo mismo, con relleno hasta múltiplo de 32
constexpr int TANDA = 128;           // fichas que entran juntas en cada producto de gradiente
constexpr int MAX_FICHAS = 104;      // por dibujo
constexpr int PASO_PRODUCTO = 112;   // paso de Hilo::producto: MAX_FICHAS hasta múltiplo de 16
constexpr int MAX_LADO = 128;        // MAX_FICHAS hasta múltiplo de 32
// sitio para pesos de atención por ficha y cabeza. Sobra: con 10 fichas o más, un dibujo gasta
// menos de 107 (ver Hilo::tri_ini)
constexpr int PESOS_POR_FICHA = 217;
constexpr float INV_RAIZ_CABEZA = 0.17677669529663687f;  // 1/raíz(32)
constexpr float ESCALA_ENTRADA = .35f;                   // de los rasgos y de la pluma al entrar

// --- tabla de parámetros. Las marcadas `traspuesta` se guardan así (entrada × salida) ---
// Un tensor de parámetros y su sitio en el vector que los lleva todos seguidos
struct Tens {
  std::string nombre;         // el de PyTorch, que es el que va en el fichero de pesos
  int filas, columnas;        // la forma de PyTorch; en una matriz de pesos, salida × entrada
  bool traspuesta, con_muon;  // cómo está en memoria; si la mueve Muon o AdamW
  int filas_mem, paso_mem;    // la forma en memoria; el paso, con relleno
  size_t inicio, tam;         // primer float y cuántos ocupa, relleno incluido
};
// Todos los tensores. Cada campo es el índice del suyo en `tensores`. emb_: vectores aprendidos de
// ANCHO números que se suman (embeddings)
struct Tabla {
  std::vector<Tens> tensores;
  size_t total = 0;             // floats en total, rellenos incluidos
  int entrada;                  // en memoria, NUM_RASGOS filas de rasgos y 3 de estado de la pluma
  int emb_clase;                // un vector por clase, para la entrada
  int norma_final;              // ganancia de la última normalización
  int pluma_peso, pluma_sesgo;  // cabeza de la pluma: línea, salto o fin
  int clase_peso, clase_sesgo;  // cabeza que adivina la clase
  int emb_pluma;                // lo que hará la pluma, para las cabezas de x e y
  int x_abs_peso, x_abs_sesgo, y_abs_peso, y_abs_sesgo;  // la coordenada, píxel a píxel
  int x_rel_peso, x_rel_sesgo, y_rel_peso, y_rel_sesgo;  // la misma, contada desde el punto actual
  int emb_x;                  // de los 16 rasgos de la x ya sabida a ANCHO, para la cabeza de y
  int mezcla_xy;              // junta el estado de la ficha con esa x
  int emb_nota;               // la nota que se pide: ninguna, bueno, regular o flojo
  int punt_peso, punt_sesgo;  // neurona que adivina Dibujo::puntuacion
  int temperatura[CAPAS];     // un número que multiplica los productos de la atención
  int norma_aten[CAPAS], norma_densa[CAPAS];  // ganancias de las dos normalizaciones de una capa
  int qkv[CAPAS], aten_salida[CAPAS];         // matrices de la atención
  int densa_sube[CAPAS], densa_baja[CAPAS];   // matrices de la capa densa
  // Apunta un tensor al final del vector y devuelve su índice. El paso se redondea a múltiplo de
  // 16 (el de las cabezas relativas, a ANCHO_RELATIVA) y el tamaño, a múltiplo de 64
  int mete(std::string nombre, int filas, int columnas, bool traspuesta = false,
           bool con_muon = false) {
    int filas_mem = traspuesta ? columnas : filas;
    int columnas_mem = traspuesta ? filas : columnas;
    int paso_mem = columnas_mem == NUM_RELATIVAS ? ANCHO_RELATIVA : (columnas_mem + 15) & ~15;
    size_t tam = (size_t)filas_mem * paso_mem;
    Tens nuevo{nombre, filas, columnas, traspuesta, con_muon, filas_mem, paso_mem, total, tam};
    nuevo.tam = (nuevo.tam + 63) & ~size_t(63);
    total += nuevo.tam;
    tensores.push_back(nuevo);
    return tensores.size() - 1;
  }
  Tabla() {
    entrada = mete("ent.weight", ANCHO, 99, true);
    emb_clase = mete("ec.weight", NUM_CLASES, ANCHO);
    for (int capa = 0; capa < CAPAS; capa++) {
      std::string prefijo = "bl." + std::to_string(capa) + ".";
      temperatura[capa] = mete(prefijo + "t", 1, 1);
      norma_aten[capa] = mete(prefijo + "n1.g", 1, ANCHO);
      norma_densa[capa] = mete(prefijo + "n2.g", 1, ANCHO);
      qkv[capa] = mete(prefijo + "qkv.weight", ANCHO_QKV, ANCHO, true, true);
      aten_salida[capa] = mete(prefijo + "o.weight", ANCHO, ANCHO, false, true);
      densa_sube[capa] = mete(prefijo + "a.weight", ANCHO_DENSA, ANCHO, true, true);
      densa_baja[capa] = mete(prefijo + "b.weight", ANCHO, ANCHO_DENSA, false, true);
    }
    norma_final = mete("nf.g", 1, ANCHO);
    pluma_peso = mete("hp.weight", 3, ANCHO);
    pluma_sesgo = mete("hp.bias", 1, 3);
    clase_peso = mete("hc.weight", NUM_CLASES, ANCHO, true);
    clase_sesgo = mete("hc.bias", 1, NUM_CLASES);
    emb_pluma = mete("ep.weight", 2, ANCHO);
    x_abs_peso = mete("ax.weight", NUM_PIXELES, ANCHO, true);
    x_abs_sesgo = mete("ax.bias", 1, NUM_PIXELES);
    y_abs_peso = mete("ay.weight", NUM_PIXELES, ANCHO, true);
    y_abs_sesgo = mete("ay.bias", 1, NUM_PIXELES);
    x_rel_peso = mete("rx.weight", NUM_RELATIVAS, ANCHO, true);
    x_rel_sesgo = mete("rx.bias", 1, NUM_RELATIVAS);
    y_rel_peso = mete("ry.weight", NUM_RELATIVAS, ANCHO, true);
    y_rel_sesgo = mete("ry.bias", 1, NUM_RELATIVAS);
    emb_x = mete("ex.weight", ANCHO, 16, true);
    mezcla_xy = mete("mx.weight", ANCHO, ANCHO);
    emb_nota = mete("eq.weight", 4, ANCHO);
    punt_peso = mete("hq.weight", 1, ANCHO);
    punt_sesgo = mete("hq.bias", 1, 1);
  }
};
static const Tabla TABLA;

// --- constantes: frecuencias y giros ---
struct Fijos {
  alignas(64) float frecuencias[16];  // 8, cada una el doble que la anterior; y otra vez las 8
  // coseno y seno del giro de cada posición (RoPE): ANCHO_CABEZA / 2 ángulos por posición
  alignas(64) float giro_cos[160][16], giro_sen[160][16];
  alignas(64) float rasgos_pixel[NUM_PIXELES][16];  // 8 senos y 8 cosenos del centro de cada píxel
  Fijos() {
    for (int k = 0; k < 8; k++)
      frecuencias[k] = frecuencias[k + 8] = float(M_PI / 256 * std::pow(2.0, k) * .5);
    for (int posicion = 0; posicion < 160; posicion++)
      for (int k = 0; k < 16; k++) {
        double angulo = posicion * std::pow(1000.0, -k / 16.0);
        giro_cos[posicion][k] = cos(angulo);
        giro_sen[posicion][k] = sin(angulo);
      }
    for (int pixel = 0; pixel < NUM_PIXELES; pixel++)
      for (int k = 0; k < 8; k++) {
        double angulo = (pixel + .5) * (double)frecuencias[k];
        rasgos_pixel[pixel][k] = sin(angulo);
        rasgos_pixel[pixel][k + 8] = cos(angulo);
      }
  }
};
static const Fijos FIJOS;

// --- pesos en bf16 empaquetados: ida para X·Wᵀ, vuelta para dY·W ---
struct Paq {
  bf *ida = 0, *vuelta = 0;
};
// Los de toda la red, listos para mm
struct Paquetes {
  std::vector<Paq> matriz;  // uno por tensor de TABLA; vacío si no se empaqueta
  float* tabla_emb_x;       // tabla 256×ANCHO: emb_x aplicada a cada x posible
  Paquetes() {
    matriz.resize(TABLA.tensores.size());
    tabla_emb_x = reserva<float>(NUM_PIXELES * ANCHO);
    for (size_t i = 0; i < matriz.size(); i++) {
      const Tens& t = TABLA.tensores[i];
      if (se_empaqueta(i)) {
        matriz[i].ida = reserva<bf>((size_t)t.filas_mem * t.paso_mem + 4096);
        if ((int)i != TABLA.entrada)
          matriz[i].vuelta = reserva<bf>((size_t)t.filas_mem * t.paso_mem + 4096);
      }
    }
  }
  static bool se_empaqueta(int i) {
    return TABLA.tensores[i].con_muon || i == TABLA.entrada || i == TABLA.clase_peso ||
           i == TABLA.x_abs_peso || i == TABLA.y_abs_peso || i == TABLA.x_rel_peso ||
           i == TABLA.y_rel_peso || i == TABLA.mezcla_xy;
  }
  // Rehace lo que sale del tensor i. `pesos` es el vector entero; tmp, sitio para una matriz
  void arma(int i, const float* pesos, bf* tmp) {
    const Tens& t = TABLA.tensores[i];
    pesos += t.inicio;
    if (i == TABLA.emb_x) {
      for (int pixel = 0; pixel < NUM_PIXELES; pixel++)
        for (int j = 0; j < ANCHO; j += 16) {
          v16 suma = _mm512_setzero_ps();
          for (int k = 0; k < 16; k++)
            suma = _mm512_fmadd_ps(repite16(FIJOS.rasgos_pixel[pixel][k]),
                                   lee16(pesos + k * ANCHO + j), suma);
          escribe16(tabla_emb_x + pixel * ANCHO + j, suma);
        }
    }
    if (!se_empaqueta(i)) return;
    if (i == TABLA.entrada) {  // solo los rasgos: las filas de la pluma se suman aparte
      floats_a_bf(pesos, tmp, (size_t)NUM_RASGOS * ANCHO);
      empaqueta(tmp, ANCHO, NUM_RASGOS, ANCHO, matriz[i].ida, NUM_RASGOS * 16);
      return;
    }
    floats_a_bf(pesos, tmp, (size_t)t.filas_mem * t.paso_mem);
    // en paneles, la matriz como está en memoria y su traspuesta
    bf* tal_cual = t.traspuesta ? matriz[i].ida : matriz[i].vuelta;
    bf* la_traspuesta = t.traspuesta ? matriz[i].vuelta : matriz[i].ida;
    empaqueta(tmp, t.paso_mem, t.filas_mem, t.paso_mem, tal_cual, t.filas_mem * 16);
    empaqueta_traspuesta(tmp, t.paso_mem, t.filas_mem, t.paso_mem, la_traspuesta, t.paso_mem * 16);
  }
};

// --- un dibujo ya convertido en fichas ---
// La ficha 0 es el inicio y la k+1, el punto k. El objetivo de la ficha k es el punto k; el de la
// última, el fin. Pluma, o cómo se llega al punto: 0 línea, 1 salto, 2 inicio/fin
struct Dibujo {
  int n_fichas, clase;
  int sabe_desde;          // desde qué ficha sabe la red qué clase se le pide
  int cuenta_desde = 0;    // desde qué ficha cuenta; lo de antes no lo puso la red
  int nota = 0;            // 0 sin nota, 1 bueno, 2 regular, 3 flojo
  float puntuacion = NAN;  // la del maestro (Args::cabeza), si la hay, en desviaciones típicas
  // De lo practicado con premio (premio.h): cuánto cuenta, y si es negativo hay que alejarse de él;
  // uno partido por la temperatura con la que se hizo; y la log-probabilidad que tenía cada
  // decisión (pluma, x, y) de cada ficha cuando se tomó. Sin esta última, no hay freno
  float peso = 1, inv_temperatura = 1;
  const float (*log_prob_antes)[3] = nullptr;
  float xy[MAX_FICHAS][2], inicio_trazo[MAX_FICHAS][2];  // el punto y el primero de su trazo
  uint8_t pluma[MAX_FICHAS];
  int8_t obj_pluma[MAX_FICHAS];  // obj_: lo que hay que adivinar
  uint8_t obj_xy[MAX_FICHAS][2];
};
// Pérdidas sumadas, sin dividir todavía: por fichas todas menos la de la puntuación, que va por
// dibujos
struct Perdidas {
  double pluma = 0, x = 0, y = 0, clase = 0;
  double aciertos = 0;  // fichas cuya clase más probable es la buena
  double puntuacion = 0;
  double decisiones = 0, frenadas = 0;  // las practicadas con premio, y cuántas paró Hilo::frena
  void acumula(const Perdidas& otra) {
    decisiones += otra.decisiones;
    frenadas += otra.frenadas;
    puntuacion += otra.puntuacion;
    pluma += otra.pluma;
    x += otra.x;
    y += otra.y;
    clase += otra.clase;
    aciertos += otra.aciertos;
  }
};

// Normaliza una ficha: normal=x/rms (se guarda en bf16) y salida=normal·ganancia en bf16. En
// `escala` deja 1/rms
EN_LINEA void norma_ida(const float* x, bf* normal, float& escala, const float* ganancia,
                        bf* salida) {
  v16 suma0 = cero16(), suma1 = cero16();
  for (int j = 0; j < ANCHO; j += 32) {
    v16 x0 = lee16(x + j), x1 = lee16(x + j + 16);
    suma0 = _mm512_fmadd_ps(x0, x0, suma0);
    suma1 = _mm512_fmadd_ps(x1, x1, suma1);
  }
  escala = 1.f / sqrtf(suma16(_mm512_add_ps(suma0, suma1)) * (1.f / ANCHO) + 1e-6f);
  v16 escala_v = repite16(escala);
  for (int j = 0; j < ANCHO; j += 32) {
    v16 n0 = _mm512_mul_ps(lee16(x + j), escala_v);
    v16 n1 = _mm512_mul_ps(lee16(x + j + 16), escala_v);
    escribe32_bf(normal + j, n0, n1);
    escribe32_bf(salida + j, _mm512_mul_ps(n0, lee16(ganancia + j)),
                 _mm512_mul_ps(n1, lee16(ganancia + j + 16)));
  }
}
// Vuelta de la normalización. Con e = ganancia·d_salida:
//   d_x += escala(e - normal·<normal,e>/ANCHO);  d_ganancia += normal·d_salida
// De paso rehace salida=normal·ganancia
EN_LINEA void norma_vuelta(const bf* normal, float escala, const float* ganancia,
                           const float* d_salida, float* d_x, float* d_ganancia, bf* salida) {
  v16 e[ANCHO / 16], n[ANCHO / 16], producto = cero16();
  for (int j = 0; j < ANCHO / 16; j++) {
    v16 d = lee16(d_salida + j * 16), g = lee16(ganancia + j * 16);
    n[j] = lee16_bf(normal + j * 16);
    e[j] = _mm512_mul_ps(g, d);
    producto = _mm512_fmadd_ps(n[j], e[j], producto);
    escribe16(d_ganancia + j * 16, _mm512_fmadd_ps(n[j], d, lee16(d_ganancia + j * 16)));
  }
  v16 media = repite16(suma16(producto) * (1.f / ANCHO)), escala_v = repite16(escala);
  for (int j = 0; j < ANCHO / 16; j++)
    escribe16(d_x + j * 16,
              _mm512_fmadd_ps(_mm512_fnmadd_ps(n[j], media, e[j]), escala_v, lee16(d_x + j * 16)));
  for (int j = 0; j < ANCHO / 16; j += 2)
    escribe32_bf(salida + j * 16, _mm512_mul_ps(n[j], lee16(ganancia + j * 16)),
                 _mm512_mul_ps(n[j + 1], lee16(ganancia + j * 16 + 16)));
}
// Los NUM_RASGOS números de una ficha: de cada una de sus 6 medidas, 8 senos y 8 cosenos.
// Se hacen de dos en dos medidas
EN_LINEA void rasgos_ficha(const float* medidas, bf* rasgos) {
  const v16 frecuencias = _mm512_load_ps(FIJOS.frecuencias), escala = repite16(ESCALA_ENTRADA);
  for (int g = 0; g < 3; g++) {
    v16 dos_medidas =
        _mm512_insertf32x8(repite16(medidas[2 * g]), _mm256_set1_ps(medidas[2 * g + 1]), 1);
    v16 seno, coseno;
    seno_coseno(_mm512_mul_ps(frecuencias, dos_medidas), seno, coseno);
    seno = _mm512_mul_ps(seno, escala);
    coseno = _mm512_mul_ps(coseno, escala);
    escribe32_bf(rasgos + 32 * g, _mm512_shuffle_f32x4(seno, coseno, 0x44),
                 _mm512_shuffle_f32x4(seno, coseno, 0xee));
  }
}
// Normaliza la consulta o la clave de una cabeza y la gira según su posición (RoPE). Devuelve 1/rms
EN_LINEA float normaliza_y_gira(const float* vec, v16 giro_c, v16 giro_s, bf* salida) {
  v16 vec0 = lee16(vec), vec1 = lee16(vec + 16);  // las dos mitades del vector
  float inv_rms = 1.f / sqrtf(suma16(_mm512_fmadd_ps(vec0, vec0, _mm512_mul_ps(vec1, vec1))) *
                                  (1.f / ANCHO_CABEZA) +
                              1e-6f);
  v16 inv_rms_v = repite16(inv_rms);
  vec0 = _mm512_mul_ps(vec0, inv_rms_v);
  vec1 = _mm512_mul_ps(vec1, inv_rms_v);
  escribe32_bf(salida, _mm512_fmsub_ps(vec0, giro_c, _mm512_mul_ps(vec1, giro_s)),
               _mm512_fmadd_ps(vec0, giro_s, _mm512_mul_ps(vec1, giro_c)));
  return inv_rms;
}
// Trenza filas de dos en dos sin paneles: X[n×ANCHO] -> [n/2 × ANCHO pares]. Hace dos filas
EN_LINEA void trenza_dos_filas(const bf* filas, bf* salida) {
  for (int j = 0; j < ANCHO; j += 32) {
    __m512i baja, alta;
    trenza(_mm512_loadu_si512(filas + j), _mm512_loadu_si512(filas + ANCHO + j), baja, alta);
    _mm512_store_si512(salida + 2 * j, baja);
    _mm512_store_si512(salida + 2 * j + 32, alta);
  }
}

// Ciclos por tramo, solo si se compila con -DPERFIL. Se imprimen al final de entrenador.cpp, donde
// están sus nombres en este mismo orden
enum Tramo {
  TRAMO_ENTRA,
  TRAMO_NORMA_ATEN,
  TRAMO_PRODUCTO_QKV,
  TRAMO_GIRO_QKV,
  TRAMO_ATENCION,
  TRAMO_SALIDA_Y_DENSA,
  TRAMO_PLUMA,
  TRAMO_CLASE,
  TRAMO_XY,
  TRAMO_VUELTA_DENSA,
  TRAMO_GRAD_DENSA,
  TRAMO_VUELTA_SALIDA,
  TRAMO_VUELTA_ATENCION,
  TRAMO_VUELTA_QKV,
  TRAMO_VUELTA_ENTRA,
  NUM_TRAMOS
};
#ifdef PERFIL
static uint64_t ciclos_tramo[16];
static uint64_t ciclo_anterior;
#  define EMPIEZA_CRONO ciclo_anterior = __rdtsc()
#  define APUNTA_CRONO(tramo)                        \
    do {                                             \
      uint64_t ciclo = __rdtsc();                    \
      ciclos_tramo[tramo] += ciclo - ciclo_anterior; \
      ciclo_anterior = ciclo;                        \
    } while (0)
#else
#  define EMPIEZA_CRONO ((void)0)
#  define APUNTA_CRONO(tramo) ((void)0)
#endif

// Lo que cada hilo necesita para pasar un puñado de dibujos por la red, de ida y de vuelta: las
// activaciones que la vuelta vuelve a usar, el gradiente propio y sitio de trabajo. Las matrices
// llevan una fila por ficha, y las que acaban en [CAPAS], una por capa
struct Hilo {
  int capacidad;               // fichas que caben
  float *grad, *grad_tabla_x;  // gradiente propio y el de Paquetes::tabla_emb_x

  // el puñado: lo rellena coloca. dib_ va por dibujo; el resto, por ficha
  int n_fichas, n_dibujos;  // las fichas, con el relleno del final hasta múltiplo de 32
  std::vector<int> dib_inicio, dib_fichas, dib_clase, dib_sabe_desde;  // dib_inicio: 1.ª ficha
  std::vector<size_t> dib_aten;  // dónde empieza lo suyo en pesos_aten
  std::vector<const Dibujo*> dibujos;
  int* posicion;                                   // de la ficha en su dibujo
  int *fichas_xy, *fichas_clase, *clase_correcta;  // fichas que adivinan x e y; clase, y cuál es
  uint8_t* pluma;

  // flujo: lo que las capas leen y a lo que suman. estado: el flujo final, normalizado y con
  // ganancia. escala_*: los 1/rms de cada normalización; en escala_qk, uno por cabeza para la
  // consulta y otro para la clave
  float *flujo, *d_flujo, *estado, *escala_final;
  float *escala_aten[CAPAS], *escala_densa[CAPAS], *escala_qk[CAPAS];
  bf *rasgos, *normal_aten[CAPAS], *normal_densa[CAPAS];  // entradas normalizadas, sin ganancia
  bf *consulta[CAPAS], *clave[CAPAS], *valor[CAPAS];      // consulta y clave, ya giradas
  bf* sal_aten[CAPAS];    // lo que sale de la atención, antes de aten_salida
  bf* relu[CAPAS];        // interior de la capa densa, antes de elevarlo al cuadrado
  bf* pesos_aten[CAPAS];  // triangulares por bloques, una detrás de otra (ver tri_ini)

  // sitio de trabajo. *_trenz: con las filas trenzadas de dos en dos (trenza_dos_filas)
  bf *valor_trenz, *consulta_trenz, *clave_trenz, *d_sal_aten, *d_sal_aten_trenz, *d_qkv;
  float *tmp0, *tmp1;                     // hasta TANDA filas de ANCHO_DENSA, igual que bf0-bf6
  float *d_consulta, *d_clave, *d_valor;  // de un solo dibujo
  bf *bf0, *bf1, *bf2, *bf3, *bf4, *bf5, *bf6;
  bf* izq_tras;                       // de acumula_grad
  bf* paneles;                        // de en_paneles
  bf *paneles_act, *paneles_d_densa;  // interior de la capa densa y su derivada
  bf* paneles_causal;                 // de producto_causal
  bf* d_afinidad;                     // de aten_vuelta, triangular por bloques
  bf *d_afinidad_tras, *pesos_tras;   // de aten_vuelta, traspuestas en un cuadrado
  float* producto;                    // de producto_causal: PASO_PRODUCTO floats por ficha

  Perdidas perdidas;
  double n_puntuados = 0;  // dibujos del lote, no solo de este hilo, que cuentan en puntuacion

  Hilo(int capacidad_) : capacidad(capacidad_ + 256) {
    size_t n = capacidad;
    grad = reserva<float>(TABLA.total);
    grad_tabla_x = reserva<float>(NUM_PIXELES * ANCHO);
    posicion = reserva<int>(n);
    fichas_xy = reserva<int>(n);
    fichas_clase = reserva<int>(n);
    clase_correcta = reserva<int>(n);
    pluma = reserva<uint8_t>(n);
    flujo = reserva<float>(n * ANCHO);
    d_flujo = reserva<float>(n * ANCHO);
    estado = reserva<float>(n * ANCHO);
    escala_final = reserva<float>(n);
    rasgos = reserva<bf>(n * NUM_RASGOS);
    for (int capa = 0; capa < CAPAS; capa++) {
      normal_aten[capa] = reserva<bf>(n * ANCHO);
      normal_densa[capa] = reserva<bf>(n * ANCHO);
      escala_aten[capa] = reserva<float>(n);
      escala_densa[capa] = reserva<float>(n);
      escala_qk[capa] = reserva<float>(n * 2 * NUM_CABEZAS);
      consulta[capa] = reserva<bf>(n * ANCHO);
      clave[capa] = reserva<bf>(n * ANCHO);
      valor[capa] = reserva<bf>(n * ANCHO);
      sal_aten[capa] = reserva<bf>(n * ANCHO);
      relu[capa] = reserva<bf>(n * ANCHO_DENSA);
      pesos_aten[capa] = reserva<bf>(n * PESOS_POR_FICHA * NUM_CABEZAS);
    }
    valor_trenz = reserva<bf>(n * ANCHO);
    consulta_trenz = reserva<bf>(n * ANCHO);
    clave_trenz = reserva<bf>(n * ANCHO);
    d_sal_aten = reserva<bf>(n * ANCHO);
    d_sal_aten_trenz = reserva<bf>(n * ANCHO);
    d_qkv = reserva<bf>(n * ANCHO_QKV);
    tmp0 = reserva<float>(TANDA * ANCHO_DENSA);
    tmp1 = reserva<float>(TANDA * ANCHO_DENSA);
    d_consulta = reserva<float>(MAX_LADO * ANCHO);
    d_clave = reserva<float>(MAX_LADO * ANCHO);
    d_valor = reserva<float>(MAX_LADO * ANCHO);
    for (bf** b :
         {&bf0, &bf1, &bf2, &bf3, &bf4, &bf5, &bf6, &paneles, &paneles_act, &paneles_d_densa})
      *b = reserva<bf>(TANDA * ANCHO_DENSA);
    izq_tras = reserva<bf>(ANCHO_DENSA * (TANDA + 32));
    paneles_causal = reserva<bf>(MAX_LADO / 16 * 512);
    producto = reserva<float>(MAX_LADO * PASO_PRODUCTO);
    d_afinidad = reserva<bf>(MAX_LADO * MAX_LADO);
    d_afinidad_tras = reserva<bf>(MAX_LADO * MAX_LADO);
    pesos_tras = reserva<bf>(MAX_LADO * MAX_LADO);
  }

  // G[col_a×col_b] += Aᵀ·B, con A por fichas (n filas en bf16) y B ya trenzada en paneles. Con
  // nueva_a a false aprovecha la A traspuesta de la llamada anterior
  void acumula_grad(const bf* A, int col_a, const bf* B, int col_b, int n, float* G,
                    bool nueva_a = true) {
    if (nueva_a) traspone(A, col_a, n, col_a, izq_tras, TANDA + 32);
    mm(izq_tras, TANDA + 32, B, TANDA * 16, G, col_b, col_a, n, col_b, true);
  }
  // Las n filas de la matriz en paneles, como las pide acumula_grad. Vale hasta que se la vuelve a
  // llamar
  const bf* en_paneles(const bf* matriz, int columnas, int n) {
    empaqueta(matriz, columnas, n, columnas, paneles, TANDA * 16);
    return paneles;
  }

  // ===== atención =====
  // producto = X·Yᵀ de una cabeza, solo la parte causal, por bloques de 16×16 fichas
  void producto_causal(const bf* X, const bf* Y, int bloques) {
    __m512i cuadro[16];
    for (int b = 0; b < bloques; b++) {
      for (int i = 0; i < 16; i++) cuadro[i] = _mm512_loadu_si512(Y + (16 * b + i) * ANCHO);
      traspone_16x16(cuadro);
      for (int i = 0; i < 16; i++) _mm512_store_si512(paneles_causal + b * 512 + i * 32, cuadro[i]);
    }
    for (int i = 0; i < bloques; i++) {
      _tile_loadd(4, X + 16 * i * ANCHO, 2 * ANCHO);
      for (int j = 0; j <= i; j++) {
        _tile_loadd(6, paneles_causal + j * 512, 64);
        _tile_zero(0);
        _tile_dpbf16ps(0, 4, 6);
        _tile_stored(0, producto + 16 * i * PASO_PRODUCTO + 16 * j, PASO_PRODUCTO * 4);
      }
    }
  }
  // Las matrices triangulares se guardan por bloques de 32 filas: el bloque m tiene 32(m+1)
  // columnas. tri_ini: dónde empieza el bloque m, y también lo que ocupan m bloques
  static size_t tri_ini(int m) { return (size_t)512 * m * (m + 1); }
  // C[n×32] = A·B, con A triangular baja por bloques (BAJA) o su traspuesta en un cuadrado de ese
  // lado. B, trenzada por trenza_dos_filas; en B y C las filas van a ANCHO: es una sola cabeza
  template <bool BAJA>
  void producto_triangular(const bf* A, int n, int lado, const bf* B, float* C) {
    const int bloques = lado / 32;
    const long bytes_b = 4 * ANCHO, bytes_c = 4 * ANCHO;
    for (int m = 0; m < bloques; m++) {
      const long paso_a = BAJA ? 32 * (m + 1) : lado, bytes_a = 2 * paso_a;
      const bf* fila_a = A + (BAJA ? tri_ini(m) : (size_t)32 * m * lado);
      const bool mas_de_16 = n > 32 * m + 16;  // hay fichas en las 16 filas de abajo del bloque
      float* fila_c = C + 32 * m * ANCHO;
      _tile_zero(0);
      _tile_zero(1);
      if (mas_de_16) {
        _tile_zero(2);
        _tile_zero(3);
      }
      for (int k = BAJA ? 0 : m; k < (BAJA ? m + 1 : bloques); k++) {
        const bf* bloque_b = B + (size_t)16 * k * 2 * ANCHO;
        _tile_loadd(4, fila_a + 32 * k, bytes_a);
        _tile_loadd(6, bloque_b, bytes_b);
        _tile_dpbf16ps(0, 4, 6);
        _tile_loadd(7, bloque_b + 32, bytes_b);
        _tile_dpbf16ps(1, 4, 7);
        if (mas_de_16) {
          _tile_loadd(5, fila_a + 16 * paso_a + 32 * k, bytes_a);
          _tile_dpbf16ps(2, 5, 6);
          _tile_dpbf16ps(3, 5, 7);
        }
      }
      _tile_stored(0, fila_c, bytes_c);
      _tile_stored(1, fila_c + 16, bytes_c);
      if (mas_de_16) {
        _tile_stored(2, fila_c + 16 * ANCHO, bytes_c);
        _tile_stored(3, fila_c + 16 * ANCHO + 16, bytes_c);
      }
    }
  }
  // Traspone una triangular baja de n filas -> cuadrado lado×lado (la mitad inferior no se toca:
  // nadie la lee)
  static void traspone_tri(const bf* X, int n, int lado, bf* salida) {
    __m512i bajas[16], altas[16];
    for (int m = 0; 32 * m < n; m++)
      for (int j = 0; j <= m; j++) {
        const bf* cuadro = X + tri_ini(m) + 32 * j;
        const int paso = 32 * (m + 1), pares = std::min(16, (n - 32 * m + 1) / 2);
        for (int k = 0; k < pares; k++)
          trenza(_mm512_load_si512(cuadro + 2 * k * paso),
                 _mm512_load_si512(cuadro + (2 * k + 1) * paso), bajas[k], altas[k]);
        for (int k = pares; k < 16; k++) bajas[k] = altas[k] = _mm512_setzero_si512();
        traspone_16x16(bajas);
        traspone_16x16(altas);
        for (int k = 0; k < 16; k++) {
          _mm512_store_si512(salida + (32 * j + k) * lado + 32 * m, bajas[k]);
          _mm512_store_si512(salida + (32 * j + 16 + k) * lado + 32 * m, altas[k]);
        }
      }
  }
  // Dónde empieza la fila i de una triangular por bloques
  EN_LINEA size_t tri_fila(int i) {
    int m = i >> 5;
    return tri_ini(m) + (size_t)(i & 31) * 32 * (m + 1);
  }
  // Atención de un dibujo de n fichas, desde la ficha `inicio`: para cada cabeza,
  //   afinidad = consulta·claveᵀ
  //   pesos = softmax(temp · afinidad / raíz(32)); cada ficha se mira a sí misma y a las previas
  //   salida = pesos·valor
  void aten_ida(int capa, int inicio, int n, float temp, bf* pesos, float* salida) {
    const int lado = (n + 31) & ~31, bloques = (n + 15) >> 4;
    const v16 escala = repite16(temp * INV_RAIZ_CABEZA);
    const size_t tam_tri = tri_ini(lado / 32);
    for (int cabeza = 0; cabeza < NUM_CABEZAS; cabeza++, pesos += tam_tri) {
      producto_causal(consulta[capa] + (size_t)inicio * ANCHO + 32 * cabeza,
                      clave[capa] + (size_t)inicio * ANCHO + 32 * cabeza, bloques);
      for (int i = 0; i < n; i++) {
        const float* afinidad = producto + i * PASO_PRODUCTO;
        const int n_vec = i / 16 + 1;                    // vectores que ocupan las fichas 0..i
        const __mmask16 hasta_i = (2u << (i & 15)) - 1;  // las que valen del último
        // p: la fila i de los pesos, en vectores de 16, y uno a cero detrás, porque se escriben
        // de dos en dos
        v16 p[8], maximo = repite16(-1e30f), suma = cero16();
        for (int v = 0; v < n_vec - 1; v++) {
          p[v] = _mm512_mul_ps(lee16(afinidad + 16 * v), escala);
          maximo = _mm512_max_ps(maximo, p[v]);
        }
        p[n_vec - 1] = _mm512_mul_ps(lee16(afinidad + 16 * (n_vec - 1)), escala);
        maximo = _mm512_mask_max_ps(maximo, hasta_i, maximo, p[n_vec - 1]);
        maximo = repite16(_mm512_reduce_max_ps(maximo));
        for (int v = 0; v < n_vec; v++) {
          p[v] = exp16(_mm512_sub_ps(p[v], maximo));
          if (v == n_vec - 1) p[v] = _mm512_maskz_mov_ps(hasta_i, p[v]);
          suma = _mm512_add_ps(suma, p[v]);
        }
        const v16 inv_suma = repite16(1.f / suma16(suma));
        p[n_vec] = cero16();
        bf* fila = pesos + tri_fila(i);
        for (int v = 0; v < n_vec; v += 2)
          escribe32_bf(fila + 16 * v, _mm512_mul_ps(p[v], inv_suma),
                       _mm512_mul_ps(p[v + 1], inv_suma));
      }
      if (n & 1) memset(pesos + tri_fila(n), 0, 2 * lado);
      producto_triangular<true>(pesos, n, lado, valor_trenz + (size_t)inicio * ANCHO + 64 * cabeza,
                                salida + 32 * cabeza);
    }
  }
  // Vuelta de aten_ida: de d_sal_aten saca d_qkv, y suma a d_temp la derivada de la temperatura
  void aten_vuelta(int capa, int inicio, int n, float temp, const bf* pesos, float& d_temp) {
    const int lado = (n + 31) & ~31, bloques = (n + 15) >> 4;
    const size_t tam_tri = tri_ini(lado / 32);
    for (int cabeza = 0; cabeza < NUM_CABEZAS; cabeza++, pesos += tam_tri) {
      // d_pesos = d_sal_aten·valorᵀ
      producto_causal(d_sal_aten + (size_t)inicio * ANCHO + 32 * cabeza,
                      valor[capa] + (size_t)inicio * ANCHO + 32 * cabeza, bloques);
      // vuelta del softmax: d_afinidad = p·(d - media de d según p)/raíz(32), con p y d una fila
      // de pesos y de d_pesos. La temperatura entra más abajo, en `factor`
      for (int i = 0; i < n; i++) {
        const float* d_pesos = producto + i * PASO_PRODUCTO;
        const int n_vec = i / 16 + 1;
        v16 p[8], d[8], suma_pd = cero16(), suma_p = cero16();
        const size_t fila = tri_fila(i);
        for (int v = 0; v < n_vec; v++) {
          p[v] = lee16_bf(pesos + fila + 16 * v);
          d[v] = lee16(d_pesos + 16 * v);
          suma_pd = _mm512_fmadd_ps(p[v], d[v], suma_pd);
          suma_p = _mm512_add_ps(suma_p, p[v]);
        }
        const v16 media = repite16(suma16(suma_pd) / suma16(suma_p));
        const v16 escala = repite16(INV_RAIZ_CABEZA);
        for (int v = 0; v < n_vec; v++)
          d[v] = _mm512_mul_ps(_mm512_mul_ps(p[v], escala), _mm512_sub_ps(d[v], media));
        d[n_vec] = cero16();
        for (int v = 0; v < n_vec; v += 2) escribe32_bf(d_afinidad + fila + 16 * v, d[v], d[v + 1]);
      }
      if (n & 1) memset(d_afinidad + tri_fila(n), 0, 2 * lado);
      // d_consulta = d_afinidad·clave;  d_clave = d_afinidadᵀ·consulta;
      // d_valor = pesosᵀ·d_sal_aten
      traspone_tri(pesos, n, lado, pesos_tras);
      traspone_tri(d_afinidad, n, lado, d_afinidad_tras);
      const size_t desde = (size_t)inicio * ANCHO + 64 * cabeza;
      producto_triangular<true>(d_afinidad, n, lado, clave_trenz + desde, d_consulta + 32 * cabeza);
      producto_triangular<false>(d_afinidad_tras, n, lado, consulta_trenz + desde,
                                 d_clave + 32 * cabeza);
      producto_triangular<false>(pesos_tras, n, lado, d_sal_aten_trenz + desde,
                                 d_valor + 32 * cabeza);
    }
    // consulta y clave: vuelta de la normalización y giro al revés. La temperatura multiplica a
    // consulta·clave, así que su derivada es la suma de consulta·d_consulta
    v16 suma_temp = cero16();
    for (int i = 0; i < n; i++) {
      size_t ficha = inicio + i;
      const v16 giro_c = lee16(FIJOS.giro_cos[i]), giro_s = lee16(FIJOS.giro_sen[i]);
      bf* d_salida = d_qkv + ficha * ANCHO_QKV;
      const float* escala = escala_qk[capa] + ficha * 2 * NUM_CABEZAS;
      for (int cabeza = 0; cabeza < NUM_CABEZAS; cabeza++)
        for (int es_clave = 0; es_clave < 2; es_clave++) {
          const bf* vec = (es_clave ? clave[capa] : consulta[capa]) + ficha * ANCHO + 32 * cabeza;
          const float* d = (es_clave ? d_clave : d_consulta) + i * ANCHO + 32 * cabeza;
          v16 vec0 = lee16_bf(vec), vec1 = lee16_bf(vec + 16);  // las dos mitades del vector
          v16 d0 = lee16(d), d1 = lee16(d + 16);
          v16 media = _mm512_fmadd_ps(vec0, d0, _mm512_mul_ps(vec1, d1));
          if (!es_clave) suma_temp = _mm512_add_ps(suma_temp, media);
          media = repite16(suma16(media) * (1.f / ANCHO_CABEZA));
          v16 factor = repite16(temp * escala[es_clave * NUM_CABEZAS + cabeza]);
          d0 = _mm512_mul_ps(_mm512_fnmadd_ps(vec0, media, d0), factor);
          d1 = _mm512_mul_ps(_mm512_fnmadd_ps(vec1, media, d1), factor);
          escribe32_bf(d_salida + es_clave * ANCHO + 32 * cabeza,
                       _mm512_fmadd_ps(d0, giro_c, _mm512_mul_ps(d1, giro_s)),
                       _mm512_fmsub_ps(d1, giro_c, _mm512_mul_ps(d0, giro_s)));
        }
      floats_a_bf(d_valor + i * ANCHO, d_salida + 2 * ANCHO, ANCHO);
    }
    d_temp += suma16(suma_temp);
  }

  // ===== entrada =====
  // Reparte el sitio entre los n dibujos del puñado: cada uno, desde una ficha par
  void coloca(const Dibujo* const* lista, int n) {
    n_dibujos = n;
    dib_inicio.resize(n);
    dib_fichas.resize(n);
    dib_clase.resize(n);
    dib_sabe_desde.resize(n);
    dib_aten.resize(n);
    dibujos.assign(lista, lista + n);
    int fichas = 0;    // lo repartido hasta ahora: fichas
    size_t pesos = 0;  // y pesos de atención
    for (int i = 0; i < n; i++) {
      int suyas = lista[i]->n_fichas, lado = (suyas + 31) & ~31;
      dib_inicio[i] = fichas;
      dib_fichas[i] = suyas;
      dib_clase[i] = lista[i]->clase;
      dib_sabe_desde[i] = std::min(lista[i]->sabe_desde, suyas);
      dib_aten[i] = pesos;
      fichas += (suyas + 1) & ~1;
      pesos += NUM_CABEZAS * tri_ini(lado / 32);
    }
    n_fichas = (fichas + 31) & ~31;
    if (n_fichas + 32 > capacidad || pesos > (size_t)capacidad * PESOS_POR_FICHA * NUM_CABEZAS) {
      fprintf(stderr, "puñado demasiado grande\n");
      exit(1);
    }
  }
  // De los dibujos al flujo de entrada: rasgos·Wᵀ más los vectores de pluma, clase y nota
  void entra(const Paquetes& paquetes, const float* pesos) {
    EMPIEZA_CRONO;
    const float* emb_pluma =
        pesos + TABLA.tensores[TABLA.entrada].inicio + (size_t)NUM_RASGOS * ANCHO;
    const float* emb_clase = pesos + TABLA.tensores[TABLA.emb_clase].inicio;
    const float* emb_nota = pesos + TABLA.tensores[TABLA.emb_nota].inicio;
    int siguiente = 0;  // primera ficha sin rellenar
    auto vacia = [&](int ficha) {
      memset(rasgos + (size_t)ficha * NUM_RASGOS, 0, NUM_RASGOS * 2);
      posicion[ficha] = 0;
    };
    for (int i = 0; i < n_dibujos; i++) {
      const Dibujo& d = *dibujos[i];
      siguiente = dib_inicio[i];
      for (int k = 0; k < d.n_fichas; k++) {
        int ficha = siguiente + k;
        bf* fila = rasgos + (size_t)ficha * NUM_RASGOS;
        posicion[ficha] = k;
        pluma[ficha] = d.pluma[k];
        if (d.pluma[k] == 2) {
          memset(fila, 0, NUM_RASGOS * 2);
          continue;
        }
        // dónde está, cuánto se ha movido (×4) y cuánto se ha alejado del principio del trazo
        float x = d.xy[k][0], y = d.xy[k][1];
        float x_ant = k ? d.xy[k - 1][0] : x, y_ant = k ? d.xy[k - 1][1] : y;
        float medidas[6] = {x,
                            y,
                            (x - x_ant) * 4,
                            (y - y_ant) * 4,
                            x - d.inicio_trazo[k][0],
                            y - d.inicio_trazo[k][1]};
        rasgos_ficha(medidas, fila);
      }
      siguiente += d.n_fichas;
      if (d.n_fichas & 1) vacia(siguiente++);
    }
    for (int ficha = siguiente; ficha < n_fichas; ficha++) vacia(ficha);
    mm(rasgos, NUM_RASGOS, paquetes.matriz[TABLA.entrada].ida, NUM_RASGOS * 16, flujo, ANCHO,
       n_fichas, NUM_RASGOS, ANCHO, false);
    for (int i = 0; i < n_dibujos; i++)
      for (int k = 0; k < dib_fichas[i]; k++) {
        float* fila = flujo + (size_t)(dib_inicio[i] + k) * ANCHO;
        const float* de_pluma = emb_pluma + pluma[dib_inicio[i] + k] * ANCHO;
        const float* de_clase = emb_clase + dib_clase[i] * ANCHO;
        const float* de_nota = emb_nota + dibujos[i]->nota * ANCHO;
        bool con_clase = k >= dib_sabe_desde[i], con_nota = con_clase && dibujos[i]->nota;
        const v16 escala = repite16(ESCALA_ENTRADA);
        for (int j = 0; j < ANCHO; j += 16) {
          v16 v = _mm512_fmadd_ps(lee16(de_pluma + j), escala, lee16(fila + j));
          if (con_clase) v = _mm512_add_ps(v, lee16(de_clase + j));
          if (con_nota) v = _mm512_add_ps(v, lee16(de_nota + j));
          escribe16(fila + j, v);
        }
      }
    APUNTA_CRONO(TRAMO_ENTRA);
  }

  // ===== ida por las capas =====
  // Deja en `estado` lo que leen las cabezas, y el flujo final normalizado
  void capas(const Paquetes& paquetes, const float* pesos) {
    for (int capa = 0; capa < CAPAS; capa++) {
      const float* ganancia_aten = pesos + TABLA.tensores[TABLA.norma_aten[capa]].inicio;
      const float* ganancia_densa = pesos + TABLA.tensores[TABLA.norma_densa[capa]].inicio;
      const float temp = pesos[TABLA.tensores[TABLA.temperatura[capa]].inicio];
      // consulta, clave y valor, de 32 en 32 fichas; r es la fila dentro de esas 32
      for (int primera = 0; primera < n_fichas; primera += 32) {
        EMPIEZA_CRONO;
        for (int r = 0; r < 32; r++)
          norma_ida(flujo + (size_t)(primera + r) * ANCHO,
                    normal_aten[capa] + (size_t)(primera + r) * ANCHO,
                    escala_aten[capa][primera + r], ganancia_aten, bf0 + r * ANCHO);
        APUNTA_CRONO(TRAMO_NORMA_ATEN);
        mm(bf0, ANCHO, paquetes.matriz[TABLA.qkv[capa]].ida, ANCHO * 16, tmp0, ANCHO_QKV, 32, ANCHO,
           ANCHO_QKV, false);
        APUNTA_CRONO(TRAMO_PRODUCTO_QKV);
        // consulta y clave de cada cabeza se normalizan y se giran según la posición (RoPE)
        for (int r = 0; r < 32; r++) {
          const size_t ficha = primera + r;
          const float* fila_qkv = tmp0 + r * ANCHO_QKV;
          float* escala = escala_qk[capa] + ficha * 2 * NUM_CABEZAS;
          const v16 giro_c = lee16(FIJOS.giro_cos[posicion[ficha]]);
          const v16 giro_s = lee16(FIJOS.giro_sen[posicion[ficha]]);
          for (int es_clave = 0; es_clave < 2; es_clave++)
            for (int cabeza = 0; cabeza < NUM_CABEZAS; cabeza++) {
              const float* vec = fila_qkv + es_clave * ANCHO + 32 * cabeza;
              bf* salida = (es_clave ? clave[capa] : consulta[capa]) + ficha * ANCHO + 32 * cabeza;
              escala[es_clave * NUM_CABEZAS + cabeza] =
                  normaliza_y_gira(vec, giro_c, giro_s, salida);
            }
          floats_a_bf(fila_qkv + 2 * ANCHO, valor[capa] + ficha * ANCHO, ANCHO);
        }
        for (int r = 0; r < 32; r += 2)
          trenza_dos_filas(valor[capa] + (size_t)(primera + r) * ANCHO,
                           valor_trenz + (size_t)(primera + r) * ANCHO);
        APUNTA_CRONO(TRAMO_GIRO_QKV);
      }
      // atención, dibujo a dibujo; las fichas de relleno salen a cero
      for (int i = 0; i < n_dibujos; i++) {
        aten_ida(capa, dib_inicio[i], dib_fichas[i], temp, pesos_aten[capa] + dib_aten[i], tmp1);
        for (int k = 0; k < dib_fichas[i]; k++)
          floats_a_bf(tmp1 + k * ANCHO, sal_aten[capa] + (size_t)(dib_inicio[i] + k) * ANCHO,
                      ANCHO);
        if (dib_fichas[i] & 1)
          memset(sal_aten[capa] + (size_t)(dib_inicio[i] + dib_fichas[i]) * ANCHO, 0, ANCHO * 2);
      }
      {
        int usadas =
            n_dibujos ? dib_inicio[n_dibujos - 1] + ((dib_fichas[n_dibujos - 1] + 1) & ~1) : 0;
        if (usadas < n_fichas)
          memset(sal_aten[capa] + (size_t)usadas * ANCHO, 0,
                 (size_t)(n_fichas - usadas) * ANCHO * 2);
      }
      APUNTA_CRONO(TRAMO_ATENCION);
      // salida de la atención, y capa densa: flujo += densa_baja·relu(densa_sube·norma(flujo))²
      for (int primera = 0; primera < n_fichas; primera += 32) {
        float* filas = flujo + (size_t)primera * ANCHO;
        mm(sal_aten[capa] + (size_t)primera * ANCHO, ANCHO,
           paquetes.matriz[TABLA.aten_salida[capa]].ida, ANCHO * 16, filas, ANCHO, 32, ANCHO, ANCHO,
           true);
        for (int r = 0; r < 32; r++)
          norma_ida(filas + r * ANCHO, normal_densa[capa] + (size_t)(primera + r) * ANCHO,
                    escala_densa[capa][primera + r], ganancia_densa, bf0 + r * ANCHO);
        mm(bf0, ANCHO, paquetes.matriz[TABLA.densa_sube[capa]].ida, ANCHO * 16, tmp0, ANCHO_DENSA,
           32, ANCHO, ANCHO_DENSA, false);
        bf* relu_filas = relu[capa] + (size_t)primera * ANCHO_DENSA;
        for (int j = 0; j < 32 * ANCHO_DENSA; j += 32) {
          v16 a0 = _mm512_max_ps(lee16(tmp0 + j), cero16());
          v16 a1 = _mm512_max_ps(lee16(tmp0 + j + 16), cero16());
          __m512i redondeado = (__m512i)_mm512_cvtne2ps_pbh(a1, a0);
          _mm512_store_si512(relu_filas + j, redondeado);
          a0 = lee16_bf(relu_filas + j);
          a1 = lee16_bf(relu_filas + j + 16);
          escribe32_bf(bf1 + j, _mm512_mul_ps(a0, a0), _mm512_mul_ps(a1, a1));
        }
        mm(bf1, ANCHO_DENSA, paquetes.matriz[TABLA.densa_baja[capa]].ida, ANCHO_DENSA * 16, filas,
           ANCHO, 32, ANCHO_DENSA, ANCHO, true);
      }
      APUNTA_CRONO(TRAMO_SALIDA_Y_DENSA);
    }
    // última normalización
    const float* ganancia = pesos + TABLA.tensores[TABLA.norma_final].inicio;
    for (int ficha = 0; ficha < n_fichas; ficha++) {
      float *fila = flujo + (size_t)ficha * ANCHO, *sal = estado + (size_t)ficha * ANCHO;
      v16 suma = cero16();
      for (int j = 0; j < ANCHO; j += 16)
        suma = _mm512_fmadd_ps(lee16(fila + j), lee16(fila + j), suma);
      escala_final[ficha] = 1.f / sqrtf(suma16(suma) * (1.f / ANCHO) + 1e-6f);
      for (int j = 0; j < ANCHO; j += 16) {
        v16 normal = _mm512_mul_ps(lee16(fila + j), repite16(escala_final[ficha]));
        escribe16(fila + j, normal);
        escribe16(sal + j, _mm512_mul_ps(normal, lee16(ganancia + j)));
      }
    }  // el flujo queda normalizado
  }

  // ===== cabezas y pérdida =====
  // Freno de lo practicado con premio: una decisión deja de empujar en cuanto ya es un 25 % más
  // probable que cuando se tomó, si era de las que hay que repetir, o un 25 % menos, si era de las
  // que hay que evitar. Sin él, el castigo no tiene fondo. Las demás empujan, como en PPO, por lo
  // que se ha multiplicado su probabilidad, aquí con 2 de tope. Devuelve el peso ya cambiado
  static constexpr float MARGEN_FRENO = .25f;
  static float frena(float peso, float log_prob, float log_prob_antes, Perdidas& cuentas) {
    const float razon = expf(std::min(log_prob - log_prob_antes, 1.f));
    cuentas.decisiones++;
    if ((peso > 0 && razon > 1 + MARGEN_FRENO) || (peso < 0 && razon < 1 - MARGEN_FRENO)) {
      cuentas.frenadas++;
      return 0;
    }
    return peso * std::min(razon, 2.f);
  }
  // Entropía cruzada de 256 opciones; logits pasa a ser escala·(p - objetivo). En `acierta`, si
  // se pide, dice si la opción más probable era la buena. Lo practicado trae además su temperatura
  // y, si hay freno, la log-probabilidad de antes y dónde llevar la cuenta
  EN_LINEA float entropia_cruzada(float* logits, int objetivo, float escala,
                                  bool* acierta = nullptr, float inv_temperatura = 1,
                                  const float* log_prob_antes = nullptr,
                                  Perdidas* cuentas = nullptr) {
    if (inv_temperatura != 1)
      for (int j = 0; j < 256; j += 16)
        escribe16(logits + j, _mm512_mul_ps(lee16(logits + j), repite16(inv_temperatura)));
    v16 maximo_v = lee16(logits);
    for (int j = 16; j < 256; j += 16) maximo_v = _mm512_max_ps(maximo_v, lee16(logits + j));
    const float maximo = _mm512_reduce_max_ps(maximo_v);
    maximo_v = repite16(maximo);
    if (acierta) {
      *acierta = false;
      for (int j = 0; j < 256; j += 16) {
        int iguales = _mm512_cmpeq_ps_mask(lee16(logits + j), maximo_v);
        if (iguales) {
          *acierta = j + __builtin_ctz(iguales) == objetivo;
          break;
        }
      }
    }
    const float logit_objetivo = logits[objetivo];
    v16 suma_v = cero16();
    for (int j = 0; j < 256; j += 16) {
      v16 e = exp16(_mm512_sub_ps(lee16(logits + j), maximo_v));
      suma_v = _mm512_add_ps(suma_v, e);
      escribe16(logits + j, e);
    }
    const float suma = suma16(suma_v);
    if (log_prob_antes)
      escala = frena(escala, logit_objetivo - maximo - logf(suma), *log_prob_antes, *cuentas);
    v16 factor = repite16(escala / suma);
    for (int j = 0; j < 256; j += 16)
      escribe16(logits + j, _mm512_mul_ps(lee16(logits + j), factor));
    logits[objetivo] -= escala;
    return logf(suma) + maximo - logit_objetivo;
  }
  // logits += sesgo_abs + (rel + sesgo_rel) desplazada por la posición actual (con los extremos
  // repetidos). Las cabezas relativas puntúan desplazamientos: el píxel i, visto desde `actual`,
  // es la opción i - actual + 128, y si cae fuera de 0..256 usa la del extremo. De los 16 píxeles
  // que empiezan en la opción k, las máscaras dicen cuáles se salen por abajo, cuáles por
  // arriba y cuáles caen dentro
  EN_LINEA void suma_relativa(float* logits, const float* sesgo_abs, const float* rel,
                              const float* sesgo_rel, int actual) {
    const v16 extremo_abajo = repite16(rel[0] + sesgo_rel[0]);
    const v16 extremo_arriba = repite16(rel[256] + sesgo_rel[256]);
    for (int i = 0; i < 256; i += 16) {
      int k = i - actual + 128;
      __mmask16 abajo = k < 0 ? (k <= -16 ? 0xffff : (1u << -k) - 1) : 0;
      __mmask16 arriba = k > 241 ? (k > 256 ? 0xffff : (uint16_t)(0xffffu << (257 - k))) : 0;
      __mmask16 dentro = ~(abajo | arriba);
      v16 v = _mm512_maskz_loadu_ps(dentro, rel + k);
      v = _mm512_add_ps(v, _mm512_maskz_loadu_ps(dentro, sesgo_rel + k));
      v = _mm512_mask_mov_ps(v, abajo, extremo_abajo);
      v = _mm512_mask_mov_ps(v, arriba, extremo_arriba);
      escribe16(logits + i,
                _mm512_add_ps(v, _mm512_add_ps(lee16(logits + i), lee16(sesgo_abs + i))));
    }
  }
  // Su vuelta: reparte d_logits entre los sesgos y la cabeza relativa (d_rel se rehace entera)
  EN_LINEA void reparte_relativa(const float* d_logits, float* g_sesgo_abs, float* d_rel,
                                 float* g_sesgo_rel, int actual) {
    for (int i = 0; i < ANCHO_RELATIVA; i += 16) escribe16(d_rel + i, cero16());
    v16 suma_abajo = cero16(), suma_arriba = cero16();
    for (int i = 0; i < 256; i += 16) {
      int k = i - actual + 128;
      __mmask16 abajo = k < 0 ? (k <= -16 ? 0xffff : (1u << -k) - 1) : 0;
      __mmask16 arriba = k > 241 ? (k > 256 ? 0xffff : (uint16_t)(0xffffu << (257 - k))) : 0;
      __mmask16 dentro = ~(abajo | arriba);
      v16 v = lee16(d_logits + i);
      escribe16(g_sesgo_abs + i, _mm512_add_ps(lee16(g_sesgo_abs + i), v));
      _mm512_mask_storeu_ps(d_rel + k, dentro, v);
      suma_abajo = _mm512_mask_add_ps(suma_abajo, abajo, suma_abajo, v);
      suma_arriba = _mm512_mask_add_ps(suma_arriba, arriba, suma_arriba, v);
    }
    d_rel[0] += suma16(suma_abajo);
    d_rel[256] += suma16(suma_arriba);
    for (int i = 0; i < ANCHO_RELATIVA; i += 16)
      escribe16(g_sesgo_rel + i, _mm512_add_ps(lee16(g_sesgo_rel + i), lee16(d_rel + i)));
  }
  // Suma las pérdidas en `perdidas` y, si atras, deja en d_flujo la derivada respecto a la entrada
  // de la última normalización y suma los gradientes de las cabezas. De todo el lote, no solo de
  // este hilo: n_cuentan, las fichas que cuentan en la pérdida, y n_adivinan, las de ellas que
  // adivinan la clase
  void cabezas(const Paquetes& paquetes, const float* pesos, double n_cuentan, double n_adivinan,
               bool atras) {
    auto peso = [&](int i) { return pesos + TABLA.tensores[i].inicio; };
    auto grad_de = [&](int i) { return grad + TABLA.tensores[i].inicio; };
    const float escala = float(1 / n_cuentan);
    const float escala_clase = n_adivinan > 0 ? float(.25 / n_adivinan) : 0;
    int n_xy = 0, n_clase = 0;  // fichas de este hilo que adivinan x e y, y las que la clase
    EMPIEZA_CRONO;
    // mientras duran las cabezas, d_flujo es la derivada respecto a `estado`
    if (atras) memset(d_flujo, 0, (size_t)n_fichas * ANCHO * 4);

    // --- pluma: 3 opciones. De paso se apunta qué fichas adivinan x e y, y cuáles la clase.
    // est: el estado de la ficha; d_est, su derivada
    const float *peso_pluma = peso(TABLA.pluma_peso), *sesgo_pluma = peso(TABLA.pluma_sesgo);
    float *g_peso_pluma = grad_de(TABLA.pluma_peso), *g_sesgo_pluma = grad_de(TABLA.pluma_sesgo);
    for (int i = 0; i < n_dibujos; i++) {
      const Dibujo& d = *dibujos[i];
      for (int k = d.cuenta_desde; k < dib_fichas[i]; k++) {
        int ficha = dib_inicio[i] + k;
        const float* est = estado + (size_t)ficha * ANCHO;
        float logits[3];
        for (int opcion = 0; opcion < 3; opcion++) {
          v16 suma = cero16();
          for (int j = 0; j < ANCHO; j += 16)
            suma = _mm512_fmadd_ps(lee16(est + j), lee16(peso_pluma + opcion * ANCHO + j), suma);
          logits[opcion] = (suma16(suma) + sesgo_pluma[opcion]) * d.inv_temperatura;
        }
        float maximo = std::max(logits[0], std::max(logits[1], logits[2])), expo[3], suma_e = 0;
        for (int opcion = 0; opcion < 3; opcion++)
          suma_e += expo[opcion] = expf(logits[opcion] - maximo);
        int objetivo = d.obj_pluma[k];
        const float perdida = logf(suma_e) + maximo - logits[objetivo];
        const float peso_ficha =
            d.log_prob_antes ? frena(d.peso, -perdida, d.log_prob_antes[k][0], perdidas) : d.peso;
        perdidas.pluma += perdida;
        if (atras) {
          float* d_est = d_flujo + (size_t)ficha * ANCHO;
          for (int opcion = 0; opcion < 3; opcion++) {
            float d_logit = (expo[opcion] / suma_e - (opcion == objetivo)) * escala * peso_ficha *
                            d.inv_temperatura;
            g_sesgo_pluma[opcion] += d_logit;
            v16 d_logit_v = repite16(d_logit);
            for (int j = 0; j < ANCHO; j += 16) {
              escribe16(d_est + j,
                        _mm512_fmadd_ps(d_logit_v, lee16(peso_pluma + opcion * ANCHO + j),
                                        lee16(d_est + j)));
              escribe16(g_peso_pluma + opcion * ANCHO + j,
                        _mm512_fmadd_ps(d_logit_v, lee16(est + j),
                                        lee16(g_peso_pluma + opcion * ANCHO + j)));
            }
          }
        }
        if (objetivo < 2) {
          fichas_xy[n_xy++] = ficha;
        }
        if (k < dib_sabe_desde[i]) {
          clase_correcta[n_clase] = dib_clase[i];
          fichas_clase[n_clase++] = ficha;
        }
      }
    }

    // --- puntuación: una sola neurona que dice, en cada ficha ya con la clase sabida, qué
    // puntuación sacará el dibujo; la mitad del peso, en la última
    if (n_puntuados > 0) {
      const float *peso_punt = peso(TABLA.punt_peso), sesgo_punt = *peso(TABLA.punt_sesgo);
      float *g_peso_punt = grad_de(TABLA.punt_peso), *g_sesgo_punt = grad_de(TABLA.punt_sesgo);
      const float escala_punt = float(.25 / n_puntuados);
      for (int i = 0; i < n_dibujos; i++) {
        const float puntuacion = dibujos[i]->puntuacion;
        const int n = dib_fichas[i], sabidas = n - dib_sabe_desde[i];
        if (!(puntuacion == puntuacion) || sabidas < 1) continue;  // NAN: no la tiene
        for (int k = dib_sabe_desde[i]; k < n; k++) {
          const int ficha = dib_inicio[i] + k;
          const float* est = estado + (size_t)ficha * ANCHO;
          v16 suma = cero16();
          for (int j = 0; j < ANCHO; j += 16)
            suma = _mm512_fmadd_ps(lee16(est + j), lee16(peso_punt + j), suma);
          const float error = suma16(suma) + sesgo_punt - puntuacion;
          const float parte = .5f / sabidas + (k == n - 1 ? .5f : 0.f);
          perdidas.puntuacion += parte * error * error;
          if (atras) {
            const float d_salida = 2 * parte * error * escala_punt;
            const v16 d_salida_v = repite16(d_salida);
            float* d_est = d_flujo + (size_t)ficha * ANCHO;
            *g_sesgo_punt += d_salida;
            for (int j = 0; j < ANCHO; j += 16) {
              escribe16(g_peso_punt + j,
                        _mm512_fmadd_ps(d_salida_v, lee16(est + j), lee16(g_peso_punt + j)));
              escribe16(d_est + j,
                        _mm512_fmadd_ps(d_salida_v, lee16(peso_punt + j), lee16(d_est + j)));
            }
          }
        }
      }
    }
    APUNTA_CRONO(TRAMO_PLUMA);

    // --- clase, en tandas de TANDA fichas y, dentro, bloques de 32; r es la fila en el bloque.
    // bf0: estado de cada ficha; bf1: derivada de sus logits. en_tanda: fichas de la tanda;
    // filas_tanda, con relleno hasta múltiplo de 32
    for (int tanda = 0; tanda < n_clase; tanda += TANDA) {
      int en_tanda = std::min(TANDA, n_clase - tanda), filas_tanda = (en_tanda + 31) & ~31;
      float* g_sesgo = grad_de(TABLA.clase_sesgo);
      for (int bloque = 0; bloque < filas_tanda; bloque += 32) {
        for (int r = 0; r < 32; r++)
          if (bloque + r < en_tanda)
            floats_a_bf(estado + (size_t)fichas_clase[tanda + bloque + r] * ANCHO,
                        bf0 + (bloque + r) * ANCHO, ANCHO);
          else
            memset(bf0 + (bloque + r) * ANCHO, 0, ANCHO * 2);
        mm(bf0 + bloque * ANCHO, ANCHO, paquetes.matriz[TABLA.clase_peso].ida, ANCHO * 16, tmp0,
           NUM_CLASES, 32, ANCHO, NUM_CLASES, false);
        for (int r = 0; r < 32; r++) {
          float* logits = tmp0 + r * NUM_CLASES;
          if (bloque + r >= en_tanda) {
            memset(bf1 + (bloque + r) * NUM_CLASES, 0, NUM_CLASES * 2);
            continue;
          }
          const float* sesgo = peso(TABLA.clase_sesgo);
          for (int j = 0; j < NUM_CLASES; j += 16)
            escribe16(logits + j, _mm512_add_ps(lee16(logits + j), lee16(sesgo + j)));
          bool acierta;
          perdidas.clase +=
              entropia_cruzada(logits, clase_correcta[tanda + bloque + r], escala_clase, &acierta);
          perdidas.aciertos += acierta;
          if (atras) {
            for (int j = 0; j < NUM_CLASES; j += 16)
              escribe16(g_sesgo + j, _mm512_add_ps(lee16(g_sesgo + j), lee16(logits + j)));
            floats_a_bf(logits, bf1 + (bloque + r) * NUM_CLASES, NUM_CLASES);
          }
        }
        if (!atras) continue;
        mm(bf1 + bloque * NUM_CLASES, NUM_CLASES, paquetes.matriz[TABLA.clase_peso].vuelta,
           NUM_CLASES * 16, tmp1, ANCHO, 32, NUM_CLASES, ANCHO, false);
        for (int r = 0; r < 32 && bloque + r < en_tanda; r++) {
          float* d_est = d_flujo + (size_t)fichas_clase[tanda + bloque + r] * ANCHO;
          for (int j = 0; j < ANCHO; j += 16)
            escribe16(d_est + j, _mm512_add_ps(lee16(d_est + j), lee16(tmp1 + r * ANCHO + j)));
        }
      }
      if (atras)
        acumula_grad(bf0, ANCHO, en_paneles(bf1, NUM_CLASES, filas_tanda), NUM_CLASES, filas_tanda,
                     grad_de(TABLA.clase_peso));
    }
    APUNTA_CRONO(TRAMO_CLASE);

    // --- x y luego y. La cabeza de x lee estado_x = estado + emb_pluma[lo que hará la pluma]; la
    // de y, estado_y = estado_x + mezcla_xy·relu(estado_x + emb_x[la x buena])
    const float* emb_pluma = peso(TABLA.emb_pluma);
    // trozos de tmp1 y tmp0, de 32 filas cada uno
    float *estado_x = tmp1, *estado_y = tmp1 + 32 * ANCHO, *d_estado = tmp1 + 64 * ANCHO,
          *d_mezcla = tmp1 + 96 * ANCHO, *logits_rel = tmp0 + 32 * NUM_PIXELES;
    alignas(64) float d_rel[ANCHO_RELATIVA + 16];
    // de cada ficha del bloque: el punto que hay que adivinar, el actual y qué hará la pluma
    int obj_x[32], obj_y[32], actual_x[32], actual_y[32], obj_pluma[32];
    // y de su dibujo: cuánto empuja, a qué temperatura y lo probable que era cada decisión
    float escala_xy[32], inv_temperatura[32];
    const float* log_prob_antes[32];
    for (int tanda = 0; tanda < n_xy; tanda += TANDA) {
      int en_tanda = std::min(TANDA, n_xy - tanda), filas_tanda = (en_tanda + 31) & ~31;
      for (int bloque = 0; bloque < filas_tanda; bloque += 32) {
        const int en_bloque = std::min(32, en_tanda - bloque);
        bf *estado_x_bf = bf0 + bloque * ANCHO, *d_abs_x = bf1 + bloque * NUM_PIXELES,
           *d_rel_x = bf2 + bloque * ANCHO_RELATIVA, *interior = bf3 + bloque * ANCHO,
           *estado_y_bf = bf4 + bloque * ANCHO, *d_abs_y = bf5 + bloque * NUM_PIXELES,
           *d_rel_y = bf6 + bloque * ANCHO_RELATIVA, *d_estado_y = d_sal_aten + bloque * ANCHO;
        for (int r = 0; r < 32; r++) {
          if (r >= en_bloque) {
            memset(estado_x + r * ANCHO, 0, ANCHO * 4);
            continue;
          }
          int ficha = fichas_xy[tanda + bloque + r];
          int i = (int)(std::upper_bound(dib_inicio.begin(), dib_inicio.end(), ficha) -
                        dib_inicio.begin()) -
                  1;
          int k = ficha - dib_inicio[i];
          const Dibujo& d = *dibujos[i];
          obj_pluma[r] = d.obj_pluma[k];
          obj_x[r] = d.obj_xy[k][0];
          obj_y[r] = d.obj_xy[k][1];
          actual_x[r] = std::clamp((int)d.xy[k][0], 0, 255);
          actual_y[r] = std::clamp((int)d.xy[k][1], 0, 255);
          escala_xy[r] = escala * d.peso * d.inv_temperatura;
          inv_temperatura[r] = d.inv_temperatura;
          log_prob_antes[r] = d.log_prob_antes ? d.log_prob_antes[k] : nullptr;
          const float* est = estado + (size_t)ficha * ANCHO;
          const float* de_pluma = emb_pluma + obj_pluma[r] * ANCHO;
          for (int j = 0; j < ANCHO; j += 16)
            escribe16(estado_x + r * ANCHO + j, _mm512_add_ps(lee16(est + j), lee16(de_pluma + j)));
        }
        // Una coordenada del bloque: logits absolutos más relativos y, de vuelta, sus derivadas en
        // bf16 (d_abs y d_relativa) y los gradientes de los sesgos. Los índices son de TABLA.
        // decision: 1 para x y 2 para y, su puesto en Dibujo::log_prob_antes
        auto coordenada = [&](const bf* estado_bf, int abs_peso, int abs_sesgo, int rel_peso,
                              int rel_sesgo, int decision, const int* objetivo, const int* actual,
                              double& perdida, bf* d_abs, bf* d_relativa) {
          mm(estado_bf, ANCHO, paquetes.matriz[abs_peso].ida, ANCHO * 16, tmp0, NUM_PIXELES, 32,
             ANCHO, NUM_PIXELES, false);
          mm(estado_bf, ANCHO, paquetes.matriz[rel_peso].ida, ANCHO * 16, logits_rel,
             ANCHO_RELATIVA, 32, ANCHO, ANCHO_RELATIVA, false);
          for (int r = 0; r < 32; r++) {
            if (r >= en_bloque) {
              if (atras) {
                memset(d_abs + r * NUM_PIXELES, 0, NUM_PIXELES * 2);
                memset(d_relativa + r * ANCHO_RELATIVA, 0, ANCHO_RELATIVA * 2);
              }
              continue;
            }
            float* logits = tmp0 + r * NUM_PIXELES;
            suma_relativa(logits, peso(abs_sesgo), logits_rel + r * ANCHO_RELATIVA, peso(rel_sesgo),
                          actual[r]);
            perdida += entropia_cruzada(
                logits, objetivo[r], escala_xy[r], nullptr, inv_temperatura[r],
                log_prob_antes[r] ? log_prob_antes[r] + decision : nullptr, &perdidas);
            if (atras) {
              reparte_relativa(logits, grad_de(abs_sesgo), d_rel, grad_de(rel_sesgo), actual[r]);
              floats_a_bf(logits, d_abs + r * NUM_PIXELES, NUM_PIXELES);
              floats_a_bf(d_rel, d_relativa + r * ANCHO_RELATIVA, ANCHO_RELATIVA);
            }
          }
        };
        floats_a_bf(estado_x, estado_x_bf, 32 * ANCHO);
        coordenada(estado_x_bf, TABLA.x_abs_peso, TABLA.x_abs_sesgo, TABLA.x_rel_peso,
                   TABLA.x_rel_sesgo, 1, obj_x, actual_x, perdidas.x, d_abs_x, d_rel_x);
        for (int r = 0; r < 32; r++) {
          if (r >= en_bloque) {
            memset(interior + r * ANCHO, 0, ANCHO * 2);
            continue;
          }
          const float* de_x = paquetes.tabla_emb_x + obj_x[r] * ANCHO;
          for (int j = 0; j < ANCHO; j += 32)
            escribe32_bf(interior + r * ANCHO + j,
                         _mm512_max_ps(cero16(), _mm512_add_ps(lee16(estado_x + r * ANCHO + j),
                                                               lee16(de_x + j))),
                         _mm512_max_ps(cero16(), _mm512_add_ps(lee16(estado_x + r * ANCHO + j + 16),
                                                               lee16(de_x + j + 16))));
        }
        memcpy(estado_y, estado_x, 32 * ANCHO * 4);
        mm(interior, ANCHO, paquetes.matriz[TABLA.mezcla_xy].ida, ANCHO * 16, estado_y, ANCHO, 32,
           ANCHO, ANCHO, true);
        floats_a_bf(estado_y, estado_y_bf, 32 * ANCHO);
        coordenada(estado_y_bf, TABLA.y_abs_peso, TABLA.y_abs_sesgo, TABLA.y_rel_peso,
                   TABLA.y_rel_sesgo, 2, obj_y, actual_y, perdidas.y, d_abs_y, d_rel_y);
        if (!atras) continue;
        // vuelta: d_estado empieza siendo la de estado_y y acaba siendo la de estado_x
        mm(d_abs_y, NUM_PIXELES, paquetes.matriz[TABLA.y_abs_peso].vuelta, NUM_PIXELES * 16,
           d_estado, ANCHO, 32, NUM_PIXELES, ANCHO, false);
        mm(d_rel_y, ANCHO_RELATIVA, paquetes.matriz[TABLA.y_rel_peso].vuelta, ANCHO_RELATIVA * 16,
           d_estado, ANCHO, 32, ANCHO_RELATIVA, ANCHO, true);
        floats_a_bf(d_estado, d_estado_y, 32 * ANCHO);
        mm(d_estado_y, ANCHO, paquetes.matriz[TABLA.mezcla_xy].vuelta, ANCHO * 16, d_mezcla, ANCHO,
           32, ANCHO, ANCHO, false);
        for (int r = 0; r < en_bloque; r++) {
          float* g_de_x = grad_tabla_x + obj_x[r] * ANCHO;
          for (int j = 0; j < ANCHO; j += 16) {
            __mmask16 pasa_relu =
                _mm512_cmp_ps_mask(lee16_bf(interior + r * ANCHO + j), cero16(), _CMP_GT_OQ);
            v16 v = _mm512_maskz_loadu_ps(pasa_relu, d_mezcla + r * ANCHO + j);
            escribe16(g_de_x + j, _mm512_add_ps(lee16(g_de_x + j), v));
            escribe16(d_estado + r * ANCHO + j, _mm512_add_ps(lee16(d_estado + r * ANCHO + j), v));
          }
        }
        mm(d_abs_x, NUM_PIXELES, paquetes.matriz[TABLA.x_abs_peso].vuelta, NUM_PIXELES * 16,
           d_estado, ANCHO, 32, NUM_PIXELES, ANCHO, true);
        mm(d_rel_x, ANCHO_RELATIVA, paquetes.matriz[TABLA.x_rel_peso].vuelta, ANCHO_RELATIVA * 16,
           d_estado, ANCHO, 32, ANCHO_RELATIVA, ANCHO, true);
        for (int r = 0; r < en_bloque; r++) {
          float* g_de_pluma = grad_de(TABLA.emb_pluma) + obj_pluma[r] * ANCHO;
          float* d_est = d_flujo + (size_t)fichas_xy[tanda + bloque + r] * ANCHO;
          for (int j = 0; j < ANCHO; j += 16) {
            v16 v = lee16(d_estado + r * ANCHO + j);
            escribe16(g_de_pluma + j, _mm512_add_ps(lee16(g_de_pluma + j), v));
            escribe16(d_est + j, _mm512_add_ps(lee16(d_est + j), v));
          }
        }
      }
      if (!atras) continue;
      // los gradientes, de la tanda entera: bf0 es estado_x_bf; bf1, d_abs_x; bf2, d_rel_x; bf3,
      // interior; bf4, estado_y_bf; bf5, d_abs_y; bf6, d_rel_y; y d_sal_aten, prestado, d_estado_y
      acumula_grad(bf0, ANCHO, en_paneles(bf1, NUM_PIXELES, filas_tanda), NUM_PIXELES, filas_tanda,
                   grad_de(TABLA.x_abs_peso));
      acumula_grad(bf0, ANCHO, en_paneles(bf2, ANCHO_RELATIVA, filas_tanda), ANCHO_RELATIVA,
                   filas_tanda, grad_de(TABLA.x_rel_peso), false);
      acumula_grad(bf4, ANCHO, en_paneles(bf5, NUM_PIXELES, filas_tanda), NUM_PIXELES, filas_tanda,
                   grad_de(TABLA.y_abs_peso));
      acumula_grad(bf4, ANCHO, en_paneles(bf6, ANCHO_RELATIVA, filas_tanda), ANCHO_RELATIVA,
                   filas_tanda, grad_de(TABLA.y_rel_peso), false);
      acumula_grad(d_sal_aten, ANCHO, en_paneles(bf3, ANCHO, filas_tanda), ANCHO, filas_tanda,
                   grad_de(TABLA.mezcla_xy));
    }
    APUNTA_CRONO(TRAMO_XY);
    if (!atras) return;

    // --- gradiente de emb_x a partir de la tabla, y vuelta de la última normalización
    float* g_emb_x = grad_de(TABLA.emb_x);
    for (int k = 0; k < 16; k++)
      for (int j = 0; j < ANCHO; j += 16) {
        v16 suma = lee16(g_emb_x + k * ANCHO + j);
        for (int pixel = 0; pixel < NUM_PIXELES; pixel++)
          suma = _mm512_fmadd_ps(repite16(FIJOS.rasgos_pixel[pixel][k]),
                                 lee16(grad_tabla_x + pixel * ANCHO + j), suma);
        escribe16(g_emb_x + k * ANCHO + j, suma);
      }
    memset(grad_tabla_x, 0, NUM_PIXELES * ANCHO * 4);
    const float* ganancia = peso(TABLA.norma_final);
    float* g_ganancia = grad_de(TABLA.norma_final);
    for (int ficha = 0; ficha < n_fichas; ficha++) {
      float *d = d_flujo + (size_t)ficha * ANCHO, *normal = flujo + (size_t)ficha * ANCHO;
      v16 producto_v = cero16();
      for (int j = 0; j < ANCHO; j += 16) {
        v16 e = _mm512_mul_ps(lee16(d + j), lee16(normal + j));
        escribe16(g_ganancia + j, _mm512_add_ps(lee16(g_ganancia + j), e));
        producto_v = _mm512_fmadd_ps(e, lee16(ganancia + j), producto_v);
      }
      v16 media = repite16(suma16(producto_v) * (1.f / ANCHO));
      v16 escala_v = repite16(escala_final[ficha]);
      for (int j = 0; j < ANCHO; j += 16)
        escribe16(d + j, _mm512_mul_ps(escala_v,
                                       _mm512_fmsub_ps(lee16(d + j), lee16(ganancia + j),
                                                       _mm512_mul_ps(lee16(normal + j), media))));
    }
  }

  // ===== vuelta =====
  // De d_flujo a los gradientes de las capas, de la última a la primera, y de la entrada
  void vuelta(const Paquetes& paquetes, const float* pesos) {
    auto peso = [&](int i) { return pesos + TABLA.tensores[i].inicio; };
    auto grad_de = [&](int i) { return grad + TABLA.tensores[i].inicio; };
    for (int capa = CAPAS - 1; capa >= 0; capa--) {
      const float* ganancia_aten = peso(TABLA.norma_aten[capa]);
      const float* ganancia_densa = peso(TABLA.norma_densa[capa]);
      const float temp = *peso(TABLA.temperatura[capa]);
      EMPIEZA_CRONO;

      // --- capa densa
      // bf0: derivada de su salida; bf2: derivada antes de la relu; bf3: su entrada rehecha
      for (int tanda = 0; tanda < n_fichas; tanda += TANDA) {
        int en_tanda = std::min(TANDA, n_fichas - tanda);
        for (int bloque = 0; bloque < en_tanda; bloque += 32) {
          size_t primera = tanda + bloque;
          floats_a_bf(d_flujo + primera * ANCHO, bf0 + bloque * ANCHO, 32 * ANCHO);
          mm(bf0 + bloque * ANCHO, ANCHO, paquetes.matriz[TABLA.densa_baja[capa]].vuelta,
             ANCHO * 16, tmp0, ANCHO_DENSA, 32, ANCHO, ANCHO_DENSA, false);
          // act=relu² y d_sube=2·relu·d_act: en filas para seguir hacia atrás y trenzados para
          // los gradientes
          for (int r = 0; r < 32; r += 2) {
            const bf* relu_filas = relu[capa] + (primera + r) * ANCHO_DENSA;
            const float* d_act = tmp0 + r * ANCHO_DENSA;
            bf* d_sube_filas = bf2 + r * ANCHO_DENSA;
            const int en_panel = (bloque + r) * 16;  // dónde van estas dos filas en cada panel
            for (int j = 0; j < ANCHO_DENSA; j += 32) {
              __m512i act[2], d_sube[2], baja, alta;
              for (int k = 0; k < 2; k++) {
                v16 a0 = lee16_bf(relu_filas + k * ANCHO_DENSA + j);
                v16 a1 = lee16_bf(relu_filas + k * ANCHO_DENSA + j + 16);
                act[k] = (__m512i)_mm512_cvtne2ps_pbh(_mm512_mul_ps(a1, a1), _mm512_mul_ps(a0, a0));
                d_sube[k] = (__m512i)_mm512_cvtne2ps_pbh(
                    _mm512_mul_ps(_mm512_add_ps(a1, a1), lee16(d_act + k * ANCHO_DENSA + j + 16)),
                    _mm512_mul_ps(_mm512_add_ps(a0, a0), lee16(d_act + k * ANCHO_DENSA + j)));
                _mm512_store_si512(d_sube_filas + k * ANCHO_DENSA + j, d_sube[k]);
              }
              bf* panel_act = paneles_act + (size_t)j * TANDA + en_panel;
              bf* panel_d = paneles_d_densa + (size_t)j * TANDA + en_panel;
              trenza(act[0], act[1], baja, alta);
              _mm512_store_si512(panel_act, baja);
              _mm512_store_si512(panel_act + TANDA * 16, alta);
              trenza(d_sube[0], d_sube[1], baja, alta);
              _mm512_store_si512(panel_d, baja);
              _mm512_store_si512(panel_d + TANDA * 16, alta);
            }
          }
          mm(bf2, ANCHO_DENSA, paquetes.matriz[TABLA.densa_sube[capa]].vuelta, ANCHO_DENSA * 16,
             tmp1, ANCHO, 32, ANCHO_DENSA, ANCHO, false);
          for (int r = 0; r < 32; r++)
            norma_vuelta(normal_densa[capa] + (primera + r) * ANCHO,
                         escala_densa[capa][primera + r], ganancia_densa, tmp1 + r * ANCHO,
                         d_flujo + (primera + r) * ANCHO, grad_de(TABLA.norma_densa[capa]),
                         bf3 + (bloque + r) * ANCHO);
        }
        APUNTA_CRONO(TRAMO_VUELTA_DENSA);
        acumula_grad(bf0, ANCHO, paneles_act, ANCHO_DENSA, en_tanda,
                     grad_de(TABLA.densa_baja[capa]));
        acumula_grad(bf3, ANCHO, paneles_d_densa, ANCHO_DENSA, en_tanda,
                     grad_de(TABLA.densa_sube[capa]));
        APUNTA_CRONO(TRAMO_GRAD_DENSA);
      }

      // --- atención: primero su matriz de salida, y se trenza lo que pide aten_vuelta
      for (int tanda = 0; tanda < n_fichas; tanda += TANDA) {
        int en_tanda = std::min(TANDA, n_fichas - tanda);
        floats_a_bf(d_flujo + (size_t)tanda * ANCHO, bf0, en_tanda * ANCHO);
        for (int bloque = 0; bloque < en_tanda; bloque += 32) {
          size_t primera = tanda + bloque;
          mm(bf0 + bloque * ANCHO, ANCHO, paquetes.matriz[TABLA.aten_salida[capa]].vuelta,
             ANCHO * 16, tmp0, ANCHO, 32, ANCHO, ANCHO, false);
          floats_a_bf(tmp0, d_sal_aten + primera * ANCHO, 32 * ANCHO);
          for (int r = 0; r < 32; r += 2) {
            trenza_dos_filas(d_sal_aten + (primera + r) * ANCHO,
                             d_sal_aten_trenz + (primera + r) * ANCHO);
            trenza_dos_filas(consulta[capa] + (primera + r) * ANCHO,
                             consulta_trenz + (primera + r) * ANCHO);
            trenza_dos_filas(clave[capa] + (primera + r) * ANCHO,
                             clave_trenz + (primera + r) * ANCHO);
          }
        }
        acumula_grad(bf0, ANCHO,
                     en_paneles(sal_aten[capa] + (size_t)tanda * ANCHO, ANCHO, en_tanda), ANCHO,
                     en_tanda, grad_de(TABLA.aten_salida[capa]));
      }
      APUNTA_CRONO(TRAMO_VUELTA_SALIDA);
      // dibujo a dibujo hasta d_qkv; las fichas de relleno, a cero
      float d_temp = 0;
      int usadas = 0;
      for (int i = 0; i < n_dibujos; i++) {
        aten_vuelta(capa, dib_inicio[i], dib_fichas[i], temp, pesos_aten[capa] + dib_aten[i],
                    d_temp);
        usadas = dib_inicio[i] + dib_fichas[i];
        if (dib_fichas[i] & 1) memset(d_qkv + (size_t)usadas++ * ANCHO_QKV, 0, ANCHO_QKV * 2);
      }
      if (usadas < n_fichas)
        memset(d_qkv + (size_t)usadas * ANCHO_QKV, 0, (size_t)(n_fichas - usadas) * ANCHO_QKV * 2);
      APUNTA_CRONO(TRAMO_VUELTA_ATENCION);
      *grad_de(TABLA.temperatura[capa]) += d_temp;
      // la matriz qkv y la normalización; bf0: la entrada de la atención, rehecha
      for (int tanda = 0; tanda < n_fichas; tanda += TANDA) {
        int en_tanda = std::min(TANDA, n_fichas - tanda);
        for (int bloque = 0; bloque < en_tanda; bloque += 32) {
          size_t primera = tanda + bloque;
          mm(d_qkv + primera * ANCHO_QKV, ANCHO_QKV, paquetes.matriz[TABLA.qkv[capa]].vuelta,
             ANCHO_QKV * 16, tmp1, ANCHO, 32, ANCHO_QKV, ANCHO, false);
          for (int r = 0; r < 32; r++)
            norma_vuelta(normal_aten[capa] + (primera + r) * ANCHO, escala_aten[capa][primera + r],
                         ganancia_aten, tmp1 + r * ANCHO, d_flujo + (primera + r) * ANCHO,
                         grad_de(TABLA.norma_aten[capa]), bf0 + (bloque + r) * ANCHO);
        }
        acumula_grad(bf0, ANCHO, en_paneles(d_qkv + (size_t)tanda * ANCHO_QKV, ANCHO_QKV, en_tanda),
                     ANCHO_QKV, en_tanda, grad_de(TABLA.qkv[capa]));
      }
    }
    APUNTA_CRONO(TRAMO_VUELTA_QKV);

    // --- entrada
    for (int tanda = 0; tanda < n_fichas; tanda += TANDA) {
      int en_tanda = std::min(TANDA, n_fichas - tanda);
      floats_a_bf(d_flujo + (size_t)tanda * ANCHO, bf0, en_tanda * ANCHO);
      acumula_grad(rasgos + (size_t)tanda * NUM_RASGOS, NUM_RASGOS,
                   en_paneles(bf0, ANCHO, en_tanda), ANCHO, en_tanda, grad_de(TABLA.entrada));
    }
    float* g_pluma = grad_de(TABLA.entrada) + (size_t)NUM_RASGOS * ANCHO;
    float *g_clase = grad_de(TABLA.emb_clase), *g_nota = grad_de(TABLA.emb_nota);
    for (int i = 0; i < n_dibujos; i++)
      for (int k = 0; k < dib_fichas[i]; k++) {
        const float* d = d_flujo + (size_t)(dib_inicio[i] + k) * ANCHO;
        float* de_pluma = g_pluma + pluma[dib_inicio[i] + k] * ANCHO;
        float* de_clase = g_clase + dib_clase[i] * ANCHO;
        float* de_nota = g_nota + dibujos[i]->nota * ANCHO;
        bool con_clase = k >= dib_sabe_desde[i], con_nota = con_clase && dibujos[i]->nota;
        const v16 escala = repite16(ESCALA_ENTRADA);
        for (int j = 0; j < ANCHO; j += 16) {
          v16 v = lee16(d + j);
          escribe16(de_pluma + j, _mm512_fmadd_ps(v, escala, lee16(de_pluma + j)));
          if (con_clase) escribe16(de_clase + j, _mm512_add_ps(lee16(de_clase + j), v));
          if (con_nota) escribe16(de_nota + j, _mm512_add_ps(lee16(de_nota + j), v));
        }
      }
    APUNTA_CRONO(TRAMO_VUELTA_ENTRA);
  }
  // Un puñado entero: suma en `perdidas` y, si atras, en `grad`. n_cuentan y n_adivinan, como en
  // cabezas
  void pasa(const Paquetes& paquetes, const float* pesos, const Dibujo* const* lista, int n,
            double n_cuentan, double n_adivinan, bool atras) {
    coloca(lista, n);
    entra(paquetes, pesos);
    capas(paquetes, pesos);
    cabezas(paquetes, pesos, n_cuentan, n_adivinan, atras);
    if (atras) vuelta(paquetes, pesos);
  }
};
