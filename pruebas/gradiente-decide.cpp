// ¿Están bien las derivadas escritas a mano de la red que caza?
//
// En coma flotante de 32 bits el error de redondeo tapa las derivadas pequeñas. Por eso la prueba
// compila la misma cerebro.h pasada a 64 bits (ver gradientes.test.mjs) y compara, bloque a bloque,
// la derivada de aprende() con la que sale de mover los números de verdad (diferencias centrales).
// La pérdida incluye el pequeño castigo a las preferencias extremas, que aprende() suma al
// gradiente pero no a la pérdida que imprime.
#define ENTRENA
#include <cmath>
#include <cstdio>
#include <cstring>
#include <random>
#include <vector>
#include "cerebro.h"
#include "mundos.h"
static Red R, gradiente, otro;  // otro: las derivadas de las pérdidas movidas, que no se miran
static Mundo m;
static Traza t;

int main(int argc, char** argv) {
  std::mt19937 generador(3);
  std::normal_distribution<double> normal;
  double* pesos = (double*)&R;
  if (argc > 1) {  // unos pesos entrenados
    static float entrenados[NPAR];
    FILE* f = fopen(argv[1], "rb");
    if (!f || fread(entrenados, 4, NPAR, f) != NPAR) return 2;
    for (int i = 0; i < NPAR; i++) pesos[i] = entrenados[i];
  } else {  // o unos al azar
    for (int i = 0; i < NPAR; i++) pesos[i] = normal(generador) * .12;
    R.c2 = 4;
  }
  Azar azar;
  genera(m, azar);
  struct Bloque {
    const char* nombre;  // el nombre corto; el largo está en cerebro.h
    double* donde;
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
  for (auto& bloque : bloques) {
    double suma_numerica2 = 0, suma_analitica2 = 0, suma_producto = 0;
    for (int vez = 0; vez < 48; vez++) {
      Estado s;
      for (int i = 0; i < 3; i++) s.cazadora[i] = azar.entero(m.N);
      s.presa = azar.entero(m.N);
      s.tipo = vez % 3;
      int cuerpos = s.tipo == 1 ? 3 : 1;
      double politica[21] = {};  // la que se quiere, al azar
      for (int i = 0; i < cuerpos; i++) {
        int jugadas = m.n_vecinos[cuerpos == 3 ? s.cazadora[i] : s.presa];
        double suma = 0;
        for (int j = 0; j < jugadas; j++) suma += politica[i * 7 + j] = azar.uniforme() + .05;
        for (int j = 0; j < jugadas; j++) politica[i * 7 + j] /= suma;
      }
      adelante(R, m, s, t);
      double turnos = pow(t.o + .6 + 1, 2) - 1;  // los que se quieren: algo más de los que dice
      auto pide_perdida = [&] {
        Perdida perdida;
        aprende(R, m, s, politica, turnos, 1, 1, t, otro, perdida);
        double total = perdida.valor + perdida.politica;
        for (int i = 0; i < cuerpos; i++) {
          int jugadas = m.n_vecinos[cuerpos == 3 ? s.cazadora[i] : s.presa];
          double media = 0;
          for (int j = 0; j < jugadas; j++) media += t.preferencia[i][j] / jugadas;
          for (int j = 0; j < jugadas; j++) total += .002 * pow(t.preferencia[i][j] - media, 2);
        }
        return total;
      };
      memset(&gradiente, 0, sizeof gradiente);
      Perdida perdida;
      aprende(R, m, s, politica, turnos, 1, 1, t, gradiente, perdida);
      std::vector<double> direccion(bloque.n), original(bloque.donde, bloque.donde + bloque.n);
      double analitica = 0, paso = 1e-7;
      const double* d_bloque = (double*)&gradiente + (bloque.donde - pesos);
      for (int i = 0; i < bloque.n; i++)
        analitica += (direccion[i] = normal(generador)) * d_bloque[i];
      for (int i = 0; i < bloque.n; i++) bloque.donde[i] = original[i] + paso * direccion[i];
      double mas = pide_perdida();
      for (int i = 0; i < bloque.n; i++) bloque.donde[i] = original[i] - paso * direccion[i];
      double menos = pide_perdida();
      for (int i = 0; i < bloque.n; i++) bloque.donde[i] = original[i];
      double numerica = (mas - menos) / (2 * paso);
      suma_numerica2 += numerica * numerica;
      suma_analitica2 += analitica * analitica;
      suma_producto += numerica * analitica;
    }
    // coseno y razón: 1 y 1 si las dos derivadas son la misma
    printf("%s %.8f %.8f\n", bloque.nombre, suma_producto / sqrt(suma_numerica2 * suma_analitica2),
           sqrt(suma_analitica2 / suma_numerica2));
  }
}
