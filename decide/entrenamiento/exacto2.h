// Solución exacta del juego: tres cazadoras a la mitad de velocidad. Para cada situación, los
// turnos que faltan hasta la captura si los dos lados juegan perfecto; 255, no hay captura.
//
// Es un análisis hacia atrás, a nivel de bits. Un trío (a,b,c) son los sitios de las tres, sin
// importar el orden. Para cada uno se guardan dos conjuntos de 512 bits, uno por celda de la
// rejilla, con las casillas donde está perdida la presa si le toca mover: L0, si después mueven
// ellas; L2, si después descansan. En cada vuelta se añaden las que se pierden en un turno más,
// y se apunta ese turno en las tablas T0 y T2.
#pragma once
#include "cerebro.h"
#include <immintrin.h>
#include <omp.h>
#include <cstdint>
#include <vector>
#include <array>
#include <algorithm>
#include <cstdlib>
#include <cstring>
#include <cstdio>
using std::vector;
// En procesadores sin AVX-512: los mismos valores con resuelve.h, más despacio (un solo hilo)
#ifndef __AVX512F__
#  include "resuelve.h"
#  include <memory>
struct Exacto {
  std::unique_ptr<Resuelve> resuelve = std::make_unique<Resuelve>();
  u8* memoria;
  int max_turnos = 0;              // de la captura más larga
  double estados = 0, escapa = 0;  // situaciones de tipo 0 y 2; en qué parte no hay captura
  Exacto(const Mundo& m) {
    memoria = (u8*)aligned_alloc(64, Resuelve::memoria(m.N));
    if (!resuelve->empieza(m, memoria)) {
      fprintf(stderr, "este mundo no cabe\n");
      exit(1);
    }
    while (resuelve->paso()) {
    }
    double sin_captura = 0;
    for (int c = 0; c < m.N; c++)
      for (int b = 0; b <= c; b++)
        for (int a = 0; a <= b; a++)
          for (int p = 0; p < m.N; p++)
            for (int tipo = 0; tipo < 3; tipo += 2) {
              Estado s;
              s.cazadora[0] = a;
              s.cazadora[1] = b;
              s.cazadora[2] = c;
              s.presa = p;
              s.tipo = tipo;
              int aguanta = resuelve->turnos(s);
              estados++;
              if (aguanta == 255)
                sin_captura++;
              else
                max_turnos = maximo(max_turnos, aguanta);
            }
    escapa = sin_captura / estados;
  }
  int turnos(const Estado& s) const { return resuelve->turnos(s); }
  ~Exacto() { free(memoria); }
};
#else
struct Exacto {
  const Mundo& m;
  int N, bits_fila;    // sitios; bits por fila de la rejilla, con una columna de margen
  int max_turnos = 0;  // de la captura más larga
  size_t n_trios, n_pares;
  vector<size_t> trios_antes, pares_antes;  // ver indice()
  uint8_t *T0, *T2;                         // [trío * N + presa]: turnos, si el tipo es 0 o 2
  vector<std::array<uint8_t, 3>> trio;
  double estados = 0, escapa = 0;  // situaciones de tipo 0 y 2; en qué parte no hay captura
  // puesto del trío, sea cual sea el orden: van ordenados por el mayor, luego por el segundo...
  size_t indice(int a, int b, int c) const {
    if (a > b) std::swap(a, b);
    if (b > c) std::swap(b, c);
    if (a > b) std::swap(a, b);
    return trios_antes[c] + pares_antes[b] + a;
  }
  size_t indice_par(int b, int c) const {
    if (b > c) std::swap(b, c);
    return pares_antes[c] + b;
  }
  // Turnos hasta la captura. Si mueven ellas, lo mejor de lo que pueden dejar
  int turnos(const Estado& s) const {
    if (s.tipo == 0) return T0[indice(s.cazadora[0], s.cazadora[1], s.cazadora[2]) * N + s.presa];
    if (s.tipo == 2) return T2[indice(s.cazadora[0], s.cazadora[1], s.cazadora[2]) * N + s.presa];
    int menos = 255;
    for (int i = 0; i < m.n_vecinos[s.cazadora[0]]; i++)
      for (int j = 0; j < m.n_vecinos[s.cazadora[1]]; j++)
        for (int k = 0; k < m.n_vecinos[s.cazadora[2]]; k++)
          menos = minimo(menos, T2[indice(m.vecinos[s.cazadora[0]][i], m.vecinos[s.cazadora[1]][j],
                                          m.vecinos[s.cazadora[2]][k]) *
                                       N +
                                   s.presa]);
    return menos;
  }
  ~Exacto() {
    free(T0);
    free(T2);
  }
  // desplazan los 512 bits k puestos, a la izquierda y a la derecha, con k entre 1 y 63
  static __m512i shl(__m512i x, int k) {
    __m512i t = _mm512_alignr_epi64(x, _mm512_setzero_si512(), 7);
    return _mm512_or_si512(_mm512_slli_epi64(x, k), _mm512_srli_epi64(t, 64 - k));
  }
  static __m512i shr(__m512i x, int k) {
    __m512i t = _mm512_alignr_epi64(_mm512_setzero_si512(), x, 1);
    return _mm512_or_si512(_mm512_srli_epi64(x, k), _mm512_slli_epi64(t, 64 - k));
  }
  // Lo resuelve entero
  Exacto(const Mundo& mundo) : m(mundo) {
    // ---------- índices ----------
    N = m.N;
    int ancho = m.ancho;
    bits_fila = ancho + 1;
    trios_antes.resize(N + 1);
    pares_antes.resize(N + 1);
    for (size_t i = 0; i <= (size_t)N; i++) {
      trios_antes[i] = i * (i + 1) * (i + 2) / 6;
      pares_antes[i] = i * (i + 1) / 2;
    }
    n_trios = trios_antes[N];
    n_pares = pares_antes[N];
    trio.resize(n_trios);
    for (int c = 0; c < N; c++)
      for (int b = 0; b <= c; b++)
        for (int a = 0; a <= b; a++) trio[indice(a, b, c)] = {(uint8_t)a, (uint8_t)b, (uint8_t)c};
    estados = (double)n_trios * N * 2;
    // ---------- conjuntos de casillas ----------
    auto bit_de = [&](int n) {
      int celda = m.celda_de[n];
      return (celda / ancho) * bits_fila + celda % ancho;
    };
    alignas(64) uint64_t todos[8] = {}, en_par[8] = {}, en_impar[8] = {};  // los sitios
    static int sitio_de[512];                                              // de bit a sitio
    for (int n = 0; n < N; n++) {
      int bit = bit_de(n);
      sitio_de[bit] = n;
      todos[bit >> 6] |= 1ull << (bit & 63);
      ((m.celda_de[n] / ancho) & 1 ? en_impar : en_par)[bit >> 6] |= 1ull << (bit & 63);
    }
    __m512i libres = _mm512_load_si512(todos), filas_pares = _mm512_load_si512(en_par),
            filas_impares = _mm512_load_si512(en_impar);
    // cada casilla del conjunto x y sus seis vecinas. Las de arriba y abajo están en la misma
    // columna y en la de al lado: la anterior en las filas pares, la siguiente en las impares
    auto vecinas = [&](__m512i x) {
      __m512i pares = _mm512_and_si512(x, filas_pares),
              impares = _mm512_and_si512(x, filas_impares),
              r = _mm512_or_si512(x, _mm512_or_si512(shl(x, 1), shr(x, 1)));
      r = _mm512_or_si512(r, _mm512_or_si512(shl(x, bits_fila), shr(x, bits_fila)));
      r = _mm512_or_si512(r, _mm512_or_si512(shl(pares, bits_fila - 1), shr(pares, bits_fila + 1)));
      r = _mm512_or_si512(
          r, _mm512_or_si512(shl(impares, bits_fila + 1), shr(impares, bits_fila - 1)));
      return _mm512_and_si512(r, libres);
    };
    auto pide = [](size_t n) { return (__m512i*)aligned_alloc(64, n * 64); };
    __m512i *L0 = pide(n_trios), *L2 = pide(n_trios), *una_movida = pide((size_t)N * n_pares),
            *L2_nueva = pide(n_trios);
    T0 = (uint8_t*)malloc(n_trios * N);
    T2 = (uint8_t*)malloc(n_trios * N);
    memset(T0, 255, n_trios * N);
    memset(T2, 255, n_trios * N);
    // al empezar solo están perdidas las casillas de las cazadoras
#  pragma omp parallel for
    for (size_t i = 0; i < n_trios; i++) {
      alignas(64) uint64_t palabras[8] = {};
      for (int cazadora : trio[i]) {
        int bit = bit_de(cazadora);
        palabras[bit >> 6] |= 1ull << (bit & 63);
        T0[i * N + cazadora] = T2[i * N + cazadora] = 0;
      }
      L0[i] = L2[i] = _mm512_load_si512(palabras);
    }
    // ---------- hacia atrás ----------
    // cada vuelta calcula «pierde en 'turno' o menos» para los dos tipos a partir de la anterior
    for (int turno = 1; turno < 254; turno++) {
      static vector<__m512i> sin_uso;  // siempre vacío
      size_t cambios = 0;
      sin_uso.resize(0);
      // una_movida[a][par b,c]: lo perdido en alguno de los movimientos de la primera
#  pragma omp parallel for schedule(dynamic, 1)
      for (int a = 0; a < N; a++)
        for (int c = 0; c < N; c++)
          for (int b = 0; b <= c; b++) {
            __m512i r = _mm512_setzero_si512();
            for (int k = 0; k < m.n_vecinos[a]; k++)
              r = _mm512_or_si512(r, L2[indice(m.vecinos[a][k], b, c)]);
            una_movida[a * n_pares + indice_par(b, c)] = r;
          }
      // escribe este turno en la fila i de una tabla, en cada casilla del conjunto
      auto apunta = [&](uint8_t* tabla, size_t i, __m512i conjunto) {
        alignas(64) uint64_t palabras[8];
        _mm512_store_si512(palabras, conjunto);
        for (int w = 0; w < 8; w++)
          while (palabras[w]) {
            int bit = __builtin_ctzll(palabras[w]);
            palabras[w] &= palabras[w] - 1;
            tabla[i * N + sitio_de[w * 64 + bit]] = turno;
          }
      };
#  pragma omp parallel for reduction(+ : cambios)
      for (size_t i = 0; i < n_trios; i++) {
        auto [a, b, c] = trio[i];
        // y en alguno de los de las otras dos: donde está perdida si mueven ellas
        __m512i si_mueven_ellas = _mm512_setzero_si512();
        const __m512i* de_a = una_movida + (size_t)a * n_pares;
        for (int j = 0; j < m.n_vecinos[b]; j++)
          for (int k = 0; k < m.n_vecinos[c]; k++)
            si_mueven_ellas = _mm512_or_si512(si_mueven_ellas,
                                              de_a[indice_par(m.vecinos[b][j], m.vecinos[c][k])]);
        // La presa pierde si ninguna de sus salidas la salva. Tipo 2: mueve y queda en tipo 0 con
        // ellas quietas (usa la L0 de la vuelta anterior)
        __m512i se_salva_2 = vecinas(_mm512_andnot_si512(L0[i], libres)),
                ahora_2 = _mm512_or_si512(L2[i], _mm512_andnot_si512(se_salva_2, libres)),
                cambian_2 = _mm512_andnot_si512(L2[i], ahora_2);
        // Tipo 0: mueve y luego mueven ellas
        __m512i se_salva_0 = vecinas(_mm512_andnot_si512(si_mueven_ellas, libres)),
                ahora_0 = _mm512_or_si512(L0[i], _mm512_andnot_si512(se_salva_0, libres)),
                cambian_0 = _mm512_andnot_si512(L0[i], ahora_0);
        if (_mm512_test_epi64_mask(cambian_2, cambian_2)) {
          apunta(T2, i, cambian_2);
          cambios++;
        }
        if (_mm512_test_epi64_mask(cambian_0, cambian_0)) {
          apunta(T0, i, cambian_0);
          cambios++;
        }
        L0[i] = ahora_0;
        L2_nueva[i] = ahora_2;
      }
      std::swap(L2, L2_nueva);
      if (!cambios) break;
      max_turnos = turno;
    }
    double sin_captura = 0;
#  pragma omp parallel for reduction(+ : sin_captura)
    for (size_t i = 0; i < n_trios * N; i++) sin_captura += (T0[i] == 255) + (T2[i] == 255);
    escapa = sin_captura / estados;
    free(L0);
    free(L2);
    free(una_movida);
    free(L2_nueva);
  }
};
#endif
