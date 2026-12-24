// Motor de la red de garabatos: transformer con caché, lote continuo y prefijo compartido.
// Sin libc.
//
// MODO elige con qué instrucciones se multiplican las matrices:
//   0: float32 (referencia para pruebas)
//   1: SIMD128 con i16x8.mul (ARM sin SIMD relajado)
//   2: SIMD relajado con producto escalar i8 (VNNI en x86, sdot en ARM)
//   3: SIMD128 con i32x4.dot_i16x8_s (x86 sin relajado)
//   4: SIMD relajado con vpmaddubsw (x86 sin VNNI)
// Los cuatro modos enteros dan los mismos bits; el trabajador elige el más rápido para cada
// máquina.
//
// Palabras que se repiten:
//   ficha    lo que la red lee de una vez: un punto del dibujo, o la ficha de inicio
//   pluma    0 línea desde el punto anterior, 1 primer punto de un trazo, 2 ficha de inicio;
//            como respuesta de la red, 2 es «dibujo acabado»
//   prefijo  las fichas de lo que ya ha dibujado el visitante, con la de inicio delante
//   rama     un dibujo que la red imagina a partir del prefijo; vive en un hueco (0, 1, 2...)
//   lote     las filas que pasan juntas por la red: una ficha por fila
//   estado   los ANCHO números con que la red resume una ficha; de ahí sale lo que predice
//   casilla  coordenada entera de 0 a 255; la red elige casilla para x y luego para y
//   salto    distancia, en elementos, entre el principio de una fila y el de la siguiente
//
// El camino de un paso, de fuera adentro:
//   paso()        da un punto más a cada rama viva
//     avanza()    pon_ultimo_punto() y entra(): de la última ficha de cada rama al residuo
//       tronco()  las capas: atención (guarda_en_cache() y atiende()) y MLP
//     elige()     de los logits a la pluma; luego, la casilla x; luego, sabiendo la x, la y
// Toda matriz pasa por multiplica(), y ahí nucleo() es lo que cambia con el MODO
#include <wasm_simd128.h>
typedef signed char i8;
typedef unsigned char u8;
typedef short i16;
typedef int i32;
typedef unsigned u32;
typedef unsigned long long u64;
typedef float f32;
typedef double f64;
// 16 bytes seguidos: 4 f32, 4 i32, 8 i16 o 16 i8, según la instrucción que los use
typedef v128_t v128;

#ifndef MODO
#  define MODO 1
#endif
#define EXPORTA(nombre) __attribute__((export_name(#nombre)))
#define EN_LINEA static inline __attribute__((always_inline))

// Ancho y capas de la red: compila.sh los pone con -DD y -DNL
#ifndef D
#  define D 192
#endif
#ifndef NL
#  define NL 6
#endif
#define ANCHO D
#define CAPAS NL
#define ANCHO_CABEZA 32
#define RAIZ_ANCHO_CABEZA 5.656854249492381f  // raíz de 32
#define CABEZAS (ANCHO / ANCHO_CABEZA)
#define ANCHO_MLP (3 * ANCHO)
#define CLASES 256
#define CONTEXTO 160      // fichas de contexto, contando la de inicio
#define RASGOS 99         // rasgos de cada ficha
#define SALTO_RASGOS 112  // RASGOS, subido a múltiplo de 16
#define CASILLAS 256      // casillas de cada eje
#define RELATIVAS 257     // distancias a la casilla actual: de -128 (o menos) a 128 (o más)
#define LOGITS_EJE (CASILLAS + RELATIVAS)
#define SALTO_LOGITS 528    // LOGITS_EJE, subido a múltiplo de 16
#define MAX_CLASES_MAPA 8   // clases que se pueden mezclar en un mapa
#define LADO_MAPA 64        // el mapa tiene 64x64 cuadros de 4x4 casillas
#define MAX_RAMAS_PASO 256  // ramas que avanzan como mucho en un paso
#define FILAS_LECTURA 32    // filas del lote al leer fichas seguidas o al calcular el mapa
#define SALTO_ATENCION (CONTEXTO + 8)  // fichas del prefijo y propias, cada grupo a múltiplo de 4
#define PESO_MAX 31                    // los pesos enteros van de -31 a 31
#define CONTEXTO_MAPA 4                // fichas que caben en cada caché del mapa (usa una)

// La pluma de una ficha y, con los mismos números, lo que la red dice que viene después
enum { PLUMA_LINEA, PLUMA_TRAZO, PLUMA_INICIO, PLUMA_ACABADO = PLUMA_INICIO };
// Los números que paso() devuelve por cada rama
enum { R_HUECO, R_X, R_Y, R_PLUMA, R_LOG_PROB, R_FIN, DATOS_POR_RAMA };
// Los valores de R_FIN: sigue, la red lo ha dado por acabado, o ha llegado a su tope de puntos
enum { FIN_SIGUE, FIN_PLUMA, FIN_LARGO };

#define MINIMO(a, b) ((a) < (b) ? (a) : (b))
#define REDONDEA_ARRIBA(n, multiplo) (((n) + (multiplo) - 1) / (multiplo) * (multiplo))

// Nombres cortos para las instrucciones que más salen; «4f» son cuatro f32
#define lee128 wasm_v128_load
#define escribe128 wasm_v128_store
#define suma4f wasm_f32x4_add
#define resta4f wasm_f32x4_sub
#define mult4f wasm_f32x4_mul
#define maximo4f wasm_f32x4_pmax
#define repite4f wasm_f32x4_splat

// ---------- memoria: solo crece al iniciar
extern u32 __heap_base;
static u32 cima;  // primer byte libre
// Aparta memoria que no se devuelve nunca, alineada a 64 bytes
static void* reserva(u32 bytes) {
  if (!cima) cima = ((u32)&__heap_base + 63) & ~63u;
  u32 principio = cima;
  cima = (cima + bytes + 63) & ~63u;
  u32 disponible = __builtin_wasm_memory_size(0) * 65536u;
  if (cima > disponible) __builtin_wasm_memory_grow(0, (cima - disponible + 65535) / 65536);
  return (void*)principio;
}
// Las dos que el compilador puede llamar por su cuenta
void* memset(void* destino, int valor, unsigned long bytes) {
  __builtin_memset(destino, valor, bytes);
  return destino;
}
void* memcpy(void* destino, const void* origen, unsigned long bytes) {
  __builtin_memcpy(destino, origen, bytes);
  return destino;
}

// tramos cortos: el relleno y la copia de WebAssembly son llamadas caras para tan poco.
// Van de 16 en 16 bytes: lo que sobre hasta el múltiplo también se escribe
EN_LINEA void pon_ceros(void* destino, int bytes) {
  for (int i = 0; i < bytes; i += 16) escribe128((i8*)destino + i, wasm_i32x4_splat(0));
}
EN_LINEA void copia(void* destino, const void* origen, int bytes) {
  for (int i = 0; i < bytes; i += 16) escribe128((i8*)destino + i, lee128((const i8*)origen + i));
}

// ---------- matemáticas
// Suma de los cuatro f32 de un vector
EN_LINEA f32 suma_carriles(v128 a) {
  a = suma4f(a, wasm_i32x4_shuffle(a, a, 2, 3, 0, 1));
  a = suma4f(a, wasm_i32x4_shuffle(a, a, 1, 0, 3, 2));
  return wasm_f32x4_extract_lane(a, 0);
}
// El mayor de los cuatro f32 de un vector
EN_LINEA f32 maximo_carriles(v128 a) {
  a = maximo4f(a, wasm_i32x4_shuffle(a, a, 2, 3, 0, 1));
  a = maximo4f(a, wasm_i32x4_shuffle(a, a, 1, 0, 3, 2));
  return wasm_f32x4_extract_lane(a, 0);
}
// redondeo al entero más cercano sumando 1,5·2^23 (vale para |x| < 2^22): dos sumas en vez de la
// conversión lenta con saturación
#define REDONDEADOR 12582912.f
#define BITS_REDONDEADOR 0x4B400000
EN_LINEA v128 a_entero(v128 x) {
  return wasm_i32x4_sub(suma4f(x, repite4f(REDONDEADOR)), wasm_i32x4_splat(BITS_REDONDEADOR));
}
// e^x de cuatro números: x = n·ln 2 + resto; un polinomio da e^resto, y n se suma al exponente
EN_LINEA v128 exp4(v128 x) {
  x = maximo4f(x, repite4f(-87.f));
  x = wasm_f32x4_pmin(x, repite4f(88.f));
  v128 n_con_redondeador = suma4f(mult4f(x, repite4f(1.44269504f)), repite4f(REDONDEADOR));
  v128 n = resta4f(n_con_redondeador, repite4f(REDONDEADOR));
  // ln 2 en dos trozos, para no perder precisión
  v128 resto = resta4f(x, mult4f(n, repite4f(.693359375f)));
  resto = suma4f(resto, mult4f(n, repite4f(2.12194440e-4f)));
  v128 e_resto = repite4f(1.9875691500e-4f);
  e_resto = suma4f(mult4f(e_resto, resto), repite4f(1.3981999507e-3f));
  e_resto = suma4f(mult4f(e_resto, resto), repite4f(8.3334519073e-3f));
  e_resto = suma4f(mult4f(e_resto, resto), repite4f(4.1665795894e-2f));
  e_resto = suma4f(mult4f(e_resto, resto), repite4f(1.6666665459e-1f));
  e_resto = suma4f(mult4f(e_resto, resto), repite4f(5.0000001201e-1f));
  e_resto = suma4f(suma4f(mult4f(mult4f(e_resto, resto), resto), resto), repite4f(1.f));
  // n está en los bits bajos de n_con_redondeador: al subirlo 23 bits cae en el exponente
  v128 dos_a_la_n =
      wasm_i32x4_add(wasm_i32x4_shl(n_con_redondeador, 23), wasm_i32x4_splat(127 << 23));
  return mult4f(e_resto, dos_a_la_n);
}
// e^x en f64, por serie de Taylor
static f64 exponencial(f64 x) {
  f64 n = __builtin_nearbyint(x * 1.4426950408889634);
  f64 resto = x - n * .6931471805599453;
  f64 suma = 1, termino = 1;
  for (int i = 1; i < 16; i++) {
    termino *= resto / i;
    suma += termino;
  }
  union {
    u64 bits;
    f64 valor;
  } dos_a_la_n;
  dos_a_la_n.bits = (u64)((long long)n + 1023) << 52;
  return suma * dos_a_la_n.valor;
}
// ln x en f64: x = mantisa·2^exponente, y ln(mantisa) por la serie de la arcotangente hiperbólica
static f64 logaritmo(f64 x) {
  union {
    f64 valor;
    u64 bits;
  } partes;
  if (x < 1e-300) x = 1e-300;
  partes.valor = x;
  int exponente = (int)(partes.bits >> 52) - 1023;
  partes.bits = (partes.bits & 0xfffffffffffffull) | (1023ull << 52);
  f64 mantisa = partes.valor;
  if (mantisa > 1.4142135623730951) {
    mantisa *= .5;
    exponente++;
  }
  f64 t = (mantisa - 1) / (mantisa + 1), t2 = t * t, suma = 0;
  for (int k = 19; k > 0; k -= 2) suma = suma * t2 + 1.0 / k;
  return 2 * t * suma + exponente * .6931471805599453;
}
// Seno y coseno en f64: x = n·pi/2 + r; series de Taylor en r y giro según el cuadrante n
static void seno_coseno(f64 x, f64* seno, f64* coseno) {
  f64 n = __builtin_nearbyint(x * .6366197723675814);
  f64 r = x - n * 1.5707963267948966;
  f64 r2 = r * r;
  f64 s = -1. / 39916800 + r2 / 6227020800.;
  s = 1. / 362880 + r2 * s;
  s = -1. / 5040 + r2 * s;
  s = 1. / 120 + r2 * s;
  s = -1. / 6 + r2 * s;
  s = r * (1 + r2 * s);
  f64 c = 1. / 479001600 - r2 / 87178291200.;
  c = -1. / 3628800 + r2 * c;
  c = 1. / 40320 + r2 * c;
  c = -1. / 720 + r2 * c;
  c = 1. / 24 + r2 * c;
  c = -.5 + r2 * c;
  c = 1 + r2 * c;
  int cuadrante = (int)n & 3;
  if (cuadrante & 1) {
    f64 seno_sin_girar = s;
    s = c;
    c = -seno_sin_girar;
  }
  if (cuadrante & 2) {
    s = -s;
    c = -c;
  }
  *seno = s;
  *coseno = c;
}
// 8 senos y 8 cosenos de v a frecuencias que se doblan: de un periodo de 1024 a uno de 8
static void ondas(f32 v, f32* salida) {
  f64 seno, coseno;
  seno_coseno((f64)v * (3.141592653589793 / 512), &seno, &coseno);
  for (int i = 0; i < 8; i++) {
    salida[i] = (f32)seno;
    salida[i + 8] = (f32)coseno;
    f64 seno_doble = 2 * seno * coseno;
    coseno = coseno * coseno - seno * seno;
    seno = seno_doble;
  }
}

// ---------- matrices de pesos, empaquetadas por paneles de salidas
// Cada fila produce una salida y cada columna es una entrada. Los pesos van en paneles de
// SALIDAS_PANEL filas; dentro del panel, por grupos de ENTRADAS_GRUPO columnas: primero el grupo
// de la primera fila, luego el de la segunda... Los tamaños de panel y grupo son los que pide la
// instrucción de cada modo
typedef struct {
  i32 filas, columnas;
  u8* ventanas;     // por panel: entradas seguidas que caben en una suma de i16 (16 u 8). Solo
                    // cuenta en los modos 1 y 4
  void* pesos;      // Peso[], en paneles
  f32* escala;      // por fila: peso real = peso entero · escala (en MODO 0 no se usa)
  f32* sesgo;       // por fila
  i32* correccion;  // suma de cada fila por -128 (solo en el modo 4)
} Matriz;
// Números de las matrices: los usa también trabajador.js (Motor.sitio). Entre paréntesis, cómo
// se llama cada una en pesos.js
enum {
  M_ENTRADA,  // (ent) de rasgos a estado
  M_CLASES,   // (hc) de estado a logits de clase
  M_X,        // (ax y rx) logits de x: 256 absolutos y, debajo, 257 relativos a la x actual
  M_Y,        // (ay y ry) logits de y, igual
  M_SIN_USO,
  M_MEZCLA_X,  // (mx) mete la x elegida en el estado antes de decidir y
  M_CAPA_0     // desde aquí, MATRICES_CAPA por cada capa
};
// Las de cada capa
enum {
  M_QKV,          // (qkv) de estado a consultas, claves y valores, seguidos
  M_ATENCION,     // (o) de lo que sale de las cabezas a estado
  M_MLP_ENTRADA,  // (a) de estado a ANCHO_MLP
  M_MLP_SALIDA,   // (b) de ANCHO_MLP a estado
  MATRICES_CAPA
};
#define NUM_MATRICES (M_CAPA_0 + MATRICES_CAPA * CAPAS)
static Matriz matrices[NUM_MATRICES];
static f64 mult_hechas;  // multiplicaciones hechas de verdad: pesos por entradas, y atención

// Peso y Entrada: tipos de los pesos y de las entradas ya empaquetadas
#if MODO == 0
#  define SALIDAS_PANEL 8
#  define ENTRADAS_GRUPO 1
typedef f32 Peso;
typedef f32 Entrada;
#elif MODO == 1
#  define SALIDAS_PANEL 16
#  define ENTRADAS_GRUPO 1
typedef i8 Peso;
typedef i16 Entrada;
#elif MODO == 2 || MODO == 4
#  define SALIDAS_PANEL 8
#  define ENTRADAS_GRUPO 4
typedef i8 Peso;
typedef i8 Entrada;
#else
#  define SALIDAS_PANEL 8
#  define ENTRADAS_GRUPO 2
typedef i8 Peso;
typedef i16 Entrada;
#endif
// Filas de entrada que el núcleo multiplica a la vez; al compilar se puede cambiar con -DRM
#ifndef RM
#  define RM 4
#endif
#define FILAS_NUCLEO RM

// Aparta el sitio de una matriz; los pesos los pone luego carga()
static void reserva_matriz(int id, int filas, int columnas) {
  Matriz* matriz = matrices + id;
  matriz->filas = filas;
  matriz->columnas = columnas;
  matriz->ventanas = reserva(filas / SALIDAS_PANEL + 1);
  memset(matriz->ventanas, 16, filas / SALIDAS_PANEL + 1);
  matriz->pesos =
      reserva(REDONDEA_ARRIBA(filas, SALIDAS_PANEL) * REDONDEA_ARRIBA(columnas, 16) * sizeof(Peso));
  matriz->escala = reserva(REDONDEA_ARRIBA(filas, 16) * 4);
  matriz->sesgo = reserva(REDONDEA_ARRIBA(filas, 16) * 4);
  matriz->correccion = reserva(REDONDEA_ARRIBA(filas, 16) * 4);
#if MODO == 2
  // este modo guarda peso + PESO_MAX: el relleno también tiene que valer «cero»
  memset(matriz->pesos, PESO_MAX,
         REDONDEA_ARRIBA(filas, SALIDAS_PANEL) * REDONDEA_ARRIBA(columnas, 16));
#endif
}
// Barrera vacía: fija el orden de las operaciones para que cada fila se gaste entera antes de la
// siguiente y nada se derrame a la pila
#define BARRERA(valor) __asm__ volatile("" : "+r"(valor))

// Núcleos: `filas` filas de entrada por un panel de salidas. En sumas[fila][v] quedan las salidas
// 4v a 4v+3 de esa fila, sin escala ni sesgo. Las entradas llegan como las deja fila_a_enteros().
// Índices sin signo: así los desplazamientos van dentro de la instrucción
#if MODO == 0
EN_LINEA void nucleo(const u32 filas, int columnas, const f32* entradas, const f32* pesos,
                     v128 sumas[FILAS_NUCLEO][4], int ventana) {
  v128 acumulado[FILAS_NUCLEO][2];
  for (u32 fila = 0; fila < filas; fila++) acumulado[fila][0] = acumulado[fila][1] = repite4f(0);
  for (int i = 0; i < columnas; i++) {
    v128 pesos_0a3 = lee128(pesos), pesos_4a7 = lee128(pesos + 4u);
    for (u32 fila = 0; fila < filas; fila++) {
      v128 entrada = wasm_v128_load32_splat(entradas + fila);
      acumulado[fila][0] = suma4f(acumulado[fila][0], mult4f(entrada, pesos_0a3));
      acumulado[fila][1] = suma4f(acumulado[fila][1], mult4f(entrada, pesos_4a7));
    }
    entradas += filas;
    pesos += 8u;
  }
  for (u32 fila = 0; fila < filas; fila++) {
    sumas[fila][0] = acumulado[fila][0];
    sumas[fila][1] = acumulado[fila][1];
  }
}
#elif MODO == 1
// sumas en i16 (|entrada|<=127, |peso|<=31): caben `ventana` productos seguidos antes de pasar
// a i32. Ocho caben siempre; dieciséis, solo si carga() lo ha comprobado
EN_LINEA void nucleo(const u32 filas, int columnas, const i16* entradas, const i8* pesos,
                     v128 sumas[FILAS_NUCLEO][4], int ventana) {
  for (u32 fila = 0; fila < filas; fila++)
    for (u32 v = 0; v < 4; v++) sumas[fila][v] = wasm_i32x4_splat(0);
  for (int i = 0; i < columnas; i += ventana) {
    v128 suma_i16[FILAS_NUCLEO][2];
    for (u32 fila = 0; fila < filas; fila++)
      suma_i16[fila][0] = suma_i16[fila][1] = wasm_i32x4_splat(0);
    for (int j = 0; j < ventana; j += 2) {
// La entrada k de las dos de esta vuelta, por los 16 pesos de su columna
#  define SUMA_ENTRADA(k)                                                                          \
    {                                                                                              \
      v128 pesos_0a7 = wasm_i16x8_load8x8(pesos + 16u * k);                                        \
      v128 pesos_8a15 = wasm_i16x8_load8x8(pesos + 16u * k + 8u);                                  \
      BARRERA(pesos_0a7);                                                                          \
      BARRERA(pesos_8a15);                                                                         \
      for (u32 fila = 0; fila < filas; fila++) {                                                   \
        v128 entrada = wasm_v128_load16_splat(entradas + filas * k + fila);                        \
        BARRERA(entrada);                                                                          \
        suma_i16[fila][0] = wasm_i16x8_add(suma_i16[fila][0], wasm_i16x8_mul(entrada, pesos_0a7)); \
        suma_i16[fila][1] =                                                                        \
            wasm_i16x8_add(suma_i16[fila][1], wasm_i16x8_mul(entrada, pesos_8a15));                \
        BARRERA(suma_i16[fila][0]);                                                                \
        BARRERA(suma_i16[fila][1]);                                                                \
      }                                                                                            \
    }
      SUMA_ENTRADA(0u);
      SUMA_ENTRADA(1u);
      pesos += 32u;
      entradas += 2u * filas;
    }
#  undef SUMA_ENTRADA
    for (u32 fila = 0; fila < filas; fila++)
      for (u32 v = 0; v < 2; v++) {
        v128 bajos = wasm_i32x4_extend_low_i16x8(suma_i16[fila][v]);
        sumas[fila][2 * v] = wasm_i32x4_add(sumas[fila][2 * v], bajos);
        v128 altos = wasm_i32x4_extend_high_i16x8(suma_i16[fila][v]);
        sumas[fila][2 * v + 1] = wasm_i32x4_add(sumas[fila][2 * v + 1], altos);
      }
  }
}
#elif MODO == 2
// entrada con signo (8 bits) por peso+31 (7 bits sin signo): lo que el producto relajado garantiza
// igual en todas las máquinas. En sumas[fila][0] llega la corrección por ese +31
EN_LINEA void nucleo(const u32 filas, int columnas, const i8* entradas, const i8* pesos,
                     v128 sumas[FILAS_NUCLEO][4], int ventana) {
  v128 acumulado[FILAS_NUCLEO][2];
  for (u32 fila = 0; fila < filas; fila++) {
    acumulado[fila][0] = sumas[fila][0];
    acumulado[fila][1] = sumas[fila][0];
  }
  for (int i = 0; i < columnas; i += 8) {
// El grupo k (4 entradas) de los dos de esta vuelta, por sus pesos para las 8 salidas
#  define SUMA_GRUPO(k)                                                                    \
    {                                                                                      \
      v128 pesos_0a3 = lee128(pesos + 32u * k), pesos_4a7 = lee128(pesos + 32u * k + 16u); \
      BARRERA(pesos_0a3);                                                                  \
      BARRERA(pesos_4a7);                                                                  \
      for (u32 fila = 0; fila < filas; fila++) {                                           \
        v128 grupo = wasm_v128_load32_splat(entradas + 4u * (filas * k + fila));           \
        BARRERA(grupo);                                                                    \
        acumulado[fila][0] =                                                               \
            wasm_i32x4_relaxed_dot_i8x16_i7x16_add(grupo, pesos_0a3, acumulado[fila][0]);  \
        acumulado[fila][1] =                                                               \
            wasm_i32x4_relaxed_dot_i8x16_i7x16_add(grupo, pesos_4a7, acumulado[fila][1]);  \
        BARRERA(acumulado[fila][0]);                                                       \
        BARRERA(acumulado[fila][1]);                                                       \
      }                                                                                    \
    }
    SUMA_GRUPO(0u);
    SUMA_GRUPO(1u);
    pesos += 64u;
    entradas += 8u * filas;
  }
#  undef SUMA_GRUPO
  for (u32 fila = 0; fila < filas; fila++) {
    sumas[fila][0] = acumulado[fila][0];
    sumas[fila][1] = acumulado[fila][1];
  }
}
#elif MODO == 4
// entrada+128 sin signo por peso con signo. Fuera de lo que garantiza la norma, por eso solo se usa
// donde huella() dice que la instrucción es vpmaddubsw.
// Cada carril de 16 bits suma varias entradas antes de pasar a i32 (cabe: 255 por la suma de pesos
// del mismo signo <= 32767, se comprueba al cargar)
EN_LINEA void nucleo_ventana(const u32 filas, int columnas, const i8* entradas, const i8* pesos,
                             v128 sumas[FILAS_NUCLEO][4], const int ventana) {
  for (int i = 0; i < columnas; i += ventana) {
    v128 suma_i16[FILAS_NUCLEO][2];
    for (u32 fila = 0; fila < filas; fila++)
      suma_i16[fila][0] = suma_i16[fila][1] = wasm_i32x4_splat(0);
// El grupo k (4 entradas) de la ventana, por sus pesos para las 8 salidas; el 0 no suma, asigna
#  define SUMA_GRUPO(k)                                                                    \
    {                                                                                      \
      v128 pesos_0a3 = lee128(pesos + 32u * k), pesos_4a7 = lee128(pesos + 32u * k + 16u); \
      BARRERA(pesos_0a3);                                                                  \
      BARRERA(pesos_4a7);                                                                  \
      for (u32 fila = 0; fila < filas; fila++) {                                           \
        v128 grupo = wasm_v128_load32_splat(entradas + 4u * (filas * k + fila));           \
        BARRERA(grupo);                                                                    \
        v128 parejas = wasm_i16x8_relaxed_dot_i8x16_i7x16(pesos_0a3, grupo);               \
        suma_i16[fila][0] = k ? wasm_i16x8_add(suma_i16[fila][0], parejas) : parejas;      \
        parejas = wasm_i16x8_relaxed_dot_i8x16_i7x16(pesos_4a7, grupo);                    \
        suma_i16[fila][1] = k ? wasm_i16x8_add(suma_i16[fila][1], parejas) : parejas;      \
        BARRERA(suma_i16[fila][0]);                                                        \
        BARRERA(suma_i16[fila][1]);                                                        \
      }                                                                                    \
    }
    SUMA_GRUPO(0u);
    SUMA_GRUPO(1u);
    if (ventana == 16) {
      SUMA_GRUPO(2u);
      SUMA_GRUPO(3u);
    }
    pesos += 8u * ventana;
    entradas += (u32)ventana * filas;
#  undef SUMA_GRUPO
    for (u32 fila = 0; fila < filas; fila++)
      for (u32 v = 0; v < 2; v++)
        sumas[fila][v] =
            wasm_i32x4_add(sumas[fila][v], wasm_i32x4_extadd_pairwise_i16x8(suma_i16[fila][v]));
  }
}
EN_LINEA void nucleo(const u32 filas, int columnas, const i8* entradas, const i8* pesos,
                     v128 sumas[FILAS_NUCLEO][4], int ventana) {
  if (ventana == 16)
    nucleo_ventana(filas, columnas, entradas, pesos, sumas, 16);
  else
    nucleo_ventana(filas, columnas, entradas, pesos, sumas, 8);
}
#else
// entradas y pesos en i16, multiplicados y sumados por parejas en i32
EN_LINEA void nucleo(const u32 filas, int columnas, const i16* entradas, const i8* pesos,
                     v128 sumas[FILAS_NUCLEO][4], int ventana) {
  v128 acumulado[FILAS_NUCLEO][2];
  for (u32 fila = 0; fila < filas; fila++)
    acumulado[fila][0] = acumulado[fila][1] = wasm_i32x4_splat(0);
  for (int i = 0; i < columnas; i += 2) {
    v128 pesos_0a3 = wasm_i16x8_load8x8(pesos), pesos_4a7 = wasm_i16x8_load8x8(pesos + 8u);
    BARRERA(pesos_0a3);
    BARRERA(pesos_4a7);
    for (u32 fila = 0; fila < filas; fila++) {
      v128 pareja = wasm_v128_load32_splat(entradas + 2u * fila);
      BARRERA(pareja);
      acumulado[fila][0] =
          wasm_i32x4_add(acumulado[fila][0], wasm_i32x4_dot_i16x8(pareja, pesos_0a3));
      acumulado[fila][1] =
          wasm_i32x4_add(acumulado[fila][1], wasm_i32x4_dot_i16x8(pareja, pesos_4a7));
      BARRERA(acumulado[fila][0]);
      BARRERA(acumulado[fila][1]);
    }
    pesos += 16u;
    entradas += 2u * filas;
  }
  for (u32 fila = 0; fila < filas; fila++) {
    sumas[fila][0] = acumulado[fila][0];
    sumas[fila][1] = acumulado[fila][1];
  }
}
#endif

// Las filas del lote se multiplican por tandas de FILAS_NUCLEO; la última, con las que queden
static Entrada* entradas_empaquetadas;  // tanda tras tanda, como las lee el núcleo
static f32* escalas_fila;  // por fila del lote: lo que vale cada unidad del entero. La usan las
                           // entradas de multiplica() y los pesos de atención de reparte()
static i32* sumas_fila;    // por fila del lote: suma de sus enteros (la usa el modo 2)
// lleva una fila a enteros de 8 bits (escala propia) y la coloca en el puesto que le toca de su
// tanda, intercalada con las otras: ENTRADAS_GRUPO números de cada fila por turno. En MODO 0 solo
// la coloca
static void fila_a_enteros(const f32* origen, int columnas, int filas_tanda, int puesto,
                           Entrada* salida, f32* escala, i32* suma) {
#if MODO == 0
  for (int i = 0; i < columnas; i++) salida[i * filas_tanda + puesto] = origen[i];
#else
  i16 enteros[ANCHO_MLP + 16] __attribute__((aligned(16)));
  v128 maximo = repite4f(1e-20f);
  for (int i = 0; i < columnas; i += 4)
    maximo = maximo4f(maximo, wasm_f32x4_abs(lee128(origen + i)));
  f32 mayor = maximo_carriles(maximo);
  *escala = mayor / 127.f;
  v128 factor = repite4f(127.f / mayor), total = wasm_i32x4_splat(0);
  for (int i = 0; i < columnas; i += 8) {
    v128 primeros = a_entero(mult4f(lee128(origen + i), factor));
    v128 segundos = a_entero(mult4f(lee128(origen + i + 4), factor));
    total = wasm_i32x4_add(total, wasm_i32x4_add(primeros, segundos));
    escribe128(enteros + i, wasm_i16x8_narrow_i32x4(primeros, segundos));
  }
  *suma = wasm_i32x4_extract_lane(total, 0) + wasm_i32x4_extract_lane(total, 1) +
          wasm_i32x4_extract_lane(total, 2) + wasm_i32x4_extract_lane(total, 3);
#  if MODO == 1
  for (int i = 0; i < columnas; i++) salida[i * filas_tanda + puesto] = enteros[i];
#  elif MODO == 3
  // de dos en dos: cada pareja de i16 se mueve como un i32
  int* parejas = (int*)salida;
  for (int i = 0; i < columnas / 2; i++) parejas[i * filas_tanda + puesto] = ((int*)enteros)[i];
#  else
  // de cuatro en cuatro: se estrechan a i8 en el mismo sitio y cada grupo se mueve como un i32.
  // Cambiar el bit alto es sumar 128: es lo que espera el núcleo del modo 4
  for (int i = 0; i < columnas; i += 16)
    escribe128((i8*)enteros + i,
               wasm_v128_xor(wasm_i8x16_narrow_i16x8(lee128(enteros + i), lee128(enteros + i + 8)),
                             wasm_i8x16_splat(MODO == 4 ? -128 : 0)));
  int* grupos = (int*)salida;
  for (int i = 0; i < columnas / 4; i++) grupos[i * filas_tanda + puesto] = ((int*)enteros)[i];
#  endif
#endif
}
// salidas[f] = matriz · entradas[f] + sesgo, para cada fila f del lote. Las filas de entradas y de
// salidas van holgadas a múltiplo de 16
static void multiplica(const Matriz* matriz, int filas, const f32* entradas, int salto_entrada,
                       f32* salidas, int salto_salida) {
  mult_hechas += (f64)filas * matriz->filas * matriz->columnas;
  const int columnas = REDONDEA_ARRIBA(matriz->columnas, 16);
  const Peso* pesos = matriz->pesos;

  // las entradas, empaquetadas por tandas
  for (int primera_fila = 0; primera_fila < filas;) {
    int filas_tanda = MINIMO(filas - primera_fila, FILAS_NUCLEO);
    for (int puesto = 0; puesto < filas_tanda; puesto++)
      fila_a_enteros(entradas + (primera_fila + puesto) * salto_entrada, columnas, filas_tanda,
                     puesto, entradas_empaquetadas + primera_fila * columnas,
                     escalas_fila + primera_fila + puesto, sumas_fila + primera_fila + puesto);
    primera_fila += filas_tanda;
  }

  // cada panel de salidas, por cada tanda de filas. inicio_panel: la primera salida del panel
  for (int inicio_panel = 0; inicio_panel < matriz->filas; inicio_panel += SALIDAS_PANEL) {
    const Peso* pesos_panel = pesos + inicio_panel * columnas;
    int ventana = matriz->ventanas[inicio_panel / SALIDAS_PANEL];
    v128 escala[4], sesgo[4];
    for (int v = 0; v < SALIDAS_PANEL / 4; v++) {
      escala[v] = lee128(matriz->escala + inicio_panel + 4 * v);
      sesgo[v] = lee128(matriz->sesgo + inicio_panel + 4 * v);
    }
    for (int primera_fila = 0; primera_fila < filas;) {
      int filas_tanda = MINIMO(filas - primera_fila, FILAS_NUCLEO);
      const Entrada* tanda = entradas_empaquetadas + primera_fila * columnas;
      v128 sumas[FILAS_NUCLEO][4];
      // corrección por haber sumado 31 a los pesos o 128 a las entradas
#if MODO == 2
      for (int puesto = 0; puesto < filas_tanda; puesto++)
        sumas[puesto][0] = wasm_i32x4_splat(-PESO_MAX * sumas_fila[primera_fila + puesto]);
#elif MODO == 4
      for (int puesto = 0; puesto < filas_tanda; puesto++) {
        sumas[puesto][0] = lee128(matriz->correccion + inicio_panel);
        sumas[puesto][1] = lee128(matriz->correccion + inicio_panel + 4);
      }
#endif
      // con el número de filas constante, el compilador desenrolla cada núcleo
      switch (filas_tanda) {
        case 1:
          nucleo(1, columnas, tanda, pesos_panel, sumas, ventana);
          break;
        case 2:
          nucleo(2, columnas, tanda, pesos_panel, sumas, ventana);
          break;
        case 3:
          nucleo(3, columnas, tanda, pesos_panel, sumas, ventana);
          break;
#if FILAS_NUCLEO > 4
        case 4:
          nucleo(4, columnas, tanda, pesos_panel, sumas, ventana);
          break;
#endif
#if FILAS_NUCLEO > 5
        case 5:
          nucleo(5, columnas, tanda, pesos_panel, sumas, ventana);
          break;
#endif
        default:
          nucleo(FILAS_NUCLEO, columnas, tanda, pesos_panel, sumas, ventana);
      }
      for (int puesto = 0; puesto < filas_tanda; puesto++) {
        f32* salida = salidas + (primera_fila + puesto) * salto_salida + inicio_panel;
#if MODO == 0
        for (int v = 0; v < 2; v++) escribe128(salida + 4 * v, suma4f(sumas[puesto][v], sesgo[v]));
#else
        v128 escala_entrada = repite4f(escalas_fila[primera_fila + puesto]);
        for (int v = 0; v < SALIDAS_PANEL / 4; v++) {
          v128 suma = wasm_f32x4_convert_i32x4(sumas[puesto][v]);
          v128 escala_total = mult4f(escala[v], escala_entrada);
          escribe128(salida + 4 * v, suma4f(mult4f(suma, escala_total), sesgo[v]));
        }
#endif
      }
      primera_fila += filas_tanda;
    }
  }
}

// ---------- estado
// Un dibujo a medio imaginar. Las coordenadas y la pluma son las del último punto elegido, que es
// lo que entrará en la red como próxima ficha
typedef struct {
  i32 viva;      // 1 mientras se dibuja; 0: hueco libre
  i32 posicion;  // qué ficha del dibujo entero (prefijo incluido) es la próxima
  i32 propias;   // fichas que ya tiene en su caché
  i32 clase;     // qué dibuja; -1: sin clase
  i32 centrada;  // 1: el punto cae en el centro de su casilla; 0: al azar dentro
  i32 limite;    // acaba cuando el dibujo entero (prefijo incluido) llega a tantos puntos
  i32 pluma;     // PLUMA_LINEA, PLUMA_TRAZO o PLUMA_INICIO
  u64 estado_azar;
  f32 temperatura, min_p, top_p;  // cómo se elige: ver elige()
  f32 x, y;                       // el punto
  f32 x_anterior, y_anterior;     // el punto de antes
  f32 x_inicio, y_inicio;         // el primer punto de su trazo
  f32 log_prob;                   // suma de los logaritmos de la probabilidad de cada elección
} Rama;
static int num_ramas;
static int max_filas;  // filas que caben en el lote
static Rama* ramas;

// Lo que se usa en float32. Entre paréntesis, cómo se llama en pesos.js
// Las ganancias son de las normalizaciones: antes de la atención, antes del MLP y tras las capas
static f32 ganancia_atencion[CAPAS][ANCHO];  // (n1)
static f32 ganancia_mlp[CAPAS][ANCHO];       // (n2)
static f32 ganancia_final[ANCHO];            // (nf)
static f32 factor_parecido[CAPAS];  // (t) multiplica los parecidos entre consultas y claves
static f32 pesos_pluma[3][ANCHO], sesgo_pluma[4];  // (hp) de estado a logits de pluma
static f32 vector_pluma[2][ANCHO];                 // (ep) se suma al estado al saber la pluma
static f32 pesos_ondas_x[ANCHO][16];               // (ex) de ondas(x) a su fila de vectores_x
static f32 pesos_nota[ANCHO], sesgo_nota[4];  // (hq) de estado a nota; solo cuenta sesgo_nota[0]
static f32* vectores_clase;                   // (ec) ANCHO por clase; se suma a cada ficha
static f32* vectores_x;  // ANCHO por casilla: pesos_ondas_x por ondas(x+.5), ya calculado
static f32 cosenos[CONTEXTO][16], senos[CONTEXTO][16];  // giros: 16 por posición

// Zonas por las que se habla con trabajador.js (ver buf)
static f32* puntos_prefijo;  // x, y, pluma por punto; detrás, los del final que juzga mira()
static f32* prob_clases;     // CLASES por ficha del prefijo
static f32* mapa;            // LADO_MAPA filas (y) de LADO_MAPA columnas (x)
static f32* resultado_paso;  // DATOS_POR_RAMA por cada rama que ha avanzado
static f32* buzon_pesos;     // por aquí entran los pesos (ver carga) y salen los logits de prueba
static f32* atencion_media;  // a qué atiende cada rama, y en la última fila el prefijo
static f32* estados_rama;    // último estado de cada rama; detrás, los de las clases del mapa
static f32* estados_prefijo;
// Un índice por fila del lote: su clase (-1: sin clase) o, al elegir puntos, su casilla x. Para el
// mapa, trabajador.js escribe aquí las clases
static i32* indices_lote;
static int fichas_prefijo;  // fichas de prefijo ya procesadas (con la de inicio)

// Zonas de trabajo, con una fila por fila del lote
static f32* residuo;         // ANCHO: lo que pasa de capa en capa; cada una le suma lo suyo.
                             // Fuera de las capas, suma_x() lo usa de borrador
static f32* borrador_ancho;  // ANCHO: lo que entra en un bloque y, luego, lo que suma al residuo
static f32* borrador_mlp;    // ANCHO_MLP: rasgos de entrada, luego consultas-claves-valores y MLP
static f32* salida_lote;     // ANCHO: lo que sale de las cabezas y, al acabar, el estado final
static f32* parecidos;       // SALTO_ATENCION: consulta por claves; reparte() los hace pesos.
                             // atencion() deja aquí su respuesta
static f32* estado_punto;    // ANCHO: estado con la pluma, y luego la x, ya sumadas
static f32* logits_eje;      // SALTO_LOGITS: lo que sale de M_X o de M_Y
static i16* consultas_i16;   // ANCHO: las consultas, en enteros
static i16* atencion_i16;    // SALTO_ATENCION: los pesos de atención, en enteros
static f32* consultas_f32;   // ANCHO: las consultas en MODO 0

// caché de claves y valores: por bloques de fichas, con las cabezas intercaladas
#if MODO == 0
typedef f32 NumCache;
#else
typedef i8 NumCache;
#endif
// Cada capa guarda, para `capacidad` fichas: las claves, los valores y una escala por cabeza y
// ficha para los valores.
//   claves:  bloques de 4 fichas; en cada uno, cabeza tras cabeza; en cada cabeza, los números 0 y
//            1 de las 4 fichas, luego el 2 y el 3... (en MODO 0, de uno en uno)
//   valores: bloques de 2 fichas; en cada uno, cabeza tras cabeza; cada número de la ficha par va
//            junto al mismo de la impar
#define BYTES_CAPA(capacidad) \
  (2 * (capacidad) * ANCHO * (int)sizeof(NumCache) + CABEZAS * (capacidad) * 4)
#define BYTES_CACHE (BYTES_CAPA(CONTEXTO) * CAPAS)  // la del prefijo o la de una rama
#define CLAVES_DE(cache, capacidad, capa, cabeza) \
  ((NumCache*)((cache) + (capa) * BYTES_CAPA(capacidad)) + (cabeza) * ANCHO_CABEZA * 4)
#define VALORES_DE(cache, capacidad, capa, cabeza)                               \
  ((NumCache*)((cache) + (capa) * BYTES_CAPA(capacidad)) + (capacidad) * ANCHO + \
   (cabeza) * ANCHO_CABEZA * 2)
#define ESCALAS_DE(cache, capacidad, capa, cabeza)           \
  ((f32*)((cache) + (capa) * BYTES_CAPA(capacidad) +         \
          2 * (capacidad) * ANCHO * (int)sizeof(NumCache)) + \
   (cabeza) * (capacidad))
static i8* cache_prefijo;
static i8* cache_ramas;  // BYTES_CACHE por hueco
static i8* cache_mapa;   // una de CONTEXTO_MAPA fichas por cada clase del mapa; es efímera
// Una fila del lote: en qué caché guarda su clave y su valor, y qué ficha del dibujo es
typedef struct {
  i8* cache;
  i32 capacidad;  // fichas que caben en esa caché
  i32 indice;     // qué ficha de esa caché es
  i32 posicion;   // qué ficha del dibujo entero es
  f32* atencion;  // dónde apuntar a qué atiende; 0: no se pide
} FilaLote;
static FilaLote* lote;
// Para llenar una fila: la ficha i del prefijo, o la ficha propia `indice` de una rama
#define FICHA_DEL_PREFIJO(i) ((FilaLote){cache_prefijo, CONTEXTO, (i), (i), 0})
#define FICHA_DE_RAMA(hueco, indice, posicion, atencion) \
  ((FilaLote){cache_ramas + BYTES_CACHE * (hueco), CONTEXTO, (indice), (posicion), (atencion)})
// PROPIAS(CLAVES_DE): las claves de la caché de `fila`, para `capa` y `cabeza`; igual con
// VALORES_DE y ESCALAS_DE
#define PROPIAS(CUALES) CUALES(lote[fila].cache, lote[fila].capacidad, capa, cabeza)

// ---------- atención y capas
// salida = entrada / raíz(media de sus cuadrados) · ganancia
EN_LINEA void normaliza(f32* salida, const f32* entrada, const f32* ganancia) {
  v128 cuadrados = repite4f(0);
  for (int i = 0; i < ANCHO; i += 4) {
    v128 a = lee128(entrada + i);
    cuadrados = suma4f(cuadrados, mult4f(a, a));
  }
  v128 factor = repite4f(1.f / __builtin_sqrtf(suma_carriles(cuadrados) / ANCHO + 1e-6f));
  for (int i = 0; i < ANCHO; i += 4)
    escribe128(salida + i, mult4f(lee128(entrada + i), mult4f(factor, lee128(ganancia + i))));
}
// normaliza una consulta o una clave de una cabeza y la gira según su posición: los números i e
// i+16 son las dos coordenadas de un punto del plano
EN_LINEA void normaliza_y_gira(f32* vector, int posicion) {
  v128 cuadrados = repite4f(0);
  for (int i = 0; i < ANCHO_CABEZA; i += 4) {
    v128 a = lee128(vector + i);
    cuadrados = suma4f(cuadrados, mult4f(a, a));
  }
  v128 factor = repite4f(1.f / __builtin_sqrtf(suma_carriles(cuadrados) / ANCHO_CABEZA + 1e-6f));
  for (int i = 0; i < 16; i += 4) {
    v128 a = mult4f(lee128(vector + i), factor);
    v128 b = mult4f(lee128(vector + 16 + i), factor);
    v128 coseno = lee128(cosenos[posicion] + i);
    v128 seno = lee128(senos[posicion] + i);
    escribe128(vector + i, resta4f(mult4f(a, coseno), mult4f(b, seno)));
    escribe128(vector + 16 + i, suma4f(mult4f(a, seno), mult4f(b, coseno)));
  }
}
// Lo que multiplica a claves y consultas, ya normalizadas, para guardarlas en i8 y en i16
#define ESCALA_CLAVE 22.4f      // |clave| <= sqrt(32): 126,7 como mucho
#define ESCALA_CONSULTA 5000.f  // y 28284 como mucho
#if MODO
// producto i16 (consulta o pesos de atención) por i8 (caché), por parejas: `filas` filas de
// izquierda por `vectores` vectores de 4 salidas. En `derecha`, salto_pareja es lo que hay de una
// pareja a la siguiente, y salto_vector, de un vector de salidas al siguiente
EN_LINEA void multiplica_parejas(const u32 filas, const u32 vectores, int parejas,
                                 const i16* izquierda, const u32 salto_fila, const i8* derecha,
                                 const u32 salto_pareja, const u32 salto_vector, v128 sumas[4][8]) {
  v128 acumulado[4][8];
  for (u32 fila = 0; fila < filas; fila++)
    for (u32 v = 0; v < vectores; v++) acumulado[fila][v] = wasm_i32x4_splat(0);
  for (int p = 0; p < parejas; p++) {
    if (filas == 1) {
      v128 pareja = wasm_v128_load32_splat(izquierda);
      BARRERA(pareja);
      for (u32 v = 0; v < vectores; v++) {
        acumulado[0][v] = wasm_i32x4_add(
            acumulado[0][v],
            wasm_i32x4_dot_i16x8(pareja, wasm_i16x8_load8x8(derecha + v * salto_vector)));
        BARRERA(acumulado[0][v]);
      }
    } else {
      v128 numeros[8];
      for (u32 v = 0; v < vectores; v++) {
        numeros[v] = wasm_i16x8_load8x8(derecha + v * salto_vector);
        BARRERA(numeros[v]);
      }
      for (u32 fila = 0; fila < filas; fila++) {
        v128 pareja = wasm_v128_load32_splat(izquierda + fila * salto_fila);
        BARRERA(pareja);
        for (u32 v = 0; v < vectores; v++) {
          acumulado[fila][v] =
              wasm_i32x4_add(acumulado[fila][v], wasm_i32x4_dot_i16x8(pareja, numeros[v]));
          BARRERA(acumulado[fila][v]);
        }
      }
    }
    izquierda += 2;
    derecha += salto_pareja;
  }
  for (u32 fila = 0; fila < filas; fila++)
    for (u32 v = 0; v < vectores; v++) sumas[fila][v] = acumulado[fila][v];
}
#  define SALTO_PAREJA_CLAVE 8             // bytes: 2 números de 4 fichas
#  define SALTO_BLOQUE_CLAVES (ANCHO * 4)  // bytes: 4 fichas
#  define SALTO_PAREJA_VALOR (ANCHO * 2)   // bytes: 2 fichas
// Parecido de cada consulta con las claves de `bloques` bloques de 4 fichas, por factor
EN_LINEA void compara_claves(const int filas, int bloques, const i16* consultas, const i8* claves,
                             f32* salida, v128 factor) {
  int bloque = 0;
  v128 sumas[4][8];
  // con una sola fila, de cuatro en cuatro bloques
  if (filas == 1)
    for (; bloque + 4 <= bloques; bloque += 4) {
      multiplica_parejas(1, 4, ANCHO_CABEZA / 2, consultas, ANCHO,
                         claves + bloque * SALTO_BLOQUE_CLAVES, SALTO_PAREJA_CLAVE,
                         SALTO_BLOQUE_CLAVES, sumas);
      for (int v = 0; v < 4; v++)
        escribe128(salida + 4 * (bloque + v),
                   mult4f(wasm_f32x4_convert_i32x4(sumas[0][v]), factor));
    }
  for (; bloque + 2 <= bloques; bloque += 2) {
    multiplica_parejas(filas, 2, ANCHO_CABEZA / 2, consultas, ANCHO,
                       claves + bloque * SALTO_BLOQUE_CLAVES, SALTO_PAREJA_CLAVE,
                       SALTO_BLOQUE_CLAVES, sumas);
    for (int fila = 0; fila < filas; fila++)
      for (int v = 0; v < 2; v++)
        escribe128(salida + fila * SALTO_ATENCION + 4 * (bloque + v),
                   mult4f(wasm_f32x4_convert_i32x4(sumas[fila][v]), factor));
  }
  if (bloque < bloques) {
    multiplica_parejas(filas, 1, ANCHO_CABEZA / 2, consultas, ANCHO,
                       claves + bloque * SALTO_BLOQUE_CLAVES, SALTO_PAREJA_CLAVE,
                       SALTO_BLOQUE_CLAVES, sumas);
    for (int fila = 0; fila < filas; fila++)
      escribe128(salida + fila * SALTO_ATENCION + 4 * bloque,
                 mult4f(wasm_f32x4_convert_i32x4(sumas[fila][0]), factor));
  }
}
// Suma a la salida (en i32) los valores de `bloques` bloques de 4 fichas, cada uno por su peso
EN_LINEA void suma_valores(const int filas, int bloques, const i16* pesos, const i8* valores,
                           i32* salida, const int salto_salida) {
  v128 sumas[4][8];
  for (int mitad = 0; mitad < 8; mitad += 4) {  // 16 de los 32 números de la cabeza cada vez
    multiplica_parejas(filas, 4, bloques * 2, pesos, SALTO_ATENCION, valores + mitad * 8,
                       SALTO_PAREJA_VALOR, 8, sumas);
    for (int fila = 0; fila < filas; fila++)
      for (int v = 0; v < 4; v++) {
        i32* destino = salida + fila * salto_salida + 4 * (mitad + v);
        escribe128(destino, wasm_i32x4_add(lee128(destino), sumas[fila][v]));
      }
  }
}
#endif

// De parecidos a pesos que suman 1, y a enteros de 16 bits. Si se pide, guarda a qué atiende.
// En la fila de cada uno van primero las fichas comunes, rellenas hasta múltiplo de 4, y luego las
// propias, también rellenas. Cada peso sale ya multiplicado por la escala del valor de su ficha
static void reparte(int capa, int cabeza, int filas, int comunes) {
  const int comunes4 = REDONDEA_ARRIBA(comunes, 4);
  for (int fila = 0; fila < filas; fila++) {
    f32* pesos = parecidos + fila * SALTO_ATENCION;
    int propias = lote[fila].indice + 1;
    int propias4 = REDONDEA_ARRIBA(propias, 4);
    int total = comunes4 + propias4;
    // al relleno no se atiende
    for (int i = comunes; i < comunes4; i++) pesos[i] = -1e9f;
    for (int i = propias; i < propias4; i++) pesos[comunes4 + i] = -1e9f;

    // softmax; la división por la suma se queda en `inverso` y se hace al usar cada peso
    v128 maximo = lee128(pesos);
    for (int i = 4; i < total; i += 4) maximo = maximo4f(maximo, lee128(pesos + i));
    maximo = repite4f(maximo_carriles(maximo));
    v128 suma = repite4f(0);
    for (int i = 0; i < total; i += 4) {
      v128 e = exp4(resta4f(lee128(pesos + i), maximo));
      suma = suma4f(suma, e);
      escribe128(pesos + i, e);
    }
    v128 inverso = repite4f(1.f / suma_carriles(suma));

    // media de todas las cabezas de las dos últimas capas
    if (capa >= CAPAS - 2 && lote[fila].atencion) {
      f32* media = lote[fila].atencion;
      if (capa == CAPAS - 2 && !cabeza) pon_ceros(media, total * 4);
      v128 parte = mult4f(inverso, repite4f(1.f / (2 * CABEZAS)));
      for (int i = 0; i < total; i += 4)
        escribe128(media + i, suma4f(lee128(media + i), mult4f(lee128(pesos + i), parte)));
    }

    // por la escala del valor de cada ficha
    const f32* escalas_comunes = ESCALAS_DE(cache_prefijo, CONTEXTO, capa, cabeza);
    const f32* escalas_propias = PROPIAS(ESCALAS_DE);
    maximo = repite4f(1e-20f);
    for (int i = 0; i < comunes4; i += 4) {
      v128 peso = mult4f(mult4f(lee128(pesos + i), inverso), lee128(escalas_comunes + i));
      maximo = maximo4f(maximo, peso);
      escribe128(pesos + i, peso);
    }
    for (int i = 0; i < propias4; i += 4) {
      v128 peso =
          mult4f(mult4f(lee128(pesos + comunes4 + i), inverso), lee128(escalas_propias + i));
      maximo = maximo4f(maximo, peso);
      escribe128(pesos + comunes4 + i, peso);
    }
#if MODO
    // a enteros de 16 bits
    f32 mayor = maximo_carriles(maximo);
    escalas_fila[fila] = mayor / 32767.f;
    v128 factor = repite4f(32767.f / mayor);
    i16* enteros = atencion_i16 + fila * SALTO_ATENCION;
    for (int i = 0; i < total; i += 4) {
      v128 cuatro = a_entero(mult4f(lee128(pesos + i), factor));
      wasm_v128_store64_lane(enteros + i, wasm_i16x8_narrow_i32x4(cuatro, cuatro), 0);
    }
#endif
  }
}
// Definidas más abajo
static void relee(int hueco, int comunes);
static void pon_ultimo_punto(int fila, int hueco);
static void tronco(int filas, int comunes, f32* estados);
static void entra(int filas, const i32* clases);
#if MODO == 0
static int usa_memoria = 1;
// Lo mismo que hacen las de abajo, en float32 y sin preocuparse de la velocidad
static void atiende(int capa, int cabeza, int filas, int comunes) {
  const int comunes4 = REDONDEA_ARRIBA(comunes, 4), bloques_comunes = comunes4 / 4;
  for (int fila = 0; fila < filas; fila++) {
    const f32* consulta = consultas_f32 + fila * ANCHO + cabeza * ANCHO_CABEZA;
    f32* salida = parecidos + fila * SALTO_ATENCION;
    int bloques = bloques_comunes + (lote[fila].indice >> 2) + 1;
    for (int bloque = 0; bloque < bloques; bloque++) {
      const f32* claves =
          bloque < bloques_comunes
              ? CLAVES_DE(cache_prefijo, CONTEXTO, capa, cabeza) + bloque * ANCHO * 4
              : PROPIAS(CLAVES_DE) + (bloque - bloques_comunes) * ANCHO * 4;
      v128 suma = repite4f(0);
      for (int i = 0; i < ANCHO_CABEZA; i++)
        suma = suma4f(suma, mult4f(wasm_v128_load32_splat(consulta + i), lee128(claves + 4 * i)));
      escribe128(salida + 4 * bloque, mult4f(suma, repite4f(1 / RAIZ_ANCHO_CABEZA)));
    }
  }
  reparte(capa, cabeza, filas, comunes);
  for (int fila = 0; fila < filas; fila++) {
    f32* salida = salida_lote + fila * ANCHO + cabeza * ANCHO_CABEZA;
    f32* pesos = parecidos + fila * SALTO_ATENCION;
    v128 suma[8];
    for (int i = 0; i < 8; i++) suma[i] = repite4f(0);
    for (int t = 0; t < comunes4 + lote[fila].indice + 1; t++) {
      if (t >= comunes && t < comunes4) continue;
      int ficha = t < comunes4 ? t : t - comunes4;  // cuál es dentro de su caché
      const f32* valores =
          (t < comunes4 ? VALORES_DE(cache_prefijo, CONTEXTO, capa, cabeza) : PROPIAS(VALORES_DE)) +
          (ficha >> 1) * ANCHO * 2;
      v128 peso = repite4f(pesos[t]);
      for (int i = 0; i < 8; i++) {
        v128 a = lee128(valores + 8 * i), b = lee128(valores + 8 * i + 4);
        v128 de_la_ficha =
            ficha & 1 ? wasm_i32x4_shuffle(a, b, 1, 3, 5, 7) : wasm_i32x4_shuffle(a, b, 0, 2, 4, 6);
        suma[i] = suma4f(suma[i], mult4f(peso, de_la_ficha));
      }
    }
    for (int i = 0; i < 8; i++) escribe128(salida + 4 * i, suma[i]);
  }
}
static void avanza(const int* huecos, int filas, int comunes) {
  if (!usa_memoria)
    for (int fila = 0; fila < filas; fila++) relee(huecos[fila], comunes);
  for (int fila = 0; fila < filas; fila++) pon_ultimo_punto(fila, huecos[fila]);
  entra(filas, indices_lote);
  tronco(filas, comunes, salida_lote);
}
#else
// Pasa a f32, en su sitio, lo que suma_valores ha dejado en i32
EN_LINEA void a_flotante(int fila, int cabeza) {
  v128 escala = repite4f(escalas_fila[fila]);
  f32* salida = salida_lote + fila * ANCHO + cabeza * ANCHO_CABEZA;
  for (int i = 0; i < ANCHO_CABEZA; i += 4)
    escribe128(salida + i, mult4f(wasm_f32x4_convert_i32x4(lee128(salida + i)), escala));
}
//[ver motor
static int usa_memoria = 1;  // 1 recuerda lo que ya ha leído; 0 lo relee en cada punto

// Una cabeza de atención. Varios dibujos avanzan a la vez, uno por fila, y todos
// empiezan por tu trazo: está leído una vez, en cache_prefijo, y lo comparten.
// Lo de cada uno va aparte.
static void atiende(int capa, int cabeza, int filas, int comunes) {
  const int comunes4 = REDONDEA_ARRIBA(comunes, 4), bloques_comunes = comunes4 / 4;
  int fila = 0;
  const i16* consultas = consultas_i16 + cabeza * ANCHO_CABEZA;
  const i16* pesos = atencion_i16;
  i32* salida = (i32*)salida_lote + cabeza * ANCHO_CABEZA;
  const i8* claves = CLAVES_DE(cache_prefijo, CONTEXTO, capa, cabeza);
  const i8* valores = VALORES_DE(cache_prefijo, CONTEXTO, capa, cabeza);
  const v128 factor =
      repite4f(factor_parecido[capa] / (RAIZ_ANCHO_CABEZA * ESCALA_CLAVE * ESCALA_CONSULTA));

  // ¿qué parte importa ahora? De tu trazo y, luego, de lo que lleva cada uno
  for (; fila + 4 <= filas; fila += 4)
    compara_claves(4, bloques_comunes, consultas + fila * ANCHO, claves,
                   parecidos + fila * SALTO_ATENCION, factor);
  for (; fila < filas; fila++)
    compara_claves(1, bloques_comunes, consultas + fila * ANCHO, claves,
                   parecidos + fila * SALTO_ATENCION, factor);
  for (fila = 0; fila < filas; fila++)
    compara_claves(1, lote[fila].indice / 4 + 1, consultas + fila * ANCHO, PROPIAS(CLAVES_DE),
                   parecidos + fila * SALTO_ATENCION + comunes4, factor);

  reparte(capa, cabeza, filas, comunes);  // atención que suma 1

  // la mezcla de valores que pide cada uno
  for (fila = 0; fila < filas; fila++) pon_ceros(salida + fila * ANCHO, ANCHO_CABEZA * 4);
  for (fila = 0; fila + 2 <= filas; fila += 2)
    suma_valores(2, bloques_comunes, pesos + fila * SALTO_ATENCION, valores, salida + fila * ANCHO,
                 ANCHO);
  for (; fila < filas; fila++)
    suma_valores(1, bloques_comunes, pesos + fila * SALTO_ATENCION, valores, salida + fila * ANCHO,
                 ANCHO);
  for (fila = 0; fila < filas; fila++) {
    suma_valores(1, lote[fila].indice / 4 + 1, pesos + fila * SALTO_ATENCION + comunes4,
                 PROPIAS(VALORES_DE), salida + fila * ANCHO, ANCHO);
    a_flotante(fila, cabeza);
  }
}
// Un punto más para cada uno de los dibujos: en cada fila va el de huecos[fila]
static void avanza(const int* huecos, int filas, int comunes) {
  // sin memoria: tu trazo y el suyo, enteros
  if (!usa_memoria)
    for (int fila = 0; fila < filas; fila++) relee(huecos[fila], comunes);
  // el último punto de cada uno
  for (int fila = 0; fila < filas; fila++) pon_ultimo_punto(fila, huecos[fila]);
  entra(filas, indices_lote);
  tronco(filas, comunes, salida_lote);
}
//]
#endif

#if MODO
// Ocho números por `escala`, redondeados
EN_LINEA v128 a_i16(const f32* origen, v128 escala) {
  return wasm_i16x8_narrow_i32x4(a_entero(mult4f(lee128(origen), escala)),
                                 a_entero(mult4f(lee128(origen + 4), escala)));
}
// Pone la clave de una cabeza en su carril (0 a 3) del bloque de 4 fichas, repartida por parejas de
// números; las otras 3 fichas no cambian
EN_LINEA void guarda_clave(NumCache* bloque, int carril, const i8* clave) {
  v128 es_su_carril =
      wasm_i16x8_eq(wasm_i16x8_const(0, 1, 2, 3, 0, 1, 2, 3), wasm_i16x8_splat(carril));
  for (int j = 0; j < 2; j++) {
    v128 parejas = lee128(clave + 16 * j);  // 8 parejas de números
// Las parejas a y b van en el vector v de la mitad j del bloque
#  define INTERCALA(v, a, b)                                                                       \
    {                                                                                              \
      v128 habia = lee128(bloque + 64 * j + 16 * v);                                               \
      escribe128(bloque + 64 * j + 16 * v,                                                         \
                 wasm_v128_bitselect(wasm_i16x8_shuffle(parejas, parejas, a, a, a, a, b, b, b, b), \
                                     habia, es_su_carril));                                        \
    }
    INTERCALA(0, 0, 1);
    INTERCALA(1, 2, 3);
    INTERCALA(2, 4, 5);
    INTERCALA(3, 6, 7);
#  undef INTERCALA
  }
}
// Pone el valor de una cabeza en los bytes pares (carril 0) o impares (1) del bloque de 2 fichas
EN_LINEA void guarda_valor(NumCache* bloque, int carril, const i8* valor) {
  for (int i = 0; i < 4; i++) {
    v128 ocho = wasm_u16x8_load8x8(valor + 8 * i), habia = lee128(bloque + 16 * i);
    escribe128(
        bloque + 16 * i,
        carril ? wasm_v128_or(wasm_v128_and(habia, wasm_i16x8_splat(255)), wasm_i16x8_shl(ocho, 8))
               : wasm_v128_or(wasm_v128_and(habia, wasm_i16x8_splat(-256)), ocho));
  }
}
#endif

// Toma las consultas, claves y valores que M_QKV ha dejado en borrador_mlp para una fila: guarda la
// clave y el valor de cada cabeza en la caché de la fila, y la consulta en consultas_i16 (o _f32)
EN_LINEA void guarda_en_cache(int fila, int capa) {
  f32* consultas = borrador_mlp + fila * ANCHO_MLP;
  f32* claves = consultas + ANCHO;
  f32* valores = claves + ANCHO;
  const FilaLote* sitio = lote + fila;
  int indice = sitio->indice;
  for (int cabeza = 0; cabeza < CABEZAS; cabeza++) {
    normaliza_y_gira(consultas + cabeza * ANCHO_CABEZA, sitio->posicion);
    normaliza_y_gira(claves + cabeza * ANCHO_CABEZA, sitio->posicion);
    const f32* clave = claves + cabeza * ANCHO_CABEZA;
    const f32* valor = valores + cabeza * ANCHO_CABEZA;
    NumCache* bloque_claves =
        CLAVES_DE(sitio->cache, sitio->capacidad, capa, cabeza) + (indice >> 2) * ANCHO * 4;
    NumCache* bloque_valores =
        VALORES_DE(sitio->cache, sitio->capacidad, capa, cabeza) + (indice >> 1) * ANCHO * 2;
    int carril_clave = indice & 3, carril_valor = indice & 1;
#if MODO == 0
    for (int i = 0; i < ANCHO_CABEZA; i++) {
      bloque_claves[i * 4 + carril_clave] = clave[i];
      bloque_valores[i * 2 + carril_valor] = valor[i];
      consultas_f32[fila * ANCHO + cabeza * ANCHO_CABEZA + i] =
          consultas[cabeza * ANCHO_CABEZA + i] * factor_parecido[capa];
    }
    ESCALAS_DE(sitio->cache, sitio->capacidad, capa, cabeza)[indice] = 1;
#else
    v128 maximo = repite4f(1e-20f);
    for (int i = 0; i < ANCHO_CABEZA; i += 4)
      maximo = maximo4f(maximo, wasm_f32x4_abs(lee128(valor + i)));
    f32 mayor = maximo_carriles(maximo);
    ESCALAS_DE(sitio->cache, sitio->capacidad, capa, cabeza)[indice] = mayor / 127.f;

    i8 enteros[64] __attribute__((aligned(16)));  // la clave en i8 y, desde el 32, el valor
    const f32* consulta = consultas + cabeza * ANCHO_CABEZA;
    v128 escala_clave = repite4f(ESCALA_CLAVE);
    v128 escala_valor = repite4f(127.f / mayor);
    v128 escala_consulta = repite4f(ESCALA_CONSULTA);
    for (int i = 0; i < ANCHO_CABEZA; i += 16) {
      escribe128(enteros + i, wasm_i8x16_narrow_i16x8(a_i16(clave + i, escala_clave),
                                                      a_i16(clave + i + 8, escala_clave)));
      escribe128(enteros + 32 + i, wasm_i8x16_narrow_i16x8(a_i16(valor + i, escala_valor),
                                                           a_i16(valor + i + 8, escala_valor)));
    }
    for (int i = 0; i < ANCHO_CABEZA; i += 8)
      escribe128(consultas_i16 + fila * ANCHO + cabeza * ANCHO_CABEZA + i,
                 a_i16(consulta + i, escala_consulta));
    guarda_clave(bloque_claves, carril_clave, enteros);
    guarda_valor(bloque_valores, carril_valor, enteros + 32);
#endif
  }
}
// Pasa las filas del lote por la red: lo que hay en residuo entra y los estados finales salen. Las
// `comunes` primeras fichas de cache_prefijo son comunes a todas las filas.
static void tronco(int filas, int comunes, f32* estados) {
  for (int capa = 0; capa < CAPAS; capa++) {
    Matriz* matrices_capa = matrices + M_CAPA_0 + MATRICES_CAPA * capa;

    // atención
    for (int fila = 0; fila < filas; fila++)
      normaliza(borrador_ancho + fila * ANCHO, residuo + fila * ANCHO, ganancia_atencion[capa]);
    multiplica(matrices_capa + M_QKV, filas, borrador_ancho, ANCHO, borrador_mlp, ANCHO_MLP);
    for (int fila = 0; fila < filas; fila++) guarda_en_cache(fila, capa);
    for (int fila = 0; fila < filas; fila++)
      mult_hechas += 2. * ANCHO * (comunes + lote[fila].indice + 1);
    for (int cabeza = 0; cabeza < CABEZAS; cabeza++) atiende(capa, cabeza, filas, comunes);
    multiplica(matrices_capa + M_ATENCION, filas, salida_lote, ANCHO, borrador_ancho, ANCHO);
    for (int i = 0; i < filas * ANCHO / 4; i++)
      escribe128(residuo + 4 * i, suma4f(lee128(residuo + 4 * i), lee128(borrador_ancho + 4 * i)));

    // MLP: la activación es el cuadrado de la parte positiva
    for (int fila = 0; fila < filas; fila++)
      normaliza(borrador_ancho + fila * ANCHO, residuo + fila * ANCHO, ganancia_mlp[capa]);
    multiplica(matrices_capa + M_MLP_ENTRADA, filas, borrador_ancho, ANCHO, borrador_mlp,
               ANCHO_MLP);
    for (int i = 0; i < filas * ANCHO_MLP / 4; i++) {
      v128 a = maximo4f(repite4f(0), lee128(borrador_mlp + 4 * i));
      escribe128(borrador_mlp + 4 * i, mult4f(a, a));
    }
    multiplica(matrices_capa + M_MLP_SALIDA, filas, borrador_mlp, ANCHO_MLP, borrador_ancho, ANCHO);
    for (int i = 0; i < filas * ANCHO / 4; i++)
      escribe128(residuo + 4 * i, suma4f(lee128(residuo + 4 * i), lee128(borrador_ancho + 4 * i)));
  }
  for (int fila = 0; fila < filas; fila++)
    normaliza(estados + fila * ANCHO, residuo + fila * ANCHO, ganancia_final);
}

// ---------- entrada: rasgos de cada ficha
// Lo que entra en la red con una ficha; los campos son los de Rama
typedef struct {
  f32 x, y, x_anterior, y_anterior, x_inicio, y_inicio;
  i32 pluma;
} Punto;
static Punto* historial;  // lo que entró en cada punto de cada rama, para poder releerlo
// Los RASGOS de una ficha: ondas de la posición, de lo avanzado desde el punto anterior (por 4) y
// de lo avanzado desde el inicio del trazo, y qué pluma es, todo por .35. La ficha de inicio solo
// lleva la pluma
static void rasgos(f32* salida, f32 x, f32 y, f32 x_anterior, f32 y_anterior, f32 x_inicio,
                   f32 y_inicio, int pluma) {
  pon_ceros(salida, SALTO_RASGOS * 4);
  if (pluma != PLUMA_INICIO) {
    ondas(x, salida);
    ondas(y, salida + 16);
    ondas((x - x_anterior) * 4, salida + 32);
    ondas((y - y_anterior) * 4, salida + 48);
    ondas(x - x_inicio, salida + 64);
    ondas(y - y_inicio, salida + 80);
  }
  salida[96 + pluma] = 1;
  for (int i = 0; i < RASGOS; i++) salida[i] *= .35f;
}
// De los rasgos (en borrador_mlp) al residuo, más el vector de la clase de cada fila si la tiene
static void entra(int filas, const i32* clases) {
  multiplica(matrices + M_ENTRADA, filas, borrador_mlp, SALTO_RASGOS, residuo, ANCHO);
  for (int fila = 0; fila < filas; fila++)
    if (clases[fila] >= 0) {
      f32* destino = residuo + fila * ANCHO;
      f32* vector = vectores_clase + clases[fila] * ANCHO;
      for (int j = 0; j < ANCHO; j += 4)
        escribe128(destino + j, suma4f(lee128(destino + j), lee128(vector + j)));
    }
}

// ---------- salida: pluma, x, y
// De logits a probabilidades, en su sitio (softmax). n: múltiplo de 4
static void a_probabilidades(f32* logits, int n) {
  v128 maximo = lee128(logits), suma = repite4f(0), inverso;
  for (int i = 4; i < n; i += 4) maximo = maximo4f(maximo, lee128(logits + i));
  maximo = repite4f(maximo_carriles(maximo));
  for (int i = 0; i < n; i += 4) {
    v128 e = exp4(resta4f(lee128(logits + i), maximo));
    suma = suma4f(suma, e);
    escribe128(logits + i, e);
  }
  inverso = repite4f(1.f / suma_carriles(suma));
  for (int i = 0; i < n; i += 4) escribe128(logits + i, mult4f(lee128(logits + i), inverso));
}
// suma los logits absolutos y los relativos a la casilla actual: el de la casilla i es
// absolutos[i] + relativos[128 + i - actual], sin salirse de los extremos
static void junta_logits(f32* salida, const f32* absolutos, int actual) {
  // en estirados[256 + d], el logit de la distancia d; los extremos se repiten hasta donde falta
  static f32 estirados[SALTO_LOGITS];
  const f32* relativos = absolutos + CASILLAS;
  for (int i = 0; i < 128; i += 4) escribe128(estirados + i, repite4f(relativos[0]));
  copia(estirados + 128, relativos, 260 * 4);  // los 3 de más los pisa el bucle siguiente
  for (int i = 385; i < 516; i++) estirados[i] = relativos[256];
  const f32* desde_actual = estirados + 256 - actual;
  for (int i = 0; i < CASILLAS; i += 4)
    escribe128(salida + i, suma4f(lee128(absolutos + i), lee128(desde_actual + i)));
}
// 32 bits al azar (generador PCG)
static u32 azar(u64* estado) {
  u64 antes = *estado;
  *estado = antes * 6364136223846793005ull + 1442695040888963407ull;
  u32 mezcla = (u32)(((antes >> 18) ^ antes) >> 27), giro = (u32)(antes >> 59);
  return (mezcla >> giro) | (mezcla << ((32 - giro) & 31));
}
// Al azar entre 0 y 1, sin llegar a 1
EN_LINEA f32 azar_0a1(u64* estado) {
  return (azar(estado) >> 8) * (1.f / 16777216.f);
}
// La casilla en la que cae una coordenada, de 0 a 255
static inline int casilla(f32 coordenada) {
  return coordenada < 0 ? 0 : coordenada > 255 ? 255 : (int)coordenada;
}
// elige con corte min-p y top-p (sobre las probabilidades a temperatura 1) y luego temperatura.
// Devuelve la opción elegida y suma a *log_prob el logaritmo de su probabilidad a temperatura 1.
// Por debajo de temperatura .02 elige siempre la más probable. n: múltiplo de 4, hasta 256
static int elige(const f32* logits, int n, f32 temperatura, f32 min_p, f32 top_p, u64* estado_azar,
                 f32* log_prob) {
  // probabilidades sin dividir por la suma: la mayor vale 1
  static f32 prob[256], candidatas[256];
  v128 maximo = lee128(logits), suma = repite4f(0);
  for (int i = 4; i < n; i += 4) maximo = maximo4f(maximo, lee128(logits + i));
  maximo = repite4f(maximo_carriles(maximo));
  for (int i = 0; i < n; i += 4) {
    v128 e = exp4(resta4f(lee128(logits + i), maximo));
    suma = suma4f(suma, e);
    escribe128(prob + i, e);
  }
  f32 total = suma_carriles(suma);
  int elegida = 0;
  if (temperatura < .02f) {
    for (int i = 1; i < n; i++)
      if (prob[i] > prob[elegida]) elegida = i;
  } else {
    // min_p hace de corte: las que no lleguen se descartan
    if (min_p > 1) min_p = 1;
    if (top_p < 1) {
      // las que pasan min-p, de mayor a menor; el corte sube hasta la que completa top_p
      int cuantas = 0;
      for (int i = 0; i < n; i++)
        if (prob[i] >= min_p) {
          f32 nueva = prob[i];
          int j = cuantas++;
          for (; j > 0 && candidatas[j - 1] < nueva; j--) candidatas[j] = candidatas[j - 1];
          candidatas[j] = nueva;
        }
      f32 acumulada = 0;
      int j = 0;
      for (; j < cuantas; j++) {
        acumulada += candidatas[j];
        if (acumulada >= top_p * total) break;
      }
      if (j < cuantas && candidatas[j] > min_p) min_p = candidatas[j];
    }
    // candidatas: ahora, la de cada opción a la temperatura pedida, o 0 si no pasa el corte
    v128 corte = repite4f(min_p), inversa_temperatura = repite4f(1.f / temperatura);
    suma = repite4f(0);
    for (int i = 0; i < n; i += 4) {
      v128 e = lee128(prob + i), pasa = wasm_f32x4_ge(e, corte);
      if (temperatura != 1.f)
        e = exp4(mult4f(resta4f(lee128(logits + i), maximo), inversa_temperatura));
      e = wasm_v128_and(e, pasa);
      suma = suma4f(suma, e);
      escribe128(candidatas + i, e);
    }
    f32 sorteo = azar_0a1(estado_azar) * suma_carriles(suma), acumulada = 0;
    elegida = -1;
    int ultima = 0;  // por si el redondeo deja el sorteo por encima de todas
    for (int i = 0; i < n; i++)
      if (candidatas[i] > 0) {
        ultima = i;
        acumulada += candidatas[i];
        if (acumulada > sorteo) {
          elegida = i;
          break;
        }
      }
    if (elegida < 0) elegida = ultima;
  }
  *log_prob += (f32)logaritmo(prob[elegida] / total);
  return elegida;
}
// Suma de a[i]·b[i] a lo largo de ANCHO números
EN_LINEA f32 producto_escalar(const f32* a, const f32* b) {
  v128 suma = repite4f(0);
  for (int i = 0; i < ANCHO; i += 4) suma = suma4f(suma, mult4f(lee128(a + i), lee128(b + i)));
  return suma_carriles(suma);
}
// Los 3 logits de la pluma siguiente (línea, trazo, acabado) y un cuarto de relleno
static void logits_pluma(const f32* estado, f32* salida) {
  for (int k = 0; k < 3; k++) salida[k] = producto_escalar(estado, pesos_pluma[k]) + sesgo_pluma[k];
  salida[3] = -1e9f;
}
// la nota que se pone la red al levantar el lápiz
static f32 nota(const f32* estado) {
  return producto_escalar(estado, pesos_nota) + sesgo_nota[0];
}
// salida = estado + vector de la pluma elegida (línea o trazo): lo que entra en M_X
EN_LINEA void suma_pluma(f32* salida, const f32* estado, int pluma) {
  for (int i = 0; i < ANCHO; i += 4)
    escribe128(salida + i, suma4f(lee128(estado + i), lee128(vector_pluma[pluma] + i)));
}
// Añade a cada fila de estado_punto la casilla x elegida, y la deja lista para M_Y:
// estado_punto += M_MEZCLA_X · max(0, estado_punto + vector de esa x)
static void suma_x(int filas, const i32* casillas_x) {
  for (int fila = 0; fila < filas; fila++) {
    const f32* estado = estado_punto + fila * ANCHO;
    const f32* vector = vectores_x + casillas_x[fila] * ANCHO;
    f32* salida = borrador_ancho + fila * ANCHO;
    for (int j = 0; j < ANCHO; j += 4)
      escribe128(salida + j, maximo4f(repite4f(0), suma4f(lee128(estado + j), lee128(vector + j))));
  }
  multiplica(matrices + M_MEZCLA_X, filas, borrador_ancho, ANCHO, residuo, ANCHO);
  for (int i = 0; i < filas * ANCHO / 4; i++)
    escribe128(estado_punto + 4 * i, suma4f(lee128(estado_punto + 4 * i), lee128(residuo + 4 * i)));
}

// ---------- interfaz: memoria y pesos
// Lo que lleva EXPORTA se puede llamar desde fuera; lo hacen trabajador.js y las pruebas
// Dirección de la zona i, para leerla o escribirla desde fuera
EXPORTA(buf) void* buf(int i) {
  void* zonas[] = {
      puntos_prefijo,   // 0
      prob_clases,      // 1
      mapa,             // 2
      resultado_paso,   // 3
      buzon_pesos,      // 4
      atencion_media,   // 5
      estados_rama,     // 6
      estados_prefijo,  // 7
      indices_lote,     // 8
      vectores_clase,   // 9
      ganancia_final,   // 10
      factor_parecido,  // 11
      pesos_pluma,      // 12
      sesgo_pluma,      // 13
      vector_pluma,     // 14
      logits_eje,       // 15
      pesos_ondas_x,    // 16
      pesos_nota,       // 17
      sesgo_nota,       // 18
  };
  return zonas[i];
}
// Dónde van las ganancias de una capa: cual 0, antes de la atención; 1, antes del MLP
EXPORTA(ganancia) f32* ganancia(int capa, int cual) {
  return cual ? ganancia_mlp[capa] : ganancia_atencion[capa];
}
// Dónde van los sesgos de una matriz
EXPORTA(sesgo) f32* sesgo(int id) {
  return matrices[id].sesgo;
}
// Bytes de memoria en uso
EXPORTA(usada) u32 usada(void) {
  return cima;
}
// Reserva toda la memoria para tantas ramas y tabula los giros. Devuelve los bytes en uso, o 0 si
// ya estaba hecho
EXPORTA(inicia) int inicia(int cuantas_ramas) {
  if (num_ramas) return 0;
  num_ramas = cuantas_ramas;
  max_filas = num_ramas < FILAS_LECTURA ? FILAS_LECTURA : num_ramas;
  int id = M_CAPA_0;
  reserva_matriz(M_ENTRADA, ANCHO, RASGOS);
  reserva_matriz(M_CLASES, CLASES, ANCHO);
  reserva_matriz(M_X, LOGITS_EJE, ANCHO);
  reserva_matriz(M_Y, LOGITS_EJE, ANCHO);
  reserva_matriz(M_MEZCLA_X, ANCHO, ANCHO);
  for (int capa = 0; capa < CAPAS; capa++) {
    reserva_matriz(id++, 3 * ANCHO, ANCHO);  // M_QKV
    reserva_matriz(id++, ANCHO, ANCHO);      // M_ATENCION
    reserva_matriz(id++, ANCHO_MLP, ANCHO);  // M_MLP_ENTRADA
    reserva_matriz(id++, ANCHO, ANCHO_MLP);  // M_MLP_SALIDA
  }
  // los 4 y los 2 son bytes por número
  ramas = reserva(num_ramas * sizeof(Rama));
  vectores_clase = reserva(CLASES * ANCHO * 4);
  vectores_x = reserva(CASILLAS * ANCHO * 4);
  puntos_prefijo = reserva(CONTEXTO * 3 * 4);
  prob_clases = reserva(CONTEXTO * CLASES * 4);
  mapa = reserva(LADO_MAPA * LADO_MAPA * 4);
  resultado_paso = reserva(num_ramas * DATOS_POR_RAMA * 4);
  buzon_pesos = reserva(ANCHO_MLP * ANCHO * 4 + ANCHO_MLP * 4);
  atencion_media = reserva((num_ramas + 1) * SALTO_ATENCION * 4);
  estados_rama = reserva((num_ramas + MAX_CLASES_MAPA) * ANCHO * 4);
  estados_prefijo = reserva(CONTEXTO * ANCHO * 4);
  indices_lote = reserva(max_filas * 4 + MAX_CLASES_MAPA * 8);
  entradas_empaquetadas = reserva(max_filas * ANCHO_MLP * sizeof(Entrada));
  escalas_fila = reserva(max_filas * 4);
  sumas_fila = reserva(max_filas * 4);
  residuo = reserva(max_filas * ANCHO * 4);
  borrador_ancho = reserva(max_filas * ANCHO * 4);
  borrador_mlp = reserva(max_filas * ANCHO_MLP * 4);
  salida_lote = reserva(max_filas * ANCHO * 4);
  parecidos = reserva(max_filas * SALTO_ATENCION * 4);
  atencion_i16 = reserva(max_filas * SALTO_ATENCION * 2);
  consultas_i16 = reserva(max_filas * ANCHO * 2);
  estado_punto = reserva(max_filas * ANCHO * 4);
  logits_eje = reserva(max_filas * SALTO_LOGITS * 4);
#if MODO == 0
  consultas_f32 = reserva(max_filas * ANCHO * 4);
#endif
  lote = reserva(max_filas * sizeof(FilaLote));
  cache_prefijo = reserva(BYTES_CACHE);
  cache_ramas = reserva(BYTES_CACHE * num_ramas);
  historial = reserva(num_ramas * CONTEXTO * sizeof(Punto));
  cache_mapa = reserva(BYTES_CAPA(CONTEXTO_MAPA) * CAPAS * MAX_CLASES_MAPA);
  // giros: 16 frecuencias, 1000^(-i/16) (6,9 es ln 1000), por cada posición
  for (int i = 0; i < 16; i++) {
    f64 frecuencia = exponencial(-(f64)i / 16 * 6.907755278982137);
    for (int posicion = 0; posicion < CONTEXTO; posicion++) {
      f64 seno, coseno;
      seno_coseno(posicion * frecuencia, &seno, &coseno);
      cosenos[posicion][i] = (f32)coseno;
      senos[posicion][i] = (f32)seno;
    }
  }
  return (int)cima;
}
// coloca unas cuantas filas seguidas de una matriz, leídas de buzon_pesos: enteros i8 por filas
// y, detrás (en buzon_pesos+ANCHO_MLP*ANCHO), una escala por fila. En MODO 0, float32
EXPORTA(carga) void carga(int id, int primera_fila, int cuantas) {
  Matriz* matriz = matrices + id;
  int columnas = matriz->columnas, columnas16 = REDONDEA_ARRIBA(columnas, 16);
  const f32* escalas = buzon_pesos + ANCHO_MLP * ANCHO;
  for (int f = 0; f < cuantas; f++) {
    int fila = primera_fila + f;
    int inicio_panel = fila / SALIDAS_PANEL * SALIDAS_PANEL;  // la primera fila de su panel
    int puesto = fila - inicio_panel;
    matriz->escala[fila] = escalas[f];
    Peso* destino = (Peso*)matriz->pesos + inicio_panel * columnas16;
#if MODO == 0
    for (int i = 0; i < columnas; i++)
      destino[i * SALIDAS_PANEL + puesto] = buzon_pesos[f * columnas + i];
#else
    const i8* origen = (i8*)buzon_pesos + f * columnas;
    for (int i = 0; i < columnas; i++)
      destino[i / ENTRADAS_GRUPO * SALIDAS_PANEL * ENTRADAS_GRUPO + puesto * ENTRADAS_GRUPO +
              i % ENTRADAS_GRUPO] = origen[i] + (MODO == 2 ? PESO_MAX : 0);
#  if MODO == 4
    int suma = 0;
    for (int i = 0; i < columnas; i++) suma += origen[i];
    matriz->correccion[fila] = -128 * suma;
    // ¿puede desbordar una ventana de 16? Un carril de i16 junta las entradas 0 y 1 de sus cuatro
    // grupos, y otro las 2 y 3. Como las entradas llegan a 255, ni la suma de sus pesos positivos
    // ni la de los negativos puede pasar de 128
    for (int i = 0; i < columnas; i += 16)
      for (int carril = 0; carril < 2; carril++) {
        int positivos = 0, negativos = 0;
        for (int j = i; j < columnas && j < i + 16; j++)
          if ((j >> 1 & 1) == carril) {
            if (origen[j] > 0)
              positivos += origen[j];
            else
              negativos -= origen[j];
          }
        if (positivos > 128 || negativos > 128) matriz->ventanas[fila / SALIDAS_PANEL] = 8;
      }
#  else
    // ¿puede desbordar una ventana de 16? Las entradas llegan a 127. Solo lo usa el modo 1
    for (int i = 0; i < columnas; i += 16) {
      int suma = 0;
      for (int j = i; j < columnas && j < i + 16; j++)
        suma += origen[j] < 0 ? -origen[j] : origen[j];
      if (suma * 127 > 32767) matriz->ventanas[fila / SALIDAS_PANEL] = 8;
    }
#  endif
#endif
  }
}
// con todos los pesos dentro, tabula lo que depende solo de x
EXPORTA(lista) void lista(void) {
  for (int x = 0; x < CASILLAS; x++) {
    f32 ondas_x[16];
    ondas(x + .5f, ondas_x);
    for (int i = 0; i < ANCHO; i++) {
      f64 suma = 0;
      for (int j = 0; j < 16; j++) suma += (f64)pesos_ondas_x[i][j] * ondas_x[j];
      vectores_x[x * ANCHO + i] = (f32)suma;
    }
  }
  fichas_prefijo = 0;
}
#if MODO == 2
// Qué instrucción hay detrás del producto relajado: 0 ARM (sdot), 1 VNNI, 2 vpmaddubsw (el
// módulo del modo 4 va mejor), 3 otra cosa
EXPORTA(huella) int huella(void) {
  static volatile v128 todo_127, todo_menos_1, todo_0;
  todo_127 = wasm_i8x16_splat(127);
  todo_menos_1 = wasm_i8x16_splat(-1);
  todo_0 = wasm_i32x4_splat(0);
  int en_i32 = wasm_i32x4_extract_lane(
      wasm_i32x4_relaxed_dot_i8x16_i7x16_add(todo_127, todo_menos_1, todo_0), 0);
  int en_i16 =
      wasm_i16x8_extract_lane(wasm_i16x8_relaxed_dot_i8x16_i7x16(todo_menos_1, todo_menos_1), 0);
  return en_i32 == 129540                    ? 1  // 4·127·255
         : en_i32 == 65534 && en_i16 == -510 ? 2  // 2·32767 (saturado); -1·255·2
         : en_i32 == -508                    ? 0  // 4·127·(-1)
                                             : 3;
}
#endif
// Para las pruebas: cuántos paneles han quedado con ventana de 8
EXPORTA(ventanas) int ventanas(void) {
  int cuantas = 0;
  for (int i = 0; i < NUM_MATRICES; i++)
    for (int panel = 0; panel * SALIDAS_PANEL < matrices[i].filas; panel++)
      if (matrices[i].ventanas) cuantas += matrices[i].ventanas[panel] == 8;
  return cuantas;
}

// ---------- interfaz: leer el prefijo
// Lo que entra en la ficha i del prefijo: 0 = inicio, i = punto i-1 de puntos_prefijo
static void lee_ficha(int i, f32* x, f32* y, f32* x_anterior, f32* y_anterior, f32* x_inicio,
                      f32* y_inicio, int* pluma) {
  *x = *y = *x_anterior = *y_anterior = *x_inicio = *y_inicio = 0;
  *pluma = PLUMA_INICIO;
  if (!i) return;
  const f32* punto = puntos_prefijo + 3 * (i - 1);
  *x = punto[0];
  *y = punto[1];
  *pluma = punto[2] != 0;  // PLUMA_TRAZO o PLUMA_LINEA
  if (i > 1) {
    *x_anterior = punto[-3];
    *y_anterior = punto[-2];
  }
  int inicio = i;
  while (inicio > 1 && puntos_prefijo[3 * (inicio - 1) + 2] == 0) inicio--;
  *x_inicio = puntos_prefijo[3 * (inicio - 1)];
  *y_inicio = puntos_prefijo[3 * (inicio - 1) + 1];
}
// Prepara la entrada de una fila del lote: sus rasgos y su clase
static void pon_entrada(int fila, const Punto* punto, int clase) {
  rasgos(borrador_mlp + fila * SALTO_RASGOS, punto->x, punto->y, punto->x_anterior,
         punto->y_anterior, punto->x_inicio, punto->y_inicio, punto->pluma);
  indices_lote[fila] = clase;
}
// Pone en una fila del lote la próxima ficha de una rama, y la apunta en el historial
static void pon_ultimo_punto(int fila, int hueco) {
  Rama* rama = ramas + hueco;
  Punto* punto = historial + hueco * CONTEXTO + rama->propias;
  *punto = (Punto){rama->x,        rama->y,        rama->x_anterior, rama->y_anterior,
                   rama->x_inicio, rama->y_inicio, rama->pluma};
  pon_entrada(fila, punto, rama->clase);
  lote[fila] =
      FICHA_DE_RAMA(hueco, rama->propias, rama->posicion, atencion_media + hueco * SALTO_ATENCION);
}
// Como si no se hubiera guardado nada: pasa otra vez por la red el trazo de partida y todos los
// puntos que lleva la rama. Salen los mismos bits si el prefijo se leyó a ciegas, como aquí
static void relee(int hueco, int comunes) {
  Rama* rama = ramas + hueco;
  for (int desde = 0; desde < comunes;) {
    int filas = MINIMO(comunes - desde, FILAS_LECTURA);
    for (int fila = 0; fila < filas; fila++) {
      Punto punto;
      lee_ficha(desde + fila, &punto.x, &punto.y, &punto.x_anterior, &punto.y_anterior,
                &punto.x_inicio, &punto.y_inicio, &punto.pluma);
      pon_entrada(fila, &punto, -1);
      lote[fila] = FICHA_DEL_PREFIJO(desde + fila);
    }
    entra(filas, indices_lote);
    tronco(filas, 0, salida_lote);
    desde += filas;
  }
  for (int desde = 0; desde < rama->propias;) {
    int filas = MINIMO(rama->propias - desde, FILAS_LECTURA);
    for (int fila = 0; fila < filas; fila++) {
      pon_entrada(fila, historial + hueco * CONTEXTO + desde + fila, rama->clase);
      lote[fila] = FICHA_DE_RAMA(hueco, desde + fila, comunes + desde + fila, 0);
    }
    entra(filas, indices_lote);
    tronco(filas, comunes, salida_lote);
    desde += filas;
  }
}
// 1: cada punto se apoya en lo ya leído; 0: lo relee todo en cada paso
EXPORTA(recuerda) void recuerda(int si) {
  usa_memoria = si;
}
// Multiplicaciones hechas desde la última vez que se preguntó
EXPORTA(multiplicaciones) f64 multiplicaciones(void) {
  f64 hechas = mult_hechas;
  mult_hechas = 0;
  return hechas;
}
// Procesa las fichas [desde, hasta) del prefijo (0 = inicio, i = punto i-1 de puntos_prefijo), a
// ciegas (clase -1) o con clase; deja en estados_prefijo el estado de cada una y, si se piden las
// probabilidades, en prob_clases las de cada clase. Las ramas que hubiera se acaban
EXPORTA(prefijo) void prefijo(int desde, int hasta, int clase, int probs) {
  if (hasta > CONTEXTO) hasta = CONTEXTO;
  for (int i = 0; i < num_ramas; i++) ramas[i].viva = 0;
  while (desde < hasta) {
    int filas = MINIMO(hasta - desde, FILAS_LECTURA);
    i32* clases = indices_lote;
    for (int fila = 0; fila < filas; fila++) {
      f32 xy[6];  // x, y, las del punto anterior y las del inicio del trazo
      int pluma;
      lee_ficha(desde + fila, xy, xy + 1, xy + 2, xy + 3, xy + 4, xy + 5, &pluma);
      rasgos(borrador_mlp + fila * SALTO_RASGOS, xy[0], xy[1], xy[2], xy[3], xy[4], xy[5], pluma);
      clases[fila] = clase;
      lote[fila] = FICHA_DEL_PREFIJO(desde + fila);
    }
    entra(filas, clases);
    lote[filas - 1].atencion = atencion_media + num_ramas * SALTO_ATENCION;
    tronco(filas, 0, estados_prefijo + desde * ANCHO);
    if (probs) {
      multiplica(matrices + M_CLASES, filas, estados_prefijo + desde * ANCHO, ANCHO,
                 prob_clases + desde * CLASES, CLASES);
      for (int i = 0; i < filas; i++) a_probabilidades(prob_clases + (desde + i) * CLASES, CLASES);
    }
    desde += filas;
  }
  fichas_prefijo = hasta;
}
// Mira a ciegas un final: los n puntos de puntos_prefijo que siguen al trazo, sin decirle a la red
// qué quería dibujar. No toca las ramas. Devuelve la fila de prob_clases
EXPORTA(mira) int mira(int n) {
  int desde = fichas_prefijo, filas = 0;
  const int hasta = MINIMO(fichas_prefijo + n, CONTEXTO);
  while (desde < hasta) {
    filas = MINIMO(hasta - desde, FILAS_LECTURA);
    for (int fila = 0; fila < filas; fila++) {
      f32 xy[6];  // x, y, las del punto anterior y las del inicio del trazo
      int pluma;
      lee_ficha(desde + fila, xy, xy + 1, xy + 2, xy + 3, xy + 4, xy + 5, &pluma);
      rasgos(borrador_mlp + fila * SALTO_RASGOS, xy[0], xy[1], xy[2], xy[3], xy[4], xy[5], pluma);
      indices_lote[fila] = -1;
      lote[fila] = FICHA_DEL_PREFIJO(desde + fila);
    }
    entra(filas, indices_lote);
    tronco(filas, 0, salida_lote);
    desde += filas;
  }
  if (filas) {
    multiplica(matrices + M_CLASES, 1, salida_lote + (filas - 1) * ANCHO, ANCHO,
               prob_clases + (hasta - 1) * CLASES, CLASES);
    a_probabilidades(prob_clases + (hasta - 1) * CLASES, CLASES);
  }
  return hasta - 1;
}
// Se queda con las n primeras fichas del prefijo. Las ramas que hubiera se acaban
EXPORTA(trunca) void trunca(int n) {
  if (n < fichas_prefijo) fichas_prefijo = n;
  for (int i = 0; i < num_ramas; i++) ramas[i].viva = 0;
}
// ---------- interfaz: las ramas
// Estado inicial del azar a partir de la semilla de una rama
EN_LINEA void siembra(u64* estado_azar, u32 semilla) {
  *estado_azar = ((u64)semilla * 0x9E3779B97F4A7C15ull) ^ 0xD1B54A32D192ED03ull;
  azar(estado_azar);
  azar(estado_azar);
}
// Nace una rama desde la última ficha del prefijo, repetida ya con su clase (-1: sin clase).
// Devuelve su hueco o -1
EXPORTA(nace)
int nace(int clase, u32 semilla, f32 temperatura, f32 min_p, f32 top_p, int centrada, int limite) {
  if (!fichas_prefijo) return -1;
  for (int hueco = 0; hueco < num_ramas; hueco++)
    if (!ramas[hueco].viva) {
      Rama* rama = ramas + hueco;
      int ultima = fichas_prefijo - 1;
      rama->viva = 1;
      rama->propias = 0;
      rama->posicion = ultima;
      rama->clase = clase;
      rama->temperatura = temperatura;
      rama->min_p = min_p;
      rama->top_p = top_p;
      rama->centrada = centrada;
      rama->limite = limite <= 0 || limite > CONTEXTO ? CONTEXTO : limite;
      rama->log_prob = 0;
      siembra(&rama->estado_azar, semilla);
      lee_ficha(ultima, &rama->x, &rama->y, &rama->x_anterior, &rama->y_anterior, &rama->x_inicio,
                &rama->y_inicio, &rama->pluma);
      return hueco;
    }
  return -1;
}
// Acaba con una rama: su hueco queda libre
EXPORTA(mata) void mata(int hueco) {
  ramas[hueco].viva = 0;
}
// Lo que promete una rama a medio hacer: la nota que la red espera que acabe teniendo
EXPORTA(promete) f32 promete(int hueco) {
  return nota(estados_rama + hueco * ANCHO);
}
// Otra rama que sigue desde donde va la de `origen`, con otra suerte: copia su memoria. Devuelve
// su hueco o -1
EXPORTA(bifurca) int bifurca(int origen, u32 semilla) {
  for (int hueco = 0; hueco < num_ramas; hueco++)
    if (!ramas[hueco].viva && hueco != origen) {
      ramas[hueco] = ramas[origen];
      ramas[hueco].viva = 1;
      siembra(&ramas[hueco].estado_azar, semilla);
      copia(historial + hueco * CONTEXTO, historial + origen * CONTEXTO,
            ramas[origen].propias * sizeof(Punto));
      copia(estados_rama + hueco * ANCHO, estados_rama + origen * ANCHO, ANCHO * 4);
      copia(cache_ramas + BYTES_CACHE * hueco, cache_ramas + BYTES_CACHE * origen, BYTES_CACHE);
      return hueco;
    }
  return -1;
}
// Cuántas ramas siguen vivas
EXPORTA(vivas) int vivas(void) {
  int cuantas = 0;
  for (int i = 0; i < num_ramas; i++) cuantas += ramas[i].viva;
  return cuantas;
}
// Avanza todas las ramas vivas una ficha y devuelve cuántas eran. En resultado_paso, seis números
// por rama: hueco, x, y, pluma, log-probabilidad, fin (0 sigue, 1 pluma, 2 largo). Con fin 1, en x
// va la nota
EXPORTA(paso) int paso(void) {
  static int huecos[MAX_RAMAS_PASO];
  int filas = 0;
  for (int i = 0; i < num_ramas && filas < MAX_RAMAS_PASO; i++)
    if (ramas[i].viva) huecos[filas++] = i;
  if (!filas) return 0;
  int comunes = ramas[huecos[0]].posicion - ramas[huecos[0]].propias;
  avanza(huecos, filas, comunes);

  // la pluma. Las que no acaban pasan a la segunda parte, que las numera de 0 a siguen-1
  int siguen = 0;
  static int fila_de[MAX_RAMAS_PASO], pluma_de[MAX_RAMAS_PASO];
  for (int fila = 0; fila < filas; fila++) {
    Rama* rama = ramas + huecos[fila];
    f32* estado = estados_rama + huecos[fila] * ANCHO;
    f32* resultado = resultado_paso + DATOS_POR_RAMA * fila;
    copia(estado, salida_lote + fila * ANCHO, ANCHO * 4);
    f32 logits[4] __attribute__((aligned(16)));
    logits_pluma(estado, logits);
    rama->propias++;
    rama->posicion++;
    resultado[R_HUECO] = huecos[fila];
    resultado[R_LOG_PROB] = 0;
    int pluma;
    if (rama->pluma == PLUMA_INICIO) {
      // el primer punto siempre abre trazo
      a_probabilidades(logits, 4);
      resultado[R_LOG_PROB] = (f32)logaritmo(logits[PLUMA_TRAZO]);
      pluma = PLUMA_TRAZO;
    } else
      pluma = elige(logits, 4, rama->temperatura, rama->min_p, 1, &rama->estado_azar,
                    resultado + R_LOG_PROB);
    resultado[R_X] = rama->x;
    resultado[R_Y] = rama->y;
    resultado[R_PLUMA] = pluma;
    resultado[R_FIN] = FIN_SIGUE;
    if (pluma == PLUMA_ACABADO) {
      resultado[R_X] = nota(estado);
      resultado[R_FIN] = FIN_PLUMA;
      rama->viva = 0;
    } else {
      suma_pluma(estado_punto + siguen * ANCHO, estado, pluma);
      fila_de[siguen] = fila;
      pluma_de[siguen++] = pluma;
    }
  }

  // primero la casilla x de cada una; luego, sabiendo su x, la casilla y
  if (siguen) {
    multiplica(matrices + M_X, siguen, estado_punto, ANCHO, logits_eje, SALTO_LOGITS);
    f32 logits[CASILLAS] __attribute__((aligned(16)));
    for (int i = 0; i < siguen; i++) {
      Rama* rama = ramas + huecos[fila_de[i]];
      junta_logits(logits, logits_eje + SALTO_LOGITS * i, casilla(rama->x));
      indices_lote[i] =
          elige(logits, CASILLAS, rama->temperatura, rama->min_p, rama->top_p, &rama->estado_azar,
                resultado_paso + DATOS_POR_RAMA * fila_de[i] + R_LOG_PROB);
    }
    suma_x(siguen, indices_lote);
    multiplica(matrices + M_Y, siguen, estado_punto, ANCHO, logits_eje, SALTO_LOGITS);
    for (int i = 0; i < siguen; i++) {
      Rama* rama = ramas + huecos[fila_de[i]];
      f32* resultado = resultado_paso + DATOS_POR_RAMA * fila_de[i];
      junta_logits(logits, logits_eje + SALTO_LOGITS * i, casilla(rama->y));
      int casilla_y = elige(logits, CASILLAS, rama->temperatura, rama->min_p, rama->top_p,
                            &rama->estado_azar, resultado + R_LOG_PROB);
      rama->x_anterior = rama->x;
      rama->y_anterior = rama->y;
      f32 dentro_x = azar_0a1(&rama->estado_azar);
      f32 dentro_y = azar_0a1(&rama->estado_azar);
      if (rama->centrada) dentro_x = dentro_y = .5f;
      rama->x = indices_lote[i] + dentro_x;
      rama->y = casilla_y + dentro_y;
      rama->pluma = pluma_de[i];
      if (pluma_de[i]) {
        rama->x_inicio = rama->x;
        rama->y_inicio = rama->y;
      }
      resultado[R_X] = rama->x;
      resultado[R_Y] = rama->y;
      if (rama->posicion >= rama->limite) {
        resultado[R_FIN] = FIN_LARGO;
        rama->viva = 0;
      }
    }
  }
  for (int fila = 0; fila < filas; fila++)
    ramas[huecos[fila]].log_prob += resultado_paso[DATOS_POR_RAMA * fila + R_LOG_PROB];
  return filas;
}

// ---------- mapa de la siguiente punta: mapa[fila y][columna x], cuadros de 4x4 casillas
static int mapa_x, mapa_y;  // casilla del último punto: de ella parten los logits relativos
// Pone el mapa a cero
EXPORTA(mapacero) void mapacero(void) {
  memset(mapa, 0, LADO_MAPA * LADO_MAPA * 4);
}
// Lee la última ficha del prefijo una vez por cada una de las `cuantas` clases que hay en
// indices_lote, como hace una rama recién nacida. Los estados quedan en estados_rama, desde la
// fila num_ramas
EXPORTA(mapaclases) void mapaclases(int cuantas) {
  int ultima = fichas_prefijo - 1;
  Punto punto;
  lee_ficha(ultima, &punto.x, &punto.y, &punto.x_anterior, &punto.y_anterior, &punto.x_inicio,
            &punto.y_inicio, &punto.pluma);
  mapa_x = casilla(punto.x);
  mapa_y = casilla(punto.y);
  for (int i = 0; i < cuantas; i++) {
    rasgos(borrador_mlp + i * SALTO_RASGOS, punto.x, punto.y, punto.x_anterior, punto.y_anterior,
           punto.x_inicio, punto.y_inicio, punto.pluma);
    lote[i] =
        (FilaLote){cache_mapa + BYTES_CAPA(CONTEXTO_MAPA) * CAPAS * i, CONTEXTO_MAPA, 0, ultima, 0};
  }
  entra(cuantas, indices_lote);
  tronco(cuantas, ultima, estados_rama + num_ramas * ANCHO);
}
// la rama ya avanzó: su último estado predice el punto que acaba de dar; para el siguiente hay
// que mirar tras procesarlo. Devuelve 0 si la rama no está viva o ya no cabe otra ficha
EXPORTA(maparama) int maparama(int hueco) {
  Rama* rama = ramas + hueco;
  if (!rama->viva || rama->propias >= CONTEXTO || rama->posicion >= CONTEXTO) return 0;
  int comunes = rama->posicion - rama->propias;
  rasgos(borrador_mlp, rama->x, rama->y, rama->x_anterior, rama->y_anterior, rama->x_inicio,
         rama->y_inicio, rama->pluma);
  indices_lote[0] = rama->clase;
  lote[0] = FICHA_DE_RAMA(hueco, rama->propias, rama->posicion, 0);
  entra(1, indices_lote);
  tronco(1, comunes, estados_rama + num_ramas * ANCHO);
  mapa_x = casilla(rama->x);
  mapa_y = casilla(rama->y);
  return 1;
}
// suma al mapa, por `peso`, la probabilidad de cada cuadro según el estado i-ésimo de los que
// dejó mapaclases() o maparama(); devuelve la de terminar
EXPORTA(mapasuma) f32 mapasuma(int i, f32 peso) {
  const f32* estado = estados_rama + (num_ramas + i) * ANCHO;
  f32 prob_pluma[4] __attribute__((aligned(16)));
  static f32 prob_x[CASILLAS], prob_y[CASILLAS];
  logits_pluma(estado, prob_pluma);
  a_probabilidades(prob_pluma, 4);
  for (int pluma = PLUMA_LINEA; pluma <= PLUMA_TRAZO; pluma++) {
    if (prob_pluma[pluma] < 1e-4f) continue;
    f32 con_pluma[ANCHO] __attribute__((aligned(16)));
    suma_pluma(con_pluma, estado, pluma);
    multiplica(matrices + M_X, 1, con_pluma, ANCHO, logits_eje, SALTO_LOGITS);
    junta_logits(prob_x, logits_eje, mapa_x);
    a_probabilidades(prob_x, CASILLAS);
    // cada x que cuente, con todas sus y; las x van en lotes
    int x = 0;
    while (x < CASILLAS) {
      int filas = 0;
      for (; x < CASILLAS && filas < FILAS_LECTURA; x++)
        if (prob_x[x] > 2e-5f) indices_lote[filas++] = x;
      if (!filas) break;
      for (int fila = 0; fila < filas; fila++)
        copia(estado_punto + fila * ANCHO, con_pluma, ANCHO * 4);
      suma_x(filas, indices_lote);
      multiplica(matrices + M_Y, filas, estado_punto, ANCHO, logits_eje, SALTO_LOGITS);
      for (int fila = 0; fila < filas; fila++) {
        junta_logits(prob_y, logits_eje + SALTO_LOGITS * fila, mapa_y);
        a_probabilidades(prob_y, CASILLAS);
        f32 prob_esta_x = prob_x[indices_lote[fila]] * prob_pluma[pluma] * peso;
        f32* columna = mapa + (indices_lote[fila] >> 2);
        for (int cuadro = 0; cuadro < LADO_MAPA; cuadro++)
          columna[LADO_MAPA * cuadro] +=
              prob_esta_x * (prob_y[4 * cuadro] + prob_y[4 * cuadro + 1] + prob_y[4 * cuadro + 2] +
                             prob_y[4 * cuadro + 3]);
      }
    }
  }
  return prob_pluma[PLUMA_ACABADO];
}
// atención de una rama (o del prefijo, hueco<0, con sus n fichas) en su última ficha: media de
// cabezas en las dos últimas capas. La deja seguida en parecidos y devuelve cuántas fichas mira.
// Con una rama, la n que llega no cuenta
EXPORTA(atencion) int atencion(int hueco, int n) {
  int comunes = 0;
  if (hueco >= 0) {
    Rama* rama = ramas + hueco;
    comunes = rama->posicion - rama->propias;
    n = rama->propias;
  } else
    hueco = num_ramas;
  f32 *origen = atencion_media + hueco * SALTO_ATENCION, *salida = parecidos;
  int comunes4 = REDONDEA_ARRIBA(comunes, 4);
  for (int i = 0; i < comunes; i++) salida[i] = origen[i];
  for (int i = 0; i < n; i++) salida[comunes + i] = origen[comunes4 + i];
  return comunes + n;
}
// Dónde la ha dejado atencion()
EXPORTA(atenciondonde) f32* atenciondonde(void) {
  return parecidos;
}

// ---------- pruebas: imponer la ficha siguiente de una rama y leer los logits de un estado
// La próxima ficha de la rama será esta, y no la que había elegido; si había acabado, sigue
EXPORTA(fuerza)
void fuerza(int hueco, f32 x, f32 y, f32 x_anterior, f32 y_anterior, f32 x_inicio, f32 y_inicio,
            int pluma) {
  Rama* rama = ramas + hueco;
  rama->x = x;
  rama->y = y;
  rama->x_anterior = x_anterior;
  rama->y_anterior = y_anterior;
  rama->x_inicio = x_inicio;
  rama->y_inicio = y_inicio;
  rama->pluma = pluma;
  rama->viva = 1;
}
// En salida: 4 de pluma, CASILLAS de x, CASILLAS de y (sabiendo pluma y x) y CLASES de clase.
// x_actual, y_actual: casilla del último punto
EXPORTA(logits)
void logits(const f32* estado, int pluma, int x, int x_actual, int y_actual, f32* salida) {
  logits_pluma(estado, salida);
  suma_pluma(estado_punto, estado, pluma);
  multiplica(matrices + M_X, 1, estado_punto, ANCHO, logits_eje, SALTO_LOGITS);
  junta_logits(salida + 4, logits_eje, x_actual);
  indices_lote[0] = x;
  suma_x(1, indices_lote);
  multiplica(matrices + M_Y, 1, estado_punto, ANCHO, logits_eje, SALTO_LOGITS);
  junta_logits(salida + 4 + CASILLAS, logits_eje, y_actual);
  multiplica(matrices + M_CLASES, 1, estado, ANCHO, salida + 4 + 2 * CASILLAS, CLASES);
}
#ifdef PRUEBA
// Cada parte por separado, tantas veces, para medir cuánto tarda (pruebas/partes.cjs)
EXPORTA(solomat) void solomat(int id, int filas, int veces) {
  while (veces--)
    multiplica(matrices + id, filas, borrador_ancho,
               matrices[id].columnas <= ANCHO ? ANCHO : ANCHO_MLP, borrador_mlp, ANCHO_MLP);
}
EXPORTA(solotronco) void solotronco(int filas, int comunes, int propias, int veces) {
  for (int i = 0; i < filas; i++) lote[i] = FICHA_DE_RAMA(i, propias, comunes + propias, 0);
  while (veces--) tronco(filas, comunes, salida_lote);
}
EXPORTA(soloentra) void soloentra(int filas, int veces) {
  for (int i = 0; i < filas; i++) indices_lote[i] = i;
  while (veces--) {
    for (int i = 0; i < filas; i++)
      rasgos(borrador_mlp + i * SALTO_RASGOS, i, i + 1, i + 2, i + 3, i + 4, i + 5, 0);
    entra(filas, indices_lote);
  }
}
EXPORTA(soloelige) void soloelige(int veces) {
  static u64 estado_azar = 7;
  f32 log_prob = 0;
  for (int i = 0; i < 256; i++) borrador_mlp[i] = (i * 37 % 101) * -.1f;
  while (veces--) indices_lote[0] = elige(borrador_mlp, 256, .9f, .02f, 1, &estado_azar, &log_prob);
}
#endif
