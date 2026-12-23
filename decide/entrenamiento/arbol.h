#pragma once
#include "cerebro.h"
// Arbol de busqueda. Las tres cazadoras se deciden una detras de otra (tipos internos 1,2,3), asi cada nodo tiene como mucho 7 hijos.
struct Nodo {
  int pa, h0, ev;
  u8 h[3], p, tipo, nh, fin, prof;
  float P, suma, v;
  int n;
}; // tipo: 0 presa (luego ellas), 1..3 cazadora 1..3, 4 presa (ellas descansan). ev: indice de la evaluacion con sus politicas
#ifdef AFINA
static float ESCALA = 5.f, CP = 1.3f;
#else
constexpr float ESCALA = 5.f, CP = 1.3f;
#endif
static bool GEMELA = false; // con un cuerpo apagado, el tercero repite lo que hace el segundo
// Quien caza nunca necesita pasar dos veces por la misma situacion: repetirla es no avanzar. Aqui se apuntan las que ya han ocurrido
static u32 clave(const u8 *h, int p) {
  int a = h[0], b = h[1], c = h[2], q;
  if (a > b) q = a, a = b, b = q;
  if (b > c) q = b, b = c, c = q;
  if (a > b) q = a, a = b, b = q;
  return (u32)a | (u32)b << 8 | (u32)c << 16 | (u32)p << 24;
}
struct Historia {
  u32 t[3][512];
  int n[3]; // sin constructor: en WebAssembly se repetiria en cada llamada
  void limpia() {
    for (int k = 0; k < 3; k++) {
      n[k] = 0;
      for (int i = 0; i < 512; i++) t[k][i] = ~0u;
    }
  }
  static u32 sitio(u32 k) { return k * 2654435769u >> 23; }
  void mete(const Estado &s) {
    int k = s.tipo;
    if (n[k] > 380) return;
    u32 c = clave(s.h, s.p), i = sitio(c);
    while (t[k][i] != ~0u) {
      if (t[k][i] == c) return;
      i = (i + 1) & 511;
    }
    t[k][i] = c;
    n[k]++;
  }
  bool hay(int k, u32 c) const {
    u32 i = sitio(c);
    while (t[k][i] != ~0u) {
      if (t[k][i] == c) return true;
      i = (i + 1) & 511;
    }
    return false;
  }
};
constexpr float NUNCA = .0139f; // GAM^120: lo mas parecido a no cazarla jamas
template <int MAXN, int MAXE> struct Arbol {
  const Historia *his = nullptr;
  bool repite(int padre, const Nodo &y) const {
    if (!his || y.fin) return false;
    u32 c = clave(y.h, y.p);
    if (his->hay(y.tipo == 4 ? 2 : y.tipo, c)) return true;
    for (int k = padre, i = 0; k >= 0 && i < 40; k = a[k].pa, i++)
      if (a[k].tipo == y.tipo && clave(a[k].h, a[k].p) == c) return true;
    return false;
  }
  Nodo a[MAXN];
  float pol[MAXE][3][7];
  int nn, ne;
  Estado est(const Nodo &x) const {
    Estado s;
    s.h[0] = x.h[0];
    s.h[1] = x.h[1];
    s.h[2] = x.h[2];
    s.p = x.p;
    s.tipo = x.tipo == 4 ? 2 : x.tipo == 0 ? 0 : 1;
    return s;
  }
  void reinicia(const Mundo &m, const Estado &s) {
    nn = 1;
    ne = 0;
    Nodo &r = a[0];
    r = Nodo{};
    r.pa = -1;
    r.h0 = -1;
    r.ev = -1;
    for (int i = 0; i < 3; i++) r.h[i] = s.h[i];
    r.p = s.p;
    r.tipo = s.tipo == 2 ? 4 : s.tipo;
    r.fin = (s.p == s.h[0] || s.p == s.h[1] || s.p == s.h[2]);
  }
  static void blando(const float *l, float *o, int n) {
    float M = -1e9f, S = 0;
    for (int i = 0; i < n; i++) M = fmx(M, l[i]);
    for (int i = 0; i < n; i++) S += o[i] = expo(l[i] - M);
    for (int i = 0; i < n; i++) o[i] /= S;
  }
  // crea los hijos de x; la politica ya esta en pol[x.ev]
  bool abre(const Mundo &m, int k) {
    Nodo &x = a[k];
    int quien = x.tipo >= 1 && x.tipo <= 3 ? x.tipo - 1 : 0,
        de = x.tipo >= 1 && x.tipo <= 3 ? x.h[quien] : x.p,
        n = quien == 2 && x.tipo == 3 && GEMELA ? 1 : m.nv[de];
    if (nn + n > MAXN) return false;
    x.h0 = nn;
    x.nh = n;
    const float *P = pol[x.ev][quien];
    for (int i = 0; i < n; i++) {
      Nodo &y = a[nn + i];
      y = x;
      y.pa = k;
      y.h0 = -1;
      y.nh = 0;
      y.n = 0;
      y.suma = 0;
      y.P = P[i];
      y.ev = -1;
      int d = n == 1 && x.tipo == 3 && GEMELA ? x.h[1] : m.v[de][i];
      if (n == 1) y.P = 1;
      if (x.tipo == 0) {
        y.p = d;
        y.tipo = 1;
        y.prof = x.prof + 1;
        y.fin = d == x.h[0] || d == x.h[1] || d == x.h[2];
      } else if (x.tipo == 4) {
        y.p = d;
        y.tipo = 0;
        y.prof = x.prof + 1;
        y.fin = d == x.h[0] || d == x.h[1] || d == x.h[2];
      } else {
        y.h[quien] = d;
        y.tipo = x.tipo == 3 ? 4 : x.tipo + 1;
        if (x.tipo < 3) y.ev = x.ev;
        y.fin = d == x.p;
      }
      if ((y.tipo <= 1 || y.tipo == 4) && repite(k, y)) y.fin = 2;
    }
    nn += n;
    return true;
  }
  template <class Ev> float evalua(int k, Ev &ev) {
    Nodo &x = a[k];
    if (ne >= MAXE) return -1;
    x.ev = ne;
    float v = aW(ev(est(x), pol[ne]));
    ne++;
    x.v = v;
    return v;
  }
  void ruido(const Mundo &m, Azar &z, float eps) { // sobre las politicas de la raiz
    Nodo &r = a[0];
    if (r.h0 < 0) return;
    int q = r.tipo >= 1 && r.tipo <= 3 ? 3 : 1;
    for (int i = 0; i < q; i++) {
      float e[7], S = 0;
      for (int j = 0; j < 7; j++) {
        float u = z.u();
        u = u * u * u * u;
        S += e[j] = u + 1e-3f;
      }
      int de = q == 3 ? r.h[i] : r.p, n = m.nv[de];
      S = 0;
      for (int j = 0; j < n; j++) S += e[j];
      for (int j = 0; j < n; j++) pol[r.ev][i][j] = (1 - eps) * pol[r.ev][i][j] + eps * e[j] / S;
    }
    for (int j = 0; j < r.nh; j++) a[r.h0 + j].P = pol[r.ev][0][j];
  }
  int elige(int k) const {
    const Nodo &x = a[k];
    bool ella = x.tipo >= 1 && x.tipo <= 3;
    float c = CP * raiz((float)x.n + 1), base = fmx(x.n ? x.suma / x.n : x.v, 1e-6f),
          inv = 1 / (base * ESCALA * (1 - GAM));
    float M = -1e30f;
    int b = 0;
    float fpu = ella ? -.3f : -.3f;
    for (int i = 0; i < x.nh; i++) {
      const Nodo &y = a[x.h0 + i];
      float s = fpu;
      if (y.n) {
        float w = y.suma / y.n;
        if (!ella) w *= GAM;
        s = (w - base) * inv;
        if (!ella) s = -s;
      }
      s += c * y.P / (1 + y.n);
      if (s > M) {
        M = s;
        b = i;
      }
    }
    return x.h0 + b;
  }
  // ---- a la vista en la página, tal cual (exporta.py copia lo que hay entre estas marcas) ----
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
  template <class Red> int simula(const Mundo &m, Red &red) { return imagina(m, red); }
  // el valor guardado en un nodo es GAM^(turnos que faltan desde ese nodo)
  float peso(int k = 0) const { return a[k].n ? a[k].suma / a[k].n : a[k].v; }
  float valor(int k = 0) const { return deW(peso(k)); }
  // lo que vale la raiz siguiendo la mejor jugada, sin el lastre de lo explorado
  float mejor() const {
    int k = 0, q = a[0].tipo >= 1 && a[0].tipo <= 3 ? 3 : 1;
    for (int i = 0; i < q; i++) {
      int b = a[k].h0 >= 0 ? masvisto(k) : -1;
      if (b < 0 || a[b].n < 2) break;
      k = b;
    }
    float w = peso(k);
    if (k && q == 1) w *= GAM;
    return w;
  }
  int masvisto(int k) const {
    const Nodo &x = a[k];
    int b = -1;
    for (int i = 0; i < x.nh; i++) {
      const Nodo &y = a[x.h0 + i];
      if (b < 0 || y.n > a[b].n || (y.n == a[b].n && y.P > a[b].P)) b = x.h0 + i;
    }
    return b;
  }
  // politica por visitas: presa pi[0]; cazadoras pi[0..2] marginales
  void visitas(float pi[3][7]) const {
    for (int i = 0; i < 3; i++)
      for (int j = 0; j < 7; j++) pi[i][j] = 0;
    const Nodo &r = a[0];
    if (r.h0 < 0) return;
    float S = 0;
    for (int i = 0; i < r.nh; i++) S += a[r.h0 + i].n;
    if (S <= 0) return;
    for (int i = 0; i < r.nh; i++) pi[0][i] = a[r.h0 + i].n / S;
    if (!(r.tipo >= 1 && r.tipo <= 3)) return;
    float s2 = 0, s3 = 0;
    for (int i = 0; i < r.nh; i++) {
      const Nodo &x = a[r.h0 + i];
      if (x.h0 >= 0)
        for (int j = 0; j < x.nh; j++) {
          const Nodo &y = a[x.h0 + j];
          pi[1][j] += y.n;
          s2 += y.n;
          if (y.h0 >= 0)
            for (int q = 0; q < y.nh; q++) {
              pi[2][q] += a[y.h0 + q].n;
              s3 += a[y.h0 + q].n;
            }
        }
    }
    for (int j = 0; j < 7; j++) {
      if (s2 > 0) pi[1][j] /= s2;
      if (s3 > 0) pi[2][j] /= s3;
    }
  }
  // politica mejorada: la que ya tenia la red, corregida por lo que la busqueda ha descubierto (turnos ganados o perdidos con cada jugada). Si todas valen igual, no cambia nada
  void mejorada(float pi[3][7], const float pri[3][7], float beta) const {
    for (int i = 0; i < 3; i++)
      for (int j = 0; j < 7; j++) pi[i][j] = 0;
    int k = 0, q = a[0].tipo >= 1 && a[0].tipo <= 3 ? 3 : 1;
    for (int i = 0; i < q; i++) {
      const Nodo *x = k >= 0 ? &a[k] : nullptr;
      float l[7];
      int n = 7;
      if (!x || x->h0 < 0 || x->n < 2) {
        for (int j = 0; j < 7; j++) pi[i][j] = pri[i][j];
        k = -1;
        continue;
      }
      n = x->nh;
      float base = fmx(x->suma / x->n, 1e-6f), inv = 1 / (base * (1 - GAM));
      for (int j = 0; j < n; j++) {
        const Nodo &y = a[x->h0 + j];
        float ad = 0;
        if (y.n) {
          float w = y.suma / y.n;
          if (q == 1) w *= GAM;
          ad = (w - base) * inv;
          if (q == 1) ad = -ad;
          ad *= y.n / (y.n + 1.5f);
          ad = ad > 6 ? 6 : ad < -6 ? -6 : ad;
        }
        l[j] = lnat(pri[i][j] + 1e-6f) + beta * ad;
      }
      blando(l, pi[i], n);
      k = masvisto(k);
    }
  }
};
