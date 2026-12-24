// Vectores de W mundos a la vez: la misma física y la misma red corren en el entrenador (W=16) y en
// el navegador (W=4).
#pragma once
#include <math.h>
#include <stdint.h>
#include <string.h>
#ifndef W
#  define W 16
#endif
#define IN static inline __attribute__((always_inline))
typedef float vf __attribute__((ext_vector_type(W)));
typedef int vi __attribute__((ext_vector_type(W)));
IN vf F(float x) {
  return (vf)(x);
}
IN vf sel(vi m, vf a, vf b) {
  return m ? a : b;
}
IN vf vmin(vf a, vf b) {
  return __builtin_elementwise_min(a, b);
}
IN vf vmax(vf a, vf b) {
  return __builtin_elementwise_max(a, b);
}
IN vf vabs(vf a) {
  return __builtin_elementwise_abs(a);
}
IN vf vsqrt(vf a) {
  return __builtin_elementwise_sqrt(a);
}
IN vf clampv(vf a, float lo, float hi) {
  return vmin(vmax(a, F(lo)), F(hi));
}
IN vf vfloor(vf a) {
  return __builtin_elementwise_floor(a);
}
IN bool alguno(vi m) {
  return __builtin_reduce_or(m) != 0;
}
IN float suma(vf a) {
  float s = 0;
  for (int i = 0; i < W; i++) s += a[i];
  return s;
}
struct V3 {
  vf x, y, z;
};
struct Q {
  vf x, y, z, w;
};
IN V3 v3(vf x, vf y, vf z) {
  return {x, y, z};
}
IN V3 operator+(V3 a, V3 b) {
  return {a.x + b.x, a.y + b.y, a.z + b.z};
}
IN V3 operator-(V3 a, V3 b) {
  return {a.x - b.x, a.y - b.y, a.z - b.z};
}
IN V3 operator*(V3 a, vf s) {
  return {a.x * s, a.y * s, a.z * s};
}
IN V3 operator*(V3 a, float s) {
  return {a.x * s, a.y * s, a.z * s};
}
IN vf dot(V3 a, V3 b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}
IN V3 cruz(V3 a, V3 b) {
  return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}
IN V3 selv(vi m, V3 a, V3 b) {
  return {sel(m, a.x, b.x), sel(m, a.y, b.y), sel(m, a.z, b.z)};
}
IN Q qmul(Q a, Q b) {
  return {
      a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
      a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z};
}
IN Q conj(Q a) {
  return {-a.x, -a.y, -a.z, a.w};
}
IN V3 rot(Q q, V3 v) {
  V3 u{q.x, q.y, q.z};
  V3 t = cruz(u, v) * 2.f;
  return v + t * q.w + cruz(u, t);
}
IN V3 rotT(Q q, V3 v) {
  V3 u{-q.x, -q.y, -q.z};
  V3 t = cruz(u, v) * 2.f;
  return v + t * q.w + cruz(u, t);
}
IN vf vtanh(vf x) {
  x = clampv(x, -3.f, 3.f);
  vf x2 = x * x;
  return x * (F(27.f) + x2) / (F(27.f) + F(9.f) * x2);
}
// azar
struct Azar {
  uint64_t s;
  uint32_t u() {
    s = s * 6364136223846793005ull + 1442695040888963407ull;
    uint32_t x = (uint32_t)(((s >> 18) ^ s) >> 27), r = s >> 59;
    return (x >> r) | (x << ((-r) & 31));
  }
  float f() { return (u() >> 8) * (1.f / 16777216.f); }
  float r(float a, float b) { return a + (b - a) * f(); }
  float n() {
    float a = f() + 1e-9f, b = f();
    return sqrtf(-2.f * logf(a)) * cosf(6.2831853f * b);
  }
};
