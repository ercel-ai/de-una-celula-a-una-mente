// Una pata suelta que vuelve al cuerpo con una fórmula, sin red ni memoria: cuatro ondas con el
// mismo compás.
// Sabe lo mismo que la red (hacia dónde está el centro y de qué lado ha caído la pata) y una
// cosa más: la hora. Y mueve los tres tramos a la vez.
#pragma once
#include "mundo.h"
constexpr int NPATA = 14;  // los números de la fórmula: lo que hace cada uno se ve abajo
// p: 14 números entre -2,5 y 2,5 que encuentra busca.cpp. t: segundos desde que empezó. pide: los
// dos ángulos de cada pieza, de -1 a 1; solo toca los de las patas sueltas
static void repta(const Mundo& m, const float* p, float t, vf pide[][2]) {
  const float pi = 3.14f;
  for (int i = 0; i < m.cuerpo.n_patas; i++) {
    const int j = 1 + i * SEG;  // su primer tramo
    // en los ejes de ese tramo
    const Vec3 hacia = gira_al_reves(m.cuerpo.orientacion[j], m.meta[1 + i]);
    const Vec3 arriba = gira_al_reves(m.cuerpo.orientacion[j], vec3(F(0), F(0), F(1)));
    for (int k = 0; k < W; k++) {
      if (m.cuerpo.unida[j][k] > .5f) continue;  // está puesta: manda la marcha
      const float inv_norma = 1 / sqrtf(hacia.x[k] * hacia.x[k] + hacia.y[k] * hacia.y[k] + 1e-6f);
      const float frente = hacia.x[k] * inv_norma, lado = hacia.y[k] * inv_norma;
      // panza: 1 si ha caído del derecho, -1 si está panza arriba. delante: 1 si el centro queda
      // hacia la punta del tramo, -1 si queda detrás
      const float panza = arriba.z[k] > 0 ? 1.f : -1.f, delante = frente > 0 ? 1.f : -1.f;
      const float fase = 6.2832f * (1 + 3 * fabsf(p[11])) * t + i * 1.3f;
      pide[j][0][k] = pide[j][1][k] = 0;
      pide[j + 1][0][k] = panza * (p[0] + 1.5f * p[1] * sinf(fase));
      pide[j + 2][0][k] = panza * (p[2] + 1.5f * p[3] * sinf(fase + pi * (p[4] + p[12] * delante)));
      pide[j + 1][1][k] = 1.5f * p[5] * lado + p[6] * sinf(fase + pi * (p[7] + p[13] * delante));
      pide[j + 2][1][k] = 1.5f * p[8] * lado + p[9] * sinf(fase + pi * p[10]);
    }
  }
}
