// Lo que comparten los dos entrenadores de los mundos grandes, entrenag.cpp y
// presa/entrena-presa.cpp: los ejemplos de los que se aprende, qué jugada se hace, cuánto quedaba en
// cada situación cuando acaba la partida y el paso de aprender. Las derivadas están en redg.h.
#pragma once
#define ENTRENA
#include "arbolg.h"
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <random>
#include <vector>
using std::vector;
// red: la que aprende. media: su media móvil, la que juega y se guarda
static RedG red, momento_1, momento_2, media;
typedef ArbolG<40000, 1200> Busqueda;
// Una posición jugada, de la que se aprende
struct Pos {
  int mapa, version;  // el mapa, y cuántas veces se había cambiado por otro
  EstadoG s;
  float politica[MAX_CAZADORAS * 7];  // la que se quiere, [cuerpo * 7 + jugada]
  float confianza[MAX_CAZADORAS];     // cuánto fiarse de ella, por cuerpo
  float queda;   // mientras se juega, el valor que le da el árbol; al acabar, turnos
  bool exploro;  // se jugó algo que el árbol no prefería: lo que pasó después no cuenta
};
// Los ejemplos: las posiciones de las partidas ya acabadas
struct Ejemplos {
  static constexpr size_t MAX = 1 << 19;
  vector<Pos> todos = vector<Pos>(MAX);  // al llenarse, los nuevos pisan los más viejos
  size_t siguiente = 0, cuantos = 0;
  void mete(const Pos& ejemplo) {
    todos[siguiente] = ejemplo;
    siguiente = (siguiente + 1) % MAX;
    cuantos = std::min(cuantos + 1, MAX);
  }
  // Los números de unos cuantos al azar, de entre los últimos: al principio se olvida pronto, y
  // luego cada vez menos. No valen los de mapas que ya se han cambiado; -1, no lo encuentra
  vector<int> sortea(int n, double jugadas, const vector<int>& version, std::mt19937& azar) const {
    size_t ventana = std::min(cuantos, (size_t)(120000 + .25 * jugadas));
    vector<int> elegidos(n);
    for (auto& i : elegidos) {
      int intentos = 0;
      do i = (siguiente + MAX - 1 - (((u64)azar() * ventana) >> 32)) % MAX;
      while (todos[i].version != version[todos[i].mapa] && ++intentos < 1000);
      if (todos[i].version != version[todos[i].mapa]) i = -1;
    }
    return elegidos;
  }
};

// ---------- jugar ----------
// La jugada del cuerpo que decide en el nodo k, al azar según los futuros que se ha llevado cada
// una; si la búsqueda no llegó hasta ahí, según lo que prefiere la red. temperatura: con 1, en
// proporción; cuanto más baja, más veces sale la que más tiene. Los futuros se cuentan de 'unidad' en
// 'unidad': elevados a mucho no caben en un float. Deja k en el nodo al que lleva la jugada, o en -1,
// y exploro a true si el árbol miraba bastante más otra
static int sortea_jugada(const Busqueda& arbol, int& k, const float* de_la_red, int n_jugadas,
                         float temperatura, float unidad, Azar& azar, bool& exploro) {
  int elegida = -1;
  float peso[7], suma = 0;
  if (k >= 0 && arbol.a[k].h0 >= 0)
    for (int c = 0; c < arbol.a[k].n_hijos; c++) {
      float visitas = arbol.a[arbol.a[k].h0 + c].n;
      suma += peso[c] = visitas > 0 ? powf(visitas / unidad, 1 / temperatura) : 0;
    }
  if (suma <= 0) {
    float resto = azar.uniforme();
    for (elegida = 0; elegida < n_jugadas - 1; elegida++) {
      resto -= de_la_red[elegida];
      if (resto < 0) break;
    }
    k = -1;
    return elegida;
  }
  const NodoG& x = arbol.a[k];
  float resto = azar.uniforme() * suma;
  for (elegida = 0; elegida < x.n_hijos - 1; elegida++) {
    resto -= peso[elegida];
    if (resto < 0) break;
  }
  float mas_visitas = 0;
  for (int c = 0; c < x.n_hijos; c++)
    mas_visitas = std::max(mas_visitas, (float)arbol.a[x.h0 + c].n);
  k = x.h0 + elegida;
  if (arbol.a[k].n < .6f * mas_visitas && mas_visitas >= 8) exploro = true;
  return elegida;
}
// Cuando acaba una partida, pone los turnos que quedaban en cada situación: hacia atrás, una mezcla de
// cómo acabó de verdad y de lo que pensó el árbol. ellas_tambien: si a ellas también las mueve el
// árbol; si no, en las suyas solo cuenta cómo acabó
static void cuanto_quedaba(vector<Pos>& jugado, bool con_caza, bool ellas_tambien,
                           const Busqueda& arbol) {
  float valor = 1;
  const float gam = LARGO.gam;
  if (!con_caza) {
    valor = jugado.back().queda;
    if (jugado.back().s.tipo != 1) valor /= gam;
  }
  for (int i = (int)jugado.size() - 1; i >= 0; i--) {
    Pos& este = jugado[i];
    if (este.s.tipo != 1) valor *= gam;
    if (ellas_tambien || este.s.tipo != 1) {
      if (este.exploro && !(con_caza && i == (int)jugado.size() - 1))
        valor = este.queda;
      else
        valor = .9f * valor + .1f * este.queda;
    }
    este.queda = arbol.turnos_de_valor(valor);
  }
}

// ---------- aprender ----------
// Cuánto se mueven los números en un paso: sube en los 300 primeros y luego baja, en forma de coseno,
// hasta el 6 %. hecho: qué parte del entrenamiento va, de 0 a 1
static float ritmo_del_paso(float inicial, long paso, double hecho) {
  return inicial * std::min(1., paso / 300.) *
         (.06 + .94 * .5 * (1 + cos(3.14159 * std::min(1., hecho))));
}
// Mueve la red un paso, el número 'paso', con lo que ha apuntado cada hilo. Adam, y la media móvil
// detrás. Devuelve false si algo se ha ido a infinito
static bool da_un_paso(const vector<RedG*>& gradientes, long paso, float ritmo) {
  float *pesos = (float*)&red, *m1 = (float*)&momento_1, *m2 = (float*)&momento_2,
        *pesos_media = (float*)&media;
  // qué números de la red son los tirones: las tablas de la política, de W_tiron a tiron_propio
  const int primer_tiron = (float*)&red.W_tiron - (float*)&red,
            fin_tirones = (float*)&red.W_destino - (float*)&red;
  // el gradiente de todos los hilos, sumado en el primero
  double norma2 = 0;
  float* suma_gradiente = (float*)gradientes[0];
#pragma omp parallel for reduction(+ : norma2)
  for (int i = 0; i < NPAR_G; i++) {
    float suma = 0;
    for (auto gradiente : gradientes) suma += ((float*)gradiente)[i];
    suma_gradiente[i] = suma;
    norma2 += (double)suma * suma;
  }
  // se recorta si es mayor que 1 o que el doble de lo que suele
  static double norma_habitual = 0;
  double norma = sqrt(norma2);
  if (!std::isfinite(norma2)) {
    puts("NaN");
    return false;
  }
  if (norma_habitual == 0) norma_habitual = norma;
  float recorte = std::min({1., 1. / (norma + 1e-9), 2 * norma_habitual / (norma + 1e-9)});
  norma_habitual += .02 * (std::min(norma, 3 * norma_habitual) - norma_habitual);
  // Los momentos empiezan en cero: arranque_1 y _2 dicen qué parte llevan ya llena. memoria: cuánto
  // conserva la media móvil de la red en cada paso
  float arranque_1 = 1 - pow(.9, paso), arranque_2 = 1 - pow(.999, paso),
        memoria = std::min(.998, (paso + 1.) / (paso + 10.));
#pragma omp parallel for simd
  for (int i = 0; i < NPAR_G; i++) {
    float g = suma_gradiente[i] * recorte;
    m1[i] = .9f * m1[i] + .1f * g;
    m2[i] = .999f * m2[i] + .001f * g * g;
    float cambio = m1[i] / arranque_1 / (sqrtf(m2[i] / arranque_2) + 1e-6f);
    cambio = cambio > 2.f ? 2.f : cambio < -2.f ? -2.f : cambio;
    // los tirones van casi siete veces más despacio
    pesos[i] -=
        ritmo * (i >= primer_tiron && i < fin_tirones ? .15f : 1.f) * (cambio + 3e-4f * pesos[i]);
    pesos_media[i] = memoria * pesos_media[i] + (1 - memoria) * pesos[i];
  }
  return true;
}
