// Imaginar antes de mover, para las cazadoras que haya: la búsqueda de ../arbol.h en mundos
// grandes. Ahí está explicado lo que se llama igual.
//
// Las cazadoras se deciden de una de estas dos maneras:
//  - una detrás de otra (tipos internos 1 a n_cazadoras), como en ../arbol.h;
//  - o, si se pide con 'conjuntas', todas a la vez: se comparan las jugadas de todas que la red ve
//    más probables. Así los futuros se gastan en mirar más lejos y no en repartirse entre 7^6
//    maneras de empezar.
#pragma once
#include "redg.h"
// tipo: 0, mueve la presa (y luego ellas); 1 a n_cazadoras, decide esa cazadora; n_cazadoras + 1 y
// n_cazadoras + 2, mueve la presa (y ellas descansan uno o dos turnos)
struct NodoG {
  int pa, h0, ev;  // el padre y el primer hijo (-1, no hay); ev: su evaluación, con las políticas
  short cazadora[MAX_CAZADORAS];
  short presa;
  u8 tipo, n_hijos;
  u8 fin;             // 0, sigue; 1, cazada; 2, situación repetida
  short profundidad;  // turnos desde la raíz
  float prob;         // lo que la red prefería la jugada que lleva a él, de 0 a 1
  float suma, v;      // suma de los valores que han pasado por él; v: el que le dio la red
  int n;              // futuros que han pasado por él
  u32 clave;          // la de su situación, si se ha calculado
};
constexpr float EXPLORA_G = 1.3f;  // cuánto se miran las jugadas que prefiere la red
// Un número al azar por cada cuerpo en cada sitio. La clave de una situación es su suma: así es
// la misma aunque ellas se cambien el sitio
struct Claves {
  u32 cazadora[MAX_SITIOS_G], presa[MAX_SITIOS_G];
  Claves() {
    Azar azar;
    azar.estado = 0xD1B54A32D192ED03ull;
    for (int i = 0; i < 20; i++) azar.crudo();
    for (auto& x : cazadora) x = azar.crudo();
    for (auto& x : presa) x = azar.crudo();
  }
};
static const Claves CLAVES;
EN_LINEA u32 claveG(const short* cazadora, int presa, int n_cazadoras) {
  u32 suma = CLAVES.presa[presa];
  for (int i = 0; i < n_cazadoras; i++) suma += CLAVES.cazadora[cazadora[i]];
  return suma | 1;  // nunca 0, que en HistoriaG es un hueco libre
}
// Las situaciones que ya han ocurrido en la partida, en cuatro tablas hash, una por tipo de
// EstadoG. Se busca desde el hueco que dicen los 11 bits altos de la clave hacia delante; 0, libre
struct HistoriaG {
  u32 tabla[4][2048];
  void limpia() { __builtin_memset(tabla, 0, sizeof tabla); }
  void mete(const EstadoG& s, int n_cazadoras) {
    u32 esta = claveG(s.cazadora, s.presa, n_cazadoras), i = esta >> 21;
    // si no hay sitio en 1.500 huecos seguidos, pisa el siguiente
    for (int k = 0; k < 1500 && tabla[s.tipo][i]; k++, i = (i + 1) & 2047)
      if (tabla[s.tipo][i] == esta) return;
    tabla[s.tipo][i] = esta;
  }
  bool hay(int tipo, u32 esta) const {
    u32 i = esta >> 21;
    while (tabla[tipo][i]) {
      if (tabla[tipo][i] == esta) return true;
      i = (i + 1) & 2047;
    }
    return false;
  }
};
template <int MAX_NODOS, int MAX_EVALUACIONES>
struct ArbolG {
  int n_cazadoras = 3;
  bool conjuntas = true;  // comparar jugadas de todas a la vez, si ajustes.conjuntas lo pide
  Reloj reloj = CORTO;    // cuánto pesa un turno más, y cuántos son «nunca»
  float valor_de_turnos(float turnos) const { return expo(-reloj.menos_ln_gam * turnos); }
  float turnos_de_valor(float valor) const {
    return fminimo(-lnat(fmaximo(valor, 1e-9f)) / reloj.menos_ln_gam, reloj.max_turnos);
  }
  // Cuántos turnos de diferencia entre dos jugadas pesan 1 al elegir, si la situación vale
  // 'media'
  float escala(float media) const {
    return reloj.ancha > 0 ? reloj.ancha * raiz(turnos_de_valor(media) + 1) : reloj.escala;
  }
  // De ellas, no buscar la jugada que más les conviene: prever la que suelen hacer. Los futuros se
  // reparten entre las suyas según lo que la red cree probable, valgan lo que valgan. Se probó con
  // las presas de presa/, y se escapaban menos
#ifdef __wasm__
  static constexpr bool preve = false;  // la página no la usa
#else
  bool preve = false;
#endif
  const HistoriaG* historia = nullptr;  // situaciones ya vistas; nullptr, se admiten repetidas
  NodoG a[MAX_NODOS];                   // la raíz es a[0]; los hijos de un nodo van seguidos
  // [evaluación][cuerpo][jugada]: probabilidades. Si mueve la presa, solo el cuerpo 0
  float politica[MAX_EVALUACIONES][MAX_CAZADORAS][7];
  int n_nodos, n_evaluaciones;
  // ¿Ha salido ya la situación del nodo y? En la partida o en este mismo futuro, 40 nodos atrás
  bool repite(int padre, NodoG& y) const {
    if (!historia || y.fin) return false;
    u32 esta = claveG(y.cazadora, y.presa, n_cazadoras);
    y.clave = esta;
    if (historia->hay(y.tipo > n_cazadoras ? y.tipo - n_cazadoras + 1 : y.tipo, esta)) return true;
    for (int k = padre, i = 0; k >= 0 && i < 40; k = a[k].pa, i++)
      if (a[k].tipo == y.tipo && a[k].clave == esta) return true;
    return false;
  }
  EstadoG estado(const NodoG& x) const {
    EstadoG s;
    for (int i = 0; i < n_cazadoras; i++) s.cazadora[i] = x.cazadora[i];
    s.presa = x.presa;
    s.tipo = x.tipo > n_cazadoras ? x.tipo - n_cazadoras + 1 : x.tipo == 0 ? 0 : 1;
    return s;
  }
  // Un árbol nuevo que empieza en s. s.tipo: de 0 a 3, como en EstadoG
  void reinicia(const EstadoG& s) {
    n_nodos = 1;
    n_evaluaciones = 0;
    NodoG& raiz = a[0];
    raiz = NodoG{};
    raiz.pa = raiz.h0 = raiz.ev = -1;
    for (int i = 0; i < n_cazadoras; i++) raiz.cazadora[i] = s.cazadora[i];
    raiz.presa = s.presa;
    raiz.tipo = s.tipo >= 2 ? n_cazadoras + s.tipo - 1 : s.tipo;
    raiz.fin = cazada(s, n_cazadoras);
    raiz.clave = claveG(raiz.cazadora, raiz.presa, n_cazadoras);
  }
  // De preferencias a probabilidades que suman 1 (softmax)
  static void a_probabilidades(const float* preferencia, float* prob, int n) {
    float mayor = -1e9f, suma = 0;
    for (int i = 0; i < n; i++) mayor = fmaximo(mayor, preferencia[i]);
    for (int i = 0; i < n; i++) suma += prob[i] = expo(preferencia[i] - mayor);
    for (int i = 0; i < n; i++) prob[i] /= suma;
  }

  // ---------- abrir un nodo ----------
  // Una jugada de todas a la vez: su probabilidad y qué vecino elige cada una. En los bucles, e es
  // una de una lista
  struct Conjunta {
    float prob;
    u8 jugada[MAX_CAZADORAS];
  };
  // Crea como hijos del nodo k las 'cuantas' jugadas conjuntas más probables, 96 como mucho, si la
  // probabilidad de una conjunta es el producto de las de cada cazadora. Se hace añadiendo una
  // cazadora cada vez y quedándose con las mejores
  bool abre_conjuntas(const MundoG& m, int k, int cuantas) {
    NodoG& x = a[k];
    // las mejores hasta la cazadora anterior y hasta esta, de más a menos probable; se turnan
    static thread_local Conjunta mejores[2][96];
    int n = 1, van = 0;  // cuántas hay en mejores[van]
    mejores[0][0] = Conjunta{1, {}};
    for (int i = 0; i < n_cazadoras; i++) {
      const float* prob = politica[x.ev][i];
      int orden[7], jugadas = m.n_vecinos[x.cazadora[i]], n_nuevas = 0;
      for (int j = 0; j < jugadas; j++) {  // sus jugadas, de más a menos probable
        int puesto = j;
        while (puesto > 0 && prob[orden[puesto - 1]] < prob[j]) {
          orden[puesto] = orden[puesto - 1];
          puesto--;
        }
        orden[puesto] = j;
      }
      for (int e = 0; e < n; e++)
        for (int j = 0; j < jugadas; j++) {
          float p = mejores[van][e].prob * prob[orden[j]];
          // las que siguen son aún menos probables
          if (n_nuevas == cuantas && p <= mejores[!van][n_nuevas - 1].prob) break;
          int puesto = n_nuevas < cuantas ? n_nuevas++ : n_nuevas - 1;
          while (puesto > 0 && mejores[!van][puesto - 1].prob < p) {
            mejores[!van][puesto] = mejores[!van][puesto - 1];
            puesto--;
          }
          mejores[!van][puesto] = mejores[van][e];
          mejores[!van][puesto].prob = p;
          mejores[!van][puesto].jugada[i] = orden[j];
        }
      van = !van;
      n = n_nuevas;
    }
    return pon_conjuntas(m, k, mejores[van], n);
  }
  // Crea como hijos del nodo k esas n jugadas conjuntas. false: no caben más
  bool pon_conjuntas(const MundoG& m, int k, const Conjunta* lista, int n) {
    NodoG& x = a[k];
    if (n_nodos + n > MAX_NODOS) return false;
    float suma = 1e-12f;
    for (int e = 0; e < n; e++) suma += lista[e].prob;
    x.h0 = n_nodos;
    x.n_hijos = n;
    for (int e = 0; e < n; e++) {
      NodoG& y = a[n_nodos + e];
      y = x;
      y.pa = k;
      y.h0 = -1;
      y.n_hijos = 0;
      y.n = 0;
      y.suma = 0;
      y.prob = lista[e].prob / suma;
      y.ev = -1;
      y.fin = 0;
      for (int i = 0; i < n_cazadoras; i++) {
        y.cazadora[i] = m.vecinos[x.cazadora[i]][lista[e].jugada[i]];
        y.fin |= y.cazadora[i] == x.presa;
      }
      y.tipo = VEL == 1 ? 0 : n_cazadoras + VEL - 1;
      if (repite(k, y)) y.fin = 2;
    }
    n_nodos += n;
    return true;
  }
  // Crea los hijos del nodo k; sus probabilidades ya están en politica[x.ev]. false: no caben más
  bool abre(const MundoG& m, int k) {
    NodoG& x = a[k];
    if (x.tipo == 1 && ajustes.conjuntas && conjuntas)
      return abre_conjuntas(m, k, k ? ajustes.conjuntas : ajustes.conjuntas_raiz);
    bool ellas = x.tipo >= 1 && x.tipo <= n_cazadoras;
    int quien = ellas ? x.tipo - 1 : 0, desde = ellas ? x.cazadora[quien] : x.presa;
    int n = m.n_vecinos[desde], unica = -1;  // unica: la única jugada que se mira; -1, todas
    const float* prob = politica[x.ev][quien];
    if (ellas && ajustes.activas < n_cazadoras) {
      // solo piensan las más cercanas; las demás van por lo que prefiere la red
      int dist = m.distancia[desde][x.presa], antes = 0;  // antes: cuántas hay más cerca
      for (int i = 0; i < n_cazadoras; i++)
        if (i != quien)
          antes += m.distancia[x.cazadora[i]][x.presa] < dist ||
                   (m.distancia[x.cazadora[i]][x.presa] == dist && i < quien);
      if (antes >= ajustes.activas) {
        unica = 0;
        for (int i = 1; i < n; i++)
          if (prob[i] > prob[unica]) unica = i;
        n = 1;
      }
    }
    if (n_nodos + n > MAX_NODOS) return false;
    x.h0 = n_nodos;
    x.n_hijos = n;
    for (int i = 0; i < n; i++) {
      NodoG& y = a[n_nodos + i];
      int j = unica >= 0 ? unica : i, destino = m.vecinos[desde][j];
      y = x;
      y.pa = k;
      y.h0 = -1;
      y.n_hijos = 0;
      y.n = 0;
      y.suma = 0;
      y.prob = n == 1 ? 1 : prob[j];
      y.ev = -1;
      if (!ellas) {
        y.presa = destino;
        y.tipo = x.tipo == 0 ? 1 : x.tipo == n_cazadoras + 1 ? 0 : n_cazadoras + 1;
        y.profundidad = x.profundidad + 1;
        y.fin = 0;
        for (int c = 0; c < n_cazadoras; c++) y.fin |= destino == x.cazadora[c];
      } else {
        y.cazadora[quien] = destino;
        y.tipo = x.tipo < n_cazadoras ? x.tipo + 1 : VEL == 1 ? 0 : n_cazadoras + VEL - 1;
        if (x.tipo < n_cazadoras) y.ev = x.ev;  // las políticas de todas salen de la misma
        y.fin = destino == x.presa;
      }
      if ((y.tipo <= 1 || y.tipo > n_cazadoras) && repite(k, y)) y.fin = 2;
    }
    n_nodos += n;
    return true;
  }

  // ---------- imaginar ----------
  // Pregunta a la red por el nodo k. evaluador(estado, politica) escribe las probabilidades y
  // devuelve los turnos que faltan. Devuelve el valor, o -1 si ya no caben más evaluaciones
  template <class Evaluador>
  float evalua(int k, Evaluador& evaluador) {
    NodoG& x = a[k];
    if (n_evaluaciones >= MAX_EVALUACIONES) return -1;
    x.ev = n_evaluaciones;
    float v = valor_de_turnos(evaluador(estado(x), politica[n_evaluaciones]));
    n_evaluaciones++;
    x.v = v;
    return v;
  }
  // El hijo del nodo k por el que seguir: los turnos que gana o pierde respecto a la media, más un
  // premio a los que prefiere la red y se han mirado poco
  int elige(int k) const {
    const NodoG& x = a[k];
    bool ellas = x.tipo >= 1 && x.tipo <= n_cazadoras;
    float explora = EXPLORA_G * raiz((float)x.n + 1);
    float media = fmaximo(x.n ? x.suma / x.n : x.v, 1e-6f);
    float a_turnos = 1 / (media * escala(media) * (1 - reloj.gam));  // de valor a turnos / escala
    float mayor = -1e30f;
    int mejor = 0;
    if (preve && ellas) {
      for (int i = 0; i < x.n_hijos; i++) {
        const NodoG& y = a[x.h0 + i];
        float puntos = y.prob / (1 + y.n);
        if (puntos > mayor) {
          mayor = puntos;
          mejor = i;
        }
      }
      return x.h0 + mejor;
    }
    for (int i = 0; i < x.n_hijos; i++) {
      const NodoG& y = a[x.h0 + i];
      float puntos = -.3f;  // si no se ha mirado
      if (y.n) {
        float valor = y.suma / y.n;
        if (!ellas) valor *= reloj.gam;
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
  // Un futuro más. Devuelve el nodo en el que acaba, o -1 si no caben más
  template <class Evaluador>
  int simula(const MundoG& m, Evaluador& evaluador) {
    int k = 0;
    float v;  // 1 si la coge ya, casi 0 si nunca
    for (;;) {
      NodoG& x = a[k];
      if (x.fin) {
        v = x.fin == 2 ? reloj.nunca : 1;
        break;
      }
      if (x.h0 < 0) {                                       // hasta aquí no había llegado
        bool decide = x.tipo <= 1 || x.tipo > n_cazadoras;  // falso, a medio decidir ellas
        if (decide) v = x.ev < 0 ? evalua(k, evaluador) : x.v;
        if ((decide && v < 0) || !abre(m, k)) return -1;
        if (decide) break;
      }
      k = elige(k);
    }
    for (int i = k; i >= 0;) {  // y lo cuenta hacia atrás
      NodoG& x = a[i];
      x.n++;
      x.suma += v;
      i = x.pa;
      if (i >= 0 && (a[i].tipo == 0 || a[i].tipo > n_cazadoras)) v *= reloj.gam;  // un turno más
    }
    return k;
  }

  // ---------- lo que se saca del árbol ----------
  // Media de los valores que han pasado por el nodo k: gam^(turnos que faltan desde él)
  float valor_medio(int k = 0) const { return a[k].n ? a[k].suma / a[k].n : a[k].v; }
  float turnos(int k = 0) const { return turnos_de_valor(valor_medio(k)); }
  // El hijo de k por el que han pasado más futuros: la jugada que se hace. -1 si no tiene hijos
  int mas_visitado(int k) const {
    const NodoG& x = a[k];
    int mejor = -1;
    for (int i = 0; i < x.n_hijos; i++) {
      const NodoG& y = a[x.h0 + i];
      if (mejor < 0 || y.n > a[mejor].n || (y.n == a[mejor].n && y.prob > a[mejor].prob))
        mejor = x.h0 + i;
    }
    return mejor;
  }

  // ---------- para entrenar ----------
  // Mezcla las probabilidades de la raíz con algo de azar, para que pruebe también jugadas que no
  // prefiere. parte: cuánto pesa el azar, de 0 a 1
  void ruido(const MundoG& m, Azar& azar, float parte) {
    NodoG& raiz = a[0];
    if (raiz.h0 < 0) return;
    int cuerpos = raiz.tipo >= 1 && raiz.tipo <= n_cazadoras ? n_cazadoras : 1;
    for (int i = 0; i < cuerpos; i++) {
      float suerte[7], suma = 0;  // a la cuarta: pocas jugadas se llevan casi todo
      int n = m.n_vecinos[cuerpos > 1 ? raiz.cazadora[i] : raiz.presa];
      for (int j = 0; j < n; j++) {
        float u = azar.uniforme();
        u = u * u * u * u;
        suma += suerte[j] = u + 1e-3f;
      }
      for (int j = 0; j < n; j++)
        politica[raiz.ev][i][j] = (1 - parte) * politica[raiz.ev][i][j] + parte * suerte[j] / suma;
    }
    for (int j = 0; j < raiz.n_hijos; j++) a[raiz.h0 + j].prob = politica[raiz.ev][0][j];
  }
  // Las jugadas conjuntas de la raíz, al practicar. Aquí, prob: cuántas veces ha salido cada una
  Conjunta sorteadas[96];
  int n_sorteadas = 0;
  // Cambia los hijos de la raíz por jugadas conjuntas sorteadas, 'veces' como mucho: cada cazadora
  // saca la suya según lo que prefiere la red, mezclado con algo de azar (parte: cuánto pesa, de
  // 0 a 1). La probabilidad de cada hijo es la parte de los sorteos en que ha salido. Al
  // compararlos se corrigen las preferencias de todas a la vez
  void sortea(const MundoG& m, Azar& azar, int veces, float parte) {
    NodoG& raiz = a[0];
    if (parte > 0)
      for (int i = 0; i < n_cazadoras; i++) {
        float suerte[7], suma = 0;
        int n = m.n_vecinos[raiz.cazadora[i]];
        for (int j = 0; j < n; j++) {
          float u = azar.uniforme();
          u = u * u * u * u;
          suma += suerte[j] = u + 1e-3f;
        }
        for (int j = 0; j < n; j++)
          politica[raiz.ev][i][j] =
              (1 - parte) * politica[raiz.ev][i][j] + parte * suerte[j] / suma;
      }
    n_sorteadas = 0;
    for (int vez = 0; vez < veces; vez++) {
      Conjunta nueva;
      nueva.prob = 1;
      for (int i = 0; i < MAX_CAZADORAS; i++) nueva.jugada[i] = 0;
      for (int i = 0; i < n_cazadoras; i++) {
        float resto = azar.uniforme();
        int j = 0, n = m.n_vecinos[raiz.cazadora[i]];
        for (; j < n - 1; j++) {
          resto -= politica[raiz.ev][i][j];
          if (resto < 0) break;
        }
        nueva.jugada[i] = j;
      }
      int donde = 0;  // si ya había salido, dónde está
      for (; donde < n_sorteadas; donde++) {
        bool iguales = true;
        for (int i = 0; i < n_cazadoras; i++)
          iguales &= sorteadas[donde].jugada[i] == nueva.jugada[i];
        if (iguales) break;
      }
      if (donde < n_sorteadas)
        sorteadas[donde].prob += 1;
      else
        sorteadas[n_sorteadas++] = nueva;
    }
    n_nodos = 1;
    raiz.h0 = -1;
    raiz.n_hijos = 0;
    raiz.n = 1;
    raiz.suma = raiz.v;
    pon_conjuntas(m, 0, sorteadas, n_sorteadas);
  }
  // Lo de politica_mejorada(), si la raíz se abrió con sortea(): la política de cada cazadora
  // sale de sumar las conjuntas en que hace cada jugada
  void politica_mejorada_conjuntas(const MundoG& m, float* mejorada, float* confianza,
                                   float fuerza) const {
    const NodoG& x = a[0];
    float preferencia[96], peso[96], media = fmaximo(x.suma / x.n, 1e-6f);
    float a_turnos = 1 / (media * escala(media) * .2f * (1 - reloj.gam)), mayor = -1e9f, suma = 0;
    for (int e = 0; e < n_sorteadas; e++) {
      const NodoG& y = a[x.h0 + e];
      float ventaja = 0;
      if (y.n) {
        ventaja = (y.suma / y.n - media) * a_turnos * y.n / (y.n + 1.5f);
        ventaja = ventaja > 6 ? 6 : ventaja < -6 ? -6 : ventaja;
      }
      preferencia[e] = lnat(sorteadas[e].prob) + fuerza * ventaja;
      mayor = fmaximo(mayor, preferencia[e]);
    }
    for (int e = 0; e < n_sorteadas; e++) suma += peso[e] = expo(preferencia[e] - mayor);
    for (int i = 0; i < n_cazadoras; i++) {
      for (int j = 0; j < 7; j++) mejorada[i * 7 + j] = 0;
      for (int e = 0; e < n_sorteadas; e++)
        mejorada[i * 7 + sorteadas[e].jugada[i]] += peso[e] / suma;
      confianza[i] = fminimo(1, x.n / (3.f * n_sorteadas));
    }
  }
  // Lo que vale la raíz siguiendo la mejor jugada, sin el lastre de lo explorado
  float valor_mejor_jugada() const {
    int k = 0, cuerpos = a[0].tipo >= 1 && a[0].tipo <= n_cazadoras ? n_cazadoras : 1;
    for (int i = 0; i < (conjuntas ? 1 : cuerpos); i++) {
      int hijo = a[k].h0 >= 0 ? mas_visitado(k) : -1;
      if (hijo < 0 || a[hijo].n < 2) break;
      k = hijo;
    }
    float valor = valor_medio(k);
    if (k && cuerpos == 1) valor *= reloj.gam;
    return valor;
  }
  // Política mejorada: la que ya tenía la red, corregida por lo que la búsqueda ha descubierto
  // (turnos ganados o perdidos con cada jugada). [cuerpo * 7 + jugada]. confianza: cuánto se ha
  // mirado cada cuerpo, de 0 a 1. fuerza: cuánto pesa lo ganado o perdido
  void politica_mejorada(float* mejorada, float* confianza, const float de_la_red[MAX_CAZADORAS][7],
                         float fuerza) const {
    int k = 0, cuerpos = a[0].tipo >= 1 && a[0].tipo <= n_cazadoras ? n_cazadoras : 1;
    for (int i = 0; i < cuerpos; i++) {
      for (int j = 0; j < 7; j++) mejorada[i * 7 + j] = 0;
      confianza[i] = 0;
      if (k < 0 || a[k].h0 < 0 || a[k].n < 4) {  // apenas mirado: de esta no se aprende
        k = -1;
        continue;
      }
      const NodoG& x = a[k];
      confianza[i] = fminimo(1, x.n / 24.f);
      float preferencia[7], media = fmaximo(x.suma / x.n, 1e-6f),
                            a_turnos = 1 / (media * escala(media) * .2f * (1 - reloj.gam));
      for (int j = 0; j < x.n_hijos; j++) {
        const NodoG& y = a[x.h0 + j];
        // lo que gana quien mueve con esta jugada, en quintos de la escala, entre -6 y 6
        float ventaja = 0;
        if (y.n) {
          float valor = y.suma / y.n;
          if (cuerpos == 1) valor *= reloj.gam;
          ventaja = (valor - media) * a_turnos;
          if (cuerpos == 1) ventaja = -ventaja;
          ventaja *= y.n / (y.n + 1.5f);
          ventaja = ventaja > 6 ? 6 : ventaja < -6 ? -6 : ventaja;
        }
        preferencia[j] = lnat(de_la_red[i][j] + 1e-6f) + fuerza * ventaja;
      }
      a_probabilidades(preferencia, mejorada + i * 7, x.n_hijos);
      k = mas_visitado(k);
    }
  }
};
