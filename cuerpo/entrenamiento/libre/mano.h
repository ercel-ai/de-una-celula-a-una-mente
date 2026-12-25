// La marcha escrita a mano (dos que se turnan, 18 números cada una; la buscó
// ../controles/marcha-18/busca.cpp), llevada a cuerpos con más patas y varios centros: cada centro
// mueve las suyas con el mismo reloj, y el siguiente va medio paso por detrás. Una pata que cuelga
// de otra repite lo que hace la que la lleva.
// Aquí se le da hecho lo que la red no tiene: un reloj común, el rumbo en cada pata, cuántas
// patas hay y en qué ángulo está cada una.
#pragma once
#include "mundo.h"
constexpr int NPAR = 18;  // los números que definen una marcha: lo que hace cada uno se ve abajo
#include "../controles/marcha-18/relevo.h"

static inline float limita(float x, float menor, float mayor) {
  return x < menor ? menor : x > mayor ? mayor : x;
}

// ---------- el rumbo, cuando solo lo ve un centro ----------
// Lo que cree cada centro de un lote, por criatura: hacia dónde hay que ir, en sus propios ejes, y
// a cuántos centros está del que lo ve. El que no sabe nada está a SIN_NOTICIAS
struct Oido {
  float x[CENTROS][W], y[CENTROS][W];
  int saltos[CENTROS][W];
};
constexpr int SIN_NOTICIAS = 99;
static Oido oidos[8];                  // de cada lote
static Vec3 rumbo_de_centro[CENTROS];  // lo que usa la marcha, del lote que se está moviendo
// Pone al día rumbo_de_centro, una vez por decisión. modo 1: los que no ven la luz no saben el
// rumbo y sus patas se mueven en el sitio. modo 2: cada uno repite lo que decía hace una decisión
// el vecino que está más cerca de la luz, y lo toma como propio
static void reparte_rumbo(const Mundo& m, int lote, int modo) {
  const Arbol& arbol = m.cuerpo.arbol;
  Oido& oido = oidos[lote];
  const Oido antes = oido;
  for (int c = 0; c < arbol.n_centros; c++) {
    Vec3 visto = gira_al_reves(m.cuerpo.orientacion[arbol.centro[c]], m.meta[0]);
    for (int k = 0; k < W; k++) {
      if (m.centro_que_ve[k] < 0 || m.centro_que_ve[k] == c) {
        oido.x[c][k] = visto.x[k];
        oido.y[c][k] = visto.y[k];
        oido.saltos[c][k] = 0;
        continue;
      }
      oido.x[c][k] = oido.y[c][k] = 0;
      oido.saltos[c][k] = SIN_NOTICIAS;
      if (modo < 2) continue;
      for (int otro = 0; otro < arbol.n_centros; otro++) {
        // solo se oyen los que se tocan: el que lo sujeta y los que cuelgan de él
        if ((arbol.padre[arbol.centro[c]] == arbol.centro[otro] && c) ||
            (otro && arbol.padre[arbol.centro[otro]] == arbol.centro[c]))
          if (antes.saltos[otro][k] + 1 < oido.saltos[c][k]) {
            oido.saltos[c][k] = antes.saltos[otro][k] + 1;
            oido.x[c][k] = antes.x[otro][k];
            oido.y[c][k] = antes.y[otro][k];
          }
      }
    }
    for (int k = 0; k < W; k++) {
      rumbo_de_centro[c].x[k] = oido.x[c][k];
      rumbo_de_centro[c].y[k] = oido.y[c][k];
      rumbo_de_centro[c].z[k] = 0;
    }
  }
}

// ---------- la marcha ----------
static float sin_vueltas_enteras(float vueltas) {
  return vueltas - floorf(vueltas);
}
// Una de las dos marchas: la de ../controles/marcha-18/marcha.h, centro a centro. p: 18 números
// entre -1,5 y 1,5. t: segundos desde que empezó. pide: los dos ángulos de cada pieza, de -1 a 1,
// como los que pide la red
static void marcha1(const Mundo& m, const float* p, float t, vf pide[][2]) {
  const Arbol& arbol = m.cuerpo.arbol;
  const float tau = 6.2831853f;                        // una vuelta
  int orden = p[1] > .33f ? 1 : p[1] > -.33f ? 2 : 3;  // en qué orden pisan
  for (int centro = 0; centro < arbol.n_centros; centro++) {
    int pieza_centro = arbol.centro[centro];
    int suyas[PATAS], n = 0;  // las patas de este centro
    for (int i = 0; i < arbol.n_patas; i++)
      if (arbol.padre[arbol.cadera[i]] == pieza_centro) suyas[n++] = i;
    // en los ejes del centro
    Vec3 rumbo = rumbo_de_centro[centro];
    Vec3 arriba = gira_al_reves(m.cuerpo.orientacion[pieza_centro], vec3(F(0), F(0), F(1)));
    for (int k = 0; k < W; k++) {
      float faltan = 0;  // cuántas patas
      for (int i = 0; i < n; i++) faltan += m.cuerpo.unida[arbol.cadera[suyas[i]]][k] < .5f;
      float pasos_por_segundo = 1.5f + 2.5f * fabsf(p[0]) + (faltan > 0 ? 1.5f * p[17] : 0.f);
      for (int i = 0; i < n; i++) {
        float angulo = m.forma[k].giro_pata[suyas[i]], ca = cosf(angulo), sa = sinf(angulo);
        float fase = tau * sin_vueltas_enteras(pasos_por_segundo * t + (float)(i * orden) / n +
                                               centro * .5f);
        float c = cosf(fase), s = sinf(fase), alza = s > 0 ? s : 0;
        // cuánto queda el rumbo hacia un lado de esta pata y cuánto hacia donde apunta
        float lado = ca * rumbo.y[k] - sa * rumbo.x[k], frente = ca * rumbo.x[k] + sa * rumbo.y[k];
        // negativo si el cuerpo se vence hacia esta pata
        float cae = ca * arriba.x[k] + sa * arriba.y[k];
        float hueco = 0;  // hacia dónde queda la pata que falta, si está al lado
        if (faltan > 0)
          for (int j = 0; j < n; j++)
            if (m.cuerpo.unida[arbol.cadera[suyas[j]]][k] < .5f) {
              // llevado a media vuelta, a un lado o a otro
              float d = m.forma[k].giro_pata[suyas[j]] - angulo;
              d -= tau * floorf(d / tau + .5f);
              float cerca = 1 - fabsf(d) / 1.9f;
              if (cerca > 0) hueco += d > 0 ? cerca : -cerca;
            }
        vf(*tramo)[2] = pide + arbol.cadera[suyas[i]];
        tramo[0][0][k] = p[2] * alza + p[3] * frente * c + p[4] * .6f + 2.f * p[13] * cae;
        tramo[0][1][k] = p[5] * lado * c * 1.3f + p[15] * hueco;
        tramo[1][0][k] = p[6] * alza + p[7] * frente * c + p[8] * .6f + 2.f * p[14] * cae;
        tramo[1][1][k] = p[9] * lado * c + p[16] * hueco;
        tramo[2][0][k] = p[10] * alza + p[11] * frente * c + p[12] * .6f;
        tramo[2][1][k] = 0;
      }
    }
  }
  // las que cuelgan de otra pata repiten lo que hace esa
  for (int i = 0; i < arbol.n_patas; i++) {
    int sujeta = arbol.padre[arbol.cadera[i]];
    if (!arbol.nivel[sujeta]) continue;
    int otra_cadera = arbol.cadera[arbol.pata[sujeta]];
    for (int tramo = 0; tramo < SEG; tramo++)
      for (int x = 0; x < 2; x++) pide[arbol.cadera[i] + tramo][x] = pide[otra_cadera + tramo][x];
  }
}
// Dos marchas y un relevo: con el cuerpo vencido más de 60 grados mandan los segundos 18 números,
// los de levantarse; si no, los primeros
static vf pide_volcada[PIEZAS][2];
static void marcha(const Mundo& m, const float (*p)[NPAR], float t, vf pide[][2]) {
  memset(pide_volcada, 0, sizeof pide_volcada);
  marcha1(m, p[0], t, pide);
  marcha1(m, p[1], t, pide_volcada);
  const vf derecha = gira(m.cuerpo.orientacion[0], vec3(F(0), F(0), F(1))).z;
  for (int b = 1; b < m.cuerpo.arbol.n_piezas; b++)
    for (int x = 0; x < 2; x++)
      for (int k = 0; k < W; k++)
        if (derecha[k] < .5f) pide[b][x][k] = pide_volcada[b][x][k];
}
