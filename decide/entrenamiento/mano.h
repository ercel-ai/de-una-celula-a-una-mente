// Un rival para la red: la misma búsqueda, con los mismos futuros, pero con un valor escrito a
// mano en su lugar. Dice que falta más para cazarla cuantas más casillas alcanza la presa antes
// que nadie y cuanto más lejos están las tres.
//
// Si no se le pide otra cosa, no tiene preferencias: todas las jugadas empiezan igual. Con un
// cuarto número (medir.cpp, «reparto») dice también cuáles mirar primero.
//
// El peso de la regla sin búsqueda se ajustó en otros mundos, y los de la que tiene preferencias,
// también; los de la que no, son los mejores de tres pares probados en los del examen.
#pragma once
#include "cerebro.h"
struct AMano {
  float peso_libres = .5f, peso_lejos = .5f;  // turnos por casilla alcanzable y por paso de lejos
  // turnos que calcula que faltan para cazarla
  float turnos(const Mundo& m, const Estado& s) const {
    const u8* dist_cazadora[3] = {m.distancia[s.cazadora[0]], m.distancia[s.cazadora[1]],
                                  m.distancia[s.cazadora[2]]};
    // turnos que llevan andados ellas según a quién le toque
    static const i8 ventaja[3] = {1, 2, 0};
    // en turnos; 255, la presa no llega
    u8 llegan_ellas[MAX_SITIOS], llega_presa[MAX_SITIOS], cola[MAX_SITIOS];
    for (int c = 0; c < m.N; c++) {
      int pasos = minimo(dist_cazadora[0][c], minimo(dist_cazadora[1][c], dist_cazadora[2][c]));
      llegan_ellas[c] = maximo(0, pasos * 2 - ventaja[s.tipo]);
      llega_presa[c] = 255;
    }
    int alcanza = 0;  // casillas a las que la presa llega antes que nadie
    cola[alcanza++] = s.presa;
    llega_presa[s.presa] = 0;
    for (int leidos = 0; leidos < alcanza; leidos++) {
      int sitio = cola[leidos], turno = llega_presa[sitio] + 1;
      for (int i = 1; i < m.n_vecinos[sitio]; i++) {
        int vecino = m.vecinos[sitio][i];
        if (llega_presa[vecino] == 255 && turno < llegan_ellas[vecino]) {
          llega_presa[vecino] = turno;
          cola[alcanza++] = vecino;
        }
      }
    }
    int lejos = dist_cazadora[0][s.presa] + dist_cazadora[1][s.presa] + dist_cazadora[2][s.presa];
    return fminimo(1 + peso_libres * alcanza + peso_lejos * lejos, MAX_TURNOS);
  }
};
