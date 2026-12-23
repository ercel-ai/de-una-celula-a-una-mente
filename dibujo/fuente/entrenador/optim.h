// Optimizador: Muon para las matrices de bl.*, AdamW para el resto, y media móvil de los pesos
#pragma once
#include "red.h"
// media móvil como torch.lerp
SI v16 lerp(v16 a, v16 b, float w) {
  return w < .5f ? _mm512_fmadd_ps(uno(w), _mm512_sub_ps(b, a), a)
                 : _mm512_fnmadd_ps(_mm512_sub_ps(b, a), uno(1 - w), b);
}
struct Optim {
  float *p, *g, *m, *v, *ema;  // pesos, gradiente sumado, momentos y media
  struct Tarea {
    int t;
    size_t a, b;
  };
  std::vector<Tarea> tareas;  // Muon por matriz; AdamW por tramos
  Optim() {
    p = reserva<float>(TB.tot);
    g = reserva<float>(TB.tot);
    m = reserva<float>(TB.tot);
    v = reserva<float>(TB.tot);
    ema = reserva<float>(TB.tot);
    for (int c : {ML, D})
      for (size_t i = 0; i < TB.t.size(); i++)
        if (TB.t[i].muon && TB.t[i].cp == c) tareas.push_back({(int)i, 0, 0});
    for (size_t i = 0; i < TB.t.size(); i++)
      if (!TB.t[i].muon) tareas.push_back({(int)i, TB.t[i].o, TB.t[i].o + TB.t[i].n});
  }
  // Espacio de trabajo de cada hilo
  struct Mesa {
    bf *O, *G, *U, *E1, *E2, *tmp;
    float *f, *h;
    Mesa() {
      O = reserva<bf>(D * ML);
      G = reserva<bf>(D * D);
      U = reserva<bf>(D * D);
      E1 = reserva<bf>(D * ML);
      E2 = reserva<bf>(D * ML);
      tmp = reserva<bf>(D * ML + 4096);
      f = reserva<float>(D * ML);
      h = reserva<float>(D * ML);
    }
  };
  // Newton-Schulz de 5 pasos en bf16, con los mismos redondeos que torch.optim.Muon. Entra en w.f y
  // sale en w.O
  static void ortogonal(Mesa& w, int c) {
    const size_t n = (size_t)D * c;
    conv(w.f, w.O, n);
    double s = 0;
    for (size_t i = 0; i < n; i += 16) {
      v16 a = de_bf(w.O + i);
      s += red_(_mm512_mul_ps(a, a));
    }
    alignas(64) float t[32] = {(float)std::sqrt(s)};
    alignas(64) bf tb[32];
    conv(t, tb, 32);
    alignas(64) bf r[16] = {tb[0]};
    v16 inv = uno(std::max(_mm512_cvtss_f32(de_bf(r)), 1e-7f));
    for (size_t i = 0; i < n; i += 32)
      a_bf(w.O + i, _mm512_div_ps(de_bf(w.O + i), inv), _mm512_div_ps(de_bf(w.O + i + 16), inv));
    for (int k = 0; k < 5; k++) {
      empaca_t(w.O, c, D, c, w.E1, c * 16);
      mm(w.O, c, w.E1, c * 16, w.f, D, D, c, D, false);
      conv(w.f, w.G, D * D);  // G = O·Oᵀ
      empaca(w.G, D, D, D, w.E1, D * 16);
      mm(w.G, D, w.E1, D * 16, w.f, D, D, D, D, false);  // U = bG + cG²
      for (int i = 0; i < D * D; i += 32) {
        v16 a = _mm512_fmadd_ps(ld(w.f + i), uno(2.0315f),
                                _mm512_mul_ps(de_bf(w.G + i), uno(-4.7750f))),
            b = _mm512_fmadd_ps(ld(w.f + i + 16), uno(2.0315f),
                                _mm512_mul_ps(de_bf(w.G + i + 16), uno(-4.7750f)));
        a_bf(w.U + i, a, b);
      }
      empaca(w.O, c, D, c, w.E1, D * 16);
      mm(w.U, D, w.E1, D * 16, w.f, c, D, D, c, false);  // O = aO + U·O
      for (size_t i = 0; i < n; i += 32)
        a_bf(w.O + i, _mm512_fmadd_ps(de_bf(w.O + i), uno(3.4445f), ld(w.f + i)),
             _mm512_fmadd_ps(de_bf(w.O + i + 16), uno(3.4445f), ld(w.f + i + 16)));
    }
  }
  // paso: 1, 2, 3...; rec: factor de recorte; e: peso de la media móvil
  void hace(const Tarea& k, Mesa& w, float lr, int paso, float rec, float e) {
    const Tens& t = TB.t[k.t];
    if (t.muon) {
      const size_t n = (size_t)t.r * t.cp;
      float *P = p + t.o, *Gr = g + t.o, *M = m + t.o, *E = ema + t.o;
      for (size_t i = 0; i < n; i += 16) {
        v16 x = _mm512_mul_ps(ld(Gr + i), uno(rec)), b = lerp(ld(M + i), x, 1 - .95f);
        st(M + i, b);
        st(w.f + i, lerp(x, b, .95f));
      }
      ortogonal(w, t.cp);
      const v16 q = uno(1 - lr * .01f), aj = uno(lr * (t.f > t.c ? sqrtf(float(t.f) / t.c) : 1.f));
      for (size_t i = 0; i < n; i += 16) {
        v16 x = _mm512_fnmadd_ps(aj, de_bf(w.O + i), _mm512_mul_ps(ld(P + i), q));
        st(P + i, x);
        st(E + i, lerp(ld(E + i), x, 1 - e));
      }
    } else {
      const double b1 = 1 - pow(.9, paso), b2 = sqrt(1 - pow(.98, paso));
      const v16 pa = uno(float(-lr * .15 / b1)), rb = uno(float(b2)), ep = uno(1e-8f);
      for (size_t i = k.a; i < k.b; i += 16) {
        v16 x = _mm512_mul_ps(ld(g + i), uno(rec)), a = lerp(ld(m + i), x, .1f),
            b = _mm512_fmadd_ps(_mm512_mul_ps(x, x), uno(.02f),
                                _mm512_mul_ps(ld(v + i), uno(.98f)));
        st(m + i, a);
        st(v + i, b);
        v16 y = _mm512_fmadd_ps(
            pa, _mm512_div_ps(a, _mm512_add_ps(_mm512_div_ps(_mm512_sqrt_ps(b), rb), ep)),
            ld(p + i));
        st(p + i, y);
        st(ema + i, lerp(ld(ema + i), y, 1 - e));
      }
    }
  }
};
