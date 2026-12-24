// Duelo en muchos mundos: cuánto caza la red a tres presas distintas, en 45 segundos como mucho.
//   ./duelo pesos futuros mundos [semilla]
// Las presas: la propia red, imaginando; quien huye al sitio al que las tres tardan más en llegar,
// y quien huye al sitio al que llega con más ventaja sobre ellas.
// Variable de entorno SINHIS: la búsqueda no sabe qué situaciones se han repetido.
#include "arbol.h"
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <memory>
#include <vector>
#include <algorithm>
#include "mundos.h"
static Red red;
typedef Arbol<60000, 9000> Busqueda;
// Quién hace de presa
enum { LA_MISMA_RED, HUYE_LEJOS, HUYE_CON_VENTAJA };
int main(int argc, char** argv) {
  FILE* f = fopen(argv[1], "rb");
  if (!f || !fread(&red, sizeof red, 1, f)) return 1;
  fclose(f);
  int futuros = atoi(argv[2]), n_mundos = atoi(argv[3]);
  u64 semilla = argc > 4 ? atoi(argv[4]) : 1;
  const int TOPE = 225;        // turnos; a cinco por segundo, 45 segundos
  std::vector<int> turnos[3];  // [presa][mundo]: los que tarda en cazar; 999, no la caza
  for (auto& lista : turnos) lista.resize(n_mundos);
#pragma omp parallel for schedule(dynamic, 1) collapse(2)
  for (int numero_mundo = 0; numero_mundo < n_mundos; numero_mundo++)
    for (int modo = 0; modo < 3; modo++) {
      static thread_local Busqueda* arbol = new Busqueda;
      static thread_local Traza* traza = new Traza;
      static thread_local Base* base = (Base*)aligned_alloc(64, sizeof(Base));
      auto m = std::make_unique<Mundo>();
      Azar azar;
      azar.estado = (semilla * 1000003 + numero_mundo) * MEZCLA | 1;
      for (int i = 0; i < 20; i++) azar.crudo();
      genera(*m, azar);
      prepara(red, *m, *base);
      auto evaluador = [&](const Estado& s, float politica[3][7]) {
        float calcula = adelante(red, *m, s, *traza, base);
        int cuerpos = s.tipo == 1 ? 3 : 1;
        for (int i = 0; i < cuerpos; i++)
          Busqueda::a_probabilidades(traza->preferencia[i], politica[i],
                                     m->n_vecinos[cuerpos == 3 ? s.cazadora[i] : s.presa]);
        return calcula;
      };
      // ---------- la salida: las tres juntas y la presa en el sitio más lejano ----------
      Estado s;
      int salida = azar.entero(m->N);
      s.cazadora[0] = salida;
      s.cazadora[1] = m->vecinos[salida][azar.entero(m->n_vecinos[salida])];
      s.cazadora[2] = m->vecinos[salida][azar.entero(m->n_vecinos[salida])];
      int lejos = 0;
      for (int i = 0; i < m->N; i++)
        if (m->distancia[salida][i] > m->distancia[salida][lejos]) lejos = i;
      s.presa = lejos;
      s.tipo = 0;
      int n = 0;  // turnos
      static thread_local Historia* historia = new Historia;
      historia->limpia();
      historia->mete(s);
      arbol->historia = getenv("SINHIS") ? nullptr : historia;
      auto atrapada = [&] {
        return s.presa == s.cazadora[0] || s.presa == s.cazadora[1] || s.presa == s.cazadora[2];
      };
      while (n < TOPE && !atrapada()) {
        if (s.tipo != 1 && modo != LA_MISMA_RED) {
          // ---------- una presa sin red: elige un sitio y da un paso hacia él ----------
          int destino = 0, mayor = -999;
          for (int i = 0; i < m->N; i++) {
            // turnos de la presa hasta que llega alguna: ellas mueven uno de cada dos
            int tardan = std::min({m->distancia[s.cazadora[0]][i], m->distancia[s.cazadora[1]][i],
                                   m->distancia[s.cazadora[2]][i]}) *
                         2;
            int puntos = modo == HUYE_LEJOS ? tardan : tardan - m->distancia[s.presa][i];
            if (puntos > mayor) {
              mayor = puntos;
              destino = i;
            }
          }
          int paso = s.presa, menor = 999;
          for (int j = 0; j < m->n_vecinos[s.presa]; j++) {
            int vecino = m->vecinos[s.presa][j];
            int peligro =
                (vecino == s.cazadora[0] || vecino == s.cazadora[1] || vecino == s.cazadora[2])
                    ? 500
                    : 0;
            if (m->distancia[destino][vecino] + peligro < menor) {
              menor = m->distancia[destino][vecino] + peligro;
              paso = vecino;
            }
          }
          s.presa = paso;
          n++;
        } else {
          // ---------- la red, imaginando ----------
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
          } else {
            s.presa = arbol->a[arbol->mas_visitado(0)].presa;
            n++;
          }
        }
        s.tipo = (s.tipo + 1) % 3;
        historia->mete(s);
      }
      turnos[modo][numero_mundo] = atrapada() ? n : 999;
    }
  const char* nombre[3] = {"contra si misma", "huye al mas lejano", "huye al mas a mano"};
  for (int modo = 0; modo < 3; modo++) {
    auto lista = turnos[modo];
    std::sort(lista.begin(), lista.end());
    int cazadas = 0;
    double suma = 0;
    for (int n : lista)
      if (n < 999) {
        cazadas++;
        suma += n;
      }
    printf("  %-20s caza %5.1f%%  media %5.1f turnos  mediana %d  p90 %d\n", nombre[modo],
           100. * cazadas / n_mundos, suma / fmax(cazadas, 1), lista[n_mundos / 2],
           lista[n_mundos * 9 / 10]);
  }
}
