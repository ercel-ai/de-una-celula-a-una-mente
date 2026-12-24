#pragma once
#include "redg.h"
// La búsqueda de arbol.h para las cazadoras que haya. Se deciden una detrás de otra (tipos internos 1..K).
struct NodoG {
  int pa, h0, ev;
  short h[KM];
  short p;
  u8 tipo, nh, fin;
  short prof;
  float P, suma, v;
  int n;
  u32 cl;
}; // tipo: 0 presa (luego ellas), 1..K cazadoras, K+1 y K+2 presa (ellas descansan)
constexpr float CP = 1.3f;
struct Claves { // una situación es la misma aunque ellas se cambien el sitio: se suman
  u32 h[GN], p[GN];
  Claves() {
    Azar z;
    z.s = 0xD1B54A32D192ED03ull;
    for (int i = 0; i < 20; i++) z.n();
    for (auto &x : h) x = z.n();
    for (auto &x : p) x = z.n();
  }
};
static const Claves CL;
SIEMPRE u32 claveG(const short *h, int p, int KK) {
  u32 c = CL.p[p];
  for (int i = 0; i < KK; i++) c += CL.h[h[i]];
  return c | 1;
}
struct HistoriaG {
  u32 t[4][2048];
  void limpia() { __builtin_memset(t, 0, sizeof t); }
  void mete(const EstadoG &s, int KK) {
    u32 c = claveG(s.h, s.p, KK), i = c >> 21;
    for (int k = 0; k < 1500 && t[s.tipo][i]; k++, i = (i + 1) & 2047)
      if (t[s.tipo][i] == c) return;
    t[s.tipo][i] = c;
  }
  bool hay(int k, u32 c) const {
    u32 i = c >> 21;
    while (t[k][i]) {
      if (t[k][i] == c) return true;
      i = (i + 1) & 2047;
    }
    return false;
  }
};
template <int MAXN, int MAXE> struct ArbolG {
  int KK = 3;
  Reloj rl = CORTO; // cuánto pesa un turno más, y cuántos son «nunca»
  float peso1(float T) const { return expo(-rl.lg * T); }
  float turnos(float w) const { return fmn(-lnat(fmx(w, 1e-9f)) / rl.lg, rl.tmax); }
  const HistoriaG *his = nullptr;
  NodoG a[MAXN];
  float pol[MAXE][KM][7];
  int nn, ne;
  bool repite(int padre, NodoG &y) const {
    if (!his || y.fin) return false;
    u32 c = claveG(y.h, y.p, KK);
    y.cl = c;
    if (his->hay(y.tipo > KK ? y.tipo - KK + 1 : y.tipo, c)) return true;
    for (int k = padre, i = 0; k >= 0 && i < 40; k = a[k].pa, i++)
      if (a[k].tipo == y.tipo && a[k].cl == c) return true;
    return false;
  }
  EstadoG est(const NodoG &x) const {
    EstadoG s;
    for (int i = 0; i < KK; i++) s.h[i] = x.h[i];
    s.p = x.p;
    s.tipo = x.tipo > KK ? x.tipo - KK + 1 : x.tipo == 0 ? 0 : 1;
    return s;
  }
  void reinicia(const EstadoG &s) {
    nn = 1;
    ne = 0;
    NodoG &r = a[0];
    r = NodoG{};
    r.pa = r.h0 = r.ev = -1;
    for (int i = 0; i < KK; i++) r.h[i] = s.h[i];
    r.p = s.p;
    r.tipo = s.tipo >= 2 ? KK + s.tipo - 1 : s.tipo;
    r.fin = cogida(s, KK);
    r.cl = claveG(r.h, r.p, KK);
  }
  static void blando(const float *l, float *o, int n) {
    float M = -1e9f, S = 0;
    for (int i = 0; i < n; i++) M = fmx(M, l[i]);
    for (int i = 0; i < n; i++) S += o[i] = expo(l[i] - M);
    for (int i = 0; i < n; i++) o[i] /= S;
  }
  bool abre(const MundoG &m, int k) {
    NodoG &x = a[k];
    bool ella = x.tipo >= 1 && x.tipo <= KK;
    int quien = ella ? x.tipo - 1 : 0, de = ella ? x.h[quien] : x.p, n = m.nv[de], solo = -1;
    const float *P = pol[x.ev][quien];
    if (ella && AJ.activas < KK) { // solo piensan las más cercanas; las demás van por lo que prefieren
      int d = m.D[de][x.p], antes = 0;
      for (int i = 0; i < KK; i++)
        if (i != quien) antes += m.D[x.h[i]][x.p] < d || (m.D[x.h[i]][x.p] == d && i < quien);
      if (antes >= AJ.activas) {
        solo = 0;
        for (int i = 1; i < n; i++)
          if (P[i] > P[solo]) solo = i;
        n = 1;
      }
    }
    if (nn + n > MAXN) return false;
    x.h0 = nn;
    x.nh = n;
    for (int i = 0; i < n; i++) {
      NodoG &y = a[nn + i];
      int j = solo >= 0 ? solo : i, d = m.v[de][j];
      y = x;
      y.pa = k;
      y.h0 = -1;
      y.nh = 0;
      y.n = 0;
      y.suma = 0;
      y.P = n == 1 ? 1 : P[j];
      y.ev = -1;
      if (!ella) {
        y.p = d;
        y.tipo = x.tipo == 0 ? 1 : x.tipo == KK + 1 ? 0 : KK + 1;
        y.prof = x.prof + 1;
        y.fin = 0;
        for (int q = 0; q < KK; q++) y.fin |= d == x.h[q];
      } else {
        y.h[quien] = d;
        y.tipo = x.tipo < KK ? x.tipo + 1 : VEL == 1 ? 0 : KK + VEL - 1;
        if (x.tipo < KK) y.ev = x.ev;
        y.fin = d == x.p;
      }
      if ((y.tipo <= 1 || y.tipo > KK) && repite(k, y)) y.fin = 2;
    }
    nn += n;
    return true;
  }
  template <class Ev> float evalua(int k, Ev &ev) {
    NodoG &x = a[k];
    if (ne >= MAXE) return -1;
    x.ev = ne;
    float v = peso1(ev(est(x), pol[ne]));
    ne++;
    x.v = v;
    return v;
  }
  int elige(int k) const {
    const NodoG &x = a[k];
    bool ella = x.tipo >= 1 && x.tipo <= KK;
    float c = CP * raiz((float)x.n + 1), base = fmx(x.n ? x.suma / x.n : x.v, 1e-6f),
          inv = 1 / (base * rl.escala * (1 - rl.gam)), M = -1e30f;
    int b = 0;
    for (int i = 0; i < x.nh; i++) {
      const NodoG &y = a[x.h0 + i];
      float s = -.3f;
      if (y.n) {
        float w = y.suma / y.n;
        if (!ella) w *= rl.gam;
        s = (w - base) * inv;
        if (!ella) s = -s;
      }
      s += c * y.P / (1 + y.n);
      if (s > M) M = s, b = i;
    }
    return x.h0 + b;
  }
  template <class Ev> int simula(const MundoG &m, Ev &red) {
    int k = 0;
    float v;
    for (;;) {
      NodoG &x = a[k];
      if (x.fin) {
        v = x.fin == 2 ? rl.nunca : 1;
        break;
      }
      if (x.h0 < 0) {
        bool decide = x.tipo <= 1 || x.tipo > KK;
        if (decide) v = x.ev < 0 ? evalua(k, red) : x.v;
        if ((decide && v < 0) || !abre(m, k)) return -1;
        if (decide) break;
      }
      k = elige(k);
    }
    for (int i = k; i >= 0;) {
      NodoG &x = a[i];
      x.n++;
      x.suma += v;
      i = x.pa;
      if (i >= 0 && (a[i].tipo == 0 || a[i].tipo > KK)) v *= rl.gam;
    }
    return k;
  }
  float peso(int k = 0) const { return a[k].n ? a[k].suma / a[k].n : a[k].v; }
  float valor(int k = 0) const { return turnos(peso(k)); }
  int masvisto(int k) const {
    const NodoG &x = a[k];
    int b = -1;
    for (int i = 0; i < x.nh; i++) {
      const NodoG &y = a[x.h0 + i];
      if (b < 0 || y.n > a[b].n || (y.n == a[b].n && y.P > a[b].P)) b = x.h0 + i;
    }
    return b;
  }
  // --- para entrenar
  void ruido(const MundoG &m, Azar &z, float eps) {
    NodoG &r = a[0];
    if (r.h0 < 0) return;
    int q = r.tipo >= 1 && r.tipo <= KK ? KK : 1;
    for (int i = 0; i < q; i++) {
      float e[7], S = 0;
      int n = m.nv[q > 1 ? r.h[i] : r.p];
      for (int j = 0; j < n; j++) { float u = z.u(); u = u * u * u * u; S += e[j] = u + 1e-3f; }
      for (int j = 0; j < n; j++) pol[r.ev][i][j] = (1 - eps) * pol[r.ev][i][j] + eps * e[j] / S;
    }
    for (int j = 0; j < r.nh; j++) a[r.h0 + j].P = pol[r.ev][0][j];
  }
  float mejor() const { // lo que vale la raíz siguiendo la mejor jugada, sin el lastre de lo explorado
    int k = 0, q = a[0].tipo >= 1 && a[0].tipo <= KK ? KK : 1;
    for (int i = 0; i < q; i++) { int b = a[k].h0 >= 0 ? masvisto(k) : -1; if (b < 0 || a[b].n < 2) break; k = b; }
    float w = peso(k);
    if (k && q == 1) w *= rl.gam;
    return w;
  }
  // la política que ya tenía, corregida por lo que la búsqueda ha descubierto. fe: cuánto se ha mirado cada una
  void mejorada(float *pi, float *fe, const float pri[KM][7], float beta) const {
    int k = 0, q = a[0].tipo >= 1 && a[0].tipo <= KK ? KK : 1;
    for (int i = 0; i < q; i++) {
      for (int j = 0; j < 7; j++) pi[i * 7 + j] = 0;
      fe[i] = 0;
      if (k < 0 || a[k].h0 < 0 || a[k].n < 4) { k = -1; continue; }
      const NodoG &x = a[k];
      fe[i] = fmn(1, x.n / 24.f);
      float l[7], base = fmx(x.suma / x.n, 1e-6f), inv = 1 / (base * rl.escala * .2f * (1 - rl.gam));
      for (int j = 0; j < x.nh; j++) {
        const NodoG &y = a[x.h0 + j];
        float ad = 0;
        if (y.n) { float w = y.suma / y.n; if (q == 1) w *= rl.gam; ad = (w - base) * inv; if (q == 1) ad = -ad; ad *= y.n / (y.n + 1.5f); ad = ad > 6 ? 6 : ad < -6 ? -6 : ad; }
        l[j] = lnat(pri[i][j] + 1e-6f) + beta * ad;
      }
      blando(l, pi + i * 7, x.nh);
      k = masvisto(k);
    }
  }
};
