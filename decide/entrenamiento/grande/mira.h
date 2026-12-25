// La regla a mano mirando la respuesta. De las jugadas de todas las cazadoras se queda con las
// 'cuantas_mira' que mejor dejan las cosas (los turnos de AManoG: terreno de la presa y lo lejos
// que están); de cada una prueba a dónde puede ir la presa con sus pasos y la mejor contestación
// de ellas, y elige la que menos deja en el peor caso. Sin red y sin árbol: con 16, unas
// milésimas de segundo por jugada; con las 256 de la que mejor caza, más que la red si cuenta con
// AManoG y menos si cuenta con rapida.h.
#pragma once
#include "arbolg.h"
// Con qué se cuentan los turnos. rapida.h da los mismos en menos tiempo. La página se queda con la
// cuenta de siempre, y así su motor sale byte a byte como el publicado
#ifdef __wasm__
typedef AManoG Regla;
#else
#  include "rapida.h"
typedef AManoRapida Regla;
#endif
struct Jugada {
  float turnos;  // los que quedan, según la regla
  EstadoG s;     // la situación en que deja
  u32 clave;
};
constexpr float COGIDA = -1000;  // turnos de una jugada que la caza
// La mejor jugada de las cazadoras: se cambian de una en una (a_la_vez 1) o de dos en dos (2) hasta
// que ningún cambio mejora. Devuelve los turnos que deja. Por debajo de 'basta' deja de buscar: ya
// no hace falta saber cuánto. historia: descarta las situaciones que ya hayan salido; nullptr,
// ninguna. lista: apunta las max_lista mejores que ha probado, sin repetir, de mejor a peor, y en
// n_lista cuántas son; nullptr, no apunta
static float mejor_jugada(const Regla& regla, const MundoG& m, int n_cazadoras, const EstadoG& s,
                          int a_la_vez, const HistoriaG* historia, float basta, Jugada* lista,
                          int max_lista, int& n_lista) {
  float menos_turnos = 1e9f;
  EstadoG mejor = s;
  mejor.tipo = tipo_siguiente(1);
  auto prueba = [&](const EstadoG& e) {
    bool coge = cazada(e, n_cazadoras);
    u32 clave = lista || historia ? claveG(e.cazadora, e.presa, n_cazadoras) : 0;
    if (!coge && historia && historia->hay(tipo_siguiente(1), clave)) return;
    float turnos = coge ? COGIDA : regla.turnos(m, n_cazadoras, e);
    if (lista && (n_lista < max_lista || turnos < lista[n_lista - 1].turnos)) {
      bool ya_esta = false;
      for (int i = 0; i < n_lista; i++) ya_esta |= lista[i].clave == clave;
      if (!ya_esta) {
        int i = n_lista < max_lista ? n_lista++ : n_lista - 1;
        while (i > 0 && lista[i - 1].turnos > turnos) {
          lista[i] = lista[i - 1];
          i--;
        }
        lista[i] = Jugada{turnos, e, clave};
      }
    }
    if (turnos < menos_turnos) {
      menos_turnos = turnos;
      mejor = e;
    }
  };
  for (int i = 0; i < n_cazadoras; i++)
    if (m.distancia[s.cazadora[i]][s.presa] <= 1) {  // esta la coge ya
      mejor.cazadora[i] = s.presa;
      if (lista) {
        lista[0] = Jugada{COGIDA, mejor, 0};
        n_lista = 1;
      }
      return COGIDA;
    }
  if (a_la_vez == 1) prueba(EstadoG(mejor));
  for (float antes = 1e10f; menos_turnos < antes && menos_turnos > basta;) {
    antes = menos_turnos;
    if (a_la_vez == 1)
      for (int i = 0; i < n_cazadoras; i++) {
        EstadoG e = mejor;
        for (int a = 0; a < m.n_vecinos[s.cazadora[i]]; a++) {
          e.cazadora[i] = m.vecinos[s.cazadora[i]][a];
          if (e.cazadora[i] != mejor.cazadora[i]) prueba(e);
        }
      }
    else
      for (int i = 0; i < n_cazadoras; i++)
        for (int j = i + 1; j < n_cazadoras; j++) {
          EstadoG e = mejor;
          for (int a = 0; a < m.n_vecinos[s.cazadora[i]]; a++)
            for (int b = 0; b < m.n_vecinos[s.cazadora[j]]; b++) {
              e.cazadora[i] = m.vecinos[s.cazadora[i]][a];
              e.cazadora[j] = m.vecinos[s.cazadora[j]][b];
              prueba(e);
            }
        }
  }
  return menos_turnos;
}
// Lo peor que puede pasar tras una jugada de ellas: la presa va a donde más le conviene y ellas
// contestan. En turnos, según la regla. Si llega a 'tope' ya no interesa, y deja de mirar
static float peor_caso(const Regla& regla, const MundoG& m, int n_cazadoras, const EstadoG& s,
                       float tope) {
  // a dónde puede ir la presa en VEL pasos, sin pasar por encima de ellas
  short destino[80];
  float deja[80];  // [destino]: los turnos que le quedan ahí
  int n = 0, leidos = 0, sin_lista = 0;
  destino[n++] = s.presa;
  for (int paso = 0; paso < VEL; paso++)
    for (int hasta = n; leidos < hasta; leidos++)
      for (int i = 1; i < m.n_vecinos[destino[leidos]]; i++) {
        int vecino = m.vecinos[destino[leidos]][i];
        bool no_vale = false;
        for (int k = 0; k < n_cazadoras; k++) no_vale |= s.cazadora[k] == vecino;
        for (int k = 0; k < n; k++) no_vale |= destino[k] == vecino;
        if (!no_vale) destino[n++] = vecino;
      }
  // solo los sitios donde no la cogen a la siguiente, empezando por los que mejor le van
  int n_libres = 0;
  for (int i = 0; i < n; i++) {
    EstadoG e = s;
    e.presa = destino[i];
    e.tipo = 1;
    bool la_cogen = false;
    for (int k = 0; k < n_cazadoras; k++) la_cogen |= m.distancia[e.cazadora[k]][e.presa] <= 1;
    if (la_cogen) continue;
    float turnos = regla.turnos(m, n_cazadoras, e);
    int j = n_libres++;
    while (j > 0 && deja[j - 1] < turnos) {
      deja[j] = deja[j - 1];
      destino[j] = destino[j - 1];
      j--;
    }
    deja[j] = turnos;
    destino[j] = e.presa;
  }
  float peor = COGIDA;
  for (int i = 0; i < n_libres && peor < tope; i++) {
    EstadoG e = s;
    e.presa = destino[i];
    e.tipo = 1;
    peor = fmaximo(peor,
                   mejor_jugada(regla, m, n_cazadoras, e, 1, nullptr, peor, nullptr, 0, sin_lista));
  }
  return peor;
}
// Cuántas jugadas puede comparar como mucho. Con más no caza más: ver afina.sh
#ifndef TOPE_MIRA
#  define TOPE_MIRA 256
#endif
// Mueve a las cazadoras de s, sin repetir situación. cuantas_mira: jugadas que compara
static void caza_mirando(const Regla& regla, const MundoG& m, int n_cazadoras, EstadoG& s,
                         const HistoriaG& historia, int cuantas_mira) {
  static thread_local Jugada lista[TOPE_MIRA];
  int n = 0;
  cuantas_mira = minimo(cuantas_mira, TOPE_MIRA);
  mejor_jugada(regla, m, n_cazadoras, s, 2, &historia, -1e9f, lista, cuantas_mira, n);
  if (!n) return;  // todo repetido: se quedan quietas
  int mejor = 0;
  if (lista[0].turnos > COGIDA && n > 1) {
    float menos_turnos = 1e9f;
    for (int i = 0; i < n; i++) {
      float turnos = peor_caso(regla, m, n_cazadoras, lista[i].s, menos_turnos);
      if (turnos < menos_turnos) {
        menos_turnos = turnos;
        mejor = i;
      }
    }
  }
  for (int i = 0; i < n_cazadoras; i++) s.cazadora[i] = lista[mejor].s.cazadora[i];
}
