// Núcleos de cálculo: productos de matrices con AMX bf16 y utilidades AVX-512
#pragma once
#include <immintrin.h>
#include <cstdint>
#include <cstdlib>
#include <cstring>
#include <cmath>
#include <cstdio>
#include <unistd.h>
#include <sys/mman.h>
#include <sys/syscall.h>
typedef uint16_t bf;
typedef __m512 v16;
#define SI static inline __attribute__((always_inline))

// --- memoria: páginas grandes y alineadas ---
template <class T>
static T* reserva(size_t n) {
  size_t b = (n * sizeof(T) + (2u << 20) - 1) & ~size_t((2u << 20) - 1);
  void* p = aligned_alloc(2u << 20, b);
  if (!p) {
    perror("memoria");
    exit(1);
  }
  madvise(p, b, MADV_HUGEPAGE);
  memset(p, 0, b);
  return (T*)p;
}

// --- AMX: permiso del núcleo y configuración de las 8 fichas (16 filas x 64 bytes) ---
static void amx_permiso() {
  if (syscall(SYS_arch_prctl, 0x1023, 18)) {
    perror("AMX no disponible");
    exit(1);
  }
}
static void amx_abre() {
  alignas(64) uint8_t c[64] = {0};
  c[0] = 1;
  for (int i = 0; i < 8; i++) {
    ((uint16_t*)(c + 16))[i] = 64;
    c[48 + i] = 16;
  }
  _tile_loadconfig(c);
}

// --- conversiones ---
SI void a_bf(bf* d, v16 lo, v16 hi) {
  _mm512_storeu_si512(d, (__m512i)_mm512_cvtne2ps_pbh(hi, lo));
}
SI v16 de_bf(const bf* s) {
  return _mm512_castsi512_ps(
      _mm512_slli_epi32(_mm512_cvtepu16_epi32(_mm256_loadu_si256((const __m256i*)s)), 16));
}
SI v16 ld(const float* p) {
  return _mm512_loadu_ps(p);
}
SI void st(float* p, v16 v) {
  _mm512_storeu_ps(p, v);
}
SI v16 uno(float x) {
  return _mm512_set1_ps(x);
}
static void conv(const float* s, bf* d, size_t n) {
  for (size_t i = 0; i < n; i += 32) a_bf(d + i, ld(s + i), ld(s + i + 16));
}

// --- exponencial (error relativo ~1e-7) ---
SI v16 exp16(v16 x) {
  v16 n = _mm512_roundscale_ps(_mm512_mul_ps(x, uno(1.44269504f)), 0);
  v16 r = _mm512_fnmadd_ps(n, uno(0.693359375f), x);
  r = _mm512_fnmadd_ps(n, uno(-2.12194440e-4f), r);
  v16 p = uno(1.f / 720);
  p = _mm512_fmadd_ps(p, r, uno(1.f / 120));
  p = _mm512_fmadd_ps(p, r, uno(1.f / 24));
  p = _mm512_fmadd_ps(p, r, uno(1.f / 6));
  p = _mm512_fmadd_ps(p, r, uno(.5f));
  p = _mm512_fmadd_ps(p, r, uno(1.f));
  p = _mm512_fmadd_ps(p, r, uno(1.f));
  return _mm512_scalef_ps(p, n);
}
// --- seno y coseno a la vez, ángulos de hasta unos miles ---
SI void sencos(v16 x, v16& s, v16& c) {
  v16 n = _mm512_roundscale_ps(_mm512_mul_ps(x, uno(0.636619772f)), 0);
  __m512i q = _mm512_cvtps_epi32(n);
  v16 r = _mm512_fnmadd_ps(n, uno(1.5703125f), x);
  r = _mm512_fnmadd_ps(n, uno(4.837512969970703e-4f), r);
  r = _mm512_fnmadd_ps(n, uno(7.549789948768648e-8f), r);
  v16 z = _mm512_mul_ps(r, r);
  v16 a = _mm512_fmadd_ps(_mm512_fmadd_ps(uno(-1.9515295891e-4f), z, uno(8.3321608736e-3f)), z,
                          uno(-1.6666654611e-1f));
  a = _mm512_fmadd_ps(_mm512_mul_ps(a, z), r, r);
  v16 b =
      _mm512_fmadd_ps(_mm512_fmadd_ps(uno(2.443315711809948e-5f), z, uno(-1.388731625493765e-3f)),
                      z, uno(4.166664568298827e-2f));
  b = _mm512_fmadd_ps(_mm512_mul_ps(b, z), z, _mm512_fnmadd_ps(uno(.5f), z, uno(1.f)));
  __mmask16 im = _mm512_test_epi32_mask(q, _mm512_set1_epi32(1)),
            ns = _mm512_test_epi32_mask(q, _mm512_set1_epi32(2)),
            nc = _mm512_test_epi32_mask(_mm512_add_epi32(q, _mm512_set1_epi32(1)),
                                        _mm512_set1_epi32(2));
  const __m512i sg = _mm512_set1_epi32(0x80000000);
  v16 S = _mm512_mask_blend_ps(im, a, b), C = _mm512_mask_blend_ps(im, b, a);
  s = _mm512_castsi512_ps(
      _mm512_mask_xor_epi32(_mm512_castps_si512(S), ns, _mm512_castps_si512(S), sg));
  c = _mm512_castsi512_ps(
      _mm512_mask_xor_epi32(_mm512_castps_si512(C), nc, _mm512_castps_si512(C), sg));
}

// --- transposición de 16x16 palabras de 32 bits ---
SI void t16(__m512i* r) {
  __m512i t[16];
  for (int i = 0; i < 16; i += 2) {
    t[i] = _mm512_unpacklo_epi32(r[i], r[i + 1]);
    t[i + 1] = _mm512_unpackhi_epi32(r[i], r[i + 1]);
  }
  for (int i = 0; i < 16; i += 4) {
    r[i] = _mm512_unpacklo_epi64(t[i], t[i + 2]);
    r[i + 1] = _mm512_unpackhi_epi64(t[i], t[i + 2]);
    r[i + 2] = _mm512_unpacklo_epi64(t[i + 1], t[i + 3]);
    r[i + 3] = _mm512_unpackhi_epi64(t[i + 1], t[i + 3]);
  }
  for (int k = 0; k < 4; k++) {
    __m512i a = _mm512_shuffle_i32x4(r[k], r[k + 4], 0x88),
            b = _mm512_shuffle_i32x4(r[k], r[k + 4], 0xdd),
            c = _mm512_shuffle_i32x4(r[k + 8], r[k + 12], 0x88),
            d = _mm512_shuffle_i32x4(r[k + 8], r[k + 12], 0xdd);
    t[k] = _mm512_shuffle_i32x4(a, c, 0x88);
    t[k + 8] = _mm512_shuffle_i32x4(a, c, 0xdd);
    t[k + 4] = _mm512_shuffle_i32x4(b, d, 0x88);
    t[k + 12] = _mm512_shuffle_i32x4(b, d, 0xdd);
  }
  for (int i = 0; i < 16; i++) r[i] = t[i];
}
alignas(64) static const uint16_t IX_LO[32] = {0,  32, 1,  33, 2,  34, 3,  35, 4,  36, 5,
                                               37, 6,  38, 7,  39, 8,  40, 9,  41, 10, 42,
                                               11, 43, 12, 44, 13, 45, 14, 46, 15, 47};
alignas(64) static const uint16_t IX_HI[32] = {16, 48, 17, 49, 18, 50, 19, 51, 20, 52, 21,
                                               53, 22, 54, 23, 55, 24, 56, 25, 57, 26, 58,
                                               27, 59, 28, 60, 29, 61, 30, 62, 31, 63};
SI void trenza(__m512i a, __m512i b, __m512i& lo, __m512i& hi) {
  lo = _mm512_permutex2var_epi16(a, _mm512_load_si512(IX_LO), b);
  hi = _mm512_permutex2var_epi16(a, _mm512_load_si512(IX_HI), b);
}

// Empaqueta X[r×c] en paneles de 16 columnas con las filas trenzadas de dos en dos. pst: elementos
// entre paneles
static void empaca(const bf* X, int ldx, int r, int c, bf* out, int pst) {
  int c32 = c & ~31;
  for (int i = 0; i < r; i += 2) {
    const bf *a = X + (size_t)i * ldx, *b = a + ldx;
    bf* o = out + i * 16;
    for (int j = 0; j < c32; j += 32) {
      __m512i lo, hi;
      trenza(_mm512_loadu_si512(a + j), _mm512_loadu_si512(b + j), lo, hi);
      _mm512_store_si512(o + (size_t)(j / 16) * pst, lo);
      _mm512_store_si512(o + (size_t)(j / 16 + 1) * pst, hi);
    }
    if (c32 < c) {
      __m512i lo, hi;
      trenza(_mm512_castsi256_si512(_mm256_loadu_si256((const __m256i*)(a + c32))),
             _mm512_castsi256_si512(_mm256_loadu_si256((const __m256i*)(b + c32))), lo, hi);
      _mm512_store_si512(o + (size_t)(c32 / 16) * pst, lo);
    }
  }
}
// Lo mismo para la traspuesta: X[r×c] -> paneles de Xᵀ (c/2 filas de pares, r columnas). c múltiplo
// de 32
static void empaca_t(const bf* X, int ldx, int r, int c, bf* out, int pst) {
  __m512i v[16];
  for (int i = 0; i < r; i += 16)
    for (int j = 0; j < c; j += 32) {
      for (int k = 0; k < 16; k++) v[k] = _mm512_loadu_si512(X + (size_t)(i + k) * ldx + j);
      t16(v);
      bf* o = out + (size_t)(i / 16) * pst + j * 16;
      for (int k = 0; k < 16; k++) _mm512_store_si512(o + k * 32, v[k]);
    }
}
// Traspone X[n×r] -> [r×n] en bf16. n y r múltiplos de 32
static void traspone(const bf* X, int ldx, int n, int r, bf* out, int ldo) {
  __m512i a[16], b[16];
  for (int t = 0; t < n; t += 32)
    for (int c = 0; c < r; c += 32) {
      for (int k = 0; k < 16; k++)
        trenza(_mm512_loadu_si512(X + (size_t)(t + 2 * k) * ldx + c),
               _mm512_loadu_si512(X + (size_t)(t + 2 * k + 1) * ldx + c), a[k], b[k]);
      t16(a);
      t16(b);
      for (int k = 0; k < 16; k++) {
        _mm512_storeu_si512(out + (size_t)(c + k) * ldo + t, a[k]);
        _mm512_storeu_si512(out + (size_t)(c + 16 + k) * ldo + t, b[k]);
      }
    }
}

// C[n×m] (+)= A[n×k]·B, con B en paneles. n múltiplo de 32, k de 32, m de 16
static void mm(const bf* A, int lda, const bf* B, int pst, float* C, int ldc, int n, int k, int m,
               bool suma) {
  const long sa = lda * 2L, sc = ldc * 4L;
  const int kt = k / 32;
  for (int i = 0; i < n; i += 32) {
    const bf *a0 = A + (size_t)i * lda, *a1 = a0 + 16L * lda;
    float *c0 = C + (size_t)i * ldc, *c1 = c0 + 16L * ldc;
    int j = 0;
    for (; j + 32 <= m; j += 32) {
      const bf *b0 = B + (size_t)(j / 16) * pst, *b1 = b0 + pst;
      if (suma) {
        _tile_loadd(0, c0 + j, sc);
        _tile_loadd(1, c0 + j + 16, sc);
        _tile_loadd(2, c1 + j, sc);
        _tile_loadd(3, c1 + j + 16, sc);
      } else {
        _tile_zero(0);
        _tile_zero(1);
        _tile_zero(2);
        _tile_zero(3);
      }
      for (int q = 0; q < kt; q++) {
        _tile_loadd(4, a0 + q * 32, sa);
        _tile_loadd(6, b0 + q * 512, 64);
        _tile_dpbf16ps(0, 4, 6);
        _tile_loadd(7, b1 + q * 512, 64);
        _tile_dpbf16ps(1, 4, 7);
        _tile_loadd(5, a1 + q * 32, sa);
        _tile_dpbf16ps(2, 5, 6);
        _tile_dpbf16ps(3, 5, 7);
      }
      _tile_stored(0, c0 + j, sc);
      _tile_stored(1, c0 + j + 16, sc);
      _tile_stored(2, c1 + j, sc);
      _tile_stored(3, c1 + j + 16, sc);
    }
    if (j < m) {
      const bf* b0 = B + (size_t)(j / 16) * pst;
      if (suma) {
        _tile_loadd(0, c0 + j, sc);
        _tile_loadd(2, c1 + j, sc);
      } else {
        _tile_zero(0);
        _tile_zero(2);
      }
      for (int q = 0; q < kt; q++) {
        _tile_loadd(4, a0 + q * 32, sa);
        _tile_loadd(6, b0 + q * 512, 64);
        _tile_dpbf16ps(0, 4, 6);
        _tile_loadd(5, a1 + q * 32, sa);
        _tile_dpbf16ps(2, 5, 6);
      }
      _tile_stored(0, c0 + j, sc);
      _tile_stored(2, c1 + j, sc);
    }
  }
}
