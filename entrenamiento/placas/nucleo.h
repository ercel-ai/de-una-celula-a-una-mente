// La red de «la que escribe», solo hacia delante. El mismo fichero se compila para el examen grande
// (AVX-512)
// y para el navegador (WebAssembly con SIMD). Mismas cuentas que nca.cpp (fwd) y que el shader
// pPaso de vida.js.
#pragma once
#include <stdint.h>
constexpr int S = 40, C = 16, H = 128, Y = 48, R = S + 2, NG = 64;
typedef float f;
typedef float v16 __attribute__((vector_size(64), aligned(4)));
#ifdef __wasm__
constexpr int BL = 16;  // células de la capa oculta por tanda: 16 registros de 4
#else
constexpr int BL = 64;
#endif
struct Red {
  f W1[Y][H];
  f b1[H];
  f W2[H][C];
  f G[NG][H];
};
struct Rng {
  uint64_t s;
  uint32_t n() {
    s ^= s << 13;
    s ^= s >> 7;
    s ^= s << 17;
    return s >> 32;
  }
  f u() { return n() * 2.3283064e-10f; }
};
inline uint64_t mezcla(uint64_t z) {
  z += 0x9e3779b97f4a7c15ull;
  z = (z ^ z >> 30) * 0xbf58476d1ce4e5b9ull;
  z = (z ^ z >> 27) * 0x94d049bb133111ebull;
  return z ^ z >> 31;
}
inline int id(int i, int j) {
  return (i + 1) * R + j + 1;
}
inline v16 L(const f* p) {
  return *(const v16*)p;
}
inline v16 mx(v16 a, v16 b) {
  return a > b ? a : b;
}
inline v16 mn(v16 a, v16 b) {
  return a < b ? a : b;
}
inline v16 k16(f x) {
  return x - (v16){};
}
// una célula está viva si ella o alguna de sus 8 vecinas pasa de 0,1
inline void viva(const f* x, uint8_t* o) {
  f a[R * R], b[R * R];
  for (int i = 0; i < R * R; i++) a[i] = x[i * C];
  for (int i = 0; i < R; i++)
    for (int j = 1; j <= S; j++) {
      f m = a[i * R + j - 1], p = a[i * R + j], q = a[i * R + j + 1];
      m = m > p ? m : p;
      b[i * R + j] = m > q ? m : q;
    }
  for (int i = 0; i < S; i++)
    for (int j = 0; j < S; j++) {
      int k = id(i, j);
      f m = b[k - R] > b[k] ? b[k - R] : b[k];
      m = m > b[k + R] ? m : b[k + R];
      o[i * S + j] = m > .1f;
    }
}
struct Hueco {
  int idx[S * S];
  v16 d[S * S];
};
// Un paso. Devuelve cuántas células han calculado: cada una son 8.192 multiplicaciones.
inline int paso(const Red& p, const f* g, f* x, Rng& r, Hueco& w) {
  uint8_t pre[S * S], post[S * S];
  viva(x, pre);
  int n = 0;
  constexpr int U = R * C;
  for (int i = 0; i < S * S; i++)
    if (pre[i] && (r.n() & 1)) {
      int k = id(i / S, i % S);
      w.idx[n] = k;
      const f* q = x + k * C;
      alignas(64) f y[Y], h[H];
      v16 a = L(q - U - C), b = L(q - U), c = L(q - U + C), d = L(q - C), e = L(q + C),
          s = L(q + U - C), t = L(q + U), u = L(q + U + C);
      *(v16*)y = L(q);
      *(v16*)(y + 16) = .125f * ((2 * e + c + u) - (2 * d + a + s));
      *(v16*)(y + 32) = .125f * ((2 * t + s + u) - (2 * b + a + c));
      for (int o = 0; o < H; o += BL) {
        v16 z[BL / 16];
        for (int v = 0; v < BL / 16; v++) z[v] = L(p.b1 + o + v * 16) + L(g + o + v * 16);
        for (int k2 = 0; k2 < Y; k2++)
          for (int v = 0; v < BL / 16; v++) z[v] += y[k2] * L(p.W1[k2] + o + v * 16);
        for (int v = 0; v < BL / 16; v++) *(v16*)(h + o + v * 16) = mx(z[v], v16{});
      }
      v16 z = v16{};
      for (int k2 = 0; k2 < H; k2++) z += h[k2] * L(p.W2[k2]);
      w.d[n++] = z;
    }
  for (int i = 0; i < n; i++) *(v16*)(x + w.idx[i] * C) = L(x + w.idx[i] * C) + w.d[i];
  viva(x, post);
  for (int i = 0; i < S * S; i++) {
    v16* q = (v16*)(x + id(i / S, i % S) * C);
    if (pre[i] && post[i])
      *q = mx(mn(*q, k16(9)), k16(-9));
    else
      *q = v16{};
  }  // la página recorta a ±9
  return n;
}
inline void siembra(f* x, int i, int j) {
  for (int k = 0; k < R * R * C; k++) x[k] = 0;
  for (int c = 0; c < C; c++) x[id(i, j) * C + c] = 1;
}
struct Disco {
  f cy, cx, q;
  bool en(int i, int j) const { return (i - cy) * (i - cy) + (j - cx) * (j - cx) < q * q; }
};
// la avería del entrenamiento (radio 4 a 12, centro entre 6 y 34), repetida hasta que el centro cae
// sobre la forma
inline Disco sortea(Rng& r, const uint8_t* m) {
  Disco d;
  do {
    d.q = 4 + r.u() * 8;
    d.cy = 6 + r.u() * (S - 12);
    d.cx = 6 + r.u() * (S - 12);
  } while (!m[int(d.cy + .5f) * S + int(d.cx + .5f)]);
  return d;
}
inline void arranca(f* x, const Disco& d) {
  for (int i = 0; i < S; i++)
    for (int j = 0; j < S; j++)
      if (d.en(i, j)) *(v16*)(x + id(i, j) * C) = v16{};
}
// parecido: células que se ven (alfa>.5) en las dos, entre las que se ven en alguna
inline f parecido(const f* x, const uint8_t* m) {
  int a = 0, b = 0;
  for (int i = 0; i < S * S; i++) {
    bool v = x[id(i / S, i % S) * C] > .5f;
    a += v && m[i];
    b += v || m[i];
  }
  return b ? f(a) / b : 0;
}
