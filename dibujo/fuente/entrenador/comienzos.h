// Lo que se practica con premio: comienzos sacados de dibujos de personas y los finales que les
// pone la red. Aquí está cómo se sortea un comienzo y cómo se pasa todo eso a fichas
#pragma once
#include "datos.h"
constexpr int MAX_FICHAS_FINAL = 101;  // con la de inicio: un final tiene 100 puntos como mucho

// Un dibujo sin acabar
struct Comienzo {
  int clase, n_puntos;  // clase -1: una figura sencilla, que no es de ninguna
  float xy[MAX_FICHAS_FINAL][2];
  uint8_t salto[MAX_FICHAS_FINAL];  // 1 si se llega al punto saltando
  // el dibujo entero, tal como lo acabó quien lo empezó; n_entero es 0 si no se sabe
  int n_entero = 0;
  float xy_entero[MAX_FICHAS_FINAL][2];
  uint8_t salto_entero[MAX_FICHAS_FINAL];
};
// Un comienzo ya terminado por la red, y lo que ha sacado
struct Final {
  uint8_t clase;               // la que se le pidió
  uint8_t puntos_ajenos;       // los del comienzo: no los puso la red
  uint8_t n_puntos;            // en total
  uint8_t acabado;             // 1 si la red dijo que había acabado; 0 si se quedó sin sitio
  float nota, reconoce, foto;  // del maestro, de la red que lo relee y del juez de fotos
  float merito;                // de -2,5 a 2,5, comparado con los demás finales de su comienzo
  float se_aleja;              // de la red de referencia, si la hay: ver Practica::cuanto_se_aleja
  float xy[MAX_FICHAS_FINAL][2];
  float log_prob[MAX_FICHAS_FINAL][3];  // de cada punto que puso la red: pluma, x, y
  uint8_t salto[MAX_FICHAS_FINAL];
};

// Un dibujo tal cual está en el lienzo, en fichas. Con `acabado`, el último objetivo es el fin; sin
// él, el último punto solo es un objetivo. No pone clase ni sabe_desde
static void en_fichas(const float (*xy)[2], const uint8_t* salto, int n_puntos, bool acabado,
                      Dibujo& d) {
  d.n_fichas = acabado ? n_puntos + 1 : n_puntos;
  d.cuenta_desde = 0;
  d.nota = 0;
  d.puntuacion = NAN;
  d.peso = d.inv_temperatura = 1;
  d.log_prob_antes = nullptr;
  d.xy[0][0] = d.xy[0][1] = d.inicio_trazo[0][0] = d.inicio_trazo[0][1] = 0;
  d.pluma[0] = 2;
  int inicio_trazo = 0;  // punto en el que empieza el trazo
  for (int k = 0; k < n_puntos; k++) {
    if (salto[k]) inicio_trazo = k;
    if (k + 1 < d.n_fichas) {
      d.xy[k + 1][0] = xy[k][0];
      d.xy[k + 1][1] = xy[k][1];
      d.inicio_trazo[k + 1][0] = xy[inicio_trazo][0];
      d.inicio_trazo[k + 1][1] = xy[inicio_trazo][1];
      d.pluma[k + 1] = salto[k];
    }
    d.obj_pluma[k] = salto[k];
    d.obj_xy[k][0] = std::clamp((int)xy[k][0], 0, 255);
    d.obj_xy[k][1] = std::clamp((int)xy[k][1], 0, 255);
  }
  if (acabado) {
    d.obj_pluma[n_puntos] = 2;
    d.obj_xy[n_puntos][0] = d.obj_xy[n_puntos][1] = 0;
  }
}
// Los puntos de un final, centrados y a 170 de lado: así los miran el maestro y la red que relee
static void centra(const Final& final, float (*salida)[2]) {
  float min_x = 1e9, min_y = 1e9, max_x = -1e9, max_y = -1e9;
  for (int i = 0; i < final.n_puntos; i++) {
    min_x = std::min(min_x, final.xy[i][0]);
    max_x = std::max(max_x, final.xy[i][0]);
    min_y = std::min(min_y, final.xy[i][1]);
    max_y = std::max(max_y, final.xy[i][1]);
  }
  const float escala = 170 / std::max(std::max(max_x - min_x, max_y - min_y), 1.f);
  const float izquierda = 6 + .5f * (244 - (max_x - min_x) * escala);
  const float arriba = 6 + .5f * (244 - (max_y - min_y) * escala);
  for (int i = 0; i < final.n_puntos; i++) {
    salida[i][0] = (final.xy[i][0] - min_x) * escala + izquierda;
    salida[i][1] = (final.xy[i][1] - min_y) * escala + arriba;
  }
}

// Con cuántos de los n puntos de un dibujo se queda el comienzo: con la cuarta parte de lo pintado,
// con una parte al azar o con el primer trazo o los dos primeros
static int corta(const float* x, const float* y, const uint8_t* salto, int n, Azar& azar) {
  double total = 0, pintado[MAX_FICHAS];  // lo que se lleva pintado en cada punto
  for (int k = 0; k < n; k++) {
    if (k && !salto[k]) total += hypot((double)(x[k] - x[k - 1]), (double)(y[k] - y[k - 1]));
    pintado[k] = total;
  }
  int corte = n;
  const double como = azar.uniforme();
  if (como < .7) {
    const double parte = como < .45 ? .25 : azar.uniforme(.12, .55);
    corte = 0;
    while (corte < n && pintado[corte] < parte * total - 1e-6) corte++;
    corte++;
  } else {
    int trazos = azar.uniforme() < .55 ? 1 : 2, k = 1;
    for (; k < n; k++)
      if (salto[k] && !--trazos) break;
    corte = k;
  }
  if (corte >= n) corte = std::max(2, int(n * azar.uniforme(.4, .75)));
  return std::clamp(corte, 2, std::min(n - 1, 70));
}
// Un comienzo nuevo: un dibujo de los de aprender, centrado como en la prueba o puesto en cualquier
// sitio, como quien visita la página, y cortado. `parte_mas` de ellos son de las clases de
// `clases_mas`, que son las que se practican de más
static void sortea_comienzo(const Banco& banco, const std::vector<uint8_t>& clases_mas,
                            float parte_mas, Azar& azar, Comienzo& comienzo) {
  for (;;) {
    const bool de_mas = azar.uniforme() < parte_mas && !clases_mas.empty();
    const int clase = de_mas ? clases_mas[azar.entero(clases_mas.size())] : azar.entero(NUM_CLASES);
    auto uno_de_la_clase = [&] {
      return banco.inicio_clase[clase] +
             azar.entero(banco.inicio_clase[clase + 1] - banco.inicio_clase[clase]);
    };
    int64_t id = uno_de_la_clase();
    // de las que se practican de más, siete de cada diez veces se busca uno de nota 1, en 40
    // intentos como mucho
    if (de_mas && !banco.nota.empty() && azar.uniforme() < .7)
      for (int intento = 0; intento < 40 && banco.nota[id] != 1; intento++) id = uno_de_la_clase();
    const int n = banco.largo[id];
    if (n < 7 || n > 90) continue;

    const uint32_t inicio = banco.inicio[id];
    const uint8_t* origen = banco.xy + 2 * (size_t)inicio;
    float x[MAX_FICHAS], y[MAX_FICHAS];
    uint8_t salto[MAX_FICHAS];
    float min_x = 1e9, min_y = 1e9, max_x = -1e9, max_y = -1e9;
    const int espejo = azar.uniforme() < .5 && !derecho(clase) ? -1 : 1;
    for (int k = 0; k < n; k++) {
      x[k] = espejo * (float)origen[2 * k];
      y[k] = origen[2 * k + 1];
      const uint32_t punto = inicio + k;
      salto[k] = banco.salto[punto >> 3] >> (punto & 7) & 1;
      min_x = std::min(min_x, x[k]);
      max_x = std::max(max_x, x[k]);
      min_y = std::min(min_y, y[k]);
      max_y = std::max(max_y, y[k]);
    }
    salto[0] = 1;

    const float lado = std::max(std::max(max_x - min_x, max_y - min_y), 1.f);
    float escala = 170 / lado, sitio_x = .5, sitio_y = .5;
    if (azar.uniforme() < .5) {
      escala = azar.uniforme(110, 215) / lado;
      sitio_x = azar.uniforme(.25, .75);
      sitio_y = azar.uniforme(.25, .75);
    }
    for (int k = 0; k < n; k++) {
      x[k] = (x[k] - min_x) * escala + 6 + sitio_x * (244 - (max_x - min_x) * escala);
      y[k] = (y[k] - min_y) * escala + 6 + sitio_y * (244 - (max_y - min_y) * escala);
    }

    comienzo.clase = clase;
    comienzo.n_puntos = corta(x, y, salto, n, azar);
    comienzo.n_entero = n;
    for (int k = 0; k < n; k++) {
      if (k < comienzo.n_puntos) {
        comienzo.xy[k][0] = x[k];
        comienzo.xy[k][1] = y[k];
        comienzo.salto[k] = salto[k];
      }
      comienzo.xy_entero[k][0] = std::clamp(x[k], 0.f, 255.9f);
      comienzo.xy_entero[k][1] = std::clamp(y[k], 0.f, 255.9f);
      comienzo.salto_entero[k] = salto[k];
    }
    return;
  }
}
