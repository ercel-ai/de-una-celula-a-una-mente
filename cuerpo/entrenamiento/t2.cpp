#include "red.h"
#include <stdio.h>
#include <chrono>
#include <vector>
static Pesos p, G, p2;
static Tras t;
static Paso z[4];
static vf obs[4][NB][SENT], att[NB], pv[NB][PV], s0[NB][MEM];
static float cu[4][NB][2], cv[4][NB], cs[NB][MEM];
double perdida(const Pesos& p) {
  vf s[NB][MEM], s1[NB][MEM], mu[NB][2];
  memcpy(s, s0, sizeof s);
  double l = 0;
  for (int q = 0; q < 4; q++) {
    piensa(p, 5, obs[q], att, s, s1, mu, z[q]);
    valora(p, 5, pv, z[q]);
    for (int b = 0; b < 16; b++) {
      for (int k = 0; k < W; k++)
        l += (double)mu[b][0][k] * cu[q][b][0] + (double)mu[b][1][k] * cu[q][b][1] +
             (double)z[q].v[b][k] * cv[q][b];
    }
    memcpy(s, s1, sizeof s);
  }
  for (int b = 0; b < 16; b++)
    for (int k = 0; k < MEM; k++)
      for (int w = 0; w < W; w++) l += (double)s[b][k][w] * cs[b][k];
  return l;
}
int main() {
  Azar a{5};
  float* P = (float*)&p;
  for (int i = 0; i < NP; i++) P[i] = a.n() * .15f;
  for (auto& q : obs)
    for (auto& b : q)
      for (auto& x : b)
        for (int k = 0; k < W; k++) x[k] = a.n();
  for (auto& b : pv)
    for (auto& x : b)
      for (int k = 0; k < W; k++) x[k] = a.n();
  for (auto& b : s0)
    for (auto& x : b)
      for (int k = 0; k < W; k++) x[k] = a.n() * .4;
  for (int b = 0; b < NB; b++)
    for (int k = 0; k < W; k++) att[b][k] = a.f() < .7;
  for (auto& q : cu)
    for (auto& b : q)
      for (auto& x : b) x = a.n();
  for (auto& q : cv)
    for (auto& x : q) x = a.n();
  for (auto& b : cs)
    for (auto& x : b) x = a.n();
  perdida(p);
  trasponer(p, t);
  vf g1[NB][MEM], g0[NB][MEM];
  for (int b = 0; b < NB; b++)
    for (int k = 0; k < MEM; k++) g1[b][k] = F(cs[b][k]);
  for (int q = 3; q >= 0; q--) {
    vf dm[NB][2], dv[NB];
    for (int b = 0; b < NB; b++) {
      dm[b][0] = F(cu[q][b][0]);
      dm[b][1] = F(cu[q][b][1]);
      dv[b] = F(cv[q][b]);
    }
    memset(g0, 0, sizeof g0);
    aprende(p, t, 5, att, z[q], g1, g0, dm, dv, G);
    memcpy(g1, g0, sizeof g0);
  }
  float* Gp = (float*)&G;
  double mx = 0;
  for (int r = 0; r < 400; r++) {
    int i = a.u() % NP;
    p2 = p;
    ((float*)&p2)[i] += 1e-2;
    double l1 = perdida(p2);
    ((float*)&p2)[i] -= 2e-2;
    double l0 = perdida(p2);
    double n = (l1 - l0) / 2e-2;
    double e = fabs(n - Gp[i]) / (fabs(n) + fabs(Gp[i]) + .3);
    if (e > mx) {
      mx = e;
      printf("i %d num %.4f ana %.4f\n", i, n, Gp[i]);
    }
  }
  printf("error max %.4f  params %d actor %d\n", mx, NP, NACT);
  for (int m = 0; m < 2; m++) {
    auto t0 = std::chrono::steady_clock::now();
    int n = 3000;
    vf s1[NB][MEM], mu[NB][2], dm[NB][2], dv[NB];
    memset(dm, 0, sizeof dm);
    memset(dv, 0, sizeof dv);
    for (int i = 0; i < n; i++) {
      if (!m)
        piensa(p, 5, obs[0], att, s0, s1, mu, z[0]);
      else {
        memset(g0, 0, sizeof g0);
        aprende(p, t, 5, att, z[0], g1, g0, dm, dv, G);
      }
    }
    double s = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
    printf("%s %.0f mundos-tic/s, %.1f GMAC/s\n", m ? "atras" : "adelante", n * W / s,
           n * W / s * 16 * (double)(m ? 2 * NP : NACT) / 1e9);
  }
}
