#pragma once
extern "C" {
float expf(float);
float logf(float);
float sinf(float);
float cosf(float);
float atan2f(float, float);
}
static inline float sqrtf(float x) {
  return __builtin_sqrtf(x);
}
static inline float fabsf(float x) {
  return __builtin_fabsf(x);
}
static inline float roundf(float x) {
  return __builtin_floorf(x + .5f);
}
static inline float fminf(float a, float b) {
  return a < b ? a : b;
}
static inline float fmaxf(float a, float b) {
  return a > b ? a : b;
}
static inline float floorf(float x) {
  return __builtin_floorf(x);
}
