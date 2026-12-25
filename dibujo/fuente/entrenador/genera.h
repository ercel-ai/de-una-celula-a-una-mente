// La red termina dibujos dentro del propio entrenador, para practicar y corregirse cada pocos
// minutos. Hace las cuentas de red.h, pero con memoria: guarda la clave y el valor de cada ficha, y
// así cada punto nuevo cuesta una ficha y no el dibujo entero. Avanza muchos dibujos a la vez. El
// sorteo es el de motor.c: primero el corte min-p y luego la temperatura.
// comprobar_genera.py mira que las cuentas salgan iguales
#pragma once
#include "comienzos.h"

// --- la memoria de una rama, que es un dibujo a medio terminar ---
// Las claves van en bloques de 16 fichas traspuestos: un producto da los parecidos con las 16. Los
// valores, trenzados de dos en dos fichas. En cada capa, un bloque detrás de otro y, dentro, una
// cabeza detrás de otra
constexpr int BLOQUES_MEMORIA = 7;  // sitio para 112 fichas
struct Memoria {
  // lo que ocupan las claves, y otro tanto los valores
  static constexpr size_t MITAD = (size_t)CAPAS * NUM_CABEZAS * BLOQUES_MEMORIA * 512;
  bf *claves, *valores;
  explicit Memoria(bf* sitio) : claves(sitio), valores(sitio + MITAD) {}
  bf* claves_de(int capa, int cabeza, int bloque) const {
    return claves + ((size_t)(capa * BLOQUES_MEMORIA + bloque) * NUM_CABEZAS + cabeza) * 512;
  }
  bf* valores_de(int capa, int cabeza, int par) const {
    return valores + ((size_t)(capa * BLOQUES_MEMORIA * 8 + par) * NUM_CABEZAS + cabeza) * 64;
  }
  // Apunta la clave y el valor de una ficha, los de todas las cabezas. Las fichas entran en orden
  void apunta(int capa, int ficha, const bf* clave, const bf* valor) const {
    for (int cabeza = 0; cabeza < NUM_CABEZAS; cabeza++) {
      uint32_t* columna = (uint32_t*)claves_de(capa, cabeza, ficha >> 4) + (ficha & 15);
      const uint32_t* pares = (const uint32_t*)(clave + 32 * cabeza);
      for (int i = 0; i < 16; i++) columna[16 * i] = pares[i];
      // la primera ficha del par deja a cero el sitio de la segunda
      bf* destino = valores_de(capa, cabeza, ficha >> 1);
      for (int mitad = 0; mitad < 2; mitad++) {
        __m512i nuevo = _mm512_cvtepu16_epi32(
            _mm256_loadu_si256((const __m256i*)(valor + 32 * cabeza + 16 * mitad)));
        if (ficha & 1)
          nuevo = _mm512_or_si512(_mm512_slli_epi32(nuevo, 16),
                                  _mm512_load_si512(destino + 32 * mitad));
        _mm512_store_si512(destino + 32 * mitad, nuevo);
      }
    }
  }
  // Va trayendo a la caché la parte que toca de lo que una rama lleva en una capa. Solo ahorra
  // tiempo
  void acerca(int capa, int parte, int fichas) const {
    const int lineas_claves = (fichas / 16 + 1) * 16, lineas_valores = (fichas / 2 + 1) * 2 + 1;
    const char* claves_capa = (const char*)claves_de(capa, 0, 0);
    const char* valores_capa = (const char*)valores_de(capa, 0, 0);
    for (int i = 0; i < lineas_claves; i++)
      _mm_prefetch(claves_capa + 64 * ((size_t)parte * lineas_claves + i), _MM_HINT_T1);
    for (int i = 0; i < lineas_valores; i++)
      _mm_prefetch(valores_capa + 64 * ((size_t)parte * lineas_valores + i), _MM_HINT_T1);
  }
};

// Cada hilo tiene el suyo. Se leen unos comienzos con `lee`, de cada uno nacen ramas con `nace`, y
// `paso` da un punto a todas las que siguen vivas
struct Generador {
  static constexpr int MAX_RAMAS = 128;  // a la vez
  static constexpr int NOTA_PEDIDA = 1;  // siempre se le pide un dibujo de los buenos
  static constexpr float MIN_P = .02f;   // fuera lo que no llega al 2 % de lo más probable
  float min_p = MIN_P;                   // el corte que se usa; premio.h lo cambia con --mp
  static constexpr int FIN = 2;          // lo que dice la pluma al acabar
  struct Rama {
    int cual;     // qué final está haciendo
    int memoria;  // la suya, en `memorias`
    int ficha;    // la que toca procesar, que es la de su último punto
    int clase, pluma;
    float x, y;  // último punto; debajo, el de antes y el que abrió el trazo
    float x_antes, y_antes, x_trazo, y_trazo;
    // si no es nullptr, no sortea nada: repite lo que hizo esta persona, y así se sabe lo probable
    // que era cada decisión suya
    const Comienzo* persona;
  };
  Hilo red;  // para leer dibujos enteros
  std::vector<Memoria> memorias;
  std::vector<int> libres;  // memorias sin rama
  std::vector<Rama> ramas;

  // de `paso`, una fila por rama. estado_xy: el estado de la ficha y, sumado, lo que hará la pluma
  // y, para la y, la x
  float *flujo, *interior, *estado_xy, *logits, *logits_rel;
  bf *rasgos, *entrada, *activa, *estado_xy_bf;
  int pluma[MAX_RAMAS], x[MAX_RAMAS];  // lo que va decidiendo cada rama
  float lp_pluma[MAX_RAMAS], lp_x[MAX_RAMAS];

  Generador() : red(2048) {
    // todas seguidas: reserva redondea cada trozo a 2 MB
    bf* sitio = reserva<bf>(MAX_RAMAS * 2 * Memoria::MITAD);
    for (int i = 0; i < MAX_RAMAS; i++) {
      memorias.emplace_back(sitio + i * 2 * Memoria::MITAD);
      libres.push_back(i);
    }
    flujo = reserva<float>(MAX_RAMAS * ANCHO);
    interior = reserva<float>(MAX_RAMAS * ANCHO_DENSA);
    estado_xy = reserva<float>(MAX_RAMAS * ANCHO);
    logits = reserva<float>(MAX_RAMAS * NUM_PIXELES);
    logits_rel = reserva<float>(MAX_RAMAS * ANCHO_RELATIVA);
    rasgos = reserva<bf>(MAX_RAMAS * NUM_RASGOS);
    entrada = reserva<bf>(MAX_RAMAS * ANCHO_DENSA);
    activa = reserva<bf>(MAX_RAMAS * ANCHO_DENSA);
    estado_xy_bf = reserva<bf>(MAX_RAMAS * ANCHO);
  }

  // ===== elegir =====
  // Sortea una de n opciones, con n múltiplo de 16: quita las que no llegan a min_p de la más
  // probable, a temperatura 1, y luego aplica la temperatura. En log_prob deja lo probable que era
  // la elegida con esa temperatura y sin quitar ninguna, que es como cuenta la pérdida
  int elige(const float* logits, int n, float inv_temperatura, Azar& azar, float& log_prob) const {
    alignas(64) float pesos[256];
    v16 maximo = repite16(-1e30f);
    for (int i = 0; i < n; i += 16) maximo = _mm512_max_ps(maximo, lee16(logits + i));
    maximo = repite16(_mm512_reduce_max_ps(maximo));
    const v16 corte = repite16(logf(min_p));
    v16 suma = cero16(), suma_todas = cero16();
    for (int i = 0; i < n; i += 16) {
      v16 resta = _mm512_sub_ps(lee16(logits + i), maximo);
      __mmask16 llega = _mm512_cmp_ps_mask(resta, corte, _CMP_GE_OQ);
      v16 peso = exp_templada(resta, inv_temperatura);
      suma_todas = _mm512_add_ps(suma_todas, peso);
      peso = _mm512_maskz_mov_ps(llega, peso);
      suma = _mm512_add_ps(suma, peso);
      escribe16(pesos + i, peso);
    }
    const float sorteo = azar.uniforme() * suma16(suma);
    float llevo = 0;
    int elegida = 0;  // si el redondeo deja el sorteo por encima de todas, la última que valía
    for (int i = 0; i < n; i++)
      if (pesos[i] > 0) {
        elegida = i;
        llevo += pesos[i];
        if (llevo > sorteo) break;
      }
    log_prob = logf(pesos[elegida] / suma16(suma_todas));
    return elegida;
  }
  // Lo probable que era una opción ya dada, contado igual
  static float log_prob_de(const float* logits, int n, float inv_temperatura, int opcion) {
    v16 maximo_v = repite16(-1e30f), suma = cero16();
    for (int i = 0; i < n; i += 16) maximo_v = _mm512_max_ps(maximo_v, lee16(logits + i));
    const float maximo = _mm512_reduce_max_ps(maximo_v);
    maximo_v = repite16(maximo);
    for (int i = 0; i < n; i += 16)
      suma = _mm512_add_ps(
          suma, exp_templada(_mm512_sub_ps(lee16(logits + i), maximo_v), inv_temperatura));
    return (logits[opcion] - maximo) * inv_temperatura - logf(suma16(suma));
  }
  EN_LINEA v16 exp_templada(v16 resta, float inv_temperatura) {
    return exp16(_mm512_max_ps(_mm512_mul_ps(resta, repite16(inv_temperatura)), repite16(-80)));
  }

  // ===== comienzos =====
  // Lee de una vez los n comienzos; sus claves y valores quedan en `red`
  void lee(const Paquetes& paquetes, const float* pesos, const std::vector<Dibujo>& dibujos,
           int n) {
    std::vector<const Dibujo*> lista(n);
    for (int i = 0; i < n; i++) lista[i] = &dibujos[i];
    red.coloca(lista.data(), n);
    red.entra(paquetes, pesos);
    red.capas(paquetes, pesos);
  }
  // Los logits de cada clase, según el estado de una ficha
  static void logits_clase(const float* pesos, const float* estado, float* logits) {
    const Tens& matriz = TABLA.tensores[TABLA.clase_peso];
    const float* sesgo = pesos + TABLA.tensores[TABLA.clase_sesgo].inicio;
    for (int j = 0; j < NUM_CLASES; j += 16) escribe16(logits + j, lee16(sesgo + j));
    for (int k = 0; k < ANCHO; k++) {
      const v16 numero = repite16(estado[k]);
      const float* fila = pesos + matriz.inicio + (size_t)k * matriz.paso_mem;
      for (int j = 0; j < NUM_CLASES; j += 16)
        escribe16(logits + j, _mm512_fmadd_ps(numero, lee16(fila + j), lee16(logits + j)));
    }
  }
  // Nace una rama para terminar `final`, que lleva dentro el comienzo i de los que se acaban de
  // leer. Se lleva la memoria de todos sus puntos menos el último, que se procesa ya con la clase
  void nace(int i, const Final& final, int cual, const Comienzo* persona = nullptr) {
    const int memoria = libres.back(), n = final.puntos_ajenos;
    libres.pop_back();
    for (int capa = 0; capa < CAPAS; capa++)
      for (int k = 0; k < n; k++) {
        const size_t ficha = red.dib_inicio[i] + k;
        memorias[memoria].apunta(capa, k, red.clave[capa] + ficha * ANCHO,
                                 red.valor[capa] + ficha * ANCHO);
      }
    Rama rama;
    rama.cual = cual;
    rama.memoria = memoria;
    rama.ficha = n;
    rama.clase = final.clase;
    rama.pluma = final.salto[n - 1];
    rama.x = final.xy[n - 1][0];
    rama.y = final.xy[n - 1][1];
    rama.x_antes = n > 1 ? final.xy[n - 2][0] : 0;
    rama.y_antes = n > 1 ? final.xy[n - 2][1] : 0;
    int abre = n - 1;
    while (abre > 0 && !final.salto[abre]) abre--;
    rama.x_trazo = final.xy[abre][0];
    rama.y_trazo = final.xy[abre][1];
    rama.persona = persona;
    ramas.push_back(rama);
  }

  // ===== un punto más para cada rama =====
  // Las matrices van de 32 en 32 filas: las que sobran se dejan a cero
  void paso(const Paquetes& paquetes, const float* pesos, std::vector<Final>& finales,
            float inv_temperatura, Azar& azar) {
    const int n = ramas.size(), filas = (n + 31) & ~31;
    if (!n) return;
    entra(paquetes, pesos, n, filas);
    for (int capa = 0; capa < CAPAS; capa++) una_capa(paquetes, pesos, capa, n, filas);
    ultima_norma(pesos, n);
    decide_pluma(pesos, finales, n, filas, inv_temperatura, azar);
    decide_x(paquetes, pesos, finales, n, filas, inv_temperatura, azar);
    suma_x(paquetes, n, filas);
    logits_eje(paquetes, TABLA.y_abs_peso, TABLA.y_rel_peso, filas);
    // la y, y a apuntar el punto. Las que acaban dejan libre su memoria
    int siguen = 0;
    for (int i = 0; i < n; i++) {
      if (apunta_punto(pesos, finales, i, inv_temperatura, azar))
        ramas[siguen++] = ramas[i];
      else
        libres.push_back(ramas[i].memoria);
    }
    ramas.resize(siguen);
  }

  // De las ramas al flujo de entrada, como Hilo::entra: aquí todas saben su clase y su nota
  void entra(const Paquetes& paquetes, const float* pesos, int n, int filas) {
    const float* emb_pluma =
        pesos + TABLA.tensores[TABLA.entrada].inicio + (size_t)NUM_RASGOS * ANCHO;
    const float* emb_clase = pesos + TABLA.tensores[TABLA.emb_clase].inicio;
    const float* de_nota =
        pesos + TABLA.tensores[TABLA.emb_nota].inicio + (size_t)NOTA_PEDIDA * ANCHO;
    for (int i = 0; i < n; i++) {
      const Rama& r = ramas[i];
      const float medidas[6] = {
          r.x, r.y, (r.x - r.x_antes) * 4, (r.y - r.y_antes) * 4, r.x - r.x_trazo, r.y - r.y_trazo};
      rasgos_ficha(medidas, rasgos + i * NUM_RASGOS);
    }
    memset(rasgos + n * NUM_RASGOS, 0, (size_t)(filas - n) * NUM_RASGOS * 2);
    mm(rasgos, NUM_RASGOS, paquetes.matriz[TABLA.entrada].ida, NUM_RASGOS * 16, flujo, ANCHO, filas,
       NUM_RASGOS, ANCHO, false);
    for (int i = 0; i < n; i++) {
      float* fila = flujo + i * ANCHO;
      const float* de_pluma = emb_pluma + ramas[i].pluma * ANCHO;
      const float* de_clase = emb_clase + ramas[i].clase * ANCHO;
      for (int j = 0; j < ANCHO; j += 16) {
        v16 v = _mm512_fmadd_ps(lee16(de_pluma + j), repite16(ESCALA_ENTRADA), lee16(fila + j));
        v = _mm512_add_ps(v, lee16(de_clase + j));
        escribe16(fila + j, _mm512_add_ps(v, lee16(de_nota + j)));
      }
    }
  }
  // flujo += atención(norma(flujo)); flujo += densa(norma(flujo))
  void una_capa(const Paquetes& paquetes, const float* pesos, int capa, int n, int filas) {
    const float* ganancia_aten = pesos + TABLA.tensores[TABLA.norma_aten[capa]].inicio;
    const float* ganancia_densa = pesos + TABLA.tensores[TABLA.norma_densa[capa]].inicio;
    const float temp = pesos[TABLA.tensores[TABLA.temperatura[capa]].inicio];
    bf normal[ANCHO];  // lo que norma_ida guarda para la vuelta, y aquí no hay vuelta
    float escala;
    for (int i = 0; i < filas; i++)
      norma_ida(flujo + i * ANCHO, normal, escala, ganancia_aten, entrada + i * ANCHO);
    mm(entrada, ANCHO, paquetes.matriz[TABLA.qkv[capa]].ida, ANCHO * 16, interior, ANCHO_QKV, filas,
       ANCHO, ANCHO_QKV, false);
    for (int i = 0; i < n; i++)
      atiende(capa, i, n, temp, interior + (size_t)i * ANCHO_QKV, entrada + i * ANCHO);
    memset(entrada + n * ANCHO, 0, (size_t)(filas - n) * ANCHO * 2);
    mm(entrada, ANCHO, paquetes.matriz[TABLA.aten_salida[capa]].ida, ANCHO * 16, flujo, ANCHO,
       filas, ANCHO, ANCHO, true);

    for (int i = 0; i < filas; i++)
      norma_ida(flujo + i * ANCHO, normal, escala, ganancia_densa, entrada + i * ANCHO);
    mm(entrada, ANCHO, paquetes.matriz[TABLA.densa_sube[capa]].ida, ANCHO * 16, interior,
       ANCHO_DENSA, filas, ANCHO, ANCHO_DENSA, false);
    for (int j = 0; j < filas * ANCHO_DENSA; j += 32) {
      v16 a0 = _mm512_max_ps(lee16(interior + j), cero16());
      v16 a1 = _mm512_max_ps(lee16(interior + j + 16), cero16());
      escribe32_bf(activa + j, _mm512_mul_ps(a0, a0), _mm512_mul_ps(a1, a1));
    }
    mm(activa, ANCHO_DENSA, paquetes.matriz[TABLA.densa_baja[capa]].ida, ANCHO_DENSA * 16, flujo,
       ANCHO, filas, ANCHO_DENSA, ANCHO, true);
  }
  // La atención de la ficha nueva de una rama sobre ella misma y las previas. qkv: su consulta, su
  // clave y su valor, sin normalizar
  void atiende(int capa, int i, int n, float temp, const float* qkv, bf* salida) {
    const Rama& rama = ramas[i];
    const Memoria& memoria = memorias[rama.memoria];
    const int ficha = rama.ficha;
    const v16 giro_c = lee16(FIJOS.giro_cos[ficha]), giro_s = lee16(FIJOS.giro_sen[ficha]);
    bf consulta[ANCHO], clave[ANCHO], valor[ANCHO];
    for (int cabeza = 0; cabeza < NUM_CABEZAS; cabeza++) {
      normaliza_y_gira(qkv + 32 * cabeza, giro_c, giro_s, consulta + 32 * cabeza);
      normaliza_y_gira(qkv + ANCHO + 32 * cabeza, giro_c, giro_s, clave + 32 * cabeza);
    }
    floats_a_bf(qkv + 2 * ANCHO, valor, ANCHO);
    memoria.apunta(capa, ficha, clave, valor);

    const v16 escala = repite16(temp * INV_RAIZ_CABEZA);
    const int bloques = ficha / 16 + 1;
    const __mmask16 hasta_ficha = (2u << (ficha & 15)) - 1;  // las que valen del último bloque
    for (int cabeza = 0; cabeza < NUM_CABEZAS; cabeza++) {
      if (i + 1 < n) memorias[ramas[i + 1].memoria].acerca(capa, cabeza, ramas[i + 1].ficha);
      // p: los pesos de la atención, en bloques de 16 fichas
      v16 p[BLOQUES_MEMORIA], maximo = repite16(-1e30f), suma = cero16();
      for (int b = 0; b < bloques; b++) p[b] = cero16();
      const int* pares = (const int*)(consulta + 32 * cabeza);
      const bf* claves = memoria.claves_de(capa, cabeza, 0);
      for (int k = 0; k < 16; k++) {
        const __m512i par = _mm512_set1_epi32(pares[k]);
        for (int b = 0; b < bloques; b++)
          p[b] = _mm512_dpbf16_ps(
              p[b], (__m512bh)par,
              (__m512bh)_mm512_load_si512(claves + (size_t)512 * NUM_CABEZAS * b + 32 * k));
      }
      for (int b = 0; b < bloques; b++) {
        p[b] = _mm512_mul_ps(p[b], escala);
        maximo = b == bloques - 1 ? _mm512_mask_max_ps(maximo, hasta_ficha, maximo, p[b])
                                  : _mm512_max_ps(maximo, p[b]);
      }
      maximo = repite16(_mm512_reduce_max_ps(maximo));
      for (int b = 0; b < bloques; b++) {
        p[b] = exp16(_mm512_sub_ps(p[b], maximo));
        if (b == bloques - 1) p[b] = _mm512_maskz_mov_ps(hasta_ficha, p[b]);
        suma = _mm512_add_ps(suma, p[b]);
      }
      const v16 inv_suma = repite16(1.f / suma16(suma));
      bf p_bf[(BLOQUES_MEMORIA + 1) * 16];
      for (int b = 0; b < bloques; b += 2)
        escribe32_bf(p_bf + 16 * b, _mm512_mul_ps(p[b], inv_suma),
                     b + 1 < bloques ? _mm512_mul_ps(p[b + 1], inv_suma) : cero16());

      // la media de los valores según p, de dos en dos fichas. Cuatro sumas a la vez, porque cada
      // producto tarda varios ciclos en estar listo
      v16 baja[4], alta[4];
      for (int k = 0; k < 4; k++) baja[k] = alta[k] = cero16();
      const int* pares_p = (const int*)p_bf;
      const bf* valores = memoria.valores_de(capa, cabeza, 0);
      for (int par = 0; par <= ficha / 2; par++, valores += 64 * NUM_CABEZAS) {
        const __m512i peso = _mm512_set1_epi32(pares_p[par]);
        baja[par & 3] =
            _mm512_dpbf16_ps(baja[par & 3], (__m512bh)peso, (__m512bh)_mm512_load_si512(valores));
        alta[par & 3] = _mm512_dpbf16_ps(alta[par & 3], (__m512bh)peso,
                                         (__m512bh)_mm512_load_si512(valores + 32));
      }
      escribe32_bf(salida + 32 * cabeza,
                   _mm512_add_ps(_mm512_add_ps(baja[0], baja[1]), _mm512_add_ps(baja[2], baja[3])),
                   _mm512_add_ps(_mm512_add_ps(alta[0], alta[1]), _mm512_add_ps(alta[2], alta[3])));
    }
  }
  // Deja en el flujo lo que Hilo::capas deja en `estado`: normalizado y con su ganancia
  void ultima_norma(const float* pesos, int n) {
    const float* ganancia = pesos + TABLA.tensores[TABLA.norma_final].inicio;
    for (int i = 0; i < n; i++) {
      float* fila = flujo + i * ANCHO;
      v16 suma = cero16();
      for (int j = 0; j < ANCHO; j += 16)
        suma = _mm512_fmadd_ps(lee16(fila + j), lee16(fila + j), suma);
      const v16 escala = repite16(1.f / sqrtf(suma16(suma) * (1.f / ANCHO) + 1e-6f));
      for (int j = 0; j < ANCHO; j += 16)
        escribe16(fila + j,
                  _mm512_mul_ps(_mm512_mul_ps(lee16(fila + j), escala), lee16(ganancia + j)));
    }
  }
  // Línea, salto o fin. Deja en estado_xy lo que lee la cabeza de x
  void decide_pluma(const float* pesos, const std::vector<Final>& finales, int n, int filas,
                    float inv_temperatura, Azar& azar) {
    const float* peso_pluma = pesos + TABLA.tensores[TABLA.pluma_peso].inicio;
    const float* sesgo_pluma = pesos + TABLA.tensores[TABLA.pluma_sesgo].inicio;
    const float* emb_pluma = pesos + TABLA.tensores[TABLA.emb_pluma].inicio;
    for (int i = 0; i < n; i++) {
      const float* estado = flujo + i * ANCHO;
      alignas(64) float logits_pluma[16];  // de relleno, trece imposibles
      for (int opcion = 0; opcion < 16; opcion++) logits_pluma[opcion] = -1e9f;
      for (int opcion = 0; opcion < 3; opcion++) {
        v16 suma = cero16();
        for (int j = 0; j < ANCHO; j += 16)
          suma = _mm512_fmadd_ps(lee16(estado + j), lee16(peso_pluma + opcion * ANCHO + j), suma);
        logits_pluma[opcion] = suma16(suma) + sesgo_pluma[opcion];
      }
      if (const Comienzo* persona = ramas[i].persona) {
        const int k = finales[ramas[i].cual].n_puntos;
        pluma[i] = k < persona->n_entero ? persona->salto_entero[k] : FIN;
        lp_pluma[i] = log_prob_de(logits_pluma, 16, inv_temperatura, pluma[i]);
      } else
        pluma[i] = elige(logits_pluma, 16, inv_temperatura, azar, lp_pluma[i]);
      const float* de_pluma = emb_pluma + std::min(pluma[i], 1) * ANCHO;
      for (int j = 0; j < ANCHO; j += 16)
        escribe16(estado_xy + i * ANCHO + j, _mm512_add_ps(lee16(estado + j), lee16(de_pluma + j)));
    }
    memset(estado_xy + n * ANCHO, 0, (size_t)(filas - n) * ANCHO * 4);
  }
  // Los logits de una coordenada, sin juntar todavía los absolutos con los relativos
  void logits_eje(const Paquetes& paquetes, int abs_peso, int rel_peso, int filas) {
    floats_a_bf(estado_xy, estado_xy_bf, (size_t)filas * ANCHO);
    mm(estado_xy_bf, ANCHO, paquetes.matriz[abs_peso].ida, ANCHO * 16, logits, NUM_PIXELES, filas,
       ANCHO, NUM_PIXELES, false);
    mm(estado_xy_bf, ANCHO, paquetes.matriz[rel_peso].ida, ANCHO * 16, logits_rel, ANCHO_RELATIVA,
       filas, ANCHO, ANCHO_RELATIVA, false);
  }
  // Las que acaban también sortean su x, y se tira
  void decide_x(const Paquetes& paquetes, const float* pesos, const std::vector<Final>& finales,
                int n, int filas, float inv_temperatura, Azar& azar) {
    logits_eje(paquetes, TABLA.x_abs_peso, TABLA.x_rel_peso, filas);
    const float* sesgo_abs = pesos + TABLA.tensores[TABLA.x_abs_sesgo].inicio;
    const float* sesgo_rel = pesos + TABLA.tensores[TABLA.x_rel_sesgo].inicio;
    for (int i = 0; i < n; i++) {
      float* logits_x = logits + i * NUM_PIXELES;
      Hilo::suma_relativa(logits_x, sesgo_abs, logits_rel + i * ANCHO_RELATIVA, sesgo_rel,
                          pixel(ramas[i].x));
      if (const Comienzo* persona = ramas[i].persona) {
        const int k = finales[ramas[i].cual].n_puntos;
        x[i] = k < persona->n_entero ? pixel(persona->xy_entero[k][0]) : 0;
        lp_x[i] = log_prob_de(logits_x, NUM_PIXELES, inv_temperatura, x[i]);
      } else
        x[i] = elige(logits_x, NUM_PIXELES, inv_temperatura, azar, lp_x[i]);
    }
  }
  // estado_xy += mezcla_xy·relu(estado_xy + emb_x[la x elegida]): lo que lee la cabeza de y
  void suma_x(const Paquetes& paquetes, int n, int filas) {
    for (int i = 0; i < n; i++) {
      const float *de_x = paquetes.tabla_emb_x + x[i] * ANCHO, *fila = estado_xy + i * ANCHO;
      for (int j = 0; j < ANCHO; j += 32) {
        v16 v0 = _mm512_add_ps(lee16(fila + j), lee16(de_x + j));
        v16 v1 = _mm512_add_ps(lee16(fila + j + 16), lee16(de_x + j + 16));
        escribe32_bf(estado_xy_bf + i * ANCHO + j, _mm512_max_ps(cero16(), v0),
                     _mm512_max_ps(cero16(), v1));
      }
    }
    memset(estado_xy_bf + n * ANCHO, 0, (size_t)(filas - n) * ANCHO * 2);
    mm(estado_xy_bf, ANCHO, paquetes.matriz[TABLA.mezcla_xy].ida, ANCHO * 16, estado_xy, ANCHO,
       filas, ANCHO, ANCHO, true);
  }
  // Acaba el dibujo de la rama i o le pone un punto más, con su y. Devuelve si la rama sigue
  bool apunta_punto(const float* pesos, std::vector<Final>& finales, int i, float inv_temperatura,
                    Azar& azar) {
    Rama& rama = ramas[i];
    Final& final = finales[rama.cual];
    const int k = final.n_puntos;
    final.log_prob[k][0] = lp_pluma[i];
    if (pluma[i] == FIN) {
      final.acabado = 1;
      return false;
    }
    float* logits_y = logits + i * NUM_PIXELES;
    Hilo::suma_relativa(logits_y, pesos + TABLA.tensores[TABLA.y_abs_sesgo].inicio,
                        logits_rel + i * ANCHO_RELATIVA,
                        pesos + TABLA.tensores[TABLA.y_rel_sesgo].inicio, pixel(rama.y));
    final.log_prob[k][1] = lp_x[i];
    rama.x_antes = rama.x;
    rama.y_antes = rama.y;
    if (rama.persona) {
      rama.x = rama.persona->xy_entero[k][0];
      rama.y = rama.persona->xy_entero[k][1];
      final.log_prob[k][2] = log_prob_de(logits_y, NUM_PIXELES, inv_temperatura, pixel(rama.y));
    } else {
      const int y = elige(logits_y, NUM_PIXELES, inv_temperatura, azar, final.log_prob[k][2]);
      // un sitio al azar dentro del píxel, sin salirse por el redondeo
      rama.x = std::min(x[i] + (float)azar.uniforme(), x[i] + .9999f);
      rama.y = std::min(y + (float)azar.uniforme(), y + .9999f);
    }
    rama.pluma = pluma[i];
    if (rama.pluma) {
      rama.x_trazo = rama.x;
      rama.y_trazo = rama.y;
    }
    final.xy[k][0] = rama.x;
    final.xy[k][1] = rama.y;
    final.salto[k] = rama.pluma;
    final.n_puntos++;
    rama.ficha++;
    return rama.ficha < MAX_FICHAS_FINAL - 1;  // sin sitio para más: se queda sin acabar
  }
  static int pixel(float coordenada) { return std::clamp((int)coordenada, 0, 255); }
};
