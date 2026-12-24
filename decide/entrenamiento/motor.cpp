// Motor en el navegador: el mismo cerebro y el mismo árbol del entrenamiento, compilados a
// WebAssembly. La página llama a las funciones marcadas con EXPORTA, por su nombre.
//
// Lleva una partida: el mapa, la situación de ahora, lo que ya se ha visto y el árbol con los
// futuros imaginados, del que se conserva lo que sirve después de cada movimiento.
#include "arbol.h"
#define EXPORTA(nombre) extern "C" __attribute__((export_name(#nombre)))
// Con -DNATIVO se compila dentro de otro programa (suenos.cpp). En WebAssembly no hay biblioteca, y
// estas dos funciones las pide el compilador
#ifndef NATIVO
extern "C" void* memset(void* destino, int valor, unsigned long n) {
  u8* p = (u8*)destino;
  while (n--) *p++ = valor;
  return destino;
}
extern "C" void* memcpy(void* destino, const void* origen, unsigned long n) {
  u8* p = (u8*)destino;
  const u8* q = (const u8*)origen;
  while (n--) *p++ = *q++;
  return destino;
}
#endif
#ifndef NODOS
#  define NODOS 240000
#endif
constexpr int EVALUACIONES = NODOS / 7;
constexpr int HORIZONTE = 64;  // turnos hacia delante que se pueden dibujar
constexpr int MAX_TRAMOS = 24000, MAX_TOCADOS = 60000;
typedef Arbol<NODOS, EVALUACIONES> Busqueda;

// ---------- la partida ----------
static Red pesos_red;
static Mundo mapa;
static Traza traza;
static Base base;
// el árbol de ahora y otro al que se pasa lo que sirve al mover; se turnan
static Busqueda arbol_1, arbol_2, *arbol = &arbol_1, *otro_arbol = &arbol_2;
static bool lleno = false;  // no caben más nodos en el árbol
static Azar azar;
static Estado situacion;
static Historia ya_vistas;

// ---------- lo que se cambia con la página ----------
static u8 suelo[MAX_CELDAS];  // la página escribe aquí el mundo, 1 o 0 por celda
static int salida[64];
static float turnos_campo[MAX_SITIOS];
// el último futuro que ha seguido suenya(): [turno * 4], los sitios de las tres y el de la presa
// al acabar cada turno; el 0, la situación de la que sale
static u8 futuro[4 * (HORIZONTE + 2)];
// pasadas de la red y multiplicaciones que han costado
static double n_pasadas = 0, n_multiplicaciones = 0;
// [0, ellas; 1, la presa][turno][sitio][jugada]: qué parte de los futuros pasa por ahí
static float flujo[2][HORIZONTE][MAX_SITIOS][7];
struct Tramo {
  float parte;  // de los futuros, de 0 a 1
  u32 clave;    // quién << 24 | turno << 16 | desde << 8 | hasta
};
static Tramo lista_tramos[MAX_TRAMOS];

// Toda pasada de la red va por aquí: así las cuentas salen exactas
static float pasa_la_red(const Estado& s, Traza& t) {
  n_pasadas++;
  n_multiplicaciones += cuenta_multiplicaciones(mapa, s);
  return adelante(pesos_red, mapa, s, t, &base);
}
// Lo que el árbol pregunta en cada nodo: turnos que faltan y probabilidad de cada jugada
struct Evaluador {
  float operator()(const Estado& s, float politica[3][7]) {
    float turnos = pasa_la_red(s, traza);
    int cuerpos = s.tipo == 1 ? 3 : 1;
    for (int i = 0; i < cuerpos; i++)
      Busqueda::a_probabilidades(traza.preferencia[i], politica[i],
                                 mapa.n_vecinos[cuerpos == 3 ? s.cazadora[i] : s.presa]);
    return turnos;
  }
};
static Evaluador evaluador;

// ---------- direcciones de memoria que lee o escribe la página ----------
EXPORTA(pesos) float* pesos() {
  return (float*)&pesos_red;
}
EXPORTA(npesos) int npesos() {
  return NPAR;
}
EXPORTA(libre) u8* libre() {
  return suelo;
}
EXPORTA(sal) int* sal() {
  return salida;
}
EXPORTA(ids) short* ids() {
  return mapa.sitio_de;
}
EXPORTA(celdas) short* celdas() {
  return mapa.celda_de;
}
EXPORTA(dist) u8* dist() {
  return mapa.distancia[0];
}
EXPORTA(vecinos) u8* vecinos() {
  return mapa.vecinos[0];
}
EXPORTA(nvecinos) u8* nvecinos() {
  return mapa.n_vecinos;
}
EXPORTA(campo) float* campo() {
  return turnos_campo;
}
EXPORTA(camino) u8* camino() {
  return futuro;
}
EXPORTA(tramos) Tramo* tramos() {
  return lista_tramos;
}

// ---------- preparar la partida ----------
EXPORTA(semilla) void semilla(int numero) {
  azar.estado = (u64)(u32)numero * MEZCLA | 1;
  for (int i = 0; i < 20; i++) azar.crudo();
}
// Pone el mundo escrito en libre(). Devuelve cuántos sitios tiene; si no vale, 0, y sigue el que
// había
EXPORTA(mundo) int mundo(int ancho, int alto) {
  static Mundo nuevo;
  nuevo.ancho = ancho;
  nuevo.alto = alto;
  for (int i = 0; i < ancho * alto; i++) nuevo.libre[i] = suelo[i];
  if (!nuevo.cierra()) return 0;
  mapa = nuevo;
  prepara(pesos_red, mapa, base);
  return mapa.N;
}
// Olvida las situaciones ya vistas
EXPORTA(olvida) void olvida() {
  ya_vistas.limpia();
}
// Si queda un cuerpo apagado, el tercero repite lo que hace el segundo
EXPORTA(gemela) void gemela(int si) {
  GEMELA = si;
}
// Hay que llamarla después de escribir otros números en pesos()
EXPORTA(cambiapesos) void cambiapesos() {
  prepara(pesos_red, mapa, base);
}
// Coloca los cuerpos, en los sitios a, b, c y p, y empieza un árbol nuevo
EXPORTA(pon) void pon(int a, int b, int c, int p, int tipo) {
  situacion.cazadora[0] = a;
  situacion.cazadora[1] = b;
  situacion.cazadora[2] = c;
  situacion.presa = p;
  situacion.tipo = tipo;
  ya_vistas.mete(situacion);
  arbol_1.historia = arbol_2.historia = &ya_vistas;
  arbol->reinicia(mapa, situacion);
  lleno = false;
}

// ---------- imaginar ----------
EXPORTA(futuros) void futuros(int n) {
  Busqueda::FUTUROS = n;
}
// Imagina hasta n futuros más. Devuelve los que lleva el árbol
EXPORTA(piensa) int piensa(int n) {
  if (arbol->a[0].fin) return arbol->a[0].n;
  if (!arbol->piensa(mapa, evaluador, n)) lleno = true;
  return arbol->a[0].n;
}
// 0 si ya no caben más futuros en el árbol
EXPORTA(cabe) int cabe() {
  return !lleno;
}
EXPORTA(simulaciones) int simulaciones() {
  return arbol->a[0].n;
}
EXPORTA(evaluaciones) double evaluaciones() {
  return n_pasadas;
}
EXPORTA(operaciones) double operaciones() {
  return n_multiplicaciones;
}
// Turnos hacia delante a los que llega el futuro más largo
EXPORTA(profundidad) int profundidad() {
  int mayor = 0;
  for (int i = 0; i < arbol->n_nodos; i++)
    if (arbol->a[i].n) mayor = maximo(mayor, arbol->a[i].profundidad);
  return mayor;
}
// Turnos que calcula que faltan
EXPORTA(valor) float valor() {
  if (arbol->a[0].n == 0) arbol->simula(mapa, evaluador);
  return arbol->turnos();
}

// ---------- mover ----------
// Conserva la parte del árbol que sigue siendo verdad, la que cuelga del nodo k; el resto de
// futuros ha dejado de existir. La copia al otro árbol, nivel a nivel, y los intercambia
static void injerta(int k) {
  const Busqueda& viejo = *arbol;
  Busqueda& nuevo = *otro_arbol;
  nuevo.n_nodos = 1;
  nuevo.n_evaluaciones = 0;
  static int cola[NODOS], cola_viejo[NODOS];  // el mismo nodo, por su número en cada árbol
  int leidos = 0, puestos = 0;
  nuevo.a[0] = viejo.a[k];
  nuevo.a[0].pa = -1;
  cola[puestos] = 0;
  cola_viejo[puestos++] = k;
  int turnos_pasados = viejo.a[k].profundidad;
  nuevo.a[0].profundidad = 0;
  while (leidos < puestos) {
    int n = cola[leidos], v = cola_viejo[leidos++];
    Nodo& x = nuevo.a[n];
    if (x.ev >= 0) {
      int ev;
      // a medio decidir las tres, la evaluación es la del padre
      if (x.pa >= 0 && nuevo.a[x.pa].tipo >= 1 && nuevo.a[x.pa].tipo <= 2 &&
          viejo.a[v].ev == viejo.a[viejo.a[v].pa].ev)
        ev = nuevo.a[x.pa].ev;
      else {
        ev = nuevo.n_evaluaciones++;
        for (int i = 0; i < 3; i++)
          for (int j = 0; j < 7; j++)
            nuevo.politica[ev][i][j] = viejo.politica[viejo.a[v].ev][i][j];
      }
      x.ev = ev;
    }
    if (viejo.a[v].h0 >= 0) {
      x.h0 = nuevo.n_nodos;
      for (int i = 0; i < x.n_hijos; i++) {
        int hijo = nuevo.n_nodos++;
        nuevo.a[hijo] = viejo.a[viejo.a[v].h0 + i];
        nuevo.a[hijo].pa = n;
        nuevo.a[hijo].profundidad -= turnos_pasados;
        if (nuevo.a[hijo].n > 0 || nuevo.a[hijo].h0 >= 0) {
          cola[puestos] = hijo;
          cola_viejo[puestos++] = viejo.a[v].h0 + i;
        } else {
          nuevo.a[hijo].h0 = -1;
          if (nuevo.a[hijo].tipo <= 1 || nuevo.a[hijo].tipo == 4)
            nuevo.a[hijo].ev = -1;
          else {
            cola[puestos] = hijo;
            cola_viejo[puestos++] = viejo.a[v].h0 + i;
          }
        }
      }
    }
  }
  otro_arbol = arbol;
  arbol = &nuevo;
  lleno = false;
}
// La presa va al sitio p. Devuelve 1 si con eso la han cazado
EXPORTA(muevepresa) int muevepresa(int p) {
  int k = -1;
  const Nodo& raiz = arbol->a[0];
  if (raiz.h0 >= 0)
    for (int i = 0; i < raiz.n_hijos; i++)
      if (arbol->a[raiz.h0 + i].presa == p) k = raiz.h0 + i;
  situacion.presa = p;
  situacion.tipo = situacion.tipo == 0 ? 1 : 0;
  ya_vistas.mete(situacion);
  if (k >= 0 && arbol->a[k].n > 0 && arbol->a[k].fin != 2)
    injerta(k);
  else
    pon(situacion.cazadora[0], situacion.cazadora[1], situacion.cazadora[2], situacion.presa,
        situacion.tipo);
  return cazada(situacion);
}
// A qué sitio iría la presa si la llevara la red
EXPORTA(eligepresa) int eligepresa() {
  if (arbol->a[0].n < 1) arbol->simula(mapa, evaluador);  // sin futuros, lo que diga la red
  int mejor = arbol->mas_visitado(0);
  return mejor < 0 ? situacion.presa : arbol->a[mejor].presa;
}
// Mueve los tres cuerpos a la vez y deja sus sitios en salida[0..2]. Devuelve 1 si caza
EXPORTA(mueveellas) int mueveellas() {
  if (arbol->a[0].n < 1) arbol->simula(mapa, evaluador);
  int k = 0;  // el nodo por el que se va bajando; -1, el árbol ya no llega
  Estado nueva = situacion;
  for (int i = 0; i < 3; i++) {
    if (i == 2 && GEMELA) {
      nueva.cazadora[2] = nueva.cazadora[1];
      if (k >= 0) k = arbol->a[k].h0 >= 0 ? arbol->a[k].h0 : -1;
      break;
    }
    int hijo = k >= 0 && arbol->a[k].h0 >= 0 ? arbol->mas_visitado(k) : -1;
    if (hijo >= 0 && arbol->a[hijo].n == 0 && i > 0) hijo = -1;
    if (hijo < 0) {  // la jugada que prefiere la red
      const float* prob = arbol->politica[arbol->a[0].ev][i];
      int mejor = 0;
      for (int j = 1; j < mapa.n_vecinos[situacion.cazadora[i]]; j++)
        if (prob[j] > prob[mejor]) mejor = j;
      nueva.cazadora[i] = mapa.vecinos[situacion.cazadora[i]][mejor];
      k = -1;
    } else {
      nueva.cazadora[i] = arbol->a[hijo].cazadora[i];
      k = hijo;
    }
  }
  nueva.tipo = 2;
  situacion = nueva;
  for (int i = 0; i < 3; i++) salida[i] = nueva.cazadora[i];
  ya_vistas.mete(situacion);
  if (k > 0 && arbol->a[k].n > 0 && !arbol->a[k].fin && !cazada(situacion))
    injerta(k);
  else
    pon(situacion.cazadora[0], situacion.cazadora[1], situacion.cazadora[2], situacion.presa, 2);
  return cazada(situacion);
}

// ---------- lo que se dibuja ----------
// Tejido de la intuición: cuántos turnos aguantarías en cada casilla. Calcula una de cada
// 'cada', desde la número 'desde', para poder repartirlo en varias llamadas
EXPORTA(calculacampo) void calculacampo(int desde, int cada) {
  Estado s = situacion;
  if (s.tipo == 1) s.tipo = 0;
  for (int p = desde; p < mapa.N; p += cada) {
    s.presa = p;
    if (cazada(s)) {
      turnos_campo[p] = 0;
      continue;
    }
    turnos_campo[p] = pasa_la_red(s, traza);
  }
}
// jugadas de las tres que se comparan en cada paso de suenya()
#ifndef CANDI
#  define CANDI 6
#endif
static Traza traza_candidata;
// Un futuro hasta el final, en 'futuro': primero por donde va la búsqueda; donde ya no llega, la
// red juega por los dos bandos. Tampoco aquí se repite una situación.
//   max_turnos: lo más que puede durar; caben HORIZONTE + 1
//   temperatura, mayor que 0: cuanto más baja, más se repite la jugada preferida; cuanto más
//   alta, más variado
// Devuelve los turnos que dura; salida[0]=1 si acaba en captura; salida[1], los primeros turnos que
// ha buscado el árbol: de ahí en adelante es lo que la red supone
EXPORTA(suenya) int suenya(int max_turnos, float temperatura) {
  static Historia vistas;
  vistas = ya_vistas;
  Estado s = situacion;
  int n = 0, k = 0;  // turnos que lleva; nodo del árbol en el que está, o -1
  int buscados = 0;
  auto apunta = [&] {
    for (int i = 0; i < 3; i++) futuro[n * 4 + i] = s.cazadora[i];
    futuro[n * 4 + 3] = s.presa;
  };
  apunta();
  salida[0] = cazada(s);
  // una de las n jugadas, al azar según sus preferencias
  auto sortea = [&](const float* preferencia, int n, float temp) {
    float prob[7], templada[7];
    for (int i = 0; i < n; i++) templada[i] = preferencia[i] / temp;
    Busqueda::a_probabilidades(templada, prob, n);
    float resto = azar.uniforme();
    int i = 0;
    for (; i < n - 1; i++) {
      resto -= prob[i];
      if (resto < 0) break;
    }
    return i;
  };
  // jugada desde el nodo k del árbol si se ha mirado bastante; si no, por la intuición de la red.
  // Devuelve el sitio y deja en k el nodo siguiente
  auto juega = [&](int& k, int desde, const float* preferencia, float temp) {
    if (k >= 0) {
      const Nodo& x = arbol->a[k];
      if (x.h0 >= 0 && x.n_hijos == mapa.n_vecinos[desde] && x.n >= 10) {
        float por_visitas[7];
        for (int j = 0; j < x.n_hijos; j++)
          por_visitas[j] = lnat((float)arbol->a[x.h0 + j].n + .05f);
        int j = sortea(por_visitas, x.n_hijos, fmaximo(temp, .6f));
        k = x.h0 + j;
        return (int)mapa.vecinos[desde][j];
      }
    }
    k = -1;
    return (int)mapa.vecinos[desde][sortea(preferencia, mapa.n_vecinos[desde], temp)];
  };
  while (n < max_turnos && !cazada(s)) {
    pasa_la_red(s, traza);
    float temp = temperatura;
    const int k_antes = k;
    Estado e;
    if (s.tipo == 1) {
      // varias jugadas posibles de los tres cuerpos; gana la que la red valora mejor
      Estado mejor = s;
      float menos_turnos = 1e9f;
      int k_mejor = -1;
      u32 probadas[8];
      int n_probadas = 0;
      static float preferencia[3][7];
      for (int i = 0; i < 3; i++)
        for (int j = 0; j < 7; j++) preferencia[i][j] = traza.preferencia[i][j];
      for (int v = 0; v < CANDI * 3 && n_probadas < CANDI; v++, temp *= 1.12f) {
        e = s;
        k = k_antes;
        for (int i = 0; i < 3; i++) {
          if (i == 2 && GEMELA) {
            e.cazadora[2] = e.cazadora[1];
            if (k >= 0) k = arbol->a[k].h0;
            break;
          }
          e.cazadora[i] = juega(k, s.cazadora[i], preferencia[i], temp);
        }
        e.tipo = 2;
        u32 esta = clave(e.cazadora, e.presa);
        bool repetida = !cazada(e) && vistas.hay(2, esta);
        for (int i = 0; i < n_probadas; i++) repetida |= probadas[i] == esta;
        if (repetida) continue;
        probadas[n_probadas++] = esta;
        // con dos turnos de ventaja para las que siguen en el árbol
        float turnos = cazada(e)                       ? -1
                       : k >= 0 && arbol->a[k].n >= 10 ? arbol->turnos(k) - 2
                                                       : pasa_la_red(e, traza_candidata);
        if (turnos < menos_turnos) {
          menos_turnos = turnos;
          mejor = e;
          k_mejor = k;
        }
      }
      if (k_mejor < 0 && menos_turnos > 1e8f) {  // todas repetidas: se quedan quietas
        mejor = s;
        mejor.tipo = 2;
      }
      k = k_mejor;
      s = mejor;
      vistas.mete(s);
      apunta();
    } else {
      for (int v = 0; v < 6; v++, temp *= 1.3f) {  // hasta seis intentos de no repetir
        e = s;
        k = k_antes;
        e.presa = juega(k, s.presa, traza.preferencia[0], temp);
        e.tipo = s.tipo == 0 ? 1 : 0;
        if (!cazada(e) && !vistas.hay(e.tipo, clave(e.cazadora, e.presa))) break;
      }
      s = e;
      vistas.mete(s);
      n++;
      apunta();
      if (k >= 0) buscados = n;
    }
  }
  salida[0] = cazada(s);
  salida[1] = buscados;
  return n;
}
// Flujo de futuros del árbol: por cada paso imaginado de cada cuerpo, qué parte de los futuros
// pasa por él. Deja en tramos() los que llegan a parte_minima y devuelve cuántos son
EXPORTA(calculaflujo) int calculaflujo(float parte_minima) {
  static int tocados[MAX_TOCADOS];  // los casos de 'flujo' que no están a cero
  int n_tocados = 0;
  float total = fmaximo(1, arbol->a[0].n);
  auto suma = [&](int quien, int turno, int desde, int hasta, float parte) {
    if (turno >= HORIZONTE) return;
    int j = 0;
    for (; j < mapa.n_vecinos[desde]; j++)
      if (mapa.vecinos[desde][j] == hasta) break;
    if (j == mapa.n_vecinos[desde]) return;
    float& f = flujo[quien][turno][desde][j];
    if (f == 0 && n_tocados < MAX_TOCADOS)
      tocados[n_tocados++] = (quien * HORIZONTE + turno) * MAX_SITIOS * 8 + desde * 8 + j;
    f += parte;
  };
  for (int i = 1; i < arbol->n_nodos; i++) {
    const Nodo& x = arbol->a[i];
    if (!x.n) continue;
    const Nodo& padre = arbol->a[x.pa];
    float parte = x.n / total;
    if (padre.tipo == 0 || padre.tipo == 4)
      suma(1, x.profundidad - 1, padre.presa, x.presa, parte);
    else {
      int cual = padre.tipo - 1;
      suma(0, x.profundidad, padre.cazadora[cual], x.cazadora[cual], parte);
    }
  }
  int n = 0;
  for (int i = 0; i < n_tocados; i++) {
    int codigo = tocados[i], j = codigo & 7, desde = (codigo >> 3) % MAX_SITIOS;
    int quien_y_turno = (codigo >> 3) / MAX_SITIOS;
    int quien = quien_y_turno / HORIZONTE, turno = quien_y_turno % HORIZONTE;
    float& f = flujo[quien][turno][desde][j];
    if (f >= parte_minima && n < MAX_TRAMOS) {
      lista_tramos[n].parte = f;
      lista_tramos[n].clave =
          (u32)quien << 24 | (u32)turno << 16 | (u32)desde << 8 | mapa.vecinos[desde][j];
      n++;
    }
    f = 0;
  }
  return n;
}
