// Mundos de ejemplo, del mismo generador con el que se entrenó. Uno por línea: ancho, alto y las
// celdas seguidas (1, suelo; 0, hueco)
//   ./mundos_muestra semilla cuantos
#include "cerebro.h"
#include <cstdio>
#include <cstdlib>
#include "mundos.h"
int main(int argc, char** argv) {
  Azar azar;
  azar.estado = MEZCLA * atoi(argv[1]);
  for (int i = 0; i < 20; i++) azar.crudo();
  int cuantos = atoi(argv[2]);
  static Mundo m;
  for (int numero_mundo = 0; numero_mundo < cuantos; numero_mundo++) {
    genera(m, azar);
    printf("%d %d ", m.ancho, m.alto);
    for (int i = 0; i < m.ancho * m.alto; i++) putchar(m.libre[i] ? '1' : '0');
    puts("");
  }
}
