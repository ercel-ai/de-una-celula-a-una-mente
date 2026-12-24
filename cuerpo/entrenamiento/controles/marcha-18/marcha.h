// Una marcha escrita a mano, sin red: cada pata sigue una onda y todas llevan el mismo compás.
// Es el rival barato de la que anda. Sabe el rumbo, el sitio de cada pata, cuáles faltan y cuánto se inclina el cuerpo. No tiene memoria.
#pragma once
#include "mundo.h"
constexpr int NPAR = 18;
// p: 18 números entre -1,5 y 1,5 que encuentra busca.cpp. t: segundos desde que empezó.
static void marcha(const Mundo &m, const float *p, float t, vf a[][2]) {
  const int L = m.c.L;
  const float tau = 6.2832f;
  V3 rumbo = rotT(m.c.q[0], m.meta[0]), arriba = rotT(m.c.q[0], v3(F(0), F(0), F(1)));
  int orden = p[1] > .33f ? 1 : p[1] > -.33f ? 2 : 3; // en qué orden pisan
  for (int k = 0; k < W; k++) {
    float falta = 0;
    for (int i = 0; i < L; i++) falta += m.c.att[1 + i * SEG][k] < .5f;
    float cad = 1.5f + 2.5f * fabsf(p[0]) + (falta > 0 ? 1.5f * p[17] : 0.f);
    for (int i = 0; i < L; i++) {
      float A = m.f[k].ang[i], ca = cosf(A), sa = sinf(A);
      float fase = tau * (cad * t + (float)(i * orden) / L), c = cosf(fase), s = sinf(fase), alza = s > 0 ? s : 0;
      float lado = ca * rumbo.y[k] - sa * rumbo.x[k], frente = ca * rumbo.x[k] + sa * rumbo.y[k];
      float cae = ca * arriba.x[k] + sa * arriba.y[k]; // negativo si el cuerpo se vence hacia esta pata
      float hueco = 0;                                  // hacia dónde queda la pata que falta, si está al lado
      if (falta > 0)
        for (int j = 0; j < L; j++)
          if (m.c.att[1 + j * SEG][k] < .5f) {
            float d = m.f[k].ang[j] - A;
            d -= tau * __builtin_floorf(d / tau + .5f);
            float q = 1 - fabsf(d) / 1.9f;
            if (q > 0) hueco += d > 0 ? q : -q;
          }
      vf(*o)[2] = a + 1 + i * SEG;
      o[0][0][k] = p[2] * alza + p[3] * frente * c + p[4] * .6f + 2.f * p[13] * cae;
      o[0][1][k] = p[5] * lado * c * 1.3f + p[15] * hueco;
      o[1][0][k] = p[6] * alza + p[7] * frente * c + p[8] * .6f + 2.f * p[14] * cae;
      o[1][1][k] = p[9] * lado * c + p[16] * hueco;
      o[2][0][k] = p[10] * alza + p[11] * frente * c + p[12] * .6f;
      o[2][1][k] = 0;
    }
  }
}
// Dos marchas y un relevo: con el cuerpo vencido más de 60 grados mandan los segundos 18 números, los de levantarse; si no, los primeros.
static void marcha(const Mundo &m, const float (*p)[NPAR], float t, vf a[][2]) {
  alignas(64) static thread_local vf b[NB][2];
  memset(b, 0, sizeof b);
  marcha(m, p[0], t, a);
  marcha(m, p[1], t, b);
  const vf arriba = rot(m.c.q[0], v3(F(0), F(0), F(1))).z;
  for (int i = 1; i <= m.c.L * SEG; i++)
    for (int e = 0; e < 2; e++)
      for (int k = 0; k < W; k++)
        if (arriba[k] < .5f) a[i][e][k] = b[i][e][k];
}
