// Duelo en muchos mundos: ./duelo pesos sims mundos [semilla] -> cuánto caza contra sí misma, contra quien huye al sitio más lejano y contra quien huye al que más tarda ella en alcanzar
#include "arbol.h"
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <memory>
#include <vector>
#include <algorithm>
#include "mundos.h"
static Red R;
typedef Arbol<60000, 9000> A;
int main(int ac, char **av) {
  FILE *f = fopen(av[1], "rb");
  if (!f || !fread(&R, sizeof R, 1, f)) return 1;
  fclose(f);
  int SIM = atoi(av[2]), NM = atoi(av[3]);
  u64 S0 = ac > 4 ? atoi(av[4]) : 1;
  const int TOPE = 225;
  std::vector<int> dur[3];
  for (auto &d : dur) d.resize(NM);
#pragma omp parallel for schedule(dynamic, 1) collapse(2)
  for (int q = 0; q < NM; q++)
    for (int modo = 0; modo < 3; modo++) {
      static thread_local A *t = new A;
      static thread_local Traza *tr = new Traza;
      static thread_local Base *B = (Base *)aligned_alloc(64, sizeof(Base));
      auto m = std::make_unique<Mundo>();
      Azar z;
      z.s = (S0 * 1000003 + q) * 0x9E3779B97F4A7C15ull | 1;
      for (int i = 0; i < 20; i++) z.n();
      genera(*m, z);
      prepara(R, *m, *B);
      auto ev = [&](const Estado &s, float pol[3][7]) {
        float v = adelante(R, *m, s, *tr, B);
        int k = s.tipo == 1 ? 3 : 1;
        for (int i = 0; i < k; i++) A::blando(tr->lg[i], pol[i], m->nv[k == 3 ? s.h[i] : s.p]);
        return v;
      };
      Estado s;
      int c = z.k(m->N);
      s.h[0] = c;
      s.h[1] = m->v[c][z.k(m->nv[c])];
      s.h[2] = m->v[c][z.k(m->nv[c])];
      int b = 0;
      for (int i = 0; i < m->N; i++)
        if (m->D[c][i] > m->D[c][b]) b = i;
      s.p = b;
      s.tipo = 0;
      int n = 0;
      static thread_local Historia *H = new Historia;
      H->limpia();
      H->mete(s);
      t->his = getenv("SINHIS") ? nullptr : H;
      auto fin = [&] { return s.p == s.h[0] || s.p == s.h[1] || s.p == s.h[2]; };
      while (n < TOPE && !fin()) {
        if (s.tipo != 1 && modo) {
          int o = 0, M = -999;
          for (int i = 0; i < m->N; i++) {
            int d = std::min({m->D[s.h[0]][i], m->D[s.h[1]][i], m->D[s.h[2]][i]}) * 2;
            int v = modo == 1 ? d : d - m->D[s.p][i];
            if (v > M) {
              M = v;
              o = i;
            }
          }
          int r = s.p, mm = 999;
          for (int j = 0; j < m->nv[s.p]; j++) {
            int y = m->v[s.p][j];
            int pel = (y == s.h[0] || y == s.h[1] || y == s.h[2]) ? 500 : 0;
            if (m->D[o][y] + pel < mm) {
              mm = m->D[o][y] + pel;
              r = y;
            }
          }
          s.p = r;
          n++;
        } else {
          t->reinicia(*m, s);
          t->simula(*m, ev);
          for (int i = 1; i < SIM; i++)
            if (t->simula(*m, ev) < 0) break;
          int k = 0;
          if (s.tipo == 1) {
            for (int i = 0; i < 3; i++) {
              int b = k >= 0 ? t->masvisto(k) : -1;
              if (b < 0) {
                int j0 = 0;
                float *P = t->pol[0][i];
                for (int j = 1; j < m->nv[s.h[i]]; j++)
                  if (P[j] > P[j0]) j0 = j;
                s.h[i] = m->v[s.h[i]][j0];
                k = -1;
                continue;
              }
              k = b;
              s.h[i] = t->a[b].h[i];
            }
          } else {
            s.p = t->a[t->masvisto(0)].p;
            n++;
          }
        }
        s.tipo = (s.tipo + 1) % 3;
        H->mete(s);
      }
      dur[modo][q] = fin() ? n : 999;
    }
  const char *nom[3] = {"contra si misma", "huye al mas lejano", "huye al mas a mano"};
  for (int k = 0; k < 3; k++) {
    auto d = dur[k];
    std::sort(d.begin(), d.end());
    int c = 0;
    double s = 0;
    for (int x : d)
      if (x < 999) {
        c++;
        s += x;
      }
    printf("  %-20s caza %5.1f%%  media %5.1f turnos  mediana %d  p90 %d\n", nom[k], 100. * c / NM,
           s / fmax(c, 1), d[NM / 2], d[NM * 9 / 10]);
  }
}
