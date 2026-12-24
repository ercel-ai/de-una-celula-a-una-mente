// Cómo son los futuros que enseña la página: cuántos acaban en captura, cuánto duran y cuánto
// se mueven en ellos las cazadoras. Usa el mismo motor.cpp que se compila a WebAssembly.
//   ./suenos pesos mundos futuros     (no reparte trabajo entre hilos: se compila sin -fopenmp)
//   futuros: los que imagina antes de enseñar treinta en cada mundo
#include <cstdio>
#include <cstdlib>
#include <cstring>
#define NATIVO
#include "motor.cpp"
#include "mundos.h"
int main(int argc, char** argv) {
  FILE* f = fopen(argv[1], "rb");
  if (!f || !fread(&pesos_red, sizeof pesos_red, 1, f)) return 1;
  int n_mundos = atoi(argv[2]), n_futuros = atoi(argv[3]);
  // turnos que la red calcula que faltan: al empezar el futuro, a los 20 turnos y a los 40
  float faltan_0 = 0, faltan_20 = 0, faltan_40 = 0, evaluaciones = 0;
  static Mundo nuevo;
  Azar azar_mundos;
  azar_mundos.estado = 991 * MEZCLA | 1;
  for (int i = 0; i < 20; i++) azar_mundos.crudo();
  semilla(5);
  // los futuros que acaban en captura, todos los vistos y lo que duran, sumado, los primeros
  float capturas = 0, n_vistos = 0, turnos_captura = 0;
  float movidas = 0, posibles = 0;  // pasos de las tres que cambian de sitio, y todos
  float alejadas = 0;               // pasos de la salida al sitio en el que están a los 20 turnos
  for (int numero_mundo = 0; numero_mundo < n_mundos; numero_mundo++) {
    genera(nuevo, azar_mundos);
    mapa = nuevo;
    prepara(pesos_red, mapa, base);
    olvida();
    // las tres juntas y la presa en el sitio más lejano
    int cazadora = azar_mundos.entero(mapa.N), presa = 0;
    for (int i = 0; i < mapa.N; i++)
      if (mapa.distancia[cazadora][i] > mapa.distancia[cazadora][presa]) presa = i;
    pon(cazadora, mapa.vecinos[cazadora][azar_mundos.entero(mapa.n_vecinos[cazadora])],
        mapa.vecinos[cazadora][azar_mundos.entero(mapa.n_vecinos[cazadora])], presa, 0);
    piensa(n_futuros);
    for (int i = 0; i < 30; i++) {
      evaluaciones -= n_pasadas;
      int n = suenya(56, .55);  // turnos que dura
      evaluaciones += n_pasadas;
      {
        // turnos que la red calcula que faltan en el turno j del futuro
        auto faltan = [&](int j) {
          Estado s;
          for (int b = 0; b < 3; b++) s.cazadora[b] = futuro[j * 4 + b];
          s.presa = futuro[j * 4 + 3];
          s.tipo = 0;
          if (cazada(s)) return 0.f;
          static Traza traza_aparte;
          return adelante(pesos_red, mapa, s, traza_aparte, &base);
        };
        faltan_0 += faltan(0);
        faltan_20 += faltan(n < 20 ? n : 20);
        faltan_40 += faltan(n < 40 ? n : 40);
      }
      n_vistos++;
      capturas += salida[0];
      if (salida[0]) turnos_captura += n;
      for (int j = 0; j < n; j++)
        for (int b = 0; b < 3; b++) {
          posibles++;
          movidas += futuro[j * 4 + b] != futuro[j * 4 + 4 + b];
        }
      int hasta = n < 20 ? n : 20;
      for (int b = 0; b < 3; b++) alejadas += mapa.distancia[futuro[b]][futuro[hasta * 4 + b]];
    }
  }
  // 200 y no 100: las cazadoras solo mueven uno de cada dos turnos
  printf(
      "%s: captura %.0f%% en %.1f turnos | se mueven %.0f%% de lo posible | se alejan %.1f "
      "casillas en 20 turnos | le quedan %.1f, a los 20 %.1f, a los 40 %.1f | %.0f evaluaciones\n",
      argv[1], 100 * capturas / n_vistos, turnos_captura / fmaximo(capturas, 1),
      200 * movidas / posibles, alejadas / n_vistos / 3, faltan_0 / n_vistos, faltan_20 / n_vistos,
      faltan_40 / n_vistos, evaluaciones / n_vistos);
}
