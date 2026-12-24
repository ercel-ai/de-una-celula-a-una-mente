// La marcha escrita a mano (dos que se turnan, 18 números cada una; la buscó
// controles/marcha-18/busca.cpp), llevada a cuerpos con más patas y varios centros:
// cada centro mueve las suyas con el mismo reloj, y el vecino va medio paso por detrás. Una pata
// que cuelga de otra repite lo que hace la que la lleva.
// Aquí se le da hecho un reloj común, el rumbo en cada pata, cuántas patas hay y en qué ángulo está
// cada una. La red solo sabe, en cada centro, cuántas lleva, y en cada cadera, su ángulo.
#pragma once
#include "mundo.h"
constexpr int NPAR = 18;
#include "relevo.h"
static float resto1(float x) {
  return x - floorf(x);
}
static void marcha1(const Mundo& m, const float* p, float t, vf a[][2]) {
  const Arbol& A_ = m.c.t;
  const float tau = 6.2831853f;
  int orden = p[1] > .33f ? 1 : p[1] > -.33f ? 2 : 3;
  for (int q = 0; q < A_.nc; q++) {
    int ce = A_.cen[q];
    int pt[PATAS], L = 0;
    for (int i = 0; i < A_.np; i++)
      if (A_.pad[A_.cad[i]] == ce) pt[L++] = i;
    V3 rumbo = rotT(m.c.q[ce], m.meta[0]), arriba = rotT(m.c.q[ce], v3(F(0), F(0), F(1)));
    for (int k = 0; k < W; k++) {
      float falta = 0;
      for (int i = 0; i < L; i++) falta += m.c.att[A_.cad[pt[i]]][k] < .5f;
      float cad = 1.5f + 2.5f * fabsf(p[0]) + (falta > 0 ? 1.5f * p[17] : 0.f);
      for (int i = 0; i < L; i++) {
        float A = m.f[k].gira[pt[i]], ca = cosf(A), sa = sinf(A);
        float fase = tau * resto1(cad * t + (float)(i * orden) / L + q * .5f), c = cosf(fase),
              s = sinf(fase), alza = s > 0 ? s : 0;
        float lado = ca * rumbo.y[k] - sa * rumbo.x[k], frente = ca * rumbo.x[k] + sa * rumbo.y[k];
        float cae = ca * arriba.x[k] + sa * arriba.y[k];
        float hueco = 0;
        if (falta > 0)
          for (int j = 0; j < L; j++)
            if (m.c.att[A_.cad[pt[j]]][k] < .5f) {
              float d = m.f[k].gira[pt[j]] - A;
              d -= tau * floorf(d / tau + .5f);
              float g = 1 - fabsf(d) / 1.9f;
              if (g > 0) hueco += d > 0 ? g : -g;
            }
        vf(*o)[2] = a + A_.cad[pt[i]];
        o[0][0][k] = p[2] * alza + p[3] * frente * c + p[4] * .6f + 2.f * p[13] * cae;
        o[0][1][k] = p[5] * lado * c * 1.3f + p[15] * hueco;
        o[1][0][k] = p[6] * alza + p[7] * frente * c + p[8] * .6f + 2.f * p[14] * cae;
        o[1][1][k] = p[9] * lado * c + p[16] * hueco;
        o[2][0][k] = p[10] * alza + p[11] * frente * c + p[12] * .6f;
        o[2][1][k] = 0;
      }
    }
  }
  for (int i = 0; i < A_.np; i++) {
    int P = A_.pad[A_.cad[i]];
    if (A_.niv[P]) {
      int j = A_.cad[A_.pata[P]];
      for (int l = 0; l < SEG; l++)
        for (int x = 0; x < 2; x++) a[A_.cad[i] + l][x] = a[j + l][x];
    }
  }
}
static vf mano_b[NB][2];
static void marcha(const Mundo& m, const float (*p)[NPAR], float t, vf a[][2]) {
  memset(mano_b, 0, sizeof mano_b);
  marcha1(m, p[0], t, a);
  marcha1(m, p[1], t, mano_b);
  const vf arriba = rot(m.c.q[0], v3(F(0), F(0), F(1))).z;
  for (int i = 1; i < m.c.t.n; i++)
    for (int e = 0; e < 2; e++)
      for (int k = 0; k < W; k++)
        if (arriba[k] < .5f) a[i][e][k] = mano_b[i][e][k];
}
