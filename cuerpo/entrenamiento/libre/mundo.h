// El mundo en el que aprende: cuerpos al azar, suelos, empujones, patas que se pierden y se
// recuperan.
#pragma once
#include "red.h"
#ifndef __wasm__
#  include <vector>
#endif
constexpr float DT = 1 / 30.f;
constexpr int SUB = 8;
#ifndef __wasm__
struct Suelos {
  std::vector<std::vector<float>> h;
  void crea(int n, uint64_t sem) {
    Azar z{sem};
    h.assign(n, std::vector<float>(NSUELO * NSUELO));
    for (int i = 0; i < n; i++) {
      auto& H = h[i];
      int tipo = i % 4;
      auto ruido = [&](int per, float a) {
        std::vector<float> g(per * per);
        for (auto& x : g) x = z.r(-1, 1);
        for (int j = 0; j < NSUELO; j++)
          for (int k = 0; k < NSUELO; k++) {
            float fx = (float)k * per / NSUELO, fy = (float)j * per / NSUELO;
            int a0 = (int)fx, b0 = (int)fy;
            fx -= a0;
            fy -= b0;
            fx = fx * fx * (3 - 2 * fx);
            fy = fy * fy * (3 - 2 * fy);
            auto G = [&](int x, int y) { return g[(y % per) * per + (x % per)]; };
            H[j * NSUELO + k] += a * ((G(a0, b0) * (1 - fx) + G(a0 + 1, b0) * fx) * (1 - fy) +
                                      (G(a0, b0 + 1) * (1 - fx) + G(a0 + 1, b0 + 1) * fx) * fy);
          }
      };
      if (tipo == 0) {
        ruido(8, .8f);
        ruido(16, .25f);
      }
      if (tipo == 1) {
        ruido(16, .35f);
        ruido(32, .16f);
      }
      if (tipo == 2) {
        ruido(8, .7f);
        ruido(16, .4f);
        for (auto& x : H) x = roundf(x / .12f) * .12f;
      }
      if (tipo == 3) {
        ruido(32, .12f);
        ruido(64, .10f);
      }
    }
  }
};
#else
struct Lista {
  const float* p;
  const float* data() const { return p; }
};
struct Suelos {
  struct {
    Lista x[1];
    int size() const { return 1; }
    const Lista& operator[](int i) const { return x[i]; }
  } h;
};
#endif
#ifndef TOPE_SUELTA
#  define TOPE_SUELTA .25f
#endif
#ifndef ROD0
#  define ROD0 1.f
#endif
#ifndef SUELTAS
#  define SUELTAS .2f
#endif
struct Mando {
  float suelo = 0, rotura = 0, empuje = 0, cable = 0;
};  // dificultad, 0..1
#ifndef RUMBO0
#  define RUMBO0 1.f
#endif
static float
    RUMBO = RUMBO0,
    CIEGAS =
        // RUMBO 1: todas las piezas saben hacia dónde ir; 0: solo el centro. CIEGAS: al practicar,
    // en qué parte de los mundos solo lo sabe el centro
    0.f;
struct Mundo {  // W mundos con el mismo número de patas
  Cuerpo c;
  Azar z;
  vf s[NB][MEM];
  vf obs[NB][SENT], pv[NB][PV];
  V3 meta[1 + PATAS];
  vf rapido[1 + PATAS];  // meta de cada parte: 0 el cuerpo, 1+i la pata i si va suelta
  vf act0[NB][2], act1[NB][2];
  Forma f[W];
  float vida[W], tope[W], tmeta[W][1 + PATAS];
  const Suelos* su;
  Mando* md;
  vf aire[NB];
  vf rod[NB];  // -1: los cables de esa rodilla están cruzados y dobla al revés de lo que se le pide
  void cables(int k) {
    float u = z.f();
    for (int i = 0; i < PATAS; i++) {
      float v = u < .45f ? 1.f : u < .75f ? -1.f : (z.f() < .5f ? 1.f : -1.f);
      if (i < c.t.np) rod[c.t.cad[i] + 1][k] = v;
    }
  }
  vf rec[NB], mu_[NB];
  vf cv[NB][3], cm[NB], cz[NB], ccos[NB];
  // medidas para el cuaderno
  double av[8], an_[8], avs, ans, alt_, nalt;
  void meta1(int k, int i) {
    float a = z.r(0, 6.2832f), u = z.f();
    float v = u < .12f ? 0 : (i ? z.r(.15f, .6f) : z.r(.3f, 1.35f));
    pon3(meta[i], k, cosf(a), sinf(a), 0);
    rapido[i][k] = v;
    tmeta[k][i] = z.r(2.5f, 8);
  }
  void suelta(int k, int j) { c.att[j][k] = 0; }
  void une(int k, int j) {
    int i = c.t.pata[j], l0 = c.t.niv[j] - 1;
    c.att[j][k] = 1;
    c.rig[j][k] = 1;
    colocaPata(c, k, i, l0, z.r(-.3f, .3f), z.r(-.3f, .3f));
    for (int l = l0 + 1; l < SEG; l++) c.att[c.t.cad[i] + l][k] = 1;
  }
  void nace(int k) {
#ifndef __wasm__
    rumbo[k] = CIEGAS > 0 && z.f() < CIEGAS ? 0 : RUMBO;
#endif
    Forma& F_ = f[k];
    float e = z.r(.85f, 1.15f);
    F_.esc = e;
    F_.R = .24f * z.r(.88f, 1.12f) * e;
    const float L0[SEG] = {.30f, .30f, .28f}, R0[SEG] = {.062f, .050f, .038f};
    for (int l = 0; l < SEG; l++) {
      F_.l[l] = L0[l] * z.r(.82f, 1.2f) * e;
      F_.r[l] = R0[l] * z.r(.9f, 1.15f) * e;
    }
    int L = c.L;
    float g0 = z.r(0, 6.2832f), j = z.r(0, .42f);
    for (int i = 0; i < PATAS; i++) F_.ang[i] = g0 + (i + z.r(-j, j)) * 6.2832f / L;
    masas(c, k, F_, z.r(.85f, 1.2f));
    c.alt[k] = su->h[z.u() % su->h.size()].data();
    c.amp[k] = z.f() < .35f ? 0 : z.r(0, 1) * md->suelo;
    c.mu[k] = z.f() < .2f ? z.r(.15f, .4f) : z.r(.5f, 1.2f);
    c.g[k] = z.f() < .15f ? z.r(3, 7) : 9.81f;
    bool pie = z.f() < .55f;
    q4 q;
    if (pie)
      q = {0, 0, 0, 1};
    else {
      q = {z.n(), z.n(), z.n(), z.n()};
      float n = 1 / sqrtf(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w);
      q = {q.x * n, q.y * n, q.z * n, q.w * n};
    }
    vf x = ::F(0), y = x;
    x[k] = z.r(-10, 10);
    y[k] = z.r(-10, 10);
    vf h;
    V3 nn;
    c.suelo(v3(x, y, ::F(0)), h, nn);
    ponq(c.q[0], k, q);
    pon3(c.p[0], k, x[k], y[k], h[k] + (pie ? .45f * e : .85f * e));
    pon3(c.v[0], k, z.r(-.3f, .3f), z.r(-.3f, .3f), 0);
    pon3(c.w[0], k, 0, 0, 0);
    c.ln[0][0][k] = c.l1[0][0][k] = c.l2[0][0][k] = 0;
    for (int i = 0; i < PATAS; i++) {
      float a = z.r(-.4f, .4f), b = z.r(-.4f, .4f);
      if (i >= c.t.np) continue;
      for (int l = 0; l < SEG; l++) {
        c.att[c.t.cad[i] + l][k] = 1;
        c.rig[c.t.cad[i] + l][k] = 1;
      }
      colocaPata(c, k, i, 0, a, b);
    }
    for (int i = 0; i <= PATAS; i++) meta1(k, i);
    for (int b = 0; b < NB; b++) {
      for (int m = 0; m < MEM; m++) s[b][m][k] = 0;
      for (int a = 0; a < 2; a++) act0[b][a][k] = act1[b][a][k] = 0;
      aire[b][k] = 0;
    }
    // algunas nacen ya sin una pata, y otras con la pata suelta al lado
    if (z.f() < .35f * md->rotura) {
      int i = z.u() % L;
      suelta(k, c.t.cad[i] + (z.f() < .75f ? 0 : 1 + z.u() % 2));
    }
    if (z.f() < SUELTAS)
      for (int i = 0; i < L; i++)
        suelta(k, c.t.cad[i]);  // y en algunos mundos solo hay patas sueltas
    for (int i = 0; i < c.t.np; i++) rod[c.t.cad[i] + 1][k] = ROD0;
    if (z.f() < md->cable) cables(k);
    vida[k] = 0;
    tope[k] = z.r(10, 20);
  }
  void crea(int L, uint64_t sem, const Suelos* S, Mando* M) {
    memset(this, 0, sizeof *this);
    for (auto& r : rod) r = F(ROD0);
    c.L = L;
    c.t.normal(L);
    z.s = sem;
    su = S;
    md = M;
    for (int k = 0; k < W; k++) c.alt[k] = S->h[0].data();
    for (int k = 0; k < W; k++) {
      nace(k);
      vida[k] = z.r(0, 10);
    }
    mide();
  }
  void azares() {
    for (int k = 0; k < W; k++) {
      vida[k] += DT;
      for (int i = 0; i <= c.L; i++)
        if ((tmeta[k][i] -= DT) < 0) meta1(k, i);
      if (z.f() < DT * .28f * md->empuje) {
        int b = z.f() < .5f ? 0 : z.u() % c.nb();
        float a = z.r(0, 6.2832f), v = (b ? 4.f : 1.6f) * z.f();
        c.v[b].x[k] += v * cosf(a);
        c.v[b].y[k] += v * sinf(a);
        c.v[b].z[k] += z.r(-.3f, .8f) * v;
      }
      if (z.f() < DT * .10f * md->rotura) {
        int l = z.f() < .75f ? 0 : 1 + z.u() % 2;
        suelta(k, c.t.cad[z.u() % c.L] + l);
      }
      if (z.f() < DT * .16f * md->rotura) {
        int i = z.u() % c.L;
        for (int l = 0; l < SEG; l++)
          if (c.att[c.t.cad[i] + l][k] < .5f) {
            une(k, c.t.cad[i] + l);
            break;
          }
      }
      if (z.f() < DT * .12f * md->cable) cables(k);
      if (z.f() < DT * .05f) c.mu[k] = z.f() < .3f ? z.r(.12f, .4f) : z.r(.5f, 1.2f);
    }
  }
  void actua(const vf a[][2]) {
    for (int b = 1; b < c.nb(); b++)
      if (c.t.niv[b])
        for (int x = 0; x < 2; x++) {
          act1[b][x] = act0[b][x];
          act0[b][x] = clampv(a[b][x], -1, 1);
          int l = c.t.niv[b] - 1;
          (x ? c.tz : c.ty)[b] =
              act0[b][x] * (x ? AMP_Z : AMP_Y)[l] * (l == 1 && !x ? rod[b] : F(1));
        }
  }
  void fisica() { c.tic(SUB, DT); }
  V3 metaDe(int b, V3& dir, vf& r) {
    int i = c.t.pata[b];
    dir = meta[0];
    r = rapido[0];
    if (i >= 0) {
      vf en = enlazada[b];
      dir = selv(en > F(.5f), meta[0], meta[1 + i]);
      r = sel(en > F(.5f), rapido[0], rapido[1 + i]);
    }
    return dir;
  }
  vf enlazada[NB];  // 1 si el trozo sigue unido, directa o indirectamente, al centro
  // quién sabe hacia dónde hay que ir: el centro y, en una pata suelta, su primer tramo. A los
  // demás se lo tienen que contar (salvo con RUMBO=1)
  vf sabe(int b) {
    if (!c.t.niv[b]) return F(1);
    return c.t.niv[b] == 1 ? sel(c.att[b] > F(.5f), rumbo, F(1)) : rumbo;
  }
  vf rumbo, guia[NB][3];
  void mide() {
    int n = c.nb(), L = c.L;
#ifdef __wasm__
    rumbo = F(RUMBO);
#endif
    enlazada[0] = F(1);
    for (int b = 1; b < n; b++) enlazada[b] = enlazada[c.padre(b)] * c.att[b];
    // velocidad del conjunto al que pertenece cada trozo: sube y baja por el árbol
    vf M[NB], X[NB][3], Z_[NB];
    for (int b = 0; b < n; b++) {
      M[b] = c.m[b];
      X[b][0] = c.m[b] * c.v[b].x;
      X[b][1] = c.m[b] * c.v[b].y;
      X[b][2] = c.m[b] * c.v[b].z;
      Z_[b] = c.m[b] * c.p[b].z;
    }
    for (int b = n - 1; b > 0; b--) {
      int P = c.padre(b);
      M[P] += M[b] * c.att[b];
      Z_[P] += Z_[b] * c.att[b];
      for (int x = 0; x < 3; x++) X[P][x] += X[b][x] * c.att[b];
    }
    for (int b = 0; b < n; b++) {
      vf iM = F(1) / M[b];
      cm[b] = M[b];
      cz[b] = Z_[b] * iM;
      for (int x = 0; x < 3; x++) cv[b][x] = X[b][x] * iM;
      if (b) {
        vi u = c.att[b] > F(.5f);
        int P = c.padre(b);
        cm[b] = sel(u, cm[P], cm[b]);
        cz[b] = sel(u, cz[P], cz[b]);
        for (int x = 0; x < 3; x++) cv[b][x] = sel(u, cv[P][x], cv[b][x]);
      }
    }
    vf np = F(0), npc[NB];
    for (int b = 0; b < n; b++) npc[b] = F(0);
    for (int i = 0; i < L; i++) {
      int j = c.t.cad[i];
      vf q = c.att[j] * (F(.4f) + F(.3f) * c.att[j + 1] + F(.3f) * c.att[j + 2]);
      np += q;
      npc[c.padre(j)] += q;
    }
    V3 arr = rot(c.q[0], v3(F(0), F(0), F(1)));
    c.planos_alt();
    for (int b = 0; b < n; b++) {
      Q q = c.q[b];
      vf* o = obs[b];
      V3 d;
      vf r;
      metaDe(b, d, r);
      V3 g = rotT(q, d * r), up = rotT(q, v3(F(0), F(0), F(1))), v = rotT(q, c.v[b]),
         w = rotT(q, c.w[b]);
      o[0] = up.x;
      o[1] = up.y;
      o[2] = up.z;
      guia[b][0] = g.x;
      guia[b][1] = g.y;
      guia[b][2] = g.z;
      for (int x = 0; x < 3; x++) o[3 + x] = guia[b][x] * sabe(b);
      o[6] = v.x * .7f;
      o[7] = v.y * .7f;
      o[8] = v.z * .7f;
      o[9] = clampv(w.x * .15f, -3, 3);
      o[10] = clampv(w.y * .15f, -3, 3);
      o[11] = clampv(w.z * .15f, -3, 3);
      const int ni = c.nivel(b);
      vf a = ni ? c.att[b] : F(0);
      vf qy = F(0), qz = F(0), dy = F(0), dz = F(0);
      if (ni) {
        int P = c.padre(b);
        Q e = qmul(conj(qmul(c.q[P], c.qr[b])), c.q[b]);
        vf sg = sel(e.w < F(0), F(-2), F(2));
        qy = e.y * sg * a;
        qz = e.z * sg * a;
        V3 wr = rotT(q, c.w[b] - c.w[P]);
        dy = wr.y * a;
        dz = wr.z * a;
      }
      o[12] = qy;
      o[13] = qz;
      o[14] = clampv(dy * .12f, -3, 3);
      o[15] = clampv(dz * .12f, -3, 3);
      o[16] = act0[b][0] * a;
      o[17] = act0[b][1] * a;
      o[18] = vtanh(c.toca[b][0] * .04f);
      o[19] = vtanh(c.toca[b][1] * .04f);
      o[20] = clampv(c.ench[b][0], -.1f, .8f) * 1.5f;
      o[21] = ni ? clampv(c.ench[b][1], -.1f, .8f) * 1.5f : o[20];
      o[22] = a;
      o[23] = ni == 0 ? npc[b] * (1 / 3.f) : (ni < SEG ? c.att[b + 1] : F(0));
      for (int t = 0; t < 4; t++) o[24 + t] = F(ni == t);
      if (ni == 1) {
        vf l = F(1) / vsqrt(c.an[b].x * c.an[b].x + c.an[b].y * c.an[b].y);
        o[28] = c.an[b].x * l * a;
        o[29] = c.an[b].y * l * a;
      } else if (ni) {
        o[28] = clampv(act0[b][0] * qy * 2.f, -1, 1);
        o[29] = clampv(act0[b][1] * qz * 2.f, -1, 1);
      }  // lo que pidió contra lo que pasó
      else
        o[28] = o[29] = F(0);
      o[30] = (ni ? c.hl[b] * 2.f : c.r[b]) * 3.f - F(.8f);
      o[31] = ni ? c.esf[b] / c.tm[b] * a : F(0);
      // lo que solo ve el maestro al puntuar, no la red al decidir
      vf* p = pv[b];
      vf al = cv[b][0] * d.x + cv[b][1] * d.y, pe = cv[b][1] * d.x - cv[b][0] * d.y;
      vf e = enlazada[b];
      p[0] = e;
      p[1] = al;
      p[2] = pe;
      p[3] = cv[b][2];
      p[4] = r;
      p[5] = c.ench[0][0] * e * 2.f;
      p[6] = arr.z * e;
      p[7] = np * e * .25f;
      p[8] = c.mu;
      p[9] = c.g * .1f;
      p[10] = c.amp;
      p[11] = cm[b] * .15f;
      p[12] = clampv(vsqrt(dot(c.w[0], c.w[0])) * .2f, 0, 3) * e;
      p[13] = act0[b][0] - act1[b][0];
      p[14] = act0[b][1] - act1[b][1];
      p[15] = ni ? rod[b] : F(1);
    }
#ifdef __wasm__
  }
  void premia() {
    int n = c.nb(), L = c.L;
    vf np = F(0);
    V3 arr = v3(F(0), F(0), F(1));
#endif
    // recompensa: ir hacia la meta con garbo
    vf mov = F(0);
    for (int b = 0; b < n; b++) {
      V3 d;
      vf r;
      metaDe(b, d, r);
      vf e = enlazada[b];
      vf vx = cv[b][0] * d.x + cv[b][1] * d.y, vy = cv[b][1] * d.x - cv[b][0] * d.y;
      vf capas = vmin(np * (1 / 3.f), F(1));
      vf tope_ = sel(e > F(.5f), r * (F(.25f) + F(.75f) * capas), vmin(r, F(TOPE_SUELTA)));
      vi quieto = r < F(.05f);
      vf t = vmax(tope_, F(.12f));
      vf av_ = vmin(vx / t, F(1)) - F(.35f) * vmin(vabs(vy) / t, F(2)) -
               F(.35f) * vmax(vx / t - F(1.15f), F(0)) * e;
      vf solo = clampv(vx * F(1 / TOPE_SUELTA), -1, 2) -
                F(.12f) * vmin(vabs(vy) * F(1 / TOPE_SUELTA), F(2));
      av_ = sel(e > F(.5f), av_, solo);
      vf qt = F(.8f) - F(2.2f) * vmin(vsqrt(vx * vx + vy * vy), F(1));
      vf R = sel(quieto, qt, av_);
      vf altu = clampv((c.ench[0][0] / f_esc() - F(.02f)) * (1 / .16f), 0, 1);
      vf pie = clampv(np - F(1.5f), 0, 1);
      R += e * pie *
           (F(.55f) * altu + F(.45f) * arr.z -
            F(.05f) * vmin(c.w[0].x * c.w[0].x + c.w[0].y * c.w[0].y, F(8)) -
            F(.25f) * vmin(c.v[0].z * c.v[0].z, F(4)));
      // lo de cada trozo
      vf loc = F(0);
      if (c.t.niv[b]) {
        vf a = c.att[b];
        vf da = act0[b][0] - act1[b][0], db = act0[b][1] - act1[b][1];
        vf tq = c.esf[b] / c.tm[b];
        V3 wr = c.w[b] - c.w[c.padre(b)];
        loc -= a * e * pie * (F(.045f) * c.aq[b] * c.aq[b] + F(.07f) * c.ar[b] * c.ar[b]);
        loc -= a * (F(.35f) + F(.65f) * e) *
               (F(.012f) * (da * da + db * db) + F(.10f) * tq * tq +
                F(.0016f) * vmin(dot(wr, wr), F(300)));
        if (c.t.niv[b] == SEG) {
          V3 vp = c.v[b] + cruz(c.w[b], c.ex[b] * c.hl[b]);
          vf sl = vsqrt(vp.x * vp.x + vp.y * vp.y) * sel(c.toca[b][0] > F(2), F(1), F(0));
          loc -= F(.12f) * vmin(sl, F(3)) * e;
          vi toc = c.toca[b][0] > F(1);
          vf pr = sel(toc & (aire[b] > F(0)), vmin(aire[b], F(.4f)) - F(.16f), F(0)) *
                  sel(quieto, F(0), F(1)) * e;
          loc += pr * 2.2f;
          aire[b] = sel(toc, F(0), aire[b] + F(DT));
        } else
          loc -= F(.22f) * vtanh(c.toca[b][0] * .05f) * e * pie;
      } else
        loc -= F(.25f) * vtanh(c.toca[b][0] * .03f) * pie;
      rec[b] = (R * .6f + loc) * .1f;
      for (int k = 0; k < W; k++)
        if (r[k] > .05f) {
          if (b == 0) {
            int q = 0;
            for (int i = 0; i < L; i++) q += c.att[c.t.cad[i]][k] > .5f;
            if (q > 7) q = 7;
            av[q] += vx[k] / tope_[k];
            an_[q]++;
            alt_ += c.ench[0][0][k];
            nalt++;
          } else if (c.t.niv[b] == 1 && e[k] < .5f) {
            avs += vx[k];
            ans++;
          }
        }
    }
  }
  vf f_esc() {
    vf a;
    for (int k = 0; k < W; k++) a[k] = f[k].esc;
    return a;
  }
  // devuelve máscara de los que acaban; los rotos (números imposibles) también
  vi acaba(vi& mal) {
    vi r = (vi)(0);
    mal = (vi)(0);
    int n = c.nb();
    for (int k = 0; k < W; k++) {
      float q = 0;
      for (int b = 0; b < n; b++)
        q +=
            fabsf(c.v[b].x[k]) + fabsf(c.v[b].y[k]) + fabsf(c.v[b].z[k]) + fabsf(c.w[b].x[k]) * .1f;
      bool m = !(q < 400) || !(fabsf(c.p[0].z[k]) < 50);
      if (m) mal[k] = -1;
      if (m || vida[k] > tope[k]) r[k] = -1;
    }
    return r;
  }
};
