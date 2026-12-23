// Comprueba resuelve.h contra exacto2.h, estado por estado: ./prueba_resuelve [mundos] [semilla]
//   g++ -O3 -march=native -fopenmp -std=c++17 prueba_resuelve.cpp -o prueba_resuelve
// Ademas de los mundos del generador prueba otras medidas, pasillos y mundos que no caben.
// Termina con codigo 0 si no hay diferencias.
#include "exacto2.h"
#include "mundos.h"
#include "resuelve.h"
#include <chrono>
#include <memory>

static double ya() {
  using namespace std::chrono;
  return duration<double>(steady_clock::now().time_since_epoch()).count();
}

static long long total = 0, malos = 0;
static int probados = 0;

static void compara(const Mundo &m) {
  int N = m.N;
  auto r = std::make_unique<Resuelve>();
  u64 pide = Resuelve::memoria(N);
  u8 *mem = (u8 *)aligned_alloc(64, pide + 64);
  memset(mem, 0x5a, pide + 64); // no debe depender de que la memoria venga a cero
  double a = ya();
  bool vale = r->empieza(m, mem);
  while (r->paso());
  double b = ya();
  for (int i = 0; i < 64; i++) vale &= mem[pide + i] == 0x5a; // ni salirse del bloque
  u64 queda = Resuelve::memoriaFinal(N);
  memset(mem + queda, 0xa5, pide - queda); // ni necesitar al acabar mas que la tabla final
  Exacto X(m);
  double c = ya();
  long long mal = 0, vistos = 0, nunca = 0;
#pragma omp parallel for schedule(dynamic, 1) reduction(+ : mal, vistos, nunca)
  for (int h = 0; h < N; h++)
    for (int i = 0; i <= h; i++)
      for (int j = 0; j <= i; j++)
        for (int p = 0; p < N; p++)
          for (int tipo = 0; tipo < 3; tipo += 2) {
            Estado e{{(u8)j, (u8)i, (u8)h}, (u8)p, (u8)tipo};
            int v = X.t(e);
            mal += v != r->t(e);
            nunca += v == 255;
            vistos++;
          }
#pragma omp parallel for reduction(+ : mal, vistos)
  for (int k = 0; k < 400000; k++) { // muestra: mueven ellas, en cualquier orden
    Azar z;
    z.s = (k + 1) * 0x9E3779B97F4A7C15ull ^ (probados + 1) * 0xD1B54A32D192ED03ull;
    for (int i = 0; i < 8; i++) z.n();
    Estado e{{(u8)z.k(N), (u8)z.k(N), (u8)z.k(N)}, (u8)z.k(N), (u8)(k % 8 ? 1 : k % 16 ? 2 : 0)};
    mal += X.t(e) != r->t(e);
    vistos++;
  }
  mal += !vale || r->maxT != X.maxT;
  printf("%2dx%-2d N=%3d maxT=%3d nunca=%lld | %4.0fM estados, %lld diferencias | "
         "%.2f s (exacto2 %.2f s)\n",
         m.W, m.H, N, r->maxT, nunca, vistos / 1e6, mal, b - a, c - b);
  fflush(stdout);
  malos += mal;
  total += vistos;
  probados++;
  free(mem);
}

// pasillos cada «dx» columnas y cada «dy» filas
static void pasillos(int W, int H, int dx, int dy) {
  auto m = std::make_unique<Mundo>();
  m->W = W;
  m->H = H;
  for (int i = 0; i < W * H; i++) m->libre[i] = (i / W) % dy == 0 || (i % W) % dx == 0;
  if (m->cierra()) compara(*m);
  else malos++;
}
// un mundo sin huecos que no debe aceptar
static void rechaza(int W, int H) {
  auto m = std::make_unique<Mundo>();
  m->W = W;
  m->H = H;
  for (int i = 0; i < W * H; i++) m->libre[i] = 1;
  auto r = std::make_unique<Resuelve>();
  u8 nada[64];
  bool mal = !m->cierra() || r->empieza(*m, nada) || r->paso();
  printf("%2dx%-2d N=%3d no cabe: %s\n", W, H, m->N, mal ? "MAL" : "rechazado");
  malos += mal;
}

int main(int ac, char **av) {
  int mundos = ac > 1 ? atoi(av[1]) : 12;
  Azar z;
  z.s = 0x9E3779B97F4A7C15ull * (ac > 2 ? atoi(av[2]) : 7);
  for (int i = 0; i < 20; i++) z.n();
  auto m = std::make_unique<Mundo>();
  auto otro = [&](int W) {
    do genera(*m, z);
    while (m->N > 150 || (m->W + 1) * m->H > 256 || m->W != W);
  };
  for (int q = 0; q < mundos; q++) {
    otro(q & 1 ? 11 : 18);
    compara(*m);
  } // mitad 18x11, mitad 11x18
  otro(16);
  compara(*m);
  otro(14);
  compara(*m);
  pasillos(18, 11, 8, 5);
  pasillos(11, 18, 5, 8);
  pasillos(17, 13, 4, 4);
  rechaza(18, 11);
  rechaza(22, 11);
  printf("%d mundos, %lld estados, %lld diferencias\n", probados, total, malos);
  return malos != 0;
}
