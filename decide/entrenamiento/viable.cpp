#include "exacto.h"
#include <chrono>
int main(int ac, char **av) {
  int W = atoi(av[1]), H = atoi(av[2]);
  double d = atof(av[3]);
  int a = atoi(av[4]), b = atoi(av[5]);
  int n = atoi(av[6]);
  std::mt19937 g(7);
  for (int i = 0; i < n; i++) {
    Mapa m = genera(g, W, H, d, a, b);
    auto t0 = std::chrono::steady_clock::now();
    Exacto e(m);
    double s = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
    // salida tipica: cazadoras juntas en un sitio, presa donde quiera; y cazadoras al azar
    double m1 = 0, m2 = 0, mx = 0;
    int k = 3000;
    for (int j = 0; j < k; j++) {
      int h = g() % m.N;
      int best = 0;
      for (int p = 0; p < m.N; p++) best = std::max<int>(best, e.t(h, h, h, p));
      m1 += best;
      int x = g() % m.N, y = g() % m.N, z = g() % m.N, p = g() % m.N;
      int q = e.t(x, y, z, p);
      m2 += q;
      mx = std::max<double>(mx, best);
    }
    printf("N=%d muros=%d max=%d sinfin=%.4f juntas(mejor presa)=%.1f max %.0f azar=%.1f  %.1fs\n",
           m.N, W * H - m.N, e.maxT, e.sinfin, m1 / k, mx, m2 / k, s);
    if (i == 0) puts(dibuja(m).c_str());
    fflush(stdout);
  }
}
