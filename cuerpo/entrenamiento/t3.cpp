#include "mundo.h"
#include <stdio.h>
#include <chrono>
static double ya() {
  return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();
}
static Mundo m;
static Pesos p, G;
static Tras t;
static Paso z;
int main() {
  Suelos su;
  su.crea(8, 3);
  Mando md{.5, .5, .5};
  m.crea(5, 3, &su, &md);
  Azar a{3};
  for (int i = 0; i < NP; i++) ((float*)&p)[i] = a.n() * .1;
  trasponer(p, t);
  vf s1[NB][MEM], mu[NB][2], g1[NB][MEM] = {}, g0[NB][MEM] = {}, dm[NB][2] = {}, dv[NB] = {};
  double T[6] = {};
  int n = 2000;
  for (int i = 0; i < n; i++) {
    double a0 = ya();
    piensa(p, 5, m.obs, m.c.att, m.s, s1, mu, z);
    double a1 = ya();
    valora(p, 5, m.pv, z);
    double a2 = ya();
    m.actua(mu);
    m.fisica();
    double a3 = ya();
    m.mide();
    double a4 = ya();
    aprende(p, t, 5, m.c.att, z, g1, g0, dm, dv, G);
    double a5 = ya();
    memcpy(m.s, s1, sizeof s1);
    T[0] += a1 - a0;
    T[1] += a2 - a1;
    T[2] += a3 - a2;
    T[3] += a4 - a3;
    T[4] += a5 - a4;
  }
  const char* N[] = {"piensa", "valora", "fisica", "mide", "aprende"};
  for (int i = 0; i < 5; i++) printf("%s %.1f us/lote\n", N[i], T[i] / n * 1e6);
  // desglose de aprende
  vf x[128], d[64], y[128];
  for (auto& q : x) q = F(1);
  for (auto& q : d) q = F(1);
  double b0 = ya();
  for (int i = 0; i < 20000; i++) grad(x, ENT, d, H1, G.W1[0]);
  double b1 = ya();
  for (int i = 0; i < 20000; i++) mulsuma(d, H1, t.W1[0], ENT, y);
  double b2 = ya();
  for (int i = 0; i < 20000; i++) mulsuma(x, ENT, p.W1[0], H1, y);
  double b3 = ya();
  double mac = 20000. * ENT * H1 * 16 / 1e9;
  printf("grad %.1f  atras %.1f  adelante %.1f GMAC/s\n", mac / (b1 - b0), mac / (b2 - b1),
         mac / (b3 - b2));
}
