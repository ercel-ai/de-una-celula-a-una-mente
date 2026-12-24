// ¿Bastan dos cazadoras tan rápidas como la presa? Resuelve mapas al azar, posición a posición.
//   ./dos ancho alto densidad largo_minimo largo_maximo cuantos    (los de genera(), en mapa.h)
#include "mapa.h"
#include <cstdio>
#include <cstdlib>
int main(int argc, char** argv) {
  int ancho = atoi(argv[1]), alto = atoi(argv[2]);
  double densidad = atof(argv[3]);
  int largo_minimo = atoi(argv[4]), largo_maximo = atoi(argv[5]);
  int cuantos = atoi(argv[6]);
  std::mt19937 generador(7);
  for (int numero_mapa = 0; numero_mapa < cuantos; numero_mapa++) {
    Mapa m = genera(generador, ancho, alto, densidad, largo_minimo, largo_maximo);
    int N = m.N;
    // cazadoras en x e y, presa en p
    auto indice = [&](int x, int y, int p) { return ((size_t)x * N + y) * N + p; };
    // turnos hasta la captura si le toca a la presa y si les toca a ellas; 255, nunca
    vector<uint8_t> turnos_mueve_presa((size_t)N * N * N, 255),
        turnos_mueven_ellas((size_t)N * N * N, 255);
    for (int x = 0; x < N; x++)
      for (int y = 0; y < N; y++) {
        turnos_mueve_presa[indice(x, y, x)] = turnos_mueve_presa[indice(x, y, y)] = 0;
      }
    int turno;  // movimientos de ellas que faltan; en cada vuelta, uno más
    for (turno = 1; turno < 250; turno++) {
      size_t cambios = 0;
#pragma omp parallel for reduction(+ : cambios)
      for (int x = 0; x < N; x++)
        for (int y = 0; y < N; y++)
          for (int p = 0; p < N; p++)
            if (turnos_mueven_ellas[indice(x, y, p)] == 255) {
              bool gana = false;  // les basta con una jugada
              for (int i = 0; i < m.n_vecinos[x] && !gana; i++)
                for (int j = 0; j < m.n_vecinos[y] && !gana; j++)
                  gana = turnos_mueve_presa[indice(m.vecinos[x][i], m.vecinos[y][j], p)] < turno;
              if (gana) turnos_mueven_ellas[indice(x, y, p)] = turno;
            }
#pragma omp parallel for reduction(+ : cambios)
      for (int x = 0; x < N; x++)
        for (int y = 0; y < N; y++)
          for (int p = 0; p < N; p++)
            if (turnos_mueve_presa[indice(x, y, p)] == 255) {
              bool pierde = true;  // si pierde con todas las suyas
              for (int i = 0; i < m.n_vecinos[p] && pierde; i++)
                pierde = turnos_mueven_ellas[indice(x, y, m.vecinos[p][i])] <= turno;
              if (pierde) {
                turnos_mueve_presa[indice(x, y, p)] = turno;
                cambios++;
              }
            }
      if (!cambios) break;
    }
    double nunca = 0, suma = 0, con_captura = 0;
    for (auto turnos : turnos_mueve_presa) {
      if (turnos == 255)
        nunca++;
      else {
        suma += turnos;
        con_captura++;
      }
    }
    printf("2 cazadoras N=%d max=%d inf=%.3f media finita %.1f\n", N, turno - 1,
           nunca / turnos_mueve_presa.size(), suma / con_captura);
  }
}
