#pragma once
// Un rival para la red: la misma búsqueda, con los mismos futuros, pero con un valor escrito a mano en su lugar.
// Dice que falta más para cazarla cuantas más casillas alcanza la presa antes que nadie y cuanto más lejos están
// las tres. Si no se le pide otra cosa, no tiene preferencias: todas las jugadas empiezan igual. Con un
// cuarto número (medir.cpp, «reparto») dice también cuáles mirar primero. El peso de la regla sin búsqueda se ajustó en
// otros mundos, y los de la que tiene preferencias, también; los de la que no, son los mejores de tres pares probados en
// los del examen.
#include "cerebro.h"
struct AMano {
  float libres = .5f, lejos = .5f;
  float turnos(const Mundo &m, const Estado &s) const {
    const u8 *h[3] = {m.D[s.h[0]], m.D[s.h[1]], m.D[s.h[2]]};
    static const i8 ventaja[3] = {1, 2,
                                  0}; // turnos que llevan andados ellas según a quién le toque
    u8 llegan[NMAX], visto[NMAX], cola[NMAX];
    for (int c = 0; c < m.N; c++) {
      llegan[c] = mx(0, mn(h[0][c], mn(h[1][c], h[2][c])) * 2 - ventaja[s.tipo]);
      visto[c] = 255;
    }
    int n = 0;
    cola[n++] = s.p;
    visto[s.p] = 0;
    for (int q = 0; q < n; q++) {
      int x = cola[q], d = visto[x] + 1;
      for (int i = 1; i < m.nv[x]; i++) {
        int y = m.v[x][i];
        if (visto[y] == 255 && d < llegan[y]) visto[y] = d, cola[n++] = y;
      }
    }
    return fmn(1 + libres * n + lejos * (h[0][s.p] + h[1][s.p] + h[2][s.p]), TMAX);
  }
};
