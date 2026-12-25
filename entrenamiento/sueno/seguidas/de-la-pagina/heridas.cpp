// Doce heridas seguidas a «la que escribe», con un programa que da los pasos a su manera y no con el
// motor del repositorio. De aquí salen las cifras de heridas seguidas que se leen en la página.
//
//   g++ -O3 -fopenmp heridas.cpp -o heridas
//   ./heridas ../../../nuevared/junta/con.bin 64 ../../../nuevared ../../../peso.bin > otra.csv
//
// Lo escribió un jurado de IA para medir por su cuenta, y quien hace la página lo puso a hacer las
// heridas del examen. Aquí está reescrito para que se lea: con los mismos pesos salen los mismos
// casos, uno a uno. El fichero de pesos que leyó aquel día no se guardó. Por eso otra.csv se parece
// a salida.csv, que es la de aquel día, pero no sale igual.
//
// Las formas, las heridas y la regla de dormirse son las de ../seguidas.cpp. Cambia el azar: ni las
// heridas caen en los mismos sitios ni calculan las mismas células. De nucleo.h solo se toman las
// medidas de la hoja y el disco de la herida, y de medir.h, lo que lee los ficheros y redondea los
// pesos como van en la página.
//
// Sin -march ni -ffast-math, para que redondee igual en todos los procesadores. Tarda unos veinte
// minutos de un núcleo.
//
// Escribe una fila por número de heridas: el parecido medio y cuántas se reconocen, 200 pasos
// después de la última.
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <random>
#include <string>
#include <vector>
#include <omp.h>
#include "../../../medir.h"
using namespace std;

constexpr int HERIDAS = 12;
constexpr int CADA = 200;            // pasos hasta la primera herida y entre una y otra
constexpr int VIGILIA = 90;          // pasos despierta de una célula que nota un salto en su luz
constexpr float SALTO = .3f;         // cuánto tiene que cambiar para notarlo
constexpr float TOPE_PAGINA = 64.f;  // la página recorta a 64; el motor del repositorio, a 9

struct Formas {
  vector<int> semillas;     // fila y columna de la célula de la que nace cada una
  vector<uint8_t> dibujos;  // 1 en las células que se ven
  vector<int> en_uso;       // las que salen en la página

  const uint8_t* dibujo(int forma) const { return &dibujos[(size_t)forma * CELULAS]; }
};

struct Hoja {
  float celula[LADO][LADO][CANALES];
  int vigilia[LADO][LADO];  // pasos que le quedan despierta a cada una
  float luz[LADO][LADO];    // la que tenía hace un paso
  mt19937 azar;
};

struct Suma {
  double parecido = 0;
  int se_reconocen = 0;
};

static Formas lee_formas(const string& carpeta, const string& usadas) {
  Formas formas;
  formas.semillas = lee_fichero<int>(carpeta + "/S.bin");
  const vector<float> dibujos = lee_fichero<float>(carpeta + "/T.bin");
  const vector<float> peso = lee_fichero<float>(usadas);
  if (peso.size() * 2 != formas.semillas.size() || dibujos.size() != peso.size() * CELULAS * 3)
    falla("S.bin, T.bin y " + usadas + " no son del mismo número de formas");
  formas.dibujos.resize(dibujos.size() / 3);
  for (size_t i = 0; i < formas.dibujos.size(); i++) formas.dibujos[i] = dibujos[i * 3] > SE_VE;
  for (size_t forma = 0; forma < peso.size(); forma++)
    if (peso[forma] > 0) formas.en_uso.push_back(forma);
  return formas;
}

// ---- la hoja

static bool dentro(int fila, int columna) {
  return fila >= 0 && columna >= 0 && fila < LADO && columna < LADO;
}

static float numero(const Hoja& hoja, int fila, int columna, int canal) {
  return dentro(fila, columna) ? hoja.celula[fila][columna][canal] : 0;
}

static bool esta_viva(const Hoja& hoja, int fila, int columna) {
  for (int a = -1; a <= 1; a++)
    for (int b = -1; b <= 1; b++)
      if (numero(hoja, fila + a, columna + b, 0) > DA_VIDA) return true;
  return false;
}

static void nace(Hoja& hoja, int fila, int columna, unsigned semilla) {
  memset(hoja.celula, 0, sizeof hoja.celula);
  memset(hoja.vigilia, 0, sizeof hoja.vigilia);
  memset(hoja.luz, 0, sizeof hoja.luz);
  for (int canal = 0; canal < CANALES; canal++) hoja.celula[fila][columna][canal] = 1;
  hoja.vigilia[fila][columna] = VIGILIA;
  hoja.azar.seed(semilla);
}

// ---- un paso

static void nota_los_saltos(Hoja& hoja) {
  for (int i = 0; i < LADO; i++)
    for (int j = 0; j < LADO; j++) {
      const float luz = hoja.celula[i][j][0];
      if (fabsf(luz - hoja.luz[i][j]) > SALTO) hoja.vigilia[i][j] = VIGILIA;
      hoja.luz[i][j] = luz;
    }
}

// Lo que ve una célula: sus números y cuánto cambian de izquierda a derecha y de arriba abajo.
static void mira_alrededor(const Hoja& hoja, int i, int j, float* ve) {
  for (int canal = 0; canal < CANALES; canal++) {
    const auto en = [&](int fila, int columna) { return numero(hoja, fila, columna, canal); };
    ve[canal] = en(i, j);
    ve[CANALES + canal] = .125f * (en(i - 1, j + 1) + 2 * en(i, j + 1) + en(i + 1, j + 1) -
                                   en(i - 1, j - 1) - 2 * en(i, j - 1) - en(i + 1, j - 1));
    ve[2 * CANALES + canal] = .125f * (en(i + 1, j - 1) + 2 * en(i + 1, j) + en(i + 1, j + 1) -
                                       en(i - 1, j - 1) - 2 * en(i - 1, j) - en(i - 1, j + 1));
  }
}

static void calcula_cambio(const Red& red, int forma, const float* ve, float* cambio) {
  float oculta[OCULTAS];
  for (int o = 0; o < OCULTAS; o++) oculta[o] = red.sesgo[o] + red.genes[forma][o];
  for (int e = 0; e < ENTRADAS; e++)
    for (int o = 0; o < OCULTAS; o++) oculta[o] += ve[e] * red.entrada[e][o];
  for (int canal = 0; canal < CANALES; canal++) cambio[canal] = 0;
  for (int o = 0; o < OCULTAS; o++)
    if (oculta[o] > 0)
      for (int canal = 0; canal < CANALES; canal++)
        cambio[canal] += oculta[o] * red.salida[o][canal];
}

// Cada célula se queda con su vigilia o con la de la vecina más despierta menos uno, y gasta uno.
static void gasta_vigilia(Hoja& hoja) {
  int queda[LADO][LADO];
  for (int i = 0; i < LADO; i++)
    for (int j = 0; j < LADO; j++) {
      int mas_despierta = 0;
      for (int a = -1; a <= 1; a++)
        for (int b = -1; b <= 1; b++)
          if (dentro(i + a, j + b)) mas_despierta = max(mas_despierta, hoja.vigilia[i + a][j + b]);
      queda[i][j] = max(0, max(hoja.vigilia[i][j], mas_despierta - 1) - 1);
    }
  memcpy(hoja.vigilia, queda, sizeof queda);
}

static void da_un_paso(Hoja& hoja, const Red& red, int forma) {
  bool viva_antes[LADO][LADO], calcula[LADO][LADO], sigue_viva[LADO][LADO];
  static thread_local float cambio[LADO][LADO][CANALES];
  nota_los_saltos(hoja);
  for (int i = 0; i < LADO; i++)
    for (int j = 0; j < LADO; j++) {
      viva_antes[i][j] = esta_viva(hoja, i, j);
      // las muertas no gastan azar; las dormidas, sí
      const bool le_toca = viva_antes[i][j] && (hoja.azar() & 1);
      calcula[i][j] = le_toca && hoja.vigilia[i][j] > 0;
      if (!calcula[i][j]) continue;
      float ve[ENTRADAS];
      mira_alrededor(hoja, i, j, ve);
      calcula_cambio(red, forma, ve, cambio[i][j]);
    }
  for (int i = 0; i < LADO; i++)
    for (int j = 0; j < LADO; j++)
      if (calcula[i][j])
        for (int canal = 0; canal < CANALES; canal++)
          hoja.celula[i][j][canal] += cambio[i][j][canal];
  for (int i = 0; i < LADO; i++)
    for (int j = 0; j < LADO; j++) sigue_viva[i][j] = viva_antes[i][j] && esta_viva(hoja, i, j);
  for (int i = 0; i < LADO; i++)
    for (int j = 0; j < LADO; j++)
      for (float& x : hoja.celula[i][j])
        x = sigue_viva[i][j] ? max(-TOPE_PAGINA, min(TOPE_PAGINA, x)) : 0;
  gasta_vigilia(hoja);
}

// ---- las heridas y la medida

// Un disco de 4 a 12 células de radio, sorteado hasta que el centro cae sobre la forma.
static void hiere(Hoja& hoja, const uint8_t* dibujo) {
  uniform_real_distribution<float> entre_0_y_1(0, 1);
  Disco disco;
  do {
    disco.radio = 4 + 8.f * entre_0_y_1(hoja.azar);
    disco.fila = 6 + 28 * entre_0_y_1(hoja.azar);
    disco.columna = 6 + 28 * entre_0_y_1(hoja.azar);
  } while (!dibujo[int(disco.fila + .5f) * LADO + int(disco.columna + .5f)]);
  for (int i = 0; i < LADO; i++)
    for (int j = 0; j < LADO; j++)
      if (disco.tapa(i, j)) memset(hoja.celula[i][j], 0, sizeof hoja.celula[i][j]);
}

static double se_parece(const Hoja& hoja, const uint8_t* dibujo) {
  int en_los_dos = 0, en_alguno = 0;
  for (int i = 0; i < CELULAS; i++) {
    const bool se_ve = hoja.celula[i / LADO][i % LADO][0] > SE_VE;
    en_los_dos += se_ve && dibujo[i];
    en_alguno += se_ve || dibujo[i];
  }
  return en_alguno ? double(en_los_dos) / en_alguno : 0;
}

// La forma en uso a la que más se parece; -1 si no se ve nada.
static int se_lee_como(const Hoja& hoja, const Formas& formas) {
  int mejor = -1;
  double maximo = 0;
  for (const int forma : formas.en_uso) {
    const double cuanto = se_parece(hoja, formas.dibujo(forma));
    if (cuanto > maximo) {
      maximo = cuanto;
      mejor = forma;
    }
  }
  return mejor;
}

int main(int argc, char** argv) {
  if (argc != 5) falla("uso: heridas red.bin veces datos usadas");
  static Red red;
  lee_red(argv[1], red);
  const int veces = atoi(argv[2]);
  const Formas formas = lee_formas(argv[3], argv[4]);
  redondea_red(red, {int(formas.semillas.size() / 2)});

  vector<Suma> tras(HERIDAS + 1);
  const int en_uso = formas.en_uso.size();
#pragma omp parallel for collapse(2) schedule(dynamic)
  for (int cual = 0; cual < en_uso; cual++)
    for (int vez = 0; vez < veces; vez++) {
      static thread_local Hoja hoja;
      const int forma = formas.en_uso[cual];
      const uint8_t* dibujo = formas.dibujo(forma);
      nace(hoja, formas.semillas[forma * 2], formas.semillas[forma * 2 + 1],
           1000 * cual + vez + 77);
      for (int heridas = 0; heridas <= HERIDAS; heridas++) {
        if (heridas > 0) hiere(hoja, dibujo);
        for (int paso = 0; paso < CADA; paso++) da_un_paso(hoja, red, forma);
        const double parecido = se_parece(hoja, dibujo);
        const bool se_reconoce = se_lee_como(hoja, formas) == forma;
#pragma omp critical
        {
          tras[heridas].parecido += parecido;
          tras[heridas].se_reconocen += se_reconoce;
        }
      }
    }

  const int casos = en_uso * veces;
  puts("heridas,parecido,se_reconocen_de_cada_100");
  for (int heridas = 0; heridas <= HERIDAS; heridas++)
    printf("%d,%.3f,%.0f\n", heridas, tras[heridas].parecido / casos,
           100. * tras[heridas].se_reconocen / casos);
}
