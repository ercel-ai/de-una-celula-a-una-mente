// ¿Cuánto más lentas pueden ser las cazadoras? Dos o tres, que descansan uno de cada tantos
// turnos.
//   ./lento ancho alto densidad largo_minimo largo_maximo cazadoras descanso cuantos
// cazadoras: 2 o 3. descanso: cada cuántos turnos descansan uno; 0, nunca. Los demás, los de
// genera(), en mapa.h. El método es el de exacto.h, con un conjunto por cada fase del descanso.
#include "exacto.h"
int main(int argc, char** argv) {
  int ancho = atoi(argv[1]), alto = atoi(argv[2]);
  double densidad = atof(argv[3]);
  int largo_minimo = atoi(argv[4]), largo_maximo = atoi(argv[5]);
  int cazadoras = atoi(argv[6]), descanso = atoi(argv[7]);
  int cuantos = atoi(argv[8]);
  std::mt19937 generador(11);
  int fases = std::max(descanso, 1);
  for (int numero_mapa = 0; numero_mapa < cuantos; numero_mapa++) {
    Mapa m = genera(generador, ancho, alto, densidad, largo_minimo, largo_maximo);
    int N = m.N;
    // ---------- índices de tríos (o de pares, si son dos cazadoras) ----------
    vector<size_t> trios_antes(N + 1), pares_antes(N + 1);
    for (size_t i = 0; i <= (size_t)N; i++) {
      trios_antes[i] = i * (i + 1) * (i + 2) / 6;
      pares_antes[i] = i * (i + 1) / 2;
    }
    // con dos cazadoras, c no cuenta
    auto indice = [&](int a, int b, int c) {
      if (a > b) std::swap(a, b);
      if (cazadoras == 2) return pares_antes[b] + a;
      if (b > c) std::swap(b, c);
      if (a > b) std::swap(a, b);
      return trios_antes[c] + pares_antes[b] + a;
    };
    auto indice_par = [&](int b, int c) {
      if (b > c) std::swap(b, c);
      return pares_antes[c] + b;
    };
    size_t n_trios = cazadoras == 2 ? pares_antes[N] : trios_antes[N], n_pares = pares_antes[N];
    vector<std::array<int, 3>> trio(n_trios);
    if (cazadoras == 2) {
      for (int b = 0; b < N; b++)
        for (int a = 0; a <= b; a++) trio[indice(a, b, 0)] = {a, b, -1};
    } else
      for (int c = 0; c < N; c++)
        for (int b = 0; b <= c; b++)
          for (int a = 0; a <= b; a++) trio[indice(a, b, c)] = {a, b, c};
    // ---------- conjuntos de casillas ----------
    int bits_fila = ancho + 1;
    auto bit_de = [&](int n) {
      int celda = m.celda_de[n];
      return (celda / ancho) * bits_fila + celda % ancho;
    };
    alignas(64) uint64_t todos[8] = {}, en_par[8] = {}, en_impar[8] = {};
    for (int n = 0; n < N; n++) {
      int bit = bit_de(n);
      todos[bit >> 6] |= 1ull << (bit & 63);
      ((m.celda_de[n] / ancho) & 1 ? en_impar : en_par)[bit >> 6] |= 1ull << (bit & 63);
    }
    __m512i libres = _mm512_load_si512(todos), filas_pares = _mm512_load_si512(en_par),
            filas_impares = _mm512_load_si512(en_impar);
    auto shl = Exacto::shl, shr = Exacto::shr;
    // cada casilla y sus seis vecinas
    auto vecinas = [&](__m512i x) {
      __m512i pares = _mm512_and_si512(x, filas_pares),
              impares = _mm512_and_si512(x, filas_impares), r = x;
      for (__m512i y :
           {shl(x, 1), shr(x, 1), shl(x, bits_fila), shr(x, bits_fila), shl(pares, bits_fila - 1),
            shr(pares, bits_fila + 1), shl(impares, bits_fila + 1), shr(impares, bits_fila - 1)})
        r = _mm512_or_si512(r, y);
      return _mm512_and_si512(r, libres);
    };
    auto pide = [](size_t n) { return (__m512i*)aligned_alloc(64, n * 64); };
    // [fase][trío]: dónde está perdida la presa si le toca mover
    vector<__m512i*> perdidas(fases);
    __m512i *una_movida = pide(cazadoras == 3 ? (size_t)N * n_pares : (size_t)N * N),
            *todas_movidas = pide(n_trios);
    for (int f = 0; f < fases; f++) {
      perdidas[f] = pide(n_trios);
#pragma omp parallel for
      for (size_t i = 0; i < n_trios; i++) {
        alignas(64) uint64_t palabras[8] = {};
        for (int cazadora : trio[i])
          if (cazadora >= 0) {
            int bit = bit_de(cazadora);
            palabras[bit >> 6] |= 1ull << (bit & 63);
          }
        perdidas[f][i] = _mm512_load_si512(palabras);
      }
    }
    // qué parte de todas las situaciones está en los conjuntos
    auto cuenta = [&](__m512i* conjuntos) {
      double n = 0;
#pragma omp parallel for reduction(+ : n)
      for (size_t i = 0; i < n_trios; i++) {
        alignas(64) uint64_t palabras[8];
        _mm512_store_si512(palabras, conjuntos[i]);
        for (int w = 0; w < 8; w++) n += __builtin_popcountll(palabras[w]);
      }
      return n / n_trios / N;
    };
    // ---------- hacia atrás en el tiempo ----------
    // turno: los que faltan. En cada vuelta se recalcula una fase, a partir de la que le sigue
    vector<double> sin_uso(fases, 0);  // nadie lo lee
    int turno;
    double parte_perdida = cuenta(perdidas[0]);
    int vueltas_iguales = 0;
    int ultimo_cambio = 0;
    double suma_turnos = 0;
    for (turno = 1; turno < 900; turno++) {
      int fase = fases == 1 ? 0 : ((-turno) % fases + fases) % fases,
          siguiente_fase = (fase + 1) % fases;
      __m512i* siguiente = perdidas[siguiente_fase];
      bool descansan = descanso && fase == fases - 1;
      size_t cambios = 0;
      if (!descansan) {
        if (cazadoras == 3) {
          // primero los movimientos de una y luego los de las otras dos
#pragma omp parallel for schedule(dynamic, 1)
          for (int a = 0; a < N; a++)
            for (int c = 0; c < N; c++)
              for (int b = 0; b <= c; b++) {
                __m512i r = _mm512_setzero_si512();
                for (int k = 0; k < m.n_vecinos[a]; k++)
                  r = _mm512_or_si512(r, siguiente[indice(m.vecinos[a][k], b, c)]);
                una_movida[a * n_pares + indice_par(b, c)] = r;
              }
#pragma omp parallel for
          for (size_t i = 0; i < n_trios; i++) {
            auto [a, b, c] = trio[i];
            __m512i r = _mm512_setzero_si512();
            for (int j = 0; j < m.n_vecinos[b]; j++)
              for (int k = 0; k < m.n_vecinos[c]; k++)
                r = _mm512_or_si512(
                    r, una_movida[a * n_pares + indice_par(m.vecinos[b][j], m.vecinos[c][k])]);
            todas_movidas[i] = r;
          }
        } else {
#pragma omp parallel for
          for (size_t i = 0; i < n_trios; i++) {
            auto [a, b, c] = trio[i];
            __m512i r = _mm512_setzero_si512();
            for (int j = 0; j < m.n_vecinos[a]; j++)
              for (int k = 0; k < m.n_vecinos[b]; k++)
                r = _mm512_or_si512(r, siguiente[indice(m.vecinos[a][j], m.vecinos[b][k], 0)]);
            todas_movidas[i] = r;
          }
        }
        siguiente = todas_movidas;
      }
      // turno de la presa: pierde si todas sus salidas pierden
      __m512i* esta = fases == 1 ? perdidas[0] : perdidas[fase];
#pragma omp parallel for reduction(+ : cambios)
      for (size_t i = 0; i < n_trios; i++) {
        __m512i se_salva = vecinas(_mm512_andnot_si512(siguiente[i], libres)),
                ahora = _mm512_or_si512(esta[i], _mm512_andnot_si512(se_salva, libres)),
                cambian = _mm512_andnot_si512(esta[i], ahora);
        if (_mm512_test_epi64_mask(cambian, cambian)) cambios++;
        esta[i] = ahora;
      }
      if (fase == 0) {
        double parte = cuenta(perdidas[0]);
        suma_turnos += (parte - parte_perdida) * turno;
        parte_perdida = parte;
      }
      if (cambios)
        vueltas_iguales = 0;
      else if (++vueltas_iguales >= fases)
        break;
      ultimo_cambio = cambios ? turno : ultimo_cambio;
    }
    printf("K=%d descansa 1/%d N=%d max=%d escapa siempre=%.4f media=%.1f\n", cazadoras, descanso,
           N, ultimo_cambio, 1 - parte_perdida, suma_turnos / parte_perdida);
    fflush(stdout);
    for (auto* conjuntos : perdidas) free(conjuntos);
    free(una_movida);
    free(todas_movidas);
  }
}
