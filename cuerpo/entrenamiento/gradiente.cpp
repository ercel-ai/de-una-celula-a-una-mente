// Comprueba la derivada escrita a mano en red.h (aprende) contra la que sale de mover cada peso un
// poquito, y mide a qué velocidad van las dos cuentas.
#include "red.h"
#include <stdio.h>
#include <chrono>
#include <vector>
enum { TICS = 4, N_PATAS = 5, N_PIEZAS = 1 + N_PATAS * SEG };
static Pesos pesos, gradiente, pesos_movidos;
static PesosTraspuestos traspuestos;
static Paso pasos[TICS];
static vf sentidos[TICS][PIEZAS][SENT], unida[PIEZAS], sentidos_critico[PIEZAS][SENT_CRITICO];
static vf memoria_inicial[PIEZAS][MEM];
// la pérdida es una suma de todo lo que sale, cada cosa por un número al azar: estos
static float coef_angulos[TICS][PIEZAS][2], coef_valor[TICS][PIEZAS], coef_memoria[PIEZAS][MEM];

// piensa TICS decisiones seguidas y suma la pérdida de todos los mundos
double perdida(const Pesos& pesos) {
  vf memoria[PIEZAS][MEM], memoria_nueva[PIEZAS][MEM], angulos[PIEZAS][2];
  memcpy(memoria, memoria_inicial, sizeof memoria);
  double total = 0;
  for (int t = 0; t < TICS; t++) {
    piensa(pesos, N_PATAS, sentidos[t], unida, memoria, memoria_nueva, angulos, pasos[t]);
    valora(pesos, N_PATAS, sentidos_critico, pasos[t]);
    for (int b = 0; b < N_PIEZAS; b++) {
      for (int k = 0; k < W; k++)
        total += (double)angulos[b][0][k] * coef_angulos[t][b][0] +
                 (double)angulos[b][1][k] * coef_angulos[t][b][1] +
                 (double)pasos[t].valor[b][k] * coef_valor[t][b];
    }
    memcpy(memoria, memoria_nueva, sizeof memoria);
  }
  for (int b = 0; b < N_PIEZAS; b++)
    for (int m = 0; m < MEM; m++)
      for (int k = 0; k < W; k++) total += (double)memoria[b][m][k] * coef_memoria[b][m];
  return total;
}
int main() {
  // ---------- todo al azar: los pesos, lo que entra y los coeficientes de la pérdida ----------
  Azar azar{5};
  float* peso = (float*)&pesos;
  for (int i = 0; i < N_PESOS; i++) peso[i] = azar.normal() * .15f;
  for (auto& tic : sentidos)
    for (auto& pieza : tic)
      for (auto& x : pieza)
        for (int k = 0; k < W; k++) x[k] = azar.normal();
  for (auto& pieza : sentidos_critico)
    for (auto& x : pieza)
      for (int k = 0; k < W; k++) x[k] = azar.normal();
  for (auto& pieza : memoria_inicial)
    for (auto& x : pieza)
      for (int k = 0; k < W; k++) x[k] = azar.normal() * .4;
  for (int b = 0; b < PIEZAS; b++)
    for (int k = 0; k < W; k++) unida[b][k] = azar.uniforme() < .7;
  for (auto& tic : coef_angulos)
    for (auto& pieza : tic)
      for (auto& x : pieza) x = azar.normal();
  for (auto& tic : coef_valor)
    for (auto& x : tic) x = azar.normal();
  for (auto& pieza : coef_memoria)
    for (auto& x : pieza) x = azar.normal();

  // ---------- la derivada a mano: hacia delante, y hacia atrás desde el último tic ----------
  perdida(pesos);
  trasponer(pesos, traspuestos);
  vf d_memoria_nueva[PIEZAS][MEM], d_memoria[PIEZAS][MEM];
  for (int b = 0; b < PIEZAS; b++)
    for (int m = 0; m < MEM; m++) d_memoria_nueva[b][m] = F(coef_memoria[b][m]);
  for (int t = TICS - 1; t >= 0; t--) {
    vf d_angulos[PIEZAS][2], d_valor[PIEZAS];
    for (int b = 0; b < PIEZAS; b++) {
      d_angulos[b][0] = F(coef_angulos[t][b][0]);
      d_angulos[b][1] = F(coef_angulos[t][b][1]);
      d_valor[b] = F(coef_valor[t][b]);
    }
    memset(d_memoria, 0, sizeof d_memoria);
    aprende(pesos, traspuestos, N_PATAS, unida, pasos[t], d_memoria_nueva, d_memoria, d_angulos,
            d_valor, gradiente);
    memcpy(d_memoria_nueva, d_memoria, sizeof d_memoria);
  }

  // ---------- 400 pesos al azar: se mueven un poco a cada lado y se mira cuánto cambia ----------
  float* a_mano = (float*)&gradiente;
  double error_maximo = 0;
  for (int prueba = 0; prueba < 400; prueba++) {
    int i = azar.entero() % N_PESOS;
    pesos_movidos = pesos;
    ((float*)&pesos_movidos)[i] += 1e-2;
    double por_encima = perdida(pesos_movidos);
    ((float*)&pesos_movidos)[i] -= 2e-2;
    double por_debajo = perdida(pesos_movidos);
    double numerica = (por_encima - por_debajo) / 2e-2;
    double error = fabs(numerica - a_mano[i]) / (fabs(numerica) + fabs(a_mano[i]) + .3);
    if (error > error_maximo) {
      error_maximo = error;
      printf("i %d num %.4f ana %.4f\n", i, numerica, a_mano[i]);
    }
  }
  printf("error max %.4f  params %d actor %d\n", error_maximo, N_PESOS, N_PESOS_ACTOR);

  // ---------- velocidad: 3000 decisiones hacia delante, y 3000 hacia atrás ----------
  // GMAC: miles de millones de multiplicaciones. 16 son las piezas
  for (int atras = 0; atras < 2; atras++) {
    auto empieza = std::chrono::steady_clock::now();
    int veces = 3000;
    vf memoria_nueva[PIEZAS][MEM], angulos[PIEZAS][2], d_angulos[PIEZAS][2], d_valor[PIEZAS];
    memset(d_angulos, 0, sizeof d_angulos);
    memset(d_valor, 0, sizeof d_valor);
    for (int i = 0; i < veces; i++) {
      if (!atras)
        piensa(pesos, N_PATAS, sentidos[0], unida, memoria_inicial, memoria_nueva, angulos,
               pasos[0]);
      else {
        memset(d_memoria, 0, sizeof d_memoria);
        aprende(pesos, traspuestos, N_PATAS, unida, pasos[0], d_memoria_nueva, d_memoria, d_angulos,
                d_valor, gradiente);
      }
    }
    double segundos =
        std::chrono::duration<double>(std::chrono::steady_clock::now() - empieza).count();
    printf("%s %.0f mundos-tic/s, %.1f GMAC/s\n", atras ? "atras" : "adelante",
           veces * W / segundos,
           veces * W / segundos * 16 * (double)(atras ? 2 * N_PESOS : N_PESOS_ACTOR) / 1e9);
  }
}
