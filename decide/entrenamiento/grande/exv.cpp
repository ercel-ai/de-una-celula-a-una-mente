// ¿Se la puede coger siempre? La solución exacta en mundos pequeños, con 3 o 4 cazadoras y una
// presa VEL veces más rápida: desde qué parte de las posiciones se escapa. Una línea por mundo.
//   ./exv ancho alto cazadoras velocidad mundos semilla
// Los mundos con más de 255 sitios no entran: se sortea otro. Necesita AVX2.
//
// Es un análisis hacia atrás, como el de ../exacto2.h. Un grupo son los sitios de las cazadoras,
// sin importar el orden. Para cada uno se guarda el conjunto de sitios (256 bits) donde está
// perdida la presa si le toca mover. En cada vuelta se añaden los que se descubren perdidos, hasta
// que en una no sale ninguno. Los segundos que imprime son los del reloj de la máquina, no los que
// ha tardado.
#include "mundosg.h"
#include <cstdio>
#include <cstdlib>
#include <vector>
#include <array>
#include <omp.h>
#include <immintrin.h>
using namespace std;
typedef __m256i Sitios;  // un bit por sitio
int main(int argc, char** argv) {
  int ancho = atoi(argv[1]), alto = atoi(argv[2]), n_cazadoras = atoi(argv[3]);
  VEL = atoi(argv[4]);
  int n_mundos = atoi(argv[5]);
  Azar azar;
  azar.estado = MEZCLA * atoi(argv[6]);
  for (int i = 0; i < 20; i++) azar.crudo();
  for (int numero_mundo = 0; numero_mundo < n_mundos; numero_mundo++) {
    static MundoG m;
    do {
      generaG(m, azar, ancho, alto);
    } while (m.N > 255);
    int N = m.N;

    // ---------- numerar los grupos ----------
    // [k][i]: cuántos grupos de k cazadoras hay con todas en sitios menores que i
    vector<size_t> grupos_antes[5];
    for (int k = 1; k <= 4; k++) {
      grupos_antes[k].resize(N + 1);
      for (size_t i = 0; i <= (size_t)N; i++) {
        size_t cuantos = i;
        if (k > 1) cuantos = cuantos * (i + 1) / 2;
        if (k > 2) cuantos = cuantos * (i + 2) / 3;
        if (k > 3) cuantos = cuantos * (i + 3) / 4;
        grupos_antes[k][i] = cuantos;
      }
    }
    // puesto del grupo, sea cual sea el orden en que vengan
    auto indice = [&](const int* sitios) {
      int orden[4];
      for (int i = 0; i < n_cazadoras; i++) {
        int este = sitios[i], j = i;
        while (j > 0 && orden[j - 1] > este) {
          orden[j] = orden[j - 1];
          j--;
        }
        orden[j] = este;
      }
      size_t puesto = 0;
      for (int i = 0; i < n_cazadoras; i++) puesto += grupos_antes[i + 1][orden[i]];
      return puesto;
    };
    size_t n_grupos = grupos_antes[n_cazadoras][N];
    auto pide = [&] { return (Sitios*)aligned_alloc(32, n_grupos * 32); };
    Sitios* perdidos[4];  // [f][grupo]: donde pierde la presa si mueve f + 1 veces antes que ellas
    for (int f = 0; f < VEL; f++) perdidos[f] = pide();
    vector<array<u8, 4>> grupo;  // [puesto]: los sitios de las cazadoras
    grupo.resize(n_grupos);
    {
      int a[4] = {0, 0, 0, 0};
      for (a[0] = 0; a[0] < N; a[0]++)
        for (a[1] = a[0]; a[1] < N; a[1]++)
          for (a[2] = a[1]; a[2] < N; a[2]++)
            if (n_cazadoras == 3) {
              size_t i = indice(a);
              for (int k = 0; k < n_cazadoras; k++) grupo[i][k] = a[k];
            } else
              for (a[3] = a[2]; a[3] < N; a[3]++) {
                size_t i = indice(a);
                for (int k = 0; k < n_cazadoras; k++) grupo[i][k] = a[k];
              }
    }
    auto pon = [&](Sitios& conjunto, int p) { ((u64*)&conjunto)[p >> 6] |= 1ull << (p & 63); };
    auto esta = [&](const Sitios& conjunto, int p) {
      return ((const u64*)&conjunto)[p >> 6] >> (p & 63) & 1;
    };

    // ---------- resolver ----------
    for (size_t i = 0; i < n_grupos; i++) {  // para empezar, donde ya la han cogido
      Sitios cogida = _mm256_setzero_si256();
      for (int k = 0; k < n_cazadoras; k++) pon(cogida, grupo[i][k]);
      for (int f = 0; f < VEL; f++) perdidos[f][i] = cogida;
    }
    int vueltas = 0;
    for (bool cambia = true; cambia; vueltas++) {
      cambia = false;
#pragma omp parallel for schedule(dynamic, 1024) reduction(|| : cambia)
      for (size_t i = 0; i < n_grupos; i++) {
        int cazadora[4];
        for (int k = 0; k < n_cazadoras; k++) cazadora[k] = grupo[i][k];
        for (int f = 0; f < VEL; f++) {
          Sitios despues;  // a dónde no puede ir la presa: ahí ya está perdida
          if (f == 0) {    // luego mueven ellas: vale cualquiera de sus jugadas
            despues = _mm256_setzero_si256();
            int jugadas = 1;
            for (int k = 0; k < n_cazadoras; k++) jugadas *= m.n_vecinos[cazadora[k]];
            int destino[4];
            for (int jugada = 0; jugada < jugadas; jugada++) {
              int resto = jugada;
              for (int k = 0; k < n_cazadoras; k++) {
                destino[k] = m.vecinos[cazadora[k]][resto % m.n_vecinos[cazadora[k]]];
                resto /= m.n_vecinos[cazadora[k]];
              }
              despues = _mm256_or_si256(despues, perdidos[VEL - 1][indice(destino)]);
            }
            for (int k = 0; k < n_cazadoras; k++)
              for (int j = 0; j < m.n_vecinos[cazadora[k]]; j++)
                pon(despues, m.vecinos[cazadora[k]][j]);
          } else
            despues = perdidos[f - 1][i];
          Sitios nuevos = perdidos[f][i];
          bool alguno = false;
          for (int p = 0; p < N; p++)
            if (!esta(nuevos, p)) {
              bool pierde = true;
              for (int j = 0; j < m.n_vecinos[p] && pierde; j++)
                pierde = esta(despues, m.vecinos[p][j]);
              if (pierde) {
                pon(nuevos, p);
                alguno = true;
              }
            }
          if (alguno) {
            perdidos[f][i] = nuevos;
            cambia = true;
          }
        }
      }
    }

    // ---------- contar ----------
    double perdidas = 0;  // de las posiciones en que mueve la presa y luego ellas
    for (size_t i = 0; i < n_grupos; i++)
      for (int k = 0; k < 4; k++) perdidas += __builtin_popcountll(((u64*)&perdidos[0][i])[k]);
    printf(
        "sitios %d K %d vel %d: se escapa desde el %.2f %% de las posiciones (%d vueltas, %.0f "
        "s)\n",
        N, n_cazadoras, VEL, 100 * (1 - perdidas / ((double)n_grupos * N)), vueltas,
        omp_get_wtime());
    fflush(stdout);
    for (int f = 0; f < VEL; f++) free(perdidos[f]);
  }
}
