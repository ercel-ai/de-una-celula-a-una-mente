// Una marcha escrita a mano, sin red: cada pata sigue una onda y todas llevan el mismo compás.
// Es el rival barato de la que anda. Sabe el rumbo, el sitio de cada pata, cuáles faltan y cuánto
// se inclina el cuerpo. No tiene memoria.
#pragma once
#include "mundo.h"
constexpr int NPAR = 18;  // los números que definen una marcha: lo que hace cada uno se ve abajo
// p: 18 números entre -1,5 y 1,5 que encuentra busca.cpp. t: segundos desde que empezó. pide: los
// dos ángulos de cada pieza, de -1 a 1, como los que pide la red
static void marcha(const Mundo& m, const float* p, float t, vf pide[][2]) {
  const int n_patas = m.cuerpo.n_patas;
  const float tau = 6.2832f;  // una vuelta
  // en los ejes del centro
  Vec3 rumbo = gira_al_reves(m.cuerpo.orientacion[0], m.meta[0]);
  Vec3 arriba = gira_al_reves(m.cuerpo.orientacion[0], vec3(F(0), F(0), F(1)));
  int orden = p[1] > .33f ? 1 : p[1] > -.33f ? 2 : 3;  // en qué orden pisan
  for (int k = 0; k < W; k++) {
    float faltan = 0;  // cuántas patas
    for (int i = 0; i < n_patas; i++) faltan += m.cuerpo.unida[1 + i * SEG][k] < .5f;
    float pasos_por_segundo = 1.5f + 2.5f * fabsf(p[0]) + (faltan > 0 ? 1.5f * p[17] : 0.f);
    for (int i = 0; i < n_patas; i++) {
      float angulo = m.forma[k].angulo[i], ca = cosf(angulo), sa = sinf(angulo);
      float fase = tau * (pasos_por_segundo * t + (float)(i * orden) / n_patas);
      float c = cosf(fase), s = sinf(fase), alza = s > 0 ? s : 0;
      // cuánto queda el rumbo hacia un lado de esta pata y cuánto hacia donde apunta
      float lado = ca * rumbo.y[k] - sa * rumbo.x[k], frente = ca * rumbo.x[k] + sa * rumbo.y[k];
      // negativo si el cuerpo se vence hacia esta pata
      float cae = ca * arriba.x[k] + sa * arriba.y[k];
      float hueco = 0;  // hacia dónde queda la pata que falta, si está al lado
      if (faltan > 0)
        for (int j = 0; j < n_patas; j++)
          if (m.cuerpo.unida[1 + j * SEG][k] < .5f) {
            float d = m.forma[k].angulo[j] - angulo;  // llevado a media vuelta, a un lado o a otro
            d -= tau * __builtin_floorf(d / tau + .5f);
            float cerca = 1 - fabsf(d) / 1.9f;
            if (cerca > 0) hueco += d > 0 ? cerca : -cerca;
          }
      vf(*tramo)[2] = pide + 1 + i * SEG;
      tramo[0][0][k] = p[2] * alza + p[3] * frente * c + p[4] * .6f + 2.f * p[13] * cae;
      tramo[0][1][k] = p[5] * lado * c * 1.3f + p[15] * hueco;
      tramo[1][0][k] = p[6] * alza + p[7] * frente * c + p[8] * .6f + 2.f * p[14] * cae;
      tramo[1][1][k] = p[9] * lado * c + p[16] * hueco;
      tramo[2][0][k] = p[10] * alza + p[11] * frente * c + p[12] * .6f;
      tramo[2][1][k] = 0;
    }
  }
}
// Dos marchas y un relevo: con el cuerpo vencido más de 60 grados mandan los segundos 18 números,
// los de levantarse; si no, los primeros.
static void marcha(const Mundo& m, const float (*p)[NPAR], float t, vf pide[][2]) {
  alignas(64) static thread_local vf pide_volcada[PIEZAS][2];
  memset(pide_volcada, 0, sizeof pide_volcada);
  marcha(m, p[0], t, pide);
  marcha(m, p[1], t, pide_volcada);
  const vf derecha = gira(m.cuerpo.orientacion[0], vec3(F(0), F(0), F(1))).z;
  for (int i = 1; i <= m.cuerpo.n_patas * SEG; i++)
    for (int e = 0; e < 2; e++)
      for (int k = 0; k < W; k++)
        if (derecha[k] < .5f) pide[i][e][k] = pide_volcada[i][e][k];
}
