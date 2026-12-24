// Núcleos de cálculo: productos de matrices con AMX bf16 y utilidades AVX-512
#pragma once
#include <immintrin.h>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <cmath>
#include <cstdio>
#include <unistd.h>
#include <sys/mman.h>
#include <sys/syscall.h>
typedef uint16_t bf;  // un bfloat16: los 16 bits altos de un float
typedef __m512 v16;   // un registro AVX-512 con 16 floats
#define EN_LINEA static inline __attribute__((always_inline))

// En todo el programa, el «paso» de una matriz es lo que hay en memoria entre el principio de una
// fila y el de la siguiente, contado en elementos (la «leading dimension» de BLAS). Un nombre
// acabado en _v es la versión en vector de un número: repetido 16 veces, o en 16 sumas parciales

// --- memoria: páginas grandes y alineadas ---
// Sitio para n elementos, a cero. No se libera nunca: dura lo que el programa
template <class T>
static T* reserva(size_t n) {
  constexpr unsigned PAGINA = 2u << 20;
  size_t bytes = (n * sizeof(T) + PAGINA - 1) & ~size_t(PAGINA - 1);
  void* memoria = aligned_alloc(PAGINA, bytes);
  if (!memoria) {
    perror("memoria");
    exit(1);
  }
  madvise(memoria, bytes, MADV_HUGEPAGE);
  memset(memoria, 0, bytes);
  return (T*)memoria;
}

// --- AMX: permiso del núcleo y configuración de las 8 losetas (tiles, 16 filas x 64 bytes) ---
// El permiso se pide una vez por proceso; la configuración, una vez por hilo
static void amx_pide_permiso() {
  const int ARCH_REQ_XCOMP_PERM = 0x1023, XFEATURE_XTILEDATA = 18;
  if (syscall(SYS_arch_prctl, ARCH_REQ_XCOMP_PERM, XFEATURE_XTILEDATA)) {
    perror("AMX no disponible");
    exit(1);
  }
}
static void amx_configura() {
  // formato de Intel: byte 0, la paleta; desde el 16, bytes por fila; desde el 48, filas
  alignas(64) uint8_t config[64] = {0};
  config[0] = 1;
  for (int i = 0; i < 8; i++) {
    ((uint16_t*)(config + 16))[i] = 64;
    config[48 + i] = 16;
  }
  _tile_loadconfig(config);
}

// --- leer, escribir y convertir ---
EN_LINEA v16 lee16(const float* origen) {
  return _mm512_loadu_ps(origen);
}
EN_LINEA void escribe16(float* destino, v16 v) {
  _mm512_storeu_ps(destino, v);
}
// 16 bfloat16 de memoria, ya como floats
EN_LINEA v16 lee16_bf(const bf* origen) {
  return _mm512_castsi512_ps(
      _mm512_slli_epi32(_mm512_cvtepu16_epi32(_mm256_loadu_si256((const __m256i*)origen)), 16));
}
// Redondea 32 floats a bfloat16 y los escribe seguidos: primero v0 y luego v1
EN_LINEA void escribe32_bf(bf* destino, v16 v0, v16 v1) {
  _mm512_storeu_si512(destino, (__m512i)_mm512_cvtne2ps_pbh(v1, v0));
}
// El mismo número en los 16 sitios
EN_LINEA v16 repite16(float x) {
  return _mm512_set1_ps(x);
}
EN_LINEA v16 cero16() {
  return _mm512_setzero_ps();
}
// Suma de los 16 floats
EN_LINEA float suma16(v16 v) {
  return _mm512_reduce_add_ps(v);
}
// Convierte n floats a bfloat16. Va de 32 en 32: n múltiplo de 32
static void floats_a_bf(const float* origen, bf* destino, size_t n) {
  for (size_t i = 0; i < n; i += 32)
    escribe32_bf(destino + i, lee16(origen + i), lee16(origen + i + 16));
}

// --- exponencial (error relativo ~1e-7) ---
// x = n·ln 2 + r, con n entero; e^r sale de un polinomio y e^x = e^r · 2^n
EN_LINEA v16 exp16(v16 x) {
  v16 n = _mm512_roundscale_ps(_mm512_mul_ps(x, repite16(1.44269504f)), 0);
  v16 r = _mm512_fnmadd_ps(n, repite16(0.693359375f), x);
  r = _mm512_fnmadd_ps(n, repite16(-2.12194440e-4f), r);
  v16 poli = repite16(1.f / 720);
  poli = _mm512_fmadd_ps(poli, r, repite16(1.f / 120));
  poli = _mm512_fmadd_ps(poli, r, repite16(1.f / 24));
  poli = _mm512_fmadd_ps(poli, r, repite16(1.f / 6));
  poli = _mm512_fmadd_ps(poli, r, repite16(.5f));
  poli = _mm512_fmadd_ps(poli, r, repite16(1.f));
  poli = _mm512_fmadd_ps(poli, r, repite16(1.f));
  return _mm512_scalef_ps(poli, n);
}
// --- seno y coseno a la vez, ángulos de hasta unos miles ---
// x = n·π/2 + r: dos polinomios dan sen r y cos r, y el cuadrante n dice cuál es cuál y con
// qué signo
EN_LINEA void seno_coseno(v16 x, v16& seno, v16& coseno) {
  v16 n = _mm512_roundscale_ps(_mm512_mul_ps(x, repite16(0.636619772f)), 0);
  __m512i cuadrante = _mm512_cvtps_epi32(n);
  v16 r = _mm512_fnmadd_ps(n, repite16(1.5703125f), x);
  r = _mm512_fnmadd_ps(n, repite16(4.837512969970703e-4f), r);
  r = _mm512_fnmadd_ps(n, repite16(7.549789948768648e-8f), r);
  v16 r2 = _mm512_mul_ps(r, r);

  v16 sen_r =
      _mm512_fmadd_ps(_mm512_fmadd_ps(repite16(-1.9515295891e-4f), r2, repite16(8.3321608736e-3f)),
                      r2, repite16(-1.6666654611e-1f));
  sen_r = _mm512_fmadd_ps(_mm512_mul_ps(sen_r, r2), r, r);
  v16 cos_r = _mm512_fmadd_ps(
      _mm512_fmadd_ps(repite16(2.443315711809948e-5f), r2, repite16(-1.388731625493765e-3f)), r2,
      repite16(4.166664568298827e-2f));
  cos_r = _mm512_fmadd_ps(_mm512_mul_ps(cos_r, r2), r2,
                          _mm512_fnmadd_ps(repite16(.5f), r2, repite16(1.f)));

  // en los cuadrantes impares se cambian los papeles; el seno cambia de signo en el 2 y el 3, y el
  // coseno en el 1 y el 2 (contados de 0 a 3)
  const __m512i uno = _mm512_set1_epi32(1), dos = _mm512_set1_epi32(2);
  __mmask16 impar = _mm512_test_epi32_mask(cuadrante, uno);
  __mmask16 niega_seno = _mm512_test_epi32_mask(cuadrante, dos);
  __mmask16 niega_coseno = _mm512_test_epi32_mask(_mm512_add_epi32(cuadrante, uno), dos);
  const __m512i bit_signo = _mm512_set1_epi32(0x80000000);
  __m512i sen_sin_signo = _mm512_castps_si512(_mm512_mask_blend_ps(impar, sen_r, cos_r));
  __m512i cos_sin_signo = _mm512_castps_si512(_mm512_mask_blend_ps(impar, cos_r, sen_r));
  seno = _mm512_castsi512_ps(
      _mm512_mask_xor_epi32(sen_sin_signo, niega_seno, sen_sin_signo, bit_signo));
  coseno = _mm512_castsi512_ps(
      _mm512_mask_xor_epi32(cos_sin_signo, niega_coseno, cos_sin_signo, bit_signo));
}

// --- transposición de 16x16 palabras de 32 bits ---
// Cada palabra es un par de bfloat16. Primero se cruzan palabras sueltas, luego parejas de palabras
// y al final carriles de 128 bits
EN_LINEA void traspone_16x16(__m512i* filas) {
  __m512i tmp[16];
  for (int i = 0; i < 16; i += 2) {
    tmp[i] = _mm512_unpacklo_epi32(filas[i], filas[i + 1]);
    tmp[i + 1] = _mm512_unpackhi_epi32(filas[i], filas[i + 1]);
  }
  for (int i = 0; i < 16; i += 4) {
    filas[i] = _mm512_unpacklo_epi64(tmp[i], tmp[i + 2]);
    filas[i + 1] = _mm512_unpackhi_epi64(tmp[i], tmp[i + 2]);
    filas[i + 2] = _mm512_unpacklo_epi64(tmp[i + 1], tmp[i + 3]);
    filas[i + 3] = _mm512_unpackhi_epi64(tmp[i + 1], tmp[i + 3]);
  }
  // 0x88 coge los carriles 0 y 2 de cada operando; 0xdd, el 1 y el 3
  for (int k = 0; k < 4; k++) {
    __m512i arriba_02 = _mm512_shuffle_i32x4(filas[k], filas[k + 4], 0x88);
    __m512i arriba_13 = _mm512_shuffle_i32x4(filas[k], filas[k + 4], 0xdd);
    __m512i abajo_02 = _mm512_shuffle_i32x4(filas[k + 8], filas[k + 12], 0x88);
    __m512i abajo_13 = _mm512_shuffle_i32x4(filas[k + 8], filas[k + 12], 0xdd);
    tmp[k] = _mm512_shuffle_i32x4(arriba_02, abajo_02, 0x88);
    tmp[k + 8] = _mm512_shuffle_i32x4(arriba_02, abajo_02, 0xdd);
    tmp[k + 4] = _mm512_shuffle_i32x4(arriba_13, abajo_13, 0x88);
    tmp[k + 12] = _mm512_shuffle_i32x4(arriba_13, abajo_13, 0xdd);
  }
  for (int i = 0; i < 16; i++) filas[i] = tmp[i];
}

// --- trenzado: el orden que pide AMX ---
// Para multiplicar en bfloat16, AMX quiere juntos los elementos de dos filas seguidas de la matriz
// de la derecha: a0 b0 a1 b1 a2 b2... La mitad baja lleva las columnas 0-15 y la alta, las 16-31
alignas(64) static const uint16_t INDICES_BAJA[32] = {0,  32, 1,  33, 2,  34, 3,  35, 4,  36, 5,
                                                      37, 6,  38, 7,  39, 8,  40, 9,  41, 10, 42,
                                                      11, 43, 12, 44, 13, 45, 14, 46, 15, 47};
alignas(64) static const uint16_t INDICES_ALTA[32] = {16, 48, 17, 49, 18, 50, 19, 51, 20, 52, 21,
                                                      53, 22, 54, 23, 55, 24, 56, 25, 57, 26, 58,
                                                      27, 59, 28, 60, 29, 61, 30, 62, 31, 63};
EN_LINEA void trenza(__m512i fila0, __m512i fila1, __m512i& baja, __m512i& alta) {
  baja = _mm512_permutex2var_epi16(fila0, _mm512_load_si512(INDICES_BAJA), fila1);
  alta = _mm512_permutex2var_epi16(fila0, _mm512_load_si512(INDICES_ALTA), fila1);
}

// Empaqueta origen[filas×columnas] en paneles de 16 columnas con las filas trenzadas de dos en
// dos. filas par y columnas múltiplo de 16. paso_panel: elementos entre paneles
static void empaqueta(const bf* origen, int paso_origen, int filas, int columnas, bf* salida,
                      int paso_panel) {
  const int columnas_32 = columnas & ~31;  // las que se hacen de 32 en 32; pueden sobrar 16
  for (int i = 0; i < filas; i += 2) {
    const bf* fila0 = origen + (size_t)i * paso_origen;
    const bf* fila1 = fila0 + paso_origen;
    bf* destino = salida + i * 16;
    for (int j = 0; j < columnas_32; j += 32) {
      __m512i baja, alta;
      trenza(_mm512_loadu_si512(fila0 + j), _mm512_loadu_si512(fila1 + j), baja, alta);
      _mm512_store_si512(destino + (size_t)(j / 16) * paso_panel, baja);
      _mm512_store_si512(destino + (size_t)(j / 16 + 1) * paso_panel, alta);
    }
    if (columnas_32 < columnas) {
      __m512i baja, alta;
      trenza(_mm512_castsi256_si512(_mm256_loadu_si256((const __m256i*)(fila0 + columnas_32))),
             _mm512_castsi256_si512(_mm256_loadu_si256((const __m256i*)(fila1 + columnas_32))),
             baja, alta);
      _mm512_store_si512(destino + (size_t)(columnas_32 / 16) * paso_panel, baja);
    }
  }
}
// Lo mismo para la traspuesta: origen[filas×columnas] -> paneles de origenᵀ (columnas/2 filas de
// pares, `filas` columnas). filas múltiplo de 16 y columnas de 32
static void empaqueta_traspuesta(const bf* origen, int paso_origen, int filas, int columnas,
                                 bf* salida, int paso_panel) {
  __m512i cuadro[16];  // 16 filas × 16 pares
  for (int i = 0; i < filas; i += 16)
    for (int j = 0; j < columnas; j += 32) {
      for (int k = 0; k < 16; k++)
        cuadro[k] = _mm512_loadu_si512(origen + (size_t)(i + k) * paso_origen + j);
      traspone_16x16(cuadro);
      bf* destino = salida + (size_t)(i / 16) * paso_panel + j * 16;
      for (int k = 0; k < 16; k++) _mm512_store_si512(destino + k * 32, cuadro[k]);
    }
}
// Traspone origen[filas×columnas] -> salida[columnas×filas] en bf16, sin paneles. filas y
// columnas, múltiplos de 32
static void traspone(const bf* origen, int paso_origen, int filas, int columnas, bf* salida,
                     int paso_salida) {
  __m512i bajas[16], altas[16];  // columnas 0-15 y 16-31 del cuadro de 32×32
  for (int i = 0; i < filas; i += 32)
    for (int j = 0; j < columnas; j += 32) {
      for (int k = 0; k < 16; k++)
        trenza(_mm512_loadu_si512(origen + (size_t)(i + 2 * k) * paso_origen + j),
               _mm512_loadu_si512(origen + (size_t)(i + 2 * k + 1) * paso_origen + j), bajas[k],
               altas[k]);
      traspone_16x16(bajas);
      traspone_16x16(altas);
      for (int k = 0; k < 16; k++) {
        _mm512_storeu_si512(salida + (size_t)(j + k) * paso_salida + i, bajas[k]);
        _mm512_storeu_si512(salida + (size_t)(j + 16 + k) * paso_salida + i, altas[k]);
      }
    }
}

// --- el producto de matrices (mm) ---
// salida[filas×columnas] (+)= izq[filas×fondo]·der, con der[fondo×columnas] en paneles, como
// los deja `empaqueta`. filas múltiplo de 32, fondo de 32, columnas de 16. Con acumula, suma a lo
// que ya hay en la salida.
// Las losetas van por número en las instrucciones: 0-3, la salida, un cuadro de 32×32 (0 y 1, las
// 16 filas de arriba; 2 y 3, las de abajo); 4 y 5, la izquierda (arriba y abajo); 6 y 7, dos
// paneles de la derecha
static void mm(const bf* izq, int paso_izq, const bf* der, int paso_panel, float* salida,
               int paso_salida, int filas, int fondo, int columnas, bool acumula) {
  const long bytes_izq = paso_izq * 2L, bytes_salida = paso_salida * 4L;
  const int tramos = fondo / 32;  // una loseta abarca 32 elementos de fondo (16 pares)
  for (int i = 0; i < filas; i += 32) {
    const bf* izq_arriba = izq + (size_t)i * paso_izq;
    const bf* izq_abajo = izq_arriba + 16L * paso_izq;
    float* sal_arriba = salida + (size_t)i * paso_salida;
    float* sal_abajo = sal_arriba + 16L * paso_salida;
    int j = 0;
    for (; j + 32 <= columnas; j += 32) {
      const bf* panel0 = der + (size_t)(j / 16) * paso_panel;
      const bf* panel1 = panel0 + paso_panel;
      if (acumula) {
        _tile_loadd(0, sal_arriba + j, bytes_salida);
        _tile_loadd(1, sal_arriba + j + 16, bytes_salida);
        _tile_loadd(2, sal_abajo + j, bytes_salida);
        _tile_loadd(3, sal_abajo + j + 16, bytes_salida);
      } else {
        _tile_zero(0);
        _tile_zero(1);
        _tile_zero(2);
        _tile_zero(3);
      }
      for (int k = 0; k < tramos; k++) {
        _tile_loadd(4, izq_arriba + k * 32, bytes_izq);
        _tile_loadd(6, panel0 + k * 512, 64);
        _tile_dpbf16ps(0, 4, 6);
        _tile_loadd(7, panel1 + k * 512, 64);
        _tile_dpbf16ps(1, 4, 7);
        _tile_loadd(5, izq_abajo + k * 32, bytes_izq);
        _tile_dpbf16ps(2, 5, 6);
        _tile_dpbf16ps(3, 5, 7);
      }
      _tile_stored(0, sal_arriba + j, bytes_salida);
      _tile_stored(1, sal_arriba + j + 16, bytes_salida);
      _tile_stored(2, sal_abajo + j, bytes_salida);
      _tile_stored(3, sal_abajo + j + 16, bytes_salida);
    }
    if (j < columnas) {  // sobran 16 columnas: un solo panel
      const bf* panel0 = der + (size_t)(j / 16) * paso_panel;
      if (acumula) {
        _tile_loadd(0, sal_arriba + j, bytes_salida);
        _tile_loadd(2, sal_abajo + j, bytes_salida);
      } else {
        _tile_zero(0);
        _tile_zero(2);
      }
      for (int k = 0; k < tramos; k++) {
        _tile_loadd(4, izq_arriba + k * 32, bytes_izq);
        _tile_loadd(6, panel0 + k * 512, 64);
        _tile_dpbf16ps(0, 4, 6);
        _tile_loadd(5, izq_abajo + k * 32, bytes_izq);
        _tile_dpbf16ps(2, 5, 6);
      }
      _tile_stored(0, sal_arriba + j, bytes_salida);
      _tile_stored(2, sal_abajo + j, bytes_salida);
    }
  }
}
