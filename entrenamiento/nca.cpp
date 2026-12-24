// El entrenador de la que escribe: un autómata celular neuronal, con las derivadas escritas a mano.
//
//   g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp nca.cpp -o nca
//   ./nca red.bin --hasta-vuelta 5000 --lote 10 --pasos 40 66
//   ./nca --ayuda
//
// En cada vuelta saca unas cuantas hojas de las que tiene guardadas, deja que la red dé unos pasos
// en cada una, mira en qué se diferencian de la forma que les tocaba y corrige sus números.
//
// Lee T.bin (los dibujos), S.bin (la célula de la que nace cada forma) y peso.bin (cuánto practica
// cada una). Los de las letras los escribe targets.py; los de la marca, nuevared/glifos.py, y los
// del símbolo en nueve placas, placas/bin.py.
//
// La hoja: 40 x 40 células con un marco vacío alrededor, para no preguntar por los bordes. Cada
// célula son 16 números: 0 cuánta letra hay, 1 relieve, 2 tono, y trece más que usa como quiere.
// Los 16 caben en un registro de AVX-512, y por eso todo va de célula en célula. En un procesador
// sin AVX-512 no compila.
//
// -fno-finite-math-only hace falta: sin eso, -ffast-math da por hecho que ningún número se desborda
// y quita las comprobaciones de que no ha pasado.
//
// Con OMP_NUM_THREADS=1 y la misma semilla salen siempre los mismos números. Con más hilos cambia
// el orden de las sumas, y dos tiradas se van separando.
#include <immintrin.h>
#include <omp.h>
#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <functional>
#include <limits>
#include <map>
#include <memory>
#include <random>
#include <string>
#include <vector>
using namespace std;

#ifndef __AVX512F__
#  error "hace falta un procesador con AVX-512, y -march=native"
#endif

// La hoja
constexpr int LADO = 40;         // células de lado
constexpr int ANCHO = LADO + 2;  // lo mismo, con el marco
constexpr int CELULAS = LADO * LADO;
constexpr int CELULAS_Y_MARCO = ANCHO * ANCHO;
constexpr int CANALES = 16;        // números de cada célula
constexpr int DIBUJADOS = 3;       // los que se comparan con la forma: letra, relieve y tono
constexpr float LETRA_VIVA = .1f;  // con más letra que esto, una célula da vida a las de alrededor

// La red
constexpr int VISTA = 3 * CANALES;  // números que ve una célula
constexpr int OCULTAS = 128;        // números intermedios
constexpr int MAX_FORMAS = 64;
constexpr int REGISTRO = 16;  // números que caben en un registro de AVX-512
static_assert(CANALES == REGISTRO);

constexpr int VUELTAS_ENTRE_COPIAS = 200;
constexpr int VUELTAS_POR_LINEA = 100;

[[noreturn]] static void para(const string& por_que) {
  fprintf(stderr, "nca: %s\n", por_que.c_str());
  exit(1);
}

// Todos los números que se aprenden. Lo que ve una célula son 48: sus 16 y cuánto cambian de
// izquierda a derecha y de arriba abajo. pesos1 y sesgo los pasan a 128 números intermedios, y
// pesos2 convierte esos en el cambio de la célula. gen es lo único propio de cada forma: 128
// números que se suman al sesgo.
struct alignas(64) Red {
  float pesos1[VISTA][OCULTAS];
  float sesgo[OCULTAS];
  float pesos2[OCULTAS][CANALES];
  float gen[MAX_FORMAS][OCULTAS];
};
constexpr size_t NUMEROS = sizeof(Red) / sizeof(float);

// Todos seguidos, para recorrerlos sin distinguir de qué bloque son.
static float* en_fila(Red& red) {
  return reinterpret_cast<float*>(&red);
}
static const float* en_fila(const Red& red) {
  return reinterpret_cast<const float*>(&red);
}

// Lo que lleva dentro un fichero de pesos: la red, las dos medias de Adam y la vuelta, para poder
// seguir donde se dejó.
struct Estado {
  Red red;
  Red media;
  Red media_de_cuadrados;
  long vuelta = 0;
};

using Celula = float[CANALES];
struct alignas(64) Hoja {
  Celula celula[CELULAS_Y_MARCO];
};

// El lugar de una célula en la hoja con marco.
constexpr int sitio(int fila, int columna) {
  return (fila + 1) * ANCHO + columna + 1;
}
constexpr int sitio(int cual) {
  return sitio(cual / LADO, cual % LADO);
}

// Pasos que le quedan despierta a cada célula. El marco siempre está a cero.
struct Reloj {
  short quedan[CELULAS_Y_MARCO];
};

// Lo que hay que recordar de un paso para poder recorrerlo hacia atrás.
struct Paso {
  int cuantas;            // células que cambiaron
  int donde[CELULAS];     // el sitio de cada una
  uint8_t viva[CELULAS];  // de toda la hoja, las que siguen vivas al acabar el paso
  alignas(64) float vista[CELULAS][VISTA];
  alignas(64) float ocultas[CELULAS][OCULTAS];
};

struct Azar {
  uint64_t estado;
  uint32_t entero() {
    estado ^= estado << 13;
    estado ^= estado >> 7;
    estado ^= estado << 17;
    return estado >> 32;
  }
  float entre_0_y_1() { return entero() * 2.3283064e-10f; }
};

// -------------------------------------------------------------------------------------------------
// Un paso de la hoja, hacia delante
// -------------------------------------------------------------------------------------------------

// Una célula está viva si ella o una vecina tiene bastante letra. Lo demás se borra en cada paso:
// así solo se crece desde el borde de lo que ya hay.
static void busca_vivas(const Hoja& hoja, uint8_t* viva) {
  float letra[CELULAS_Y_MARCO];
  float mayor_en_fila[CELULAS_Y_MARCO];
  for (int i = 0; i < CELULAS_Y_MARCO; i++) letra[i] = hoja.celula[i][0];
  for (int fila = 0; fila < ANCHO; fila++)
    for (int columna = 1; columna <= LADO; columna++) {
      const float* aqui = &letra[fila * ANCHO + columna];
      mayor_en_fila[fila * ANCHO + columna] = max(max(aqui[-1], aqui[0]), aqui[1]);
    }
  for (int fila = 0; fila < LADO; fila++)
    for (int columna = 0; columna < LADO; columna++) {
      const float* aqui = &mayor_en_fila[sitio(fila, columna)];
      const float mayor = max(max(aqui[-ANCHO], aqui[0]), aqui[ANCHO]);
      viva[fila * LADO + columna] = mayor > LETRA_VIVA;
    }
}

// Lo que ve una célula: sus 16 números y cuánto cambian a lo ancho y a lo alto entre sus vecinas.
static inline void mira(const Celula* celula, float* vista) {
  const __m512 doble = _mm512_set1_ps(2);
  const __m512 octavo = _mm512_set1_ps(.125f);
  const auto lee = [celula](int filas, int columnas) {
    return _mm512_load_ps(celula[filas * ANCHO + columnas]);
  };
  // la del medio cuenta el doble que las de las esquinas
  const auto lado = [doble](__m512 medio, __m512 esquina, __m512 otra_esquina) {
    return _mm512_add_ps(_mm512_fmadd_ps(doble, medio, esquina), otra_esquina);
  };
  const __m512 izquierda = lado(lee(0, -1), lee(-1, -1), lee(1, -1));
  const __m512 derecha = lado(lee(0, 1), lee(-1, 1), lee(1, 1));
  const __m512 arriba = lado(lee(-1, 0), lee(-1, -1), lee(-1, 1));
  const __m512 abajo = lado(lee(1, 0), lee(1, -1), lee(1, 1));
  _mm512_store_ps(vista, lee(0, 0));
  _mm512_store_ps(vista + CANALES, _mm512_mul_ps(octavo, _mm512_sub_ps(derecha, izquierda)));
  _mm512_store_ps(vista + 2 * CANALES, _mm512_mul_ps(octavo, _mm512_sub_ps(abajo, arriba)));
}

// De lo que ve a los números intermedios. Los negativos se quedan en cero.
static inline void calcula_ocultas(const Red& red, const float* sesgo, const float* vista,
                                   float* ocultas) {
  // De cuatro en cuatro registros, para que las sumas no pasen por la memoria.
  constexpr int A_LA_VEZ = 4;
  static_assert(OCULTAS % (A_LA_VEZ * REGISTRO) == 0);
  for (int desde = 0; desde < OCULTAS; desde += A_LA_VEZ * REGISTRO) {
    __m512 suma[A_LA_VEZ];
    for (int r = 0; r < A_LA_VEZ; r++) suma[r] = _mm512_load_ps(sesgo + desde + r * REGISTRO);
    for (int k = 0; k < VISTA; k++) {
      const __m512 visto = _mm512_set1_ps(vista[k]);
      const float* pesos = red.pesos1[k] + desde;
      for (int r = 0; r < A_LA_VEZ; r++)
        suma[r] = _mm512_fmadd_ps(visto, _mm512_load_ps(pesos + r * REGISTRO), suma[r]);
    }
    for (int r = 0; r < A_LA_VEZ; r++)
      _mm512_store_ps(ocultas + desde + r * REGISTRO, _mm512_max_ps(suma[r], _mm512_setzero_ps()));
  }
}

// De los números intermedios a cuánto cambia la célula.
static inline void calcula_cambio(const Red& red, const float* ocultas, float* cambio) {
  // Cuatro sumas a la vez, para no esperar a que acabe una antes de empezar la siguiente.
  __m512 suma[4] = {_mm512_setzero_ps(), _mm512_setzero_ps(), _mm512_setzero_ps(),
                    _mm512_setzero_ps()};
  for (int k = 0; k < OCULTAS; k += 4)
    for (int s = 0; s < 4; s++)
      suma[s] = _mm512_fmadd_ps(_mm512_set1_ps(ocultas[k + s]), _mm512_load_ps(red.pesos2[k + s]),
                                suma[s]);
  _mm512_store_ps(cambio,
                  _mm512_add_ps(_mm512_add_ps(suma[0], suma[1]), _mm512_add_ps(suma[2], suma[3])));
}

// El sueño, con la misma regla que nucleo.h: cada célula se queda con lo suyo o con lo de la vecina
// más despierta menos uno, y en cada paso baja uno.
static void avanza_reloj(Reloj& reloj) {
  const Reloj antes = reloj;
  for (int fila = 0; fila < LADO; fila++)
    for (int columna = 0; columna < LADO; columna++) {
      const short* aqui = &antes.quedan[sitio(fila, columna)];
      int mas_despierta = 0;
      for (int f = -1; f <= 1; f++)
        for (int c = -1; c <= 1; c++) mas_despierta = max<int>(mas_despierta, aqui[f * ANCHO + c]);
      const int quedan = max<int>(aqui[0], mas_despierta - 1);
      reloj.quedan[sitio(fila, columna)] = max(quedan - 1, 0);
    }
}

// Un paso de la hoja. Cambia la mitad de las células vivas, elegidas al azar: así no dependen de ir
// a la vez. Sin parcela, la forma puede crecer por toda la hoja; sin reloj, las células no se
// duermen nunca.
static void da_paso(const Red& red, const float* gen, const uint8_t* parcela, Hoja& hoja,
                    Reloj* reloj, Paso& paso, Azar& azar) {
  uint8_t viva_antes[CELULAS];
  busca_vivas(hoja, viva_antes);
  int cuantas = 0;
  for (int i = 0; i < CELULAS; i++) {
    if (!viva_antes[i]) continue;
    // se sortea también por las dormidas: quién cambia no depende de quién duerme
    const bool le_toca = azar.entero() & 1;
    if (!le_toca || (reloj && reloj->quedan[sitio(i)] == 0)) continue;
    paso.donde[cuantas] = sitio(i);
    mira(&hoja.celula[sitio(i)], paso.vista[cuantas]);
    cuantas++;
  }
  paso.cuantas = cuantas;

  alignas(64) float sesgo[OCULTAS];
  for (int k = 0; k < OCULTAS; k++) sesgo[k] = red.sesgo[k] + gen[k];
  alignas(64) Celula cambio[CELULAS];
  for (int i = 0; i < cuantas; i++) {
    calcula_ocultas(red, sesgo, paso.vista[i], paso.ocultas[i]);
    calcula_cambio(red, paso.ocultas[i], cambio[i]);
  }
  for (int i = 0; i < cuantas; i++) {
    float* celula = hoja.celula[paso.donde[i]];
    for (int c = 0; c < CANALES; c++) celula[c] += cambio[i][c];
  }

  uint8_t viva_despues[CELULAS];
  busca_vivas(hoja, viva_despues);
  for (int i = 0; i < CELULAS; i++) {
    paso.viva[i] = viva_antes[i] && viva_despues[i] && (!parcela || parcela[i]);
    if (!paso.viva[i]) memset(hoja.celula[sitio(i)], 0, sizeof(Celula));
  }
  if (reloj) avanza_reloj(*reloj);
}

// -------------------------------------------------------------------------------------------------
// El mismo paso, hacia atrás
// -------------------------------------------------------------------------------------------------
// Las tres funciones de deshace_paso son las derivadas de calcula_cambio, calcula_ocultas y mira.
// Cada una recibe cuánto cambia el error por cada número que salía de la suya y lo pasa a los que
// entraban. De camino suma en el gradiente lo que toca a cada número de la red.

static inline void atras_cambio(const Red& red, const float* ocultas, const float* error_cambio,
                                float* error_ocultas, Red& gradiente) {
  const __m512 error = _mm512_load_ps(error_cambio);
  for (int k = 0; k < OCULTAS; k++) {
    if (ocultas[k] > 0) {
      float* acumulado = gradiente.pesos2[k];
      _mm512_store_ps(
          acumulado, _mm512_fmadd_ps(_mm512_set1_ps(ocultas[k]), error, _mm512_load_ps(acumulado)));
      error_ocultas[k] = _mm512_reduce_add_ps(_mm512_mul_ps(error, _mm512_load_ps(red.pesos2[k])));
    } else {
      error_ocultas[k] = 0;
    }
  }
}

static inline void atras_ocultas(const Red& red, const float* vista, const float* error_ocultas,
                                 float* error_vista, Red& gradiente) {
  constexpr int REGISTROS = OCULTAS / REGISTRO;
  __m512 error[REGISTROS];
  for (int r = 0; r < REGISTROS; r++) {
    error[r] = _mm512_load_ps(error_ocultas + r * REGISTRO);
    float* acumulado = gradiente.sesgo + r * REGISTRO;
    _mm512_store_ps(acumulado, _mm512_add_ps(error[r], _mm512_load_ps(acumulado)));
  }
  for (int k = 0; k < VISTA; k++) {
    const __m512 visto = _mm512_set1_ps(vista[k]);
    const float* pesos = red.pesos1[k];
    __m512 suma[2] = {_mm512_setzero_ps(), _mm512_setzero_ps()};
    for (int r = 0; r < REGISTROS; r += 2)
      for (int s = 0; s < 2; s++) {
        const int desde = (r + s) * REGISTRO;
        float* acumulado = gradiente.pesos1[k] + desde;
        _mm512_store_ps(acumulado, _mm512_fmadd_ps(visto, error[r + s], _mm512_load_ps(acumulado)));
        suma[s] = _mm512_fmadd_ps(error[r + s], _mm512_load_ps(pesos + desde), suma[s]);
      }
    error_vista[k] = _mm512_reduce_add_ps(_mm512_add_ps(suma[0], suma[1]));
  }
}

static inline void atras_mira(const float* error_vista, Celula* error_celula) {
  const auto suma = [error_celula](int filas, int columnas, __m512 cuanto) {
    float* celula = error_celula[filas * ANCHO + columnas];
    _mm512_store_ps(celula, _mm512_add_ps(_mm512_load_ps(celula), cuanto));
  };
  const auto menos = [](__m512 numero) { return _mm512_sub_ps(_mm512_setzero_ps(), numero); };
  const __m512 octavo = _mm512_set1_ps(.125f);
  const __m512 a_lo_ancho = _mm512_mul_ps(octavo, _mm512_load_ps(error_vista + CANALES));
  const __m512 a_lo_alto = _mm512_mul_ps(octavo, _mm512_load_ps(error_vista + 2 * CANALES));
  const __m512 doble_ancho = _mm512_add_ps(a_lo_ancho, a_lo_ancho);
  const __m512 doble_alto = _mm512_add_ps(a_lo_alto, a_lo_alto);
  suma(0, 0, _mm512_load_ps(error_vista));
  suma(0, 1, doble_ancho);
  suma(0, -1, menos(doble_ancho));
  suma(1, 0, doble_alto);
  suma(-1, 0, menos(doble_alto));
  suma(-1, 1, _mm512_sub_ps(a_lo_ancho, a_lo_alto));
  suma(1, 1, _mm512_add_ps(a_lo_ancho, a_lo_alto));
  suma(-1, -1, menos(_mm512_add_ps(a_lo_ancho, a_lo_alto)));
  suma(1, -1, _mm512_sub_ps(a_lo_alto, a_lo_ancho));
}

// error entra con cuánto cambia el error por cada número de la hoja al acabar el paso y sale con lo
// mismo al empezarlo. Qué células están vivas se trata como fijo.
static void deshace_paso(const Red& red, const Paso& paso, Hoja& error, Red& gradiente) {
  for (int i = 0; i < CELULAS; i++)
    if (!paso.viva[i]) memset(error.celula[sitio(i)], 0, sizeof(Celula));
  // copiado antes de empezar, porque cada célula va a sumar lo suyo en las de alrededor
  alignas(64) Celula error_cambio[CELULAS];
  for (int i = 0; i < paso.cuantas; i++)
    memcpy(error_cambio[i], error.celula[paso.donde[i]], sizeof(Celula));
  for (int i = 0; i < paso.cuantas; i++) {
    alignas(64) float error_ocultas[OCULTAS];
    alignas(64) float error_vista[VISTA];
    atras_cambio(red, paso.ocultas[i], error_cambio[i], error_ocultas, gradiente);
    atras_ocultas(red, paso.vista[i], error_ocultas, error_vista, gradiente);
    atras_mira(error_vista, &error.celula[paso.donde[i]]);
  }
}

// -------------------------------------------------------------------------------------------------
// Lo que se elige al lanzarlo
// -------------------------------------------------------------------------------------------------

static const char AYUDA[] = R"(uso: nca RED.bin [opciones]

Entrena la red que escribe y la guarda en RED.bin cada 200 vueltas y al acabar.
Hay que decirle cuándo acaba: --hasta-vuelta, --minutos o las dos.

  --desde FICHERO      sigue donde se quedó esa red; si no se dice, empieza de cero
  --hasta-vuelta N     acaba en la vuelta N, contando las que ya trae la red
  --minutos M          acaba a los M minutos
  --semilla N          la del azar (1)
  --momento N FICHERO  guarda también la red tal como está en la vuelta N (se puede repetir)

Qué practica:
  --formas CARPETA     donde están T.bin (los dibujos) y S.bin (de qué célula nace cada forma) (.)
  --parcelas FICHERO   en qué células puede crecer cada forma; si no se dice, en todas
  --practica FICHERO   cuánto practica cada forma (peso.bin, en la carpeta de las formas)
  --solo-formas A B    practican solo las formas de la A a la B, todas por igual
  --genes-de N         las de --solo-formas empiezan con los 128 números de la forma N
  --solo-genes         mueve solo los 128 números de cada forma; los comunes no se tocan

Cómo practica:
  --ritmo R            cuánto se mueven los números en cada vuelta (0.002)
  --baja-ritmo V1 V2   el ritmo baja a 0,35 R en la vuelta V1 y a 0,1 R en la V2 (3000 8000)
  --lote N             hojas por vuelta (16)
  --pasos MIN MAX      cuántos pasos da cada hoja, al azar (40 68)
  --sin-averias        no rompe ninguna hoja
  --sin-memoria        cada hoja empieza siempre de una célula, y así tampoco hay averías
  --vida-larga N       las hojas viven hasta N pasos: guarda la mitad y siembra muchas menos
  --dormir             las células se duermen al acabar; solo se rompen las hojas dormidas
  --vigilia N          con --dormir, pasos que está despierta una célula nueva o herida (120)
  --heridas N          con --dormir, las que se le hacen a una hoja antes de empezar otra (3)
)";

struct Momento {
  long vuelta;
  string fichero;
};

struct Receta {
  string salida;
  vector<Momento> momentos;
  string desde;
  string formas = ".";
  string parcelas;
  string practica;
  double minutos = numeric_limits<double>::max();
  long hasta_vuelta = numeric_limits<long>::max();
  int semilla = 1;
  int primera_forma = -1;  // -1: practican todas, según el fichero de práctica
  int ultima_forma = -1;
  int genes_de = -1;
  bool solo_genes = false;
  float ritmo = 2e-3f;
  int baja_a_035 = 3000;
  int baja_a_01 = 8000;
  int lote = 16;
  int pasos_min = 40;
  int pasos_max = 68;
  bool averias = true;
  bool memoria = true;
  int vida_larga = 0;  // pasos; con 0, vida normal
  bool dormir = false;
  int vigilia = 120;
  int heridas = 3;
};

// La línea de órdenes, palabra a palabra.
class Ordenes {
 public:
  Ordenes(int cuantas, char** palabras) : palabras_(palabras + 1, palabras + cuantas) {}
  bool quedan() const { return siguiente_ < palabras_.size(); }
  string palabra() {
    if (!quedan()) para("falta un valor detrás de " + palabras_.back());
    return palabras_[siguiente_++];
  }
  double numero() {
    const string texto = palabra();
    char* resto;
    const double valor = strtod(texto.c_str(), &resto);
    if (texto.empty() || *resto) para("«" + texto + "» no es un número");
    return valor;
  }
  // Ninguna opción pide un entero negativo.
  int entero() {
    const double valor = numero();
    if (valor != floor(valor) || valor < 0 || valor > numeric_limits<int>::max())
      para("«" + palabras_[siguiente_ - 1] + "» no es un número entero, de cero en adelante");
    return valor;
  }

 private:
  vector<string> palabras_;
  size_t siguiente_ = 0;
};

static void comprueba(const Receta& receta) {
  if (receta.salida.empty()) para("falta el fichero en el que guardar la red (--ayuda)");
  const Receta de_serie;
  if (receta.minutos == de_serie.minutos && receta.hasta_vuelta == de_serie.hasta_vuelta)
    para("hay que decirle cuándo acaba: --hasta-vuelta o --minutos");
  if (receta.minutos <= 0) para("--minutos tiene que ser mayor que cero");
  if (receta.lote < 1) para("--lote tiene que ser al menos 1");
  if (receta.pasos_min < 1 || receta.pasos_max < receta.pasos_min)
    para("--pasos pide dos números, el menor delante");
  if (receta.baja_a_01 < receta.baja_a_035)
    para("--baja-ritmo pide dos vueltas, la primera delante");
  if (receta.genes_de >= 0 && receta.primera_forma < 0) para("--genes-de va con --solo-formas");
  if (receta.dormir && (!receta.averias || !receta.memoria || receta.vida_larga))
    para("--dormir no se junta con --sin-averias, --sin-memoria ni --vida-larga");
  if (!receta.dormir && (receta.vigilia != de_serie.vigilia || receta.heridas != de_serie.heridas))
    para("--vigilia y --heridas van con --dormir");
  if (receta.vigilia < 1 || receta.vigilia > numeric_limits<short>::max())
    para("--vigilia va de 1 a " + to_string(numeric_limits<short>::max()));
}

static Receta lee_receta(int cuantas, char** palabras) {
  Receta receta;
  Ordenes ordenes(cuantas, palabras);
  const map<string, function<void()>> opciones = {
      {"--desde", [&] { receta.desde = ordenes.palabra(); }},
      {"--hasta-vuelta", [&] { receta.hasta_vuelta = ordenes.entero(); }},
      {"--minutos", [&] { receta.minutos = ordenes.numero(); }},
      {"--semilla", [&] { receta.semilla = ordenes.entero(); }},
      // entre llaves, las palabras se leen en este orden
      {"--momento", [&] { receta.momentos.push_back({ordenes.entero(), ordenes.palabra()}); }},
      {"--formas", [&] { receta.formas = ordenes.palabra(); }},
      {"--parcelas", [&] { receta.parcelas = ordenes.palabra(); }},
      {"--practica", [&] { receta.practica = ordenes.palabra(); }},
      {"--solo-formas",
       [&] {
         receta.primera_forma = ordenes.entero();
         receta.ultima_forma = ordenes.entero();
       }},
      {"--genes-de", [&] { receta.genes_de = ordenes.entero(); }},
      {"--solo-genes", [&] { receta.solo_genes = true; }},
      {"--ritmo", [&] { receta.ritmo = ordenes.numero(); }},
      {"--baja-ritmo",
       [&] {
         receta.baja_a_035 = ordenes.entero();
         receta.baja_a_01 = ordenes.entero();
       }},
      {"--lote", [&] { receta.lote = ordenes.entero(); }},
      {"--pasos",
       [&] {
         receta.pasos_min = ordenes.entero();
         receta.pasos_max = ordenes.entero();
       }},
      {"--sin-averias", [&] { receta.averias = false; }},
      {"--sin-memoria", [&] { receta.memoria = false; }},
      {"--vida-larga", [&] { receta.vida_larga = ordenes.entero(); }},
      {"--dormir", [&] { receta.dormir = true; }},
      {"--vigilia", [&] { receta.vigilia = ordenes.entero(); }},
      {"--heridas", [&] { receta.heridas = ordenes.entero(); }},
  };
  while (ordenes.quedan()) {
    const string que = ordenes.palabra();
    if (que == "--ayuda") {
      fputs(AYUDA, stdout);
      exit(0);
    }
    const auto opcion = opciones.find(que);
    if (opcion != opciones.end())
      opcion->second();
    else if (que[0] != '-' && receta.salida.empty())
      receta.salida = que;
    else
      para("no entiendo «" + que + "» (--ayuda)");
  }
  comprueba(receta);
  return receta;
}

// -------------------------------------------------------------------------------------------------
// Ficheros
// -------------------------------------------------------------------------------------------------

template <class Numero>
static vector<Numero> lee_fichero(const string& nombre) {
  FILE* fichero = fopen(nombre.c_str(), "rb");
  if (!fichero) para("falta " + nombre);
  fseek(fichero, 0, SEEK_END);
  vector<Numero> numeros(ftell(fichero) / sizeof(Numero));
  rewind(fichero);
  const size_t leidos = fread(numeros.data(), sizeof(Numero), numeros.size(), fichero);
  fclose(fichero);
  if (leidos != numeros.size()) para(nombre + " está cortado");
  return numeros;
}

struct Formas {
  int cuantas;
  vector<float> dibujos;     // de cada célula, cuánta letra, relieve y tono tiene que tener
  vector<int> semillas;      // fila y columna de la célula de la que nace cada forma
  vector<uint8_t> parcelas;  // las células en las que puede crecer cada una; vacío, en todas

  const float* dibujo(int forma) const { return &dibujos[size_t(forma) * CELULAS * DIBUJADOS]; }
  int semilla(int forma) const { return sitio(semillas[forma * 2], semillas[forma * 2 + 1]); }
  const uint8_t* parcela(int forma) const {
    return parcelas.empty() ? nullptr : &parcelas[size_t(forma) * CELULAS];
  }
};

static Formas lee_formas(const string& carpeta, const string& parcelas) {
  Formas formas;
  formas.semillas = lee_fichero<int>(carpeta + "/S.bin");
  formas.dibujos = lee_fichero<float>(carpeta + "/T.bin");
  formas.cuantas = formas.semillas.size() / 2;
  const size_t celulas = size_t(formas.cuantas) * CELULAS;
  if (formas.cuantas < 1 || formas.cuantas > MAX_FORMAS ||
      formas.dibujos.size() != celulas * DIBUJADOS)
    para("T.bin y S.bin de " + carpeta + " no son de las mismas formas");
  if (!parcelas.empty()) {
    formas.parcelas = lee_fichero<uint8_t>(parcelas);
    if (formas.parcelas.size() != celulas) para(parcelas + " no es de las formas de " + carpeta);
  }
  return formas;
}

// Cuánto practica cada forma. Las que tienen 0 no se entrenan.
static vector<float> lee_practica(const Receta& receta, int formas) {
  if (receta.primera_forma >= 0) {
    if (receta.ultima_forma < receta.primera_forma || receta.ultima_forma >= formas)
      para("--solo-formas: las formas van de la 0 a la " + to_string(formas - 1));
    vector<float> practica(formas, 0);
    fill(&practica[receta.primera_forma], &practica[receta.ultima_forma] + 1, 1);
    return practica;
  }
  const string nombre = receta.practica.empty() ? receta.formas + "/peso.bin" : receta.practica;
  vector<float> practica = lee_fichero<float>(nombre);
  if (int(practica.size()) != formas) para(nombre + " no es de estas formas");
  return practica;
}

static void lee_red(const string& nombre, Estado& estado) {
  FILE* fichero = fopen(nombre.c_str(), "rb");
  if (!fichero) para("falta " + nombre);
  for (Red* parte : {&estado.red, &estado.media, &estado.media_de_cuadrados})
    if (fread(parte, sizeof(Red), 1, fichero) != 1) para(nombre + " está cortado");
  if (fread(&estado.vuelta, sizeof estado.vuelta, 1, fichero) != 1) para(nombre + " está cortado");
  fclose(fichero);
}

// Primero en otro fichero y luego el cambio de nombre: si algo falla a mitad, queda el anterior.
static bool guarda_red(const string& nombre, const Estado& estado) {
  const string a_medias = nombre + ".tmp";
  bool bien = false;
  if (FILE* fichero = fopen(a_medias.c_str(), "wb")) {
    for (const Red* parte : {&estado.red, &estado.media, &estado.media_de_cuadrados})
      fwrite(parte, sizeof(Red), 1, fichero);
    fwrite(&estado.vuelta, sizeof estado.vuelta, 1, fichero);
    const bool escrito = !ferror(fichero);
    bien = fclose(fichero) == 0 && escrito && rename(a_medias.c_str(), nombre.c_str()) == 0;
  }
  if (!bien) perror(nombre.c_str());
  return bien;
}

// La red de partida: al azar, y con pesos2 a cero, para que la primera red no haga nada en vez de
// hacer ruido.
static void empieza_al_azar(Red& red, int formas, mt19937& azar) {
  normal_distribution<float> normal;
  for (auto& fila : red.pesos1)
    for (float& numero : fila) numero = normal(azar) / sqrt(float(VISTA));
  for (int forma = 0; forma < formas; forma++)
    for (float& numero : red.gen[forma]) numero = normal(azar) * .35f;
}

// Las formas nuevas aprenden antes si empiezan con los números de otra que ya sale.
static void copia_genes(Red& red, const Receta& receta, int formas) {
  if (receta.genes_de >= formas) para("--genes-de: no hay tantas formas");
  for (int forma = receta.primera_forma; forma <= receta.ultima_forma; forma++)
    copy_n(red.gen[receta.genes_de], OCULTAS, red.gen[forma]);
}

// -------------------------------------------------------------------------------------------------
// Las hojas guardadas
// -------------------------------------------------------------------------------------------------

// Cuánto pesa cada cosa en el error: la forma, más que el relieve y el tono.
static const float PESO_CANAL[DIBUJADOS] = {1.4f, .8f, .8f};

static float mide_error(const Hoja& hoja, const float* dibujo) {
  double suma = 0;
  for (int i = 0; i < CELULAS; i++) {
    const float* celula = hoja.celula[sitio(i)];
    for (int c = 0; c < DIBUJADOS; c++) {
      const float diferencia = celula[c] - dibujo[i * DIBUJADOS + c];
      suma += PESO_CANAL[c] * diferencia * diferencia;
    }
  }
  return suma / (CELULAS * DIBUJADOS);
}

// Con qué empieza el camino hacia atrás: cuánto cambia el error por cada número de la hoja final.
static void deriva_error(const Hoja& hoja, const float* dibujo, int lote, Hoja& error) {
  memset(&error, 0, sizeof error);
  for (int i = 0; i < CELULAS; i++) {
    const float* celula = hoja.celula[sitio(i)];
    float* derivada = error.celula[sitio(i)];
    for (int c = 0; c < DIBUJADOS; c++)
      derivada[c] = 2 * PESO_CANAL[c] * (celula[c] - dibujo[i * DIBUJADOS + c]) /
                    (CELULAS * DIBUJADOS) / lote;
    // un empujón hacia dentro a lo que se sale de más o menos 2, para que no crezca sin freno
    for (int c = 0; c < CANALES; c++) {
      if (celula[c] > 2) derivada[c] += .05f / (CELULAS * CANALES) / lote;
      if (celula[c] < -2) derivada[c] -= .05f / (CELULAS * CANALES) / lote;
    }
  }
}

// La hoja vacía con una sola célula encendida.
static void siembra(Hoja& hoja, int donde) {
  memset(&hoja, 0, sizeof hoja);
  fill_n(hoja.celula[donde], CANALES, 1.f);
}

// Una hoja que sigue viva de una vuelta a otra.
struct Ejemplar {
  Hoja hoja;
  Reloj reloj;  // solo se mira con --dormir
  int forma;
  int edad;     // pasos desde que se sembró
  int heridas;  // las que se le han hecho desde entonces
};

struct Elegida {
  float error;
  int cual;
};

// La memoria larga: varias hojas de cada forma, que no se borran al acabar la vuelta. De practicar
// siempre desde la semilla saldría una red que hace la letra y no sabe mantenerla.
class Deposito {
 public:
  Deposito(const Formas& formas, const vector<float>& practica, const Receta& receta)
      : formas_(formas), practica_(practica), vigilia_(receta.vigilia) {
    const int por_forma = receta.vida_larga ? 8 : 16;
    ejemplares_.resize(size_t(formas.cuantas) * por_forma);
    for (size_t i = 0; i < ejemplares_.size(); i++) {
      ejemplares_[i].forma = i % formas.cuantas;
      empieza_de_nuevo(ejemplares_[i]);
    }
    const int practican = count_if(practica.begin(), practica.end(), [](float p) { return p > 0; });
    if (receta.lote > practican * por_forma)
      para("--lote: solo hay " + to_string(practican * por_forma) + " hojas de las que practican");
  }

  Ejemplar& operator[](int cual) { return ejemplares_[cual]; }

  void empieza_de_nuevo(Ejemplar& ejemplar) {
    const int semilla = formas_.semilla(ejemplar.forma);
    siembra(ejemplar.hoja, semilla);
    memset(&ejemplar.reloj, 0, sizeof ejemplar.reloj);
    ejemplar.reloj.quedan[semilla] = vigilia_;
    ejemplar.edad = 0;
    ejemplar.heridas = 0;
  }

  // Saca «lote» hojas distintas, más de las formas que más practican, ordenadas de peor a mejor.
  vector<Elegida> saca(int lote, mt19937& azar) {
    const float la_que_mas = *max_element(practica_.begin(), practica_.end());
    vector<Elegida> elegidas;
    while (int(elegidas.size()) < lote) {
      const int cual = azar() % ejemplares_.size();
      const int forma = ejemplares_[cual].forma;
      if ((azar() % 4096) / 4096.f * la_que_mas >= practica_[forma]) continue;
      const bool repetida = any_of(elegidas.begin(), elegidas.end(),
                                   [cual](const Elegida& otra) { return otra.cual == cual; });
      if (repetida) continue;
      elegidas.push_back({mide_error(ejemplares_[cual].hoja, formas_.dibujo(forma)), cual});
    }
    // las recién sembradas de una misma forma empatan; por orden, para que siempre salga igual
    sort(elegidas.begin(), elegidas.end(), [](const Elegida& una, const Elegida& otra) {
      return una.error != otra.error ? una.error > otra.error : una.cual < otra.cual;
    });
    return elegidas;
  }

  double edad_media() const {
    double suma = 0;
    for (const Ejemplar& ejemplar : ejemplares_) suma += ejemplar.edad;
    return suma / ejemplares_.size();
  }
  int edad_mayor() const {
    int mayor = 0;
    for (const Ejemplar& ejemplar : ejemplares_) mayor = max(mayor, ejemplar.edad);
    return mayor;
  }

 private:
  const Formas& formas_;
  const vector<float>& practica_;
  const int vigilia_;
  vector<Ejemplar> ejemplares_;
};

// -------------------------------------------------------------------------------------------------
// Lo que se les hace a las hojas antes de practicar
// -------------------------------------------------------------------------------------------------

struct Disco {
  float radio, fila, columna;
  bool contiene(int f, int c) const {
    return (f - fila) * (f - fila) + (c - columna) * (c - columna) < radio * radio;
  }
};

static Disco sortea_disco(Azar& azar) {
  Disco disco;
  disco.radio = 4 + azar.entre_0_y_1() * 8;
  disco.fila = 6 + azar.entre_0_y_1() * (LADO - 12);
  disco.columna = 6 + azar.entre_0_y_1() * (LADO - 12);
  return disco;
}

// Como en el examen, con el centro sobre la forma. Si en 200 intentos no cae encima, vale el
// último.
static Disco sortea_disco_sobre(const float* dibujo, Azar& azar) {
  Disco disco;
  for (int intento = 0; intento < 200; intento++) {
    disco = sortea_disco(azar);
    const int centro = int(disco.fila + .5f) * LADO + int(disco.columna + .5f);
    if (dibujo[centro * DIBUJADOS] > .5f) break;
  }
  return disco;
}

// Borra lo que hay en el disco y despierta a esas células.
static void arranca(Ejemplar& ejemplar, const Disco& disco, int vigilia) {
  for (int fila = 0; fila < LADO; fila++)
    for (int columna = 0; columna < LADO; columna++)
      if (disco.contiene(fila, columna)) {
        memset(ejemplar.hoja.celula[sitio(fila, columna)], 0, sizeof(Celula));
        ejemplar.reloj.quedan[sitio(fila, columna)] = vigilia;
      }
}

// Lo que se sortea para una vuelta.
struct Tanda {
  long vuelta;  // las que ya se han dado
  vector<Elegida> hojas;
  int pasos;
  int nueva1, nueva2;  // estas dos vuelven a empezar de una célula, vayan como vayan
  vector<uint64_t> semillas;
};

static Tanda sortea_tanda(long vuelta, const Receta& receta, Deposito& deposito, mt19937& azar) {
  Tanda tanda;
  tanda.vuelta = vuelta;
  tanda.hojas = deposito.saca(receta.lote, azar);
  tanda.pasos = receta.pasos_min + azar() % (receta.pasos_max - receta.pasos_min + 1);
  tanda.nueva1 = azar() % receta.lote;
  tanda.nueva2 = azar() % receta.lote;
  tanda.semillas.resize(receta.lote);
  for (uint64_t& semilla : tanda.semillas) {
    const uint64_t alta = azar();
    const uint64_t baja = azar();
    semilla = alta << 32 | baja | 1;
  }
  return tanda;
}

// Las que van muy mal vuelven a la semilla, y además dos al azar. Al tercio que mejor va se le hace
// una avería, pero no en las 400 primeras vueltas, cuando la red todavía no sabe crecer. Con vida
// larga solo vuelven las que van mal, las que pasan de la edad y una al azar cada cuatro vueltas.
static void prepara(Ejemplar& ejemplar, int puesto, const Tanda& tanda, const Receta& receta,
                    Deposito& deposito, Azar& azar) {
  bool le_toca_nacer = puesto == tanda.nueva1 || puesto == tanda.nueva2;
  if (receta.vida_larga)
    le_toca_nacer =
        (puesto == tanda.nueva1 && tanda.vuelta % 4 == 0) || ejemplar.edad > receta.vida_larga;
  const bool va_mal = tanda.hojas[puesto].error > .10f;
  const bool de_las_mejores = puesto >= receta.lote - receta.lote / 3;
  if (!receta.memoria || le_toca_nacer || va_mal)
    deposito.empieza_de_nuevo(ejemplar);
  else if (receta.averias && de_las_mejores && tanda.vuelta > 400)
    arranca(ejemplar, sortea_disco(azar), receta.vigilia);
}

// Con sueño, cada hoja crece hasta dormirse, y entonces se la hiere. Después de unas cuantas
// heridas, o si va mal, se empieza otra. Devuelve si está curándose de alguna.
static bool prepara_la_que_duerme(Ejemplar& ejemplar, float error, const Formas& formas,
                                  const Receta& receta, Deposito& deposito, Azar& azar) {
  const short* quedan = ejemplar.reloj.quedan;
  const bool dormida = *max_element(quedan, quedan + CELULAS_Y_MARCO) == 0;
  const bool va_mal = error > .12f && ejemplar.edad > 70;  // las recién sembradas tienen un plazo
  if (va_mal || (dormida && ejemplar.heridas >= receta.heridas)) {
    deposito.empieza_de_nuevo(ejemplar);
  } else if (dormida) {
    arranca(ejemplar, sortea_disco_sobre(formas.dibujo(ejemplar.forma), azar), receta.vigilia);
    ejemplar.heridas++;
  }
  return ejemplar.heridas > 0;
}

// -------------------------------------------------------------------------------------------------
// Una vuelta
// -------------------------------------------------------------------------------------------------

// Lo que usa cada hilo para trabajar.
struct Taller {
  Red gradiente;
  Hoja error;
  vector<Paso> pasos;
  explicit Taller(int cuantos_pasos) : pasos(cuantos_pasos) {}
};

struct Resultado {
  float error;
  bool curandose;
};

static Resultado practica_hoja(int puesto, const Tanda& tanda, const Red& red, const Formas& formas,
                               const Receta& receta, Deposito& deposito, Taller& taller) {
  Ejemplar& ejemplar = deposito[tanda.hojas[puesto].cual];
  const int forma = ejemplar.forma;
  const float* dibujo = formas.dibujo(forma);
  Azar azar{tanda.semillas[puesto]};
  for (int i = 0; i < 8; i++) azar.entero();  // los primeros salen demasiado parecidos a la semilla

  Resultado resultado{0, false};
  if (receta.dormir)
    resultado.curandose =
        prepara_la_que_duerme(ejemplar, tanda.hojas[puesto].error, formas, receta, deposito, azar);
  else
    prepara(ejemplar, puesto, tanda, receta, deposito, azar);

  Reloj* reloj = receta.dormir ? &ejemplar.reloj : nullptr;
  for (int i = 0; i < tanda.pasos; i++)
    da_paso(red, red.gen[forma], formas.parcela(forma), ejemplar.hoja, reloj, taller.pasos[i],
            azar);
  ejemplar.edad += tanda.pasos;
  resultado.error = mide_error(ejemplar.hoja, dibujo);

  deriva_error(ejemplar.hoja, dibujo, receta.lote, taller.error);
  float sesgo_antes[OCULTAS];
  memcpy(sesgo_antes, taller.gradiente.sesgo, sizeof sesgo_antes);
  for (int i = tanda.pasos - 1; i >= 0; i--)
    deshace_paso(red, taller.pasos[i], taller.error, taller.gradiente);
  // el gen se suma al sesgo, así que le toca lo mismo que al sesgo en esta hoja
  for (int k = 0; k < OCULTAS; k++)
    taller.gradiente.gen[forma][k] += taller.gradiente.sesgo[k] - sesgo_antes[k];

  if (!isfinite(resultado.error)) deposito.empieza_de_nuevo(ejemplar);
  return resultado;
}

// Junta en el primero lo que ha sumado cada hilo.
static const Red& suma_gradientes(vector<unique_ptr<Taller>>& talleres) {
  float* total = en_fila(talleres[0]->gradiente);
  for (size_t t = 1; t < talleres.size(); t++) {
    const float* otro = en_fila(talleres[t]->gradiente);
    for (size_t i = 0; i < NUMEROS; i++) total[i] += otro[i];
  }
  return talleres[0]->gradiente;
}

static double suma_de_cuadrados(const float* numeros, size_t cuantos) {
  double suma = 0;
  for (size_t i = 0; i < cuantos; i++) suma += numeros[i] * double(numeros[i]);
  return suma;
}

// Cuánto se mueven los números en esta vuelta. Las 50 primeras van de menos a más.
static float ritmo_de(const Receta& receta, long vuelta) {
  float ritmo = receta.ritmo;
  if (vuelta >= receta.baja_a_01)
    ritmo *= .1f;
  else if (vuelta >= receta.baja_a_035)
    ritmo *= .35f;
  if (vuelta < 50) ritmo *= vuelta / 50.f;
  return ritmo;
}

// Un paso de Adam para un bloque de números. Su gradiente se lleva antes a tamaño 1: con tantos
// pasos encadenados puede salir enorme o diminuto, y así solo cuenta hacia dónde apunta.
static void mueve_bloque(Estado& estado, const Red& gradiente, size_t desde, size_t cuantos,
                         float ritmo) {
  float* numeros = en_fila(estado.red) + desde;
  float* media = en_fila(estado.media) + desde;
  float* cuadrados = en_fila(estado.media_de_cuadrados) + desde;
  const float* pendiente = en_fila(gradiente) + desde;
  const float escala = 1 / (sqrt(suma_de_cuadrados(pendiente, cuantos)) + 1e-8);
  // las dos medias empiezan en cero: esto es lo que llevan ya lleno
  const float lleno_media = 1 - pow(.9, estado.vuelta);
  const float lleno_cuadrados = 1 - pow(.999, estado.vuelta);
  for (size_t i = 0; i < cuantos; i++) {
    const float hacia = pendiente[i] * escala;
    media[i] = .9f * media[i] + .1f * hacia;
    cuadrados[i] = .999f * cuadrados[i] + .001f * hacia * hacia;
    numeros[i] -=
        ritmo * (media[i] / lleno_media) / (sqrtf(cuadrados[i] / lleno_cuadrados) + 1e-8f);
  }
}

// Corrige la red con el gradiente de la vuelta. Si algo se ha desbordado, la deja como está.
static void aprende(Estado& estado, const Red& gradiente, const Receta& receta, int formas) {
  if (!isfinite(suma_de_cuadrados(en_fila(gradiente), NUMEROS))) return;
  const float ritmo = ritmo_de(receta, estado.vuelta);
  constexpr size_t SESGO = offsetof(Red, sesgo) / sizeof(float);
  constexpr size_t PESOS2 = offsetof(Red, pesos2) / sizeof(float);
  constexpr size_t GEN = offsetof(Red, gen) / sizeof(float);
  if (receta.solo_genes) {
    // aquí cada forma es un bloque, y las que no han practicado en esta vuelta no se mueven
    for (int forma = 0; forma < formas; forma++)
      if (suma_de_cuadrados(gradiente.gen[forma], OCULTAS) > 0)
        mueve_bloque(estado, gradiente, GEN + size_t(forma) * OCULTAS, OCULTAS, ritmo);
    return;
  }
  constexpr size_t LIMITES[] = {0, SESGO, PESOS2, GEN, NUMEROS};
  for (int bloque = 0; bloque < 4; bloque++)
    mueve_bloque(estado, gradiente, LIMITES[bloque], LIMITES[bloque + 1] - LIMITES[bloque], ritmo);
}

// Lo que se escribe mientras entrena: medias de las últimas 100 vueltas. Los programas de Python
// leen estas líneas.
class Registro {
 public:
  double segundos() const { return chrono::duration<double>(Cronometro::now() - inicio_).count(); }

  void apunta(const vector<Resultado>& resultados, const Tanda& tanda) {
    double suma = 0;
    for (const Resultado& resultado : resultados) {
      suma += resultado.error;
      if (resultado.curandose) {
        curandose_ += resultado.error;
        hojas_curandose_++;
      } else {
        creciendo_ += resultado.error;
      }
    }
    error_ += suma / resultados.size();
    recien_nacidas_ += (resultados[tanda.nueva1].error + resultados[tanda.nueva2].error) / 2;
    hojas_ += resultados.size();
    vueltas_++;
  }

  void escribe(long vuelta, const Receta& receta, const Deposito& deposito) {
    printf("%ld perdida %.5f ", vuelta, error_ / vueltas_);
    if (receta.dormir)
      printf("creciendo %.5f curandose %.5f (%d) ", creciendo_ / max(1, hojas_ - hojas_curandose_),
             curandose_ / max(1, hojas_curandose_), hojas_curandose_ * 100 / hojas_);
    else
      printf("semilla %.5f ", recien_nacidas_ / vueltas_);
    printf("%.3fs/it %.1fm", (segundos() - ultima_linea_) / vueltas_, segundos() / 60);
    if (receta.dormir || receta.vida_larga)
      printf(" edad %.0f max %d", deposito.edad_media(), deposito.edad_mayor());
    printf("\n");
    fflush(stdout);
    ultima_linea_ = segundos();
    error_ = recien_nacidas_ = creciendo_ = curandose_ = 0;
    hojas_ = hojas_curandose_ = vueltas_ = 0;
  }

 private:
  using Cronometro = chrono::steady_clock;
  Cronometro::time_point inicio_ = Cronometro::now();
  double ultima_linea_ = 0;
  double error_ = 0, recien_nacidas_ = 0, creciendo_ = 0, curandose_ = 0;
  int hojas_ = 0, hojas_curandose_ = 0, vueltas_ = 0;
};

int main(int argc, char** argv) {
  const Receta receta = lee_receta(argc, argv);
  const Formas formas = lee_formas(receta.formas, receta.parcelas);
  const vector<float> practica = lee_practica(receta, formas.cuantas);

  mt19937 azar(receta.semilla);
  const auto estado = make_unique<Estado>();
  if (receta.desde.empty()) {
    empieza_al_azar(estado->red, formas.cuantas, azar);
  } else {
    lee_red(receta.desde, *estado);
    printf("sigo desde %ld\n", estado->vuelta);
  }
  if (estado->vuelta >= receta.hasta_vuelta)
    para("--hasta-vuelta " + to_string(receta.hasta_vuelta) + ": la red ya va por la " +
         to_string(estado->vuelta));
  if (receta.genes_de >= 0) copia_genes(estado->red, receta, formas.cuantas);
  azar.seed(receta.semilla);  // la práctica no depende de lo que se gastó antes

  Deposito deposito(formas, practica, receta);
  vector<unique_ptr<Taller>> talleres;  // uno por hilo
  for (int i = 0; i < omp_get_max_threads(); i++)
    talleres.push_back(make_unique<Taller>(receta.pasos_max));
  Registro registro;

  bool todo_guardado = true;
  bool acaba = false;
  while (!acaba) {
    const Tanda tanda = sortea_tanda(estado->vuelta, receta, deposito, azar);
    vector<Resultado> resultados(receta.lote);
    for (auto& taller : talleres) memset(&taller->gradiente, 0, sizeof(Red));
#pragma omp parallel for schedule(dynamic, 1)
    for (int puesto = 0; puesto < receta.lote; puesto++)
      resultados[puesto] = practica_hoja(puesto, tanda, estado->red, formas, receta, deposito,
                                         *talleres[omp_get_thread_num()]);
    estado->vuelta++;
    aprende(*estado, suma_gradientes(talleres), receta, formas.cuantas);

    registro.apunta(resultados, tanda);
    if (estado->vuelta % VUELTAS_POR_LINEA == 0) registro.escribe(estado->vuelta, receta, deposito);
    acaba = estado->vuelta >= receta.hasta_vuelta || registro.segundos() >= receta.minutos * 60;
    if (acaba || estado->vuelta % VUELTAS_ENTRE_COPIAS == 0)
      todo_guardado &= guarda_red(receta.salida, *estado);
    for (const Momento& momento : receta.momentos)
      if (momento.vuelta == estado->vuelta) todo_guardado &= guarda_red(momento.fichero, *estado);
  }
  return todo_guardado ? 0 : 1;
}
