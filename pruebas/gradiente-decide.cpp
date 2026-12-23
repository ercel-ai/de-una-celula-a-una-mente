// ¿Están bien las derivadas escritas a mano de la red que caza?
//
// En coma flotante de 32 bits el error de redondeo tapa las derivadas pequeñas. Por eso la prueba
// compila la misma cerebro.h pasada a 64 bits (ver gradientes.test.mjs) y compara, bloque a bloque,
// la derivada de aprende() con la que sale de mover los números de verdad (diferencias centrales).
// La pérdida incluye el pequeño castigo a las preferencias extremas, que aprende() suma al gradiente
// pero no a la pérdida que imprime.
#define ENTRENA
#include <cmath>
#include <cstdio>
#include <cstring>
#include <random>
#include <vector>
#include "cerebro.h"
#include "mundos.h"
static Red R, G, X;
static Mundo m;
static Traza t;

int main(int ac, char** av) {
  std::mt19937 mt(3);
  std::normal_distribution<double> nd;
  double* p = (double*)&R;
  if (ac > 1) {  // unos pesos entrenados
    static float w[NPAR];
    FILE* f = fopen(av[1], "rb");
    if (!f || fread(w, 4, NPAR, f) != NPAR) return 2;
    for (int i = 0; i < NPAR; i++) p[i] = w[i];
  } else {  // o unos al azar
    for (int i = 0; i < NPAR; i++) p[i] = nd(mt) * .12;
    R.c2 = 4;
  }
  Azar z;
  genera(m, z);
  struct Bloque {
    const char* nombre;
    double* donde;
    int n;
  } bloques[] = {{"eS", R.eS[0], ND * D1},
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
  for (auto& b : bloques) {
    double nn = 0, aa = 0, na = 0;
    for (int r = 0; r < 48; r++) {
      Estado s;
      for (int i = 0; i < 3; i++) s.h[i] = z.k(m.N);
      s.p = z.k(m.N);
      s.tipo = r % 3;
      int q = s.tipo == 1 ? 3 : 1;
      double pi[21] = {};
      for (int i = 0; i < q; i++) {
        int n = m.nv[q == 3 ? s.h[i] : s.p];
        double S = 0;
        for (int j = 0; j < n; j++) S += pi[i * 7 + j] = z.u() + .05;
        for (int j = 0; j < n; j++) pi[i * 7 + j] /= S;
      }
      adelante(R, m, s, t);
      double obj = pow(t.o + .6 + 1, 2) - 1;
      auto perdida = [&] {
        Perd P;
        aprende(R, m, s, pi, obj, 1, 1, t, X, P);
        double l = P.v + P.p;
        for (int i = 0; i < q; i++) {
          int n = m.nv[q == 3 ? s.h[i] : s.p];
          double media = 0;
          for (int j = 0; j < n; j++) media += t.lg[i][j] / n;
          for (int j = 0; j < n; j++) l += .002 * pow(t.lg[i][j] - media, 2);
        }
        return l;
      };
      memset(&G, 0, sizeof G);
      Perd P;
      aprende(R, m, s, pi, obj, 1, 1, t, G, P);
      std::vector<double> u(b.n), o(b.donde, b.donde + b.n);
      double analitica = 0, e = 1e-7;
      const double* g = (double*)&G + (b.donde - p);
      for (int i = 0; i < b.n; i++) analitica += (u[i] = nd(mt)) * g[i];
      for (int i = 0; i < b.n; i++) b.donde[i] = o[i] + e * u[i];
      double mas = perdida();
      for (int i = 0; i < b.n; i++) b.donde[i] = o[i] - e * u[i];
      double menos = perdida();
      for (int i = 0; i < b.n; i++) b.donde[i] = o[i];
      double numerica = (mas - menos) / (2 * e);
      nn += numerica * numerica;
      aa += analitica * analitica;
      na += numerica * analitica;
    }
    printf("%s %.8f %.8f\n", b.nombre, na / sqrt(nn * aa), sqrt(aa / nn));
  }
}
