#define ENTRENA
#include "arbol.h"
#include <cstdio>
#include <random>
#include "mundos.h"
static Red R, G;
static Mundo m;
static Traza t;
int main() {
  Azar z;
  std::mt19937 mt(3);
  std::normal_distribution<float> nd;
  float *p = (float *)&R;
  for (int i = 0; i < NPAR; i++) p[i] = nd(mt) * .12f;
  R.c2 = 4;
  genera(m, z);
  printf("N=%d NPAR=%d\n", m.N, NPAR);
  for (int tp = 0; tp < 3; tp++) {
    Estado s{{5, 40, 77}, 33, (u8)tp};
    float pi[21] = {};
    for (int i = 0; i < 3; i++) {
      int n = m.nv[tp == 1 ? s.h[i] : s.p];
      for (int j = 0; j < n; j++) pi[i * 7 + j] = 1.f / n * (j % 2 ? 1.5f : .5f);
      float S = 0;
      for (int j = 0; j < n; j++) S += pi[i * 7 + j];
      for (int j = 0; j < n; j++) pi[i * 7 + j] /= S;
    }
    memset(&G, 0, sizeof G);
    Perd P;
    aprende(R, m, s, pi, 30, 1, 1, t, G, P);
    auto L = [&] {
      Perd q;
      static Red g2;
      aprende(R, m, s, pi, 30, 1, 1, t, g2, q);
      return q.v + q.p;
    };
    double ne = 0, nd2 = 0;
    int cnt = 0;
    struct {
      const char *n;
      float *b;
      int k;
    } z2[] = {{"eA", R.eA[0], ND * D1},     {"eM", R.eM[0][0], 192 * D1},
              {"e1", R.e1[0], 64 * D1},     {"W2", R.W2[0], D1 * D2},
              {"Wg", R.Wg[0], D2 * DG},     {"W3", R.W3[0], D2 * D2},
              {"Ug", R.Ug[0], DG * D2},     {"b3", R.b3, D2},
              {"V1", R.V1[0], 4 * D2 * DV}, {"V2", R.V2, DV},
              {"Q", R.Q[0][0], 2 * D2 * K}, {"kap", R.kap[0][0], 2 * ND * K},
              {"gat", R.gat[0], 8 * K},     {"own", R.own[0], ND * K},
              {"loc", R.loc[0], 2 * D2},    {"quieta", R.quieta, 3}};
    for (auto &q : z2) {
      float *g = (float *)&G + (q.b - p);
      int b = 0;
      for (int i = 0; i < q.k; i++)
        if (fabsf(g[i]) > fabsf(g[b])) b = i;
      if (g[b] == 0) continue;
      float o = q.b[b], e = 3e-3;
      q.b[b] = o + e;
      double a = L();
      q.b[b] = o - e;
      double c = L();
      q.b[b] = o;
      printf("%d %-6s num %9.4f ana %9.4f\n", tp, q.n, (a - c) / (2 * e), g[b]);
    }
  }
}
