// k=2 o 3 cazadoras que descansan 1 de cada P turnos (P=0: nunca)
#include "exacto.h"
int main(int ac, char **av) {
  int W = atoi(av[1]), H = atoi(av[2]);
  double d = atof(av[3]);
  int a = atoi(av[4]), b = atoi(av[5]);
  int K = atoi(av[6]), P = atoi(av[7]);
  int n = atoi(av[8]);
  std::mt19937 g(11);
  bool all = ac > 9;
  int PP = std::max(P, 1);
  for (int it = 0; it < n; it++) {
    Mapa m = genera(g, W, H, d, a, b);
    int N = m.N;
    vector<size_t> c3(N + 1), c2(N + 1);
    for (size_t i = 0; i <= (size_t)N; i++) {
      c3[i] = i * (i + 1) * (i + 2) / 6;
      c2[i] = i * (i + 1) / 2;
    }
    // para K=2 se usa c fijo =0..: tuplas (a<=b)
    auto ix = [&](int a, int b, int c) {
      if (a > b) std::swap(a, b);
      if (K == 2) return c2[b] + a;
      if (b > c) std::swap(b, c);
      if (a > b) std::swap(a, b);
      return c3[c] + c2[b] + a;
    };
    auto ip = [&](int b, int c) {
      if (b > c) std::swap(b, c);
      return c2[c] + b;
    };
    size_t NT = K == 2 ? c2[N] : c3[N], NP = c2[N];
    vector<std::array<int, 3>> tup(NT);
    if (K == 2) {
      for (int b = 0; b < N; b++)
        for (int a = 0; a <= b; a++) tup[ix(a, b, 0)] = {a, b, -1};
    } else
      for (int c = 0; c < N; c++)
        for (int b = 0; b <= c; b++)
          for (int a = 0; a <= b; a++) tup[ix(a, b, c)] = {a, b, c};
    int E = W + 1;
    auto bit = [&](int n) {
      int c = m.celda[n];
      return (c / W) * E + c % W;
    };
    alignas(64) uint64_t lib[8] = {}, par[8] = {}, imp[8] = {};
    for (int n = 0; n < N; n++) {
      int b = bit(n);
      lib[b >> 6] |= 1ull << (b & 63);
      ((m.celda[n] / W) & 1 ? imp : par)[b >> 6] |= 1ull << (b & 63);
    }
    __m512i LI = _mm512_load_si512(lib), PA = _mm512_load_si512(par), IM = _mm512_load_si512(imp);
    auto shl = Exacto::shl, shr = Exacto::shr;
    auto dil = [&](__m512i x) {
      __m512i e = _mm512_and_si512(x, PA), o = _mm512_and_si512(x, IM), r = x;
      for (__m512i y : {shl(x, 1), shr(x, 1), shl(x, E), shr(x, E), shl(e, E - 1), shr(e, E + 1),
                        shl(o, E + 1), shr(o, E - 1)})
        r = _mm512_or_si512(r, y);
      return _mm512_and_si512(r, LI);
    };
    auto al = [](size_t n) { return (__m512i *)aligned_alloc(64, n * 64); };
    vector<__m512i *> L(PP);
    __m512i *A = al(K == 3 ? (size_t)N * NP : (size_t)N * N), *Wh = al(NT);
    for (int f = 0; f < PP; f++) {
      L[f] = al(NT);
#pragma omp parallel for
      for (size_t i = 0; i < NT; i++) {
        alignas(64) uint64_t q[8] = {};
        for (int h : tup[i])
          if (h >= 0) {
            int b = bit(h);
            q[b >> 6] |= 1ull << (b & 63);
          }
        L[f][i] = _mm512_load_si512(q);
      }
    }
    auto cuenta = [&](__m512i *X) {
      double f = 0;
#pragma omp parallel for reduction(+ : f)
      for (size_t i = 0; i < NT; i++) {
        alignas(64) uint64_t q[8];
        _mm512_store_si512(q, X[i]);
        for (int w = 0; w < 8; w++) f += __builtin_popcountll(q[w]);
      }
      return f / NT / N;
    };
    // iteracion por turnos: t = turnos restantes; L[f] se recorre hacia atras en el tiempo por fase
    vector<double> ant(PP, 0);
    double med = 0;
    int t;
    double prev = cuenta(L[0]);
    int quieto = 0;
    int tj = 0;
    double sumT = 0;
    for (t = 1; t < 900; t++) {
      int f = PP == 1 ? 0 : ((-t) % PP + PP) % PP, g2 = (f + 1) % PP;
      __m512i *S = L[g2];
      bool rest = P && f == PP - 1;
      size_t ch = 0;
      if (!rest) {
        if (K == 3) {
#pragma omp parallel for schedule(dynamic, 1)
          for (int a = 0; a < N; a++)
            for (int c = 0; c < N; c++)
              for (int b = 0; b <= c; b++) {
                __m512i r = _mm512_setzero_si512();
                for (int k = 0; k < m.nv[a]; k++) r = _mm512_or_si512(r, S[ix(m.v[a][k], b, c)]);
                A[a * NP + ip(b, c)] = r;
              }
#pragma omp parallel for
          for (size_t i = 0; i < NT; i++) {
            auto [a, b, c] = tup[i];
            __m512i r = _mm512_setzero_si512();
            for (int j = 0; j < m.nv[b]; j++)
              for (int k = 0; k < m.nv[c]; k++)
                r = _mm512_or_si512(r, A[a * NP + ip(m.v[b][j], m.v[c][k])]);
            Wh[i] = r;
          }
        } else {
#pragma omp parallel for
          for (size_t i = 0; i < NT; i++) {
            auto [a, b, c] = tup[i];
            __m512i r = _mm512_setzero_si512();
            for (int j = 0; j < m.nv[a]; j++)
              for (int k = 0; k < m.nv[b]; k++)
                r = _mm512_or_si512(r, S[ix(m.v[a][j], m.v[b][k], 0)]);
            Wh[i] = r;
          }
        }
        S = Wh;
      }
      __m512i *Q = PP == 1 ? L[0] : L[f];
#pragma omp parallel for reduction(+ : ch)
      for (size_t i = 0; i < NT; i++) {
        __m512i s = dil(_mm512_andnot_si512(S[i], LI)),
                n = _mm512_or_si512(Q[i], _mm512_andnot_si512(s, LI)),
                d = _mm512_andnot_si512(Q[i], n);
        if (_mm512_test_epi64_mask(d, d)) ch++;
        Q[i] = n;
      }
      if (f == 0) {
        double c = cuenta(L[0]);
        sumT += (c - prev) * t;
        prev = c;
      }
      if (ch) quieto = 0;
      else if (++quieto >= PP) break;
      tj = ch ? t : tj;
    }
    printf("K=%d descansa 1/%d N=%d max=%d escapa siempre=%.4f media=%.1f\n", K, P, N, tj, 1 - prev,
           sumT / prev);
    fflush(stdout);
    for (auto *q : L) free(q);
    free(A);
    free(Wh);
  }
}
