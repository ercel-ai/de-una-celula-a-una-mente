// Motor de la red de garabatos: transformer con caché, lote continuo y prefijo compartido. Sin
// libc.
// MODO 0: float32 (referencia para pruebas)
//      1: SIMD128 con i16x8.mul (ARM sin SIMD relajado)     2: SIMD relajado con producto escalar
// i8 (VNNI en x86, sdot en ARM)
//      3: SIMD128 con i32x4.dot_i16x8_s (x86 sin relajado)  4: SIMD relajado con vpmaddubsw (x86
// sin VNNI)
// Los cuatro modos enteros dan los mismos bits; el trabajador elige el más rápido para cada
// máquina.
#include <wasm_simd128.h>
typedef signed char i8;
typedef unsigned char u8;
typedef short i16;
typedef int i32;
typedef unsigned u32;
typedef unsigned long long u64;
typedef float f32;
typedef double f64;
#ifndef MODO
#  define MODO 1
#endif
#define FUERA(n) __attribute__((export_name(#n)))
#define FIJO static inline __attribute__((always_inline))
#ifndef D  // ancho y capas: los pone compila.sh
#  define D 192
#endif
#ifndef NL
#  define NL 6
#endif
#define DH 32
#define NH (D / DH)
#define MLP (3 * D)
#define NC 256
#define CTX 160  // fichas de contexto, contando la de inicio
#define NF 99    // rasgos de cada ficha
#define TOPE 8   // clases que se pueden mezclar en un mapa
#define LT (CTX + 8)
#define v4 v128_t
#define FI(a) for (int i = 0; i < (a); i++)
#define carga4 wasm_v128_load
#define pon4 wasm_v128_store
#define mas wasm_f32x4_add
#define por wasm_f32x4_mul
#define todo4 wasm_f32x4_splat

// ---------- memoria: solo crece al iniciar
extern u32 __heap_base;
static u32 cima;
static void* pide(u32 n) {
  if (!cima) cima = ((u32)&__heap_base + 63) & ~63u;
  u32 p = cima;
  cima = (cima + n + 63) & ~63u;
  u32 hay = __builtin_wasm_memory_size(0) * 65536u;
  if (cima > hay) __builtin_wasm_memory_grow(0, (cima - hay + 65535) / 65536);
  return (void*)p;
}
void* memset(void* d, int c, unsigned long n) {
  __builtin_memset(d, c, n);
  return d;
}
void* memcpy(void* d, const void* s, unsigned long n) {
  __builtin_memcpy(d, s, n);
  return d;
}

// tramos cortos: el relleno y la copia de WebAssembly son llamadas caras para tan poco
FIJO void ceros(void* d, int n) {
  for (int i = 0; i < n; i += 16) pon4((i8*)d + i, wasm_i32x4_splat(0));
}
FIJO void copia(void* d, const void* s, int n) {
  for (int i = 0; i < n; i += 16) pon4((i8*)d + i, carga4((const i8*)s + i));
}
// ---------- matemáticas
FIJO f32 suma4(v4 a) {
  a = mas(a, wasm_i32x4_shuffle(a, a, 2, 3, 0, 1));
  a = mas(a, wasm_i32x4_shuffle(a, a, 1, 0, 3, 2));
  return wasm_f32x4_extract_lane(a, 0);
}
FIJO f32 max4(v4 a) {
  a = wasm_f32x4_pmax(a, wasm_i32x4_shuffle(a, a, 2, 3, 0, 1));
  a = wasm_f32x4_pmax(a, wasm_i32x4_shuffle(a, a, 1, 0, 3, 2));
  return wasm_f32x4_extract_lane(a, 0);
}
// redondeo al entero más cercano sumando 1,5·2^23 (vale para |x| < 2^22): dos sumas en vez de la
// conversión lenta con saturación
#define MAG 12582912.f
FIJO v4 aent(v4 x) {
  return wasm_i32x4_sub(mas(x, todo4(MAG)), wasm_i32x4_splat(0x4B400000));
}
FIJO v4 exp4(v4 x) {
  x = wasm_f32x4_pmax(x, todo4(-87.f));
  x = wasm_f32x4_pmin(x, todo4(88.f));
  v4 m = mas(por(x, todo4(1.44269504f)), todo4(MAG)), n = wasm_f32x4_sub(m, todo4(MAG));
  x = wasm_f32x4_sub(x, por(n, todo4(.693359375f)));
  x = mas(x, por(n, todo4(2.12194440e-4f)));
  v4 y = todo4(1.9875691500e-4f);
  y = mas(por(y, x), todo4(1.3981999507e-3f));
  y = mas(por(y, x), todo4(8.3334519073e-3f));
  y = mas(por(y, x), todo4(4.1665795894e-2f));
  y = mas(por(y, x), todo4(1.6666665459e-1f));
  y = mas(por(y, x), todo4(5.0000001201e-1f));
  y = mas(mas(por(por(y, x), x), x), todo4(1.f));
  return por(y, wasm_i32x4_add(wasm_i32x4_shl(m, 23), wasm_i32x4_splat(127 << 23)));
}
static f64 expd(f64 x) {
  f64 n = __builtin_nearbyint(x * 1.4426950408889634), r = x - n * .6931471805599453, s = 1, t = 1;
  for (int i = 1; i < 16; i++) {
    t *= r / i;
    s += t;
  }
  union {
    u64 u;
    f64 f;
  } z;
  z.u = (u64)((long long)n + 1023) << 52;
  return s * z.f;
}
static f64 lnd(f64 x) {
  union {
    f64 f;
    u64 u;
  } z;
  if (x < 1e-300) x = 1e-300;
  z.f = x;
  int e = (int)(z.u >> 52) - 1023;
  z.u = (z.u & 0xfffffffffffffull) | (1023ull << 52);
  f64 m = z.f;
  if (m > 1.4142135623730951) {
    m *= .5;
    e++;
  }
  f64 t = (m - 1) / (m + 1), t2 = t * t, s = 0;
  for (int k = 19; k > 0; k -= 2) s = s * t2 + 1.0 / k;
  return 2 * t * s + e * .6931471805599453;
}
static void senocos(f64 x, f64* se, f64* co) {
  f64 n = __builtin_nearbyint(x * .6366197723675814), r = x - n * 1.5707963267948966, r2 = r * r;
  f64 s =
      r * (1 + r2 * (-1. / 6 +
                     r2 * (1. / 120 +
                           r2 * (-1. / 5040 +
                                 r2 * (1. / 362880 + r2 * (-1. / 39916800 + r2 / 6227020800.))))));
  f64 c =
      1 + r2 * (-.5 +
                r2 * (1. / 24 +
                      r2 * (-1. / 720 +
                            r2 * (1. / 40320 + r2 * (-1. / 3628800 +
                                                     r2 * (1. / 479001600 - r2 / 87178291200.))))));
  int q = (int)n & 3;
  if (q & 1) {
    f64 t = s;
    s = c;
    c = -t;
  }
  if (q & 2) {
    s = -s;
    c = -c;
  }
  *se = s;
  *co = c;
}
// 8 senos y 8 cosenos de v a frecuencias que se doblan
static void ondas(f32 v, f32* o) {
  f64 s, c;
  senocos((f64)v * (3.141592653589793 / 512), &s, &c);
  FI(8) {
    o[i] = (f32)s;
    o[i + 8] = (f32)c;
    f64 t = 2 * s * c;
    c = c * c - s * s;
    s = t;
  }
}

// ---------- matrices de pesos, empaquetadas por paneles de salidas
typedef struct {
  i32 nf, nc;
  u8* vent;
  void* p;
  f32 *esc, *bias;
  i32* cor;
} Mat;  // cor: suma de cada fila por -128 (solo en el modo 4)
enum {
  ENT,
  HC,
  XX,
  YY,
  NADA,
  MX,
  BASE
};  // XX = ax sobre rx; YY = ay sobre ry; luego qkv,o,a,b de cada bloque
static Mat M[BASE + 4 * NL];
static f64 hechas;  // multiplicaciones hechas de verdad: pesos por entradas, y atención
#if MODO == 0
#  define PAN 8
#  define GR 1
#  ifndef RM
#    define RM 4
#  endif
typedef f32 Peso;
#elif MODO == 1
#  define PAN 16
#  define GR 1
#  ifndef RM
#    define RM 4
#  endif
typedef i8 Peso;
#elif MODO == 2 || MODO == 4
#  define PAN 8
#  define GR 4
#  ifndef RM
#    define RM 4
#  endif
typedef i8 Peso;
#else
#  define PAN 8
#  define GR 2
#  ifndef RM
#    define RM 4
#  endif
typedef i8 Peso;
#endif
#define SUBE(n, k) (((n) + (k) - 1) / (k) * (k))
static void forma(int id, int nf, int nc) {
  Mat* m = M + id;
  m->nf = nf;
  m->nc = nc;
  m->vent = pide(nf / PAN + 1);
  memset(m->vent, 16, nf / PAN + 1);
  m->p = pide(SUBE(nf, PAN) * SUBE(nc, 16) * sizeof(Peso));
  m->esc = pide(SUBE(nf, 16) * 4);
  m->bias = pide(SUBE(nf, 16) * 4);
  m->cor = pide(SUBE(nf, 16) * 4);
#if MODO == 2
  memset(m->p, 31, SUBE(nf, PAN) * SUBE(nc, 16));
#endif
}
// Barrera vacía: fija el orden de las operaciones para que cada fila se gaste entera antes de la
// siguiente y nada se derrame a la pila
#define ORDEN(a) __asm__ volatile("" : "+r"(a))
// núcleos: R filas de entrada por un panel de salidas. Índices sin signo: así los desplazamientos
// van dentro de la instrucción
#if MODO == 0
FIJO void nucleo(const u32 R, int nc, const f32* x, const f32* w, v4 a[RM][4], int vent) {
  v4 b[RM][2];
  for (u32 r = 0; r < R; r++) b[r][0] = b[r][1] = todo4(0);
  for (int i = 0; i < nc; i++) {
    v4 w0 = carga4(w), w1 = carga4(w + 4u);
    for (u32 r = 0; r < R; r++) {
      v4 s = wasm_v128_load32_splat(x + r);
      b[r][0] = mas(b[r][0], por(s, w0));
      b[r][1] = mas(b[r][1], por(s, w1));
    }
    x += R;
    w += 8u;
  }
  for (u32 r = 0; r < R; r++) {
    a[r][0] = b[r][0];
    a[r][1] = b[r][1];
  }
}
typedef f32 Ent;
#elif MODO == 1
// sumas en i16 (|x|<=127, |w|<=31): caben `vent` productos seguidos antes de pasar a i32
FIJO void nucleo(const u32 R, int nc, const i16* x, const i8* w, v4 a[RM][4], int vent) {
  for (u32 r = 0; r < R; r++)
    for (u32 v = 0; v < 4; v++) a[r][v] = wasm_i32x4_splat(0);
  for (int i = 0; i < nc; i += vent) {
    v4 b[RM][2];
    for (u32 r = 0; r < R; r++) b[r][0] = b[r][1] = wasm_i32x4_splat(0);
    for (int j = 0; j < vent; j += 2) {
#  define UNO(k)                                                                          \
    {                                                                                     \
      v4 w0 = wasm_i16x8_load8x8(w + 16u * k), w1 = wasm_i16x8_load8x8(w + 16u * k + 8u); \
      ORDEN(w0);                                                                          \
      ORDEN(w1);                                                                          \
      for (u32 r = 0; r < R; r++) {                                                       \
        v4 s = wasm_v128_load16_splat(x + R * k + r);                                     \
        ORDEN(s);                                                                         \
        b[r][0] = wasm_i16x8_add(b[r][0], wasm_i16x8_mul(s, w0));                         \
        b[r][1] = wasm_i16x8_add(b[r][1], wasm_i16x8_mul(s, w1));                         \
        ORDEN(b[r][0]);                                                                   \
        ORDEN(b[r][1]);                                                                   \
      }                                                                                   \
    }
      UNO(0u) UNO(1u) w += 32u;
      x += 2u * R;
    }
#  undef UNO
    for (u32 r = 0; r < R; r++)
      for (u32 v = 0; v < 2; v++) {
        a[r][2 * v] = wasm_i32x4_add(a[r][2 * v], wasm_i32x4_extend_low_i16x8(b[r][v]));
        a[r][2 * v + 1] = wasm_i32x4_add(a[r][2 * v + 1], wasm_i32x4_extend_high_i16x8(b[r][v]));
      }
  }
}
typedef i16 Ent;
#elif MODO == 2
// x con signo (8 bits) por peso+31 (7 bits sin signo): lo que el producto relajado garantiza igual
// en todas las máquinas.
FIJO void nucleo(const u32 R, int nc, const i8* x, const i8* w, v4 a[RM][4], int vent) {
  v4 b[RM][2];
  for (u32 r = 0; r < R; r++) {
    b[r][0] = a[r][0];
    b[r][1] = a[r][0];
  }
  for (int i = 0; i < nc; i += 8) {
#  define UNO(k)                                                         \
    {                                                                    \
      v4 p = carga4(w + 32u * k), q = carga4(w + 32u * k + 16u);         \
      ORDEN(p);                                                          \
      ORDEN(q);                                                          \
      for (u32 r = 0; r < R; r++) {                                      \
        v4 s = wasm_v128_load32_splat(x + 4u * (R * k + r));             \
        ORDEN(s);                                                        \
        b[r][0] = wasm_i32x4_relaxed_dot_i8x16_i7x16_add(s, p, b[r][0]); \
        b[r][1] = wasm_i32x4_relaxed_dot_i8x16_i7x16_add(s, q, b[r][1]); \
        ORDEN(b[r][0]);                                                  \
        ORDEN(b[r][1]);                                                  \
      }                                                                  \
    }
    UNO(0u) UNO(1u) w += 64u;
    x += 8u * R;
  }
#  undef UNO
  for (u32 r = 0; r < R; r++) {
    a[r][0] = b[r][0];
    a[r][1] = b[r][1];
  }
}
typedef i8 Ent;
#elif MODO == 4
// x+128 sin signo por peso con signo. Fuera de lo que garantiza la norma, por eso solo se usa donde
// huella() dice que la instrucción es vpmaddubsw.
// Cada carril de 16 bits suma varias entradas antes de pasar a i32 (cabe: 255 por la suma de pesos
// del mismo signo <= 32767, se comprueba al cargar)
FIJO void nucleov(const u32 R, int nc, const i8* x, const i8* w, v4 a[RM][4], const int vent) {
  for (int i = 0; i < nc; i += vent) {
    v4 b[RM][2];
    for (u32 r = 0; r < R; r++) b[r][0] = b[r][1] = wasm_i32x4_splat(0);
#  define UNO(k)                                                                        \
    {                                                                                   \
      v4 p = carga4(w + 32u * k), q = carga4(w + 32u * k + 16u);                        \
      ORDEN(p);                                                                         \
      ORDEN(q);                                                                         \
      for (u32 r = 0; r < R; r++) {                                                     \
        v4 s = wasm_v128_load32_splat(x + 4u * (R * k + r));                            \
        ORDEN(s);                                                                       \
        b[r][0] = k ? wasm_i16x8_add(b[r][0], wasm_i16x8_relaxed_dot_i8x16_i7x16(p, s)) \
                    : wasm_i16x8_relaxed_dot_i8x16_i7x16(p, s);                         \
        b[r][1] = k ? wasm_i16x8_add(b[r][1], wasm_i16x8_relaxed_dot_i8x16_i7x16(q, s)) \
                    : wasm_i16x8_relaxed_dot_i8x16_i7x16(q, s);                         \
        ORDEN(b[r][0]);                                                                 \
        ORDEN(b[r][1]);                                                                 \
      }                                                                                 \
    }
    UNO(0u) UNO(1u) if (vent == 16){UNO(2u) UNO(3u)} w += 8u * vent;
    x += (u32)vent * R;
#  undef UNO
    for (u32 r = 0; r < R; r++)
      for (u32 v = 0; v < 2; v++)
        a[r][v] = wasm_i32x4_add(a[r][v], wasm_i32x4_extadd_pairwise_i16x8(b[r][v]));
  }
}
FIJO void nucleo(const u32 R, int nc, const i8* x, const i8* w, v4 a[RM][4], int vent) {
  if (vent == 16)
    nucleov(R, nc, x, w, a, 16);
  else
    nucleov(R, nc, x, w, a, 8);
}
typedef i8 Ent;
#else
FIJO void nucleo(const u32 R, int nc, const i16* x, const i8* w, v4 a[RM][4], int vent) {
  v4 b[RM][2];
  for (u32 r = 0; r < R; r++) b[r][0] = b[r][1] = wasm_i32x4_splat(0);
  for (int i = 0; i < nc; i += 2) {
    v4 w0 = wasm_i16x8_load8x8(w), w1 = wasm_i16x8_load8x8(w + 8u);
    ORDEN(w0);
    ORDEN(w1);
    for (u32 r = 0; r < R; r++) {
      v4 s = wasm_v128_load32_splat(x + 2u * r);
      ORDEN(s);
      b[r][0] = wasm_i32x4_add(b[r][0], wasm_i32x4_dot_i16x8(s, w0));
      b[r][1] = wasm_i32x4_add(b[r][1], wasm_i32x4_dot_i16x8(s, w1));
      ORDEN(b[r][0]);
      ORDEN(b[r][1]);
    }
    w += 16u;
    x += 2u * R;
  }
  for (u32 r = 0; r < R; r++) {
    a[r][0] = b[r][0];
    a[r][1] = b[r][1];
  }
}
typedef i16 Ent;
#endif
static Ent* XE;
static f32* EE;
static i32* SE;  // entradas empaquetadas, su escala y su suma
// lleva una fila a enteros de 8 bits (escala propia) y la coloca en su grupo de R filas
static void aenteros(const f32* x, int nc, int R, int r, Ent* o, f32* e, i32* su) {
#if MODO == 0
  FI(nc) o[i * R + r] = x[i];
#else
  i16 t[MLP + 16] __attribute__((aligned(16)));
  v4 m = todo4(1e-20f);
  for (int i = 0; i < nc; i += 4) m = wasm_f32x4_pmax(m, wasm_f32x4_abs(carga4(x + i)));
  f32 mx = max4(m);
  *e = mx / 127.f;
  v4 s = todo4(127.f / mx), z = wasm_i32x4_splat(0);
  for (int i = 0; i < nc; i += 8) {
    v4 a = aent(por(carga4(x + i), s)), b = aent(por(carga4(x + i + 4), s));
    z = wasm_i32x4_add(z, wasm_i32x4_add(a, b));
    pon4(t + i, wasm_i16x8_narrow_i32x4(a, b));
  }
  *su = wasm_i32x4_extract_lane(z, 0) + wasm_i32x4_extract_lane(z, 1) +
        wasm_i32x4_extract_lane(z, 2) + wasm_i32x4_extract_lane(z, 3);
#  if MODO == 1
  FI(nc) o[i * R + r] = t[i];
#  elif MODO == 3
  int* q = (int*)o;
  for (int i = 0; i < nc / 2; i++) q[i * R + r] = ((int*)t)[i];
#  else
  for (int i = 0; i < nc; i += 16)
    pon4((i8*)t + i, wasm_v128_xor(wasm_i8x16_narrow_i16x8(carga4(t + i), carga4(t + i + 8)),
                                   wasm_i8x16_splat(MODO == 4 ? -128 : 0)));
  int* q = (int*)o;
  for (int i = 0; i < nc / 4; i++) q[i * R + r] = ((int*)t)[i];
#  endif
#endif
}
// Y[b] = M X[b] + sesgo. Las filas de X e Y van holgadas a múltiplo de 16
static void mat(const Mat* m, int B, const f32* X, int sx, f32* Y, int sy) {
  hechas += (f64)B * m->nf * m->nc;
  int nc = SUBE(m->nc, 16), ng = nc;
  const Peso* W = m->p;
  for (int b = 0; b < B;) {
    int R = B - b < RM ? B - b : RM;
    for (int r = 0; r < R; r++)
      aenteros(X + (b + r) * sx, nc, R, r, XE + b * nc, EE + b + r, SE + b + r);
    b += R;
  }
  for (int p = 0; p < m->nf; p += PAN) {
    const Peso* w = W + p * ng;
    int ve = m->vent[p / PAN];
    v4 es[4], se[4];
    for (int v = 0; v < PAN / 4; v++) {
      es[v] = carga4(m->esc + p + 4 * v);
      se[v] = carga4(m->bias + p + 4 * v);
    }
    for (int b = 0; b < B;) {
      int R = B - b < RM ? B - b : RM;
      const Ent* x = XE + b * nc;
      v4 a[RM][4];
#if MODO == 2
      for (int r = 0; r < R; r++) a[r][0] = wasm_i32x4_splat(-31 * SE[b + r]);
#elif MODO == 4
      for (int r = 0; r < R; r++) {
        a[r][0] = carga4(m->cor + p);
        a[r][1] = carga4(m->cor + p + 4);
      }
#endif
      switch (R) {
        case 1:
          nucleo(1, ng, x, w, a, ve);
          break;
        case 2:
          nucleo(2, ng, x, w, a, ve);
          break;
        case 3:
          nucleo(3, ng, x, w, a, ve);
          break;
#if RM > 4
        case 4:
          nucleo(4, ng, x, w, a, ve);
          break;
#endif
#if RM > 5
        case 5:
          nucleo(5, ng, x, w, a, ve);
          break;
#endif
        default:
          nucleo(RM, ng, x, w, a, ve);
      }
      for (int r = 0; r < R; r++) {
        f32* y = Y + (b + r) * sy + p;
#if MODO == 0
        for (int v = 0; v < 2; v++) pon4(y + 4 * v, mas(a[r][v], se[v]));
#else
        v4 e = todo4(EE[b + r]);
        for (int v = 0; v < PAN / 4; v++)
          pon4(y + 4 * v, mas(por(wasm_f32x4_convert_i32x4(a[r][v]), por(es[v], e)), se[v]));
#endif
      }
      b += R;
    }
  }
}

// ---------- estado
typedef struct {
  i32 viva, pos, n, clase, centro, lim, pen;
  u64 g;
  f32 temp, minp, topp, x, y, ax, ay, ix, iy, lp;
} Rama;
static int N, BM;
static Rama* RA;
static f32 g1[NL][D], g2[NL][D], gf[D], tq[NL], hpw[3][D], hpb[4], epw[2][D], exw[D][16], hqw[D],
    hqb[4], *EC, *TX;  // TX: ex(ondas(x+.5)) ya calculado
static f32 CO[CTX][16], SI[CTX][16];
static f32 *PTS, *PROB, *MAPA, *SAL, *TMP, *ATN, *HR, *HP;
static i32* CLS;
static int npre;  // npre: fichas de prefijo ya procesadas (con la de inicio)
static f32 *X, *T1, *Y1, *Z1, *SC, *QX, *QY;
static i16 *QI, *WI;
static f32* QF;
// caché de claves y valores: bloques de 4 fichas, con las cabezas intercaladas
#if MODO == 0
typedef f32 KV;
#else
typedef i8 KV;
#endif
#define CAPA(cap) (2 * (cap) * D * (int)sizeof(KV) + NH * (cap) * 4)
#define CK(b, cap, l, h) ((KV*)((b) + (l) * CAPA(cap)) + (h) * DH * 4)
#define CV(b, cap, l, h) ((KV*)((b) + (l) * CAPA(cap)) + (cap) * D + (h) * DH * 2)
#define CS(b, cap, l, h) \
  ((f32*)((b) + (l) * CAPA(cap) + 2 * (cap) * D * (int)sizeof(KV)) + (h) * (cap))
static i8 *CP, *CR, *CT;  // cachés: prefijo, ramas y efímeras del mapa
typedef struct {
  i8* c;
  i32 cap, n, pos;
  f32* atn;
} Fila;  // fila del lote: su caché, su índice en ella y su posición
static Fila* FL;

FIJO void norma(f32* o, const f32* x, const f32* g) {
  v4 s = todo4(0);
  for (int i = 0; i < D; i += 4) {
    v4 a = carga4(x + i);
    s = mas(s, por(a, a));
  }
  v4 k = todo4(1.f / __builtin_sqrtf(suma4(s) / D + 1e-6f));
  for (int i = 0; i < D; i += 4) pon4(o + i, por(carga4(x + i), por(k, carga4(g + i))));
}
// normaliza una cabeza y la gira según su posición
FIJO void giraq(f32* x, int pos) {
  v4 s = todo4(0);
  for (int i = 0; i < DH; i += 4) {
    v4 a = carga4(x + i);
    s = mas(s, por(a, a));
  }
  v4 k = todo4(1.f / __builtin_sqrtf(suma4(s) / DH + 1e-6f));
  for (int i = 0; i < 16; i += 4) {
    v4 a = por(carga4(x + i), k), b = por(carga4(x + 16 + i), k), c = carga4(CO[pos] + i),
       n = carga4(SI[pos] + i);
    pon4(x + i, wasm_f32x4_sub(por(a, c), por(b, n)));
    pon4(x + 16 + i, mas(por(a, n), por(b, c)));
  }
}
#define EK 22.4f  // |clave| <= sqrt(32): 126,7 como mucho
#define EQ 5000.f
#if MODO
// producto i16 (consulta o pesos de atención) por i8 (caché), por parejas; ps y vs son los saltos
// entre parejas y entre salidas
FIJO void pares(const u32 R, const u32 V, int np, const i16* x, const u32 sx, const i8* w,
                const u32 ps, const u32 vs, v4 a[4][8]) {
  v4 b[4][8];
  for (u32 r = 0; r < R; r++)
    for (u32 v = 0; v < V; v++) b[r][v] = wasm_i32x4_splat(0);
  for (int p = 0; p < np; p++) {
    if (R == 1) {
      v4 s = wasm_v128_load32_splat(x);
      ORDEN(s);
      for (u32 v = 0; v < V; v++) {
        b[0][v] = wasm_i32x4_add(b[0][v], wasm_i32x4_dot_i16x8(s, wasm_i16x8_load8x8(w + v * vs)));
        ORDEN(b[0][v]);
      }
    } else {
      v4 q[8];
      for (u32 v = 0; v < V; v++) {
        q[v] = wasm_i16x8_load8x8(w + v * vs);
        ORDEN(q[v]);
      }
      for (u32 r = 0; r < R; r++) {
        v4 s = wasm_v128_load32_splat(x + r * sx);
        ORDEN(s);
        for (u32 v = 0; v < V; v++) {
          b[r][v] = wasm_i32x4_add(b[r][v], wasm_i32x4_dot_i16x8(s, q[v]));
          ORDEN(b[r][v]);
        }
      }
    }
    x += 2;
    w += ps;
  }
  for (u32 r = 0; r < R; r++)
    for (u32 v = 0; v < V; v++) a[r][v] = b[r][v];
}
#  define PK 8
#  define VK (D * 4)
#  define PV (D * 2)
FIJO void claves(const int R, int nb, const i16* q, const i8* K, f32* s, v4 f) {
  int b = 0;
  v4 a[4][8];  // R filas contra nb bloques de 4 claves
  if (R == 1)
    for (; b + 4 <= nb; b += 4) {
      pares(1, 4, 16, q, D, K + b * VK, PK, VK, a);
      for (int v = 0; v < 4; v++) pon4(s + 4 * (b + v), por(wasm_f32x4_convert_i32x4(a[0][v]), f));
    }
  for (; b + 2 <= nb; b += 2) {
    pares(R, 2, 16, q, D, K + b * VK, PK, VK, a);
    for (int r = 0; r < R; r++)
      for (int v = 0; v < 2; v++)
        pon4(s + r * LT + 4 * (b + v), por(wasm_f32x4_convert_i32x4(a[r][v]), f));
  }
  if (b < nb) {
    pares(R, 1, 16, q, D, K + b * VK, PK, VK, a);
    for (int r = 0; r < R; r++) pon4(s + r * LT + 4 * b, por(wasm_f32x4_convert_i32x4(a[r][0]), f));
  }
}
FIJO void valores(const int R, int nb, const i16* w, const i8* V, i32* y, const int sy) {
  v4 a[4][8];
  for (int m = 0; m < 8; m += 4) {
    pares(R, 4, nb * 2, w, LT, V + m * 8, PV, 8, a);
    for (int r = 0; r < R; r++)
      for (int v = 0; v < 4; v++) {
        i32* o = y + r * sy + 4 * (m + v);
        pon4(o, wasm_i32x4_add(carga4(o), a[r][v]));
      }
  }
}
#endif

// De parecidos a pesos que suman 1, y a enteros de 16 bits. Si se pide, guarda a qué atiende
static void reparte(int l, int h, int B, int P) {
  const int P4 = SUBE(P, 4);
  for (int r = 0; r < B; r++) {
    f32* s = SC + r * LT;
    int n = FL[r].n + 1, n4 = SUBE(n, 4), T = P4 + n4;
    for (int i = P; i < P4; i++) s[i] = -1e9f;
    for (int i = n; i < n4; i++) s[P4 + i] = -1e9f;  // casillas de relleno
    v4 m = carga4(s);
    for (int i = 4; i < T; i += 4) m = wasm_f32x4_pmax(m, carga4(s + i));
    m = todo4(max4(m));
    v4 z = todo4(0);
    for (int i = 0; i < T; i += 4) {
      v4 e = exp4(wasm_f32x4_sub(carga4(s + i), m));
      z = mas(z, e);
      pon4(s + i, e);
    }
    v4 k = todo4(1.f / suma4(z));
    if (l >= NL - 2 && FL[r].atn) {
      f32* a = FL[r].atn;
      if (l == NL - 2 && !h) ceros(a, T * 4);
      v4 c = por(k, todo4(1.f / (2 * NH)));
      for (int i = 0; i < T; i += 4) pon4(a + i, mas(carga4(a + i), por(carga4(s + i), c)));
    }
    const f32 *e0 = CS(CP, CTX, l, h), *e1 = CS(FL[r].c, FL[r].cap, l, h);
    m = todo4(1e-20f);
    for (int i = 0; i < P4; i += 4) {
      v4 w = por(por(carga4(s + i), k), carga4(e0 + i));
      m = wasm_f32x4_pmax(m, w);
      pon4(s + i, w);
    }
    for (int i = 0; i < n4; i += 4) {
      v4 w = por(por(carga4(s + P4 + i), k), carga4(e1 + i));
      m = wasm_f32x4_pmax(m, w);
      pon4(s + P4 + i, w);
    }
#if MODO
    f32 mx = max4(m);
    EE[r] = mx / 32767.f;
    v4 e = todo4(32767.f / mx);
    i16* w = WI + r * LT;
    for (int i = 0; i < T; i += 4) {
      v4 a = aent(por(carga4(s + i), e));
      wasm_v128_store64_lane(w + i, wasm_i16x8_narrow_i32x4(a, a), 0);
    }
#endif
  }
}
static void relee(int i, int P);
static void ficha_de(int b, int i);
static void tronco(int B, int P, f32* H);
static void entra(int B, const i32* cl);
#if MODO == 0
static int memoria = 1;
static void atiende(int l, int h, int B, int P) {
  const int P4 = SUBE(P, 4), nbp = P4 / 4;
  for (int r = 0; r < B; r++) {
    const f32* q = QF + r * D + h * DH;
    f32* s = SC + r * LT;
    int nb = nbp + (FL[r].n >> 2) + 1;
    for (int b = 0; b < nb; b++) {
      const f32* K = b < nbp ? CK(CP, CTX, l, h) + b * D * 4
                             : CK(FL[r].c, FL[r].cap, l, h) + (b - nbp) * D * 4;
      v4 a = todo4(0);
      FI(DH) a = mas(a, por(wasm_v128_load32_splat(q + i), carga4(K + 4 * i)));
      pon4(s + 4 * b, por(a, todo4(1 / 5.656854249492381f)));
    }
  }
  reparte(l, h, B, P);
  for (int r = 0; r < B; r++) {
    f32 *y = Z1 + r * D + h * DH, *s = SC + r * LT;
    v4 a[8];
    FI(8) a[i] = todo4(0);
    for (int t = 0; t < P4 + FL[r].n + 1; t++) {
      if (t >= P && t < P4) continue;
      int u = t < P4 ? t : t - P4;
      const f32* V = (t < P4 ? CV(CP, CTX, l, h) : CV(FL[r].c, FL[r].cap, l, h)) + (u >> 1) * D * 2;
      v4 w = todo4(s[t]);
      FI(8) {
        v4 c = carga4(V + 8 * i), d = carga4(V + 8 * i + 4);
        a[i] = mas(a[i], por(w, u & 1 ? wasm_i32x4_shuffle(c, d, 1, 3, 5, 7)
                                      : wasm_i32x4_shuffle(c, d, 0, 2, 4, 6)));
      }
    }
    FI(8) pon4(y + 4 * i, a[i]);
  }
}
static void avanza(const int* cual, int B, int P) {
  if (!memoria)
    for (int b = 0; b < B; b++) relee(cual[b], P);
  for (int b = 0; b < B; b++) ficha_de(b, cual[b]);
  entra(B, CLS);
  tronco(B, P, Z1);
}
#else
FIJO void suelta(int r, int h) {
  v4 e = todo4(EE[r]);
  f32* y = Z1 + r * D + h * DH;
  for (int i = 0; i < DH; i += 4) pon4(y + i, por(wasm_f32x4_convert_i32x4(carga4(y + i)), e));
}
#  define SUYO(que) que(FL[r].c, FL[r].cap, l, h)
//[ver motor
static int memoria = 1;  // 1 recuerda lo que ya ha leído; 0 lo relee en cada punto

// Una cabeza de atención. B dibujos avanzan a la vez y todos empiezan por tu
// trazo: está leído una vez, en CP, y lo comparten. Lo de cada uno va aparte.
static void atiende(int l, int h, int B, int P) {
  const int P4 = SUBE(P, 4), tuyo = P4 / 4;
  int r = 0;
  const i16 *q = QI + h * DH, *w = WI;
  i32* z = (i32*)Z1 + h * DH;
  const i8 *K = CK(CP, CTX, l, h), *V = CV(CP, CTX, l, h);
  const v4 f = todo4(tq[l] / (5.656854249492381f * EK * EQ));
  for (; r + 4 <= B; r += 4)
    claves(4, tuyo, q + r * D, K, SC + r * LT, f);  // ¿qué parte importa ahora?
  for (; r < B; r++) claves(1, tuyo, q + r * D, K, SC + r * LT, f);
  for (r = 0; r < B; r++) claves(1, FL[r].n / 4 + 1, q + r * D, SUYO(CK), SC + r * LT + P4, f);
  reparte(l, h, B, P);  // atención que suma 1
  for (r = 0; r < B; r++) ceros(z + r * D, DH * 4);
  for (r = 0; r + 2 <= B; r += 2) valores(2, tuyo, w + r * LT, V, z + r * D, D);
  for (; r < B; r++) valores(1, tuyo, w + r * LT, V, z + r * D, D);
  for (r = 0; r < B; r++) {
    valores(1, FL[r].n / 4 + 1, w + r * LT + P4, SUYO(CV), z + r * D, D);
    suelta(r, h);
  }
}
// Un punto más para cada uno de los B dibujos
static void avanza(const int* cual, int B, int P) {
  if (!memoria)
    for (int b = 0; b < B; b++) relee(cual[b], P);   // tu trazo y el suyo, enteros
  for (int b = 0; b < B; b++) ficha_de(b, cual[b]);  // el último punto de cada uno
  entra(B, CLS);
  tronco(B, P, Z1);
}
//]
#endif

// Pasa B filas por la red: X entra y H sale. P fichas de la caché CP son comunes a todas.
static void tronco(int B, int P, f32* H) {
  for (int l = 0; l < NL; l++) {
    Mat* mb = M + BASE + 4 * l;
    FI(B) norma(T1 + i * D, X + i * D, g1[l]);
    mat(mb, B, T1, D, Y1, MLP);
    for (int r = 0; r < B; r++) {
      f32 *q = Y1 + r * MLP, *k = q + D, *v = k + D;
      Fila* f = FL + r;
      int n = f->n;
      for (int h = 0; h < NH; h++) {
        giraq(q + h * DH, f->pos);
        giraq(k + h * DH, f->pos);
        const f32 *kk = k + h * DH, *vv = v + h * DH;
        KV *K = CK(f->c, f->cap, l, h) + (n >> 2) * D * 4,
           *V = CV(f->c, f->cap, l, h) + (n >> 1) * D * 2;
        int a = n & 3, b = n & 1;
#if MODO == 0
        FI(DH) {
          K[i * 4 + a] = kk[i];
          V[i * 2 + b] = vv[i];
          QF[r * D + h * DH + i] = q[h * DH + i] * tq[l];
        }
        CS(f->c, f->cap, l, h)[n] = 1;
#else
        v4 m = todo4(1e-20f);
        for (int i = 0; i < DH; i += 4) m = wasm_f32x4_pmax(m, wasm_f32x4_abs(carga4(vv + i)));
        f32 mv = max4(m);
        CS(f->c, f->cap, l, h)[n] = mv / 127.f;
        i8 t[64] __attribute__((aligned(16)));
        const f32* qq = q + h * DH;
        v4 ek = todo4(EK), ev = todo4(127.f / mv), eq = todo4(EQ);
#  define A32(p, e) aent(por(carga4(p), e))
        for (int i = 0; i < DH; i += 16) {
          pon4(t + i, wasm_i8x16_narrow_i16x8(
                          wasm_i16x8_narrow_i32x4(A32(kk + i, ek), A32(kk + i + 4, ek)),
                          wasm_i16x8_narrow_i32x4(A32(kk + i + 8, ek), A32(kk + i + 12, ek))));
          pon4(t + 32 + i, wasm_i8x16_narrow_i16x8(
                               wasm_i16x8_narrow_i32x4(A32(vv + i, ev), A32(vv + i + 4, ev)),
                               wasm_i16x8_narrow_i32x4(A32(vv + i + 8, ev), A32(vv + i + 12, ev))));
        }
        for (int i = 0; i < DH; i += 8)
          pon4(QI + r * D + h * DH + i,
               wasm_i16x8_narrow_i32x4(A32(qq + i, eq), A32(qq + i + 4, eq)));
        v4 ma = wasm_i16x8_eq(wasm_i16x8_const(0, 1, 2, 3, 0, 1, 2, 3),
                              wasm_i16x8_splat(a));  // carril de esta clave en su bloque
        for (int j = 0; j < 2; j++) {
          v4 c = carga4(t + 16 * j);
#  define MEZ(q, x, y)                                                                    \
    {                                                                                     \
      v4 o = carga4(K + 64 * j + 16 * q);                                                 \
      pon4(K + 64 * j + 16 * q,                                                           \
           wasm_v128_bitselect(wasm_i16x8_shuffle(c, c, x, x, x, x, y, y, y, y), o, ma)); \
    }
          MEZ(0, 0, 1) MEZ(1, 2, 3) MEZ(2, 4, 5) MEZ(3, 6, 7)
        }
        for (int i = 0; i < 4; i++) {
          v4 e = wasm_u16x8_load8x8(t + 32 + 8 * i), c = carga4(V + 16 * i);
          pon4(V + 16 * i,
               b ? wasm_v128_or(wasm_v128_and(c, wasm_i16x8_splat(255)), wasm_i16x8_shl(e, 8))
                 : wasm_v128_or(wasm_v128_and(c, wasm_i16x8_splat(-256)), e));
        }
#endif
      }
    }
    for (int r = 0; r < B; r++) hechas += 2. * D * (P + FL[r].n + 1);
    for (int h = 0; h < NH; h++) atiende(l, h, B, P);
    mat(mb + 1, B, Z1, D, T1, D);
    FI(B * D / 4) pon4(X + 4 * i, mas(carga4(X + 4 * i), carga4(T1 + 4 * i)));
    FI(B) norma(T1 + i * D, X + i * D, g2[l]);
    mat(mb + 2, B, T1, D, Y1, MLP);
    FI(B * MLP / 4) {
      v4 a = wasm_f32x4_pmax(todo4(0), carga4(Y1 + 4 * i));
      pon4(Y1 + 4 * i, por(a, a));
    }
    mat(mb + 3, B, Y1, MLP, T1, D);
    FI(B * D / 4) pon4(X + 4 * i, mas(carga4(X + 4 * i), carga4(T1 + 4 * i)));
  }
  FI(B) norma(H + i * D, X + i * D, gf);
}

// ---------- entrada: rasgos de cada ficha
typedef struct {
  f32 x, y, ax, ay, ix, iy;
  i32 pen;
} Paso;
static Paso* HI;  // lo que entró en cada punto de cada rama, para poder releerlo
static void rasgos(f32* o, f32 x, f32 y, f32 ax, f32 ay, f32 ix, f32 iy, int pen) {
  ceros(o, 112 * 4);
  if (pen != 2) {
    ondas(x, o);
    ondas(y, o + 16);
    ondas((x - ax) * 4, o + 32);
    ondas((y - ay) * 4, o + 48);
    ondas(x - ix, o + 64);
    ondas(y - iy, o + 80);
  }
  o[96 + pen] = 1;
  FI(NF) o[i] *= .35f;
}
static void entra(int B, const i32* cl) {
  mat(M + ENT, B, Y1, 112, X, D);
  FI(B) if (cl[i] >= 0) {
    f32 *x = X + i * D, *e = EC + cl[i] * D;
    for (int j = 0; j < D; j += 4) pon4(x + j, mas(carga4(x + j), carga4(e + j)));
  }
}

// ---------- salida: pluma, x, y
static void blanda(f32* z, int n) {
  v4 m = carga4(z), s = todo4(0);
  for (int i = 4; i < n; i += 4) m = wasm_f32x4_pmax(m, carga4(z + i));
  m = todo4(max4(m));
  for (int i = 0; i < n; i += 4) {
    v4 e = exp4(wasm_f32x4_sub(carga4(z + i), m));
    s = mas(s, e);
    pon4(z + i, e);
  }
  s = todo4(1.f / suma4(s));
  for (int i = 0; i < n; i += 4) pon4(z + i, por(carga4(z + i), s));
}
// suma los logits absolutos y los relativos a la casilla actual
static void junta(f32* z, const f32* a, int cur) {
  static f32 e[528];
  const f32* r = a + 256;
  for (int i = 0; i < 128; i += 4) {
    pon4(e + i, todo4(r[0]));
  }
  copia(e + 128, r, 260 * 4);
  for (int i = 385; i < 516; i++) e[i] = r[256];
  const f32* p = e + 256 - cur;
  for (int i = 0; i < 256; i += 4) pon4(z + i, mas(carga4(a + i), carga4(p + i)));
}
static u32 azar(u64* g) {
  u64 o = *g;
  *g = o * 6364136223846793005ull + 1442695040888963407ull;
  u32 x = (u32)(((o >> 18) ^ o) >> 27), r = (u32)(o >> 59);
  return (x >> r) | (x << ((32 - r) & 31));
}
FIJO f32 azarf(u64* g) {
  return (azar(g) >> 8) * (1.f / 16777216.f);
}
static inline int casilla(f32 v) {
  return v < 0 ? 0 : v > 255 ? 255 : (int)v;
}
// elige con corte min-p y top-p (sobre las probabilidades a temperatura 1) y luego temperatura
static int elige(const f32* z, int n, f32 T, f32 mp, f32 tp, u64* g, f32* lp) {
  static f32 p[256], q[256];
  v4 m = carga4(z), s = todo4(0);
  for (int i = 4; i < n; i += 4) m = wasm_f32x4_pmax(m, carga4(z + i));
  f32 mx = max4(m);
  m = todo4(mx);
  for (int i = 0; i < n; i += 4) {
    v4 e = exp4(wasm_f32x4_sub(carga4(z + i), m));
    s = mas(s, e);
    pon4(p + i, e);
  }
  f32 tot = suma4(s);
  int k = 0;
  if (T < .02f) {
    for (int i = 1; i < n; i++)
      if (p[i] > p[k]) k = i;
  } else {
    if (mp > 1) mp = 1;
    if (tp < 1) {
      int c = 0;
      FI(n) if (p[i] >= mp) {
        f32 v = p[i];
        int j = c++;
        for (; j > 0 && q[j - 1] < v; j--) q[j] = q[j - 1];
        q[j] = v;
      }
      f32 a = 0;
      int j = 0;
      for (; j < c; j++) {
        a += q[j];
        if (a >= tp * tot) break;
      }
      if (j < c && q[j] > mp) mp = q[j];
    }
    v4 u = todo4(mp), it = todo4(1.f / T);
    s = todo4(0);
    for (int i = 0; i < n; i += 4) {
      v4 e = carga4(p + i), c = wasm_f32x4_ge(e, u);
      if (T != 1.f) e = exp4(por(wasm_f32x4_sub(carga4(z + i), m), it));
      e = wasm_v128_and(e, c);
      s = mas(s, e);
      pon4(q + i, e);
    }
    f32 r = azarf(g) * suma4(s), a = 0;
    k = -1;
    int ult = 0;
    FI(n) if (q[i] > 0) {
      ult = i;
      a += q[i];
      if (a > r) {
        k = i;
        break;
      }
    }
    if (k < 0) k = ult;
  }
  *lp += (f32)lnd(p[k] / tot);
  return k;
}
static void lpluma(const f32* h, f32* z) {
  for (int k = 0; k < 3; k++) {
    v4 s = todo4(0);
    for (int i = 0; i < D; i += 4) s = mas(s, por(carga4(h + i), carga4(hpw[k] + i)));
    z[k] = suma4(s) + hpb[k];
  }
  z[3] = -1e9f;
}
// la nota que se pone la red al levantar el lápiz
static f32 lnota(const f32* h) {
  v4 s = todo4(0);
  for (int i = 0; i < D; i += 4) s = mas(s, por(carga4(h + i), carga4(hqw + i)));
  return suma4(s) + hqb[0];
}
FIJO void sumapluma(f32* q, const f32* h, int pen) {
  for (int i = 0; i < D; i += 4) pon4(q + i, mas(carga4(h + i), carga4(epw[pen] + i)));
}
// QX (B filas) y su x elegida -> QX listo para la cabeza de y
static void condx(int B, const i32* x) {
  FI(B) {
    const f32 *q = QX + i * D, *t = TX + x[i] * D;
    f32* o = T1 + i * D;
    for (int j = 0; j < D; j += 4)
      pon4(o + j, wasm_f32x4_pmax(todo4(0), mas(carga4(q + j), carga4(t + j))));
  }
  mat(M + MX, B, T1, D, X, D);
  FI(B * D / 4) pon4(QX + 4 * i, mas(carga4(QX + 4 * i), carga4(X + 4 * i)));
}

// ---------- interfaz
FUERA(buf) void* buf(int i) {
  void* b[] = {PTS, PROB, MAPA, SAL, TMP, ATN, HR,  HP,  CLS, EC,
               gf,  tq,   hpw,  hpb, epw, QY,  exw, hqw, hqb};
  return b[i];
}
FUERA(ganancia) f32* ganancia(int l, int k) {
  return k ? g2[l] : g1[l];
}
FUERA(sesgo) f32* sesgo(int id) {
  return M[id].bias;
}
FUERA(usada) u32 usada(void) {
  return cima;
}
FUERA(inicia) int inicia(int ramas) {
  if (N) return 0;
  N = ramas;
  BM = N < 32 ? 32 : N;
  int id = BASE;
  forma(ENT, D, NF);
  forma(HC, NC, D);
  forma(XX, 513, D);
  forma(YY, 513, D);
  forma(MX, D, D);
  for (int l = 0; l < NL; l++) {
    forma(id++, 3 * D, D);
    forma(id++, D, D);
    forma(id++, MLP, D);
    forma(id++, D, MLP);
  }
  RA = pide(N * sizeof(Rama));
  EC = pide(NC * D * 4);
  TX = pide(256 * D * 4);
  PTS = pide(CTX * 12);
  PROB = pide(CTX * NC * 4);
  MAPA = pide(4096 * 4);
  SAL = pide(N * 6 * 4);
  TMP = pide(MLP * D * 4 + MLP * 4);
  ATN = pide((N + 1) * LT * 4);
  HR = pide((N + TOPE) * D * 4);
  HP = pide(CTX * D * 4);
  CLS = pide(BM * 4 + TOPE * 8);
  XE = pide(BM * MLP * sizeof(Ent));
  EE = pide(BM * 4);
  SE = pide(BM * 4);
  X = pide(BM * D * 4);
  T1 = pide(BM * D * 4);
  Y1 = pide(BM * MLP * 4);
  Z1 = pide(BM * D * 4);
  SC = pide(BM * LT * 4);
  WI = pide(BM * LT * 2);
  QI = pide(BM * D * 2);
  QX = pide(BM * D * 4);
  QY = pide(BM * 528 * 4);
#if MODO == 0
  QF = pide(BM * D * 4);
#endif
  FL = pide(BM * sizeof(Fila));
  CP = pide(CAPA(CTX) * NL);
  CR = pide(CAPA(CTX) * NL * N);
  HI = pide(N * CTX * sizeof(Paso));
  CT = pide(CAPA(4) * NL * TOPE);
  for (int i = 0; i < 16; i++) {
    f64 f = expd(-(f64)i / 16 * 6.907755278982137);
    for (int t = 0; t < CTX; t++) {
      f64 s, c;
      senocos(t * f, &s, &c);
      CO[t][i] = (f32)c;
      SI[t][i] = (f32)s;
    }
  }
  return (int)cima;
}
// coloca nf filas de una matriz leídas de TMP: enteros i8 por filas y, detrás (en TMP+MLP*D*4), una
// escala por fila. En MODO 0, float32
FUERA(carga) void carga(int id, int f0, int nf) {
  Mat* m = M + id;
  int nc = m->nc, ng = SUBE(nc, 16);
  const f32* e = TMP + MLP * D;
  for (int f = 0; f < nf; f++) {
    int F = f0 + f, p = F / PAN * PAN, o = F - p;
    m->esc[F] = e[f];
    Peso* w = (Peso*)m->p + p * ng;
#if MODO == 0
    FI(nc) w[i * PAN + o] = TMP[f * nc + i];
#else
    const i8* t = (i8*)TMP + f * nc;
    FI(nc) w[i / GR * PAN * GR + o * GR + i % GR] = t[i] + (MODO == 2 ? 31 : 0);
#  if MODO == 4
    int c = 0;
    FI(nc) c += t[i];
    m->cor[F] = -128 * c;
    for (int i = 0; i < nc; i += 16)
      for (int k = 0; k < 2; k++) {
        int a = 0, b = 0;
        for (int j = i; j < nc && j < i + 16; j++)
          if ((j >> 1 & 1) == k) {
            if (t[j] > 0)
              a += t[j];
            else
              b -= t[j];
          }
        if (a > 128 || b > 128) m->vent[F / PAN] = 8;
      }
#  else
    for (int i = 0; i < nc; i += 16) {
      int s = 0;
      for (int j = i; j < nc && j < i + 16; j++) s += t[j] < 0 ? -t[j] : t[j];
      if (s * 127 > 32767) m->vent[F / PAN] = 8;
    }
#  endif
#endif
  }
}
// con todos los pesos dentro, tabula lo que depende solo de x
FUERA(lista) void lista(void) {
  for (int x = 0; x < 256; x++) {
    f32 o[16];
    ondas(x + .5f, o);
    FI(D) {
      f64 s = 0;
      for (int j = 0; j < 16; j++) s += (f64)exw[i][j] * o[j];
      TX[x * D + i] = (f32)s;
    }
  }
  npre = 0;
}
#if MODO == 2
// Qué instrucción hay detrás del producto relajado: 0 ARM (sdot), 1 VNNI, 2 vpmaddubsw (el módulo
// del modo 4 va mejor), 3 otra cosa
FUERA(huella) int huella(void) {
  static volatile v4 A, B, C;
  A = wasm_i8x16_splat(127);
  B = wasm_i8x16_splat(-1);
  C = wasm_i32x4_splat(0);
  int s = wasm_i32x4_extract_lane(wasm_i32x4_relaxed_dot_i8x16_i7x16_add(A, B, C), 0),
      t = wasm_i16x8_extract_lane(wasm_i16x8_relaxed_dot_i8x16_i7x16(B, B), 0);
  return s == 129540 ? 1 : s == 65534 && t == -510 ? 2 : s == -508 ? 0 : 3;
}
#endif
FUERA(ventanas) int ventanas(void) {
  int n = 0;
  FI(BASE + 4 * NL) for (int p = 0; p * PAN < M[i].nf; p++) if (M[i].vent) n += M[i].vent[p] == 8;
  return n;
}

// Procesa las fichas [a,b) del prefijo (0 = inicio, i = punto i-1 de PTS), a ciegas o con clase;
// deja PROB y HP de cada una
static void ficha(int i, f32* x, f32* y, f32* ax, f32* ay, f32* ix, f32* iy, int* pen) {
  *x = *y = *ax = *ay = *ix = *iy = 0;
  *pen = 2;
  if (!i) return;
  const f32* p = PTS + 3 * (i - 1);
  *x = p[0];
  *y = p[1];
  *pen = p[2] != 0;
  if (i > 1) {
    *ax = p[-3];
    *ay = p[-2];
  }
  int j = i;
  while (j > 1 && PTS[3 * (j - 1) + 2] == 0) j--;
  *ix = PTS[3 * (j - 1)];
  *iy = PTS[3 * (j - 1) + 1];
}
static void llena(int r, const Paso* p, int cl) {
  rasgos(Y1 + r * 112, p->x, p->y, p->ax, p->ay, p->ix, p->iy, p->pen);
  CLS[r] = cl;
}
static void ficha_de(int b, int i) {
  Rama* r = RA + i;
  Paso* p = HI + i * CTX + r->n;
  *p = (Paso){r->x, r->y, r->ax, r->ay, r->ix, r->iy, r->pen};
  llena(b, p, r->clase);
  FL[b] = (Fila){CR + CAPA(CTX) * NL * i, CTX, r->n, r->pos, ATN + i * LT};
}
// Como si no se hubiera guardado nada: pasa otra vez por la red el trazo de partida y todos los
// puntos que lleva la rama. Salen los mismos bits
static void relee(int i, int P) {
  Rama* r = RA + i;
  for (int a = 0; a < P;) {
    int B = P - a < 32 ? P - a : 32;
    for (int k = 0; k < B; k++) {
      Paso p;
      ficha(a + k, &p.x, &p.y, &p.ax, &p.ay, &p.ix, &p.iy, &p.pen);
      llena(k, &p, -1);
      FL[k] = (Fila){CP, CTX, a + k, a + k, 0};
    }
    entra(B, CLS);
    tronco(B, 0, Z1);
    a += B;
  }
  for (int a = 0; a < r->n;) {
    int B = r->n - a < 32 ? r->n - a : 32;
    for (int k = 0; k < B; k++) {
      llena(k, HI + i * CTX + a + k, r->clase);
      FL[k] = (Fila){CR + CAPA(CTX) * NL * i, CTX, a + k, P + a + k, 0};
    }
    entra(B, CLS);
    tronco(B, P, Z1);
    a += B;
  }
}
FUERA(recuerda) void recuerda(int si) {
  memoria = si;
}
FUERA(multiplicaciones) f64 multiplicaciones(void) {
  f64 n = hechas;
  hechas = 0;
  return n;
}
FUERA(prefijo) void prefijo(int a, int b, int clase, int probs) {
  if (b > CTX) b = CTX;
  for (int i = 0; i < N; i++) RA[i].viva = 0;
  while (a < b) {
    int B = b - a < 32 ? b - a : 32;
    i32* cl = CLS;
    for (int r = 0; r < B; r++) {
      f32 v[6];
      int p;
      ficha(a + r, v, v + 1, v + 2, v + 3, v + 4, v + 5, &p);
      rasgos(Y1 + r * 112, v[0], v[1], v[2], v[3], v[4], v[5], p);
      cl[r] = clase;
      FL[r] = (Fila){CP, CTX, a + r, a + r, 0};
    }
    entra(B, cl);
    FL[B - 1].atn = ATN + N * LT;
    tronco(B, 0, HP + a * D);
    if (probs) {
      mat(M + HC, B, HP + a * D, D, PROB + a * NC, NC);
      FI(B) blanda(PROB + (a + i) * NC, NC);
    }
    a += B;
  }
  npre = b;
}
// Mira a ciegas un final: los n puntos de PTS que siguen al trazo, sin decirle a la red qué quería
// dibujar. No toca las ramas. Devuelve la fila de PROB
FUERA(mira) int mira(int n) {
  int a = npre, B = 0;
  const int b = npre + n > CTX ? CTX : npre + n;
  while (a < b) {
    B = b - a < 32 ? b - a : 32;
    for (int r = 0; r < B; r++) {
      f32 v[6];
      int p;
      ficha(a + r, v, v + 1, v + 2, v + 3, v + 4, v + 5, &p);
      rasgos(Y1 + r * 112, v[0], v[1], v[2], v[3], v[4], v[5], p);
      CLS[r] = -1;
      FL[r] = (Fila){CP, CTX, a + r, a + r, 0};
    }
    entra(B, CLS);
    tronco(B, 0, Z1);
    a += B;
  }
  if (B) {
    mat(M + HC, 1, Z1 + (B - 1) * D, D, PROB + (b - 1) * NC, NC);
    blanda(PROB + (b - 1) * NC, NC);
  }
  return b - 1;
}
FUERA(trunca) void trunca(int n) {
  if (n < npre) npre = n;
  for (int i = 0; i < N; i++) RA[i].viva = 0;
}
// Nace una rama desde la última ficha del prefijo, repetida ya con su clase (-1: sin clase).
// Devuelve su hueco o -1
FUERA(nace) int nace(int clase, u32 sem, f32 temp, f32 minp, f32 topp, int centro, int lim) {
  if (!npre) return -1;
  for (int i = 0; i < N; i++)
    if (!RA[i].viva) {
      Rama* r = RA + i;
      int p = npre - 1;
      r->viva = 1;
      r->n = 0;
      r->pos = p;
      r->clase = clase;
      r->temp = temp;
      r->minp = minp;
      r->topp = topp;
      r->centro = centro;
      r->lim = lim <= 0 || lim > CTX ? CTX : lim;
      r->lp = 0;
      r->g = ((u64)sem * 0x9E3779B97F4A7C15ull) ^ 0xD1B54A32D192ED03ull;
      azar(&r->g);
      azar(&r->g);
      ficha(p, &r->x, &r->y, &r->ax, &r->ay, &r->ix, &r->iy, &r->pen);
      return i;
    }
  return -1;
}
FUERA(mata) void mata(int i) {
  RA[i].viva = 0;
}
// Lo que promete una rama a medio hacer: la nota que la red espera que acabe teniendo
FUERA(promete) f32 promete(int i) {
  return lnota(HR + i * D);
}
// Otra rama que sigue desde donde va la i, con otra suerte: copia su memoria. Devuelve su hueco o
// -1
FUERA(bifurca) int bifurca(int i, u32 sem) {
  for (int j = 0; j < N; j++)
    if (!RA[j].viva && j != i) {
      RA[j] = RA[i];
      RA[j].viva = 1;
      RA[j].g = ((u64)sem * 0x9E3779B97F4A7C15ull) ^ 0xD1B54A32D192ED03ull;
      azar(&RA[j].g);
      azar(&RA[j].g);
      copia(HI + j * CTX, HI + i * CTX, RA[i].n * sizeof(Paso));
      copia(HR + j * D, HR + i * D, D * 4);
      copia(CR + CAPA(CTX) * NL * j, CR + CAPA(CTX) * NL * i, CAPA(CTX) * NL);
      return j;
    }
  return -1;
}
FUERA(vivas) int vivas(void) {
  int n = 0;
  FI(N) n += RA[i].viva;
  return n;
}
// Avanza todas las ramas vivas una ficha. En SAL, seis números por rama: hueco, x, y, pluma, log-
// probabilidad, fin (0 sigue, 1 pluma, 2 largo). Con fin 1, en x va la nota
FUERA(paso) int paso(void) {
  static int hu[256];
  int B = 0;
  for (int i = 0; i < N && B < 256; i++)
    if (RA[i].viva) hu[B++] = i;
  if (!B) return 0;
  int P = RA[hu[0]].pos - RA[hu[0]].n;
  avanza(hu, B, P);
  int q = 0;
  static int vi[256], pe[256];
  for (int b = 0; b < B; b++) {
    Rama* r = RA + hu[b];
    f32 *h = HR + hu[b] * D, *s = SAL + 6 * b;
    copia(h, Z1 + b * D, D * 4);
    f32 z[4] __attribute__((aligned(16)));
    lpluma(h, z);
    r->n++;
    r->pos++;
    s[0] = hu[b];
    s[4] = 0;
    int k;
    if (r->pen == 2) {
      f32 t = z[1];
      blanda(z, 4);
      (void)t;
      s[4] = (f32)lnd(z[1]);
      k = 1;
    } else
      k = elige(z, 4, r->temp, r->minp, 1, &r->g, s + 4);  // el primer punto siempre abre trazo
    s[1] = r->x;
    s[2] = r->y;
    s[3] = k;
    s[5] = 0;
    if (k == 2) {
      s[1] = lnota(h);
      s[5] = 1;
      r->viva = 0;
    } else {
      sumapluma(QX + q * D, h, k);
      vi[q] = b;
      pe[q++] = k;
    }
  }
  if (q) {
    mat(M + XX, q, QX, D, QY, 528);
    f32 z[256] __attribute__((aligned(16)));
    for (int i = 0; i < q; i++) {
      Rama* r = RA + hu[vi[i]];
      junta(z, QY + 528 * i, casilla(r->x));
      CLS[i] = elige(z, 256, r->temp, r->minp, r->topp, &r->g, SAL + 6 * vi[i] + 4);
    }
    condx(q, CLS);
    mat(M + YY, q, QX, D, QY, 528);
    for (int i = 0; i < q; i++) {
      Rama* r = RA + hu[vi[i]];
      f32* s = SAL + 6 * vi[i];
      junta(z, QY + 528 * i, casilla(r->y));
      int y = elige(z, 256, r->temp, r->minp, r->topp, &r->g, s + 4);
      r->ax = r->x;
      r->ay = r->y;
      f32 u = azarf(&r->g), w = azarf(&r->g);
      if (r->centro) u = w = .5f;
      r->x = CLS[i] + u;
      r->y = y + w;
      r->pen = pe[i];
      if (pe[i]) {
        r->ix = r->x;
        r->iy = r->y;
      }
      s[1] = r->x;
      s[2] = r->y;
      if (r->pos >= r->lim) {
        s[5] = 2;
        r->viva = 0;
      }
    }
  }
  for (int b = 0; b < B; b++) RA[hu[b]].lp += SAL[6 * b + 4];
  return B;
}

// ---------- mapa de la siguiente punta: MAPA[fila y][columna x], casillas de 4x4
static int curx, cury;
FUERA(mapacero) void mapacero(void) {
  memset(MAPA, 0, 4096 * 4);
}
// prepara k clases (en CLS) como relevo tras el prefijo; sus estados quedan en HR[N+i]
FUERA(mapaclases) void mapaclases(int k) {
  int p = npre - 1, pen;
  f32 v[6];
  ficha(p, v, v + 1, v + 2, v + 3, v + 4, v + 5, &pen);
  curx = casilla(v[0]);
  cury = casilla(v[1]);
  FI(k) {
    rasgos(Y1 + i * 112, v[0], v[1], v[2], v[3], v[4], v[5], pen);
    FL[i] = (Fila){CT + CAPA(4) * NL * i, 4, 0, p, 0};
  }
  entra(k, CLS);
  tronco(k, p, HR + N * D);
}
// la rama ya avanzó: su último estado predice el punto que acaba de dar; para el siguiente hay que
// mirar tras procesarlo
FUERA(maparama) int maparama(int i) {
  Rama* r = RA + i;
  if (!r->viva || r->n >= CTX || r->pos >= CTX) return 0;
  int P = r->pos - r->n;
  rasgos(Y1, r->x, r->y, r->ax, r->ay, r->ix, r->iy, r->pen);
  CLS[0] = r->clase;
  FL[0] = (Fila){CR + CAPA(CTX) * NL * i, CTX, r->n, r->pos, 0};
  entra(1, CLS);
  tronco(1, P, HR + N * D);
  curx = casilla(r->x);
  cury = casilla(r->y);
  return 1;
}
// suma al mapa la densidad del estado i-ésimo con un peso; devuelve la probabilidad de terminar
FUERA(mapasuma) f32 mapasuma(int i, f32 peso) {
  const f32* h = HR + (N + i) * D;
  f32 z[4] __attribute__((aligned(16)));
  static f32 px[256], p[256];
  lpluma(h, z);
  blanda(z, 4);
  for (int pen = 0; pen < 2; pen++) {
    if (z[pen] < 1e-4f) continue;
    f32 q[D] __attribute__((aligned(16)));
    sumapluma(q, h, pen);
    mat(M + XX, 1, q, D, QY, 528);
    junta(px, QY, curx);
    blanda(px, 256);
    int x = 0;
    while (x < 256) {
      int B = 0;
      for (; x < 256 && B < 32; x++)
        if (px[x] > 2e-5f) CLS[B++] = x;
      if (!B) break;
      for (int b = 0; b < B; b++) copia(QX + b * D, q, D * 4);
      condx(B, CLS);
      mat(M + YY, B, QX, D, QY, 528);
      for (int b = 0; b < B; b++) {
        junta(p, QY + 528 * b, cury);
        blanda(p, 256);
        f32 k = px[CLS[b]] * z[pen] * peso, *m = MAPA + (CLS[b] >> 2);
        for (int y = 0; y < 64; y++)
          m[64 * y] += k * (p[4 * y] + p[4 * y + 1] + p[4 * y + 2] + p[4 * y + 3]);
      }
    }
  }
  return z[2];
}
// atención de una rama (o del prefijo, i<0) en su última ficha: media de cabezas en las dos últimas
// capas. La deja seguida y devuelve cuántas fichas mira
FUERA(atencion) int atencion(int i, int n) {
  int P = 0;
  if (i >= 0) {
    Rama* r = RA + i;
    P = r->pos - r->n;
    n = r->n;
  } else
    i = N;
  f32 *a = ATN + i * LT, *o = SC;
  int P4 = SUBE(P, 4);
  FI(P) o[i] = a[i];
  FI(n) o[P + i] = a[P4 + i];
  return P + n;
}
FUERA(atenciondonde) f32* atenciondonde(void) {
  return SC;
}

// ---------- pruebas: imponer la ficha siguiente de una rama y leer los logits de un estado
FUERA(fuerza) void fuerza(int i, f32 x, f32 y, f32 ax, f32 ay, f32 ix, f32 iy, int pen) {
  Rama* r = RA + i;
  r->x = x;
  r->y = y;
  r->ax = ax;
  r->ay = ay;
  r->ix = ix;
  r->iy = iy;
  r->pen = pen;
  r->viva = 1;
}
FUERA(logits) void logits(const f32* h, int pen, int x, int cx, int cy, f32* o) {
  lpluma(h, o);
  sumapluma(QX, h, pen);
  mat(M + XX, 1, QX, D, QY, 528);
  junta(o + 4, QY, cx);
  CLS[0] = x;
  condx(1, CLS);
  mat(M + YY, 1, QX, D, QY, 528);
  junta(o + 260, QY, cy);
  mat(M + HC, 1, h, D, o + 516, NC);
}
#ifdef PRUEBA
FUERA(solomat) void solomat(int id, int B, int k) {
  while (k--) mat(M + id, B, T1, M[id].nc <= D ? D : MLP, Y1, MLP);
}
FUERA(solotronco) void solotronco(int B, int P, int n, int k) {
  FI(B) FL[i] = (Fila){CR + CAPA(CTX) * NL * i, CTX, n, P + n, 0};
  while (k--) tronco(B, P, Z1);
}
FUERA(soloentra) void soloentra(int B, int k) {
  FI(B) CLS[i] = i;
  while (k--) {
    FI(B) rasgos(Y1 + i * 112, i, i + 1, i + 2, i + 3, i + 4, i + 5, 0);
    entra(B, CLS);
  }
}
FUERA(soloelige) void soloelige(int k) {
  static u64 g = 7;
  f32 l = 0;
  FI(256) Y1[i] = (i * 37 % 101) * -.1f;
  while (k--) CLS[0] = elige(Y1, 256, .9f, .02f, 1, &g, &l);
}
#endif
