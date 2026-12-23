#pragma once
// Solucion exacta de la persecucion, pensada para el navegador (WebAssembly SIMD, un solo hilo).
// Da los mismos valores que exacto2.h, sin biblioteca estandar y con un solo bloque de memoria.
//
// Tres ideas la hacen ligera:
//  - Paridad. La presa siempre puede quedarse quieta, asi que solo la captura el movimiento de
//    una cazadora. Por eso T0 es siempre impar y T2 siempre par: basta una vuelta cada 2 turnos.
//  - T2 no se guarda: es 1 + el maximo de T0 entre las casillas a las que puede ir la presa.
//  - Solo se recalculan las tuplas que tienen cerca alguna tupla que cambio en la vuelta anterior.
//
// S0[tupla] y S2[tupla] son conjuntos de casillas (256 bits) donde la presa sigue a salvo:
//    S0: mueve la presa y despues ellas.  S2: mueve la presa y ellas descansan.
// Cada vuelta:  R  = interseccion de S2 entre todos los movimientos de las tres
//               S0 = S0 y vecinas(R)
//               S2 = S2 y vecinas(S0)
//
// Uso:  Resuelve x;  x.empieza(mundo,memoria);  while(x.paso());  x.t(estado);
#include "cerebro.h"

struct Resuelve {
  typedef u64 v2 __attribute__((vector_size(16)));
  struct Bits { // 256 bits: uno por casilla de la rejilla
    v2 a, b;
  };
  static constexpr int NR = 160; // como mucho, tantas casillas libres

  int maxT = 0; // turnos de la captura mas larga
  int N = 0;    // casillas libres

  // bytes que hay que dar a empieza(), alineados a 64
  static u64 memoria(int N) {
    u64 cuadro = redondea((u64)N * N * 32);
    return memoriaFinal(N) + redondea(tuplas(N) * 32) * 2 + cuadro * 4 + redondea(pares(N) * 32);
  }
  // bytes que hay que conservar al acabar (la tabla T0); el resto del bloque queda libre
  static u64 memoriaFinal(int N) { return redondea(tuplas(N) * N); }

  // Prepara todo y hace la primera vuelta. false si el mundo no cabe: 256 bits, NR casillas
  bool empieza(const Mundo &m, u8 *mem) {
    activo = false;
    maxT = 0;
    N = m.N;
    E = m.W + 1;
    if (N < 1 || N > NR || E > 63 || E * m.H > 256) return false;
    u64 bits = redondea(tuplas(N) * 32), cuadro = redondea((u64)N * N * 32);
    auto trozo = [&](u64 n) {
      u8 *p = mem;
      mem += n;
      return (Bits *)p;
    };
    T0 = (u8 *)trozo(memoriaFinal(N));
    S0 = trozo(bits);
    S2 = trozo(bits);
    toca = trozo(cuadro);
    tocara = trozo(cuadro);
    viva = trozo(cuadro);
    P1 = trozo(cuadro);
    movida = trozo(redondea(pares(N) * 32));
    tablas(m);
    switch (E) {
    case 12: primera<12>(); break;
    case 19: primera<19>(); break;
    default: primera<0>();
    }
    return true;
  }
  // Una vuelta: dos turnos mas hacia atras. Devuelve true mientras quede trabajo
  bool paso() {
    if (!activo) return false;
    switch (E) {
    case 12: vuelta<12>(); break;
    case 19: vuelta<19>(); break;
    default: vuelta<0>();
    }
    return activo;
  }
  // Turnos hasta la captura con juego perfecto; 255 = nunca. Vale cuando paso() ya dio false
  int t(const Estado &s) const {
    int a = s.h[0], b = s.h[1], c = s.h[2], r = 255;
    if (s.tipo == 0) return T0[(u64)indice(a, b, c) * N + s.p];
    if (s.tipo == 2) return t2(a, b, c, s.p, 255);
    for (int i = 0; i < nv[a]; i++)
      for (int j = 0; j < nv[b]; j++)
        for (int k = 0; k < nv[c]; k++) r = t2(vec[a][i], vec[b][j], vec[c][k], s.p, r);
    return r;
  }

private:
  int E;                        // bits por fila: una columna de margen ademas de las del mundo
  int turno;                    // el ultimo que se ha calculado
  bool activo, cambio;          // queda trabajo; esta vuelta ha cambiado algun S2
  u8 *T0;                       // [tupla*N+presa]
  Bits *S0, *S2;                // [tupla]
  Bits *toca, *tocara;          // [x*N+y]: terceras con las que S2 cambio; simetrica
  Bits *viva;                   // [c*N+b]: terceras que aun dejan alguna a salvo
  Bits *movida;                 // [par b,c]: terceras cuyo S0 cambio en esta vuelta
  Bits *P1;                     // [y*N+x]: S2 cruzado sobre los movimientos de c
  Bits P2[NR];                  // [x]: P1 cruzado sobre los movimientos de b
  Bits revisar[NR];             // [b]: terceras que hay que recalcular
  Bits libres, pares_, impares; // casillas libres; filas pares e impares enteras
  Bits hasta[NR], cerca[NR], uno[NR]; // casillas 0..n; n y sus vecinas; solo n
  u32 c3[NR + 1], c2[NR + 1];
  u8 vec[NR][8], nv[NR];                // vecinas (repite la propia al final) y cuantas son
  u8 pos[NR], casilla[256];             // de casilla a bit y al reves
  short alto[NR], bajo[NR], espejo[NR]; // limites de lo que se lee; ver tablas()

  // ---------- indices ----------
  static u64 redondea(u64 n) { return (n + 63) & ~63ull; }
  static u64 pares(int n) { return (u64)n * (n + 1) / 2; }
  static u64 tuplas(int n) { return (u64)n * (n + 1) * (n + 2) / 6; }
  static void ordena(int &a, int &b) {
    int q = mn(a, b);
    b = mx(a, b);
    a = q;
  }
  int indice(int a, int b, int c) const {
    ordena(a, b);
    ordena(b, c);
    ordena(a, b);
    return c3[c] + c2[b] + a;
  }
  // T2 a partir de T0. Deja de mirar en cuanto sabe que no baja de «tope»
  int t2(int a, int b, int c, int p, int tope) const {
    if (p == a || p == b || p == c) return 0;
    const u8 *f = T0 + (u64)indice(a, b, c) * N;
    int r = 0;
    for (int k = 0; k < nv[p]; k++) {
      r = mx(r, f[vec[p][k]]);
      if (r + 1 >= tope) return tope;
    }
    return r + 1;
  }

  // ---------- 256 bits ----------
  SIEMPRE Bits y(Bits x, Bits z) { return {x.a & z.a, x.b & z.b}; }
  SIEMPRE Bits o(Bits x, Bits z) { return {x.a | z.a, x.b | z.b}; }
  SIEMPRE Bits menos(Bits x, Bits z) { return {x.a & ~z.a, x.b & ~z.b}; }
  SIEMPRE bool hay(Bits x) {
    v2 q = x.a | x.b;
#ifdef __wasm_simd128__
    return __builtin_wasm_any_true_v128((i8 __attribute__((vector_size(16))))q);
#else
    return (q[0] | q[1]) != 0;
#endif
  }
  SIEMPRE void pon(Bits &x, int n) { ((u64 *)&x)[n >> 6] |= 1ull << (n & 63); }
  SIEMPRE void quita(Bits &x, int n) { ((u64 *)&x)[n >> 6] &= ~(1ull << (n & 63)); }
  SIEMPRE int menor(Bits x) {
    u64 q[4] = {x.a[0], x.a[1], x.b[0], x.b[1]};
    int w = 0;
    while (!q[w]) w++;
    return w * 64 + __builtin_ctzll(q[w]);
  }
  SIEMPRE int mayor(Bits x) {
    u64 q[4] = {x.a[0], x.a[1], x.b[0], x.b[1]};
    int w = 3;
    while (!q[w]) w--;
    return w * 64 + 63 - __builtin_clzll(q[w]);
  }
  template <class Fn> SIEMPRE void cada(Bits x, Fn fn) { // llama a fn con cada bit a uno
    u64 q[4] = {x.a[0], x.a[1], x.b[0], x.b[1]};
    for (int w = 0; w < 4; w++)
      for (u64 z = q[w]; z; z &= z - 1) fn(w * 64 + __builtin_ctzll(z));
  }
  SIEMPRE Bits sube(Bits x, int k) {
    v2 cero = {}, c = __builtin_shufflevector(cero, x.a, 0, 2),
       d = __builtin_shufflevector(x.a, x.b, 1, 2);
    return {x.a << k | c >> (64 - k), x.b << k | d >> (64 - k)};
  }
  SIEMPRE Bits baja(Bits x, int k) {
    v2 cero = {}, c = __builtin_shufflevector(x.a, x.b, 1, 2),
       d = __builtin_shufflevector(x.b, cero, 1, 2);
    return {x.a >> k | c << (64 - k), x.b >> k | d << (64 - k)};
  }
  // Cada casilla y sus seis vecinas. Puede ensuciar huecos y margen: quien llama los quita.
  // An: ancho de fila si se conoce al compilar (0 = leer E); con el constante va un 15% mejor
  template <int An> inline __attribute__((always_inline)) Bits vecinas(Bits x) const {
    const int e = An ? An : E;
    Bits d = sube(x, 1), i = baja(x, 1), z = o(x, o(y(i, pares_), y(d, impares)));
    return o(o(x, o(d, i)), o(sube(z, e), baja(z, e)));
  }

  // ---------- preparacion ----------
  void tablas(const Mundo &m) {
    const Bits nada = {};
    int W = m.W, H = m.H, tope = 0;
    for (int i = 0; i <= N; i++) {
      c3[i] = tuplas(i);
      c2[i] = pares(i);
    }
    libres = pares_ = impares = nada;
    for (int f = 0; f < H; f++)
      for (int x = 0; x < W; x++) pon(f & 1 ? impares : pares_, f * E + x);
    for (int n = 0; n < N; n++) {
      int c = m.celda[n], z = c / W * E + c % W;
      pos[n] = z;
      casilla[z] = n;
      uno[n] = nada;
      pon(uno[n], z);
      pon(libres, z);
      hasta[n] = libres;
    }
    for (int n = 0; n < N; n++) {
      nv[n] = m.nv[n];
      bajo[n] = n;
      cerca[n] = nada;
      for (int k = 0; k < 8; k++) {
        int q = vec[n][k] = k < nv[n] ? m.v[n][k] : n;
        cerca[n] = o(cerca[n], uno[q]);
        bajo[n] = mn(bajo[n], q);
        tope = mx(tope, q);
      }
      alto[n] = tope; // la mayor vecina de cualquiera de 0..n
    }
    for (int q = 0; q < N; q++) { // la menor fila de P1 en la que se lee la columna q
      espejo[q] = q;
      for (int b = 0; b < N; b++)
        if (alto[b] >= q) espejo[q] = mn(espejo[q], bajo[b]);
    }
    for (int n = N - 2; n >= 0; n--)
      bajo[n] = mn(bajo[n], bajo[n + 1]); // la menor vecina de cualquiera de n..
  }
  // Al empezar solo estan perdidas las casillas de las cazadoras, asi que R es todo lo que ninguna
  // de las tres alcanza: la primera vuelta sale sin mirar las demas tuplas
  template <int An> void primera() {
    u64 cuadro = (u64)N * N * 32;
    __builtin_memset(T0, 255, memoriaFinal(N));
    __builtin_memset(toca, 0, cuadro);
    __builtin_memset(viva, 0, cuadro);
    __builtin_memset(movida, 0, pares(N) * 32);
    turno = 1;
    maxT = 1;
    cambio = false;
    for (int c = 0; c < N; c++)
      for (int b = 0; b <= c; b++) primeraFila<An>(c, b);
    activo = cambio;
  }
  template <int An> __attribute__((noinline)) void primeraFila(int c, int b) {
    for (int a = 0; a <= b; a++) {
      int i = c3[c] + c2[b] + a;
      u8 *f = T0 + (u64)i * N;
      Bits s = menos(libres, o(uno[a], o(uno[b], uno[c])));
      Bits r = menos(libres, o(cerca[a], o(cerca[b], cerca[c])));
      Bits n = y(vecinas<An>(r), s), n2 = y(vecinas<An>(n), s);
      S0[i] = n;
      S2[i] = n2;
      cada(menos(s, n), [&](int z) { f[casilla[z]] = 1; });
      f[a] = f[b] = f[c] = 0;
      if (hay(n)) {
        pon(viva[c * N + b], pos[a]);
        pon(viva[c * N + a], pos[b]);
      }
      if (hay(menos(s, n2))) apunta(toca, a, b, c);
    }
  }

  // ---------- una vuelta ----------
  // S2 de la tupla (a,b,c) ha cambiado
  void apunta(Bits *q, int a, int b, int c) {
    pon(q[c * N + b], pos[a]);
    pon(q[c * N + a], pos[b]);
    pon(q[b * N + a], pos[c]);
    pon(q[b * N + c], pos[a]);
    pon(q[a * N + c], pos[b]);
    pon(q[a * N + b], pos[c]);
    cambio = true;
  }
  template <int An> void vuelta() {
    turno += 2;
    cambio = false;
    __builtin_memset(tocara, 0, (u64)N * N * 32);
    int s = 0;
    for (int c = 0; c < N; c++) {
      rebanada<An>(c);
      // S2 se cambia en su sitio, cuando ya nadie va a leer esa rebanada en esta vuelta
      for (int l = c + 1 < N ? bajo[c + 1] : N; s < l; s++) actualiza<An>(s);
    }
    Bits *q = toca;
    toca = tocara;
    tocara = q;
    activo = cambio && turno < 253; // como exacto2.h: a partir de 254 es «nunca»
  }
  // S0 de todas las tuplas (a,b,c) con a<=b<=c
  template <int An> __attribute__((noinline)) void rebanada(int c) {
    const Bits nada = {};
    Bits tocan[NR], alguna = nada;
    for (int q = 0; q < N; q++) { // tocan[b][a]: S2 cambio en (a,b,una vecina de c)
      Bits r = nada;
      for (int k = 0; k < nv[c]; k++) r = o(r, toca[vec[c][k] * N + q]);
      tocan[q] = r;
    }
    for (int b = 0; b < N; b++) {
      Bits r = nada;
      if (b <= c) {
        for (int k = 0; k < nv[b]; k++) r = o(r, tocan[vec[b][k]]);
        r = y(vecinas<An>(r), viva[c * N + b]);
      }
      revisar[b] = r;
      alguna = o(alguna, r);
    }
    if (!hay(alguna)) return;
    int q = 0;
    for (int b = 0; b <= c; b++) {
      Bits f = y(revisar[b], hasta[b]);
      if (!hay(f)) continue;
      for (; q <= alto[b]; q++) cruza1<An>(c, q);
      cruza2<An>(b, f);
      fila<An>(c, b, f);
    }
  }
  // Fila q de P1, solo entre la primera y la ultima columna que hacen falta
  template <int An> __attribute__((noinline)) void cruza1(int c, int q) {
    Bits g = {};
    for (int k = 0; k < nv[q]; k++) g = o(g, revisar[vec[q][k]]);
    g = y(vecinas<An>(g), hasta[q]);
    if (!hay(g)) return;
    int x0 = casilla[menor(g)], x1 = casilla[mayor(g)], n = 0;
    Bits *d = P1 + q * N;
    const Bits *s[8];
    for (int k = 0; k < nv[c]; k++) {
      int e = vec[c][k];
      if (q <= e) s[n++] = S2 + c3[e] + c2[q];
    }
    cruza(d, s, n, x0, x1);
    if (n < nv[c])
      for (int k = 0; k < nv[c]; k++) { // q mayor que esa vecina: otro orden de indices
        int e = vec[c][k];
        const Bits *p = S2 + c3[q];
        if (q > e)
          for (int x = x0; x <= x1; x++) d[x] = y(d[x], p[x <= e ? c2[e] + x : c2[x] + e]);
      }
    for (int x = mx(x0, espejo[q]); x <= x1 && x < q; x++) P1[x * N + q] = d[x]; // P1 es simetrica
  }
  template <int An> __attribute__((noinline)) void cruza2(int b, Bits f) {
    Bits g = y(vecinas<An>(f), libres);
    const Bits *s[8];
    for (int k = 0; k < nv[b]; k++) s[k] = P1 + vec[b][k] * N;
    cruza(P2, s, nv[b], casilla[menor(g)], casilla[mayor(g)]);
  }
  // d[x] = interseccion de n filas, con x0<=x<=x1
  static void cruza(Bits *d, const Bits *const *s, int n, int x0, int x1) {
    switch (n) {
    case 0:
      for (int x = x0; x <= x1; x++) d[x] = {~v2{}, ~v2{}};
      break;
    case 1: cruzaK<1>(d, s, x0, x1); break;
    case 2: cruzaK<2>(d, s, x0, x1); break;
    case 3: cruzaK<3>(d, s, x0, x1); break;
    case 4: cruzaK<4>(d, s, x0, x1); break;
    case 5: cruzaK<5>(d, s, x0, x1); break;
    case 6: cruzaK<6>(d, s, x0, x1); break;
    default: cruzaK<7>(d, s, x0, x1);
    }
  }
  template <int K> __attribute__((noinline)) static void
  cruzaK(Bits *__restrict d, const Bits *const *s, int x0, int x1) {
    const Bits *p[K];
    for (int k = 0; k < K; k++) p[k] = s[k];
    for (int x = x0; x <= x1; x++) {
      Bits r = p[0][x];
      for (int k = 1; k < K; k++) r = y(r, p[k][x]);
      d[x] = r;
    }
  }
  // S0 de las tuplas (a,b,c) con a en f; apunta en T0 las casillas que se pierden en este turno
  template <int An> __attribute__((noinline)) void fila(int c, int b, Bits f) {
    int i0 = c3[c] + c2[b], turno_ = turno;
    Bits ch = {};
    cada(f, [&](int z) {
      int a = casilla[z], i = i0 + a;
      const u8 *v = vec[a];
      Bits r = P2[v[0]];
      for (int k = 1; k < 7; k++) r = y(r, P2[v[k]]);
      Bits s = S0[i], n = y(vecinas<An>(r), s), d = menos(s, n);
      if (!hay(d)) return;
      u8 *t = T0 + (u64)i * N;
      cada(d, [&](int p) { t[casilla[p]] = turno_; });
      S0[i] = n;
      pon(ch, z);
      if (!hay(n)) {
        quita(viva[c * N + b], z);
        quita(viva[c * N + a], pos[b]);
      }
    });
    if (hay(ch)) {
      movida[c2[c] + b] = ch;
      maxT = mx(maxT, turno);
    }
  }
  // S2 de las tuplas de la rebanada c cuyo S0 ha cambiado
  template <int An> __attribute__((noinline)) void actualiza(int c) {
    for (int b = 0; b <= c; b++) {
      Bits f = movida[c2[c] + b];
      int i0 = c3[c] + c2[b];
      if (!hay(f)) continue;
      movida[c2[c] + b] = Bits{};
      cada(f, [&](int z) {
        int a = casilla[z], i = i0 + a;
        Bits s = S2[i], n = y(vecinas<An>(S0[i]), s);
        if (!hay(menos(s, n))) return;
        S2[i] = n;
        apunta(tocara, a, b, c);
        maxT = turno + 1;
      });
    }
  }
};
