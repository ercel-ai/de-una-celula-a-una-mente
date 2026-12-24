// Solución exacta de la persecución, pensada para el navegador (WebAssembly SIMD, un solo hilo).
// Da los mismos valores que exacto2.h, sin biblioteca estándar y con un solo bloque de memoria.
//
// Un trío (a,b,c) son los sitios de las tres cazadoras, con a<=b<=c. S0[trío] y S2[trío] son
// conjuntos de casillas (256 bits) donde la presa sigue a salvo:
//    S0: mueve la presa y después ellas.  S2: mueve la presa y ellas descansan.
// Cada vuelta:  R  = intersección de S2 entre todos los movimientos de las tres
//               S0 = S0 y vecinas(R)
//               S2 = S2 y vecinas(S0)
//
// Tres ideas la hacen ligera:
//  - Paridad. La presa siempre puede quedarse quieta, así que solo la captura el movimiento de
//    una cazadora. Por eso T0 es siempre impar y T2 siempre par: basta una vuelta cada 2 turnos.
//    (T0 y T2: turnos que aguanta en una situación de tipo 0 o de tipo 2.)
//  - T2 no se guarda: es 1 + el máximo de T0 entre las casillas a las que puede ir la presa.
//  - Solo se recalculan los tríos que tienen cerca alguno que cambió en la vuelta anterior.
//
// Uso:  Resuelve x;  x.empieza(mundo, memoria);  while (x.paso());  x.turnos(estado);
#pragma once
#include "cerebro.h"

struct Resuelve {
  typedef u64 v2 __attribute__((vector_size(16)));  // 128 bits que se operan a la vez
  struct Bits {                                     // 256 bits: uno por casilla de la rejilla
    v2 a, b;
  };
  static constexpr int TOPE_SITIOS = 160;  // como mucho, tantas casillas libres

  int max_turnos = 0;  // turnos de la captura más larga
  int N = 0;           // casillas libres

  // bytes que hay que dar a empieza(), alineados a 64
  static u64 memoria(int N) {
    u64 cuadro = redondea((u64)N * N * 32);
    return memoria_final(N) + redondea(n_trios(N) * 32) * 2 + cuadro * 4 +
           redondea(n_pares(N) * 32);
  }
  // bytes que hay que conservar al acabar (la tabla T0); el resto del bloque queda libre
  static u64 memoria_final(int N) { return redondea(n_trios(N) * N); }

  // Prepara todo y hace la primera vuelta. false si el mundo no cabe: 256 bits, TOPE_SITIOS
  bool empieza(const Mundo& m, u8* memoria_libre) {
    activo = false;
    max_turnos = 0;
    N = m.N;
    bits_fila = m.ancho + 1;
    if (N < 1 || N > TOPE_SITIOS || bits_fila > 63 || bits_fila * m.alto > 256) return false;
    u64 bits = redondea(n_trios(N) * 32), cuadro = redondea((u64)N * N * 32);
    auto trozo = [&](u64 bytes) {
      u8* p = memoria_libre;
      memoria_libre += bytes;
      return (Bits*)p;
    };
    T0 = (u8*)trozo(memoria_final(N));
    S0 = trozo(bits);
    S2 = trozo(bits);
    toca = trozo(cuadro);
    tocara = trozo(cuadro);
    viva = trozo(cuadro);
    P1 = trozo(cuadro);
    movida = trozo(redondea(n_pares(N) * 32));
    prepara_tablas(m);
    switch (bits_fila) {
      case 12:
        primera_vuelta<12>();
        break;
      case 19:
        primera_vuelta<19>();
        break;
      default:
        primera_vuelta<0>();
    }
    return true;
  }
  // Una vuelta: dos turnos más hacia atrás. Devuelve true mientras quede trabajo
  bool paso() {
    if (!activo) return false;
    switch (bits_fila) {
      case 12:
        vuelta<12>();
        break;
      case 19:
        vuelta<19>();
        break;
      default:
        vuelta<0>();
    }
    return activo;
  }
  // Turnos hasta la captura con juego perfecto; 255 = nunca. Vale cuando paso() ya dio false
  int turnos(const Estado& s) const {
    int a = s.cazadora[0], b = s.cazadora[1], c = s.cazadora[2], menos_turnos = 255;
    if (s.tipo == 0) return T0[(u64)indice(a, b, c) * N + s.presa];
    if (s.tipo == 2) return turnos_tipo_2(a, b, c, s.presa, 255);
    for (int i = 0; i < n_vecinos[a]; i++)
      for (int j = 0; j < n_vecinos[b]; j++)
        for (int k = 0; k < n_vecinos[c]; k++)
          menos_turnos =
              turnos_tipo_2(vecinos[a][i], vecinos[b][j], vecinos[c][k], s.presa, menos_turnos);
    return menos_turnos;
  }

 private:
  int bits_fila;              // una columna de margen además de las del mundo
  int turno;                  // el último que se ha calculado
  bool activo, cambio;        // queda trabajo; esta vuelta ha cambiado algún S2
  u8* T0;                     // [trío * N + presa]: turnos que aguanta
  Bits *S0, *S2;              // [trío]
  Bits *toca, *tocara;        // [x*N+y]: terceras con las que S2 cambió; simétrica
  Bits* viva;                 // [c*N+b]: terceras que aún dejan alguna casilla a salvo
  Bits* movida;               // [par b,c]: terceras cuyo S0 cambió en esta vuelta
  Bits* P1;                   // [y*N+x]: S2 cruzado sobre los movimientos de c
  Bits P2[TOPE_SITIOS];       // [x]: P1 cruzado sobre los movimientos de b
  Bits revisar[TOPE_SITIOS];  // [b]: terceras que hay que recalcular
  Bits libres, filas_pares, filas_impares;  // casillas libres; filas enteras
  // [n]: casillas de 0 a n; n y sus vecinas; solo n
  Bits hasta[TOPE_SITIOS], cerca[TOPE_SITIOS], solo[TOPE_SITIOS];
  u32 trios_antes[TOPE_SITIOS + 1], pares_antes[TOPE_SITIOS + 1];  // ver indice()
  // las seis vecinas y la propia (que se repite al final), y cuántas son
  u8 vecinos[TOPE_SITIOS][8], n_vecinos[TOPE_SITIOS];
  u8 bit_de[TOPE_SITIOS], sitio_de[256];  // de casilla a bit y al revés
  // límites de lo que se lee; ver prepara_tablas()
  short vecina_mayor[TOPE_SITIOS], vecina_menor[TOPE_SITIOS], primer_espejo[TOPE_SITIOS];

  // ---------- índices ----------
  static u64 redondea(u64 n) { return (n + 63) & ~63ull; }  // a múltiplo de 64
  static u64 n_pares(int n) { return (u64)n * (n + 1) / 2; }
  static u64 n_trios(int n) { return (u64)n * (n + 1) * (n + 2) / 6; }
  static void ordena(int& a, int& b) {
    int menor = minimo(a, b);
    b = maximo(a, b);
    a = menor;
  }
  // puesto del trío: van ordenados por c, luego por b y luego por a
  int indice(int a, int b, int c) const {
    ordena(a, b);
    ordena(b, c);
    ordena(a, b);
    return trios_antes[c] + pares_antes[b] + a;
  }
  // T2 a partir de T0. Deja de mirar en cuanto sabe que no baja de «tope»
  int turnos_tipo_2(int a, int b, int c, int presa, int tope) const {
    if (presa == a || presa == b || presa == c) return 0;
    const u8* fila = T0 + (u64)indice(a, b, c) * N;
    int mayor = 0;
    for (int k = 0; k < n_vecinos[presa]; k++) {
      mayor = maximo(mayor, fila[vecinos[presa][k]]);
      if (mayor + 1 >= tope) return tope;
    }
    return mayor + 1;
  }

  // ---------- 256 bits ----------
  EN_LINEA Bits y(Bits x, Bits z) { return {x.a & z.a, x.b & z.b}; }        // los de los dos
  EN_LINEA Bits o(Bits x, Bits z) { return {x.a | z.a, x.b | z.b}; }        // los de cualquiera
  EN_LINEA Bits menos(Bits x, Bits z) { return {x.a & ~z.a, x.b & ~z.b}; }  // los de x, no de z
  EN_LINEA bool hay(Bits x) {
    v2 alguno = x.a | x.b;
#ifdef __wasm_simd128__
    return __builtin_wasm_any_true_v128((i8 __attribute__((vector_size(16))))alguno);
#else
    return (alguno[0] | alguno[1]) != 0;
#endif
  }
  EN_LINEA void pon(Bits& x, int n) { ((u64*)&x)[n >> 6] |= 1ull << (n & 63); }
  EN_LINEA void quita(Bits& x, int n) { ((u64*)&x)[n >> 6] &= ~(1ull << (n & 63)); }
  // primer bit a uno, y último. Tiene que haber alguno
  EN_LINEA int menor(Bits x) {
    u64 palabras[4] = {x.a[0], x.a[1], x.b[0], x.b[1]};
    int w = 0;
    while (!palabras[w]) w++;
    return w * 64 + __builtin_ctzll(palabras[w]);
  }
  EN_LINEA int mayor(Bits x) {
    u64 palabras[4] = {x.a[0], x.a[1], x.b[0], x.b[1]};
    int w = 3;
    while (!palabras[w]) w--;
    return w * 64 + 63 - __builtin_clzll(palabras[w]);
  }
  template <class Fn>
  EN_LINEA void cada(Bits x, Fn fn) {  // llama a fn con cada bit a uno
    u64 palabras[4] = {x.a[0], x.a[1], x.b[0], x.b[1]};
    for (int w = 0; w < 4; w++)
      for (u64 z = palabras[w]; z; z &= z - 1) fn(w * 64 + __builtin_ctzll(z));
  }
  // desplaza los 256 bits k puestos, con k entre 1 y 63
  EN_LINEA Bits sube(Bits x, int k) {
    v2 cero = {}, c = __builtin_shufflevector(cero, x.a, 0, 2),
       d = __builtin_shufflevector(x.a, x.b, 1, 2);
    return {x.a << k | c >> (64 - k), x.b << k | d >> (64 - k)};
  }
  EN_LINEA Bits baja(Bits x, int k) {
    v2 cero = {}, c = __builtin_shufflevector(x.a, x.b, 1, 2),
       d = __builtin_shufflevector(x.b, cero, 1, 2);
    return {x.a >> k | c << (64 - k), x.b >> k | d << (64 - k)};
  }
  // Cada casilla y sus seis vecinas. Puede ensuciar huecos y margen: quien llama los quita.
  // ANCHO: bits_fila si se conoce al compilar (0 = leerlo); con él constante va un 15% mejor
  template <int ANCHO>
  inline __attribute__((always_inline)) Bits vecinas(Bits x) const {
    const int ancho = ANCHO ? ANCHO : bits_fila;
    Bits derecha = sube(x, 1), izquierda = baja(x, 1);
    // las que hay que subir y bajar una fila: la propia y la de al lado que toque
    Bits z = o(x, o(y(izquierda, filas_pares), y(derecha, filas_impares)));
    return o(o(x, o(derecha, izquierda)), o(sube(z, ancho), baja(z, ancho)));
  }

  // ---------- preparación ----------
  void prepara_tablas(const Mundo& m) {
    const Bits nada = {};
    int ancho = m.ancho, alto = m.alto, tope = 0;
    for (int i = 0; i <= N; i++) {
      trios_antes[i] = n_trios(i);
      pares_antes[i] = n_pares(i);
    }
    libres = filas_pares = filas_impares = nada;
    for (int f = 0; f < alto; f++)
      for (int x = 0; x < ancho; x++) pon(f & 1 ? filas_impares : filas_pares, f * bits_fila + x);
    for (int n = 0; n < N; n++) {
      int celda = m.celda_de[n], bit = celda / ancho * bits_fila + celda % ancho;
      bit_de[n] = bit;
      sitio_de[bit] = n;
      solo[n] = nada;
      pon(solo[n], bit);
      pon(libres, bit);
      hasta[n] = libres;
    }
    for (int n = 0; n < N; n++) {
      n_vecinos[n] = m.n_vecinos[n];
      vecina_menor[n] = n;
      cerca[n] = nada;
      for (int k = 0; k < 8; k++) {
        int vecina = vecinos[n][k] = k < n_vecinos[n] ? m.vecinos[n][k] : n;
        cerca[n] = o(cerca[n], solo[vecina]);
        vecina_menor[n] = minimo(vecina_menor[n], vecina);
        tope = maximo(tope, vecina);
      }
      vecina_mayor[n] = tope;  // la mayor vecina de cualquiera de 0..n
    }
    for (int q = 0; q < N; q++) {  // la menor fila de P1 en la que se lee la columna q
      primer_espejo[q] = q;
      for (int b = 0; b < N; b++)
        if (vecina_mayor[b] >= q) primer_espejo[q] = minimo(primer_espejo[q], vecina_menor[b]);
    }
    for (int n = N - 2; n >= 0; n--)
      vecina_menor[n] =
          minimo(vecina_menor[n], vecina_menor[n + 1]);  // la menor vecina de cualquiera de n..
  }
  // Al empezar solo están perdidas las casillas de las cazadoras, así que R es todo lo que
  // ninguna de las tres alcanza: la primera vuelta sale sin mirar los demás tríos
  template <int ANCHO>
  void primera_vuelta() {
    u64 cuadro = (u64)N * N * 32;
    __builtin_memset(T0, 255, memoria_final(N));
    __builtin_memset(toca, 0, cuadro);
    __builtin_memset(viva, 0, cuadro);
    __builtin_memset(movida, 0, n_pares(N) * 32);
    turno = 1;
    max_turnos = 1;
    cambio = false;
    for (int c = 0; c < N; c++)
      for (int b = 0; b <= c; b++) primeraFila<ANCHO>(c, b);
    activo = cambio;
  }
  template <int ANCHO>
  __attribute__((noinline)) void primeraFila(int c, int b) {
    for (int a = 0; a <= b; a++) {
      int i = trios_antes[c] + pares_antes[b] + a;
      u8* fila = T0 + (u64)i * N;
      Bits antes = menos(libres, o(solo[a], o(solo[b], solo[c])));
      Bits r = menos(libres, o(cerca[a], o(cerca[b], cerca[c])));
      Bits nuevo_S0 = y(vecinas<ANCHO>(r), antes), nuevo_S2 = y(vecinas<ANCHO>(nuevo_S0), antes);
      S0[i] = nuevo_S0;
      S2[i] = nuevo_S2;
      cada(menos(antes, nuevo_S0), [&](int bit) { fila[sitio_de[bit]] = 1; });
      fila[a] = fila[b] = fila[c] = 0;
      if (hay(nuevo_S0)) {
        pon(viva[c * N + b], bit_de[a]);
        pon(viva[c * N + a], bit_de[b]);
      }
      if (hay(menos(antes, nuevo_S2))) apunta(toca, a, b, c);
    }
  }

  // ---------- una vuelta ----------
  // S2 del trío (a,b,c) ha cambiado
  void apunta(Bits* donde, int a, int b, int c) {
    pon(donde[c * N + b], bit_de[a]);
    pon(donde[c * N + a], bit_de[b]);
    pon(donde[b * N + a], bit_de[c]);
    pon(donde[b * N + c], bit_de[a]);
    pon(donde[a * N + c], bit_de[b]);
    pon(donde[a * N + b], bit_de[c]);
    cambio = true;
  }
  // Una rebanada son los tríos con la misma c
  template <int ANCHO>
  void vuelta() {
    turno += 2;
    cambio = false;
    __builtin_memset(tocara, 0, (u64)N * N * 32);
    int pendiente = 0;
    for (int c = 0; c < N; c++) {
      rebanada<ANCHO>(c);
      // S2 se cambia en su sitio, cuando ya nadie va a leer esa rebanada en esta vuelta
      for (int tope = c + 1 < N ? vecina_menor[c + 1] : N; pendiente < tope; pendiente++)
        actualiza<ANCHO>(pendiente);
    }
    Bits* vieja = toca;
    toca = tocara;
    tocara = vieja;
    activo = cambio && turno < 253;  // como exacto2.h: a partir de 254 es «nunca»
  }
  // S0 de todos los tríos de la rebanada c a los que les ha cambiado algo cerca
  template <int ANCHO>
  __attribute__((noinline)) void rebanada(int c) {
    const Bits nada = {};
    Bits tocan[TOPE_SITIOS], alguna = nada;
    for (int q = 0; q < N; q++) {  // tocan[b][a]: S2 cambió en (a,b,una vecina de c)
      Bits r = nada;
      for (int k = 0; k < n_vecinos[c]; k++) r = o(r, toca[vecinos[c][k] * N + q]);
      tocan[q] = r;
    }
    for (int b = 0; b < N; b++) {
      Bits r = nada;
      if (b <= c) {
        for (int k = 0; k < n_vecinos[b]; k++) r = o(r, tocan[vecinos[b][k]]);
        r = y(vecinas<ANCHO>(r), viva[c * N + b]);
      }
      revisar[b] = r;
      alguna = o(alguna, r);
    }
    if (!hay(alguna)) return;
    int q = 0;
    for (int b = 0; b <= c; b++) {
      Bits cuales = y(revisar[b], hasta[b]);
      if (!hay(cuales)) continue;
      for (; q <= vecina_mayor[b]; q++) cruza1<ANCHO>(c, q);
      cruza2<ANCHO>(b, cuales);
      fila<ANCHO>(c, b, cuales);
    }
  }
  // Fila q de P1, solo entre la primera y la última columna que hacen falta. S2 se guarda una vez
  // por trío, así que dónde está el de (x,q,vecina) depende de cuál de los tres es mayor
  template <int ANCHO>
  __attribute__((noinline)) void cruza1(int c, int q) {
    Bits columnas = {};
    for (int k = 0; k < n_vecinos[q]; k++) columnas = o(columnas, revisar[vecinos[q][k]]);
    columnas = y(vecinas<ANCHO>(columnas), hasta[q]);
    if (!hay(columnas)) return;
    int x0 = sitio_de[menor(columnas)], x1 = sitio_de[mayor(columnas)], n = 0;
    Bits* fila = P1 + q * N;
    const Bits* origen[8];
    for (int k = 0; k < n_vecinos[c]; k++) {
      int vecina = vecinos[c][k];
      if (q <= vecina) origen[n++] = S2 + trios_antes[vecina] + pares_antes[q];
    }
    cruza(fila, origen, n, x0, x1);
    if (n < n_vecinos[c])
      for (int k = 0; k < n_vecinos[c]; k++) {  // q mayor que esa vecina: otro orden de índices
        int vecina = vecinos[c][k];
        const Bits* S2_de_q = S2 + trios_antes[q];
        if (q > vecina)
          for (int x = x0; x <= x1; x++)
            fila[x] = y(fila[x],
                        S2_de_q[x <= vecina ? pares_antes[vecina] + x : pares_antes[x] + vecina]);
      }
    for (int x = maximo(x0, primer_espejo[q]); x <= x1 && x < q; x++)
      P1[x * N + q] = fila[x];  // P1 es simétrica
  }
  template <int ANCHO>
  __attribute__((noinline)) void cruza2(int b, Bits cuales) {
    Bits columnas = y(vecinas<ANCHO>(cuales), libres);
    const Bits* origen[8];
    for (int k = 0; k < n_vecinos[b]; k++) origen[k] = P1 + vecinos[b][k] * N;
    cruza(P2, origen, n_vecinos[b], sitio_de[menor(columnas)], sitio_de[mayor(columnas)]);
  }
  // fila[x] = intersección de n filas de origen, con x0<=x<=x1
  static void cruza(Bits* fila, const Bits* const* origen, int n, int x0, int x1) {
    switch (n) {
      case 0:
        for (int x = x0; x <= x1; x++) fila[x] = {~v2{}, ~v2{}};
        break;
      case 1:
        cruzaK<1>(fila, origen, x0, x1);
        break;
      case 2:
        cruzaK<2>(fila, origen, x0, x1);
        break;
      case 3:
        cruzaK<3>(fila, origen, x0, x1);
        break;
      case 4:
        cruzaK<4>(fila, origen, x0, x1);
        break;
      case 5:
        cruzaK<5>(fila, origen, x0, x1);
        break;
      case 6:
        cruzaK<6>(fila, origen, x0, x1);
        break;
      default:
        cruzaK<7>(fila, origen, x0, x1);
    }
  }
  template <int CUANTAS>
  __attribute__((noinline)) static void cruzaK(Bits* __restrict fila, const Bits* const* origen,
                                               int x0, int x1) {
    const Bits* p[CUANTAS];
    for (int k = 0; k < CUANTAS; k++) p[k] = origen[k];
    for (int x = x0; x <= x1; x++) {
      Bits r = p[0][x];
      for (int k = 1; k < CUANTAS; k++) r = y(r, p[k][x]);
      fila[x] = r;
    }
  }
  // S0 de los tríos (a,b,c) con a en 'cuales'; apunta en T0 las casillas que se pierden en este
  // turno
  template <int ANCHO>
  __attribute__((noinline)) void fila(int c, int b, Bits cuales) {
    int i0 = trios_antes[c] + pares_antes[b], este_turno = turno;
    Bits cambian = {};
    cada(cuales, [&](int bit) {
      int a = sitio_de[bit], i = i0 + a;
      const u8* v = vecinos[a];
      Bits r = P2[v[0]];
      for (int k = 1; k < 7; k++) r = y(r, P2[v[k]]);
      Bits antes = S0[i], ahora = y(vecinas<ANCHO>(r), antes), perdidas = menos(antes, ahora);
      if (!hay(perdidas)) return;
      u8* fila = T0 + (u64)i * N;
      cada(perdidas, [&](int p) { fila[sitio_de[p]] = este_turno; });
      S0[i] = ahora;
      pon(cambian, bit);
      if (!hay(ahora)) {
        quita(viva[c * N + b], bit);
        quita(viva[c * N + a], bit_de[b]);
      }
    });
    if (hay(cambian)) {
      movida[pares_antes[c] + b] = cambian;
      max_turnos = maximo(max_turnos, turno);
    }
  }
  // S2 de los tríos de la rebanada c cuyo S0 ha cambiado
  template <int ANCHO>
  __attribute__((noinline)) void actualiza(int c) {
    for (int b = 0; b <= c; b++) {
      Bits cuales = movida[pares_antes[c] + b];
      int i0 = trios_antes[c] + pares_antes[b];
      if (!hay(cuales)) continue;
      movida[pares_antes[c] + b] = Bits{};
      cada(cuales, [&](int bit) {
        int a = sitio_de[bit], i = i0 + a;
        Bits antes = S2[i], ahora = y(vecinas<ANCHO>(S0[i]), antes);
        if (!hay(menos(antes, ahora))) return;
        S2[i] = ahora;
        apunta(tocara, a, b, c);
        max_turnos = turno + 1;
      });
    }
  }
};
