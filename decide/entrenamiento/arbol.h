// Imaginar antes de mover: búsqueda en árbol guiada por la red, como AlphaZero.
//
// Cada nodo es una situación imaginada. Las tres cazadoras se deciden una detrás de otra (tipos
// internos 1, 2 y 3), así que cada nodo tiene como mucho 7 hijos y no 343. La red solo se consulta
// cuando les toca a las tres o a la presa, no a medio decidir.
//
// Los valores que se guardan son GAM^turnos (ver valor_de_turnos): 1, cazada; casi 0, nunca. Ellas
// buscan el mayor y la presa el menor.
#pragma once
#include "cerebro.h"
// tipo: 0, mueve la presa (y luego ellas); 1 a 3, decide esa cazadora; 4, mueve la presa (y ellas
// descansan). Los nombres cortos salen en el código que enseña la página
struct Nodo {
  int pa, h0, ev;  // el padre y el primer hijo (-1, no hay); ev: su evaluación, con las políticas
  u8 cazadora[3], presa, tipo, n_hijos;
  u8 fin;          // 0, sigue; 1, cazada; 2, situación repetida
  u8 profundidad;  // turnos desde la raíz
  float prob;      // lo que la red prefería la jugada que lleva a él, de 0 a 1
  float suma, v;   // suma de los valores que han pasado por él; v: el que le dio la red
  int n;           // futuros que han pasado por él
};
// ESCALA: cuántos turnos de diferencia entre dos jugadas pesan 1 al elegir. EXPLORA: cuánto se
// miran las jugadas que prefiere la red aunque todavía no prometan (en AlphaZero, c_puct)
#ifdef AFINA
static float ESCALA = 5.f, EXPLORA = 1.3f;  // afina.cpp las va cambiando
#else
constexpr float ESCALA = 5.f, EXPLORA = 1.3f;
#endif
static bool GEMELA = false;  // con un cuerpo apagado, el tercero repite lo que hace el segundo
// Un número para cada situación, sin importar cuál de las tres está en cada sitio
static u32 clave(const u8* cazadora, int presa) {
  int a = cazadora[0], b = cazadora[1], c = cazadora[2];
  ordena_par(a, b);
  ordena_par(b, c);
  ordena_par(a, b);
  return (u32)a | (u32)b << 8 | (u32)c << 16 | (u32)presa << 24;
}
// Quien caza nunca necesita pasar dos veces por la misma situación: repetirla es no avanzar. Aquí
// se apuntan las que ya han ocurrido en la partida, en tres tablas hash, una por tipo de Estado.
// Se busca desde donde_empieza() hacia delante, hasta dar con la situación o con un VACIO.
// Sin constructor: en WebAssembly se repetiría en cada llamada
struct Historia {
  static constexpr u32 VACIO = ~0u;
  u32 tabla[3][512];
  int apuntadas[3];
  void limpia() {
    for (int tipo = 0; tipo < 3; tipo++) {
      apuntadas[tipo] = 0;
      for (int i = 0; i < 512; i++) tabla[tipo][i] = VACIO;
    }
  }
  static u32 donde_empieza(u32 clave) { return clave * 2654435769u >> 23; }  // de 0 a 511
  void mete(const Estado& s) {
    int tipo = s.tipo;
    if (apuntadas[tipo] > 380)
      return;  // con la tabla más llena se tardaría en buscar, y a tope no acabaría
    u32 esta = clave(s.cazadora, s.presa), i = donde_empieza(esta);
    while (tabla[tipo][i] != VACIO) {
      if (tabla[tipo][i] == esta) return;
      i = (i + 1) & 511;
    }
    tabla[tipo][i] = esta;
    apuntadas[tipo]++;
  }
  bool hay(int tipo, u32 esta) const {
    u32 i = donde_empieza(esta);
    while (tabla[tipo][i] != VACIO) {
      if (tabla[tipo][i] == esta) return true;
      i = (i + 1) & 511;
    }
    return false;
  }
};
constexpr float NUNCA = .0139f;  // GAM^120: lo más parecido a no cazarla jamás
template <int MAX_NODOS, int MAX_EVALUACIONES>
struct Arbol {
  const Historia* historia = nullptr;  // situaciones ya vistas; nullptr, se admiten repetidas
  Nodo a[MAX_NODOS];                   // la raíz es a[0]; los hijos de un nodo van seguidos
  // [evaluación][cuerpo][jugada]: probabilidades. Si mueve la presa, solo el cuerpo 0
  float politica[MAX_EVALUACIONES][3][7];
  int n_nodos, n_evaluaciones;
  // ¿Ha salido ya la situación del nodo y? En la partida o en este mismo futuro, 40 nodos atrás
  bool repite(int padre, const Nodo& y) const {
    if (!historia || y.fin) return false;
    u32 esta = clave(y.cazadora, y.presa);
    if (historia->hay(y.tipo == 4 ? 2 : y.tipo, esta)) return true;
    for (int k = padre, i = 0; k >= 0 && i < 40; k = a[k].pa, i++)
      if (a[k].tipo == y.tipo && clave(a[k].cazadora, a[k].presa) == esta) return true;
    return false;
  }
  Estado estado(const Nodo& x) const {
    Estado s;
    s.cazadora[0] = x.cazadora[0];
    s.cazadora[1] = x.cazadora[1];
    s.cazadora[2] = x.cazadora[2];
    s.presa = x.presa;
    s.tipo = x.tipo == 4 ? 2 : x.tipo == 0 ? 0 : 1;
    return s;
  }
  // Un árbol nuevo que empieza en s. s.tipo: 0, 1 o 2, como en Estado
  void reinicia(const Mundo& m, const Estado& s) {
    n_nodos = 1;
    n_evaluaciones = 0;
    Nodo& raiz = a[0];
    raiz = Nodo{};
    raiz.pa = -1;
    raiz.h0 = -1;
    raiz.ev = -1;
    for (int i = 0; i < 3; i++) raiz.cazadora[i] = s.cazadora[i];
    raiz.presa = s.presa;
    raiz.tipo = s.tipo == 2 ? 4 : s.tipo;
    raiz.fin = cazada(s);
  }
  // De preferencias a probabilidades que suman 1 (softmax)
  static void a_probabilidades(const float* preferencia, float* prob, int n) {
    float mayor = -1e9f, suma = 0;
    for (int i = 0; i < n; i++) mayor = fmaximo(mayor, preferencia[i]);
    for (int i = 0; i < n; i++) suma += prob[i] = expo(preferencia[i] - mayor);
    for (int i = 0; i < n; i++) prob[i] /= suma;
  }
  // Crea los hijos del nodo k; sus probabilidades ya están en politica[x.ev]. false: no caben más
  bool abre(const Mundo& m, int k) {
    Nodo& x = a[k];
    int quien = x.tipo >= 1 && x.tipo <= 3 ? x.tipo - 1 : 0;
    int desde = x.tipo >= 1 && x.tipo <= 3 ? x.cazadora[quien] : x.presa;
    int n = quien == 2 && x.tipo == 3 && GEMELA ? 1 : m.n_vecinos[desde];
    if (n_nodos + n > MAX_NODOS) return false;
    x.h0 = n_nodos;
    x.n_hijos = n;
    const float* prob = politica[x.ev][quien];
    for (int i = 0; i < n; i++) {
      Nodo& y = a[n_nodos + i];
      y = x;
      y.pa = k;
      y.h0 = -1;
      y.n_hijos = 0;
      y.n = 0;
      y.suma = 0;
      y.prob = prob[i];
      y.ev = -1;
      int destino = n == 1 && x.tipo == 3 && GEMELA ? x.cazadora[1] : m.vecinos[desde][i];
      if (n == 1) y.prob = 1;
      if (x.tipo == 0) {
        y.presa = destino;
        y.tipo = 1;
        y.profundidad = x.profundidad + 1;
        y.fin = destino == x.cazadora[0] || destino == x.cazadora[1] || destino == x.cazadora[2];
      } else if (x.tipo == 4) {
        y.presa = destino;
        y.tipo = 0;
        y.profundidad = x.profundidad + 1;
        y.fin = destino == x.cazadora[0] || destino == x.cazadora[1] || destino == x.cazadora[2];
      } else {
        y.cazadora[quien] = destino;
        y.tipo = x.tipo == 3 ? 4 : x.tipo + 1;
        if (x.tipo < 3) y.ev = x.ev;  // las políticas de las tres salen de la misma evaluación
        y.fin = destino == x.presa;
      }
      if ((y.tipo <= 1 || y.tipo == 4) && repite(k, y)) y.fin = 2;
    }
    n_nodos += n;
    return true;
  }
  // Pregunta a la red por el nodo k. evaluador(estado, politica) escribe las probabilidades y
  // devuelve los turnos que faltan. Devuelve el valor, o -1 si ya no caben más evaluaciones
  template <class Evaluador>
  float evalua(int k, Evaluador& evaluador) {
    Nodo& x = a[k];
    if (n_evaluaciones >= MAX_EVALUACIONES) return -1;
    x.ev = n_evaluaciones;
    float v = valor_de_turnos(evaluador(estado(x), politica[n_evaluaciones]));
    n_evaluaciones++;
    x.v = v;
    return v;
  }
  // Al practicar, mezcla las probabilidades de la raíz con algo de azar, para que pruebe jugadas
  // que no prefiere. parte: cuánto pesa el azar, de 0 a 1
  void ruido(const Mundo& m, Azar& azar, float parte) {
    Nodo& raiz = a[0];
    if (raiz.h0 < 0) return;
    int cuerpos = raiz.tipo >= 1 && raiz.tipo <= 3 ? 3 : 1;
    for (int i = 0; i < cuerpos; i++) {
      float suerte[7], suma = 0;  // a la cuarta: pocas jugadas se llevan casi todo
      for (int j = 0; j < 7; j++) {
        float u = azar.uniforme();
        u = u * u * u * u;
        suma += suerte[j] = u + 1e-3f;
      }
      int desde = cuerpos == 3 ? raiz.cazadora[i] : raiz.presa, n = m.n_vecinos[desde];
      suma = 0;
      for (int j = 0; j < n; j++) suma += suerte[j];
      for (int j = 0; j < n; j++)
        politica[raiz.ev][i][j] = (1 - parte) * politica[raiz.ev][i][j] + parte * suerte[j] / suma;
    }
    for (int j = 0; j < raiz.n_hijos; j++) a[raiz.h0 + j].prob = politica[raiz.ev][0][j];
  }
  // El hijo del nodo k por el que seguir: los turnos que gana o pierde respecto a la media, más un
  // premio a los que prefiere la red y se han mirado poco
  int elige(int k) const {
    const Nodo& x = a[k];
    bool ellas = x.tipo >= 1 && x.tipo <= 3;
    float explora = EXPLORA * raiz((float)x.n + 1);
    float media = fmaximo(x.n ? x.suma / x.n : x.v, 1e-6f);
    float a_turnos = 1 / (media * ESCALA * (1 - GAM));  // de diferencia de valor a turnos / ESCALA
    float mayor = -1e30f;
    int mejor = 0;
    const float sin_mirar = -.3f;
    for (int i = 0; i < x.n_hijos; i++) {
      const Nodo& y = a[x.h0 + i];
      float puntos = sin_mirar;
      if (y.n) {
        float valor = y.suma / y.n;
        if (!ellas) valor *= GAM;
        puntos = (valor - media) * a_turnos;
        if (!ellas) puntos = -puntos;
      }
      puntos += explora * y.prob / (1 + y.n);
      if (puntos > mayor) {
        mayor = puntos;
        mejor = i;
      }
    }
    return x.h0 + mejor;
  }
  // Lo que sigue se enseña en la página, tal cual: exporta.py copia lo que hay entre las marcas.
  // piensa(): imagina 'rato' futuros más, hasta FUTUROS. imagina(): un futuro. m, el mapa; red, lo
  // que evalúa una situación; k, un nodo; x, su contenido (ver Nodo); v, lo que vale. imagina()
  // devuelve el nodo en el que acaba el futuro, o -1 si no caben más
  // clang-format off
  //<ver busqueda
  static inline int FUTUROS = 1200;             // futuros por decisión
  template<class Red> bool piensa(const Mundo &m, Red &red, int rato) {
    while (rato-- > 0 && a[0].n < FUTUROS)
      if (imagina(m, red) < 0) return false;    // ya no caben más
    return true;
  }
  template<class Red> int imagina(const Mundo &m, Red &red) {
    int k = 0; float v;                         // v: 1 si la coge ya, casi 0 si nunca
    for (;;) {
      Nodo &x = a[k];
      if (x.fin) { v = x.fin == 2 ? NUNCA : 1; break; }    // cogida, o ya visto
      if (x.h0 < 0) {                           // hasta aquí no había llegado
        bool decide = x.tipo != 2 && x.tipo != 3;   // las tres mueven a la vez
        if (decide) v = x.ev < 0 ? evalua(k, red) : x.v;   // la red: cuánto queda
        if ((decide && v < 0) || !abre(m, k)) return -1;
        if (decide) break;
      }
      k = elige(k);                             // baja por lo que más promete
    }
    for (int i = k; i >= 0;) {                  // y lo cuenta hacia atrás
      Nodo &x = a[i]; x.n++; x.suma += v; i = x.pa;
      if (i >= 0 && (a[i].tipo == 0 || a[i].tipo == 4)) v *= GAM;   // un turno más
    }
    return k;
  }
  //ver>
  // clang-format on
  // El nombre con el que la llaman los programas de entrenar y de medir
  template <class Evaluador>
  int simula(const Mundo& m, Evaluador& evaluador) {
    return imagina(m, evaluador);
  }
  // Media de los valores que han pasado por el nodo k: GAM^(turnos que faltan desde él)
  float valor_medio(int k = 0) const { return a[k].n ? a[k].suma / a[k].n : a[k].v; }
  float turnos(int k = 0) const { return turnos_de_valor(valor_medio(k)); }
  // Lo que vale la raíz siguiendo la mejor jugada, sin el lastre de lo explorado
  float valor_mejor_jugada() const {
    int k = 0, cuerpos = a[0].tipo >= 1 && a[0].tipo <= 3 ? 3 : 1;
    for (int i = 0; i < cuerpos; i++) {
      int hijo = a[k].h0 >= 0 ? mas_visitado(k) : -1;
      if (hijo < 0 || a[hijo].n < 2) break;
      k = hijo;
    }
    float valor = valor_medio(k);
    if (k && cuerpos == 1) valor *= GAM;
    return valor;
  }
  // El hijo de k por el que han pasado más futuros: la jugada que se hace. -1 si no tiene hijos
  int mas_visitado(int k) const {
    const Nodo& x = a[k];
    int mejor = -1;
    for (int i = 0; i < x.n_hijos; i++) {
      const Nodo& y = a[x.h0 + i];
      if (mejor < 0 || y.n > a[mejor].n || (y.n == a[mejor].n && y.prob > a[mejor].prob))
        mejor = x.h0 + i;
    }
    return mejor;
  }
  // Política por visitas: qué parte de los futuros empieza con cada jugada. La de la presa, en
  // la fila 0; las de ellas, cada una en la suya, sumando las de sus compañeras
  void politica_por_visitas(float reparto[3][7]) const {
    for (int i = 0; i < 3; i++)
      for (int j = 0; j < 7; j++) reparto[i][j] = 0;
    const Nodo& raiz = a[0];
    if (raiz.h0 < 0) return;
    float total = 0;
    for (int i = 0; i < raiz.n_hijos; i++) total += a[raiz.h0 + i].n;
    if (total <= 0) return;
    for (int i = 0; i < raiz.n_hijos; i++) reparto[0][i] = a[raiz.h0 + i].n / total;
    if (!(raiz.tipo >= 1 && raiz.tipo <= 3)) return;
    float total_segunda = 0, total_tercera = 0;
    for (int i = 0; i < raiz.n_hijos; i++) {
      const Nodo& x = a[raiz.h0 + i];
      if (x.h0 >= 0)
        for (int j = 0; j < x.n_hijos; j++) {
          const Nodo& y = a[x.h0 + j];
          reparto[1][j] += y.n;
          total_segunda += y.n;
          if (y.h0 >= 0)
            for (int k = 0; k < y.n_hijos; k++) {
              reparto[2][k] += a[y.h0 + k].n;
              total_tercera += a[y.h0 + k].n;
            }
        }
    }
    for (int j = 0; j < 7; j++) {
      if (total_segunda > 0) reparto[1][j] /= total_segunda;
      if (total_tercera > 0) reparto[2][j] /= total_tercera;
    }
  }
  // Política mejorada: la que ya tenía la red, corregida por lo que la búsqueda ha descubierto
  // (turnos ganados o perdidos con cada jugada). Si todas valen igual, no cambia nada.
  // fuerza: cuánto pesa cada turno ganado o perdido
  void politica_mejorada(float mejorada[3][7], const float de_la_red[3][7], float fuerza) const {
    for (int i = 0; i < 3; i++)
      for (int j = 0; j < 7; j++) mejorada[i][j] = 0;
    int k = 0, cuerpos = a[0].tipo >= 1 && a[0].tipo <= 3 ? 3 : 1;
    for (int i = 0; i < cuerpos; i++) {
      const Nodo* x = k >= 0 ? &a[k] : nullptr;
      float preferencia[7];
      int n = 7;
      if (!x || x->h0 < 0 || x->n < 2) {  // apenas mirado: se queda la de la red
        for (int j = 0; j < 7; j++) mejorada[i][j] = de_la_red[i][j];
        k = -1;
        continue;
      }
      n = x->n_hijos;
      float media = fmaximo(x->suma / x->n, 1e-6f), a_turnos = 1 / (media * (1 - GAM));
      for (int j = 0; j < n; j++) {
        const Nodo& y = a[x->h0 + j];
        float ventaja = 0;  // turnos que gana quien mueve con esta jugada, entre -6 y 6
        if (y.n) {
          float valor = y.suma / y.n;
          if (cuerpos == 1) valor *= GAM;
          ventaja = (valor - media) * a_turnos;
          if (cuerpos == 1) ventaja = -ventaja;
          ventaja *= y.n / (y.n + 1.5f);
          ventaja = ventaja > 6 ? 6 : ventaja < -6 ? -6 : ventaja;
        }
        preferencia[j] = lnat(de_la_red[i][j] + 1e-6f) + fuerza * ventaja;
      }
      a_probabilidades(preferencia, mejorada[i], n);
      k = mas_visitado(k);
    }
  }
};
