// Busca los 18 números de la marcha escrita a mano: evolución sencilla en la misma física y con los mismos cuerpos sorteados que la red.
//   ./busca sana 300 1 > sana.h           solo ha practicado entera y en llano
//   ./busca completa 250 1 > completa.h   además, con una pata recién perdida y en cuestas
//   ./busca erguida 250 1 > erguida.h     lo mismo que completa, y le cuesta puntos ir arrastrándose
//   ./busca levanta 250 1 > levanta.h     lo mismo que erguida, y además empezando volcada
//   ./busca sololevanta 400 1 > sololevanta.h   solo empezando volcada, y le cuesta puntos ir arrastrándose
//   ./busca relevo 400 1 > relevo.h       los 18 números que mandan mientras está volcada; de pie manda erguida.h
#include "marcha.h"
#include "erguida.h"
#include <algorithm>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <thread>
#include <vector>
struct Gen { float p[NPAR]; };
enum Caso { LLANO, UNA_MENOS, CUESTAS, VOLCADA };
static Suelos llano, cuestas;
static Mando mando{0, 0, 0, 0};
static void prepara(Mundo &m, int L, uint64_t sem, Caso caso) {
  m.crea(L, sem, caso == CUESTAS ? &cuestas : &llano, &mando);
  Azar u{sem * 77 + 5};
  for (int k = 0; k < W; k++) {
    m.c.amp[k] = caso == CUESTAS ? .3f + .5f * u.f() : 0;
    m.c.mu[k] = .5f + .7f * u.f();
    m.c.g[k] = 9.81f;
    m.c.alt[k] = caso == CUESTAS ? cuestas.h[u.u() % cuestas.h.size()].data() : llano.h[0].data();
    Forma &f = m.f[k];
    float e = .85f + .3f * u.f(), a0 = u.f() * 6.2832f;
    f.esc = e;
    f.R = .24f * (.88f + .24f * u.f()) * e;
    f.l[0] = .3f * (.82f + .38f * u.f()) * e;
    f.l[1] = .3f * (.82f + .38f * u.f()) * e;
    f.l[2] = .28f * (.82f + .38f * u.f()) * e;
    f.r[0] = .062f * e, f.r[1] = .05f * e, f.r[2] = .038f * e;
    for (int i = 0; i < PATAS; i++) f.ang[i] = a0 + (i + (u.f() - .5f) * .5f) * 6.2832f / L;
    masas(m.c, k, f, .85f + .35f * u.f());
    for (int b = 1; b < NB; b++) m.c.att[b][k] = 1, m.c.rig[b][k] = 1;
    float x = 20 * u.f() - 10, y = 20 * u.f() - 10;
    V3 n;
    vf h;
    m.c.suelo(v3(F(x), F(y), F(0)), h, n);
    q4 q{0, 0, 0, 1};
    if (caso == VOLCADA) { // en cualquier postura, sorteada como en la práctica de la red (Mundo::nace)
      q = {u.n(), u.n(), u.n(), u.n()};
      float n = 1 / sqrtf(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w);
      q = {q.x * n, q.y * n, q.z * n, q.w * n};
    }
    ponq(m.c.q[0], k, q);
    pon3(m.c.p[0], k, x, y, h[k] + .6f);
    pon3(m.c.v[0], k, 0, 0, 0);
    pon3(m.c.w[0], k, 0, 0, 0);
    pon3(m.meta[0], k, 1, 0, 0);
    for (int i = 0; i < PATAS; i++) {
      colocaPata(m.c, k, i, 0, 0, 0);
      m.rod[2 + i * SEG][k] = 1;
    }
  }
}
// Metros por segundo hacia la meta, cuánto va derecha y qué parte del rato va por el suelo (la misma cuenta que «caida» en datos.mjs).
static bool relevo;
static void anda(const Gen &g, int L, uint64_t sem, Caso caso, float *v, float *pie, float *cae) {
  alignas(64) static thread_local Mundo m;
  prepara(m, L, sem, caso);
  alignas(64) vf a[NB][2];
  memset(a, 0, sizeof a);
  vf x0 = F(0), de = F(0);
  float bajo[W] = {0};
  int desde = 180, hasta = 480;
  for (int t = 0; t < hasta; t++) {
    if (t == 120 && caso == UNA_MENOS)
      for (int k = 0; k < W; k++) m.c.att[1 + (int)((sem + k) % L) * SEG][k] = 0;
    if (t == desde) x0 = m.c.p[0].x;
    if (relevo) {
      float dos[2][NPAR];
      memcpy(dos[0], MARCHA, sizeof MARCHA), memcpy(dos[1], g.p, sizeof g.p);
      marcha(m, dos, t * DT, a);
    } else marcha(m, g.p, t * DT, a);
    m.actua(a);
    m.fisica();
    if (t >= desde) {
      vf up = rot(m.c.q[0], v3(F(0), F(0), F(1))).z, h;
      V3 n;
      m.c.suelo(v3(m.c.p[0].x, m.c.p[0].y, F(0)), h, n);
      de += up;
      for (int k = 0; k < W; k++) bajo[k] += m.c.p[0].z[k] - h[k] < .25f || up[k] < .3f;
    }
  }
  for (int k = 0; k < W; k++) {
    float q = (m.c.p[0].x[k] - x0[k]) / 10;
    v[k] = q == q && fabsf(q) < 20 ? q : -1;
    pie[k] = de[k] == de[k] ? de[k] / 300 : -1;
    cae[k] = bajo[k] / 300;
  }
}
static bool erguida;
static std::vector<Caso> casos;
static float nota(const Gen &g, int lotes, uint64_t sem) {
  float s = 0;
  int n = 0;
  for (int l = 0; l < lotes; l++)
    for (Caso c : casos) {
      float v[W], pie[W], cae[W];
      anda(g, 5, sem + l, c, v, pie, cae);
      for (int k = 0; k < W; k++) s += 1 - fabsf(std::max(-1.f, v[k]) - 1) - .2f * (1 - pie[k]) - (erguida ? cae[k] : 0), n++;
    }
  return s / n;
}
int main(int n, char **a) {
  const bool levanta = !strcmp(a[1], "levanta"), solo = !strcmp(a[1], "sololevanta");
  relevo = !strcmp(a[1], "relevo");
  erguida = levanta || solo || relevo || !strcmp(a[1], "erguida");
  if (solo || relevo) casos = {VOLCADA};
  else if (!strcmp(a[1], "sana")) casos = {LLANO};
  else casos = {LLANO, UNA_MENOS, CUESTAS};
  if (levanta) casos.push_back(VOLCADA);
  int vueltas = atoi(a[2]), H = 4, P = 64;
  Azar z{(uint64_t)atoi(a[3])};
  llano.h.assign(1, std::vector<float>(NSUELO * NSUELO, 0.f));
  cuestas.crea(8, 77);
  std::vector<Gen> padres;
  std::vector<Gen> buenos;
  float paso = .35f;
  auto evalua = [&](std::vector<Gen> &g, int lotes, uint64_t sem) {
    std::vector<float> r(g.size());
    std::vector<std::thread> hilos;
    for (int h = 0; h < H; h++)
      hilos.emplace_back([&, h] { for (size_t i = h; i < g.size(); i += H) r[i] = nota(g[i], lotes, sem); });
    for (auto &t : hilos) t.join();
    return r;
  };
  for (int v = 0; v < vueltas; v++) {
    std::vector<Gen> hijos(P);
    for (int i = 0; i < P; i++) {
      if (v < 4) {
        for (float &x : hijos[i].p) x = z.r(-1, 1);
        if (v && i < (int)padres.size()) hijos[i] = padres[i];
        continue;
      }
      const Gen &A = padres[z.u() % padres.size()], &B = padres[z.u() % padres.size()];
      hijos[i] = A;
      if (i >= 4)
        for (int j = 0; j < NPAR; j++) {
          float &x = hijos[i].p[j];
          if (z.f() < .3f) x = B.p[j];
          x += z.n() * paso;
          x = std::max(-1.5f, std::min(x, 1.5f));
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
  // se elige con cuerpos aparte, ni los de la búsqueda ni los del examen
  auto r = evalua(buenos, 6, 500000);
  int m = std::max_element(r.begin(), r.end()) - r.begin();
  fprintf(stderr, "elegida: %.3f en %d cuerpos aparte\n", r[m], 6 * W * (int)casos.size());
  auto pinta = [](const float *p) { for (int j = 0; j < NPAR; j++) printf("%s%.4ff", j ? ", " : "", p[j]); };
  printf("// Lo escribe busca.cpp: ./busca %s %s %s\nstatic const float MARCHA%s[NPAR] = {", a[1], a[2], a[3], relevo ? "[2]" : "");
  if (relevo) printf("{"), pinta(MARCHA), printf("},\n  {"), pinta(buenos[m].p), puts("}};");
  else pinta(buenos[m].p), puts("};");
}
