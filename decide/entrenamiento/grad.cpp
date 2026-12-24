// Comprueba aprende() número a número, con una red al azar: en cada bloque, el de derivada más
// grande. Imprime la que sale de moverlo un poco (num) y la escrita a mano (ana).
//   ./grad
// Las de la política no salen clavadas: aprende() añade a la derivada un pequeño castigo a las
// preferencias extremas que no está en la pérdida.
#define ENTRENA
#include "arbol.h"
#include <cstdio>
#include <random>
#include "mundos.h"
static Red R, gradiente;
static Mundo m;
static Traza t;
int main() {
  Azar azar;
  std::mt19937 generador(3);
  std::normal_distribution<float> normal;
  float* pesos = (float*)&R;
  for (int i = 0; i < NPAR; i++) pesos[i] = normal(generador) * .12f;
  R.c2 = 4;
  genera(m, azar);
  printf("N=%d NPAR=%d\n", m.N, NPAR);
  for (int tipo = 0; tipo < 3; tipo++) {
    Estado s{{5, 40, 77}, 33, (u8)tipo};
    float politica[21] = {};  // la que se quiere: las jugadas impares, el triple que las pares
    for (int i = 0; i < 3; i++) {
      int jugadas = m.n_vecinos[tipo == 1 ? s.cazadora[i] : s.presa];
      for (int j = 0; j < jugadas; j++) politica[i * 7 + j] = 1.f / jugadas * (j % 2 ? 1.5f : .5f);
      float suma = 0;
      for (int j = 0; j < jugadas; j++) suma += politica[i * 7 + j];
      for (int j = 0; j < jugadas; j++) politica[i * 7 + j] /= suma;
    }
    memset(&gradiente, 0, sizeof gradiente);
    Perdida perdida;
    aprende(R, m, s, politica, 30, 1, 1, t, gradiente, perdida);
    auto pide_perdida = [&] {
      Perdida esta;
      static Red otro;  // su derivada, que no se mira
      aprende(R, m, s, politica, 30, 1, 1, t, otro, esta);
      return esta.valor + esta.politica;
    };
    struct {
      const char* nombre;  // el nombre corto; el largo está en cerebro.h
      float* donde;
      int n;
    } bloques[] = {{"eA", R.tabla_presa[0], N_DIST * D1},
                   {"eM", R.tabla_carrera[0][0], 192 * D1},
                   {"e1", R.tabla_forma[0], 64 * D1},
                   {"W2", R.W2[0], D1 * D2},
                   {"Wg", R.Wg[0], D2 * DG},
                   {"W3", R.W3[0], D2 * D2},
                   {"Ug", R.Ug[0], DG * D2},
                   {"b3", R.b3, D2},
                   {"V1", R.V1[0], 4 * D2 * DV},
                   {"V2", R.V2, DV},
                   {"Q", R.W_tiron[0][0], 2 * D2 * CANALES},
                   {"kap", R.tiron_destino[0][0], 2 * N_DIST * CANALES},
                   {"gat", R.tiron_relevo[0], 8 * CANALES},
                   {"own", R.tiron_propio[0], N_DIST * CANALES},
                   {"loc", R.W_destino[0], 2 * D2},
                   {"quieta", R.quieta, 3}};
    for (auto& bloque : bloques) {
      float* d_bloque = (float*)&gradiente + (bloque.donde - pesos);
      int mayor = 0;
      for (int i = 0; i < bloque.n; i++)
        if (fabsf(d_bloque[i]) > fabsf(d_bloque[mayor])) mayor = i;
      if (d_bloque[mayor] == 0) continue;
      float original = bloque.donde[mayor], paso = 3e-3;
      bloque.donde[mayor] = original + paso;
      double mas = pide_perdida();
      bloque.donde[mayor] = original - paso;
      double menos = pide_perdida();
      bloque.donde[mayor] = original;
      printf("%d %-6s num %9.4f ana %9.4f\n", tipo, bloque.nombre, (mas - menos) / (2 * paso),
             d_bloque[mayor]);
    }
  }
}
