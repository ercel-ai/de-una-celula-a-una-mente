// El mismo núcleo que el examen grande, para el navegador. La página pone los pesos y las formas en
// la memoria y manda.
#include "nucleo.h"
#define FUERA extern "C" __attribute__((visibility("default")))
alignas(64) static Red red[2];
alignas(64) static f x[R * R * C];
static uint8_t mapa[S * S], sale[2 * S * S];
static Hueco w;
static Rng az, he;
static Disco d;
extern "C" void* memset(void* p, int v, unsigned long n) {
  auto* q = (volatile uint8_t*)p;
  while (n--) *q++ = v;
  return p;
}
extern "C" void* memcpy(void* a, const void* b, unsigned long n) {
  auto* p = (volatile uint8_t*)a;
  auto* q = (const uint8_t*)b;
  while (n--) *p++ = *q++;
  return a;
}
FUERA f* pesos(int k) {
  return (f*)&red[k];
}
FUERA uint8_t* forma() {
  return mapa;
}
FUERA uint8_t* dibujo() {
  for (int i = 0; i < S * S; i++)
    for (int h = 0; h < 2; h++) {
      f v = x[id(i / S, i % S) * C + 2 * h];
      sale[h * S * S + i] = v <= 0 ? 0 : v >= 1 ? 255 : int(v * 255 + .5f);
    }
  return sale;
}  // alfa y tono
FUERA void empieza(int fi, int co, uint32_t sem, int l, int r) {
  az.s = mezcla(uint64_t(sem) * 1000003 + l * 4099 + r) | 1;
  he.s = mezcla(az.s ^ 0xabcdef) | 1;
  for (int i = 0; i < 8; i++) az.n(), he.n();
  siembra(x, fi, co);
}
FUERA int anda(int k, int l, int n) {
  int c = 0;
  while (n--) c += paso(red[k], red[k].G[l], x, az, w);
  return c;
}
FUERA f hiere() {
  d = sortea(he, mapa);
  arranca(x, d);
  return parecido(x, mapa);
}
FUERA f donde(int i) {
  return i == 0 ? d.cy : i == 1 ? d.cx : d.q;
}
FUERA f mide() {
  return parecido(x, mapa);
}
