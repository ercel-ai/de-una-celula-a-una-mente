// cuantos futuros imaginados acaban en captura: ./suenos pesos mundos sims
#include <cstdio>
#include <cstdlib>
#include <cstring>
#define NATIVO
#include "motor.cpp"
#include "mundos.h"
int main(int c, char **v) {
  FILE *f = fopen(v[1], "rb");
  if (!f || !fread(&R, sizeof R, 1, f)) return 1;
  int nm = atoi(v[2]), ns = atoi(v[3]);
  float ini = 0, med = 0, ult = 0, e0 = 0;
  static Mundo N;
  Azar y;
  y.s = 991 * 0x9E3779B97F4A7C15ull | 1;
  for (int i = 0; i < 20; i++) y.n();
  semilla(5);
  float cap = 0, tot = 0, lon = 0, mov = 0, mt = 0, dis = 0;
  for (int q = 0; q < nm; q++) {
    genera(N, y);
    M = N;
    prepara(R, M, B);
    olvida();
    int h = y.k(M.N), p = 0;
    for (int i = 0; i < M.N; i++)
      if (M.D[h][i] > M.D[h][p]) p = i;
    pon(h, M.v[h][y.k(M.nv[h])], M.v[h][y.k(M.nv[h])], p, 0);
    piensa(ns);
    for (int i = 0; i < 30; i++) {
      e0 -= evs;
      int n = suenya(56, .55);
      e0 += evs;
      {
        auto va = [&](int j) {
          Estado s;
          for (int b = 0; b < 3; b++) s.h[b] = suenyo[j * 4 + b];
          s.p = suenyo[j * 4 + 3];
          s.tipo = 0;
          if (fin(s)) return 0.f;
          static Traza Q;
          return adelante(R, M, s, Q, &B);
        };
        ini += va(0);
        med += va(n < 20 ? n : 20);
        ult += va(n < 40 ? n : 40);
      }
      tot++;
      cap += io[0];
      if (io[0]) lon += n;
      for (int j = 0; j < n; j++)
        for (int b = 0; b < 3; b++) {
          mt++;
          mov += suenyo[j * 4 + b] != suenyo[j * 4 + 4 + b];
        }
      int e = n < 20 ? n : 20;
      for (int b = 0; b < 3; b++) dis += M.D[suenyo[b]][suenyo[e * 4 + b]];
    }
  }
  printf(
      "%s: captura %.0f%% en %.1f turnos | se mueven %.0f%% de lo posible | se alejan %.1f "
      "casillas en 20 turnos | le quedan %.1f, a los 20 %.1f, a los 40 %.1f | %.0f evaluaciones\n",
      v[1], 100 * cap / tot, lon / fmx(cap, 1), 200 * mov / mt, dis / tot / 3, ini / tot, med / tot,
      ult / tot, e0 / tot);
}
