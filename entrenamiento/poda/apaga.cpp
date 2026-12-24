// Apaga números de la red, que es ponerlos a cero, y mira si las letras siguen saliendo.
//
//   g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp apaga.cpp -o apaga-native
//   ./apaga-native red.bin [opciones] < listas
//
// Cada línea de la entrada es una lista de números que apagar: cuántos son y cuáles, contando desde
// cero en el orden de la red (nucleo.h): 6.144 que escuchan, 128 umbrales, 2.048 que cambian la
// célula y los genes de cada forma, de 128 en 128. Un 0 es la red entera. Por cada lista contesta
// una línea con tres medidas por forma, «parecido:se reconocen:en blanco»: el parecido medio, las
// veces que lo escrito se parece más a su forma que a las otras 35 y las veces que no queda ni una
// célula a la vista.
//
// Con --uno-a-uno no lee listas: apaga de uno en uno todos los números que intervienen en esas
// formas y escribe en un .csv el parecido de cada una sin él.
//
// Opciones:
//   --formas CUÁLES     todas (las 36 en uso), o unas letras, como ercl; si falta, ercl
//   --veces N           cuántas veces se escribe cada forma; si falta, 64
//   --semilla N         si falta, 1, la del examen
//   --pasos N           si falta, 100, los que tarda en crecer
//   --datos CARPETA     dónde están S.bin y T.bin, las formas; si falta, ../nuevared
//   --uno-a-uno FICHERO el .csv de lo de arriba
//   --estados FICHERO   guarda lo que notan algunas células mientras crecen: la forma y las 48
//                       entradas de cada una. Con eso elige poda.py por dónde empezar
//   --hojas FICHERO     guarda las 40 x 40 células, con sus 16 números, de la primera vez de cada
//                       forma
//
// Las letras se duermen con la regla publicada, y no se las hiere.
#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <iostream>
#include <memory>
#include <sstream>
#include <string>
#include <vector>
#include <omp.h>
#include "../medir.h"
using namespace std;

constexpr int FORMAS_DE_LETRAS = 46;  // las que se redondean juntas, como en la página
constexpr int COMUNES = ENTRADAS * OCULTAS + OCULTAS + OCULTAS * CANALES;
static const Sueno SUENO = {true, {90, 0, 1, .3f}};

// En qué hueco de la red está cada forma, en el orden de mira.py. Los que no salen aquí no se
// entrenaron. Van como textos porque los signos ocupan más de un byte.
struct Nombre {
  const char* letra;
  int forma;
};
static const Nombre EN_USO[] = {{"A", 0},  {"B", 1},  {"C", 2},  {"D", 3},  {"E", 4},  {"F", 5},
                                {"G", 6},  {"H", 7},  {"I", 8},  {"J", 9},  {"K", 10}, {"L", 11},
                                {"M", 12}, {"N", 13}, {"O", 15}, {"P", 16}, {"Q", 17}, {"R", 18},
                                {"S", 19}, {"T", 20}, {"U", 21}, {"V", 22}, {"W", 23}, {"X", 24},
                                {"Y", 25}, {"Z", 26}, {"˜", 27}, {"´", 28}, {"¿", 29}, {".", 38},
                                {"?", 40}, {"⊕", 41}, {"e", 42}, {"r", 43}, {"c", 44}, {"l", 45}};

static vector<int> elige_formas(const string& cuales) {
  vector<int> formas;
  if (cuales == "todas") {
    for (const Nombre& nombre : EN_USO) formas.push_back(nombre.forma);
    return formas;
  }
  for (const char letra : cuales) {
    const auto es_esta = [&](const Nombre& nombre) { return string(1, letra) == nombre.letra; };
    const auto* nombre = find_if(begin(EN_USO), end(EN_USO), es_esta);
    if (nombre == end(EN_USO)) falla(string("no conozco la forma ") + letra);
    formas.push_back(nombre->forma);
  }
  return formas;
}

struct Examen {
  Red red;
  vector<int> semillas;   // fila y columna de la célula de la que nace cada forma
  vector<uint8_t> mapas;  // 1 en las células que se ven
  vector<int> formas;     // las que se escriben
  int veces, pasos;
  uint64_t semilla;

  const uint8_t* mapa(int forma) const { return &mapas[(size_t)forma * CELULAS]; }
};

// Lo que nota una célula en un paso, tal como se guarda en --estados.
struct Estado {
  int forma;
  float ve[ENTRADAS];
};

// Uno de cada siete pasos, guarda lo que ven dos de cada cien células vivas.
static void apunta_estados(const float* hoja, int forma, int numero_de_paso, Azar& azar,
                           vector<Estado>& estados) {
  if (numero_de_paso % 7 != 3) return;
  uint8_t viva[CELULAS];
  busca_vivas(hoja, viva);
  for (int i = 0; i < CELULAS; i++) {
    if (!viva[i] || azar.entre_0_y_1() >= .02f) continue;
    alignas(64) float ve[ENTRADAS];
    mira(hoja + posicion(i / LADO, i % LADO) * CANALES, ve);
    estados.push_back({forma, {}});
    memcpy(estados.back().ve, ve, sizeof ve);
  }
}

// Escribe una forma con esa red y deja la hoja como ha acabado.
static void escribe(const Red& red, const Examen& examen, int forma, int vez, float* hoja,
                    vector<Estado>* estados) {
  static thread_local Cambios cambios;
  static thread_local Reloj reloj;
  Azar azar, otro_azar;
  prepara_azar(examen.semilla, forma, vez, azar, otro_azar);
  const int fila = examen.semillas[forma * 2], columna = examen.semillas[forma * 2 + 1];
  siembra(hoja, fila, columna);
  reloj_nace(reloj, fila, columna, SUENO.regla);
  for (int t = 1; t <= examen.pasos; t++) {
    paso(red, forma, hoja, azar, cambios, reloj, SUENO);
    if (estados) apunta_estados(hoja, forma, t, otro_azar, *estados);
  }
}

static bool esta_en_blanco(const float* hoja) {
  for (int i = 0; i < CELULAS; i++)
    if (hoja[posicion(i / LADO, i % LADO) * CANALES] > SE_VE) return false;
  return true;
}

static int forma_mas_parecida(const float* hoja, const Examen& examen) {
  int mejor = -1;
  float maximo = -1;
  for (const Nombre& nombre : EN_USO) {
    const float cuanto = parecido(hoja, examen.mapa(nombre.forma));
    if (cuanto > maximo) {
      maximo = cuanto;
      mejor = nombre.forma;
    }
  }
  return mejor;
}

// La red como una sola fila de números, en el orden de las listas.
static float* en_fila(Red& red) {
  return &red.entrada[0][0];
}
constexpr int NUMEROS = sizeof(Red) / sizeof(float);

// ---- las listas de la entrada

struct Medida {
  float parecido;
  bool se_reconoce, en_blanco;
};

// Escribe todas las formas todas las veces y contesta en una línea.
static void contesta(const Red& red, const Examen& examen, FILE* salida_estados,
                     FILE* salida_hojas) {
  const int casos = examen.formas.size() * examen.veces;
  vector<Medida> medidas(casos);
  vector<vector<Estado>> estados(casos);
  vector<vector<float>> hojas(casos);
#pragma omp parallel for schedule(dynamic, 1)
  for (int caso = 0; caso < casos; caso++) {
    alignas(64) static thread_local float hoja[NUMEROS_HOJA];
    const int forma = examen.formas[caso / examen.veces], vez = caso % examen.veces;
    escribe(red, examen, forma, vez, hoja, salida_estados ? &estados[caso] : nullptr);
    // en blanco se parece lo mismo a todas, nada: no cuenta como reconocida
    const bool en_blanco = esta_en_blanco(hoja);
    medidas[caso] = {parecido(hoja, examen.mapa(forma)),
                     !en_blanco && forma_mas_parecida(hoja, examen) == forma, en_blanco};
    if (salida_hojas && vez == 0) hojas[caso].assign(hoja, hoja + NUMEROS_HOJA);
  }
  for (const auto& de_un_caso : estados)
    if (!de_un_caso.empty())
      fwrite(de_un_caso.data(), sizeof(Estado), de_un_caso.size(), salida_estados);
  for (const auto& hoja : hojas)
    for (int i = 0; i < CELULAS && !hoja.empty(); i++)
      fwrite(&hoja[posicion(i / LADO, i % LADO) * CANALES], sizeof(float), CANALES, salida_hojas);
  for (size_t f = 0; f < examen.formas.size(); f++) {
    float suma = 0;
    int se_reconocen = 0, en_blanco = 0;
    for (int vez = 0; vez < examen.veces; vez++) {
      const Medida& medida = medidas[f * examen.veces + vez];
      suma += medida.parecido;
      se_reconocen += medida.se_reconoce;
      en_blanco += medida.en_blanco;
    }
    printf("%.4f:%d:%d ", suma / examen.veces, se_reconocen, en_blanco);
  }
  puts("");
  fflush(stdout);
}

static void atiende_listas(const Examen& examen, const Orden& orden) {
  FILE* salidas[2] = {nullptr, nullptr};
  const char* nombres[2] = {"--estados", "--hojas"};
  for (int i = 0; i < 2; i++) {
    if (!orden.tiene(nombres[i])) continue;
    salidas[i] = fopen(orden.opciones.at(nombres[i]).c_str(), "wb");
    if (!salidas[i]) falla("no puedo escribir en " + orden.opciones.at(nombres[i]));
  }
  const auto red = make_unique<Red>();
  for (string linea; getline(cin, linea);) {
    istringstream lista(linea);
    int cuantos, leidos = 0;
    if (!(lista >> cuantos) || cuantos < 0) falla("la lista está mal");
    *red = examen.red;
    for (int cual; lista >> cual; leidos++) {
      if (cual < 0 || cual >= NUMEROS) falla("la lista está mal");
      en_fila(*red)[cual] = 0;
    }
    if (leidos != cuantos || !lista.eof()) falla("la lista está mal");
    contesta(*red, examen, salidas[0], salidas[1]);
  }
  for (FILE* salida : salidas)
    if (salida) fclose(salida);
}

// ---- de uno en uno

// Los números comunes y los genes de cada forma que se escribe.
static vector<int> los_que_intervienen(const Examen& examen) {
  vector<int> numeros;
  for (int i = 0; i < COMUNES; i++) numeros.push_back(i);
  for (const int forma : examen.formas)
    for (int o = 0; o < OCULTAS; o++) numeros.push_back(COMUNES + forma * OCULTAS + o);
  return numeros;
}

static void uno_a_uno(Examen& examen, const string& ruta) {
  FILE* salida = fopen(ruta.c_str(), "w");
  if (!salida) falla("no puedo escribir en " + ruta);
  const vector<int> numeros = los_que_intervienen(examen);
  const int filas = numeros.size() + 1, formas = examen.formas.size();  // la primera, la red entera
  vector<float> parecidos(filas * formas);
#pragma omp parallel
  {
    alignas(64) static thread_local float hoja[NUMEROS_HOJA];
    const auto red = make_unique<Red>(examen.red);
#pragma omp for schedule(dynamic, 8)
    for (int fila = 0; fila < filas; fila++) {
      float& numero = en_fila(*red)[fila ? numeros[fila - 1] : 0];
      const float vale = numero;
      if (fila) numero = 0;
      for (int f = 0; f < formas; f++) {
        float suma = 0;
        for (int vez = 0; vez < examen.veces; vez++) {
          escribe(*red, examen, examen.formas[f], vez, hoja, nullptr);
          suma += parecido(hoja, examen.mapa(examen.formas[f]));
        }
        parecidos[fila * formas + f] = suma / examen.veces;
      }
      numero = vale;
    }
  }
  fprintf(salida, "i,peso");
  for (const int forma : examen.formas)
    for (const Nombre& nombre : EN_USO)
      if (nombre.forma == forma) fprintf(salida, ",%s", nombre.letra);
  fprintf(salida, ",media\n");
  for (int fila = 0; fila < filas; fila++) {
    if (fila)
      fprintf(salida, "%d,%.5f", numeros[fila - 1], en_fila(examen.red)[numeros[fila - 1]]);
    else
      fprintf(salida, "-1,%.5f", 0.);
    float suma = 0;
    for (int f = 0; f < formas; f++) {
      fprintf(salida, ",%.4f", parecidos[fila * formas + f]);
      suma += parecidos[fila * formas + f];
    }
    fprintf(salida, ",%.4f\n", suma / formas);
  }
  fclose(salida);
}

int main(int argc, char** argv) {
  const Orden orden(argc, argv,
                    {"--formas", "--veces", "--semilla", "--pasos", "--datos", "--uno-a-uno",
                     "--estados", "--hojas"},
                    {});
  if (orden.sueltos.size() != 1) falla("uso: apaga red.bin [opciones] < listas");
  const auto examen = make_unique<Examen>();
  lee_red(orden.sueltos[0], examen->red);
  redondea_red(examen->red, {FORMAS_DE_LETRAS});
  const string datos = orden.texto("--datos", "../nuevared");
  examen->semillas = lee_fichero<int>(datos + "/S.bin");
  const vector<float> dibujos = lee_fichero<float>(datos + "/T.bin");
  if (dibujos.size() != examen->semillas.size() / 2 * CELULAS * 3)
    falla("S.bin y T.bin no son del mismo número de formas");
  examen->mapas.resize(dibujos.size() / 3);
  for (size_t i = 0; i < examen->mapas.size(); i++) examen->mapas[i] = dibujos[i * 3] > SE_VE;
  examen->formas = elige_formas(orden.texto("--formas", "ercl"));
  examen->veces = orden.entero("--veces", 64);
  examen->semilla = orden.entero("--semilla", 1);
  examen->pasos = orden.entero("--pasos", 100);
  if (examen->veces < 1 || examen->pasos < 1) falla("--veces y --pasos van de 1 en adelante");
  if (orden.tiene("--uno-a-uno"))
    uno_a_uno(*examen, orden.opciones.at("--uno-a-uno"));
  else
    atiende_listas(*examen, orden);
}
