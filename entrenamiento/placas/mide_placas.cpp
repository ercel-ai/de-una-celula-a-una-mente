// Mide el símbolo escrito en nueve placas, con las reglas del examen de las letras: crece 100
// pasos, se le arranca un disco (de 4 a 12 células de radio y con el centro sobre la forma) y sigue
// hasta el paso 2.000.
//
//   g++ -O3 -march=native -ffast-math -fopenmp mide_placas.cpp -o mide_placas
//   ./mide_placas red.bin veces [semilla=1] [salida.json] [opciones]
//
// Escribe un resumen y, si se le da un fichero de salida, guarda en él las medidas de cada vez y
// tres dibujos de la vez que acaba en el medio: recién crecida, recién herida y al final.
//
// Opciones:
//   --vigilia N         las células se duermen, y al nacer les quedan N pasos despiertas. La regla
//                       publicada usa 90. Sin esta opción no se duerme ninguna
//   --salto X           la célula cuya luz cambia más de X en un paso vuelve a tener N. La regla
//                       publicada usa 0.3. Si falta, no lo notan
//   --vigilia-herida N  pasos despiertas que se le dan a la herida; si falta, los mismos que al
//                       nacer, y con --salto, ninguno: lo notan solas
//   --desgaste N        vigilia que se pierde al pasar de una célula a su vecina; si falta, 1
//   --datos CARPETA     dónde están own.bin, sitio.bin y forma.bin; si falta, la actual
//
// Las órdenes de las medidas publicadas están en LEEME.md y en ../sueno/examina.sh.
//
// Cada placa es una forma más de la red, con sus genes y su propia hoja, y solo puede escribir en
// su parcela: lo que se sale se borra en cada paso.
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <memory>
#include <numeric>
#include <string>
#include <vector>
#include <omp.h>
#include "../medir.h"
using namespace std;

constexpr int PLACAS = 9;
constexpr int PRIMERA_PLACA = 46;  // las formas 0 a 45 son las del examen
constexpr int LIENZO = 44;         // células por lado del sitio donde se juntan las nueve
constexpr int MARGEN = 2;          // lo que se recorta por cada lado al guardar el dibujo
constexpr int PASO_DE_LA_HERIDA = 100;
constexpr float BIEN = .9f;  // el parecido que se pide para darlo por bueno

// Los pasos en los que se mide el parecido.
static const vector<int> MEDIDAS = {30, 45, 60, 80, 100, 200, 300, 500, 1000, 2000};

// En qué lugar de MEDIDAS está un paso, que tiene que ser uno de ellos.
static size_t lugar_de(int paso) {
  return find(MEDIDAS.begin(), MEDIDAS.end(), paso) - MEDIDAS.begin();
}

// De qué célula nace una placa, en su hoja, y dónde cae la esquina de esa hoja en el lienzo.
struct Sitio {
  int fila_semilla, columna_semilla;
  int fila, columna;
};

struct Plano {
  vector<int> parcelas;  // de qué placa es cada célula del lienzo, contando desde 1; 0, de ninguna
  vector<Sitio> sitios;
  vector<uint8_t> silueta;  // 1 en las células del símbolo entero

  bool es_de_la_placa(int placa, int fila, int columna) const {
    return fila >= 0 && columna >= 0 && fila < LIENZO && columna < LIENZO &&
           parcelas[fila * LIENZO + columna] == placa + 1;
  }
};

static Plano lee_plano(const string& carpeta) {
  Plano plano{lee_fichero<int>(carpeta + "/own.bin"), lee_fichero<Sitio>(carpeta + "/sitio.bin"),
              lee_fichero<uint8_t>(carpeta + "/forma.bin")};
  if (plano.parcelas.size() != LIENZO * LIENZO || plano.sitios.size() != PLACAS ||
      plano.silueta.size() != LIENZO * LIENZO)
    falla("own.bin, sitio.bin o forma.bin no tienen el tamaño que toca");
  return plano;
}

// Las nueve placas creciendo a la vez, cada una en su hoja.
class Simbolo {
 public:
  Simbolo(const Red& red, const Plano& plano, const Sueno& sueno)
      : red_(red), plano_(plano), sueno_(sueno) {
    for (int placa = 0; placa < PLACAS; placa++) {
      const Sitio& sitio = plano_.sitios[placa];
      siembra(hojas_[placa], sitio.fila_semilla, sitio.columna_semilla);
      reloj_nace(relojes_[placa], sitio.fila_semilla, sitio.columna_semilla, sueno_.regla);
    }
  }

  void anda(Azar& azar) {
    for (int placa = 0; placa < PLACAS; placa++) {
      paso(red_, PRIMERA_PLACA + placa, hojas_[placa], azar, cambios_, relojes_[placa], sueno_);
      borra_lo_que_se_sale(placa);
    }
  }

  // El disco va en coordenadas del lienzo y puede tocar varias placas.
  void hiere(const Disco& disco) {
    for (int placa = 0; placa < PLACAS; placa++)
      for (int i = 0; i < LADO; i++)
        for (int j = 0; j < LADO; j++) {
          if (!disco.tapa(i + plano_.sitios[placa].fila, j + plano_.sitios[placa].columna))
            continue;
          borra(placa, i, j);
          if (sueno_.regla.vigilia_tras_herida > 0)
            relojes_[placa].vigilia[posicion(i, j)] = sueno_.regla.vigilia_tras_herida;
        }
  }

  // Las células del lienzo que se ven.
  vector<uint8_t> visibles() const {
    vector<uint8_t> se_ve(LIENZO * LIENZO, 0);
    recorre_parcelas([&](int fila, int columna, const float* celula) {
      if (celula[0] > SE_VE) se_ve[fila * LIENZO + columna] = 1;
    });
    return se_ve;
  }

  // Un byte por célula, sin el margen: el alfa en los cuatro bits altos y el tono en los bajos.
  vector<uint8_t> dibujo() const {
    vector<uint8_t> dibujo(CELULAS, 0);
    recorre_parcelas([&](int fila, int columna, const float* celula) {
      const int i = fila - MARGEN, j = columna - MARGEN;
      if (i < 0 || j < 0 || i >= LADO || j >= LADO) return;
      const int alfa = min(15, max(0, int(celula[0] * 15 + .5f)));
      const int tono = min(15, max(0, int(celula[2] * 15 + .5f)));
      dibujo[i * LADO + j] = alfa << 4 | tono;
    });
    return dibujo;
  }

 private:
  const Red& red_;
  const Plano& plano_;
  const Sueno& sueno_;
  alignas(64) float hojas_[PLACAS][NUMEROS_HOJA];
  Reloj relojes_[PLACAS];
  Cambios cambios_;

  void borra(int placa, int i, int j) {
    guarda(&hojas_[placa][posicion(i, j) * CANALES], Vector16{});
  }

  void borra_lo_que_se_sale(int placa) {
    const Sitio& sitio = plano_.sitios[placa];
    for (int i = 0; i < LADO; i++)
      for (int j = 0; j < LADO; j++) {
        if (plano_.es_de_la_placa(placa, i + sitio.fila, j + sitio.columna)) continue;
        borra(placa, i, j);
        relojes_[placa].vigilia[posicion(i, j)] = 0;
      }
  }

  // Llama a haz(fila, columna, celula) con cada célula que está en su parcela, en coordenadas del
  // lienzo.
  template <class Haz>
  void recorre_parcelas(Haz haz) const {
    for (int placa = 0; placa < PLACAS; placa++)
      for (int i = 0; i < LADO; i++)
        for (int j = 0; j < LADO; j++) {
          const int fila = i + plano_.sitios[placa].fila;
          const int columna = j + plano_.sitios[placa].columna;
          if (plano_.es_de_la_placa(placa, fila, columna))
            haz(fila, columna, &hojas_[placa][posicion(i, j) * CANALES]);
        }
  }
};

static float parecido_con_la_silueta(const vector<uint8_t>& visibles,
                                     const vector<uint8_t>& silueta) {
  int en_los_dos = 0, en_alguno = 0;
  for (size_t i = 0; i < silueta.size(); i++) {
    en_los_dos += visibles[i] && silueta[i];
    en_alguno += visibles[i] || silueta[i];
  }
  return float(en_los_dos) / en_alguno;
}

// El mismo radio y el mismo criterio que en las letras, pero en el lienzo, que es más grande.
static Disco sortea_herida_en_el_lienzo(Azar& azar, const vector<uint8_t>& silueta) {
  Disco disco;
  do {
    disco.radio = 4 + azar.entre_0_y_1() * 8;
    disco.fila = 3.5 + azar.entre_0_y_1() * 37;
    disco.columna = 3.5 + azar.entre_0_y_1() * 37;
  } while (!silueta[int(disco.fila + .5f) * LIENZO + int(disco.columna + .5f)]);
  return disco;
}

// De las células del símbolo que se veían y arrancó la herida, qué parte se ve ahora.
static float repuesto(const vector<uint8_t>& antes, const vector<uint8_t>& ahora,
                      const vector<uint8_t>& silueta, const Disco& herida) {
  int arrancadas = 0, vuelven = 0;
  for (int i = 0; i < LIENZO * LIENZO; i++)
    if (herida.tapa(i / LIENZO, i % LIENZO) && antes[i] && silueta[i]) {
      arrancadas++;
      vuelven += ahora[i];
    }
  return float(vuelven) / max(1, arrancadas);
}

// Lo que se apunta de cada vez que se escribe el símbolo, desde cero y con su herida.
struct Vez {
  vector<float> parecidos;  // uno por cada paso de MEDIDAS
  float parecido_recien_herida;
  float repuesto;              // a los 100 pasos de la herida
  vector<uint8_t> dibujos[3];  // recién crecida, recién herida y al final
};

static Vez mide_una_vez(const Red& red, const Plano& plano, const Sueno& sueno, uint64_t semilla,
                        int repeticion) {
  Azar azar, azar_herida;
  prepara_azar(semilla, 0, repeticion, azar, azar_herida);
  const auto simbolo = make_unique<Simbolo>(red, plano, sueno);
  Vez vez;
  vector<uint8_t> antes_de_la_herida;
  Disco herida{};
  for (int t = 1; t <= MEDIDAS.back(); t++) {
    simbolo->anda(azar);
    if (t == MEDIDAS[vez.parecidos.size()]) {
      const vector<uint8_t> ahora = simbolo->visibles();
      vez.parecidos.push_back(parecido_con_la_silueta(ahora, plano.silueta));
      if (t == PASO_DE_LA_HERIDA + 100)
        vez.repuesto = repuesto(antes_de_la_herida, ahora, plano.silueta, herida);
    }
    if (t == PASO_DE_LA_HERIDA) {
      antes_de_la_herida = simbolo->visibles();
      vez.dibujos[0] = simbolo->dibujo();
      herida = sortea_herida_en_el_lienzo(azar_herida, plano.silueta);
      simbolo->hiere(herida);
      vez.parecido_recien_herida = parecido_con_la_silueta(simbolo->visibles(), plano.silueta);
      vez.dibujos[1] = simbolo->dibujo();
    }
  }
  vez.dibujos[2] = simbolo->dibujo();
  return vez;
}

// La misma medida de todas las veces, en fila.
template <class Cual>
static vector<float> de_cada_vez(const vector<Vez>& veces, Cual cual) {
  vector<float> valores;
  for (const Vez& vez : veces) valores.push_back(cual(vez));
  return valores;
}

static vector<float> parecidos_en_el_paso(const vector<Vez>& veces, int paso) {
  const size_t lugar = lugar_de(paso);
  return de_cada_vez(veces, [=](const Vez& vez) { return vez.parecidos[lugar]; });
}

static vector<float> parecidos_recien_herida(const vector<Vez>& veces) {
  return de_cada_vez(veces, [](const Vez& vez) { return vez.parecido_recien_herida; });
}

static vector<float> repuestos(const vector<Vez>& veces) {
  return de_cada_vez(veces, [](const Vez& vez) { return vez.repuesto; });
}

// La vez que queda en el medio al ordenarlas por cómo acaban.
static int la_del_medio(const vector<Vez>& veces) {
  const vector<float> finales = parecidos_en_el_paso(veces, MEDIDAS.back());
  vector<int> orden(finales.size());
  iota(orden.begin(), orden.end(), 0);
  sort(orden.begin(), orden.end(), [&](int a, int b) { return finales[a] < finales[b]; });
  return orden[orden.size() / 2];
}

static void resume(const char* que, int paso, const vector<float>& parecidos) {
  double suma = 0;
  int bien = 0;
  float peor = 1;
  for (const float valor : parecidos) {
    suma += valor;
    bien += valor >= BIEN;
    peor = min(peor, valor);
  }
  printf("%s %d: media %.3f, peor %.3f, %d de %zu a 0,90 o mas\n", que, paso,
         suma / parecidos.size(), peor, bien, parecidos.size());
}

static void escribe_resumen(const vector<Vez>& veces) {
  for (const int paso : MEDIDAS) {
    resume("paso", paso, parecidos_en_el_paso(veces, paso));
    if (paso == PASO_DE_LA_HERIDA) resume("recien herida", paso, parecidos_recien_herida(veces));
  }
  double suma = 0;
  for (const Vez& vez : veces) suma += vez.repuesto;
  printf("celulas arrancadas que vuelven en 100 pasos: %.1f de cada 100\n",
         100 * suma / veces.size());
}

static void escribe_lista(FILE* salida, const char* nombre, const vector<float>& valores) {
  fprintf(salida, "\"%s\":[", nombre);
  for (size_t i = 0; i < valores.size(); i++) fprintf(salida, "%s%.3f", i ? "," : "", valores[i]);
  fprintf(salida, "],");
}

static void escribe_json(const string& ruta, const vector<Vez>& veces) {
  FILE* salida = fopen(ruta.c_str(), "w");
  if (!salida) falla("no puedo escribir en " + ruta);
  const int medio = la_del_medio(veces);
  fprintf(salida, "{");
  escribe_lista(salida, "p100", parecidos_en_el_paso(veces, 100));
  escribe_lista(salida, "herida", parecidos_recien_herida(veces));
  escribe_lista(salida, "p200", parecidos_en_el_paso(veces, 200));
  escribe_lista(salida, "p2000", parecidos_en_el_paso(veces, 2000));
  escribe_lista(salida, "repuesto", repuestos(veces));
  fprintf(salida, "\"medio\":%d,\"dibujos\":[", medio);
  for (int cual = 0; cual < 3; cual++) {
    fprintf(salida, "%s[", cual ? "," : "");
    for (int i = 0; i < CELULAS; i++)
      fprintf(salida, "%s%d", i ? "," : "", veces[medio].dibujos[cual][i]);
    fprintf(salida, "]");
  }
  fprintf(salida, "]}\n");
  fclose(salida);
}

int main(int argc, char** argv) {
  const Orden orden(argc, argv,
                    {"--vigilia", "--vigilia-herida", "--salto", "--desgaste", "--datos"}, {});
  const vector<string>& sueltos = orden.sueltos;
  if (sueltos.size() < 2)
    falla("uso: mide_placas red.bin veces [semilla] [salida.json] [opciones]");
  Red red;
  lee_red(sueltos[0], red);
  // En la página, los genes de las letras y los de las placas van en bloques distintos.
  redondea_red(red, {PRIMERA_PLACA, PLACAS});
  const Plano plano = lee_plano(orden.texto("--datos", "."));
  const Sueno sueno = lee_sueno(orden);
  const int cuantas = atoi(sueltos[1].c_str());
  if (cuantas < 1) falla("hay que medirlo al menos una vez");
  const uint64_t semilla = sueltos.size() > 2 ? strtoull(sueltos[2].c_str(), nullptr, 10) : 1;

  vector<Vez> veces(cuantas);
#pragma omp parallel for schedule(dynamic, 1)
  for (int i = 0; i < cuantas; i++) veces[i] = mide_una_vez(red, plano, sueno, semilla, i);

  escribe_resumen(veces);
  if (sueltos.size() > 3) escribe_json(sueltos[3], veces);
}
