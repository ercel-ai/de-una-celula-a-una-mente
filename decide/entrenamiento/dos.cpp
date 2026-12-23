#include "mapa.h"
#include <cstdio>
#include <cstdlib>
int main(int ac, char **av) {
  int W = atoi(av[1]), H = atoi(av[2]);
  double d = atof(av[3]);
  int a = atoi(av[4]), b = atoi(av[5]);
  int n = atoi(av[6]);
  std::mt19937 g(7);
  for (int it = 0; it < n; it++) {
    Mapa m = genera(g, W, H, d, a, b);
    int N = m.N;
    auto I = [&](int x, int y, int p) { return ((size_t)x * N + y) * N + p; };
    vector<uint8_t> T((size_t)N * N * N, 255), C((size_t)N * N * N, 255);
    for (int x = 0; x < N; x++)
      for (int y = 0; y < N; y++) { T[I(x, y, x)] = T[I(x, y, y)] = 0; }
    int t;
    for (t = 1; t < 250; t++) {
      size_t ch = 0;
#pragma omp parallel for reduction(+ : ch)
      for (int x = 0; x < N; x++)
        for (int y = 0; y < N; y++)
          for (int p = 0; p < N; p++)
            if (C[I(x, y, p)] == 255) {
              bool w = false;
              for (int i = 0; i < m.nv[x] && !w; i++)
                for (int j = 0; j < m.nv[y] && !w; j++) w = T[I(m.v[x][i], m.v[y][j], p)] < t;
              if (w) C[I(x, y, p)] = t;
            }
#pragma omp parallel for reduction(+ : ch)
      for (int x = 0; x < N; x++)
        for (int y = 0; y < N; y++)
          for (int p = 0; p < N; p++)
            if (T[I(x, y, p)] == 255) {
              bool l = true;
              for (int i = 0; i < m.nv[p] && l; i++) l = C[I(x, y, m.v[p][i])] <= t;
              if (l) {
                T[I(x, y, p)] = t;
                ch++;
              }
            }
      if (!ch) break;
    }
    double inf = 0, s = 0, c = 0;
    for (auto q : T) {
      if (q == 255) inf++;
      else {
        s += q;
        c++;
      }
    }
    printf("2 cazadoras N=%d max=%d inf=%.3f media finita %.1f\n", N, t - 1, inf / T.size(), s / c);
  }
}
