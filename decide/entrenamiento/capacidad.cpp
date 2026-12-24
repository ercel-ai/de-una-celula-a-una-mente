// ¿Cabe en la red lo que hay que aprender? Entrena con la solución exacta de unos pocos mundos y
// mira cuánto se equivoca en ellos y en dos que no ha visto. La red publicada no sale de aquí:
// entrena.cpp aprende jugando sola.
//   ./capacidad sin_uso minutos [entrada] [sin_uso] [ritmo]
//   entrada: un entrenamiento guardado con el que seguir; -, de cero
//   ritmo: el de aprendizaje; si no, 1e-3
// Variables de entorno: SEMILLA, la del azar con el que se empieza; MAPAS, cuántos mundos (16)
// No guarda los pesos.
#define ENTRENA
#include "arbol.h"
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <random>
#include <chrono>
#include <algorithm>
#include <memory>
#include <omp.h>
using namespace std;
static Red red;
static Red momento_1, momento_2, media;  // media: media móvil de red, la que se mide
#include "exacto2.h"
#include "mundos.h"
int main(int argc, char** argv) {
  double minutos = atof(argv[2]);
  const char* fichero_entrada = argc > 3 ? argv[3] : "-";
  int sin_uso = argc > 4 ? atoi(argv[4]) : 48;
  float ritmo_inicial = argc > 5 ? atof(argv[5]) : 1e-3f;
  int n_hilos = omp_get_max_threads();

  // ---------- pesos al azar ----------
  mt19937 generador(getenv("SEMILLA") ? atoi(getenv("SEMILLA")) : 1);
  normal_distribution<float> normal;
  float *pesos = (float*)&red, *m1 = (float*)&momento_1, *m2 = (float*)&momento_2,
        *pesos_media = (float*)&media;
  memset(&red, 0, sizeof red);
  auto sortea = [&](float* donde, int n, float desviacion) {
    for (int i = 0; i < n; i++) donde[i] = normal(generador) * desviacion;
  };
  sortea(red.tabla_terreno[0], N_DIST * D1, .3);
  sortea(red.tabla_presa[0], N_DIST * D1, .3);
  sortea(red.tabla_cazadora[0][0], 3 * N_DIST * D1, .3);
  sortea(red.tabla_carrera[0][0], 3 * 64 * D1, .3);
  sortea(red.tabla_forma[0], 64 * D1, .1);
  sortea(red.tabla_dos_pasos[0], 20 * D1, .1);
  sortea(red.tabla_lejania[0], 32 * D1, .1);
  sortea(red.tabla_tipo[0], 3 * D1, .2);
  sortea(red.W2[0], D1 * D2, sqrt(2. / D1));
  sortea(red.Wg[0], D2 * DG, sqrt(2. / D2));
  sortea(red.W3[0], D2 * D2, sqrt(2. / D2));
  sortea(red.Ug[0], DG * D2, .05);
  sortea(red.V1[0], 4 * D2 * DV, sqrt(1. / D2));
  sortea(red.V2, DV, .02);
  red.c2 = 5;
  sortea(red.W_tiron[0][0], 2 * D2 * CANALES, .05);
  sortea(red.tiron_destino[0][0], 2 * N_DIST * CANALES, .2);
  for (auto& fila : red.tiron_relevo)
    for (auto& x : fila) x = 1 + normal(generador) * .2;
  for (auto& fila : red.tiron_propio)
    for (auto& x : fila) x = 1 + normal(generador) * .2;

  // ---------- o los de un entrenamiento guardado ----------
  long paso = 0;
  double partidas = 0, jugadas = 0, evaluaciones = 0;
  media = red;
  FILE* f;
  if ((f = fopen(fichero_entrada, "rb"))) {
    if (fread(&media, sizeof red, 1, f) && fread(&red, sizeof red, 1, f) &&
        fread(&momento_1, sizeof red, 1, f) && fread(&momento_2, sizeof red, 1, f) &&
        fread(&paso, 8, 1, f) && fread(&partidas, 8, 1, f) && fread(&jugadas, 8, 1, f) &&
        fread(&evaluaciones, 8, 1, f))
      printf("sigo: %ld pasos, %.0f partidas\n", paso, partidas);
    fclose(f);
  }

  // ---------- los mundos y su solución; los dos últimos no se usan para aprender ----------
  int n_mapas = atoi(getenv("MAPAS") ? getenv("MAPAS") : "16");
  Azar azar_mundos;
  azar_mundos.estado = 999331;
  for (int i = 0; i < 20; i++) azar_mundos.crudo();
  vector<Mundo*> mapas;
  vector<Exacto*> exactas;
  for (int i = 0; i < n_mapas + 2; i++) {
    Mundo* m = new Mundo;
    do {
      genera(*m, azar_mundos);
    } while (m->N > 150);
    mapas.push_back(m);
    exactas.push_back(new Exacto(*m));
  }
  printf("mapas listos\n");
  fflush(stdout);
  // lo que necesita cada hilo
  vector<unique_ptr<Traza>> trazas(n_hilos);
  vector<Azar> azares(n_hilos);
  for (int i = 0; i < n_hilos; i++) {
    trazas[i] = make_unique<Traza>();
    azares[i].estado = generador() * 7919ull + i + 1;
  }
  vector<Red*> gradientes(n_hilos);
  for (auto& gradiente : gradientes) gradiente = (Red*)aligned_alloc(64, sizeof(Red));
  auto empieza = chrono::steady_clock::now();
  auto segundos = [&] {
    return chrono::duration<double>(chrono::steady_clock::now() - empieza).count();
  };
  const int LOTE = 1024;
  double suma_valor = 0, suma_politica = 0, suma_entropia = 0;  // desde el último registro
  int pasos_registro = 0;
  double ultimo_registro = 0;

  // Una situación al azar del mundo 'cual' con su solución: turnos que faltan y, a partes
  // iguales, las jugadas perfectas de cada cuerpo, [cuerpo * 7 + jugada]
  auto muestra = [&](Azar& azar, int cual, Estado& s, float* politica, float& turnos) {
    const Mundo& m = *mapas[cual];
    const Exacto& exacta = *exactas[cual];
    do {
      for (int k = 0; k < 3; k++) s.cazadora[k] = azar.entero(m.N);
      s.presa = azar.entero(m.N);
      s.tipo = azar.entero(3);
    } while (s.presa == s.cazadora[0] || s.presa == s.cazadora[1] || s.presa == s.cazadora[2]);
    for (int i = 0; i < 21; i++) politica[i] = 0;
    auto atrapada = [](const Estado& s) {
      return s.presa == s.cazadora[0] || s.presa == s.cazadora[1] || s.presa == s.cazadora[2];
    };
    if (s.tipo != 1) {
      int mayor = -1, aguanta[7];
      for (int i = 0; i < m.n_vecinos[s.presa]; i++) {
        Estado e = s;
        e.presa = m.vecinos[s.presa][i];
        e.tipo = (s.tipo + 1) % 3;
        aguanta[i] = atrapada(e) ? 0 : exacta.turnos(e);
        mayor = max(mayor, aguanta[i]);
      }
      int empatadas = 0;
      for (int i = 0; i < m.n_vecinos[s.presa]; i++) empatadas += aguanta[i] == mayor;
      for (int i = 0; i < m.n_vecinos[s.presa]; i++)
        politica[i] = aguanta[i] == mayor ? 1.f / empatadas : 0;
      turnos = mayor + 1;
    } else {
      int menor = 999;
      static thread_local int faltan[343];  // por cada jugada de las tres a la vez, 7 x 7 x 7
      int jugada = 0;
      for (int i = 0; i < m.n_vecinos[s.cazadora[0]]; i++)
        for (int j = 0; j < m.n_vecinos[s.cazadora[1]]; j++)
          for (int k = 0; k < m.n_vecinos[s.cazadora[2]]; k++) {
            Estado e = s;
            e.cazadora[0] = m.vecinos[s.cazadora[0]][i];
            e.cazadora[1] = m.vecinos[s.cazadora[1]][j];
            e.cazadora[2] = m.vecinos[s.cazadora[2]][k];
            e.tipo = 2;
            faltan[jugada] = atrapada(e) ? 0 : exacta.turnos(e);
            menor = min(menor, faltan[jugada]);
            jugada++;
          }
      jugada = 0;
      int empatadas = 0;
      for (int i = 0; i < m.n_vecinos[s.cazadora[0]]; i++)
        for (int j = 0; j < m.n_vecinos[s.cazadora[1]]; j++)
          for (int k = 0; k < m.n_vecinos[s.cazadora[2]]; k++)
            if (faltan[jugada++] == menor) {
              politica[i]++;
              politica[7 + j]++;
              politica[14 + k]++;
              empatadas++;
            }
      for (int i = 0; i < 21; i++) politica[i] /= empatadas;
      turnos = menor;
    }
  };

  while (segundos() < minutos * 60) {
    // ---------- aprender de un lote ----------
    for (auto gradiente : gradientes) memset(gradiente, 0, sizeof(Red));
    double perdida_valor = 0, perdida_politica = 0, entropia = 0;
#pragma omp parallel for schedule(dynamic, 16) \
    reduction(+ : perdida_valor, perdida_politica, entropia)
    for (int i = 0; i < LOTE; i++) {
      int hilo = omp_get_thread_num();
      Azar& azar = azares[hilo];
      Estado s;
      float politica[21], turnos;
      int cual = azar.entero(n_mapas);
      muestra(azar, cual, s, politica, turnos);
      Perdida perdida;
      aprende(red, *mapas[cual], s, politica, turnos, .5f / LOTE, (s.tipo == 1 ? .5f : 1.f) / LOTE,
              *trazas[hilo], *gradientes[hilo], perdida);
      perdida_valor += perdida.valor;
      perdida_politica += perdida.politica;
      entropia += perdida.entropia;
    }
    suma_valor += perdida_valor / LOTE;
    suma_politica += perdida_politica / LOTE;
    suma_entropia += entropia / LOTE;
    pasos_registro++;
    paso++;
    // el ritmo sube en los 300 primeros pasos y baja a la cuarta parte en el 30 % final
    float ritmo =
        ritmo_inicial * min(1., paso / 300.) * (segundos() > minutos * 60 * .7 ? .25f : 1.f);
    // el gradiente de todos los hilos, sumado en el primero
    double norma2 = 0;
    float* suma_gradiente = (float*)gradientes[0];
#pragma omp parallel for reduction(+ : norma2)
    for (int i = 0; i < NPAR; i++) {
      float suma = 0;
      for (auto gradiente : gradientes) suma += ((float*)gradiente)[i];
      suma_gradiente[i] = suma;
      norma2 += (double)suma * suma;
    }
    // Adam. Los momentos empiezan en cero: arranque_1 y _2 dicen qué parte llevan ya llena.
    // memoria: cuánto conserva la media móvil de la red en cada paso
    float recorte = min(1., 1. / (sqrt(norma2) + 1e-9));
    float arranque_1 = 1 - pow(.9, paso), arranque_2 = 1 - pow(.999, paso),
          memoria = min(.998, (paso + 1.) / (paso + 10.));
#pragma omp parallel for simd
    for (int i = 0; i < NPAR; i++) {
      float g = suma_gradiente[i] * recorte;
      m1[i] = .9f * m1[i] + .1f * g;
      m2[i] = .999f * m2[i] + .001f * g * g;
      pesos[i] -=
          ritmo * (m1[i] / arranque_1 / (sqrtf(m2[i] / arranque_2) + 1e-8f) + 1e-5f * pesos[i]);
      pesos_media[i] = memoria * pesos_media[i] + (1 - memoria) * pesos[i];
    }

    // ---------- cada 15 segundos, medirla ----------
    if (segundos() - ultimo_registro > 15 || segundos() >= minutos * 60) {
      ultimo_registro = segundos();
      // [0, mundos de los que aprende; 1, nuevos][qué]. 0: error al calcular los turnos, sumado;
      // 1: cuántas; 2 y 3: jugadas perfectas de la presa y de ellas; 4 y 5: turnos que pierden
      double cuenta[2][6] = {};
#pragma omp parallel for reduction(+ : cuenta[ : 2][ : 6])
      for (int i = 0; i < 3000; i++) {
        int hilo = omp_get_thread_num();
        Azar& azar = azares[hilo];
        Estado s;
        float politica[21], turnos;
        int nuevo = i & 1, cual = nuevo ? n_mapas + azar.entero(2) : azar.entero(n_mapas);
        muestra(azar, cual, s, politica, turnos);
        Traza& traza = *trazas[hilo];
        float calcula = adelante(media, *mapas[cual], s, traza);
        cuenta[nuevo][0] += fabs(calcula - turnos);
        cuenta[nuevo][1]++;
        int ellas = s.tipo == 1;
        const Mundo& m = *mapas[cual];
        const Exacto& exacta = *exactas[cual];
        // juega sin búsqueda: valora con la red todas las jugadas y se queda con la mejor
        Estado mejor = s;
        float valor_mejor = ellas ? 1e9f : -1e9f;
        auto atrapada = [](const Estado& s) {
          return s.presa == s.cazadora[0] || s.presa == s.cazadora[1] || s.presa == s.cazadora[2];
        };
        auto prueba = [&](Estado e) {
          e.tipo = (s.tipo + 1) % 3;
          float valor = atrapada(e) ? 0 : adelante(media, m, e, traza);
          if (ellas ? valor < valor_mejor : valor > valor_mejor) {
            valor_mejor = valor;
            mejor = e;
          }
        };
        if (!ellas)
          for (int j = 0; j < m.n_vecinos[s.presa]; j++) {
            Estado e = s;
            e.presa = m.vecinos[s.presa][j];
            prueba(e);
          }
        else
          for (int a = 0; a < m.n_vecinos[s.cazadora[0]]; a++)
            for (int b = 0; b < m.n_vecinos[s.cazadora[1]]; b++)
              for (int c = 0; c < m.n_vecinos[s.cazadora[2]]; c++) {
                Estado e = s;
                e.cazadora[0] = m.vecinos[s.cazadora[0]][a];
                e.cazadora[1] = m.vecinos[s.cazadora[1]][b];
                e.cazadora[2] = m.vecinos[s.cazadora[2]][c];
                prueba(e);
              }
        int despues = atrapada(mejor) ? 0 : exacta.turnos(mejor);
        // turnos que pierde con esa jugada quien mueve; 0, jugada perfecta
        float pierde = ellas ? despues - turnos : turnos - 1 - despues;
        cuenta[nuevo][2 + ellas] += pierde <= 0;
        cuenta[nuevo][4 + ellas] += pierde;
      }
      printf("%.0fs paso %ld v %.4f p %.3f (e %.3f)", segundos(), paso, suma_valor / pasos_registro,
             suma_politica / pasos_registro, suma_entropia / pasos_registro);
      // de las 1500 de cada clase, unas mil son de la presa y unas quinientas de ellas
      for (int nuevo = 0; nuevo < 2; nuevo++)
        printf(" | %s err %.2f, a un paso: presa %.0f%% (%.2f) ellas %.0f%% (%.2f)",
               nuevo ? "NUEVOS" : "vistos", cuenta[nuevo][0] / 1500, cuenta[nuevo][2] / 1000 * 100,
               cuenta[nuevo][4] / 1000, cuenta[nuevo][3] / 500 * 100, cuenta[nuevo][5] / 500);
      puts("");
      fflush(stdout);
      suma_valor = suma_politica = suma_entropia = 0;
      pasos_registro = 0;
    }
  }
}
