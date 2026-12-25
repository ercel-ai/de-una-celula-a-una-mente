// Pone un número de la red a los valores que se pidan, deja crecer cada forma y mide cómo sale: las
// células que se encienden, el grosor del trazo, lo largo que es y cuánto se parece a su molde.
//
//   g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp valores.cpp -o valores
//   ./valores red.bin salida.csv --valores -2,suyo,-.4 [opciones]
//
// Los números se cuentan desde cero, en el orden de la red (nucleo.h): el 6.204 es aquí el 6203. Es
// la misma red, el mismo azar y la misma regla de dormirse que en ../apaga.cpp, así que con el valor
// 0 sale lo mismo que apagándolo allí.
//
// En el .csv va una fila por forma, valor, vez y paso. Las columnas que no se explican solas:
//   celulas      las que se ven, con más de 0,5 de luz
//   tenues       las que tienen más de 0,1, se vean o no
//   parecido     células que se ven y son de la forma, entre las que se ven o son de la forma
//   silueta      lo mismo, contando las tenues
//   largo        lo que mide la línea que queda al adelgazar el trazo hasta que tiene una célula
//   grosor       el del trazo, en células, según lo lejos que quedan del borde las de dentro
//   trozos       en cuántas piezas sueltas está
//   agujeros     cuántos huecos cierra
//   borde        cuánto hay que correr el borde del molde, en células, para que se parezca lo más
//                posible a lo escrito: 1 es engordarlo una célula por cada lado; −1, adelgazarlo
//   parecido_borde  el parecido con el molde así corrido. Si solo cambia el grosor, es alto
//
// Opciones:
//   --numeros CUÁLES    los que se mueven, de uno en uno: 6203, o 6144-6271; si falta, 6203
//   --valores LISTA     separados por comas; «suyo» es el que tiene
//   --sumados           los valores se le suman al que tiene, en vez de ponerse
//   --formas CUÁLES     todas (las 36 en uso), comunes (las 32 que aprendieron todas las redes), o
//                       unas letras, como ercl; si falta, todas
//   --veces N           cuántas veces crece cada forma; si falta, 32
//   --semilla N         si falta, 2
//   --pasos LISTA       en qué pasos se mide; si falta, 100
//   --datos CARPETA     dónde están S.bin y T.bin, las formas; si falta, ../../nuevared
//   --medias            una fila por número, valor, paso y forma, con las medias. «grosor» y «borde»
//                       son las de las veces que se ve algo, y «en_blanco», las que no se ve nada
//   --hojas FICHERO     guarda la luz de las 40 x 40 células de cada caso, en el último paso
//   --moldes            no crece nada: mide los moldes, con el borde corrido de −2 a 3 células
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <memory>
#include <set>
#include <sstream>
#include <string>
#include <vector>
#include <omp.h>
#include "../../medir.h"
using namespace std;

constexpr int FORMAS_DE_LETRAS = 46;  // las que se redondean juntas, como en la página
constexpr int NUMERO_DEL_FRENO = 6203;
constexpr int NUMEROS = sizeof(Red) / sizeof(float);
constexpr float LEJOS = 1e9f;
static const Sueno SUENO = {true, {90, 0, 1, .3f}};

// En qué hueco de la red está cada forma que se entrenó, en el orden de mira.py. Las cuatro últimas,
// las minúsculas de la marca, y el logotipo solo los aprendieron algunas redes.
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
constexpr int PRIMERA_MINUSCULA = 42;

// Una hoja en blanco y negro, con el mismo marco vacío que la de la red.
struct Mancha {
  uint8_t puesta[ANCHO * ANCHO] = {};
};

static Mancha con_mas_luz_que(const float* hoja, float minimo) {
  Mancha mancha;
  for (int k = 0; k < ANCHO * ANCHO; k++) mancha.puesta[k] = hoja[k * CANALES] > minimo;
  return mancha;
}

static int cuenta(const Mancha& mancha) {
  int cuantas = 0;
  for (const uint8_t puesta : mancha.puesta) cuantas += puesta;
  return cuantas;
}

static float parecido_de(const Mancha& mancha, const Mancha& molde) {
  int en_las_dos = 0, en_alguna = 0;
  for (int k = 0; k < ANCHO * ANCHO; k++) {
    en_las_dos += mancha.puesta[k] && molde.puesta[k];
    en_alguna += mancha.puesta[k] || molde.puesta[k];
  }
  return en_alguna ? float(en_las_dos) / en_alguna : 0;
}

// ---- el grosor

// De cada célula, lo lejos que está la más cercana de las que valen CUAL. Primero se mira en su
// columna y luego se juntan las columnas.
static vector<float> distancia_a(const Mancha& mancha, bool cual) {
  vector<float> en_su_columna(ANCHO * ANCHO, LEJOS), distancia(ANCHO * ANCHO, LEJOS);
  for (int i = 0; i < ANCHO; i++)
    for (int j = 0; j < ANCHO; j++)
      for (int fila = 0; fila < ANCHO; fila++)
        if (mancha.puesta[fila * ANCHO + j] == cual)
          en_su_columna[i * ANCHO + j] = min(en_su_columna[i * ANCHO + j], float(abs(fila - i)));
  for (int i = 0; i < ANCHO; i++)
    for (int j = 0; j < ANCHO; j++)
      for (int columna = 0; columna < ANCHO; columna++)
        if (en_su_columna[i * ANCHO + columna] < LEJOS)
          distancia[i * ANCHO + j] = min(distancia[i * ANCHO + j],
                                         hypotf(en_su_columna[i * ANCHO + columna], columna - j));
  return distancia;
}

// En un trazo de un ancho dado, la media de lo que dista cada célula de la primera de fuera es un
// cuarto del ancho más medio. De ahí se despeja. No depende de dónde se ponga la línea del centro.
static float grosor_de(const Mancha& mancha) {
  const vector<float> distancia = distancia_a(mancha, false);
  double suma = 0;
  int cuantas = 0;
  for (int k = 0; k < ANCHO * ANCHO; k++)
    if (mancha.puesta[k]) {
      suma += distancia[k];
      cuantas++;
    }
  return cuantas ? 4 * suma / cuantas - 2 : 0;
}

// Las ocho vecinas de una célula, dando la vuelta desde la derecha.
static const int VUELTA[8] = {1, 1 - ANCHO, -ANCHO, -1 - ANCHO, -1, ANCHO - 1, ANCHO, ANCHO + 1};

// Si se puede quitar sin romper el trazo en dos, sin abrir un agujero y sin acortar una punta.
static bool sobra(const Mancha& mancha, int k) {
  bool vecina[10];
  int cuantas = 0;
  for (int v = 0; v < 8; v++) {
    vecina[v] = mancha.puesta[k + VUELTA[v]];
    cuantas += vecina[v];
  }
  vecina[8] = vecina[0];
  vecina[9] = vecina[1];
  int piezas = 0;  // en cuántas quedaría lo de alrededor
  for (int v = 0; v < 8; v += 2) piezas += !vecina[v] && (vecina[v + 1] || vecina[v + 2]);
  return piezas == 1 && cuantas > 1;
}

// Va quitando el borde, un lado cada vez, hasta que no sobra ninguna célula.
static Mancha adelgaza(Mancha mancha) {
  for (bool cambia = true; cambia;) {
    cambia = false;
    for (int lado = 0; lado < 8; lado += 2) {
      vector<int> del_borde;
      for (int k = 0; k < ANCHO * ANCHO; k++)
        if (mancha.puesta[k] && !mancha.puesta[k + VUELTA[lado]] && sobra(mancha, k))
          del_borde.push_back(k);
      for (const int k : del_borde)
        if (sobra(mancha, k)) {
          mancha.puesta[k] = 0;
          cambia = true;
        }
    }
  }
  return mancha;
}

// Lo que mide la línea de una célula, contando 1,41 cuando va en diagonal. Una célula suelta mide 1.
static float largo_de(const Mancha& mancha) {
  const Mancha linea = adelgaza(mancha);
  double largo = 0;
  for (int k = 0; k < ANCHO * ANCHO; k++) {
    if (!linea.puesta[k]) continue;
    const auto hay = [&](int salto) { return linea.puesta[k + salto] != 0; };
    largo += hay(1) + hay(ANCHO);
    if (hay(ANCHO + 1) && !hay(1) && !hay(ANCHO)) largo += M_SQRT2;
    if (hay(ANCHO - 1) && !hay(-1) && !hay(ANCHO)) largo += M_SQRT2;
  }
  return cuenta(mancha) ? max(largo, 1.) : 0;
}

// En cuántas piezas están las células que valen CUAL. Dos en diagonal van juntas si son del trazo, y
// separadas si son de fuera.
static int cuenta_piezas(const Mancha& mancha, bool cual) {
  vector<uint8_t> visitada(ANCHO * ANCHO);
  vector<int> pendientes;
  int piezas = 0;
  for (int primera = 0; primera < ANCHO * ANCHO; primera++) {
    if (visitada[primera] || mancha.puesta[primera] != cual) continue;
    piezas++;
    visitada[primera] = 1;
    pendientes.push_back(primera);
    while (!pendientes.empty()) {
      const int k = pendientes.back();
      pendientes.pop_back();
      for (int v = 0; v < 8; v += cual ? 1 : 2) {
        const int otra = k + VUELTA[v];
        const int fila = otra / ANCHO, columna = otra % ANCHO;
        const bool se_sale = otra < 0 || fila >= ANCHO || abs(columna - k % ANCHO) > 1;
        if (se_sale || visitada[otra] || mancha.puesta[otra] != cual) continue;
        visitada[otra] = 1;
        pendientes.push_back(otra);
      }
    }
  }
  return piezas;
}

// ---- el molde, y él mismo más gordo o más delgado

struct Molde {
  Mancha mancha;
  vector<float> corridos;  // cuánto se puede correr el borde: de −2 a 8 células, o lo que dé de sí
  vector<int> nivel;       // de cada célula, desde cuál de esos está dentro
  vector<int> tamano;  // células que tiene el molde con el borde en cada uno

  explicit Molde(const float* dibujo) {
    for (int i = 0; i < CELULAS; i++)
      mancha.puesta[posicion(i / LADO, i % LADO)] = dibujo[i * 3] > SE_VE;
    const vector<float> hasta_fuera = distancia_a(mancha, false);
    const vector<float> hasta_dentro = distancia_a(mancha, true);
    // el borde solo se puede correr hasta donde empieza otra célula: 1, 1,41, 2, 2,24...
    set<float> distintos = {0};
    for (int k = 0; k < ANCHO * ANCHO; k++)
      distintos.insert(mancha.puesta[k] ? -hasta_fuera[k] : hasta_dentro[k]);
    for (const float corrido : distintos)
      if (corrido >= -8 && corrido <= 8) corridos.push_back(corrido);
    nivel.resize(ANCHO * ANCHO);
    tamano.resize(corridos.size());
    for (int k = 0; k < ANCHO * ANCHO; k++) {
      nivel[k] = primer_nivel(mancha.puesta[k] ? hasta_fuera[k] : -hasta_dentro[k]);
      for (size_t n = nivel[k]; n < corridos.size(); n++) tamano[n]++;
    }
  }

  // DENTRO es lo que dista del borde, en negativo si es de fuera. Al adelgazarlo en C se van las que
  // distan C o menos.
  int primer_nivel(float dentro) const {
    for (size_t n = 0; n < corridos.size(); n++)
      if (dentro > 0 ? -corridos[n] < dentro : corridos[n] >= -dentro) return n;
    return corridos.size();
  }

  Mancha con_el_borde_en(float corrido) const {
    const int n = find(corridos.begin(), corridos.end(), corrido) - corridos.begin();
    Mancha otra;
    for (int k = 0; k < ANCHO * ANCHO; k++) otra.puesta[k] = nivel[k] <= n;
    return otra;
  }
};

// ---- las medidas de un caso

struct Medida {
  float celulas, tenues, parecido, silueta, largo, grosor, trozos, agujeros, borde, parecido_borde;
};
static const char* COLUMNAS =
    "celulas,tenues,parecido,silueta,largo,grosor,trozos,agujeros,borde,parecido_borde";

static Medida mide(const Mancha& mancha, const Mancha& tenue, const Molde& molde) {
  Medida medida = {};
  medida.celulas = cuenta(mancha);
  medida.tenues = cuenta(tenue);
  medida.parecido = parecido_de(mancha, molde.mancha);
  medida.silueta = parecido_de(tenue, molde.mancha);
  if (medida.celulas == 0) return medida;
  medida.largo = largo_de(mancha);
  medida.grosor = grosor_de(mancha);
  medida.trozos = cuenta_piezas(mancha, true);
  medida.agujeros = cuenta_piezas(mancha, false) - 1;
  vector<int> en_su_nivel(molde.corridos.size() + 1);
  for (int k = 0; k < ANCHO * ANCHO; k++) en_su_nivel[molde.nivel[k]] += mancha.puesta[k];
  int en_los_dos = 0;
  for (size_t n = 0; n < molde.corridos.size(); n++) {
    en_los_dos += en_su_nivel[n];
    const float cuanto = en_los_dos / (medida.celulas + molde.tamano[n] - en_los_dos);
    if (cuanto > medida.parecido_borde) {
      medida.parecido_borde = cuanto;
      medida.borde = molde.corridos[n];
    }
  }
  return medida;
}

// ---- la orden

static vector<string> separa(const string& lista) {
  vector<string> partes;
  istringstream entrada(lista);
  for (string parte; getline(entrada, parte, ',');) partes.push_back(parte);
  return partes;
}

static vector<int> elige_formas(const string& cuales) {
  vector<int> formas;
  if (cuales == "todas" || cuales == "comunes") {
    for (const Nombre& nombre : EN_USO)
      if (cuales == "todas" || nombre.forma < PRIMERA_MINUSCULA) formas.push_back(nombre.forma);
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

static vector<int> elige_numeros(const string& cuales) {
  vector<int> numeros;
  for (const string& parte : separa(cuales)) {
    const size_t guion = parte.find('-');
    const int primero = atoi(parte.c_str());
    const int ultimo = guion == string::npos ? primero : atoi(parte.c_str() + guion + 1);
    if (primero < 0 || ultimo < primero || ultimo >= NUMEROS) falla("--numeros está mal");
    for (int numero = primero; numero <= ultimo; numero++) numeros.push_back(numero);
  }
  return numeros;
}

// Un valor de la lista: el número que se le pone, y cómo se escribe en el .csv.
struct Valor {
  bool es_el_suyo;
  float cuanto;

  explicit Valor(const string& texto) : es_el_suyo(texto == "suyo") {
    char* resto = nullptr;
    cuanto = strtof(texto.c_str(), &resto);
    if (!es_el_suyo && (texto.empty() || *resto)) falla("no entiendo el valor " + texto);
  }
  float puesto(float tenia, bool sumado) const {
    return es_el_suyo ? tenia : sumado ? tenia + cuanto : cuanto;
  }
};

struct Prueba {
  Red red;
  vector<int> semillas;  // fila y columna de la célula de la que nace cada forma
  vector<Molde> moldes;
  vector<int> formas, numeros, pasos;
  vector<Valor> valores;
  bool sumados;
  int veces;
  uint64_t semilla;
};

// Un número con un valor, y una forma: crece todas las veces y se mide en cada paso pedido.
struct Tarea {
  int numero, forma;
  Valor valor;
  vector<Medida> medidas = {};  // de cada vez, en cada paso
  vector<float> hojas = {};
};

static void corre(const Prueba& prueba, Red& red, Tarea& tarea) {
  alignas(64) static thread_local float hoja[NUMEROS_HOJA];
  static thread_local Cambios cambios;
  static thread_local Reloj reloj;
  float& numero = (&red.entrada[0][0])[tarea.numero];
  const float tenia = numero;
  numero = tarea.valor.puesto(tenia, prueba.sumados);
  const int fila = prueba.semillas[tarea.forma * 2];
  const int columna = prueba.semillas[tarea.forma * 2 + 1];
  for (int vez = 0; vez < prueba.veces; vez++) {
    Azar azar, sin_usar;
    prepara_azar(prueba.semilla, tarea.forma, vez, azar, sin_usar);
    siembra(hoja, fila, columna);
    reloj_nace(reloj, fila, columna, SUENO.regla);
    int van = 0;
    for (const int hasta : prueba.pasos) {
      for (; van < hasta; van++) paso(red, tarea.forma, hoja, azar, cambios, reloj, SUENO);
      tarea.medidas.push_back(mide(con_mas_luz_que(hoja, SE_VE), con_mas_luz_que(hoja, DA_VIDA),
                                   prueba.moldes[tarea.forma]));
    }
    for (int i = 0; i < CELULAS; i++)
      tarea.hojas.push_back(hoja[posicion(i / LADO, i % LADO) * CANALES]);
  }
  numero = tenia;
}

// ---- lo que se escribe

static void escribe_medida(FILE* salida, const Medida& m) {
  fprintf(salida, ",%.0f,%.0f,%.3f,%.3f,%.1f,%.2f,%.0f,%.0f,%.2f,%.3f\n", m.celulas, m.tenues,
          m.parecido, m.silueta, m.largo, m.grosor, m.trozos, m.agujeros, m.borde,
          m.parecido_borde);
}

static void escribe_medias(FILE* salida, const vector<Medida>& medidas, int primera, int cada) {
  double celulas = 0, tenues = 0, parecido = 0, silueta = 0, largo = 0, grosor = 0, trozos = 0;
  double borde = 0, parecido_borde = 0;
  int veces = 0, se_ven = 0;
  for (size_t i = primera; i < medidas.size(); i += cada) {
    const Medida& m = medidas[i];
    veces++;
    se_ven += m.celulas > 0;
    celulas += m.celulas;
    tenues += m.tenues;
    parecido += m.parecido;
    silueta += m.silueta;
    largo += m.largo;
    grosor += m.grosor;
    trozos += m.trozos;
    borde += m.borde;
    parecido_borde += m.parecido_borde;
  }
  const double de = max(se_ven, 1);
  fprintf(salida, ",%.1f,%.1f,%.3f,%.3f,%.1f,%.2f,%.2f,%.2f,%.3f,%d\n", celulas / veces,
          tenues / veces, parecido / veces, silueta / veces, largo / de, grosor / de, trozos / de,
          borde / de, parecido_borde / de, veces - se_ven);
}

static const char* letra_de(int forma) {
  for (const Nombre& nombre : EN_USO)
    if (nombre.forma == forma) return nombre.letra;
  return "";
}

// Los moldes con el borde corrido: con esto se ve si las medidas del grosor aciertan.
static void mide_moldes(FILE* salida, const Prueba& prueba) {
  fprintf(salida, "forma,letra,corrido,%s\n", COLUMNAS);
  for (const int forma : prueba.formas)
    for (const float corrido : {-2, -1, 0, 1, 2, 3}) {
      const Mancha mancha = prueba.moldes[forma].con_el_borde_en(corrido);
      fprintf(salida, "%d,%s,%.0f", forma, letra_de(forma), corrido);
      escribe_medida(salida, mide(mancha, mancha, prueba.moldes[forma]));
    }
}

static void lee_formas(Prueba& prueba, const string& carpeta) {
  prueba.semillas = lee_fichero<int>(carpeta + "/S.bin");
  const vector<float> dibujos = lee_fichero<float>(carpeta + "/T.bin");
  const size_t cuantas = prueba.semillas.size() / 2;
  if (dibujos.size() != cuantas * CELULAS * 3)
    falla("S.bin y T.bin no son del mismo número de formas");
  for (size_t forma = 0; forma < cuantas; forma++)
    prueba.moldes.emplace_back(&dibujos[forma * CELULAS * 3]);
}

int main(int argc, char** argv) {
  const Orden orden(argc, argv,
                    {"--numeros", "--valores", "--formas", "--veces", "--semilla", "--pasos",
                     "--datos", "--hojas"},
                    {"--sumados", "--medias", "--moldes"});
  if (orden.sueltos.size() != 2)
    falla("uso: valores red.bin salida.csv --valores LISTA [opciones]");
  const auto prueba = make_unique<Prueba>();
  lee_red(orden.sueltos[0], prueba->red);
  redondea_red(prueba->red, {FORMAS_DE_LETRAS});
  lee_formas(*prueba, orden.texto("--datos", "../../nuevared"));
  prueba->formas = elige_formas(orden.texto("--formas", "todas"));
  prueba->numeros = elige_numeros(orden.texto("--numeros", to_string(NUMERO_DEL_FRENO)));
  prueba->sumados = orden.tiene("--sumados");
  prueba->veces = orden.entero("--veces", 32);
  prueba->semilla = orden.entero("--semilla", 2);
  for (const string& valor : separa(orden.texto("--valores", "suyo")))
    prueba->valores.emplace_back(valor);
  for (const string& numero : separa(orden.texto("--pasos", "100")))
    prueba->pasos.push_back(atoi(numero.c_str()));
  if (prueba->veces < 1 || prueba->pasos.empty() || prueba->pasos[0] < 1 ||
      !is_sorted(prueba->pasos.begin(), prueba->pasos.end()))
    falla("--veces va de 1 en adelante, y --pasos, de menos a más");

  FILE* salida = fopen(orden.sueltos[1].c_str(), "w");
  if (!salida) falla("no puedo escribir en " + orden.sueltos[1]);
  if (orden.tiene("--moldes")) {
    mide_moldes(salida, *prueba);
    return fclose(salida);
  }

  vector<Tarea> tareas;
  for (const int numero : prueba->numeros)
    for (const int forma : prueba->formas)
      for (const Valor& valor : prueba->valores) tareas.push_back({numero, forma, valor});
#pragma omp parallel
  {
    const auto red = make_unique<Red>(prueba->red);
#pragma omp for schedule(dynamic, 1)
    for (size_t t = 0; t < tareas.size(); t++) {
      corre(*prueba, *red, tareas[t]);
      if (!orden.tiene("--hojas")) vector<float>().swap(tareas[t].hojas);
    }
  }

  const bool medias = orden.tiene("--medias");
  const int cuantos_pasos = prueba->pasos.size();
  if (medias)
    fprintf(salida,
            "numero,forma,valor,paso,celulas,tenues,parecido,silueta,largo,grosor,trozos,borde,"
            "parecido_borde,en_blanco\n");
  else
    fprintf(salida, "forma,valor,vez,paso,%s\n", COLUMNAS);
  for (const Tarea& tarea : tareas) {
    const float tenia = (&prueba->red.entrada[0][0])[tarea.numero];
    const float vale = tarea.valor.puesto(tenia, prueba->sumados);
    if (medias)
      for (int p = 0; p < cuantos_pasos; p++) {
        fprintf(salida, "%d,%d,%.3f,%d", tarea.numero, tarea.forma,
                prueba->sumados ? tarea.valor.cuanto : vale, prueba->pasos[p]);
        escribe_medias(salida, tarea.medidas, p, cuantos_pasos);
      }
    else
      for (size_t i = 0; i < tarea.medidas.size(); i++) {
        fprintf(salida, "%d,%.3f,%zu,%d", tarea.forma, vale, i / cuantos_pasos,
                prueba->pasos[i % cuantos_pasos]);
        escribe_medida(salida, tarea.medidas[i]);
      }
  }
  fclose(salida);
  if (!orden.tiene("--hojas")) return 0;
  FILE* hojas = fopen(orden.opciones.at("--hojas").c_str(), "wb");
  if (!hojas) falla("no puedo escribir en " + orden.opciones.at("--hojas"));
  for (const Tarea& tarea : tareas)
    fwrite(tarea.hojas.data(), sizeof(float), tarea.hojas.size(), hojas);
  fclose(hojas);
}
