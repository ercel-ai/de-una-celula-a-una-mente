// Una pata suelta que vuelve al cuerpo con una fórmula, sin red ni memoria: cuatro ondas con el mismo compás.
// Sabe lo mismo que la red (hacia dónde está el centro y de qué lado ha caído la pata) y una cosa más: la hora. Y mueve los tres tramos a la vez.
#pragma once
#include "mundo.h"
constexpr int NPATA = 14;
// p: 14 números entre -2,5 y 2,5 que encuentra busca.cpp. t: segundos desde que empezó.
static void repta(const Mundo &m, const float *p, float t, vf a[][2]) {
  const float pi = 3.14f;
  for (int i = 0; i < m.c.L; i++) {
    const int j = 1 + i * SEG;
    const V3 hacia = rotT(m.c.q[j], m.meta[1 + i]), arriba = rotT(m.c.q[j], v3(F(0), F(0), F(1)));
    for (int k = 0; k < W; k++) {
      if (m.c.att[j][k] > .5f) continue; // está puesta: manda la marcha
      const float n = 1 / sqrtf(hacia.x[k] * hacia.x[k] + hacia.y[k] * hacia.y[k] + 1e-6f);
      const float frente = hacia.x[k] * n, lado = hacia.y[k] * n;
      const float s = arriba.z[k] > 0 ? 1.f : -1.f, g = frente > 0 ? 1.f : -1.f; // panza arriba o abajo; el centro, delante o detrás
      const float fase = 6.2832f * (1 + 3 * fabsf(p[11])) * t + i * 1.3f;
      a[j][0][k] = a[j][1][k] = 0;
      a[j + 1][0][k] = s * (p[0] + 1.5f * p[1] * sinf(fase));
      a[j + 2][0][k] = s * (p[2] + 1.5f * p[3] * sinf(fase + pi * (p[4] + p[12] * g)));
      a[j + 1][1][k] = 1.5f * p[5] * lado + p[6] * sinf(fase + pi * (p[7] + p[13] * g));
      a[j + 2][1][k] = 1.5f * p[8] * lado + p[9] * sinf(fase + pi * p[10]);
    }
  }
}
