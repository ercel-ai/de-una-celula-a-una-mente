// Varias heridas seguidas a «la que escribe»: cada letra crece, se le arranca un trozo, se la deja
// curarse, se le arranca otro, y así hasta doce.
//
//   g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp seguidas.cpp -o seguidas
//   ./seguidas red.bin veces salida.csv [opciones]
//
// Es el examen de una herida (../../examen/examen.cpp) alargado: la misma red, las mismas 36 formas,
// el mismo azar y la misma manera de medir. La primera herida de cada caso cae en el mismo sitio que
// allí. ./corre.sh lanza las cuatro series que hay guardadas.
//
// En el .csv va una fila por caso y por medida: la de antes de la primera herida y otra por cada
// herida, cuando ya ha tenido su tiempo para curarse. Las columnas que no se explican solas:
//   heridas        las que lleva
//   se_lee_como    la forma a la que más se parece; -1 si no se ve nada
//   recien_herida  parecido justo después de la última herida; -1 si aún no hay
//   quita          células de la forma que se llevó la última herida
//   repuesto       qué parte de esas ha vuelto; -1 si no se llevó ninguna
//   despiertas     células que aún calcularían; -1 sin la regla de dormirse
//
// Opciones:
//   --herida CUÁL       siempre, la del examen, o pincel, lo que borra un toque en la página; si
//                       falta, siempre
//   --cuantas N         heridas por caso; si falta, 12
//   --cada N            pasos hasta la primera herida y entre una y otra; si falta, 200
//   --semilla N         si falta, 1, la del examen
//   --vigilia N, --salto X, --vigilia-herida N, --desgaste N
//                       la regla de dormirse, como en el examen. La de la página es --vigilia 90
//                       --salto .3. Sin --vigilia no se duerme ninguna
//   --datos CARPETA     dónde están S.bin y T.bin, las formas; si falta, ../../nuevared
//   --usadas FICHERO    qué formas están en uso; si falta, ../../peso.bin
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>
#include <omp.h>
#include "../../medir.h"
using namespace std;

// El pincel de la página (pHerida, en vida.js), con la pantalla apaisada y sin ampliar. Un toque
// borra las células a menos de 5,2 del dedo, pero a cada una se le resta su propia mella, siempre la
// misma, y el borde sale irregular. Arrastrando se borra más.
constexpr float RADIO_PINCEL = 5.2f;
constexpr float MELLA = 1.4f;

struct Formas {
  vector<int> semillas;   // fila y columna de la célula de la que nace cada una
  vector<uint8_t> mapas;  // 1 en las células que se ven
  vector<int> en_uso;     // las que salen en la página

  int cuantas() const { return semillas.size() / 2; }
  const uint8_t* mapa(int forma) const { return &mapas[(size_t)forma * CELULAS]; }
};

struct Prueba {
  Red red;
  Formas formas;
  Sueno sueno;
  uint64_t semilla;
  bool con_pincel;
  int cuantas, cada;
};

struct Medida {
  float parecido;
  int se_lee_como;
  float recien_herida;
  int quita;
  float repuesto;
  int despiertas;
};

struct Caso {
  int forma, vez;
  vector<Medida> medidas = {};
};

static Formas lee_formas(const Orden& orden) {
  const string carpeta = orden.texto("--datos", "../../nuevared");
  Formas formas;
  formas.semillas = lee_fichero<int>(carpeta + "/S.bin");
  const vector<float> dibujos = lee_fichero<float>(carpeta + "/T.bin");
  // Cuánto practica cada forma al entrenar. Las que tienen 0 son huecos sin usar.
  const vector<float> peso = lee_fichero<float>(orden.texto("--usadas", "../../peso.bin"));
  const size_t celulas = (size_t)formas.cuantas() * CELULAS;
  if (dibujos.size() != celulas * 3 || peso.size() != (size_t)formas.cuantas())
    falla("S.bin, T.bin y peso.bin no son del mismo número de formas");
  formas.mapas.resize(celulas);
  for (size_t i = 0; i < celulas; i++) formas.mapas[i] = dibujos[i * 3] > SE_VE;
  for (int forma = 0; forma < formas.cuantas(); forma++)
    if (peso[forma] > 0) formas.en_uso.push_back(forma);
  return formas;
}

static bool se_ve(const float* hoja, int celula) {
  return hoja[posicion(celula / LADO, celula % LADO) * CANALES] > SE_VE;
}

static int forma_mas_parecida(const float* hoja, const Formas& formas) {
  int mejor = -1;
  float maximo = 0;
  for (const int forma : formas.en_uso) {
    const float cuanto = parecido(hoja, formas.mapa(forma));
    if (cuanto > maximo) {
      maximo = cuanto;
      mejor = forma;
    }
  }
  return mejor;
}

static int cuenta_despiertas(const float* hoja, const Reloj& reloj) {
  uint8_t viva[CELULAS];
  busca_vivas(hoja, viva);
  int despiertas = 0;
  for (int i = 0; i < CELULAS; i++)
    despiertas += viva[i] && reloj.vigilia[posicion(i / LADO, i % LADO)] > 0;
  return despiertas;
}

// ---- las heridas

// La mella de cada célula, de 0 a 1,4: la misma cuenta que en la página, con su columna y su fila.
static float mella(int fila, int columna) {
  const double revuelto = sin(columna * 12.9 + fila * 78.2) * 43758.5;
  return MELLA * (revuelto - floor(revuelto));
}

// Las células que borra una herida. El sitio sale del mismo sorteo con las dos: el pincel solo
// cambia el tamaño y el borde.
static vector<uint8_t> sortea_borradas(const Prueba& prueba, Azar& azar_herida,
                                       const uint8_t* mapa) {
  const Disco disco = sortea_herida(azar_herida, mapa);
  vector<uint8_t> borradas(CELULAS);
  for (int i = 0; i < CELULAS; i++) {
    const int fila = i / LADO, columna = i % LADO;
    const Disco toque = {disco.fila, disco.columna, RADIO_PINCEL - mella(fila, columna)};
    borradas[i] = (prueba.con_pincel ? toque : disco).tapa(fila, columna);
  }
  return borradas;
}

static void borra(float* hoja, const vector<uint8_t>& borradas) {
  for (int i = 0; i < CELULAS; i++)
    if (borradas[i]) guarda(hoja + posicion(i / LADO, i % LADO) * CANALES, Vector16{});
}

// ---- un caso

static void corre(const Prueba& prueba, Caso& caso) {
  alignas(64) static thread_local float hoja[NUMEROS_HOJA];
  static thread_local Cambios cambios;
  static thread_local Reloj reloj;
  const uint8_t* mapa = prueba.formas.mapa(caso.forma);
  const int fila = prueba.formas.semillas[caso.forma * 2];
  const int columna = prueba.formas.semillas[caso.forma * 2 + 1];
  Azar azar, azar_herida;
  prepara_azar(prueba.semilla, caso.forma, caso.vez, azar, azar_herida);
  siembra(hoja, fila, columna);
  reloj_nace(reloj, fila, columna, prueba.sueno.regla);

  vector<uint8_t> quitadas(CELULAS);  // las de la forma que se llevó la última herida
  int quita = 0;
  float recien_herida = -1;
  for (int heridas = 0; heridas <= prueba.cuantas; heridas++) {
    if (heridas > 0) {
      const vector<uint8_t> borradas = sortea_borradas(prueba, azar_herida, mapa);
      quita = 0;
      for (int i = 0; i < CELULAS; i++) {
        quitadas[i] = borradas[i] && mapa[i] && se_ve(hoja, i);
        quita += quitadas[i];
      }
      borra(hoja, borradas);
      recien_herida = parecido(hoja, mapa);
    }
    for (int t = 0; t < prueba.cada; t++)
      paso(prueba.red, caso.forma, hoja, azar, cambios, reloj, prueba.sueno);
    int repuestas = 0;
    for (int i = 0; i < CELULAS; i++) repuestas += quitadas[i] && se_ve(hoja, i);
    caso.medidas.push_back({parecido(hoja, mapa), forma_mas_parecida(hoja, prueba.formas),
                            recien_herida, quita, quita ? float(repuestas) / quita : -1,
                            prueba.sueno.duermen ? cuenta_despiertas(hoja, reloj) : -1});
  }
}

static void escribe_casos(FILE* salida, const vector<Caso>& casos) {
  fprintf(salida,
          "forma,rep,heridas,parecido,se_lee_como,recien_herida,quita,repuesto,despiertas\n");
  for (const Caso& caso : casos)
    for (size_t heridas = 0; heridas < caso.medidas.size(); heridas++) {
      const Medida& medida = caso.medidas[heridas];
      fprintf(salida, "%d,%d,%zu,%.4f,%d,%.4f,%d,%.4f,%d\n", caso.forma, caso.vez, heridas,
              medida.parecido, medida.se_lee_como, medida.recien_herida, medida.quita,
              medida.repuesto, medida.despiertas);
    }
}

// Lo mismo, resumido por pantalla: el parecido medio y cuántas se reconocen.
static void resume(const vector<Caso>& casos, int cuantas) {
  for (int heridas = 0; heridas <= cuantas; heridas++) {
    double suma = 0;
    int se_reconocen = 0;
    for (const Caso& caso : casos) {
      suma += caso.medidas[heridas].parecido;
      se_reconocen += caso.medidas[heridas].se_lee_como == caso.forma;
    }
    printf("%d heridas: parecido %.3f, se reconocen %d de %zu\n", heridas, suma / casos.size(),
           se_reconocen, casos.size());
  }
}

int main(int argc, char** argv) {
  const Orden orden(argc, argv,
                    {"--herida", "--cuantas", "--cada", "--semilla", "--vigilia",
                     "--vigilia-herida", "--salto", "--desgaste", "--datos", "--usadas"},
                    {});
  const vector<string>& sueltos = orden.sueltos;
  if (sueltos.size() != 3) falla("uso: seguidas red.bin veces salida.csv [opciones]");
  const int veces = atoi(sueltos[1].c_str());

  Prueba prueba;
  prueba.formas = lee_formas(orden);
  const long vuelta = lee_red(sueltos[0], prueba.red);
  redondea_red(prueba.red, {prueba.formas.cuantas()});
  prueba.sueno = lee_sueno(orden);
  prueba.semilla = orden.entero("--semilla", 1);
  prueba.cuantas = orden.entero("--cuantas", 12);
  prueba.cada = orden.entero("--cada", 200);
  const string herida = orden.texto("--herida", "siempre");
  if (herida != "siempre" && herida != "pincel") falla("--herida es siempre o pincel");
  prueba.con_pincel = herida == "pincel";
  if (veces < 1 || prueba.cuantas < 0 || prueba.cada < 1)
    falla("las veces, --cuantas y --cada tienen que ser positivos");

  FILE* salida = fopen(sueltos[2].c_str(), "w");
  if (!salida) falla("no puedo escribir en " + sueltos[2]);
  vector<Caso> casos;
  for (int vez = 0; vez < veces; vez++)
    for (const int forma : prueba.formas.en_uso) casos.push_back({forma, vez});
#pragma omp parallel for schedule(dynamic, 1)
  for (size_t i = 0; i < casos.size(); i++) corre(prueba, casos[i]);

  fprintf(salida, "# vuelta %ld semilla %lu veces %d herida %s cada %d pasos\n", vuelta,
          prueba.semilla, veces, herida.c_str(), prueba.cada);
  escribe_casos(salida, casos);
  fclose(salida);
  resume(casos, prueba.cuantas);
}
