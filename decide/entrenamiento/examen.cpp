// Examen contra la solución exacta, en resumen: lo que calcula, cuántas veces acierta la jugada y
// cómo le va contra rivales perfectos. El examen partida a partida es medir.cpp.
//   ./examen pesos futuros mundos partidas [semilla]
#include "arbol.h"
#include "exacto2.h"
#include <memory>
#include <cmath>
#include <chrono>
#include "mundos.h"
static Red red;
typedef Arbol<120000, 20000> Busqueda;
constexpr int MAX_SITIOS_EXAMEN = 158;  // los mundos con más quedan fuera
constexpr int LIMITE = 300;             // turnos: un minuto
// Quién lleva a cada lado en una partida
enum { RED_CONTRA_PRESA_PERFECTA, DIRECTAS_CONTRA_PRESA_PERFECTA, PERFECTAS_CONTRA_RED };
int main(int argc, char** argv) {
  FILE* f = fopen(argv[1], "rb");
  if (!f || !fread(&red, sizeof red, 1, f)) return 1;
  fclose(f);
  int futuros = atoi(argv[2]), n_mundos = atoi(argv[3]), n_partidas = atoi(argv[4]);
  Azar azar_mundos;
  azar_mundos.estado = MEZCLA * (argc > 5 ? atoi(argv[5]) : 77);
  for (int i = 0; i < 20; i++) azar_mundos.crudo();
  // ---------- lo que se cuenta ----------
  double posiciones = 0, suma_escapa = 0;  // de las soluciones exactas
  int captura_mas_larga = 0;
  // de las situaciones sueltas: el error al calcular los turnos que faltan y cuántas son.
  // sin_uso no mide nada: sin él, el compilador coloca los datos de otra manera
  double suma_error = 0, sin_uso = 0, n_sueltas = 0;
  // [0, si mueve la presa; 1, si mueven ellas]: jugadas perfectas, turnos que se pierden, cuántas
  double perfectas[2] = {}, turnos_perdidos[2] = {}, n_jugadas[2] = {};
  // la red contra la presa perfecta: veces que caza, partidas, turnos y los que bastaban
  double red_caza = 0, partidas = 0, red_turnos = 0, red_minimo = 0;
  double directas_caza = 0, directas_turnos = 0;
  // la red huyendo de cazadoras perfectas: veces que la cazan, turnos y los que podía aguantar
  double huye_cazada = 0, huye_turnos = 0, huye_maximo = 0;
  auto empieza = std::chrono::steady_clock::now();
  for (int numero_mundo = 0; numero_mundo < n_mundos; numero_mundo++) {
    auto m = std::make_unique<Mundo>();
    do {
      genera(*m, azar_mundos);
    } while (m->N > MAX_SITIOS_EXAMEN);
    Exacto exacta(*m);
    posiciones += exacta.estados;
    suma_escapa += exacta.escapa;
    captura_mas_larga = maximo(captura_mas_larga, exacta.max_turnos);
#pragma omp parallel for schedule(dynamic, 1)                                                 \
    reduction(+ : suma_error, sin_uso, n_sueltas, red_caza, partidas, red_turnos, red_minimo, \
                  directas_caza, directas_turnos, huye_cazada, huye_turnos, huye_maximo)      \
    reduction(+ : perfectas[ : 2], turnos_perdidos[ : 2], n_jugadas[ : 2])
    for (int numero_partida = 0; numero_partida < n_partidas; numero_partida++) {
      static thread_local Busqueda* arbol = new Busqueda;
      static thread_local Traza* traza = new Traza;
      static thread_local Base* base = (Base*)aligned_alloc(64, sizeof(Base));
      prepara(red, *m, *base);
      Azar azar;
      azar.estado = (numero_mundo * 1000003ull + numero_partida * 7919ull + 1) * MEZCLA | 1;
      for (int i = 0; i < 20; i++) azar.crudo();
      // lo que el árbol pregunta en cada nodo: turnos que faltan y probabilidad de cada jugada
      auto evaluador = [&](const Estado& s, float politica[3][7]) {
        float turnos = adelante(red, *m, s, *traza, base);
        int cuerpos = s.tipo == 1 ? 3 : 1;
        for (int i = 0; i < cuerpos; i++)
          Busqueda::a_probabilidades(traza->preferencia[i], politica[i],
                                     m->n_vecinos[cuerpos == 3 ? s.cazadora[i] : s.presa]);
        return turnos;
      };

      // lo mismo que cazada(), escrito aquí para que el compilador lo meta donde se usa
      auto atrapada = [](const Estado& s) {
        return s.presa == s.cazadora[0] || s.presa == s.cazadora[1] || s.presa == s.cazadora[2];
      };
      // ---------- quienes juegan ----------
      // la red, imaginando, con quien le toque
      auto mueve_la_red = [&](Estado& s) {
        arbol->reinicia(*m, s);
        arbol->simula(*m, evaluador);
        for (int i = 1; i < futuros; i++)
          if (arbol->simula(*m, evaluador) < 0) break;
        int k = 0;  // el nodo por el que se va bajando; -1, el árbol ya no llega
        if (s.tipo == 1) {
          for (int i = 0; i < 3; i++) {
            int hijo = k >= 0 ? arbol->mas_visitado(k) : -1;
            if (hijo < 0) {  // no ha imaginado nada: la jugada que prefiere la red
              int mejor = 0;
              float* prob = arbol->politica[0][i];
              for (int j = 1; j < m->n_vecinos[s.cazadora[i]]; j++)
                if (prob[j] > prob[mejor]) mejor = j;
              s.cazadora[i] = m->vecinos[s.cazadora[i]][mejor];
              k = -1;
              continue;
            }
            k = hijo;
            s.cazadora[i] = arbol->a[hijo].cazadora[i];
          }
        } else
          s.presa = arbol->a[arbol->mas_visitado(0)].presa;
      };
      // la presa, a donde más aguanta; si empatan, al azar
      auto mueve_presa_perfecta = [&](Estado& s) {
        int mayor = -1, empatadas = 0, mejor = s.presa;
        for (int i = 0; i < m->n_vecinos[s.presa]; i++) {
          Estado e = s;
          e.presa = m->vecinos[s.presa][i];
          e.tipo = s.tipo == 0 ? 1 : 0;
          int aguanta = atrapada(e) ? 0 : exacta.turnos(e);
          if (aguanta > mayor) {
            mayor = aguanta;
            empatadas = 0;
          }
          if (aguanta == mayor && azar.entero(++empatadas) == 0) mejor = e.presa;
        }
        s.presa = mejor;
      };
      // las tres, a donde antes la cazan; si empatan, al azar
      auto mueve_cazadoras_perfectas = [&](Estado& s) {
        int menor = 999, empatadas = 0;
        Estado mejor = s;
        for (int i = 0; i < m->n_vecinos[s.cazadora[0]]; i++)
          for (int j = 0; j < m->n_vecinos[s.cazadora[1]]; j++)
            for (int k = 0; k < m->n_vecinos[s.cazadora[2]]; k++) {
              Estado e = s;
              e.cazadora[0] = m->vecinos[s.cazadora[0]][i];
              e.cazadora[1] = m->vecinos[s.cazadora[1]][j];
              e.cazadora[2] = m->vecinos[s.cazadora[2]][k];
              e.tipo = 2;
              int faltan = atrapada(e) ? 0 : exacta.turnos(e);
              if (faltan < menor) {
                menor = faltan;
                empatadas = 0;
              }
              if (faltan == menor && azar.entero(++empatadas) == 0) mejor = e;
            }
        mejor.tipo = s.tipo;
        s = mejor;
      };
      // cada una, por el camino más corto a la presa; si hay varios, uno al azar
      auto mueve_directas = [&](Estado& s) {
        for (int i = 0; i < 3; i++) {
          int menor = 999, empatadas = 0, mejor = 0;
          for (int j = 0; j < m->n_vecinos[s.cazadora[i]]; j++) {
            int dist = m->distancia[m->vecinos[s.cazadora[i]][j]][s.presa];
            if (dist < menor) {
              menor = dist;
              empatadas = 0;
            }
            if (dist == menor && azar.entero(++empatadas) == 0)
              mejor = m->vecinos[s.cazadora[i]][j];
          }
          s.cazadora[i] = mejor;
        }
      };

      // ---------- la salida: las tres al azar y la presa donde más aguanta ----------
      Estado salida;
      for (int i = 0; i < 3; i++) salida.cazadora[i] = azar.entero(m->N);
      salida.tipo = 0;
      {
        int mayor = -1, empatadas = 0;
        for (int p = 0; p < m->N; p++) {
          Estado e = salida;
          e.presa = p;
          int aguanta = exacta.turnos(e);
          if (aguanta > mayor) {
            mayor = aguanta;
            empatadas = 0;
          }
          if (aguanta == mayor && azar.entero(++empatadas) == 0) salida.presa = p;
        }
      }
      // ---------- aciertos en tres situaciones sueltas ----------
      for (int i = 0; i < 3; i++) {
        Estado s;
        do {
          for (int k = 0; k < 3; k++) s.cazadora[k] = azar.entero(m->N);
          s.presa = azar.entero(m->N);
          s.tipo = azar.entero(3);
        } while (atrapada(s));
        int antes = exacta.turnos(s);
        if (antes == 255) continue;
        mueve_la_red(s);
        Estado e = s;
        e.tipo = (s.tipo + 1) % 3;
        int despues = atrapada(e) ? 0 : exacta.turnos(e);
        int ellas = s.tipo == 1;
        // turnos que pierde con esa jugada quien mueve; 0, jugada perfecta
        float pierde = ellas ? despues - antes : antes - 1 - despues;
        double calcula = arbol->turnos();
        suma_error += fabs(calcula - antes);
        n_sueltas++;
        n_jugadas[ellas]++;
        perfectas[ellas] += pierde <= 0;
        turnos_perdidos[ellas] += despues == 255 ? 60 : pierde;
      }
      // ---------- tres partidas, con la misma salida ----------
      // suma a 'caza' un 1 si la cazan antes de LIMITE, y a 'turnos', los que ha durado
      auto juega = [&](int quienes, double& caza, double& turnos) {
        Estado s = salida;
        int n = 0;
        static thread_local Historia* historia = new Historia;
        historia->limpia();
        historia->mete(s);
        arbol->historia = historia;
        while (n < LIMITE) {
          if (s.tipo == 1) {
            quienes == RED_CONTRA_PRESA_PERFECTA        ? mueve_la_red(s)
            : quienes == DIRECTAS_CONTRA_PRESA_PERFECTA ? mueve_directas(s)
                                                        : mueve_cazadoras_perfectas(s);
          } else {
            n++;
            quienes == PERFECTAS_CONTRA_RED ? mueve_la_red(s) : mueve_presa_perfecta(s);
          }
          s.tipo = (s.tipo + 1) % 3;
          historia->mete(s);
          if (atrapada(s)) break;
        }
        arbol->historia = nullptr;
        if (atrapada(s)) {
          caza++;
          turnos += n;
        }
      };
      double caza = 0, turnos = 0;
      juega(RED_CONTRA_PRESA_PERFECTA, caza, turnos);
      red_caza += caza;
      red_turnos += turnos;
      if (caza) red_minimo += exacta.turnos(salida);
      partidas++;
      caza = turnos = 0;
      juega(DIRECTAS_CONTRA_PRESA_PERFECTA, caza, turnos);
      directas_caza += caza;
      directas_turnos += turnos;
      caza = turnos = 0;
      juega(PERFECTAS_CONTRA_RED, caza, turnos);
      huye_cazada += caza;
      huye_turnos += turnos;
      huye_maximo += exacta.turnos(salida);
    }
  }
  printf(
      "%s sims %d | %d mapas, %.0fM posiciones exactas, captura mas larga %d, escapa siempre "
      "%.6f\n",
      argv[1], futuros, n_mundos, posiciones / 1e6, captura_mas_larga, suma_escapa / n_mundos);
  printf(
      "  tiempo que calcula vs real: error medio %.2f turnos | jugada perfecta: presa %.1f%% "
      "(pierde %.2f) cazadoras %.1f%% (pierde %.2f)\n",
      suma_error / n_sueltas, 100 * perfectas[0] / n_jugadas[0], turnos_perdidos[0] / n_jugadas[0],
      100 * perfectas[1] / n_jugadas[1], turnos_perdidos[1] / n_jugadas[1]);
  printf(
      "  contra presa PERFECTA: caza %.1f%% en %.1f turnos (perfecto %.1f) | perseguidoras "
      "tontas cazan %.1f%% | huyendo de cazadoras PERFECTAS aguanta %.1f de %.1f\n  %.0fs\n",
      100 * red_caza / partidas, red_turnos / fmax(red_caza, 1), red_minimo / fmax(red_caza, 1),
      100 * directas_caza / partidas, huye_turnos / fmax(huye_cazada, 1), huye_maximo / partidas,
      std::chrono::duration<double>(std::chrono::steady_clock::now() - empieza).count());
}
