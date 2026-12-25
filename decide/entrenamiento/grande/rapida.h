// La cuenta de AManoG::turnos (grande.h), con todas las celdas del mundo a la vez: una celda, un
// bit. En vez de recorrer una lista de sitios, la mancha a la que llega la presa crece de golpe en
// todas las direcciones, y la de ellas, una vez cada VEL. Salen los mismos turnos en la décima parte
// del tiempo, o menos. Solo vale en mundos de 32 por 32 celdas o menores.
//
// presa/comprueba.cpp mira que las dos cuentas den lo mismo, y cuánto tarda cada una.
#pragma once
#include "grande.h"
#ifdef __AVX512F__
#  include <immintrin.h>
#endif
typedef u32 v16u __attribute__((vector_size(64)));  // 16 filas del mundo, 32 columnas en cada una
// Un trozo de mundo: de cada fila, un número, con un 1 en el bit de cada columna que está dentro
struct Mancha {
  v16u arriba, abajo;  // las filas de la 0 a la 15 y de la 16 a la 31
};
// El mismo, para leerlo o escribirlo por partes
union ManchaPorFilas {
  u32 fila[32];
  u64 de_dos_en_dos[16];
  Mancha entera;
  void mete(int f, int columna) { fila[f] |= 1u << columna; }
  int cuantas() const {
    int suma = 0;
    for (u64 filas : de_dos_en_dos) suma += __builtin_popcountll(filas);
    return suma;
  }
};
EN_LINEA Mancha operator&(const Mancha& a, const Mancha& b) {
  return {a.arriba & b.arriba, a.abajo & b.abajo};
}
EN_LINEA Mancha operator|(const Mancha& a, const Mancha& b) {
  return {a.arriba | b.arriba, a.abajo | b.abajo};
}
EN_LINEA Mancha operator~(const Mancha& a) {
  return {~a.arriba, ~a.abajo};
}
EN_LINEA bool iguales(const Mancha& a, const Mancha& b) {
  v16u distinto = (a.arriba ^ b.arriba) | (a.abajo ^ b.abajo);
#ifdef __AVX512F__
  return !_mm512_test_epi32_mask((__m512i)distinto, (__m512i)distinto);
#else
  u32 alguno = 0;
  for (int i = 0; i < 16; i++) alguno |= distinto[i];
  return !alguno;
#endif
}
// La mancha y todas las celdas que la tocan
EN_LINEA Mancha crece(const Mancha& a) {
  constexpr u32 SI = ~0u;
  constexpr v16u IMPARES = {0, SI, 0, SI, 0, SI, 0, SI, 0, SI, 0, SI, 0, SI, 0, SI}, NADA = {};
  auto a_los_lados = [](v16u x) { return x | x << 1 | x >> 1; };
  // A qué columnas se llega desde cada fila en las de encima y debajo. Las filas impares van media
  // celda a la derecha: desde ellas, a la misma columna y a la siguiente; desde las pares, a la
  // misma y a la anterior
  auto en_otra_fila = [&](v16u x) { return x | (x << 1 & IMPARES) | (x >> 1 & ~IMPARES); };
  // las filas de x, 16 seguidas, corridas un puesto: entra la última de 'antes' o la primera de
  // 'despues'
  auto baja = [](v16u antes, v16u x) {
    return __builtin_shufflevector(antes, x, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28,
                                   29, 30);
  };
  auto sube = [](v16u x, v16u despues) {
    return __builtin_shufflevector(x, despues, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15,
                                   16);
  };
  v16u arriba = en_otra_fila(a.arriba), abajo = en_otra_fila(a.abajo);
  return {a_los_lados(a.arriba) | baja(NADA, arriba) | sube(arriba, abajo),
          a_los_lados(a.abajo) | baja(arriba, abajo) | sube(abajo, NADA)};
}
// Lo que hace falta de un mundo: qué celdas son suelo y en cuál está cada sitio
struct MapaBits {
  Mancha suelo;
  u8 fila[MAX_SITIOS_G], columna[MAX_SITIOS_G];  // [sitio]
  static bool cabe(int ancho, int alto) { return ancho <= 32 && alto <= 32; }
  void prepara(const MundoG& m) {
    ManchaPorFilas dentro = {};
    for (int n = 0; n < m.N; n++) {
      fila[n] = m.celda_de[n] / m.ancho;
      columna[n] = m.celda_de[n] % m.ancho;
      dentro.mete(fila[n], columna[n]);
    }
    suelo = dentro.entera;
  }
};
struct AManoRapida : AManoG {
  const MapaBits* bits = nullptr;  // los del mundo en que se juega; sin ellos, cuenta como AManoG
  float turnos(const MundoG& m, int n_cazadoras, const EstadoG& s) const {
    if (!bits) return AManoG::turnos(m, n_cazadoras, s);
    ManchaPorFilas donde_ellas = {}, donde_ella = {};
    for (int i = 0; i < n_cazadoras; i++)
      donde_ellas.mete(bits->fila[s.cazadora[i]], bits->columna[s.cazadora[i]]);
    donde_ella.mete(bits->fila[s.presa], bits->columna[s.presa]);
    Mancha ellas = donde_ellas.entera, presa = donde_ella.entera;
    // En cada turno la presa llega a lo que toca y es suelo, menos a donde ya haya podido llegar
    // alguna de ellas: a 'radio' pasos o menos
    int ventaja_ahora = ventaja(s.tipo), radio = 0;
    for (int turno = 1;; turno++) {
      for (int hasta = (turno + ventaja_ahora) / VEL; radio < hasta; radio++)
        ellas = crece(ellas) & bits->suelo;
      Mancha nueva = presa | (crece(presa) & bits->suelo & ~ellas);
      if (iguales(nueva, presa)) break;
      presa = nueva;
    }
    ManchaPorFilas alcanza;
    alcanza.entera = presa;
    // cuántos pasos hay desde las más cercanas, 'cuantas' o todas si no llegan
    int pasos[MAX_CAZADORAS], lejos = 0, suman = minimo(cuantas, n_cazadoras);
    for (int i = 0; i < n_cazadoras; i++) pasos[i] = m.distancia[s.cazadora[i]][s.presa];
    if (suman < n_cazadoras)
      for (int i = 1; i < n_cazadoras; i++) {  // de menor a mayor
        int este = pasos[i], j = i;
        while (j > 0 && pasos[j - 1] > este) {
          pasos[j] = pasos[j - 1];
          j--;
        }
        pasos[j] = este;
      }
    for (int i = 0; i < suman; i++) lejos += pasos[i];
    // El último decimal también cuenta, porque deshace empates. Así, multiplicando y sumando a la
    // vez lo del terreno, es como lo hace g++ en AManoG con los pesos que se leen de la orden
    return __builtin_fmaf(peso_libres, (float)alcanza.cuantas(), peso_lejos * lejos);
  }
};
