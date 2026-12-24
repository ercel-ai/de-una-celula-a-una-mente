// Comprueba, bloque a bloque, la derivada escrita a mano de aprende() contra diferencias finitas.
//   ./grad2 pesos.bin
// En cada bloque de números de la red: 24 situaciones y, en cada una, una dirección al azar. Se
// compara la derivada en esa dirección con lo que cambia la pérdida si se avanza por ella.
// Con 32 bits solo sirve con una red al azar; con la entrenada, gradiente.py lo pasa a 64 y quita
// el pequeño castigo a las preferencias extremas, que está en la derivada y no en la pérdida.
#define ENTRENA
#include "arbol.h"
#include <cstdio>
#include <random>
#include <cmath>
#include <vector>
#include <cstring>
#include "mundos.h"
static Red R, gradiente;
static Mundo m;
static Traza t;
int main(int argc, char** argv) {
  FILE* f = fopen(argv[1], "rb");
  fread(&R, sizeof R, 1, f);
  fclose(f);
  Azar azar;
  azar.estado = 12345678912345ull;
  for (int i = 0; i < 20; i++) azar.crudo();
  std::mt19937 generador(3);
  std::normal_distribution<float> normal;
  float* pesos = (float*)&R;
  struct {
    const char* nombre;  // el nombre corto; el largo está en cerebro.h
    float* donde;
    int n;
  } bloques[] = {{"eS", R.tabla_terreno[0], N_DIST * D1},
                 {"eA", R.tabla_presa[0], N_DIST * D1},
                 {"eB", R.tabla_cazadora[0][0], 3 * N_DIST * D1},
                 {"eM", R.tabla_carrera[0][0], 192 * D1},
                 {"e1", R.tabla_forma[0], 64 * D1},
                 {"e2", R.tabla_dos_pasos[0], 20 * D1},
                 {"e3", R.tabla_lejania[0], 32 * D1},
                 {"eT", R.tabla_tipo[0], 3 * D1},
                 {"W2", R.W2[0], D1 * D2},
                 {"b2", R.b2, D2},
                 {"Wg", R.Wg[0], D2 * DG},
                 {"bg", R.bg[0], 3 * DG},
                 {"W3", R.W3[0], D2 * D2},
                 {"Ug", R.Ug[0], DG * D2},
                 {"b3", R.b3, D2},
                 {"V1", R.V1[0], 4 * D2 * DV},
                 {"c1", R.c1[0], 3 * DV},
                 {"V2", R.V2, DV},
                 {"Q", R.W_tiron[0][0], 2 * D2 * CANALES},
                 {"kap", R.tiron_destino[0][0], 2 * N_DIST * CANALES},
                 {"gat", R.tiron_relevo[0], 8 * CANALES},
                 {"own", R.tiron_propio[0], N_DIST * CANALES},
                 {"loc", R.W_destino[0], 2 * D2},
                 {"quieta", R.quieta, 3}};
  genera(m, azar);
  for (auto& bloque : bloques) {
    double suma_producto = 0, suma_numerica2 = 0, suma_analitica2 = 0, mayor = 0;
    for (int i = 0; i < bloque.n; i++) mayor = fmax(mayor, fabsf(bloque.donde[i]));
    for (int vez = 0; vez < 24; vez++) {
      Estado s;
      for (int i = 0; i < 3; i++) s.cazadora[i] = azar.entero(m.N);
      s.presa = azar.entero(m.N);
      s.tipo = vez % 3;
      float politica[21] = {};  // la que se quiere, al azar
      for (int i = 0; i < 3; i++) {
        int jugadas = m.n_vecinos[s.tipo == 1 ? s.cazadora[i] : s.presa];
        float suma = 0;
        for (int j = 0; j < jugadas; j++) suma += politica[i * 7 + j] = azar.uniforme() + .05f;
        for (int j = 0; j < jugadas; j++) politica[i * 7 + j] /= suma;
      }
      // La pérdida, y su derivada en 'donde'. Los turnos que se quieren quedan algo por encima de
      // los que dice la red, y se fijan al calcular la derivada
      auto pide_perdida = [&](Red& donde) {
        Perdida perdida;
        adelante(R, m, s, t);
        float turnos = (t.o + .6f + 1) * (t.o + .6f + 1) - 1;
        static float turnos_fijos;
        if (&donde == &gradiente) turnos_fijos = turnos;
        aprende(R, m, s, politica, turnos_fijos, 1, 1, t, donde, perdida);
        return perdida.valor + perdida.politica;
      };
      memset(&gradiente, 0, sizeof gradiente);
      pide_perdida(gradiente);
      static Red otro;  // las derivadas de las pérdidas movidas, que no se miran
      std::vector<float> direccion(bloque.n), original(bloque.donde, bloque.donde + bloque.n);
      double analitica = 0;
      float* d_bloque = (float*)&gradiente + (bloque.donde - pesos);
      for (int i = 0; i < bloque.n; i++) {
        direccion[i] = normal(generador);
        analitica += (double)direccion[i] * d_bloque[i];
      }
      float paso = 2e-4f;
      for (int i = 0; i < bloque.n; i++) bloque.donde[i] = original[i] + paso * direccion[i];
      double mas = pide_perdida(otro);
      for (int i = 0; i < bloque.n; i++) bloque.donde[i] = original[i] - paso * direccion[i];
      double menos = pide_perdida(otro);
      for (int i = 0; i < bloque.n; i++) bloque.donde[i] = original[i];
      double numerica = (mas - menos) / (2 * paso);
      suma_producto += numerica * analitica;
      suma_numerica2 += numerica * numerica;
      suma_analitica2 += analitica * analitica;
    }
    // 1 y 1 si las dos derivadas son la misma
    printf("%-6s coseno %.4f razon %.4f  max|w| %.2f\n", bloque.nombre,
           suma_producto / sqrt(suma_numerica2 * suma_analitica2 + 1e-20),
           sqrt(suma_analitica2 / (suma_numerica2 + 1e-20)), mayor);
  }
}
