// Generador de mundos grandes: el de ../mundos.h, con el tamaño que se le pida y sin los retoques
// sueltos del final. Siempre conexo y con más de un tercio de las celdas libres.
#pragma once
#include "grande.h"
// ancho, alto: en celdas. densidad: qué parte se busca que ocupen las islas de hueco, de 0 a 1;
// negativa, al azar entre 0,12 y 0,44
template <class GeneradorAzar>
static void generaG(MundoG& m, GeneradorAzar& azar, int ancho, int alto, float densidad = -1) {
  for (;;) {
    m.ancho = ancho;
    m.alto = alto;
    for (int i = 0; i < ancho * alto; i++) m.libre[i] = 1;
    static thread_local short isla[MAX_CELDAS_G];  // la isla de cada celda; -1, ninguna
    for (int i = 0; i < ancho * alto; i++) isla[i] = -1;
    int huecos = 0, esta_isla = 0, largo_maximo = 4 + azar.entero(11);
    int huecos_pedidos = (densidad < 0 ? .12f + .32f * azar.uniforme() : densidad) * ancho * alto;
    if (azar.entero(2))  // esquinas redondas
      for (int i = 0; i < ancho * alto; i++) {
        float x = (i % ancho + .5f) / ancho * 2 - 1, y = (i / ancho + .5f) / alto * 2 - 1;
        if (x * x * x * x + y * y * y * y > 1.18f + .1f * azar.uniforme()) m.libre[i] = 0;
      }
    // cada isla es un camino torcido, de una celda de grueso o de dos. Los intentos crecen con el
    // mundo: 198 son las celdas de uno de 18 por 11, el tamaño más habitual en ../mundos.h
    for (int intento = 0; intento < 3000 * (ancho * alto / 198 + 1) && huecos < huecos_pedidos;
         intento++) {
      int largo = 3 + azar.entero(largo_maximo - 2), celda = azar.entero(ancho * alto);
      int direccion = azar.entero(6), n = 0;
      short camino[64];
      bool gruesa = azar.entero(4) == 0;
      // suelo que no está en el borde ni toca otra isla
      auto vale = [&](int c) {
        if (c < 0 || !m.libre[c]) return false;
        int fila = c / ancho, columna = c % ancho;
        if (fila == 0 || columna == 0 || fila == alto - 1 || columna == ancho - 1) return false;
        if (isla[c] >= 0 && isla[c] != esta_isla) return false;
        for (int j = 0; j < 6; j++) {
          int vecina = Mundo::vecina(ancho, alto, c, j);
          if (vecina >= 0 && isla[vecina] >= 0 && isla[vecina] != esta_isla) return false;
        }
        return true;
      };
      for (int i = 0; i < largo; i++) {
        if (!vale(celda)) break;
        camino[n++] = celda;
        if (gruesa) {
          int al_lado = Mundo::vecina(ancho, alto, celda, (direccion + 1) % 6);
          if (vale(al_lado)) camino[n++] = al_lado;
        }
        int giro = azar.entero(10);
        if (giro < 2)
          direccion = (direccion + 1) % 6;
        else if (giro < 4)
          direccion = (direccion + 5) % 6;
        celda = Mundo::vecina(ancho, alto, celda, direccion);
      }
      if (n < 3) continue;
      for (int i = 0; i < n; i++)
        if (isla[camino[i]] != esta_isla) {
          isla[camino[i]] = esta_isla;
          huecos++;
        }
      esta_isla++;
    }
    for (int i = 0; i < ancho * alto; i++)
      if (isla[i] >= 0) m.libre[i] = 0;
    if (m.cierra() && m.N > ancho * alto / 3) return;
  }
}
