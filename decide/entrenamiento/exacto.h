// Solución exacta de la persecución con tres cazadoras que se mueven tanto como la presa. Con
// ella se miró si así había juego (viable.cpp). De aquí, lento.cpp, con cazadoras más lentas,
// solo usa los desplazamientos. La del juego, con ellas a la mitad de velocidad, es exacto2.h.
//
// Es un análisis hacia atrás sobre todas las posiciones, a nivel de bits. Un trío (a,b,c) son
// los sitios de las tres, sin importar el orden. Para cada trío se guarda un conjunto de 512
// bits, uno por celda de la rejilla: dónde está perdida la presa si le toca mover. En cada
// vuelta se añaden las posiciones que se pierden en un turno más.
#pragma once
#include "mapa.h"
#include <immintrin.h>
#include <omp.h>
#include <cstdio>
#include <cstdlib>
struct Exacto {
  const Mapa* m;
  int N, bits_fila;  // sitios; bits por fila de la rejilla, con una columna de margen
  size_t n_trios;
  vector<size_t> trios_antes, pares_antes;  // ver indice()
  // [trío * N + presa]: turnos hasta la captura con juego perfecto si le toca a la presa (0, ya
  // cazada; 255, nunca)
  uint8_t* tabla = nullptr;
  int max_turnos = 0;
  double parte_sin_captura = 0;  // de todas las posiciones, de 0 a 1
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
  // turnos que aguanta la presa, en el sitio p, si le toca a ella
  uint8_t turnos_mueve_presa(int a, int b, int c, int p) const {
    return tabla[indice(a, b, c) * N + p];
  }
  // y si les toca a las cazadoras
  int turnos_mueven_ellas(int a, int b, int c, int p) const {
    int menos = 255;
    auto& vecinos = m->vecinos;
    auto& n_vecinos = m->n_vecinos;
    for (int i = 0; i < n_vecinos[a]; i++)
      for (int j = 0; j < n_vecinos[b]; j++)
        for (int k = 0; k < n_vecinos[c]; k++) {
          int turnos = turnos_mueve_presa(vecinos[a][i], vecinos[b][j], vecinos[c][k], p);
          if (turnos < menos) menos = turnos;
        }
    return menos == 255 ? 255 : menos + 1;
  }
  ~Exacto() { free(tabla); }
  // desplazan los 512 bits k puestos, con k entre 1 y 63
  static __m512i shl(__m512i x, int k) {
    __m512i t = _mm512_alignr_epi64(x, _mm512_setzero_si512(), 7);
    return _mm512_or_si512(_mm512_slli_epi64(x, k), _mm512_srli_epi64(t, 64 - k));
  }
  static __m512i shr(__m512i x, int k) {
    __m512i t = _mm512_alignr_epi64(_mm512_setzero_si512(), x, 1);
    return _mm512_or_si512(_mm512_srli_epi64(x, k), _mm512_slli_epi64(t, 64 - k));
  }
  // Lo resuelve entero. guarda: también la tabla de turnos, y no solo max_turnos y
  // parte_sin_captura
  Exacto(const Mapa& mapa, bool guarda = true) : m(&mapa) {
    N = mapa.N;
    int ancho = mapa.ancho, alto = mapa.alto;
    bits_fila = ancho + 1;
    if (bits_fila * alto > 512) {
      fprintf(stderr, "mapa grande\n");
      exit(1);
    }
    trios_antes.resize(N + 1);
    pares_antes.resize(N + 1);
    for (size_t i = 0; i <= (size_t)N; i++) {
      trios_antes[i] = i * (i + 1) * (i + 2) / 6;
      pares_antes[i] = i * (i + 1) / 2;
    }
    n_trios = trios_antes[N];
    size_t n_pares = pares_antes[N];
    auto bit_de = [&](int n) {
      int celda = mapa.celda_de[n];
      return (celda / ancho) * bits_fila + celda % ancho;
    };
    alignas(64) uint64_t todos[8] = {}, en_par[8] = {}, en_impar[8] = {};  // los sitios
    vector<int> sitio_de(512, -1);                                         // de bit a sitio
    for (int n = 0; n < N; n++) {
      int bit = bit_de(n);
      sitio_de[bit] = n;
      todos[bit >> 6] |= 1ull << (bit & 63);
      ((mapa.celda_de[n] / ancho) & 1 ? en_impar : en_par)[bit >> 6] |= 1ull << (bit & 63);
    }
    __m512i libres = _mm512_load_si512(todos), filas_pares = _mm512_load_si512(en_par),
            filas_impares = _mm512_load_si512(en_impar);
    // cada casilla del conjunto x y sus seis vecinas. Las de arriba y abajo están en la misma
    // columna y en la de al lado: la anterior en las filas pares, la siguiente en las impares
    auto vecinas = [&](__m512i x) {
      __m512i pares = _mm512_and_si512(x, filas_pares),
              impares = _mm512_and_si512(x, filas_impares),
              r = _mm512_or_si512(x, _mm512_or_si512(shl(x, 1), shr(x, 1)));
      // la misma columna, en la fila de arriba y en la de abajo
      r = _mm512_or_si512(r, _mm512_or_si512(shl(x, bits_fila), shr(x, bits_fila)));
      // la anterior, desde las filas pares
      r = _mm512_or_si512(r, _mm512_or_si512(shl(pares, bits_fila - 1), shr(pares, bits_fila + 1)));
      // la siguiente, desde las impares
      r = _mm512_or_si512(
          r, _mm512_or_si512(shl(impares, bits_fila + 1), shr(impares, bits_fila - 1)));
      return _mm512_and_si512(r, libres);
    };
    auto pide = [](size_t n) {  // memoria para n conjuntos
      void* p = aligned_alloc(64, n * 64);
      if (!p) {
        fprintf(stderr, "sin memoria\n");
        exit(1);
      }
      return (__m512i*)p;
    };
    // [trío]: dónde está perdida la presa. Las de ahora y las de la vuelta siguiente
    __m512i *perdidas = pide(n_trios), *una_movida = pide((size_t)N * n_pares),
            *nuevas = pide(n_trios);
    if (guarda) {
      tabla = (uint8_t*)malloc(n_trios * N);
    }
#pragma omp parallel for schedule(static)
    for (size_t i = 0; i < n_trios; i++) {
      perdidas[i] = _mm512_setzero_si512();
      if (guarda) memset(tabla + i * N, 255, N);
    }
    vector<std::array<int, 3>> trio(n_trios);
    for (int c = 0; c < N; c++)
      for (int b = 0; b <= c; b++)
        for (int a = 0; a <= b; a++) trio[indice(a, b, c)] = {a, b, c};
#pragma omp parallel for schedule(static)
    for (size_t i = 0; i < n_trios; i++) {
      alignas(64) uint64_t palabras[8] = {};
      for (int cazadora : trio[i]) {
        int bit = bit_de(cazadora);
        palabras[bit >> 6] |= 1ull << (bit & 63);
        if (guarda) tabla[i * N + cazadora] = 0;
      }
      perdidas[i] = _mm512_load_si512(palabras);
    }
    for (int turno = 1; turno < 250; turno++) {
      // una_movida[a][par b,c]: perdidas en alguno de los movimientos de la primera
#pragma omp parallel for schedule(dynamic, 1)
      for (int a = 0; a < N; a++)
        for (int c = 0; c < N; c++)
          for (int b = 0; b <= c; b++) {
            __m512i r = _mm512_setzero_si512();
            for (int k = 0; k < mapa.n_vecinos[a]; k++)
              r = _mm512_or_si512(r, perdidas[indice(mapa.vecinos[a][k], b, c)]);
            una_movida[a * n_pares + indice_par(b, c)] = r;
          }
      size_t cambios = 0;
#pragma omp parallel for schedule(static) reduction(+ : cambios)
      for (size_t i = 0; i < n_trios; i++) {
        auto [a, b, c] = trio[i];
        // y en alguno de los de las otras dos: donde está perdida si mueven ellas
        __m512i si_mueven_ellas = _mm512_setzero_si512();
        const __m512i* de_a = una_movida + a * n_pares;
        for (int j = 0; j < mapa.n_vecinos[b]; j++)
          for (int k = 0; k < mapa.n_vecinos[c]; k++)
            si_mueven_ellas = _mm512_or_si512(
                si_mueven_ellas, de_a[indice_par(mapa.vecinos[b][j], mapa.vecinos[c][k])]);
        // turno de la presa: pierde si todas sus salidas pierden
        __m512i se_salva = vecinas(_mm512_andnot_si512(si_mueven_ellas, libres));
        __m512i ahora = _mm512_or_si512(perdidas[i], _mm512_andnot_si512(se_salva, libres)),
                cambian = _mm512_andnot_si512(perdidas[i], ahora);
        nuevas[i] = ahora;
        if (_mm512_test_epi64_mask(cambian, cambian)) {
          alignas(64) uint64_t palabras[8];
          _mm512_store_si512(palabras, cambian);
          for (int w = 0; w < 8; w++)
            while (palabras[w]) {
              int bit = __builtin_ctzll(palabras[w]);
              palabras[w] &= palabras[w] - 1;
              if (guarda) tabla[i * N + sitio_de[w * 64 + bit]] = turno;
              cambios++;
            }
        }
      }
      std::swap(perdidas, nuevas);
      if (!cambios) break;
      max_turnos = turno;
    }
    double sin_captura = 0;
#pragma omp parallel for reduction(+ : sin_captura)
    for (size_t i = 0; i < n_trios; i++) {
      __m512i a_salvo = _mm512_andnot_si512(perdidas[i], libres);
      alignas(64) uint64_t palabras[8];
      _mm512_store_si512(palabras, a_salvo);
      for (int w = 0; w < 8; w++) sin_captura += __builtin_popcountll(palabras[w]);
    }
    parte_sin_captura = sin_captura / ((double)n_trios * N);
    free(perdidas);
    free(una_movida);
    free(nuevas);
  }
};
