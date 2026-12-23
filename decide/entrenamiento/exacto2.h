#pragma once
// Solucion exacta con 3 cazadoras a la mitad de velocidad. Analisis hacia atras por bits. T0/T2[tupla*N+p]: turnos hasta la captura con juego perfecto,
// mueve la presa; T0: despues mueven ellas; T2: ellas descansan. 255 = no hay captura.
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
#ifndef __AVX512F__ // procesadores sin AVX-512: los mismos valores con resuelve.h, más despacio (un solo hilo)
#include "resuelve.h"
#include <memory>
struct Exacto {
  std::unique_ptr<Resuelve> R = std::make_unique<Resuelve>();
  u8 *mem;
  int maxT = 0;
  double estados = 0, escapa = 0;
  Exacto(const Mundo &m) {
    mem = (u8 *)aligned_alloc(64, Resuelve::memoria(m.N));
    if (!R->empieza(m, mem)) fprintf(stderr, "este mundo no cabe\n"), exit(1);
    while (R->paso());
    double f = 0;
    for (int c = 0; c < m.N; c++)
      for (int b = 0; b <= c; b++)
        for (int a = 0; a <= b; a++)
          for (int p = 0; p < m.N; p++)
            for (int tipo = 0; tipo < 3; tipo += 2) {
              Estado s;
              s.h[0] = a, s.h[1] = b, s.h[2] = c, s.p = p, s.tipo = tipo;
              int v = R->t(s);
              estados++;
              if (v == 255) f++;
              else maxT = mx(maxT, v);
            }
    escapa = f / estados;
  }
  int t(const Estado &s) const { return R->t(s); }
  ~Exacto() { free(mem); }
};
#else
struct Exacto {
  const Mundo &m;
  int N, E, maxT = 0;
  size_t NT, NP;
  vector<size_t> c3, c2;
  uint8_t *T0, *T2;
  vector<std::array<uint8_t, 3>> tup;
  double estados = 0, escapa = 0;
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
  int t(const Estado &s) const {
    if (s.tipo == 0) return T0[ix(s.h[0], s.h[1], s.h[2]) * N + s.p];
    if (s.tipo == 2) return T2[ix(s.h[0], s.h[1], s.h[2]) * N + s.p];
    int r = 255;
    for (int i = 0; i < m.nv[s.h[0]]; i++)
      for (int j = 0; j < m.nv[s.h[1]]; j++)
        for (int k = 0; k < m.nv[s.h[2]]; k++)
          r = mn(r, T2[ix(m.v[s.h[0]][i], m.v[s.h[1]][j], m.v[s.h[2]][k]) * N + s.p]);
    return r;
  }
  ~Exacto() {
    free(T0);
    free(T2);
  }
  static __m512i shl(__m512i x, int k) {
    __m512i t = _mm512_alignr_epi64(x, _mm512_setzero_si512(), 7);
    return _mm512_or_si512(_mm512_slli_epi64(x, k), _mm512_srli_epi64(t, 64 - k));
  }
  static __m512i shr(__m512i x, int k) {
    __m512i t = _mm512_alignr_epi64(_mm512_setzero_si512(), x, 1);
    return _mm512_or_si512(_mm512_srli_epi64(x, k), _mm512_slli_epi64(t, 64 - k));
  }
  Exacto(const Mundo &mm) : m(mm) {
    N = m.N;
    int W = m.W;
    E = W + 1;
    c3.resize(N + 1);
    c2.resize(N + 1);
    for (size_t i = 0; i <= (size_t)N; i++) {
      c3[i] = i * (i + 1) * (i + 2) / 6;
      c2[i] = i * (i + 1) / 2;
    }
    NT = c3[N];
    NP = c2[N];
    tup.resize(NT);
    for (int c = 0; c < N; c++)
      for (int b = 0; b <= c; b++)
        for (int a = 0; a <= b; a++) tup[ix(a, b, c)] = {(uint8_t)a, (uint8_t)b, (uint8_t)c};
    estados = (double)NT * N * 2;
    auto bit = [&](int n) {
      int c = m.celda[n];
      return (c / W) * E + c % W;
    };
    alignas(64) uint64_t lib[8] = {}, par[8] = {}, imp[8] = {};
    static int b2n[512];
    for (int n = 0; n < N; n++) {
      int b = bit(n);
      b2n[b] = n;
      lib[b >> 6] |= 1ull << (b & 63);
      ((m.celda[n] / W) & 1 ? imp : par)[b >> 6] |= 1ull << (b & 63);
    }
    __m512i LI = _mm512_load_si512(lib), PA = _mm512_load_si512(par), IM = _mm512_load_si512(imp);
    auto dil = [&](__m512i x) {
      __m512i e = _mm512_and_si512(x, PA), o = _mm512_and_si512(x, IM),
              r = _mm512_or_si512(x, _mm512_or_si512(shl(x, 1), shr(x, 1)));
      r = _mm512_or_si512(r, _mm512_or_si512(shl(x, E), shr(x, E)));
      r = _mm512_or_si512(r, _mm512_or_si512(shl(e, E - 1), shr(e, E + 1)));
      r = _mm512_or_si512(r, _mm512_or_si512(shl(o, E + 1), shr(o, E - 1)));
      return _mm512_and_si512(r, LI);
    };
    auto al = [](size_t n) { return (__m512i *)aligned_alloc(64, n * 64); };
    __m512i *L0 = al(NT), *L2 = al(NT), *A = al((size_t)N * NP), *S = al(NT);
    T0 = (uint8_t *)malloc(NT * N);
    T2 = (uint8_t *)malloc(NT * N);
    memset(T0, 255, NT * N);
    memset(T2, 255, NT * N);
#pragma omp parallel for
    for (size_t i = 0; i < NT; i++) {
      alignas(64) uint64_t q[8] = {};
      for (int h : tup[i]) {
        int b = bit(h);
        q[b >> 6] |= 1ull << (b & 63);
        T0[i * N + h] = T2[i * N + h] = 0;
      }
      L0[i] = L2[i] = _mm512_load_si512(q);
    }
    int quieto = 0;
    for (int t = 1; t < 254;
         t++) { // cada vuelta calcula «pierde en t o menos» para las dos fases a partir de t-1
      static vector<__m512i> n0;
      size_t ch = 0;
      n0.resize(0);
#pragma omp parallel for schedule(dynamic, 1)
      for (int a = 0; a < N; a++)
        for (int c = 0; c < N; c++)
          for (int b = 0; b <= c; b++) {
            __m512i r = _mm512_setzero_si512();
            for (int k = 0; k < m.nv[a]; k++) r = _mm512_or_si512(r, L2[ix(m.v[a][k], b, c)]);
            A[a * NP + ip(b, c)] = r;
          }
      auto pon = [&](uint8_t *T, size_t i, __m512i d) {
        alignas(64) uint64_t q[8];
        _mm512_store_si512(q, d);
        for (int w = 0; w < 8; w++)
          while (q[w]) {
            int z = __builtin_ctzll(q[w]);
            q[w] &= q[w] - 1;
            T[i * N + b2n[w * 64 + z]] = t;
          }
      };
#pragma omp parallel for reduction(+ : ch)
      for (size_t i = 0; i < NT; i++) {
        auto [a, b, c] = tup[i];
        __m512i r = _mm512_setzero_si512();
        const __m512i *Q = A + (size_t)a * NP;
        for (int j = 0; j < m.nv[b]; j++)
          for (int k = 0; k < m.nv[c]; k++) r = _mm512_or_si512(r, Q[ip(m.v[b][j], m.v[c][k])]);
        // fase 2: la presa mueve y queda en fase 0 con ellas quietas (usa L0 de t-1)
        __m512i s2 = dil(_mm512_andnot_si512(L0[i], LI)),
                x2 = _mm512_or_si512(L2[i], _mm512_andnot_si512(s2, LI)),
                d2 = _mm512_andnot_si512(L2[i], x2);
        __m512i s0 = dil(_mm512_andnot_si512(r, LI)),
                x0 = _mm512_or_si512(L0[i], _mm512_andnot_si512(s0, LI)),
                d0 = _mm512_andnot_si512(L0[i], x0);
        if (_mm512_test_epi64_mask(d2, d2)) {
          pon(T2, i, d2);
          ch++;
        }
        if (_mm512_test_epi64_mask(d0, d0)) {
          pon(T0, i, d0);
          ch++;
        }
        L0[i] = x0;
        S[i] = x2;
      }
      std::swap(L2, S);
      if (!ch) break;
      maxT = t;
    }
    double f = 0;
#pragma omp parallel for reduction(+ : f)
    for (size_t i = 0; i < NT * N; i++) f += (T0[i] == 255) + (T2[i] == 255);
    escapa = f / estados;
    free(L0);
    free(L2);
    free(A);
    free(S);
  }
};
#endif
