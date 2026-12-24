// Comprueba la derivada escrita a mano de aprendeR() contra diferencias finitas, con una red al
// azar.
//   ./gradg [paso]
// paso: cuánto se avanza para medir; 0,003 si no se dice.
// Una situación de cada tipo y, en cada una, tres direcciones: la del gradiente y dos al azar. En
// cada línea tienen que salir casi iguales la derivada «a mano» y lo que cambia la pérdida al
// avanzar, «medido». Con 32 bits no coinciden más allá de unas pocas cifras: con 0,003, las del
// azar se separan menos de un 2 %. La del gradiente, en el tipo 3, un 8 %, porque un paso así cruza
// una esquina de la red; con 0,0002 se separan todas las del gradiente menos de un 0,1 %.
#define ENTRENA
#include "redg.h"
#include "mundosg.h"
#include <cstdio>
#include <cmath>
#include <random>
static RedG R, la_derivada, ceros;
int main(int argc, char** argv) {
  const float paso = argc > 1 ? atof(argv[1]) : 3e-3f;
  VEL = 3;
  std::mt19937 generador(5);
  std::normal_distribution<float> normal;
  float* pesos = (float*)&R;
  for (int i = 0; i < NPAR_G; i++) pesos[i] = normal(generador) * .12f;
  R.c2 = 2;
  for (auto& fila : R.tiron_relevo)
    for (auto& x : fila) x = 1 + normal(generador) * .2;
  for (auto& tabla : R.tiron_propio)
    for (auto& fila : tabla)
      for (auto& x : fila) x = 1 + normal(generador) * .2;
  static MundoG m;
  static Reparto repartidos;
  Azar azar;
  azar.estado = 11;
  for (int i = 0; i < 20; i++) azar.crudo();
  generaG(m, azar, 26, 16);
  reparto(m, repartidos);
  static TrazaR t;
  for (int tipo = 0; tipo < 4; tipo++) {
    int n_cazadoras = 5;
    EstadoG s;
    for (int i = 0; i < n_cazadoras; i++) s.cazadora[i] = azar.entero(m.N);
    s.presa = azar.entero(m.N);
    s.tipo = tipo;
    float politica[MAX_CAZADORAS * 7] = {}, confianza[MAX_CAZADORAS];
    for (int i = 0; i < MAX_CAZADORAS; i++) {
      confianza[i] = .5f + .1f * i;
      politica[i * 7] = .3;
      politica[i * 7 + 1] = .7;
    }
    la_derivada = ceros;
    Perdida perdida;
    aprendeR(R, m, repartidos, n_cazadoras, s, politica, confianza, 40, .5, 1, t, la_derivada,
             perdida);
    // La pérdida de la que sale esa derivada: con el error del valor recortado y el castigo a las
    // preferencias extremas
    auto pide_perdida = [&] {
      double total = 0;
      adelanteR(R, m, repartidos, n_cazadoras, s, t, nullptr);
      double error = t.o - (sqrt(41.) - 1);
      total += .5 * (fabs(error) < 1 ? error * error : 2 * fabs(error) - 1);
      for (int i = 0; i < (tipo == 1 ? n_cazadoras : 1); i++) {
        int jugadas = m.n_vecinos[tipo == 1 ? s.cazadora[i] : s.presa];
        double mayor = -1e9, suma = 0, media = 0;
        for (int j = 0; j < jugadas; j++) {
          mayor = fmax(mayor, t.preferencia[i][j]);
          media += t.preferencia[i][j] / jugadas;
        }
        for (int j = 0; j < jugadas; j++) suma += exp(t.preferencia[i][j] - mayor);
        for (int j = 0; j < jugadas; j++)
          total +=
              confianza[i] * (-politica[i * 7 + j] * (t.preferencia[i][j] - mayor - log(suma)) +
                              .002 * (t.preferencia[i][j] - media) * (t.preferencia[i][j] - media));
      }
      return total;
    };
    for (int vez = 0; vez < 3; vez++) {
      static float direccion[NPAR_G];
      double largo = 0, a_mano = 0;
      float* d_pesos = (float*)&la_derivada;
      for (int i = 0; i < NPAR_G; i++) {
        direccion[i] = vez == 0 ? d_pesos[i] : normal(generador) * (d_pesos[i] != 0);
        largo += direccion[i] * direccion[i];
      }
      largo = sqrt(largo);
      for (int i = 0; i < NPAR_G; i++) {
        direccion[i] /= largo;
        a_mano += direccion[i] * d_pesos[i];
      }
      for (int i = 0; i < NPAR_G; i++) pesos[i] += paso * direccion[i];
      double mas = pide_perdida();
      for (int i = 0; i < NPAR_G; i++) pesos[i] -= 2 * paso * direccion[i];
      double menos = pide_perdida();
      for (int i = 0; i < NPAR_G; i++) pesos[i] += paso * direccion[i];
      printf("tipo %d: a mano %.6f, medido %.6f\n", tipo, a_mano, (mas - menos) / (2 * paso));
    }
    // con la parte del mapa ya sumada tiene que dar lo mismo
    static BaseR base;
    preparaR(R, m, n_cazadoras, base);
    float con_base = adelanteR(R, m, repartidos, n_cazadoras, s, t, &base),
          sin_base = adelanteR(R, m, repartidos, n_cazadoras, s, t, nullptr);
    printf("con base %.4f sin %.4f\n", con_base, sin_base);
  }
  printf("%d números\n", NPAR_G);
}
