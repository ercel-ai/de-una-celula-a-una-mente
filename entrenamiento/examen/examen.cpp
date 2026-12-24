// El examen de «la que escribe»: cada forma crece desde una sola célula, se le arranca un trozo, se
// la deja sola y se mide cómo está cientos de pasos después.
//
//   g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp examen.cpp -o examen
//   ./examen red.bin repeticiones salida.csv [brazos=ABC] [semilla=1] [opciones]
//
// Cada repetición pasa por todas las formas en uso, una vez por brazo:
//   A  crece 100 pasos, recibe una herida y sigue hasta el paso 2.000
//   B  lo mismo, sin herida
//   C  herida en el paso 60, una edad que hasta la red que solo crece ha practicado, y sigue
//      hasta el 560
//   D  sin herida, y solo hasta el 66
//   E  como A, pero hasta el 1.000 y con menos medidas
//
// En el .csv va una fila por caso y por medida. Las columnas que no se explican solas:
//   quita     células de la forma que arranca la herida
//   ops       células que han calculado, sumadas en todos los pasos del caso
//   base_*    cómo está la forma recién herida; -1 si no hay herida
//   repuesto  qué parte de lo arrancado ha vuelto; -1 si aún no ha habido herida
//
// Con repeticiones = -1 corre un solo caso, con el mismo azar que le toca en el examen, y guarda
// sus dibujos:
//   ./examen red.bin -1 salida.bin brazo forma repeticion semilla paso,paso,... [opciones]
// Cada dibujo son 3.201 números en coma flotante de 32 bits: el paso (en negativo, el de recién
// herida), el alfa de las 40 x 40 células y su tono. Por pantalla salen la fila, la columna y el
// radio de la herida, las células que arranca y el parecido, recién herida y en cada paso pedido.
//
// Opciones:
//   --vigilia N         las células se duermen, y al nacer les quedan N pasos despiertas. La regla
//                       publicada usa 90. Sin esta opción no se duerme ninguna
//   --salto X           la célula cuya luz cambia más de X en un paso vuelve a tener N. La regla
//                       publicada usa 0.3. Si falta, no lo notan
//   --vigilia-herida N  pasos despiertas que se le dan a la herida; si falta, los mismos que al
//                       nacer, y con --salto, ninguno: lo notan solas
//   --desgaste N        vigilia que se pierde al pasar de una célula a su vecina; si falta, 1
//   --recien-herida     para justo después de la herida y apunta solo si la forma aún se reconoce.
//                       Solo con los brazos que tienen herida
//   --datos CARPETA     dónde están S.bin y T.bin, las formas; si falta, la carpeta de arriba
//   --usadas FICHERO    qué formas están en uso; si falta, peso.bin de la carpeta de los datos
//   --sin-redondear     examina los pesos tal como salieron del entrenador, sin pasarlos a los
//                       16 bits con los que van en la página
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>
#include <vector>
#include <omp.h>
#include "../medir.h"
using namespace std;

struct Brazo {
  char nombre;
  int paso_de_la_herida;  // 0: no la hay
  vector<int> medidas;
};

static const vector<Brazo> BRAZOS = {
    {'A', 100, {100, 200, 300, 500, 750, 1000, 1500, 2000}},
    {'B', 0, {30, 40, 50, 60, 66, 80, 100, 200, 300, 500, 750, 1000, 1500, 2000}},
    {'C', 60, {60, 160, 260, 560}},
    {'D', 0, {40, 50, 60, 66}},
    {'E', 100, {100, 200, 1000}},
};

static const Brazo& busca_brazo(char nombre) {
  for (const Brazo& brazo : BRAZOS)
    if (brazo.nombre == nombre) return brazo;
  falla(string("no conozco el brazo ") + nombre);
}

struct Formas {
  vector<int> semillas;   // fila y columna de la célula de la que nace cada una
  vector<float> dibujos;  // alfa, relieve y tono de cada célula
  vector<uint8_t> mapas;  // 1 en las células que se ven
  vector<int> en_uso;     // las que salen en la página

  int cuantas() const { return semillas.size() / 2; }
  const float* dibujo(int forma) const { return &dibujos[(size_t)forma * CELULAS * 3]; }
  const uint8_t* mapa(int forma) const { return &mapas[(size_t)forma * CELULAS]; }
};

static Formas lee_formas(const Orden& orden) {
  const string carpeta = orden.texto("--datos", "..");
  Formas formas;
  formas.semillas = lee_fichero<int>(carpeta + "/S.bin");
  formas.dibujos = lee_fichero<float>(carpeta + "/T.bin");
  // Cuánto practica cada forma al entrenar. Las que tienen 0 son huecos sin usar.
  const vector<float> peso = lee_fichero<float>(orden.texto("--usadas", carpeta + "/peso.bin"));
  const size_t celulas = (size_t)formas.cuantas() * CELULAS;
  if (formas.dibujos.size() != celulas * 3 || peso.size() != (size_t)formas.cuantas())
    falla("S.bin, T.bin y peso.bin no son del mismo número de formas");
  formas.mapas.resize(celulas);
  for (size_t i = 0; i < celulas; i++) formas.mapas[i] = formas.dibujos[i * 3] > SE_VE;
  for (int forma = 0; forma < formas.cuantas(); forma++)
    if (peso[forma] > 0) formas.en_uso.push_back(forma);
  return formas;
}

struct Examen {
  Red red;
  Formas formas;
  Sueno sueno;
  uint64_t semilla;
  bool solo_recien_herida;
};

struct Medida {
  float parecido, perdida, error_de_alfa;
  int visibles;
  float repuesto;   // qué parte ha vuelto de lo que arrancó la herida; -1 si no la ha habido
  int se_lee_como;  // la forma a la que más se parece
};

struct Caso {
  char brazo;
  int forma, repeticion;
  Disco herida = {0, 0, 0};
  int arrancadas = 0;  // células que se veían, eran de la forma y se llevó la herida
  float parecido_recien_herida = -1, perdida_recien_herida = -1;
  int se_lee_recien_herida = -1;
  vector<Medida> medidas = {};
  long calculos = 0;  // células que han calculado, sumadas en todos los pasos
};

// La misma pérdida que apunta el entrenador en su registro.
static float perdida(const float* hoja, const float* dibujo) {
  static const float PESO[3] = {1.4f, .8f, .8f};
  double suma = 0;
  for (int i = 0; i < CELULAS; i++)
    for (int c = 0; c < 3; c++) {
      const float error = hoja[posicion(i / LADO, i % LADO) * CANALES + c] - dibujo[i * 3 + c];
      suma += PESO[c] * error * error;
    }
  return suma / (CELULAS * 3);
}

static float error_de_alfa(const float* hoja, const float* dibujo) {
  double suma = 0;
  for (int i = 0; i < CELULAS; i++) {
    const float alfa = hoja[posicion(i / LADO, i % LADO) * CANALES];
    suma += fabs(min(1.f, max(0.f, alfa)) - dibujo[i * 3]);
  }
  return suma / CELULAS;
}

static int forma_mas_parecida(const float* hoja, const Formas& formas) {
  int mejor = -1;
  float maximo = -1;
  for (const int forma : formas.en_uso) {
    const float cuanto = parecido(hoja, formas.mapa(forma));
    if (cuanto > maximo) {
      maximo = cuanto;
      mejor = forma;
    }
  }
  return mejor;
}

// quitadas: 1 en las células que se veían y se llevó la herida.
static Medida mide(const float* hoja, const Formas& formas, const Caso& caso,
                   const vector<uint8_t>& quitadas) {
  const uint8_t* mapa = formas.mapa(caso.forma);
  const float* dibujo = formas.dibujo(caso.forma);
  int visibles = 0, repuestas = 0;
  for (int i = 0; i < CELULAS; i++) {
    const bool se_ve = hoja[posicion(i / LADO, i % LADO) * CANALES] > SE_VE;
    visibles += se_ve;
    repuestas += se_ve && quitadas[i] && mapa[i];
  }
  return {parecido(hoja, mapa),
          perdida(hoja, dibujo),
          error_de_alfa(hoja, dibujo),
          visibles,
          caso.arrancadas ? float(repuestas) / caso.arrancadas : -1,
          forma_mas_parecida(hoja, formas)};
}

// Arranca un disco al azar y apunta en el caso qué se ha llevado y cómo ha quedado la forma.
static void hiere(float* hoja, Reloj& reloj, const Examen& examen, Azar& azar_herida, Caso& caso,
                  vector<uint8_t>& quitadas) {
  const uint8_t* mapa = examen.formas.mapa(caso.forma);
  caso.herida = sortea_herida(azar_herida, mapa);
  for (int i = 0; i < CELULAS; i++) {
    const bool se_ve = hoja[posicion(i / LADO, i % LADO) * CANALES] > SE_VE;
    quitadas[i] = se_ve && caso.herida.tapa(i / LADO, i % LADO);
    caso.arrancadas += quitadas[i] && mapa[i];
  }
  arranca(hoja, caso.herida);
  reloj_hiere(reloj, caso.herida, examen.sueno.regla);
  caso.parecido_recien_herida = parecido(hoja, mapa);
  caso.perdida_recien_herida = perdida(hoja, examen.formas.dibujo(caso.forma));
  caso.se_lee_recien_herida = forma_mas_parecida(hoja, examen.formas);
}

// Corre un caso entero y lo mide en los pasos que se le digan. Tras cada medida llama a
// dibuja(paso, hoja), y también recién hecha la herida, con el paso en negativo.
template <class Dibuja>
static void corre(const Examen& examen, Caso& caso, const vector<int>& pasos_de_medida,
                  Dibuja dibuja) {
  alignas(64) static thread_local float hoja[NUMEROS_HOJA];
  static thread_local Cambios cambios;
  static thread_local Reloj reloj;
  const int fila = examen.formas.semillas[caso.forma * 2];
  const int columna = examen.formas.semillas[caso.forma * 2 + 1];
  const int paso_de_la_herida = busca_brazo(caso.brazo).paso_de_la_herida;
  Azar azar, azar_herida;
  prepara_azar(examen.semilla, caso.forma, caso.repeticion, azar, azar_herida);
  siembra(hoja, fila, columna);
  reloj_nace(reloj, fila, columna, examen.sueno.regla);
  vector<uint8_t> quitadas(CELULAS);
  size_t siguiente = 0;
  for (int t = 1; t <= pasos_de_medida.back(); t++) {
    caso.calculos += paso(examen.red, caso.forma, hoja, azar, cambios, reloj, examen.sueno);
    if (t == pasos_de_medida[siguiente]) {
      caso.medidas.push_back(mide(hoja, examen.formas, caso, quitadas));
      dibuja(t, hoja);
      siguiente++;
    }
    if (t == paso_de_la_herida) {
      hiere(hoja, reloj, examen, azar_herida, caso, quitadas);
      dibuja(-t, hoja);
      if (examen.solo_recien_herida) return;
    }
  }
}

static vector<int> lee_pasos(const string& lista) {
  vector<int> pasos;
  size_t desde = 0;
  while (desde < lista.size()) {
    const size_t coma = min(lista.find(',', desde), lista.size());
    const int paso = atoi(lista.substr(desde, coma - desde).c_str());
    if (paso <= (pasos.empty() ? 0 : pasos.back()))
      falla("los pasos van de menor a mayor, desde 1");
    pasos.push_back(paso);
    desde = coma + 1;
  }
  if (pasos.empty()) falla("faltan los pasos en los que mirar");
  return pasos;
}

static FILE* abre_salida(const string& ruta, const char* modo) {
  FILE* salida = fopen(ruta.c_str(), modo);
  if (!salida) falla("no puedo escribir en " + ruta);
  return salida;
}

// Un solo caso, con sus dibujos.
static void dibuja_caso(const Examen& examen, Caso& caso, const vector<int>& pasos,
                        const string& ruta) {
  FILE* salida = abre_salida(ruta, "wb");
  corre(examen, caso, pasos, [&](int t, const float* hoja) {
    const float numero = t;
    fwrite(&numero, sizeof numero, 1, salida);
    for (const int canal : {0, 2})
      for (int i = 0; i < CELULAS; i++)
        fwrite(&hoja[posicion(i / LADO, i % LADO) * CANALES + canal], sizeof(float), 1, salida);
  });
  fclose(salida);
  printf("%.3f %.3f %.3f %d base %.3f", caso.herida.fila, caso.herida.columna, caso.herida.radio,
         caso.arrancadas, caso.parecido_recien_herida);
  for (const Medida& medida : caso.medidas) printf(" %.3f", medida.parecido);
  puts("");
}

static void escribe_casos(FILE* salida, const vector<Caso>& casos) {
  fprintf(salida,
          "brazo,forma,rep,cy,cx,radio,quita,ops,base_parecido,base_perdida,paso,parecido,"
          "perdida,error_alfa,visibles,repuesto,se_lee_como\n");
  for (const Caso& caso : casos) {
    const vector<int>& pasos = busca_brazo(caso.brazo).medidas;
    for (size_t i = 0; i < pasos.size(); i++) {
      const Medida& medida = caso.medidas[i];
      fprintf(salida, "%c,%d,%d,%.2f,%.2f,%.2f,%d,%ld,%.4f,%.5f,%d,%.4f,%.5f,%.5f,%d,%.4f,%d\n",
              caso.brazo, caso.forma, caso.repeticion, caso.herida.fila, caso.herida.columna,
              caso.herida.radio, caso.arrancadas, caso.calculos, caso.parecido_recien_herida,
              caso.perdida_recien_herida, pasos[i], medida.parecido, medida.perdida,
              medida.error_de_alfa, medida.visibles, medida.repuesto, medida.se_lee_como);
    }
  }
}

static void escribe_recien_heridas(FILE* salida, const vector<Caso>& casos) {
  fprintf(salida, "forma,rep,quita,base_parecido,se_lee_recien_herida\n");
  for (const Caso& caso : casos)
    fprintf(salida, "%d,%d,%d,%.4f,%d\n", caso.forma, caso.repeticion, caso.arrancadas,
            caso.parecido_recien_herida, caso.se_lee_recien_herida);
}

static vector<Caso> todos_los_casos(const Formas& formas, const string& brazos, int repeticiones) {
  vector<Caso> casos;
  for (const char brazo : brazos)
    for (int repeticion = 0; repeticion < repeticiones; repeticion++)
      for (const int forma : formas.en_uso) casos.push_back({brazo, forma, repeticion});
  return casos;
}

static void corre_todos(const Examen& examen, vector<Caso>& casos) {
  const double empieza = omp_get_wtime();
  long hechos = 0;
#pragma omp parallel for schedule(dynamic, 1)
  for (size_t i = 0; i < casos.size(); i++) {
    corre(examen, casos[i], busca_brazo(casos[i].brazo).medidas, [](int, const float*) {});
    long van;
#pragma omp atomic capture
    van = ++hechos;
    if (van % 500 == 0)
      fprintf(stderr, "%ld/%zu %.0fs\n", van, casos.size(), omp_get_wtime() - empieza);
  }
}

static uint64_t lee_semilla(const string& texto) {
  return strtoull(texto.c_str(), nullptr, 10);
}

// Para antes de empezar si algún brazo no existe, o si tienen que llevar herida y no la llevan.
static void comprueba_brazos(const string& brazos, bool con_herida) {
  for (const char nombre : brazos) {
    const Brazo& brazo = busca_brazo(nombre);
    if (con_herida && brazo.paso_de_la_herida == 0)
      falla("--recien-herida necesita brazos con herida: A, C o E");
  }
}

static void examina_un_caso(Examen& examen, const vector<string>& sueltos) {
  if (sueltos.size() < 8)
    falla("uso: examen red.bin -1 salida.bin brazo forma repeticion semilla paso,paso,...");
  comprueba_brazos(sueltos[3], examen.solo_recien_herida);
  Caso caso{sueltos[3][0], atoi(sueltos[4].c_str()), atoi(sueltos[5].c_str())};
  if (caso.forma < 0 || caso.forma >= examen.formas.cuantas()) falla("no hay tantas formas");
  examen.semilla = lee_semilla(sueltos[6]);
  dibuja_caso(examen, caso, lee_pasos(sueltos[7]), sueltos[2]);
}

static void examina_todo(Examen& examen, const vector<string>& sueltos, long vuelta) {
  const char* red = sueltos[0].c_str();
  const int repeticiones = atoi(sueltos[1].c_str());
  const string brazos = sueltos.size() > 3 ? sueltos[3] : "ABC";
  comprueba_brazos(brazos, examen.solo_recien_herida);
  examen.semilla = sueltos.size() > 4 ? lee_semilla(sueltos[4]) : 1;
  // Se abre antes de empezar: si no se puede escribir ahí, mejor saberlo ya que al acabar.
  FILE* salida = abre_salida(sueltos[2], "w");
  vector<Caso> casos = todos_los_casos(examen.formas, brazos, repeticiones);
  const double empieza = omp_get_wtime();
  corre_todos(examen, casos);

  fprintf(salida, "# red %s vuelta %ld semilla %lu repeticiones %d\n", red, vuelta, examen.semilla,
          repeticiones);
  if (examen.solo_recien_herida)
    escribe_recien_heridas(salida, casos);
  else
    escribe_casos(salida, casos);
  fclose(salida);
  fprintf(stderr, "%s vuelta %ld: %zu casos en %.0f s\n", red, vuelta, casos.size(),
          omp_get_wtime() - empieza);
}

int main(int argc, char** argv) {
  const Orden orden(
      argc, argv, {"--vigilia", "--vigilia-herida", "--salto", "--desgaste", "--datos", "--usadas"},
      {"--recien-herida", "--sin-redondear"});
  const vector<string>& sueltos = orden.sueltos;
  if (sueltos.size() < 3)
    falla("uso: examen red.bin repeticiones salida.csv [brazos] [semilla] [opciones]");

  Examen examen;
  examen.formas = lee_formas(orden);
  const long vuelta = lee_red(sueltos[0], examen.red);
  if (!orden.tiene("--sin-redondear")) redondea_red(examen.red, {examen.formas.cuantas()});
  examen.sueno = lee_sueno(orden);
  examen.solo_recien_herida = orden.tiene("--recien-herida");

  if (atoi(sueltos[1].c_str()) < 0)
    examina_un_caso(examen, sueltos);
  else
    examina_todo(examen, sueltos, vuelta);
}
