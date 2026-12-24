// Pasa lo aprendido por la red sin medidas del conjunto a la que sí las tiene (ver N_MEDIDAS en
// redg.h). Los números de las entradas nuevas empiezan pequeños y al azar.
//   ./injerta vieja.bin nueva.bin
// Los dos ficheros son entrenamientos de entrenag.cpp, y con el nuevo se puede seguir entrenando.
// Se coge la media móvil, la que juega; los momentos de Adam y las cuentas empiezan de cero.
#include "redg.h"
#include <cstddef>
#include <cstring>
#include <cstdio>
#include <cmath>
#include <random>
// Como RedG, pero con N_MEDIDAS filas menos en Wg y en V1. tablas: todo lo que va antes de Wg;
// resto: de c1 en adelante
struct alignas(64) Vieja {
  float tablas[(offsetof(RedG, Wg)) / 4];
  float Wg[2 * D2][DG], bg[4][DG], W3[D2][D2], Ug[DG][D2], b3[D2], V1[7 * D2][DV];
  float resto[(sizeof(RedG) - offsetof(RedG, c1)) / 4];
};
static Vieja vieja;
static RedG red;
int main(int argumentos, char** argv) {
  if (argumentos != 3) return fputs("uso: ./injerta vieja.bin nueva.bin\n", stderr), 1;
  FILE* f = fopen(argv[1], "rb");
  if (!f) return perror(argv[1]), 1;
  fseek(f, 0, SEEK_END);
  long bytes = ftell(f);
  rewind(f);
  printf("vieja %zu bytes, fichero %ld\n", sizeof vieja, bytes);
  if ((bytes - 32) % sizeof vieja)
    return fputs("no encaja\n", stderr), 1;  // 32: las cuatro cuentas del final
  if (!fread(&vieja, sizeof vieja, 1, f)) return fputs("no se puede leer\n", stderr), 1;
  fclose(f);
  std::mt19937 generador(7);
  std::normal_distribution<float> normal;
  memcpy(&red, vieja.tablas, sizeof vieja.tablas);
  memcpy(red.Wg, vieja.Wg, sizeof vieja.Wg);
  memcpy(red.bg, vieja.bg, sizeof vieja.bg);
  memcpy(red.W3, vieja.W3, sizeof vieja.W3);
  memcpy(red.Ug, vieja.Ug, sizeof vieja.Ug);
  memcpy(red.b3, vieja.b3, sizeof vieja.b3);
  memcpy(red.V1, vieja.V1, sizeof vieja.V1);
  memcpy(red.c1, vieja.resto, sizeof vieja.resto);
  for (int i = 0; i < N_MEDIDAS; i++) {
    for (float& x : red.Wg[2 * D2 + i]) x = normal(generador) * .02f;
    for (float& x : red.V1[7 * D2 + i]) x = normal(generador) * .05f;
  }
  // como lo guarda entrenag.cpp: la media, la red, los dos momentos y las cuentas
  f = fopen(argv[2], "wb");
  if (!f) return perror(argv[2]), 1;
  static RedG ceros;
  double cuentas[4] = {};
  fwrite(&red, sizeof red, 1, f);
  fwrite(&red, sizeof red, 1, f);
  fwrite(&ceros, sizeof ceros, 1, f);
  fwrite(&ceros, sizeof ceros, 1, f);
  fwrite(cuentas, 32, 1, f);
  fclose(f);
}
