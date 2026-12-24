// Vectores de W mundos a la vez: la misma física y la misma red corren en el entrenador (W=16)
// y en el navegador (W=4). El número i de cada vector es siempre del mundo i, así que las cuentas
// se escriben como si solo hubiera uno.
#pragma once
#include <math.h>
#include <stdint.h>
#include <string.h>
#ifndef W
#  define W 16  // cuántos mundos van a la vez; se cambia al compilar con -DW=4
#endif
#define METODO_EN_LINEA inline __attribute__((always_inline))  // para los métodos de un struct
#define EN_LINEA static METODO_EN_LINEA                        // para las funciones sueltas

// vf: un número con decimales por mundo. vi: un entero por mundo, o el resultado de comparar dos
// vf: -1 en los mundos en que se cumple y 0 en los demás
typedef float vf __attribute__((ext_vector_type(W)));
typedef int vi __attribute__((ext_vector_type(W)));

// el mismo número en todos los mundos
EN_LINEA vf F(float x) {
  return (vf)(x);
}
// en cada mundo, a si se cumple la condición y b si no
EN_LINEA vf elige(vi condicion, vf a, vf b) {
  return condicion ? a : b;
}
EN_LINEA vf minimo(vf a, vf b) {
  return __builtin_elementwise_min(a, b);
}
EN_LINEA vf maximo(vf a, vf b) {
  return __builtin_elementwise_max(a, b);
}
EN_LINEA vf valor_absoluto(vf a) {
  return __builtin_elementwise_abs(a);
}
EN_LINEA vf raiz(vf a) {
  return __builtin_elementwise_sqrt(a);
}
EN_LINEA vf acota(vf a, float menor, float mayor) {
  return minimo(maximo(a, F(menor)), F(mayor));
}
EN_LINEA vf redondea_abajo(vf a) {
  return __builtin_elementwise_floor(a);
}
// ¿se cumple la condición en algún mundo?
EN_LINEA bool alguno(vi condicion) {
  return __builtin_reduce_or(condicion) != 0;
}
EN_LINEA float suma_mundos(vf a) {
  float suma = 0;
  for (int i = 0; i < W; i++) suma += a[i];
  return suma;
}

// un vector de tres dimensiones por mundo
struct Vec3 {
  vf x, y, z;
};
// un giro por mundo: cuaternión unidad, con la parte real en w
struct Cuaternion {
  vf x, y, z, w;
};
EN_LINEA Vec3 vec3(vf x, vf y, vf z) {
  return {x, y, z};
}
EN_LINEA Vec3 operator+(Vec3 a, Vec3 b) {
  return {a.x + b.x, a.y + b.y, a.z + b.z};
}
EN_LINEA Vec3 operator-(Vec3 a, Vec3 b) {
  return {a.x - b.x, a.y - b.y, a.z - b.z};
}
EN_LINEA Vec3 operator*(Vec3 a, vf factor) {
  return {a.x * factor, a.y * factor, a.z * factor};
}
EN_LINEA Vec3 operator*(Vec3 a, float factor) {
  return {a.x * factor, a.y * factor, a.z * factor};
}
EN_LINEA vf prod_escalar(Vec3 a, Vec3 b) {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}
EN_LINEA Vec3 prod_vectorial(Vec3 a, Vec3 b) {
  return {a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x};
}
EN_LINEA Vec3 elige(vi condicion, Vec3 a, Vec3 b) {
  return {elige(condicion, a.x, b.x), elige(condicion, a.y, b.y), elige(condicion, a.z, b.z)};
}
// dos giros seguidos: primero b y luego a
EN_LINEA Cuaternion compone(Cuaternion a, Cuaternion b) {
  vf x = a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y;
  vf y = a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x;
  vf z = a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w;
  vf w = a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z;
  return {x, y, z, w};
}
// el giro contrario
EN_LINEA Cuaternion conjugado(Cuaternion a) {
  return {-a.x, -a.y, -a.z, a.w};
}
// aplica el giro a un vector: con la orientación de una pieza, pasa de sus ejes a los del mundo
EN_LINEA Vec3 gira(Cuaternion giro, Vec3 v) {
  Vec3 u{giro.x, giro.y, giro.z};  // la parte del cuaternión que lleva el eje
  Vec3 t = prod_vectorial(u, v) * 2.f;
  return v + t * giro.w + prod_vectorial(u, t);
}
// aplica el giro contrario: de los ejes del mundo a los de la pieza
EN_LINEA Vec3 gira_al_reves(Cuaternion giro, Vec3 v) {
  Vec3 u{-giro.x, -giro.y, -giro.z};
  Vec3 t = prod_vectorial(u, v) * 2.f;
  return v + t * giro.w + prod_vectorial(u, t);
}
// tangente hiperbólica aproximada con un cociente; fuera de -3..3 vale -1 o 1
EN_LINEA vf vtanh(vf x) {
  x = acota(x, -3.f, 3.f);
  vf x2 = x * x;
  return x * (F(27.f) + x2) / (F(27.f) + F(9.f) * x2);
}

// azar: generador PCG de 32 bits. La misma semilla da siempre la misma serie
struct Azar {
  uint64_t estado;
  uint32_t entero() {
    estado = estado * 6364136223846793005ull + 1442695040888963407ull;
    uint32_t mezcla = (uint32_t)(((estado >> 18) ^ estado) >> 27);
    uint32_t gira_bits = estado >> 59;
    return (mezcla >> gira_bits) | (mezcla << ((-gira_bits) & 31));
  }
  // entre 0 y 1, sin llegar a 1
  float uniforme() { return (entero() >> 8) * (1.f / 16777216.f); }
  float entre(float menor, float mayor) { return menor + (mayor - menor) * uniforme(); }
  // campana de media 0 y desviación 1 (Box-Muller)
  float normal() {
    float a = uniforme() + 1e-9f;
    float b = uniforme();
    return sqrtf(-2.f * logf(a)) * cosf(6.2831853f * b);
  }
};
