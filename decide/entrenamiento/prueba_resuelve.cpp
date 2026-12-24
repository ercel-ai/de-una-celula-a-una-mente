// Comprueba resuelve.h contra exacto2.h, estado por estado: ./prueba_resuelve [mundos] [semilla]
//   g++ -O3 -march=native -fopenmp -std=c++17 prueba_resuelve.cpp -o prueba_resuelve
// Además de los mundos del generador prueba otras medidas, pasillos y mundos que no caben.
// Termina con código 0 si no hay diferencias.
#include "exacto2.h"
#include "mundos.h"
#include "resuelve.h"
#include <chrono>
#include <memory>

static double segundos() {
  using namespace std::chrono;
  return duration<double>(steady_clock::now().time_since_epoch()).count();
}

static long long estados_probados = 0, diferencias = 0;
static int mundos_probados = 0;

static void compara(const Mundo& m) {
  int N = m.N;
  auto resuelve = std::make_unique<Resuelve>();
  u64 pide = Resuelve::memoria(N);
  u8* memoria = (u8*)aligned_alloc(64, pide + 64);
  memset(memoria, 0x5a, pide + 64);  // no debe depender de que la memoria venga a cero
  double empieza = segundos();
  bool vale = resuelve->empieza(m, memoria);
  while (resuelve->paso()) {
  }
  double acaba = segundos();
  for (int i = 0; i < 64; i++) vale &= memoria[pide + i] == 0x5a;  // ni salirse del bloque
  u64 queda = Resuelve::memoria_final(N);
  memset(memoria + queda, 0xa5, pide - queda);  // ni necesitar al acabar más que la tabla final
  Exacto exacta(m);
  double acaba_exacto2 = segundos();
  long long mal = 0, vistos = 0, nunca = 0;
#pragma omp parallel for schedule(dynamic, 1) reduction(+ : mal, vistos, nunca)
  for (int c = 0; c < N; c++)
    for (int b = 0; b <= c; b++)
      for (int a = 0; a <= b; a++)
        for (int p = 0; p < N; p++)
          for (int tipo = 0; tipo < 3; tipo += 2) {
            Estado s{{(u8)a, (u8)b, (u8)c}, (u8)p, (u8)tipo};
            int turnos = exacta.turnos(s);
            mal += turnos != resuelve->turnos(s);
            nunca += turnos == 255;
            vistos++;
          }
#pragma omp parallel for reduction(+ : mal, vistos)
  for (int k = 0; k < 400000; k++) {  // muestra: mueven ellas, en cualquier orden
    Azar azar;
    azar.estado = (k + 1) * MEZCLA ^ (mundos_probados + 1) * 0xD1B54A32D192ED03ull;
    for (int i = 0; i < 8; i++) azar.crudo();
    Estado s{{(u8)azar.entero(N), (u8)azar.entero(N), (u8)azar.entero(N)},
             (u8)azar.entero(N),
             (u8)(k % 8    ? 1
                  : k % 16 ? 2
                           : 0)};
    mal += exacta.turnos(s) != resuelve->turnos(s);
    vistos++;
  }
  mal += !vale || resuelve->max_turnos != exacta.max_turnos;
  printf(
      "%2dx%-2d N=%3d maxT=%3d nunca=%lld | %4.0fM estados, %lld diferencias | "
      "%.2f s (exacto2 %.2f s)\n",
      m.ancho, m.alto, N, resuelve->max_turnos, nunca, vistos / 1e6, mal, acaba - empieza,
      acaba_exacto2 - acaba);
  fflush(stdout);
  diferencias += mal;
  estados_probados += vistos;
  mundos_probados++;
  free(memoria);
}

// Pasillos cada 'cada_columna' columnas y cada 'cada_fila' filas
static void pasillos(int ancho, int alto, int cada_columna, int cada_fila) {
  auto m = std::make_unique<Mundo>();
  m->ancho = ancho;
  m->alto = alto;
  for (int i = 0; i < ancho * alto; i++)
    m->libre[i] = (i / ancho) % cada_fila == 0 || (i % ancho) % cada_columna == 0;
  if (m->cierra())
    compara(*m);
  else
    diferencias++;
}
// Un mundo sin huecos que no debe aceptar
static void rechaza(int ancho, int alto) {
  auto m = std::make_unique<Mundo>();
  m->ancho = ancho;
  m->alto = alto;
  for (int i = 0; i < ancho * alto; i++) m->libre[i] = 1;
  auto resuelve = std::make_unique<Resuelve>();
  u8 nada[64];
  bool mal = !m->cierra() || resuelve->empieza(*m, nada) || resuelve->paso();
  printf("%2dx%-2d N=%3d no cabe: %s\n", ancho, alto, m->N, mal ? "MAL" : "rechazado");
  diferencias += mal;
}

int main(int argc, char** argv) {
  int mundos = argc > 1 ? atoi(argv[1]) : 12;
  Azar azar;
  azar.estado = MEZCLA * (argc > 2 ? atoi(argv[2]) : 7);
  for (int i = 0; i < 20; i++) azar.crudo();
  auto m = std::make_unique<Mundo>();
  auto otro = [&](int ancho) {  // uno del generador, de ese ancho y que quepa
    do {
      genera(*m, azar);
    } while (m->N > 150 || (m->ancho + 1) * m->alto > 256 || m->ancho != ancho);
  };
  for (int numero_mundo = 0; numero_mundo < mundos; numero_mundo++) {  // mitad 18x11, mitad 11x18
    otro(numero_mundo & 1 ? 11 : 18);
    compara(*m);
  }
  otro(16);
  compara(*m);
  otro(14);
  compara(*m);
  pasillos(18, 11, 8, 5);
  pasillos(11, 18, 5, 8);
  pasillos(17, 13, 4, 4);
  rechaza(18, 11);
  rechaza(22, 11);
  printf("%d mundos, %lld estados, %lld diferencias\n", mundos_probados, estados_probados,
         diferencias);
  return diferencias != 0;
}
