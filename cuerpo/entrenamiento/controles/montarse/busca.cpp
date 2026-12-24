// Busca los 14 números de la pata suelta: evolución sencilla en la misma física, con patas lanzadas alrededor de un centro que no se mueve.
//   ./busca 400 1 > pata.h    vueltas y semilla
// La nota de cada pata: si llega a donde el imán la coge, más cuanto antes; si no, lo que se ha acercado.
#include "repta.h"
#include <algorithm>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <thread>
#include <vector>
struct Gen { float p[NPATA]; };
constexpr int LIMITE = 450, L = 5; // quince segundos
static Suelos llano;
static Mando mando{0, 0, 0, 0};
static float prueba(const Gen &g, uint64_t sem, float *llegan = nullptr, float *tardan = nullptr) {
  alignas(64) static thread_local Mundo m;
  m.crea(L, sem, &llano, &mando);
  Azar u{sem * 77 + 5};
  for (int k = 0; k < W; k++) { // el cuerpo de la página
    m.c.amp[k] = 0, m.c.mu[k] = .6f + .5f * u.f(), m.c.g[k] = 9.81f;
    Forma &f = m.f[k];
    f.esc = 1, f.R = .24f, f.l[0] = f.l[1] = .3f, f.l[2] = .28f, f.r[0] = .062f, f.r[1] = .05f, f.r[2] = .038f;
    const float gira = 6.2832f * u.f();
    for (int i = 0; i < PATAS; i++) f.ang[i] = gira + i * 6.2832f / L;
    masas(m.c, k, f, 1);
    for (int b = 1; b < NB; b++) m.c.att[b][k] = 1, m.c.rig[b][k] = 1;
    ponq(m.c.q[0], k, {0, 0, 0, 1});
    pon3(m.c.p[0], k, 0, 0, .55f), pon3(m.c.v[0], k, 0, 0, 0), pon3(m.c.w[0], k, 0, 0, 0);
    for (int i = 0; i < PATAS; i++) {
      const int j = 1 + i * SEG;
      const float A = f.ang[i], brio = u.r(.95f, 1.4f); // como la página al desmontarla
      colocaPata(m.c, k, i, 0, u.r(-.4f, .4f), u.r(-.4f, .4f));
      m.c.att[j][k] = 0;
      for (int s = 0; s < SEG; s++) pon3(m.c.v[j + s], k, 2.9f * brio * cosf(A) + u.r(-.5f, .5f), 2.9f * brio * sinf(A) + u.r(-.5f, .5f), 1.7f * brio);
      m.rod[2 + i * SEG][k] = 1;
    }
  }
  alignas(64) vf a[NB][2];
  memset(a, 0, sizeof a);
  float d0[L][W], d[L][W], cuando[L][W];
  for (auto &f : cuando) for (float &x : f) x = 0;
  for (int t = 0; t < LIMITE; t++) {
    for (int i = 0; i < L; i++) {
      const int j = 1 + i * SEG;
      const vf x = m.c.p[0].x - m.c.p[j].x, y = m.c.p[0].y - m.c.p[j].y, n = vsqrt(x * x + y * y) + F(1e-3f);
      m.meta[1 + i] = {x / n, y / n, F(0)};
      for (int k = 0; k < W; k++) {
        d[i][k] = n[k];
        for (int s = 1; s < SEG; s++) d[i][k] = std::min(d[i][k], hypotf(m.c.p[0].x[k] - m.c.p[j + s].x[k], m.c.p[0].y[k] - m.c.p[j + s].y[k]));
        if (t == 30) d0[i][k] = d[i][k];
        if (t >= 72 && !cuando[i][k] && d[i][k] < .46f) cuando[i][k] = t; // antes de 2,4 segundos no se puede enganchar
      }
    }
    repta(m, g.p, t * DT, a);
    m.actua(a);
    m.fisica();
    for (int k = 0; k < W; k++) pon3(m.c.v[0], k, 0, 0, 0), pon3(m.c.w[0], k, 0, 0, 0), pon3(m.c.p[0], k, 0, 0, .24f), ponq(m.c.q[0], k, {0, 0, 0, 1});
  }
  float s = 0;
  for (int i = 0; i < L; i++)
    for (int k = 0; k < W; k++) {
      const float c = cuando[i][k], cerca = (d0[i][k] - d[i][k]) / std::max(.2f, d0[i][k] - .46f);
      s += c ? 1 - .5f * c / LIMITE : cerca == cerca ? .4f * std::max(-1.f, std::min(cerca, 1.f)) : -.4f;
      if (llegan) *llegan += c > 0, *tardan += c ? c * DT : LIMITE * DT;
    }
  return s / (L * W);
}
int main(int n, char **a) {
  const int vueltas = atoi(a[1]), H = 4, P = 64;
  Azar z{(uint64_t)atoi(a[2])};
  llano.h.assign(1, std::vector<float>(NSUELO * NSUELO, 0.f));
  std::vector<Gen> padres, buenos;
  float paso = .35f;
  auto evalua = [&](std::vector<Gen> &g, int lotes, uint64_t sem) {
    std::vector<float> r(g.size());
    std::vector<std::thread> hilos;
    for (int h = 0; h < H; h++)
      hilos.emplace_back([&, h] {
        for (size_t i = h; i < g.size(); i += H) {
          float s = 0;
          for (int l = 0; l < lotes; l++) s += prueba(g[i], sem + l);
          r[i] = s / lotes;
        }
      });
    for (auto &t : hilos) t.join();
    return r;
  };
  for (int v = 0; v < vueltas; v++) {
    std::vector<Gen> hijos(P);
    for (int i = 0; i < P; i++) {
      if (v < 8) { // ocho vueltas a ciegas, guardando a los mejores
        for (float &x : hijos[i].p) x = z.r(-1.5f, 1.5f);
        if (v && i < (int)padres.size()) hijos[i] = padres[i];
        continue;
      }
      const Gen &A = padres[z.u() % padres.size()], &B = padres[z.u() % padres.size()];
      hijos[i] = A;
      if (i >= 4)
        for (int j = 0; j < NPATA; j++) {
          float &x = hijos[i].p[j];
          if (z.f() < .3f) x = B.p[j];
          x += z.n() * paso;
          x = std::max(-2.5f, std::min(x, 2.5f));
        }
    }
    auto r = evalua(hijos, 1, 1000 + v);
    std::vector<int> o(P);
    for (int i = 0; i < P; i++) o[i] = i;
    std::sort(o.begin(), o.end(), [&](int x, int y) { return r[x] > r[y]; });
    padres.clear();
    for (int i = 0; i < 12; i++) padres.push_back(hijos[o[i]]);
    paso = std::max(.03f, paso * .985f);
    if (v % 10 == 9) buenos.insert(buenos.end(), padres.begin(), padres.begin() + 3);
    if (v % 20 == 19) fprintf(stderr, "vuelta %d: %.3f\n", v + 1, r[o[0]]);
  }
  // se elige con patas aparte, ni las de la búsqueda ni las del examen
  auto r = evalua(buenos, 6, 500000);
  const int m = std::max_element(r.begin(), r.end()) - r.begin();
  float llegan = 0, tardan = 0;
  for (int l = 0; l < 6; l++) prueba(buenos[m], 700000 + l, &llegan, &tardan);
  fprintf(stderr, "elegida: %.3f; llegan %.0f de %d patas, en %.1f s de media\n", r[m], llegan, 6 * L * W, tardan / (6 * L * W));
  printf("// Lo escribe busca.cpp: ./busca %s %s\nstatic const float PATA[NPATA] = {", a[1], a[2]);
  for (int j = 0; j < NPATA; j++) printf("%s%.4ff", j ? ", " : "", buenos[m].p[j]);
  puts("};");
}
