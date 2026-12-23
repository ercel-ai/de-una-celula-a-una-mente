// Examen contra la solucion exacta: ./examen pesos sims mapas partidas [semilla]
#include "arbol.h"
#include "exacto2.h"
#include <memory>
#include <cmath>
#include <chrono>
#include "mundos.h"
static Red R;
typedef Arbol<120000, 20000> A;
int main(int ac, char **av) {
  FILE *f = fopen(av[1], "rb");
  if (!f || !fread(&R, sizeof R, 1, f)) return 1;
  fclose(f);
  int SIM = atoi(av[2]), NM = atoi(av[3]), NG = atoi(av[4]);
  Azar z;
  z.s = 0x9E3779B97F4A7C15ull * (ac > 5 ? atoi(av[5]) : 77);
  for (int i = 0; i < 20; i++) z.n();
  double est = 0, esc = 0;
  int mt = 0;
  auto m = std::make_unique<Mundo>();
  do genera(*m, z);
  while (m->N > 150);
  Exacto X(*m);
  int NP = NG;
  vector<Estado> P;
  Azar y;
  y.s = 12345;
  for (int i = 0; i < 20; i++) y.n();
  while ((int)P.size() < NP) {
    Estado s;
    for (int k = 0; k < 3; k++) s.h[k] = y.k(m->N);
    s.p = y.k(m->N);
    s.tipo = y.k(3) ? 1 : 0;
    if (s.p == s.h[0] || s.p == s.h[1] || s.p == s.h[2]) continue;
    if (X.t(s) < 4) continue;
    P.push_back(s);
  }
  for (float es : {1.5f, 3.f, 5.f})
    for (float cp : {.6f, 1.3f, 2.5f}) {
      ESCALA = es;
      CP = cp;
      double o[2] = {}, r[2] = {}, n[2] = {}, ev_ = 0;
      double t0 = omp_get_wtime();
#pragma omp parallel for schedule(dynamic, 8) reduction(+ : o[ : 2], r[ : 2], n[ : 2], ev_)
      for (int i = 0; i < NP; i++) {
        static thread_local A *t = new A;
        static thread_local Traza *tr = new Traza;
        static thread_local Base *B = (Base *)aligned_alloc(64, sizeof(Base));
        if (i % 8 == 0 || 1) prepara(R, *m, *B);
        Estado s = P[i];
        auto ev = [&](const Estado &s, float pol[3][7]) {
          float v = adelante(R, *m, s, *tr, B);
          int k = s.tipo == 1 ? 3 : 1;
          for (int i = 0; i < k; i++) A::blando(tr->lg[i], pol[i], m->nv[k == 3 ? s.h[i] : s.p]);
          return v;
        };
        t->reinicia(*m, s);
        for (int q = 0; q < SIM; q++)
          if (t->simula(*m, ev) < 0) break;
        int k = 0, op = X.t(s);
        if (s.tipo == 1) {
          for (int q = 0; q < 3; q++) {
            int b = k >= 0 && t->a[k].h0 >= 0 ? t->masvisto(k) : -1;
            if (b < 0) {
              int j0 = 0;
              float *Q = t->pol[0][q];
              for (int j = 1; j < m->nv[s.h[q]]; j++)
                if (Q[j] > Q[j0]) j0 = j;
              s.h[q] = m->v[s.h[q]][j0];
              k = -1;
              continue;
            }
            k = b;
            s.h[q] = t->a[b].h[q];
          }
        } else s.p = t->a[t->masvisto(0)].p;
        int L = s.tipo == 1;
        s.tipo = (s.tipo + 1) % 3;
        bool f = s.p == s.h[0] || s.p == s.h[1] || s.p == s.h[2];
        int d = f ? 0 : X.t(s);
        float reg = L ? d - op : op - 1 - d;
        n[L]++;
        o[L] += reg <= 0;
        r[L] += reg;
        ev_ += fabs(t->valor() - op);
      }
      printf(
          "sims %d ESC %.1f cp %.1f | presa %.1f%% (%.2f) cazadoras %.1f%% (%.2f) err %.2f %.0fs\n",
          SIM, es, cp, 100 * o[0] / n[0], r[0] / n[0], 100 * o[1] / n[1], r[1] / n[1], ev_ / NP,
          omp_get_wtime() - t0);
      fflush(stdout);
    }
}
