// Física del cuerpo: una célula central y hasta seis patas de tres segmentos. Coordenadas máximas,
// impulsos secuenciales con subpasos (Macklin 2019; restricciones blandas al estilo de Catto).
#pragma once
#include "vec.h"
#ifndef PATAS_
#  define PATAS_ 6
#  define CENTROS_ 1
#endif
enum { PATAS = PATAS_, CENTROS = CENTROS_, SEG = 3, NB = CENTROS + PATAS * SEG, NSUELO = 128 };
// El árbol del cuerpo: de quién cuelga cada trozo, qué clase de trozo es (0 centro, 1 cadera, 2
// rodilla, 3 pie), qué pata y qué trozo le sigue.
// Los trozos van en orden: el que sujeta, siempre antes que el sujetado.
struct Arbol {
  int n, np, nc;
  int pad[NB], niv[NB], pata[NB], sig[NB], cad[PATAS], cen[CENTROS];
  void vacio() { n = np = nc = 0; }
  int centro(int de) {
    int b = n++;
    pad[b] = de;
    niv[b] = 0;
    pata[b] = -1;
    sig[b] = -1;
    cen[nc++] = b;
    return b;
  }
  int mete(int de) {
    int i = np++;
    cad[i] = n;
    for (int l = 0; l < SEG; l++) {
      int b = n++;
      pad[b] = l ? b - 1 : de;
      niv[b] = l + 1;
      pata[b] = i;
      sig[b] = l < SEG - 1 ? b + 1 : -1;
    }
    return i;
  }
  void normal(int L) {
    vacio();
    centro(0);
    for (int i = 0; i < L; i++) mete(0);
  }
};
constexpr float LADO = 24.f;
struct Cuerpo {
  int L;  // patas que existen en este lote
  Arbol t;
  int padre(int j) const { return t.pad[j]; }
  int nivel(int j) const { return t.niv[j]; }
  V3 p[NB], v[NB], w[NB], ex[NB];
  Q q[NB];
  vf m[NB], im[NB], ia[NB], ib[NB], hl[NB], r[NB];
  vf att[NB], rig[NB];
  V3 an[NB];
  Q qr[NB];  // unión con el padre: 1 unida, 0 suelta; rig: rigidez (sube al reunirse)
  vf ty[NB], tz[NB], py[NB], pz[NB], kp[NB], kd[NB],
      tm[NB];  // ángulos que pide la red y los de antes
  V3 jl[NB];
  vf jt[NB], jy[NB], jz[NB];
  V3 cn[NB][2], c1[NB][2], c2[NB][2];
  vf cd[NB][2], ln[NB][2], l1[NB][2], l2[NB][2];
  vf mu, g;
  V3 fe[NB];
  vf aq[NB], ar[NB], esf[NB], toca[NB][2],
      ench[NB][2];  // ángulos medidos, esfuerzo, contacto, altura de cada extremo
  const float* alt[W];
  vf amp;  // suelo de cada mundo y su escala
  int nb() const { return t.n; }

  void suelo(V3 c, vf& h, V3& n) const {
    float s = NSUELO / LADO;
    vf fx = (c.x + F(LADO * .5f)) * s, fy = (c.y + F(LADO * .5f)) * s;
    vf ix = vfloor(fx), iy = vfloor(fy);
    fx -= ix;
    fy -= iy;
    vi a = __builtin_convertvector(ix, vi) & (NSUELO - 1),
       b = __builtin_convertvector(iy, vi) & (NSUELO - 1);
    vf h00, h10, h01, h11;
    for (int k = 0; k < W; k++) {
      const float* A = alt[k];
      int i = a[k], j = b[k], i1 = (i + 1) & (NSUELO - 1), j1 = (j + 1) & (NSUELO - 1);
      h00[k] = A[j * NSUELO + i];
      h10[k] = A[j * NSUELO + i1];
      h01[k] = A[j1 * NSUELO + i];
      h11[k] = A[j1 * NSUELO + i1];
    }
    vf hx0 = h00 + (h10 - h00) * fx, hx1 = h01 + (h11 - h01) * fx;
    h = (hx0 + (hx1 - hx0) * fy) * amp;
    vf gx = ((h10 - h00) * (F(1) - fy) + (h11 - h01) * fy) * s * amp, gy = (hx1 - hx0) * s * amp;
    vf l = F(1) / vsqrt(F(1) + gx * gx + gy * gy);
    n = {-gx * l, -gy * l, l};
  }

  void planos() {  // plano tangente del suelo bajo cada extremo, una vez por decisión
    for (int b = 0; b < nb(); b++) {
      ex[b] = rot(q[b], v3(F(1), F(0), F(0)));
      for (int e = 0; e < (b ? 2 : 1); e++) {
        V3 c = p[b] + ex[b] * (e ? -hl[b] : hl[b]);
        vf h;
        V3 n;
        suelo(c, h, n);
        cn[b][e] = n;
        cd[b][e] = n.x * c.x + n.y * c.y + n.z * h;
        vf l = F(1) / vsqrt(n.z * n.z + n.x * n.x);
        V3 t{n.z * l, F(0), -n.x * l};
        c1[b][e] = t;
        c2[b][e] = cruz(n, t);
        toca[b][e] = F(0);
      }
    }
    for (int b = 0; b < nb(); b++) esf[b] = F(0);
  }

  void planos_alt() {
    for (int b = 0; b < nb(); b++)
      for (int e = 0; e < (b ? 2 : 1); e++) {
        V3 c = p[b] + ex[b] * (e ? -hl[b] : hl[b]);
        vf h;
        V3 n;
        suelo(c, h, n);
        ench[b][e] = (c.z - h) * n.z - r[b];
      }
  }

  IN V3 inv(vf a, vf b, V3 x, V3 v) { return v * a + x * (b * dot(x, v)); }

  void subpaso(float h, float mez) {
    int n = nb();
    // soft: articulación y contacto
    const float wj = 6.2832f * 60.f, zj = 2.f, a1 = 2 * zj + h * wj, a2 = h * wj * a1,
                a3 = 1 / (1 + a2), brJ = wj / a1, msJ = a2 * a3, isJ = a3;
    const float wc = 6.2832f * 40.f, zc = 6.f, b1 = 2 * zc + h * wc, b2 = h * wc * b1,
                b3 = 1 / (1 + b2), brC = wc / b1, msC = b2 * b3, isC = b3;
    struct Jn {
      V3 rp, rc, C, at, ay, az;
      vf k00, k01, k02, k11, k12, k22, mt, my, mz, gy, gz, by, bz, Ct, lim;
    } J[NB];
    struct Ct {
      V3 rr;
      vf mn, m1, m2, s, act;
    } K[NB][2];
    vf dv = F(1.f - .04f * h), dw = F(1.f - .6f * h);
    for (int b = 0; b < n; b++) {
      v[b] = v[b] * dv + fe[b] * (im[b] * h);
      v[b].z -= g * h;
      w[b] = w[b] * dw;
      ex[b] = rot(q[b], v3(F(1), F(0), F(0)));
    }
    for (int j = 1; j < n; j++) {
      Jn& o = J[j];
      int P = padre(j);
      o.rp = rot(q[P], an[j]);
      o.rc = ex[j] * (-hl[j]);
      o.C = p[j] + o.rc - p[P] - o.rp;
      vf d = im[P] + im[j] + ia[P] * dot(o.rp, o.rp) + ia[j] * dot(o.rc, o.rc);
      V3 u = o.rp, c = o.rc;
      vf A = ia[P], B = ia[j];
      vf k00 = d - A * u.x * u.x - B * c.x * c.x, k01 = -A * u.x * u.y - B * c.x * c.y,
         k02 = -A * u.x * u.z - B * c.x * c.z, k11 = d - A * u.y * u.y - B * c.y * c.y,
         k12 = -A * u.y * u.z - B * c.y * c.z, k22 = d - A * u.z * u.z - B * c.z * c.z;
      vf i00 = k11 * k22 - k12 * k12, i01 = k02 * k12 - k01 * k22, i02 = k01 * k12 - k02 * k11,
         i11 = k00 * k22 - k02 * k02, i12 = k01 * k02 - k00 * k12, i22 = k00 * k11 - k01 * k01;
      vf det = att[j] / (k00 * i00 + k01 * i01 + k02 * i02);
      o.k00 = i00 * det;
      o.k01 = i01 * det;
      o.k02 = i02 * det;
      o.k11 = i11 * det;
      o.k12 = i12 * det;
      o.k22 = i22 * det;
      Q qp = qmul(q[P], qr[j]), e = qmul(conj(qp), q[j]);
      vf sg = sel(e.w < F(0), F(-1), F(1));
      e = {e.x * sg, e.y * sg, e.z * sg, e.w * sg};
      aq[j] = e.y * 2.f;
      ar[j] = e.z * 2.f;
      o.at = rot(q[j], v3(e.w, -e.z, e.y));
      o.Ct = e.x * 2.f;
      o.ay = rot(q[j], v3(F(0), F(1), F(0)));
      o.az = cruz(ex[j], o.ay);
      vf yy = py[j] + (ty[j] - py[j]) * mez, zz = pz[j] + (tz[j] - pz[j]) * mez;
      vf t2 = (yy * yy + zz * zz) * .25f;
      vf s = F(.5f) * (F(1) - t2 * (1 / 6.f) + t2 * t2 * (1 / 120.f)),
         cc = F(1) - t2 * .5f + t2 * t2 * (1 / 24.f) - t2 * t2 * t2 * (1 / 720.f);
      Q tq{F(0), -yy * s, -zz * s, cc};
      Q er = qmul(tq, e);
      vf eg = sel(er.w < F(0), F(-2), F(2));
      vf ey = er.y * eg, ez = er.z * eg;
      auto kk = [&](V3 a) {
        vf dp = dot(a, ex[P]), dc = dot(a, ex[j]);
        return dot(a, a) * (ia[P] + ia[j]) + ib[P] * dp * dp + ib[j] * dc * dc;
      };
      vf KP = kp[j] * rig[j], KD = kd[j];
      vf den = KD + KP * h;
      vf gm = F(1) / (den * h);
      o.gy = gm;
      o.gz = gm;
      o.by = ey * KP / den;
      o.bz = ez * KP / den;
      o.mt = att[j] / kk(o.at);
      o.my = att[j] / (kk(o.ay) + gm);
      o.mz = att[j] / (kk(o.az) + gm);
      o.lim = tm[j] * h;
    }
    for (int b = 0; b < n; b++)
      for (int e = 0; e < (b ? 2 : 1); e++) {
        Ct& o = K[b][e];
        if (e && !alguno(att[b] < F(.5f))) {
          o.act = F(0);
          ln[b][e] = l1[b][e] = l2[b][e] = F(0);
          continue;
        }
        V3 N = cn[b][e];
        V3 c = ex[b] * (e ? -hl[b] : hl[b]);
        o.rr = c - N * r[b];
        o.s = dot(N, p[b] + c) - cd[b][e] - r[b];
        auto kk = [&](V3 t) {
          V3 u = cruz(o.rr, t);
          vf d = dot(u, ex[b]);
          return F(1) / (im[b] + ia[b] * dot(u, u) + ib[b] * d * d);
        };
        o.act = sel(o.s < F(.03f), F(1), F(0));
        if (e) o.act *= sel(att[b] < F(.5f), F(1), F(0));
        ln[b][e] *= o.act;
        l1[b][e] *= o.act;
        l2[b][e] *= o.act;
        o.mn = kk(N) * o.act;
        o.m1 = kk(c1[b][e]) * o.act;
        o.m2 = kk(c2[b][e]) * o.act;
      }
    auto apL = [&](int j, V3 I) {
      int P = padre(j);
      Jn& o = J[j];
      v[j] = v[j] + I * im[j];
      w[j] = w[j] + inv(ia[j], ib[j], ex[j], cruz(o.rc, I));
      v[P] = v[P] - I * im[P];
      w[P] = w[P] - inv(ia[P], ib[P], ex[P], cruz(o.rp, I));
    };
    auto apA = [&](int j, V3 I) {
      int P = padre(j);
      w[j] = w[j] + inv(ia[j], ib[j], ex[j], I);
      w[P] = w[P] - inv(ia[P], ib[P], ex[P], I);
    };
    auto apC = [&](int b, int e, V3 I) {
      v[b] = v[b] + I * im[b];
      w[b] = w[b] + inv(ia[b], ib[b], ex[b], cruz(K[b][e].rr, I));
    };
    // arranque en caliente
    for (int j = 1; j < n; j++) {
      vf a = att[j];
      jl[j] = jl[j] * a;
      jt[j] *= a;
      jy[j] *= a;
      jz[j] *= a;
      apL(j, jl[j]);
      apA(j, J[j].at * jt[j] + J[j].ay * jy[j] + J[j].az * jz[j]);
    }
    for (int b = 0; b < n; b++)
      for (int e = 0; e < (b ? 2 : 1); e++) {
        if (e && !alguno(K[b][e].act > F(0))) continue;
        apC(b, e, cn[b][e] * ln[b][e] + c1[b][e] * l1[b][e] + c2[b][e] * l2[b][e]);
      }
    for (int it = 0; it < 2; it++) {
      bool bias = it == 0;
      for (int j = n - 1; j >= 1; j--) {
        Jn& o = J[j];
        int P = padre(j);
        {
          vf wr = dot(o.ay, w[j] - w[P]);
          vf d = -o.my * (wr + o.by + o.gy * jy[j]);
          vf nl = vmin(vmax(jy[j] + d, -o.lim), o.lim);
          vf I = nl - jy[j];
          jy[j] = nl;
          apA(j, o.ay * I);
        }
        {
          vf wr = dot(o.az, w[j] - w[P]);
          vf d = -o.mz * (wr + o.bz + o.gz * jz[j]);
          vf nl = vmin(vmax(jz[j] + d, -o.lim), o.lim);
          vf I = nl - jz[j];
          jz[j] = nl;
          apA(j, o.az * I);
        }
        {
          vf wr = dot(o.at, w[j] - w[P]);
          vf I = bias ? -o.mt * (wr + clampv(o.Ct * brJ * rig[j], -8.f, 8.f)) * msJ - jt[j] * isJ
                      : -o.mt * wr;
          I *= att[j];
          jt[j] += I;
          apA(j, o.at * I);
        }
        {
          V3 vr = v[j] + cruz(w[j], o.rc) - v[P] - cruz(w[P], o.rp);
          if (bias) {
            V3 c = o.C * (brJ * rig[j]);
            c = {clampv(c.x, -4.f, 4.f), clampv(c.y, -4.f, 4.f), clampv(c.z, -4.f, 4.f)};
            vr = vr + c;
          }
          V3 I{o.k00 * vr.x + o.k01 * vr.y + o.k02 * vr.z,
               o.k01 * vr.x + o.k11 * vr.y + o.k12 * vr.z,
               o.k02 * vr.x + o.k12 * vr.y + o.k22 * vr.z};
          if (bias)
            I = I * -msJ - jl[j] * (att[j] * isJ);
          else
            I = I * -1.f;
          jl[j] = jl[j] + I;
          apL(j, I);
        }
      }
      for (int b = 0; b < n; b++)
        for (int e = 0; e < (b ? 2 : 1); e++) {
          Ct& o = K[b][e];
          if (e && !alguno(o.act > F(0))) continue;
          V3 N = cn[b][e];
          V3 vr = v[b] + cruz(w[b], o.rr);
          {
            vf vt = dot(c1[b][e], vr), vu = dot(c2[b][e], vr);
            vf n1 = l1[b][e] - o.m1 * vt, n2 = l2[b][e] - o.m2 * vu;
            vf lm = mu * ln[b][e];
            vf q2 = n1 * n1 + n2 * n2 + F(1e-12f);
            vf k = vmin(F(1), lm / vsqrt(q2));
            n1 *= k;
            n2 *= k;
            V3 I = c1[b][e] * (n1 - l1[b][e]) + c2[b][e] * (n2 - l2[b][e]);
            l1[b][e] = n1;
            l2[b][e] = n2;
            apC(b, e, I);
            vr = v[b] + cruz(w[b], o.rr);
          }
          {
            vf vn = dot(N, vr);
            vf d;
            vi sep = o.s > F(0);
            vf sp = o.s * (1.f / h);
            if (bias) {
              vf pen = vmax(o.s * brC, F(-3.f));
              vf dA = -o.mn * (vn + sp), dB = -o.mn * (vn + pen) * msC - ln[b][e] * isC * o.act;
              d = sel(sep, dA, dB);
            } else
              d = -o.mn * (vn + vmax(sp, F(0)));
            vf nl = vmax(ln[b][e] + d, F(0));
            vf I = nl - ln[b][e];
            ln[b][e] = nl;
            apC(b, e, N * I);
          }
        }
      if (bias)
        for (int b = 0; b < n; b++) {
          p[b] = p[b] + v[b] * h;
          V3 x = w[b] * (h * .5f);
          Q d = qmul(Q{x.x, x.y, x.z, F(0)}, q[b]);
          Q z{q[b].x + d.x, q[b].y + d.y, q[b].z + d.z, q[b].w + d.w};
          vf l = F(1) / vsqrt(z.x * z.x + z.y * z.y + z.z * z.z + z.w * z.w);
          q[b] = {z.x * l, z.y * l, z.z * l, z.w * l};
        }
    }
    for (int j = 1; j < n; j++) esf[j] += vsqrt(jy[j] * jy[j] + jz[j] * jz[j]) * (1.f / h);
    for (int b = 0; b < n; b++)
      for (int e = 0; e < (b ? 2 : 1); e++) toca[b][e] += ln[b][e] * (1.f / h);
  }
  void tic(int sub, float dt) {
    planos();
    float h = dt / sub;
    for (int s = 0; s < sub; s++) subpaso(h, (s + 1.f) / sub);
    for (int j = 1; j < nb(); j++) {
      py[j] = ty[j];
      pz[j] = tz[j];
      esf[j] *= 1.f / sub;
    }
    for (int b = 0; b < nb(); b++)
      for (int e = 0; e < 2; e++) toca[b][e] *= 1.f / sub;
    for (int b = 0; b < nb(); b++) ex[b] = rot(q[b], v3(F(1), F(0), F(0)));
  }
};
// ---------- medidas de un cuerpo ----------
struct Forma {
  float R, l[SEG], r[SEG], ang[PATAS], esc;  // radio del centro, segmentos y dónde va cada pata
  bool rara;  // cuerpos a medida: cada pata con sus medidas, y dónde y cómo se engancha
  float pl[PATAS][SEG], pr[PATAS][SEG], pe[PATAS], pf[PATAS], an[PATAS][3], elev[PATAS],
      gira[PATAS], ladeo[PATAS], cR[CENTROS], can[CENTROS][3], cgira[CENTROS];
};
constexpr float ELEV[SEG] = {.42f, -1.25f, -.62f};  // ángulos de reposo, en vertical
constexpr float AMP_Y[SEG] = {.95f, 1.15f, .9f}, AMP_Z[SEG] = {.8f, .45f, .45f};
IN void pon(vf& a, int k, float x) {
  a[k] = x;
}
IN void pon3(V3& a, int k, float x, float y, float z) {
  a.x[k] = x;
  a.y[k] = y;
  a.z[k] = z;
}
struct q4 {
  float x, y, z, w;
};
IN q4 qm(q4 a, q4 b) {
  return {
      a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y, a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
      a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z};
}
IN void rq(q4 q, const float* v, float* o) {
  float tx = 2 * (q.y * v[2] - q.z * v[1]), ty = 2 * (q.z * v[0] - q.x * v[2]),
        tz = 2 * (q.x * v[1] - q.y * v[0]);
  o[0] = v[0] + q.w * tx + q.y * tz - q.z * ty;
  o[1] = v[1] + q.w * ty + q.z * tx - q.x * tz;
  o[2] = v[2] + q.w * tz + q.x * ty - q.y * tx;
}
IN void ponq(Q& a, int k, q4 q) {
  a.x[k] = q.x;
  a.y[k] = q.y;
  a.z[k] = q.z;
  a.w[k] = q.w;
}
static void anclaPata(Cuerpo& c, int k, int pata,
                      const Forma& f) {  // unión de la cadera en el ángulo pedido
  int j = 1 + pata * SEG;
  float a = f.ang[pata];
  pon3(c.an[j], k, .86f * f.R * cosf(a), .86f * f.R * sinf(a), .10f * f.R);
  q4 z{0, 0, sinf(a / 2), cosf(a / 2)}, y{0, sinf(-ELEV[0] / 2), 0, cosf(-ELEV[0] / 2)};
  ponq(c.qr[j], k, qm(z, y));
}
constexpr float MM[SEG] = {.38f, .27f, .18f}, TT[SEG] = {24, 18, 9}, PP[SEG] = {42, 34, 18};
static void masas(Cuerpo& c, int k, const Forma& f, float fuerza) {
  float e3 = f.esc;
  auto pb = [&](int b, float m, float It, float Ix) {
    c.m[b][k] = m;
    c.im[b][k] = 1 / m;
    c.ia[b][k] = 1 / It;
    c.ib[b][k] = 1 / Ix - 1 / It;
  };
  float mc = 2.4f * e3;
  pb(0, mc, .4f * mc * f.R * f.R, .4f * mc * f.R * f.R);
  c.hl[0][k] = 0;
  c.r[0][k] = f.R * .92f;
  for (int i = 0; i < PATAS && 1 + i * SEG + 2 < NB; i++)
    for (int l = 0; l < SEG; l++) {
      int j = 1 + i * SEG + l;
      float m = MM[l] * e3, L = f.l[l] + f.r[l];
      float It = m * L * L / 12 + .0006f;
      pb(j, m, It, .35f * It);
      c.hl[j][k] = f.l[l] * .5f;
      c.r[j][k] = f.r[l];
      c.kp[j][k] = PP[l] * fuerza * e3;
      c.kd[j][k] = PP[l] * fuerza * e3 * .035f;
      c.tm[j][k] = TT[l] * fuerza * e3;
      if (l) {
        pon3(c.an[j], k, f.l[l - 1] * .5f, 0, 0);
        ponq(c.qr[j], k, {0, sinf(-ELEV[l] / 2), 0, cosf(-ELEV[l] / 2)});
      } else
        anclaPata(c, k, i, f);
    }
}
// cuerpo a medida: cada trozo pesa y empuja según su propio tamaño
static void masasRaras(Cuerpo& c, int k, const Forma& f) {
  auto pb = [&](int b, float m, float It, float Ix) {
    c.m[b][k] = m;
    c.im[b][k] = 1 / m;
    c.ia[b][k] = 1 / It;
    c.ib[b][k] = 1 / Ix - 1 / It;
  };
  for (int q = 0; q < c.t.nc; q++) {
    int b = c.t.cen[q];
    float R = f.cR[q], mc = 2.4f * f.esc * (R * R) / (.24f * .24f * f.esc * f.esc);
    pb(b, mc, .4f * mc * R * R, .4f * mc * R * R);
    c.hl[b][k] = 0;
    c.r[b][k] = R * .92f;
    if (q) {
      pon3(c.an[b], k, f.can[q][0], f.can[q][1], f.can[q][2]);
      ponq(c.qr[b], k, {0, 0, sinf(f.cgira[q] / 2), cosf(f.cgira[q] / 2)});
      c.kp[b][k] = 260 * f.esc;
      c.kd[b][k] = 12 * f.esc;
      c.tm[b][k] = 160 * f.esc;
    }
  }
  for (int i = 0; i < c.t.np; i++)
    for (int l = 0; l < SEG; l++) {
      int j = c.t.cad[i] + l;
      float e3 = f.pe[i], m = MM[l] * e3, L = f.pl[i][l] + f.pr[i][l];
      float It = m * L * L / 12 + .0006f;
      pb(j, m, It, .35f * It);
      c.hl[j][k] = f.pl[i][l] * .5f;
      c.r[j][k] = f.pr[i][l];
      float fu = f.pf[i] * e3;
      c.kp[j][k] = PP[l] * fu;
      c.kd[j][k] = PP[l] * fu * .035f;
      c.tm[j][k] = TT[l] * fu;
      if (l) {
        pon3(c.an[j], k, f.pl[i][l - 1] * .5f, 0, 0);
        ponq(c.qr[j], k, {0, sinf(-ELEV[l] / 2), 0, cosf(-ELEV[l] / 2)});
      } else {
        pon3(c.an[j], k, f.an[i][0], f.an[i][1], f.an[i][2]);
        float a = f.gira[i], b = -f.elev[i], g = f.ladeo[i];
        ponq(c.qr[j], k,
             qm(qm({0, 0, sinf(a / 2), cosf(a / 2)}, {0, sinf(b / 2), 0, cosf(b / 2)}),
                {sinf(g / 2), 0, 0, cosf(g / 2)}));
      }
    }
}
// coloca una pata en su postura de reposo (o con los ángulos dados) unida a su padre
static void colocaPata(Cuerpo& c, int k, int pata, int desde, float ay, float az) {
  for (int l = desde; l < SEG; l++) {
    int j = c.t.cad[pata] + l, P = c.padre(j);
    q4 qp{c.q[P].x[k], c.q[P].y[k], c.q[P].z[k], c.q[P].w[k]},
        r{c.qr[j].x[k], c.qr[j].y[k], c.qr[j].z[k], c.qr[j].w[k]};
    float t = sqrtf(ay * ay + az * az) * .5f, s = t > 1e-6f ? sinf(t) / t * .5f : .5f;
    q4 q = qm(qm(qp, r), {0, ay * s, az * s, cosf(t)});
    float n = 1 / sqrtf(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w);
    q = {q.x * n, q.y * n, q.z * n, q.w * n};
    ponq(c.q[j], k, q);
    float a[3] = {c.an[j].x[k], c.an[j].y[k], c.an[j].z[k]}, o[3], e[3] = {c.hl[j][k], 0, 0}, u[3];
    rq(qp, a, o);
    rq(q, e, u);
    pon3(c.p[j], k, c.p[P].x[k] + o[0] + u[0], c.p[P].y[k] + o[1] + u[1],
         c.p[P].z[k] + o[2] + u[2]);
    c.v[j].x[k] = c.v[P].x[k];
    c.v[j].y[k] = c.v[P].y[k];
    c.v[j].z[k] = c.v[P].z[k];
    pon3(c.w[j], k, 0, 0, 0);
    c.ty[j][k] = c.py[j][k] = ay;
    c.tz[j][k] = c.pz[j][k] = az;
    c.jt[j][k] = c.jy[j][k] = c.jz[j][k] = 0;
    pon3(c.jl[j], k, 0, 0, 0);
    for (int x = 0; x < 2; x++) c.ln[j][x][k] = c.l1[j][x][k] = c.l2[j][x][k] = 0;
  }
}

// pone el centro que cuelga de otro en su sitio
static void colocaCentro(Cuerpo& c, int k, int q) {
  int b = c.t.cen[q], P = c.padre(b);
  q4 qp{c.q[P].x[k], c.q[P].y[k], c.q[P].z[k], c.q[P].w[k]},
      r{c.qr[b].x[k], c.qr[b].y[k], c.qr[b].z[k], c.qr[b].w[k]};
  ponq(c.q[b], k, qm(qp, r));
  float a[3] = {c.an[b].x[k], c.an[b].y[k], c.an[b].z[k]}, o[3];
  rq(qp, a, o);
  pon3(c.p[b], k, c.p[P].x[k] + o[0], c.p[P].y[k] + o[1], c.p[P].z[k] + o[2]);
  pon3(c.v[b], k, 0, 0, 0);
  pon3(c.w[b], k, 0, 0, 0);
  c.ty[b][k] = c.py[b][k] = c.tz[b][k] = c.pz[b][k] = c.jt[b][k] = c.jy[b][k] = c.jz[b][k] = 0;
  pon3(c.jl[b], k, 0, 0, 0);
}
