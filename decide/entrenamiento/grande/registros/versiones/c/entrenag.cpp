// Entrena desde cero, jugando sola, la red de los mundos grandes: ./entrenag salida minutos [entrada] [futuros] [ritmo]
#define ENTRENA
#include "arbolg.h"
#include "mundosg.h"
#include <cmath>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <memory>
#include <omp.h>
#include <random>
#include <vector>
using namespace std;
static RedG R, M1, M2, MED;
typedef ArbolG<40000, 1200> A;
struct Pos { int mapa, ver; EstadoG s; float pi[KM * 7], fe[KM], T; bool corte; };
struct Mundos { MundoG m; Reparto r; int KK; };
int main(int ac, char **av) {
  const char *out = av[1];
  double mins = atof(av[2]);
  const char *in = ac > 3 ? av[3] : "-";
  int SIM = ac > 4 ? atoi(av[4]) : 128;
  float lr0 = ac > 5 ? atof(av[5]) : 2e-3f;
  auto env = [](const char *n, double d) { return getenv(n) ? atof(getenv(n)) : d; };
  VEL = 3;
  const double MEJ = env("MEJ", 1);
  const int PASOSV = env("PASOSV", 20), SIMF = env("SIMF", 192);
  const double PLENA = env("PLENA", 1. / 3), PPOL = env("PPOL", 2.5);
  int NT = omp_get_max_threads();
  mt19937 mt(getenv("SEMILLA") ? atoi(getenv("SEMILLA")) : time(0));
  normal_distribution<float> nd;
  float *p = (float *)&R, *m1 = (float *)&M1, *m2 = (float *)&M2, *me = (float *)&MED;
  auto ini = [&](float *q, int n, float s) { for (int i = 0; i < n; i++) q[i] = nd(mt) * s; };
  ini(R.eS[0], NR * D1, .3); ini(R.eA[0], NR * D1, .3); ini(R.eB[0][0], 3 * NR * D1, .3); ini(R.eM[0][0], 3 * NR * D1, .3); ini(R.eC[0], 8 * D1, .2); ini(R.eR[0], 16 * D1, .2);
  ini(R.e1[0], 64 * D1, .1); ini(R.e2[0], 20 * D1, .1); ini(R.e3[0], 32 * D1, .1); ini(R.eT[0], 4 * D1, .2); ini(R.eH[0], (KM + 1) * D1, .1); ini(R.eN[0], 16 * D1, .1);
  // las tablas empiezan suaves: dos distancias vecinas, parecidas
  auto suave = [&](float *q) { for (int d = 1; d < NR; d++) for (int r = 0; r < D1; r++) q[d * D1 + r] = .9f * q[(d - 1) * D1 + r] + .436f * q[d * D1 + r]; };
  suave(R.eS[0]); suave(R.eA[0]); for (int k = 0; k < 3; k++) suave(R.eB[k][0]), suave(R.eM[k][0]);
  ini(R.W2[0], D1 * D2, sqrt(2. / D1)); ini(R.Wg[0], (2 * D2 + NF) * DG, sqrt(1. / D2)); ini(R.W3[0], D2 * D2, sqrt(2. / D2)); ini(R.Ug[0], DG * D2, .05);
  ini(R.V1[0], (7 * D2 + NF) * DV, sqrt(1. / (2 * D2))); ini(R.V1[7 * D2], NF * DV, .25); ini(R.V2, DV, .02); R.c2 = 8;
  ini(R.Q[0][0], 2 * D2 * K, .05); ini(R.kap[0][0][0], 4 * NR * K, .2);
  for (auto &r : R.gat) for (auto &v : r) v = 1 + nd(mt) * .2;
  for (auto &l : R.own) for (auto &r : l) for (auto &v : r) v = 1 + nd(mt) * .2;
  long it = 0; double partidas = 0, jugadas = 0, evals = 0, tiempo0 = 0;
  MED = R;
  FILE *f;
  if ((f = fopen(in, "rb"))) {
    if (fread(&MED, sizeof R, 1, f) && fread(&R, sizeof R, 1, f) && fread(&M1, sizeof R, 1, f) && fread(&M2, sizeof R, 1, f) && fread(&it, 8, 1, f) && fread(&partidas, 8, 1, f) && fread(&jugadas, 8, 1, f) && fread(&evals, 8, 1, f)) printf("sigo: %ld pasos, %.0f partidas\n", it, partidas);
    else return fprintf(stderr, "%s no guarda un entrenamiento entero\n", in), 1;
    fclose(f);
    if (getenv("CERO")) { it = 0; memset(&M1, 0, sizeof R); memset(&M2, 0, sizeof R); R = MED; }
  } else if (strcmp(in, "-")) return fprintf(stderr, "no se puede abrir %s\n", in), 1;
  const int q0 = (float *)&R.Q - (float *)&R, q1 = (float *)&R.loc - (float *)&R;
  const int NM = env("NM", 900); constexpr int CAP = 1 << 19, NJ = 256;
  vector<unique_ptr<Mundos>> maps(NM);
  vector<int> ver(NM, 0), usa(NM, 0);
  vector<Pos> buf(CAP); size_t wb = 0, llenos = 0;
  struct Juego { int mapa, t, tope; EstadoG s; vector<Pos> h; HistoriaG H; bool vivo = false; };
  vector<unique_ptr<Juego>> J(NJ); for (auto &j : J) j = make_unique<Juego>();
  vector<A *> T(NT); vector<BaseR *> BA(NT); vector<TrazaR *> TR(NT); vector<RedG *> G(NT); vector<Azar> Z(NT);
  for (int i = 0; i < NT; i++) { T[i] = new A; T[i]->rl = LARGO; BA[i] = (BaseR *)aligned_alloc(64, sizeof(BaseR)); TR[i] = (TrazaR *)aligned_alloc(64, (sizeof(TrazaR) + 63) / 64 * 64); G[i] = (RedG *)aligned_alloc(64, sizeof(RedG)); Z[i].s = mt() * 7919ull + i + 1; for (int k = 0; k < 20; k++) Z[i].n(); }
  auto t0 = chrono::steady_clock::now();
  auto el = [&] { return chrono::duration<double>(chrono::steady_clock::now() - t0).count(); };
  // el tamaño lo pone ella: con cada número de cazadoras, los mundos crecen cuando los caza y encogen cuando no puede
  double tam[7] = {0, 0, 0, 110, 150, 200, 260}, caza[7] = {0, 0, 0, .5, .5, .5, .5};
  if (getenv("TAM")) sscanf(getenv("TAM"), "%lf,%lf,%lf", tam + 4, tam + 5, tam + 6);
  auto nuevo = [&](Mundos &o, Azar &z) {
    static const int amin[7] = {0, 0, 0, 60, 90, 110, 130}, amax[7] = {0, 0, 0, 130, 440, 900, 1400};
    int u = z.k(20); o.KK = u < 2 ? 4 : u < 6 ? 5 : 6;
    double a0 = amin[o.KK], a1 = max(a0 * 1.2, min((double)amax[o.KK], tam[o.KK]));
    if (z.k(2)) a0 = max(a0, .6 * a1);
    double a = a0 * pow(a1 / a0, z.u()), as = pow(1.75, 2 * z.u() - 1);
    int W = max(8., sqrt(a * as)), H = max(8., a / W);
    generaG(o.m, z, W, H); reparto(o.m, o.r);
  };
#pragma omp parallel for schedule(dynamic, 8)
  for (int i = 0; i < NM; i++) maps[i] = make_unique<Mundos>(), nuevo(*maps[i], Z[omp_get_thread_num()]);
  int wm = 0; double tj = 0, te = 0, ult = 0, guard = 0;
  double sT[7][2] = {}, sN[7][2] = {}, sC[7][2] = {}; Perd PT; long np = 0;
  const char *fotos = getenv("FOTOS"); double sigf = env("CADA", 10);
  while (el() < mins * 60) {
    double a0 = el();
    for (int i = 0; i < NM; i++) usa[i] = 0;
    for (auto &j : J) if (j->vivo) usa[j->mapa] = 1;
    vector<int> cam;
    for (int i = 0; i < 10; i++) { if (!usa[wm]) cam.push_back(wm), ver[wm]++; wm = (wm + 1) % NM; }
#pragma omp parallel for schedule(dynamic, 1)
    for (size_t i = 0; i < cam.size(); i++) nuevo(*maps[cam[i]], Z[omp_get_thread_num()]);
    vector<vector<Pos>> sal(NT);
    double nj = 0, npar = 0, ne = 0;
#pragma omp parallel for schedule(dynamic, 1) reduction(+ : nj, npar, ne)
    for (int j = 0; j < NJ; j++) {
      int id = omp_get_thread_num();
      Juego &g = *J[j]; Azar &z = Z[id]; A &t = *T[id]; TrazaR &tr = *TR[id]; BaseR &BB = *BA[id];
      if (g.vivo) preparaR(MED, maps[g.mapa]->m, maps[g.mapa]->KK, BB);
      for (int paso = 0; paso < 16; paso++) {
        if (!g.vivo) {
          g.mapa = z.k(NM);
          const MundoG &m = maps[g.mapa]->m; int KK = maps[g.mapa]->KK;
          g.t = 0; g.tope = z.k(2) ? 150 : 600; g.h.clear(); g.vivo = true;
          if (z.k(4) == 0) { int c = z.k(m.N); for (int i = 0; i < KK; i++) g.s.h[i] = m.cerca[c][z.k(mn(m.N, 30))]; }
          else for (int i = 0; i < KK; i++) g.s.h[i] = z.k(m.N);
          do g.s.p = z.k(4) ? z.k(m.N) : m.cerca[g.s.h[0]][z.k(mn(m.N, 60))]; while (cogida(g.s, KK));
          g.s.tipo = z.k(4);
          preparaR(MED, m, KK, BB);
          g.H.limpia(); g.H.mete(g.s, KK);
        }
        const MundoG &m = maps[g.mapa]->m; const Reparto &rp = maps[g.mapa]->r; const int KK = maps[g.mapa]->KK;
        auto ev = [&](const EstadoG &s, float pol[KM][7]) {
          ne++;
          float v = adelanteR(MED, m, rp, KK, s, tr, &BB);
          for (int i = 0; i < (s.tipo == 1 ? KK : 1); i++) A::blando(tr.lg[i], pol[i], m.nv[s.tipo == 1 ? s.h[i] : s.p]);
          return v;
        };
        int q = g.s.tipo == 1 ? KK : 1;
        if (q > 1) for (int i = KK - 1; i > 0; i--) { int k = z.k(i + 1); swap(g.s.h[i], g.s.h[k]); } // a cada una le toca pensar la primera alguna vez
        t.KK = KK; t.his = &g.H;
        t.reinicia(g.s);
        t.simula(m, ev);
        float pri[KM][7]; memcpy(pri, t.pol[t.a[0].ev], sizeof pri);
        const bool plena = z.u() < PLENA; // una de cada tres veces busca a fondo, y solo de esas aprende a qué jugar; las demás van deprisa
        if (plena) t.ruido(m, z, .25f);
        int S = plena ? (q > 1 ? SIMF : SIMF / 4) : (q > 1 ? SIM : SIM / 4);
        for (int i = 1; i < S; i++) if (t.simula(m, ev) < 0) break;
        Pos P; P.mapa = g.mapa; P.ver = ver[g.mapa]; P.s = g.s;
        t.mejorada(P.pi, P.fe, pri, MEJ);
        if (!plena) for (float &x : P.fe) x = 0;
        P.T = t.mejor(); P.corte = false;
        g.h.push_back(P); nj++;
        float temp = g.t < 12 ? 1.f : .35f;
        int k = 0;
        for (int i = 0; i < q; i++) {
          int de = q > 1 ? g.s.h[i] : g.s.p, b = -1; float w[7], Wt = 0;
          if (k >= 0 && t.a[k].h0 >= 0) for (int c = 0; c < t.a[k].nh; c++) { float n = t.a[t.a[k].h0 + c].n; Wt += w[c] = n > 0 ? powf(n, 1 / temp) : 0; }
          if (Wt <= 0) { // hasta aquí no llegó la búsqueda: lo que prefiere la red
            float u = z.u(); for (b = 0; b < m.nv[de] - 1; b++) { u -= pri[i][b]; if (u < 0) break; } k = -1;
          } else {
            const NodoG &x = t.a[k]; float u = z.u() * Wt; for (b = 0; b < x.nh - 1; b++) { u -= w[b]; if (u < 0) break; }
            float mxn = 0; for (int c = 0; c < x.nh; c++) mxn = max(mxn, (float)t.a[x.h0 + c].n);
            k = x.h0 + b;
            if (t.a[k].n < .6f * mxn && mxn >= 8) g.h.back().corte = true;
          }
          if (q > 1) g.s.h[i] = m.v[de][b]; else g.s.p = m.v[de][b];
          if (k >= 0 && t.a[k].fin && q > 1) break;
        }
        if (g.s.tipo != 1) g.t++;
        g.s.tipo = sigue(g.s.tipo);
        g.H.mete(g.s, KK);
        bool c = cogida(g.s, KK), fin = c || g.t >= g.tope;
        if (fin) {
          float v = 1; const float ga = LARGO.gam;
          if (!c) { v = g.h.back().T; if (g.h.back().s.tipo != 1) v /= ga; }
          for (int i = (int)g.h.size() - 1; i >= 0; i--) {
            Pos &P = g.h[i];
            if (P.s.tipo != 1) v *= ga;
            if (P.corte && !(c && i == (int)g.h.size() - 1)) v = P.T; else v = .9f * v + .1f * P.T;
            P.T = t.turnos(v);
            sal[id].push_back(P);
          }
          npar++;
          if (g.tope > 150) {
            int b = m.N > 250;
#pragma omp critical
            {
              sC[KK][b] += c; sT[KK][b] += g.t; sN[KK][b]++;
              if (m.W * m.H > .6 * tam[KK]) { caza[KK] += .02 * (c - caza[KK]); tam[KK] = min((double)1400, max(90., tam[KK] * (caza[KK] > .55 ? 1.006 : caza[KK] < .35 ? .997 : 1))); }
            }
          }
          g.vivo = false;
        }
      }
    }
    for (auto &v : sal) for (auto &P : v) { buf[wb] = P; wb = (wb + 1) % CAP; llenos = min(llenos + 1, (size_t)CAP); }
    partidas += npar; jugadas += nj; evals += ne;
    tj += el() - a0;
    double a1 = el();
    if (llenos < 15000) continue;
    size_t vent = min(llenos, (size_t)(120000 + .25 * jugadas));
    const int B = 1024;
    for (int st = 0; st < PASOSV; st++) {
      vector<int> idx(B);
      for (auto &i : idx) { int v = 0; do i = (wb + CAP - 1 - (((u64)mt() * vent) >> 32)) % CAP; while (buf[i].ver != ver[buf[i].mapa] && ++v < 1000); if (buf[i].ver != ver[buf[i].mapa]) i = -1; }
      double lv = 0, lp = 0, le = 0;
#pragma omp parallel reduction(+ : lv, lp, le)
      {
        int id = omp_get_thread_num(); memset(G[id], 0, sizeof(RedG));
#pragma omp for schedule(dynamic, 16)
        for (int i = 0; i < B; i++) {
          if (idx[i] < 0) continue;
          Perd P; const Pos &q = buf[idx[i]]; const Mundos &o = *maps[q.mapa];
          aprendeR(R, o.m, o.r, o.KK, q.s, q.pi, q.fe, q.T, .3f / B, PPOL * (q.s.tipo == 1 ? 2.f / o.KK : 1.f) / B, *TR[id], *G[id], P);
          lv += P.v; lp += P.p; le += P.e;
        }
      }
      PT.v += lv / B; PT.p += lp / B; PT.e += le / B; np++; it++;
      float lr = lr0 * min(1., it / 300.) * (.06 + .94 * .5 * (1 + cos(3.14159 * min(1., el() / (mins * 60)))));
      double tot = 0; float *g0 = (float *)G[0];
#pragma omp parallel for reduction(+ : tot)
      for (int i = 0; i < NPG; i++) { float s = 0; for (auto g : G) s += ((float *)g)[i]; g0[i] = s; tot += (double)s * s; }
      static double norma = 0; double gn = sqrt(tot);
      if (!isfinite(tot)) { puts("NaN"); return 1; }
      if (norma == 0) norma = gn;
      float cl = min({1., 1. / (gn + 1e-9), 2 * norma / (gn + 1e-9)});
      norma += .02 * (min(gn, 3 * norma) - norma);
      float c1 = 1 - pow(.9, it), c2 = 1 - pow(.999, it), em = min(.998, (it + 1.) / (it + 10.));
#pragma omp parallel for simd
      for (int i = 0; i < NPG; i++) {
        float g = g0[i] * cl; m1[i] = .9f * m1[i] + .1f * g; m2[i] = .999f * m2[i] + .001f * g * g;
        float u = m1[i] / c1 / (sqrtf(m2[i] / c2) + 1e-6f); u = u > 2.f ? 2.f : u < -2.f ? -2.f : u;
        p[i] -= lr * (i >= q0 && i < q1 ? .15f : 1.f) * (u + 3e-4f * p[i]);
        me[i] = em * me[i] + (1 - em) * p[i];
      }
    }
    te += el() - a1;
    auto guarda = [&](const char *n, bool todo) {
      char tmp[300]; snprintf(tmp, 300, "%s.tmp", n); FILE *f = fopen(tmp, "wb"); if (!f) exit(1);
      fwrite(&MED, sizeof R, 1, f); if (todo) fwrite(&R, sizeof R, 1, f), fwrite(&M1, sizeof R, 1, f), fwrite(&M2, sizeof R, 1, f);
      fwrite(&it, 8, 1, f); fwrite(&partidas, 8, 1, f); fwrite(&jugadas, 8, 1, f); fwrite(&evals, 8, 1, f); fclose(f); rename(tmp, n);
    };
    if (fotos && el() / 60 >= sigf) { char n[300]; snprintf(n, 300, "%s-%.0f.bin", fotos, sigf); guarda(n, false); sigf += env("CADA", 10); }
    if (el() - ult > 60) {
      printf("%.1fm paso %ld part %.0f evals %.0fM jug %.2fM | v %.3f p %.3f (e %.3f) | jugar %.0f%% |", el() / 60, it, partidas, evals / 1e6, jugadas / 1e6, PT.v / np, PT.p / np, PT.e / np, 100 * tj / (tj + te));
      for (int k = 3; k < 7; k++) for (int b = 0; b < 2; b++) if (sN[k][b] > 0) printf(" %d%s %.2f/%.0f", k, b ? "G" : "p", sC[k][b] / sN[k][b], sT[k][b] / sN[k][b]);
      printf(" | mundos hasta %.0f %.0f %.0f\n", tam[4], tam[5], tam[6]); fflush(stdout);
      PT = Perd(); np = 0; memset(sT, 0, sizeof sT); memset(sN, 0, sizeof sN); memset(sC, 0, sizeof sC); ult = el();
    }
    if (el() - guard > 120) guarda(out, true), guard = el();
    if (el() >= mins * 60) guarda(out, true);
  }
}
