// Las instrucciones de matrices AMX y las de números de 16 bits (bf16), imitadas con AVX-512.
// Sirve para comprobar el entrenador en un procesador que no las tiene: hace las mismas cuentas, con el mismo
// redondeo, mucho más despacio. Se pone delante al compilar: g++ -march=cascadelake -include sin_amx.h …
// La cuenta de cada instrucción es la del manual de Intel (TDPBF16PS, VCVTNE2PS2BF16 y VDPBF16PS).
#pragma once
#include <immintrin.h>
#include <sys/syscall.h>
#include <unistd.h>
#include <cstdint>
#include <cstring>

namespace sin_amx {
struct Ficha {
  alignas(64) float fila[16][16];  // 16 filas de 64 bytes
};
static thread_local Ficha ficha[8];

static inline void carga(int cual, const void* origen, long paso) {
  for (int f = 0; f < 16; f++) memcpy(ficha[cual].fila[f], (const char*)origen + f * paso, 64);
}
static inline void guarda(int cual, void* destino, long paso) {
  for (int f = 0; f < 16; f++) memcpy((char*)destino + f * paso, ficha[cual].fila[f], 64);
}
/** Lo que es más pequeño que el menor número normal cuenta como cero, con su signo. */
static inline __m512 sin_diminutos(__m512 x) {
  const __mmask16 diminuto = _mm512_fpclass_ps_mask(x, 0x20);
  const __m512 signo = _mm512_and_ps(x, _mm512_set1_ps(-0.f));
  return _mm512_mask_mov_ps(x, diminuto, signo);
}
/** suma[f][c] += a[f][2k]·b[k][2c] + a[f][2k+1]·b[k][2c+1], sumando pares e impares por separado. */
static inline void multiplica(int suma, int a, int b) {
  const __m512i alta = _mm512_set1_epi32(0xffff0000);
  for (int f = 0; f < 16; f++) {
    __m512 pares = _mm512_setzero_ps(), impares = _mm512_setzero_ps();
    for (int k = 0; k < 16; k++) {
      uint32_t dos;
      memcpy(&dos, &ficha[a].fila[f][k], 4);
      const __m512i m = _mm512_load_si512(ficha[b].fila[k]);
      const __m512 a0 = sin_diminutos(_mm512_castsi512_ps(_mm512_set1_epi32(dos << 16)));
      const __m512 a1 = sin_diminutos(_mm512_castsi512_ps(_mm512_set1_epi32(dos & 0xffff0000u)));
      const __m512 b0 = sin_diminutos(_mm512_castsi512_ps(_mm512_slli_epi32(m, 16)));
      const __m512 b1 = sin_diminutos(_mm512_castsi512_ps(_mm512_and_si512(m, alta)));
      pares = sin_diminutos(_mm512_fmadd_ps(a0, b0, pares));
      impares = sin_diminutos(_mm512_fmadd_ps(a1, b1, impares));
    }
    const __m512 antes = sin_diminutos(_mm512_load_ps(ficha[suma].fila[f]));
    const __m512 total = sin_diminutos(_mm512_add_ps(pares, impares));
    _mm512_store_ps(ficha[suma].fila[f], sin_diminutos(_mm512_add_ps(antes, total)));
  }
}
/** De 32 bits a 16: se queda la mitad alta, redondeada al par. */
static inline __m256i a_16(__m512 x) {
  const __m512i n = _mm512_castps_si512(sin_diminutos(x));
  const __m512i par = _mm512_and_si512(_mm512_srli_epi32(n, 16), _mm512_set1_epi32(1));
  const __m512i arriba = _mm512_add_epi32(n, _mm512_add_epi32(par, _mm512_set1_epi32(0x7fff)));
  __m512i r = _mm512_srli_epi32(arriba, 16);
  const __mmask16 no_es_numero = _mm512_cmp_ps_mask(x, x, _CMP_UNORD_Q);
  const __m512i callado = _mm512_or_si512(_mm512_srli_epi32(n, 16), _mm512_set1_epi32(0x40));
  r = _mm512_mask_mov_epi32(r, no_es_numero, callado);
  return _mm512_cvtepi32_epi16(r);
}
static inline __m512i dos_a_16(__m512 altos, __m512 bajos) {
  return _mm512_inserti64x4(_mm512_castsi256_si512(a_16(bajos)), a_16(altos), 1);
}
/** suma[i] += a[2i+1]·b[2i+1] y luego += a[2i]·b[2i], cada uno con un solo redondeo. */
static inline __m512 suma_pares(__m512 suma, __m512i a, __m512i b) {
  const __m512i alta = _mm512_set1_epi32(0xffff0000);
  const __m512 a0 = sin_diminutos(_mm512_castsi512_ps(_mm512_slli_epi32(a, 16)));
  const __m512 a1 = sin_diminutos(_mm512_castsi512_ps(_mm512_and_si512(a, alta)));
  const __m512 b0 = sin_diminutos(_mm512_castsi512_ps(_mm512_slli_epi32(b, 16)));
  const __m512 b1 = sin_diminutos(_mm512_castsi512_ps(_mm512_and_si512(b, alta)));
  suma = sin_diminutos(_mm512_fmadd_ps(a1, b1, sin_diminutos(suma)));
  return sin_diminutos(_mm512_fmadd_ps(a0, b0, suma));
}
}  // namespace sin_amx

#undef _tile_loadd
#undef _tile_stored
#undef _tile_zero
#undef _tile_dpbf16ps
#undef _tile_loadconfig
#define _tile_loadconfig(c) ((void)(c))
#define _tile_loadd(t, p, paso) sin_amx::carga(t, p, paso)
#define _tile_stored(t, p, paso) sin_amx::guarda(t, p, paso)
#define _tile_zero(t) memset(&sin_amx::ficha[t], 0, sizeof(sin_amx::Ficha))
#define _tile_dpbf16ps(suma, a, b) sin_amx::multiplica(suma, a, b)
#define _mm512_cvtne2ps_pbh(altos, bajos) sin_amx::dos_a_16(altos, bajos)
#define _mm512_dpbf16_ps(suma, a, b) sin_amx::suma_pares(suma, (__m512i)(a), (__m512i)(b))
#define syscall(...) 0L  // el permiso de AMX que se le pide al núcleo
