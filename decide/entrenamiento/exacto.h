#pragma once
// Solucion exacta de la persecucion con 3 cazadoras: analisis hacia atras sobre todas las posiciones, a nivel de bits.
// T1[tupla][p]: turno de la presa; numero de turnos de caza hasta la captura con juego perfecto (0 = ya cazada).
#include "mapa.h"
#include <immintrin.h>
#include <omp.h>
#include <cstdio>
#include <cstdlib>
struct Exacto {
  const Mapa *m;
  int N, E;
  size_t NT;
  vector<size_t> c3, c2;
  uint8_t *T = nullptr;
  int maxT = 0;
  double sinfin = 0;
  size_t ix(int a, int b, int c) const {
    if (a > b) std::swap(a, b);
    if (b > c) std::swap(b, c);
    if (a > b) std::swap(a, b);
    return c3[c] + c2[b] + a;
  }
  size_t ip(int b, int c) const {
    if (b > c) std::swap(b, c);
    return c2[c] + b;
  }
  uint8_t t(int a, int b, int c, int p) const {
    return T[ix(a, b, c) * N + p];
  } // turno de la presa
  int tc(int a, int b, int c, int p) const {
    int r = 255;
    auto &v = m->v;
    auto &n = m->nv;
    for (int i = 0; i < n[a]; i++)
      for (int j = 0; j < n[b]; j++)
        for (int k = 0; k < n[c]; k++) {
          int x = t(v[a][i], v[b][j], v[c][k], p);
          if (x < r) r = x;
        }
    return r == 255 ? 255 : r + 1;
  } // turno de las cazadoras
  ~Exacto() { free(T); }
  static __m512i shl(__m512i x, int k) {
    __m512i t = _mm512_alignr_epi64(x, _mm512_setzero_si512(), 7);
    return _mm512_or_si512(_mm512_slli_epi64(x, k), _mm512_srli_epi64(t, 64 - k));
  }
  static __m512i shr(__m512i x, int k) {
    __m512i t = _mm512_alignr_epi64(_mm512_setzero_si512(), x, 1);
    return _mm512_or_si512(_mm512_srli_epi64(x, k), _mm512_slli_epi64(t, 64 - k));
  }
  Exacto(const Mapa &mm, bool guarda = true) : m(&mm) {
    N = mm.N;
    int W = mm.W, H = mm.H;
    E = W + 1;
    if (E * H > 512) {
      fprintf(stderr, "mapa grande\n");
      exit(1);
    }
    c3.resize(N + 1);
    c2.resize(N + 1);
    for (size_t i = 0; i <= (size_t)N; i++) {
      c3[i] = i * (i + 1) * (i + 2) / 6;
      c2[i] = i * (i + 1) / 2;
    }
    NT = c3[N];
    size_t NP = c2[N];
    auto bit = [&](int n) {
      int c = mm.celda[n];
      return (c / W) * E + c % W;
    };
    alignas(64) uint64_t lib[8] = {}, par[8] = {}, imp[8] = {};
    vector<int> b2n(512, -1);
    for (int n = 0; n < N; n++) {
      int b = bit(n);
      b2n[b] = n;
      lib[b >> 6] |= 1ull << (b & 63);
      ((mm.celda[n] / W) & 1 ? imp : par)[b >> 6] |= 1ull << (b & 63);
    }
    __m512i LI = _mm512_load_si512(lib), PA = _mm512_load_si512(par), IM = _mm512_load_si512(imp);
    auto dil = [&](__m512i x) {
      __m512i e = _mm512_and_si512(x, PA), o = _mm512_and_si512(x, IM),
              r = _mm512_or_si512(x, _mm512_or_si512(shl(x, 1), shr(x, 1)));
      r = _mm512_or_si512(r, _mm512_or_si512(shl(x, E), shr(x, E))); // misma columna, fila +-1
      r = _mm512_or_si512(r, _mm512_or_si512(shl(e, E - 1), shr(e, E + 1))); // par: columna-1
      r = _mm512_or_si512(r, _mm512_or_si512(shl(o, E + 1), shr(o, E - 1))); // impar: columna+1
      return _mm512_and_si512(r, LI);
    };
    auto al = [](size_t n) {
      void *p = aligned_alloc(64, n * 64);
      if (!p) {
        fprintf(stderr, "sin memoria\n");
        exit(1);
      }
      return (__m512i *)p;
    };
    __m512i *L = al(NT), *A = al((size_t)N * NP), *Wh = al(NT);
    if (guarda) { T = (uint8_t *)malloc(NT * N); }
#pragma omp parallel for schedule(static)
    for (size_t i = 0; i < NT; i++) {
      L[i] = _mm512_setzero_si512();
      if (guarda) memset(T + i * N, 255, N);
    }
    vector<std::array<int, 3>> tup(NT);
    for (int c = 0; c < N; c++)
      for (int b = 0; b <= c; b++)
        for (int a = 0; a <= b; a++) tup[ix(a, b, c)] = {a, b, c};
#pragma omp parallel for schedule(static)
    for (size_t i = 0; i < NT; i++) {
      alignas(64) uint64_t q[8] = {};
      for (int h : tup[i]) {
        int b = bit(h);
        q[b >> 6] |= 1ull << (b & 63);
        if (guarda) T[i * N + h] = 0;
      }
      L[i] = _mm512_load_si512(q);
    }
    for (int t = 1; t < 250; t++) {
#pragma omp parallel for schedule(dynamic, 1)
      for (int a = 0; a < N; a++)
        for (int c = 0; c < N; c++)
          for (int b = 0; b <= c; b++) {
            __m512i r = _mm512_setzero_si512();
            for (int k = 0; k < mm.nv[a]; k++) r = _mm512_or_si512(r, L[ix(mm.v[a][k], b, c)]);
            A[a * NP + ip(b, c)] = r;
          }
      size_t cambios = 0;
#pragma omp parallel for schedule(static) reduction(+ : cambios)
      for (size_t i = 0; i < NT; i++) {
        auto [a, b, c] = tup[i];
        __m512i r = _mm512_setzero_si512();
        const __m512i *Q = A + a * NP;
        for (int j = 0; j < mm.nv[b]; j++)
          for (int k = 0; k < mm.nv[c]; k++) r = _mm512_or_si512(r, Q[ip(mm.v[b][j], mm.v[c][k])]);
        // turno de la presa: pierde si todas sus salidas pierden
        __m512i s = dil(_mm512_andnot_si512(r, LI));
        __m512i n = _mm512_or_si512(L[i], _mm512_andnot_si512(s, LI)),
                d = _mm512_andnot_si512(L[i], n);
        Wh[i] = n;
        if (_mm512_test_epi64_mask(d, d)) {
          alignas(64) uint64_t q[8];
          _mm512_store_si512(q, d);
          for (int w = 0; w < 8; w++)
            while (q[w]) {
              int z = __builtin_ctzll(q[w]);
              q[w] &= q[w] - 1;
              if (guarda) T[i * N + b2n[w * 64 + z]] = t;
              cambios++;
            }
        }
      }
      std::swap(L, Wh);
      if (!cambios) break;
      maxT = t;
    }
    double f = 0;
#pragma omp parallel for reduction(+ : f)
    for (size_t i = 0; i < NT; i++) {
      __m512i d = _mm512_andnot_si512(L[i], LI);
      alignas(64) uint64_t q[8];
      _mm512_store_si512(q, d);
      for (int w = 0; w < 8; w++) f += __builtin_popcountll(q[w]);
    }
    sinfin = f / ((double)NT * N);
    free(L);
    free(A);
    free(Wh);
  }
};
