#define ENTRENA
#include "arbol.h"
#include <cstdio>
#include <random>
#include <cmath>
#include <vector>
#include <cstring>
#include "mundos.h"
static Red R, G, Rm;
static Mundo m;
static Traza t;
int main(int ac, char **av) {
  FILE *f = fopen(av[1], "rb");
  fread(&R, sizeof R, 1, f);
  fclose(f);
  Azar z;
  z.s = 12345678912345ull;
  for (int i = 0; i < 20; i++) z.n();
  std::mt19937 mt(3);
  std::normal_distribution<float> nd;
  float *p = (float *)&R;
  struct {
    const char *n;
    float *b;
    int k;
  } q[] = {{"eS", R.eS[0], ND * D1},
           {"eA", R.eA[0], ND * D1},
           {"eB", R.eB[0][0], 3 * ND * D1},
           {"eM", R.eM[0][0], 192 * D1},
           {"e1", R.e1[0], 64 * D1},
           {"e2", R.e2[0], 20 * D1},
           {"e3", R.e3[0], 32 * D1},
           {"eT", R.eT[0], 3 * D1},
           {"W2", R.W2[0], D1 * D2},
           {"b2", R.b2, D2},
           {"Wg", R.Wg[0], D2 * DG},
           {"bg", R.bg[0], 3 * DG},
           {"W3", R.W3[0], D2 * D2},
           {"Ug", R.Ug[0], DG * D2},
           {"b3", R.b3, D2},
           {"V1", R.V1[0], 4 * D2 * DV},
           {"c1", R.c1[0], 3 * DV},
           {"V2", R.V2, DV},
           {"Q", R.Q[0][0], 2 * D2 * K},
           {"kap", R.kap[0][0], 2 * ND * K},
           {"gat", R.gat[0], 8 * K},
           {"own", R.own[0], ND * K},
           {"loc", R.loc[0], 2 * D2},
           {"quieta", R.quieta, 3}};
  genera(m, z);
  for (auto &w : q) {
    double A = 0, B = 0, D = 0, mxw = 0;
    for (int i = 0; i < w.k; i++) mxw = fmax(mxw, fabsf(w.b[i]));
    for (int r = 0; r < 24; r++) {
      Estado s;
      for (int i = 0; i < 3; i++) s.h[i] = z.k(m.N);
      s.p = z.k(m.N);
      s.tipo = r % 3;
      float pi[21] = {};
      for (int i = 0; i < 3; i++) {
        int n = m.nv[s.tipo == 1 ? s.h[i] : s.p];
        float S = 0;
        for (int j = 0; j < n; j++) S += pi[i * 7 + j] = z.u() + .05f;
        for (int j = 0; j < n; j++) pi[i * 7 + j] /= S;
      }
      auto L = [&](Red &g) {
        Perd P;
        float o = adelante(R, m, s, t);
        (void)o;
        float obj = (t.o + .6f + 1) * (t.o + .6f + 1) - 1;
        static float fijo;
        if (&g == &G) fijo = obj;
        aprende(R, m, s, pi, fijo, 1, 1, t, g, P);
        return P.v + P.p;
      };
      memset(&G, 0, sizeof G);
      L(G);
      static Red X;
      std::vector<float> u(w.k), o(w.b, w.b + w.k);
      double an = 0;
      float *g = (float *)&G + (w.b - p);
      for (int i = 0; i < w.k; i++) {
        u[i] = nd(mt);
        an += (double)u[i] * g[i];
      }
      float e = 2e-4f;
      for (int i = 0; i < w.k; i++) w.b[i] = o[i] + e * u[i];
      double a = L(X);
      for (int i = 0; i < w.k; i++) w.b[i] = o[i] - e * u[i];
      double c = L(X);
      for (int i = 0; i < w.k; i++) w.b[i] = o[i];
      double nu = (a - c) / (2 * e);
      A += nu * an;
      B += nu * nu;
      D += an * an;
    }
    printf("%-6s coseno %.4f razon %.4f  max|w| %.2f\n", w.n, A / sqrt(B * D + 1e-20),
           sqrt(D / (B + 1e-20)), mxw);
  }
}
