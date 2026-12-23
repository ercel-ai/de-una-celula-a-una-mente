// Entrenamiento desde cero jugando sola: ./entrena salida minutos [entrada] [sims] [lr]
#define ENTRENA
#include "arbol.h"
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <random>
#include <chrono>
#include <algorithm>
#include <memory>
#include <omp.h>
using namespace std;
static Red R;
static Red M1, M2, MED; // MED: media movil de los pesos, la que se guarda y juega
#include "exacto2.h"
#include "mundos.h"
typedef Arbol<9000, 1400> A;
struct Pos {
  int mapa, ver;
  Estado s;
  float pi[21];
  float T;
  bool corte;
};
int main(int ac, char **av) {
  const char *out = av[1];
  double mins = atof(av[2]);
  const char *in = ac > 3 ? av[3] : "-";
  int SIM = ac > 4 ? atoi(av[4]) : 48;
  float lr0 = ac > 5 ? atof(av[5]) : 1e-3f;
  int NT = omp_get_max_threads();
  mt19937 mt(time(0));
  normal_distribution<float> nd;
  float *p = (float *)&R, *m1 = (float *)&M1, *m2 = (float *)&M2, *me = (float *)&MED;
  memset(&R, 0, sizeof R);
  auto ini = [&](float *q, int n, float s) {
    for (int i = 0; i < n; i++) q[i] = nd(mt) * s;
  };
  ini(R.eS[0], ND * D1, .3);
  ini(R.eA[0], ND * D1, .3);
  ini(R.eB[0][0], 3 * ND * D1, .3);
  ini(R.eM[0][0], 3 * 64 * D1, .3);
  ini(R.e1[0], 64 * D1, .1);
  ini(R.e2[0], 20 * D1, .1);
  ini(R.e3[0], 32 * D1, .1);
  ini(R.eT[0], 3 * D1, .2);
  ini(R.W2[0], D1 * D2, sqrt(2. / D1));
  ini(R.Wg[0], D2 * DG, sqrt(2. / D2));
  ini(R.W3[0], D2 * D2, sqrt(2. / D2));
  ini(R.Ug[0], DG * D2, .05);
  ini(R.V1[0], 4 * D2 * DV, sqrt(1. / D2));
  ini(R.V2, DV, .02);
  R.c2 = 5;
  ini(R.Q[0][0], 2 * D2 * K, .05);
  ini(R.kap[0][0], 2 * ND * K, .2);
  for (auto &r : R.gat)
    for (auto &v : r) v = 1 + nd(mt) * .2;
  for (auto &r : R.own)
    for (auto &v : r) v = 1 + nd(mt) * .2;
  long it = 0;
  double partidas = 0, jugadas = 0, evals = 0;
  MED = R;
  FILE *f;
  if ((f = fopen(in, "rb"))) {
    if (fread(&MED, sizeof R, 1, f) && fread(&R, sizeof R, 1, f) && fread(&M1, sizeof R, 1, f) &&
        fread(&M2, sizeof R, 1, f) && fread(&it, 8, 1, f) && fread(&partidas, 8, 1, f) &&
        fread(&jugadas, 8, 1, f) && fread(&evals, 8, 1, f))
      printf("sigo: %ld pasos, %.0f partidas\n", it, partidas);
    fclose(f);
  }

  int NM = atoi(getenv("MAPAS") ? getenv("MAPAS") : "16");
  Azar z;
  z.s = 999331;
  for (int i = 0; i < 20; i++) z.n();
  vector<Mundo *> ms;
  vector<Exacto *> xs;
  for (int i = 0; i < NM + 2; i++) {
    Mundo *m = new Mundo;
    do genera(*m, z);
    while (m->N > 150);
    ms.push_back(m);
    xs.push_back(new Exacto(*m));
  }
  printf("mapas listos\n");
  fflush(stdout);
  vector<unique_ptr<Traza>> TR(NT);
  vector<Azar> Z(NT);
  for (int i = 0; i < NT; i++) {
    TR[i] = make_unique<Traza>();
    Z[i].s = mt() * 7919ull + i + 1;
  }
  vector<Red *> G(NT);
  for (auto &g : G) g = (Red *)aligned_alloc(64, sizeof(Red));
  auto t0 = chrono::steady_clock::now();
  auto el = [&] { return chrono::duration<double>(chrono::steady_clock::now() - t0).count(); };
  const int B = 1024;
  double lvA = 0, lpA = 0, leA = 0;
  int cn = 0;
  double ult = 0;
  auto muestra = [&](Azar &z, int mi, Estado &s, float *pi, float &T) {
    const Mundo &m = *ms[mi];
    const Exacto &X = *xs[mi];
    do {
      for (int k = 0; k < 3; k++) s.h[k] = z.k(m.N);
      s.p = z.k(m.N);
      s.tipo = z.k(3);
    } while (s.p == s.h[0] || s.p == s.h[1] || s.p == s.h[2]);
    for (int i = 0; i < 21; i++) pi[i] = 0;
    auto fin = [](const Estado &s) { return s.p == s.h[0] || s.p == s.h[1] || s.p == s.h[2]; };
    if (s.tipo != 1) {
      int M = -1, v[7];
      for (int i = 0; i < m.nv[s.p]; i++) {
        Estado e = s;
        e.p = m.v[s.p][i];
        e.tipo = (s.tipo + 1) % 3;
        v[i] = fin(e) ? 0 : X.t(e);
        M = max(M, v[i]);
      }
      int c = 0;
      for (int i = 0; i < m.nv[s.p]; i++) c += v[i] == M;
      for (int i = 0; i < m.nv[s.p]; i++) pi[i] = v[i] == M ? 1.f / c : 0;
      T = M + 1;
    } else {
      int M = 999;
      static thread_local int v[343];
      int q = 0;
      for (int i = 0; i < m.nv[s.h[0]]; i++)
        for (int j = 0; j < m.nv[s.h[1]]; j++)
          for (int k = 0; k < m.nv[s.h[2]]; k++) {
            Estado e = s;
            e.h[0] = m.v[s.h[0]][i];
            e.h[1] = m.v[s.h[1]][j];
            e.h[2] = m.v[s.h[2]][k];
            e.tipo = 2;
            v[q] = fin(e) ? 0 : X.t(e);
            M = min(M, v[q]);
            q++;
          }
      q = 0;
      int c = 0;
      for (int i = 0; i < m.nv[s.h[0]]; i++)
        for (int j = 0; j < m.nv[s.h[1]]; j++)
          for (int k = 0; k < m.nv[s.h[2]]; k++)
            if (v[q++] == M) {
              pi[i]++;
              pi[7 + j]++;
              pi[14 + k]++;
              c++;
            }
      for (int i = 0; i < 21; i++) pi[i] /= c;
      T = M;
    }
  };
  while (el() < mins * 60) {
    for (auto g : G) memset(g, 0, sizeof(Red));
    double lv = 0, lp = 0, le = 0;
#pragma omp parallel for schedule(dynamic, 16) reduction(+ : lv, lp, le)
    for (int i = 0; i < B; i++) {
      int id = omp_get_thread_num();
      Azar &z = Z[id];
      Estado s;
      float pi[21], T;
      int mi = z.k(NM);
      muestra(z, mi, s, pi, T);
      Perd P;
      aprende(R, *ms[mi], s, pi, T, .5f / B, (s.tipo == 1 ? .5f : 1.f) / B, *TR[id], *G[id], P);
      lv += P.v;
      lp += P.p;
      le += P.e;
    }
    lvA += lv / B;
    lpA += lp / B;
    leA += le / B;
    cn++;
    it++;
    float lr = lr0 * min(1., it / 300.) * (el() > mins * 60 * .7 ? .25f : 1.f);
    double tot = 0;
    float *g0 = (float *)G[0];
#pragma omp parallel for reduction(+ : tot)
    for (int i = 0; i < NPAR; i++) {
      float s = 0;
      for (auto g : G) s += ((float *)g)[i];
      g0[i] = s;
      tot += (double)s * s;
    }
    float cl = min(1., 1. / (sqrt(tot) + 1e-9));
    float c1 = 1 - pow(.9, it), c2 = 1 - pow(.999, it), em = min(.998, (it + 1.) / (it + 10.));
#pragma omp parallel for simd
    for (int i = 0; i < NPAR; i++) {
      float g = g0[i] * cl;
      m1[i] = .9f * m1[i] + .1f * g;
      m2[i] = .999f * m2[i] + .001f * g * g;
      p[i] -= lr * (m1[i] / c1 / (sqrtf(m2[i] / c2) + 1e-8f) + 1e-5f * p[i]);
      me[i] = em * me[i] + (1 - em) * p[i];
    }
    if (el() - ult > 15 || el() >= mins * 60) {
      ult = el();
      double r[2][6] = {};
#pragma omp parallel for reduction(+ : r[ : 2][ : 6])
      for (int i = 0; i < 3000; i++) {
        int id = omp_get_thread_num();
        Azar &z = Z[id];
        Estado s;
        float pi[21], T;
        int f = i & 1, mi = f ? NM + z.k(2) : z.k(NM);
        muestra(z, mi, s, pi, T);
        Traza &t = *TR[id];
        float v = adelante(MED, *ms[mi], s, t);
        r[f][0] += fabs(v - T);
        r[f][1]++;
        int L = s.tipo == 1;
        const Mundo &m = *ms[mi];
        const Exacto &X = *xs[mi];
        // jugada con un paso de busqueda: evalua todos los hijos con la red
        Estado b = s;
        float bv = L ? 1e9f : -1e9f;
        auto fin = [](const Estado &s) { return s.p == s.h[0] || s.p == s.h[1] || s.p == s.h[2]; };
        auto pr = [&](Estado e) {
          e.tipo = (s.tipo + 1) % 3;
          float q = fin(e) ? 0 : adelante(MED, m, e, t);
          if (L ? q < bv : q > bv) {
            bv = q;
            b = e;
          }
        };
        if (!L)
          for (int j = 0; j < m.nv[s.p]; j++) {
            Estado e = s;
            e.p = m.v[s.p][j];
            pr(e);
          }
        else
          for (int a = 0; a < m.nv[s.h[0]]; a++)
            for (int c = 0; c < m.nv[s.h[1]]; c++)
              for (int d = 0; d < m.nv[s.h[2]]; d++) {
                Estado e = s;
                e.h[0] = m.v[s.h[0]][a];
                e.h[1] = m.v[s.h[1]][c];
                e.h[2] = m.v[s.h[2]][d];
                pr(e);
              }
        int d = fin(b) ? 0 : X.t(b);
        float reg = L ? d - T : T - 1 - d;
        r[f][2 + L] += reg <= 0;
        r[f][4 + L] += reg;
      }
      printf("%.0fs paso %ld v %.4f p %.3f (e %.3f)", el(), it, lvA / cn, lpA / cn, leA / cn);
      for (int f = 0; f < 2; f++)
        printf(" | %s err %.2f, a un paso: presa %.0f%% (%.2f) ellas %.0f%% (%.2f)",
               f ? "NUEVOS" : "vistos", r[f][0] / 1500, r[f][2] / 1000 * 100, r[f][4] / 1000,
               r[f][3] / 500 * 100, r[f][5] / 500);
      puts("");
      fflush(stdout);
      lvA = lpA = leA = 0;
      cn = 0;
    }
  }
}
