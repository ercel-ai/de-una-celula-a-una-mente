// Prueba valores de las dos constantes de la búsqueda, ESCALA y EXPLORA (ver arbol.h), en un mundo
// resuelto: cuántas jugadas son perfectas y cuánto se equivoca al calcular los turnos.
//   ./afina pesos futuros sin_uso situaciones [semilla]     (se compila con -DAFINA)
#include "arbol.h"
#include "exacto2.h"
#include <memory>
#include <cmath>
#include <chrono>
#include "mundos.h"
static Red red;
typedef Arbol<120000, 20000> Busqueda;
int main(int argc, char** argv) {
  FILE* f = fopen(argv[1], "rb");
  if (!f || !fread(&red, sizeof red, 1, f)) return 1;
  fclose(f);
  int futuros = atoi(argv[2]), sin_uso = atoi(argv[3]), n_situaciones = atoi(argv[4]);
  Azar azar_mundo;
  azar_mundo.estado = MEZCLA * (argc > 5 ? atoi(argv[5]) : 77);
  for (int i = 0; i < 20; i++) azar_mundo.crudo();
  auto m = std::make_unique<Mundo>();
  do {
    genera(*m, azar_mundo);
  } while (m->N > 150);
  Exacto exacta(*m);
  // situaciones al azar en las que faltan al menos cuatro turnos; dos de cada tres, de ellas
  vector<Estado> situaciones;
  Azar azar;
  azar.estado = 12345;
  for (int i = 0; i < 20; i++) azar.crudo();
  while ((int)situaciones.size() < n_situaciones) {
    Estado s;
    for (int k = 0; k < 3; k++) s.cazadora[k] = azar.entero(m->N);
    s.presa = azar.entero(m->N);
    s.tipo = azar.entero(3) ? 1 : 0;
    if (s.presa == s.cazadora[0] || s.presa == s.cazadora[1] || s.presa == s.cazadora[2]) continue;
    if (exacta.turnos(s) < 4) continue;
    situaciones.push_back(s);
  }
  for (float escala : {1.5f, 3.f, 5.f})
    for (float explora : {.6f, 1.3f, 2.5f}) {
      ESCALA = escala;
      EXPLORA = explora;
      // [0, si mueve la presa; 1, si mueven ellas]: perfectas, turnos que se pierden y cuántas
      double perfectas[2] = {}, turnos_perdidos[2] = {}, n_jugadas[2] = {}, suma_error = 0;
      double empieza = omp_get_wtime();
#pragma omp parallel for schedule(dynamic, 8) \
    reduction(+ : perfectas[ : 2], turnos_perdidos[ : 2], n_jugadas[ : 2], suma_error)
      for (int i = 0; i < n_situaciones; i++) {
        static thread_local Busqueda* arbol = new Busqueda;
        static thread_local Traza* traza = new Traza;
        static thread_local Base* base = (Base*)aligned_alloc(64, sizeof(Base));
        prepara(red, *m, *base);
        Estado s = situaciones[i];
        auto evaluador = [&](const Estado& s, float politica[3][7]) {
          float turnos = adelante(red, *m, s, *traza, base);
          int cuerpos = s.tipo == 1 ? 3 : 1;
          for (int i = 0; i < cuerpos; i++)
            Busqueda::a_probabilidades(traza->preferencia[i], politica[i],
                                       m->n_vecinos[cuerpos == 3 ? s.cazadora[i] : s.presa]);
          return turnos;
        };
        arbol->reinicia(*m, s);
        for (int i = 0; i < futuros; i++)
          if (arbol->simula(*m, evaluador) < 0) break;
        // la jugada más visitada; k: el nodo por el que se va bajando, -1 si no llega
        int k = 0, antes = exacta.turnos(s);
        if (s.tipo == 1) {
          for (int i = 0; i < 3; i++) {
            int hijo = k >= 0 && arbol->a[k].h0 >= 0 ? arbol->mas_visitado(k) : -1;
            if (hijo < 0) {  // no ha imaginado nada: la que prefiere la red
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
        int ellas = s.tipo == 1;
        s.tipo = (s.tipo + 1) % 3;
        bool atrapada =
            s.presa == s.cazadora[0] || s.presa == s.cazadora[1] || s.presa == s.cazadora[2];
        int despues = atrapada ? 0 : exacta.turnos(s);
        // turnos que pierde con esa jugada quien mueve; 0, jugada perfecta
        float pierde = ellas ? despues - antes : antes - 1 - despues;
        n_jugadas[ellas]++;
        perfectas[ellas] += pierde <= 0;
        turnos_perdidos[ellas] += pierde;
        suma_error += fabs(arbol->turnos() - antes);
      }
      printf(
          "sims %d ESC %.1f cp %.1f | presa %.1f%% (%.2f) cazadoras %.1f%% (%.2f) err %.2f %.0fs\n",
          futuros, escala, explora, 100 * perfectas[0] / n_jugadas[0],
          turnos_perdidos[0] / n_jugadas[0], 100 * perfectas[1] / n_jugadas[1],
          turnos_perdidos[1] / n_jugadas[1], suma_error / n_situaciones, omp_get_wtime() - empieza);
      fflush(stdout);
    }
}
