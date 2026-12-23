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
    else {
      fprintf(stderr, "%s no guarda un entrenamiento entero (las fotos son solo la red)\n", in);
      return 1;
    }
    fclose(f);
  } else if (strcmp(in, "-")) {
    fprintf(stderr, "no se puede abrir %s; para empezar de cero, pon -\n", in);
    return 1;
  }
  const double partidas0 = partidas;
  const int q0 = (float *)&R.Q - (float *)&R, q1 = (float *)&R.loc - (float *)&R;
  printf("tirones %d a %d\n", q0, q1);
  constexpr int NM = 3000, CAP = 1 << 20;
  vector<Mundo> maps(NM);
  vector<int> ver(NM, 0);
  vector<Pos> buf(CAP);
  size_t wb = 0, llenos = 0;
  struct Juego {
    int mapa;
    Estado s;
    int t, tope;
    vector<Pos> h;
    Historia H;
    bool vivo = false;
  };
  const int NJ = 256;
  vector<Juego> J(NJ);
  vector<unique_ptr<A>> T(NT);
  vector<Base *> BA(NT);
  for (auto &b : BA) b = (Base *)aligned_alloc(64, sizeof(Base));
  vector<Azar> Z(NT);
  vector<unique_ptr<Traza>> TR(NT);
  for (int i = 0; i < NT; i++) {
    T[i] = make_unique<A>();
    TR[i] = make_unique<Traza>();
    Z[i].s = mt() * 7919ull + i + 1;
  }
  vector<Red *> G(NT);
  for (auto &g : G) g = (Red *)aligned_alloc(64, sizeof(Red));
#pragma omp parallel for schedule(dynamic, 8)
  for (int i = 0; i < NM; i++) genera(maps[i], Z[omp_get_thread_num()]);
  int wm = 0;
  auto t0 = chrono::steady_clock::now();
  // RITMO=pasos por minuto: el reloj cuenta pasos, no segundos, y el entrenamiento no depende de lo ocupada que
  // esté la máquina. PASOS=cuántos pasos dar antes de guardar y acabar.
  const double RITMO = getenv("RITMO") ? atof(getenv("RITMO")) : 0;
  const long PASOS = getenv("PASOS") ? atol(getenv("PASOS")) : 0;
  auto el = [&] {
    return RITMO ? it * 60 / RITMO
                 : chrono::duration<double>(chrono::steady_clock::now() - t0).count();
  };
  double tj = 0, te = 0;
  double sT = 0, sN = 0, sC = 0;
  Perd PT;
  long np = 0;
  double ult = 0, guard = 0;
  int foto = 0;
  const char *fotos = getenv("FOTOS");
  const bool SOLO = getenv("SOLO");
  const int cab0 =
      SOLO && atoi(getenv("SOLO")) == 2
          ? (float *)&R.V1 - (float *)&R
          : q0; // SOLO: solo la cabeza que elige jugada; la que calcula el tiempo no se toca
  const float MEJ = getenv("MEJ") ? atof(getenv("MEJ")) : 0; // 0: objetivo por visitas

  while (el() < mins * 60) {
    double a0 = el();
    // ---- jugar ----
    for (int i = 0; i < 12; i++) { // mapas nuevos
      Mundo &m = maps[wm];
      bool libre = true;
      for (auto &j : J)
        if (j.vivo && j.mapa == wm) libre = false;
      if (libre) {
        genera(m, Z[0]);
        ver[wm]++;
      }
      wm = (wm + 1) % NM;
    }
    vector<vector<Pos>> sal(NT);
    double nj = 0, npar = 0, ne = 0;
#pragma omp parallel for schedule(dynamic, 1) reduction(+ : nj, npar, ne, sT, sN, sC)
    for (int j = 0; j < NJ; j++) {
      int id = omp_get_thread_num();
      Juego &g = J[j];
      Azar &z = Z[id];
      A &t = *T[id];
      Traza &tr = *TR[id];
      Base &BB = *BA[id];
      if (g.vivo) prepara(MED, maps[g.mapa], BB);
      for (int paso = 0; paso < 16; paso++) {
        if (!g.vivo) {
          g.mapa = z.k(NM);
          Mundo &m = maps[g.mapa];
          g.t = 0;
          g.tope = z.k(2) ? 60 : 160;
          g.h.clear();
          g.vivo = true;
          if (z.k(3) == 0) {
            int c = z.k(m.N);
            g.s.h[0] = c;
            g.s.h[1] = m.v[c][z.k(m.nv[c])];
            g.s.h[2] = m.v[c][z.k(m.nv[c])];
          } else
            for (int i = 0; i < 3; i++) g.s.h[i] = z.k(m.N);
          do g.s.p = z.k(m.N);
          while (g.s.p == g.s.h[0] || g.s.p == g.s.h[1] || g.s.p == g.s.h[2]);
          g.s.tipo = z.k(3);
          prepara(MED, m, BB);
          g.H.limpia();
          g.H.mete(g.s);
        }
        const Mundo &m = maps[g.mapa];
        auto ev = [&](const Estado &s, float pol[3][7]) {
          ne++;
          float v = adelante(MED, m, s, tr, &BB);
          int q = s.tipo == 1 ? 3 : 1;
          for (int i = 0; i < q; i++) A::blando(tr.lg[i], pol[i], m.nv[q == 3 ? s.h[i] : s.p]);
          return v;
        };
        t.his = &g.H;
        t.reinicia(m, g.s);
        t.simula(m, ev);
        float pri[3][7];
        memcpy(pri, t.pol[t.a[0].ev], sizeof pri);
        t.ruido(m, z, .25f);
        int S = g.s.tipo == 1 ? SIM : SIM / 7;
        for (int i = 1; i < S; i++)
          if (t.simula(m, ev) < 0) break;
        Pos P;
        P.mapa = g.mapa;
        P.ver = ver[g.mapa];
        P.s = g.s;
        float pi[3][7];
        if (MEJ > 0) t.mejorada(pi, pri, MEJ);
        else t.visitas(pi);
        memcpy(P.pi, pi, sizeof pi);
        P.T = t.mejor();
        P.corte = false;
        g.h.push_back(P);
        nj++;
        float temp = g.t < 8 ? 1.f : .35f;
        int q = g.s.tipo == 1 ? 3 : 1;
        int k = 0; // elegir bajando por el arbol
        for (int i = 0; i < q; i++) {
          const Nodo &x = t.a[k];
          float w[7], W = 0;
          int b = -1;
          if (x.h0 >= 0)
            for (int c = 0; c < x.nh; c++) {
              float n = t.a[x.h0 + c].n;
              W += w[c] = n > 0 ? powf(n, 1 / temp) : 0;
            }
          int de = q == 3 ? g.s.h[i] : g.s.p;
          if (W <= 0) {
            b = z.k(m.nv[de]);
            if (q == 3) g.s.h[i] = m.v[de][b];
            k = -1;
            if (q == 3)
              for (int r = i + 1; r < 3; r++) g.s.h[r] = m.v[g.s.h[r]][z.k(m.nv[g.s.h[r]])];
            break;
          }
          float u = z.u() * W;
          for (b = 0; b < x.nh - 1; b++) {
            u -= w[b];
            if (u < 0) break;
          }
          if (q == 3) g.s.h[i] = m.v[de][b];
          else g.s.p = m.v[de][b];
          k = x.h0 + b;
          {
            float mxn = 0;
            for (int c = 0; c < x.nh; c++) mxn = max(mxn, (float)t.a[x.h0 + c].n);
            if (t.a[k].n < .7f * mxn) g.h.back().corte = true;
          }
          if (t.a[k].fin && q == 3) { break; }
        }
        if (g.s.tipo != 1) g.t++;
        g.s.tipo = (g.s.tipo + 1) % 3;
        g.H.mete(g.s);
        bool c = g.s.p == g.s.h[0] || g.s.p == g.s.h[1] || g.s.p == g.s.h[2];
        bool fin = c || g.t >= g.tope;
        if (fin) { // objetivo: mezcla del final real y de lo que penso el arbol, hacia atras
          float v = 1;
          if (!c) {
            v = g.h.back().T;
            if (g.h.back().s.tipo != 1) v /= GAM;
          }
          for (int i = (int)g.h.size() - 1; i >= 0; i--) {
            Pos &P = g.h[i];
            if (P.s.tipo != 1) v *= GAM;
            if (P.corte && !(c && i == (int)g.h.size() - 1)) v = P.T;
            else v = .88f * v + .12f * P.T;
            P.T = deW(v);
            sal[id].push_back(P);
          }
          npar++;
          if (g.tope > 60) {
            sC += c;
            sT += g.t;
            sN++;
          }
          g.vivo = false;
        }
      }
    }
    for (auto &v : sal)
      for (auto &P : v) {
        buf[wb] = P;
        wb = (wb + 1) % CAP;
        llenos = min(llenos + 1, (size_t)CAP);
      }
    partidas += npar;
    jugadas += nj;
    evals += ne;
    tj += el() - a0;
    double a1 = el();
    if (llenos < 20000) continue;
    // ---- aprender ----
    int pasos = 10;
    size_t vent = min(llenos, (size_t)(150000 + .25 * jugadas));
    const int B = 1024;
    for (int st = 0; st < pasos; st++) {
      for (auto g : G) memset(g, 0, sizeof(Red));
      vector<int> idx(B);
      for (auto &i : idx) {
        do i = (wb + CAP - 1 - (((u64)mt() * vent) >> 32)) % CAP;
        while (buf[i].ver != ver[buf[i].mapa]);
      }
      double lv = 0, lp = 0, le = 0;
#pragma omp parallel for schedule(dynamic, 16) reduction(+ : lv, lp, le)
      for (int i = 0; i < B; i++) {
        int id = omp_get_thread_num();
        Perd P;
        const Pos &q = buf[idx[i]];
        aprende(R, maps[q.mapa], q.s, q.pi, q.T, (SOLO && cab0 == q0 ? 0.f : .5f) / B,
                (q.s.tipo == 1 ? .5f : 1.f) / B, *TR[id], *G[id], P);
        lv += P.v;
        lp += P.p;
        le += P.e;
      }
      PT.v += lv / B;
      PT.p += lp / B;
      PT.e += le / B;
      np++;
      it++;
      float lr = lr0 * min(1., it / 300.) *
                 (.06 + .94 * .5 * (1 + cos(3.14159 * min(1., el() / (mins * 60)))));
      double tot = 0;
      float *g0 = (float *)G[0];
#pragma omp parallel for reduction(+ : tot)
      for (int i = 0; i < NPAR; i++) {
        float s = 0;
        for (auto g : G) s += ((float *)g)[i];
        g0[i] = s;
        tot += (double)s * s;
      }
      static double norma = 0;
      double gn = sqrt(tot);
      if (norma == 0) norma = gn;
      float cl = min({1., 1. / (gn + 1e-9), 2 * norma / (gn + 1e-9)});
      norma += .02 * (min(gn, 3 * norma) - norma);
      if (!isfinite(tot)) {
        puts("NaN");
        return 1;
      }
      float c1 = 1 - pow(.9, it), c2 = 1 - pow(.999, it), em = min(.998, (it + 1.) / (it + 10.));
#pragma omp parallel for simd
      for (int i = 0; i < NPAR; i++) {
        float g = g0[i] * cl;
        m1[i] = .9f * m1[i] + .1f * g;
        m2[i] = .999f * m2[i] + .001f * g * g;
        {
          float u = m1[i] / c1 / (sqrtf(m2[i] / c2) + 1e-6f);
          u = u > 2.f ? 2.f : u < -2.f ? -2.f : u;
          p[i] -= lr *
                  (SOLO ? (i >= q0     ? 1.f
                           : i >= cab0 ? .2f
                                       : 0.f)
                        : (i >= q0 && i < q1 ? .1f : 1.f)) *
                  (u + 3e-4f * p[i]);
        }
        me[i] = em * me[i] + (1 - em) * p[i];
      }
    }
    te += el() - a1;
    auto guarda = [&](const char *n, bool todo) {
      char tmp[300];
      snprintf(tmp, 300, "%s.tmp", n);
      FILE *f = fopen(tmp, "wb");
      if (!f) {
        fprintf(stderr, "no se puede escribir en %s\n", tmp);
        exit(1);
      }
      fwrite(&MED, sizeof R, 1, f);
      if (todo) {
        fwrite(&R, sizeof R, 1, f);
        fwrite(&M1, sizeof R, 1, f);
        fwrite(&M2, sizeof R, 1, f);
      }
      fwrite(&it, 8, 1, f);
      fwrite(&partidas, 8, 1, f);
      fwrite(&jugadas, 8, 1, f);
      fwrite(&evals, 8, 1, f);
      fclose(f);
      rename(tmp, n);
    };
    if (fotos) {
      static double sig = 0;
      if (sig == 0) {
        sig = 300;
        while (sig < partidas0) sig *= 1.7782794;
      }
      while (partidas >= sig) {
        char n[300];
        snprintf(n, 300, "%s-%.0f", fotos, sig);
        guarda(n, false);
        sig *= 1.7782794;
      }
    }
    if (el() - ult > 20) {
      printf("%.1fm paso %ld part %.0f evals %.1fM | caza %.3f dur %.1f | v %.4f p %.4f (e %.4f) | "
             "%.0f jug/s jugar %.0f%%\n",
             el() / 60, it, partidas, evals / 1e6, sC / max(1., sN), sT / max(1., sN), PT.v / np,
             PT.p / np, PT.e / np, jugadas / el(), 100 * tj / (tj + te));
      fflush(stdout);
      PT = Perd();
      np = 0;
      sT = sN = sC = 0;
      ult = el();
    }
    if (el() - guard > 60) {
      guarda(out, true);
      guard = el();
    }
    if (el() >= mins * 60 || (PASOS && it >= PASOS)) {
      guarda(out, true);
      break;
    }
  }
}
