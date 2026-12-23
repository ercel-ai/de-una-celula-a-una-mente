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
  double sv = 0, svv = 0, nv = 0, s_opt[2] = {}, s_reg[2] = {}, s_n[2] = {}, cz = 0, cn = 0, ct = 0,
         co = 0, gz = 0, gt = 0, rz = 0, rt = 0, ro = 0;
  auto t0 = std::chrono::steady_clock::now();
  for (int q = 0; q < NM; q++) {
    auto m = std::make_unique<Mundo>();
    do genera(*m, z);
    while (m->N > 158);
    Exacto X(*m);
    est += X.estados;
    esc += X.escapa;
    mt = mx(mt, X.maxT);
#pragma omp parallel for schedule(dynamic, 1)                                                      \
    reduction(+ : sv, svv, nv, cz, cn, ct, co, gz, gt, rz, rt, ro)                                 \
    reduction(+ : s_opt[ : 2], s_reg[ : 2], s_n[ : 2])
    for (int g = 0; g < NG; g++) {
      static thread_local A *t = new A;
      static thread_local Traza *tr = new Traza;
      static thread_local Base *B = (Base *)aligned_alloc(64, sizeof(Base));
      prepara(R, *m, *B);
      Azar y;
      y.s = (q * 1000003ull + g * 7919ull + 1) * 0x9E3779B97F4A7C15ull | 1;
      for (int i = 0; i < 20; i++) y.n();
      auto ev = [&](const Estado &s, float pol[3][7]) {
        float v = adelante(R, *m, s, *tr, B);
        int k = s.tipo == 1 ? 3 : 1;
        for (int i = 0; i < k; i++) A::blando(tr->lg[i], pol[i], m->nv[k == 3 ? s.h[i] : s.p]);
        return v;
      };
      auto fin = [](const Estado &s) { return s.p == s.h[0] || s.p == s.h[1] || s.p == s.h[2]; };
      auto ia = [&](Estado &s) {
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
        } else s.p = t->a[t->masvisto(0)].p;
      };
      auto perfecta = [&](Estado &s) {
        int M = -1, c = 0, b = s.p;
        for (int i = 0; i < m->nv[s.p]; i++) {
          Estado e = s;
          e.p = m->v[s.p][i];
          e.tipo = s.tipo == 0 ? 1 : 0;
          int v = fin(e) ? 0 : X.t(e);
          if (v > M) {
            M = v;
            c = 0;
          }
          if (v == M && y.k(++c) == 0) b = e.p;
        }
        s.p = b;
      };
      auto perfectas = [&](Estado &s) {
        int M = 999, c = 0;
        Estado b = s;
        for (int i = 0; i < m->nv[s.h[0]]; i++)
          for (int j = 0; j < m->nv[s.h[1]]; j++)
            for (int k = 0; k < m->nv[s.h[2]]; k++) {
              Estado e = s;
              e.h[0] = m->v[s.h[0]][i];
              e.h[1] = m->v[s.h[1]][j];
              e.h[2] = m->v[s.h[2]][k];
              e.tipo = 2;
              int v = fin(e) ? 0 : X.t(e);
              if (v < M) {
                M = v;
                c = 0;
              }
              if (v == M && y.k(++c) == 0) b = e;
            }
        b.tipo = s.tipo;
        s = b;
      };
      auto tontas = [&](Estado &s) {
        for (int i = 0; i < 3; i++) {
          int M = 999, c = 0, b = 0;
          for (int j = 0; j < m->nv[s.h[i]]; j++) {
            int d = m->D[m->v[s.h[i]][j]][s.p];
            if (d < M) {
              M = d;
              c = 0;
            }
            if (d == M && y.k(++c) == 0) b = m->v[s.h[i]][j];
          }
          s.h[i] = b;
        }
      };
      Estado ini;
      for (int i = 0; i < 3; i++) ini.h[i] = y.k(m->N);
      ini.tipo = 0;
      {
        int M = -1, c = 0;
        for (int p = 0; p < m->N; p++) {
          Estado e = ini;
          e.p = p;
          int v = X.t(e);
          if (v > M) {
            M = v;
            c = 0;
          }
          if (v == M && y.k(++c) == 0) ini.p = p;
        }
      }
      // aciertos en posiciones sueltas
      for (int i = 0; i < 3; i++) {
        Estado s;
        do {
          for (int k = 0; k < 3; k++) s.h[k] = y.k(m->N);
          s.p = y.k(m->N);
          s.tipo = y.k(3);
        } while (fin(s));
        int o = X.t(s);
        if (o == 255) continue;
        ia(s);
        Estado e = s;
        e.tipo = (s.tipo + 1) % 3;
        int d = fin(e) ? 0 : X.t(e);
        int L = s.tipo == 1;
        float reg = L ? d - o : o - 1 - d;
        double v = t->valor();
        sv += fabs(v - o);
        nv++;
        s_n[L]++;
        s_opt[L] += reg <= 0;
        s_reg[L] += d == 255 ? 60 : reg;
      }
      auto juega = [&](int quien, double &w, double &tt) {
        Estado s = ini;
        int n = 0;
        static thread_local Historia *H = new Historia;
        H->limpia();
        H->mete(s);
        t->his = H;
        while (n < 300) {
          if (s.tipo == 1) {
            quien == 0 ? ia(s) : quien == 1 ? tontas(s) : perfectas(s);
          } else {
            n++;
            quien == 2 ? ia(s) : perfecta(s);
          }
          s.tipo = (s.tipo + 1) % 3;
          H->mete(s);
          if (fin(s)) break;
        }
        t->his = nullptr;
        if (fin(s)) {
          w++;
          tt += n;
        }
      };
      double w = 0, tt = 0;
      juega(0, w, tt);
      cz += w;
      ct += tt;
      if (w) co += X.t(ini);
      cn++;
      w = tt = 0;
      juega(1, w, tt);
      gz += w;
      gt += tt;
      w = tt = 0;
      juega(2, w, tt);
      rz += w;
      rt += tt;
      ro += X.t(ini);
    }
  }
  printf("%s sims %d | %d mapas, %.0fM posiciones exactas, captura mas larga %d, escapa siempre "
         "%.6f\n",
         av[1], SIM, NM, est / 1e6, mt, esc / NM);
  printf("  tiempo que calcula vs real: error medio %.2f turnos | jugada perfecta: presa %.1f%% "
         "(pierde %.2f) cazadoras %.1f%% (pierde %.2f)\n",
         sv / nv, 100 * s_opt[0] / s_n[0], s_reg[0] / s_n[0], 100 * s_opt[1] / s_n[1],
         s_reg[1] / s_n[1]);
  printf("  contra presa PERFECTA: caza %.1f%% en %.1f turnos (perfecto %.1f) | perseguidoras "
         "tontas cazan %.1f%% | huyendo de cazadoras PERFECTAS aguanta %.1f de %.1f\n  %.0fs\n",
         100 * cz / cn, ct / fmax(cz, 1), co / fmax(cz, 1), 100 * gz / cn, rt / fmax(rz, 1),
         ro / cn, std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count());
}
