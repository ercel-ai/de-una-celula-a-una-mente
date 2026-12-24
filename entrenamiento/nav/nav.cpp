// El motor de «la que escribe» en el navegador: el mismo núcleo que el examen, en WebAssembly.
//
//   clang++ --target=wasm32 -O3 -msimd128 -ffast-math -fno-finite-math-only -std=c++17 -nostdlib \
//     -fno-exceptions -fno-rtti -fno-builtin-memset -fno-builtin-memcpy -fvisibility=hidden \
//     -Wl,--no-entry -Wl,--export-dynamic -Wl,--export-memory -Wl,-z,stack-size=262144 \
//     -Wl,--strip-all nav.cpp -o nav.wasm
//
// Con clang 18.1.3 sale nav.wasm byte a byte, que es el que lleva dentro la página.
//
// La página escribe las dos redes en pesos(0) y pesos(1) y el mapa de la forma en forma(); después
// llama a duerme(), empieza(), anda() y hiere(), y mira con dibujo(), mide() y donde(). Hay una
// sola hoja: para comparar las dos redes se corre el caso entero con una y luego con la otra.
#include "../nucleo.h"

#define EXPORTA extern "C" __attribute__((visibility("default")))

constexpr int VIGILIA = 90;
constexpr float SALTO = .3f;
// Una vigilia que no se acaba en los 2.000 pasos de un caso: así se quita el sueño.
constexpr int VIGILIA_SIN_FIN = 1 << 14;

alignas(64) static Red redes[2];
alignas(64) static float hoja[NUMEROS_HOJA];
static uint8_t mapa[CELULAS];
static uint8_t foto[2 * CELULAS];
static Cambios cambios;
static Azar azar, azar_herida;
static Disco herida;
static Reloj reloj;
static ReglaDeSueno regla{VIGILIA, 0, 1, SALTO};

// Aquí no hay biblioteca de C, y el compilador llama a estas dos por su cuenta. Van con volatile
// para que no reconozca el bucle y lo cambie por una llamada a la propia función.
extern "C" void* memset(void* destino, int valor, unsigned long bytes) {
  auto* p = (volatile uint8_t*)destino;
  while (bytes--) *p++ = valor;
  return destino;
}
extern "C" void* memcpy(void* destino, const void* origen, unsigned long bytes) {
  auto* p = (volatile uint8_t*)destino;
  auto* q = (const uint8_t*)origen;
  while (bytes--) *p++ = *q++;
  return destino;
}

// Dónde escribe la página los números de cada red (0 o 1).
EXPORTA float* pesos(int cual) {
  return (float*)&redes[cual];
}

// Dónde escribe la página el mapa de la forma: 1 en cada célula que debe verse.
EXPORTA uint8_t* forma() {
  return mapa;
}

// La hoja para dibujarla: primero el alfa de todas las células y luego el tono, de 0 a 255.
EXPORTA uint8_t* dibujo() {
  for (int i = 0; i < CELULAS; i++)
    for (int plano = 0; plano < 2; plano++) {
      const float valor = hoja[posicion(i / LADO, i % LADO) * CANALES + 2 * plano];
      foto[plano * CELULAS + i] = valor <= 0 ? 0 : valor >= 1 ? 255 : int(valor * 255 + .5f);
    }
  return foto;
}

// Empieza un caso desde una sola célula, con el mismo azar que le daría el examen.
EXPORTA void empieza(int fila, int columna, uint32_t semilla, int cual_forma, int repeticion) {
  prepara_azar(semilla, cual_forma, repeticion, azar, azar_herida);
  siembra(hoja, fila, columna);
  reloj_nace(reloj, fila, columna, regla);
}

// Con 0 no se duerme nadie. Hay que llamarla antes de empieza().
EXPORTA void duerme(int si) {
  regla.vigilia_al_nacer = si ? VIGILIA : VIGILIA_SIN_FIN;
  regla.vigilia_tras_herida = si ? 0 : VIGILIA_SIN_FIN;
  regla.desgaste = si ? 1 : 0;
  regla.salto = si ? SALTO : 0;
}

// Da unos cuantos pasos y devuelve cuántas células han calculado en total.
EXPORTA int anda(int cual, int cual_forma, int pasos) {
  int calculan = 0;
  while (pasos--)
    calculan +=
        paso<true>(redes[cual], redes[cual].genes[cual_forma], hoja, azar, cambios, reloj, regla);
  return calculan;
}

// Arranca un disco al azar y devuelve el parecido que queda.
EXPORTA float hiere() {
  herida = sortea_herida(azar_herida, mapa);
  arranca(hoja, herida);
  reloj_hiere(reloj, herida, regla);
  return parecido(hoja, mapa);
}

// Dónde ha caído la herida: 0 la fila, 1 la columna, 2 el radio.
EXPORTA float donde(int dato) {
  return dato == 0 ? herida.fila : dato == 1 ? herida.columna : herida.radio;
}

// El parecido de lo escrito con el mapa.
EXPORTA float mide() {
  return parecido(hoja, mapa);
}
