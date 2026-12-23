#include "cuerpo.h"
#include <stdio.h>
#include <chrono>
static float plano[NSUELO * NSUELO];
int main() {
  static Cuerpo c;
  memset(&c, 0, sizeof c);
  c.L = 5;
  Azar z{77};
  for (int k = 0; k < W; k++) {
    Forma f{.24f, {.30f, .30f, .28f}, {.06f, .05f, .04f}, {}, 1.f};
    for (int i = 0; i < PATAS; i++) f.ang[i] = i * 6.2832f / 5;
    masas(c, k, f, 1);
    c.alt[k] = plano;
    c.amp[k] = 0;
    c.mu[k] = .9;
    c.g[k] = 9.81;
    pon3(c.p[0], k, 0, 0, .75);
    ponq(c.q[0], k, {0, 0, 0, 1});
    for (int j = 1; j < NB; j++) {
      c.att[j][k] = 1;
      c.rig[j][k] = 1;
    }
    for (int i = 0; i < PATAS; i++) colocaPata(c, k, i, 0, 0, 0);
  }
  for (int t = 0; t < 90; t++) {
    c.tic(8, 1 / 30.f);
    if (t % 9 == 8) {
      float e = 0;
      for (int j = 1; j < c.nb(); j++) {
        int P = padre(j);
        V3 d = c.p[j] - c.ex[j] * c.hl[j] - c.p[P] - rot(c.q[P], c.an[j]);
        e = fmaxf(e, sqrtf(dot(d, d)[0]));
      }
      printf(
          "t %.2f z %.3f vz %.3f err %.4f  q %.2f %.2f  tau %.1f %.1f %.1f toca %.1f pie z %.3f\n",
          (t + 1) / 30., c.p[0].z[0], c.v[0].z[0], e, c.aq[1][0], c.aq[2][0], c.esf[1][0],
          c.esf[2][0], c.esf[3][0], c.toca[3][0][0], (c.p[3] + c.ex[3] * c.hl[3]).z[0]);
    }
  }
  // suelta una pata y mete ruido
  for (int k = 0; k < W; k++) c.att[1][k] = 0;
  float mx = 0;
  for (int t = 0; t < 600; t++) {
    for (int j = 1; j < c.nb(); j++)
      for (int k = 0; k < W; k++) {
        c.ty[j][k] = z.r(-1, 1);
        c.tz[j][k] = z.r(-.6, .6);
      }
    c.tic(8, 1 / 30.f);
    float e = 0;
    for (int j = 2; j < c.nb(); j++) {
      int P = padre(j);
      V3 d = c.p[j] - c.ex[j] * c.hl[j] - c.p[P] - rot(c.q[P], c.an[j]);
      vf l = vsqrt(dot(d, d));
      for (int k = 0; k < W; k++) e = fmaxf(e, l[k]);
    }
    mx = fmaxf(mx, e);
    if (t % 150 == 149)
      printf("ruido z %.3f v %.2f err %.4f max %.4f\n", c.p[0].z[3], vsqrt(dot(c.v[0], c.v[0]))[3],
             e, mx);
  }
  auto t0 = std::chrono::steady_clock::now();
  int n = 20000;
  for (int t = 0; t < n; t++) c.tic(8, 1 / 30.f);
  double s = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
  printf("%.0f mundos-tic/s por nucleo\n", n * W / s);
}
