// Pinta dibujos como fotos de 28x28 en grises, que es lo que ve el juez: encajados en 24 puntos y
// con 2 de margen.
//
//   gcc -O3 -march=native -shared -fPIC raster.c -o pinta.so -lm
//
// Lo usan raster.py, con esa orden, y juez_np.py, que lo compila él.
#include <math.h>
#include <stdint.h>
#include <string.h>

#define LADO 28         // de la foto
#define MAX_PUNTOS 159  // los que lee la red que dibuja
#define SITIO 4096      // para los puntos de un dibujo

static float recorta(float x) {
  return x < 0 ? 0 : x > 1 ? 1 : x;
}

// Una foto. x, y: los puntos del dibujo; empieza: 1 si el punto abre trazo; grosor: medio ancho de
// la línea, en puntos de la foto; foto: LADO x LADO bytes, de 0 a 255
static void pinta_uno(const float* x, const float* y, const uint8_t* empieza, int puntos,
                      float grosor, uint8_t* foto) {
  float izquierda = 1e9, arriba = 1e9, derecha = -1e9, abajo = -1e9;
  for (int i = 0; i < puntos; i++) {
    izquierda = fminf(izquierda, x[i]);
    arriba = fminf(arriba, y[i]);
    derecha = fmaxf(derecha, x[i]);
    abajo = fmaxf(abajo, y[i]);
  }
  float medida = fmaxf(fmaxf(derecha - izquierda, abajo - arriba), 1);
  float escala = 23.f / medida;
  float margen_x = 2.5f + .5f * (23 - (derecha - izquierda) * escala);
  float margen_y = 2.5f + .5f * (23 - (abajo - arriba) * escala);
  float tinta[LADO * LADO];
  memset(tinta, 0, sizeof tinta);

  for (int i = 0; i < puntos; i++) {
    // el segmento desde el punto anterior; un punto suelto es un segmento de largo cero
    int desde = (i && empieza[i] != 1) ? i - 1 : i;
    int abre_segmento = desde == i && i + 1 < puntos && empieza[i + 1] != 1;
    if (abre_segmento) continue;
    float x0 = (x[desde] - izquierda) * escala + margen_x;
    float y0 = (y[desde] - arriba) * escala + margen_y;
    float x1 = (x[i] - izquierda) * escala + margen_x;
    float y1 = (y[i] - arriba) * escala + margen_y;
    float dx = x1 - x0, dy = y1 - y0;
    float largo2 = dx * dx + dy * dy;
    int columna0 = fmaxf(0, floorf(fminf(x0, x1) - grosor - 1));
    int columna1 = fminf(LADO - 1, ceilf(fmaxf(x0, x1) + grosor + 1));
    int fila0 = fmaxf(0, floorf(fminf(y0, y1) - grosor - 1));
    int fila1 = fminf(LADO - 1, ceilf(fmaxf(y0, y1) + grosor + 1));
    for (int fila = fila0; fila <= fila1; fila++)
      for (int columna = columna0; columna <= columna1; columna++) {
        // del centro de la casilla al sitio más cercano del segmento
        float cx = columna + .5f - x0, cy = fila + .5f - y0;
        float parte = recorta(largo2 > 1e-9f ? (cx * dx + cy * dy) / largo2 : 0);
        float ex = cx - parte * dx, ey = cy - parte * dy;
        float cubre = recorta(grosor + .5f - sqrtf(ex * ex + ey * ey));
        if (cubre > tinta[fila * LADO + columna]) tinta[fila * LADO + columna] = cubre;
      }
  }
  for (int i = 0; i < LADO * LADO; i++) foto[i] = (uint8_t)(tinta[i] * 255);
}

// Con cuántos puntos se llega a esa parte de lo pintado, de 0 a 1
static int puntos_hasta(const float* x, const float* y, const uint8_t* empieza, int puntos,
                        float parte) {
  double total = 0, llevo = 0;
  for (int i = 1; i < puntos; i++)
    if (empieza[i] != 1) total += hypotf(x[i] - x[i - 1], y[i] - y[i - 1]);
  for (int i = 0; i < puntos; i++) {
    if (i && empieza[i] != 1) llevo += hypotf(x[i] - x[i - 1], y[i] - y[i - 1]);
    if (llevo >= parte * total - 1e-6) return i + 1;
  }
  return puntos;
}

// Las fotos de n dibujos de los de aprender o del examen. xy: x, y, seguidos, de 0 a 255; empieza:
// 1 si el punto abre trazo; el dibujo k va de principio[k] a principio[k + 1]; cuales: qué dibujos.
// Con parte < 1 solo se ve esa parte de lo pintado, como en el examen
void pinta(const uint8_t* xy, const uint8_t* empieza, const int64_t* principio,
           const int64_t* cuales, int64_t n, float parte, float grosor, uint8_t* fotos) {
  static __thread float x[SITIO], y[SITIO];
  for (int64_t k = 0; k < n; k++) {
    int64_t primero = principio[cuales[k]];
    int puntos = principio[cuales[k] + 1] - primero;
    if (puntos > MAX_PUNTOS) puntos = MAX_PUNTOS;
    for (int i = 0; i < puntos; i++) {
      x[i] = xy[2 * (primero + i)];
      y[i] = xy[2 * (primero + i) + 1];
    }
    if (parte < 1) puntos = puntos_hasta(x, y, empieza + primero, puntos, parte);
    pinta_uno(x, y, empieza + primero, puntos, grosor, fotos + k * LADO * LADO);
  }
}

// Lo mismo con coordenadas en coma flotante, las de los dibujos que hace la red, y todos enteros
void pintaf(const float* xy, const uint8_t* empieza, const int64_t* principio, int64_t n,
            float grosor, uint8_t* fotos) {
  static __thread float x[SITIO], y[SITIO];
  for (int64_t k = 0; k < n; k++) {
    int64_t primero = principio[k];
    int puntos = principio[k + 1] - primero;
    for (int i = 0; i < puntos; i++) {
      x[i] = xy[2 * (primero + i)];
      y[i] = xy[2 * (primero + i) + 1];
    }
    pinta_uno(x, y, empieza + primero, puntos, grosor, fotos + k * LADO * LADO);
  }
}
