// Doce mundos del mismo generador con el que se entrenó. ./mundos_muestra semilla cuantos
#include "cerebro.h"
#include <cstdio>
#include <cstdlib>
#include "mundos.h"
int main(int ac, char **av) {
  Azar z;
  z.s = 0x9E3779B97F4A7C15ull * atoi(av[1]);
  for (int i = 0; i < 20; i++) z.n();
  int n = atoi(av[2]);
  static Mundo m;
  for (int q = 0; q < n; q++) {
    genera(m, z);
    printf("%d %d ", m.W, m.H);
    for (int i = 0; i < m.W * m.H; i++) putchar(m.libre[i] ? '1' : '0');
    puts("");
  }
}
