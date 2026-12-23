#include "mundo.h"
#include <stdio.h>
#include <stdlib.h>
#include <thread>
#include <vector>
#include <algorithm>
// Marcha escrita a mano: una onda por pata, sin red. 13 numeros, buscados probando y quedandose con
// los que mejor andan.
// La idea y la primera version son del hilo que juzga la obra; aqui se busca mas rato, y con
// «rotas=1» tambien se busca con una pata recien perdida.
// clang++ -O3 -march=native -ffast-math -std=c++20 marcha-a-mano.cpp -o mano -lpthread ; ./mano
// vueltas semilla rotas salida.json   (con mundo.h, cuerpo.h y vec.h al lado)
enum { NPAR = 13 };
struct Gen {
  float p[NPAR];
};
static Suelos su;
static Mando md;
// lotes de 16 cuerpos sorteados como en el examen
static void prep(Mundo& m, int L, uint64_t sem, float amp) {
  m.crea(L, sem, &su, &md);
  Azar u{sem * 77 + 5};
  for (int k = 0; k < W; k++) {
    m.c.amp[k] = 0;
    m.c.mu[k] = .5f + .7f * u.f();
    m.c.g[k] = 9.81f;
    m.c.alt[k] = su.h[0].data();
    Forma& f = m.f[k];
    float e = .85f + .3f * u.f(), a0 = u.f() * 6.2832f;
    f.esc = e;
    f.R = .24f * (.88f + .24f * u.f()) * e;
    f.l[0] = .3f * (.82f + .38f * u.f()) * e;
    f.l[1] = .3f * (.82f + .38f * u.f()) * e;
    f.l[2] = .28f * (.82f + .38f * u.f()) * e;
    f.r[0] = .062f * e;
    f.r[1] = .05f * e;
    f.r[2] = .038f * e;
    float fu = .85f + .35f * u.f();
    for (int i = 0; i < PATAS; i++) f.ang[i] = a0 + (i + (u.f() - .5f) * .5f) * 6.2832f / L;
    masas(m.c, k, f, fu);
    for (int b = 1; b < NB; b++) {
      m.c.att[b][k] = 1;
      m.c.rig[b][k] = 1;
    }
    ponq(m.c.q[0], k, {0, 0, 0, 1});
    pon3(m.c.p[0], k, 0, 0, .6f);
    pon3(m.c.v[0], k, 0, 0, 0);
    pon3(m.c.w[0], k, 0, 0, 0);
    for (int i = 0; i < PATAS; i++) {
      colocaPata(m.c, k, i, 0, 0, 0);
      if (i >= L)
        for (int s = 0; s < SEG; s++) pon3(m.c.p[1 + i * SEG + s], k, 300 + i * 3, s * 2, .1f);
      m.rod[2 + i * SEG][k] = 1;
    }
  }
}
static thread_local float ALT[W], UPZ[W], LAT[W];
static thread_local bool volc = false;
static void corre(const Gen& g, int L, uint64_t sem, float* v, int quita = -1) {
  vf sh = F(0), su_ = F(0);
  int nh = 0;
  auto* pm = new (std::align_val_t(64)) Mundo;
  Mundo& m = *pm;
  prep(m, L, sem, 0);
  if (volc) {
    Azar u{sem + 3};
    for (int k = 0; k < W; k++) {
      float a = 1.2f + u.f() * 3.6f, b = u.f() * 6.28f;
      ponq(m.c.q[0], k, {sinf(a / 2) * cosf(b), sinf(a / 2) * sinf(b), 0, cosf(a / 2)});
      for (int i = 0; i < L; i++) colocaPata(m.c, k, i, 0, 0, 0);
    }
  }
  vf x0, x1;
  vf a[NB][2];
  memset(a, 0, sizeof a);
  const float* p = g.p;
  int T0 = 180, T1 = 480;
  int n0 = quita >= 0 ? 180 : 0;
  for (int t = 0; t < T1 + n0; t++) {
    if (t == T0 && quita >= 0)
      for (int k = 0; k < W; k++) m.c.att[1 + ((quita + k) % L) * SEG][k] = 0;
    if (t == T0 + (quita >= 0 ? 60 : 0)) x0 = m.c.p[0].x;
    if (quita >= 0 && t == T0 + 300) {
      x1 = m.c.p[0].x;
      break;
    }
    V3 d = rotT(m.c.q[0], v3(F(1), F(0), F(0)));
    float fr = 1.5f + 2.5f * fabsf(p[0]);
    for (int i = 0; i < L; i++) {
      float ph = 6.2832f * (fr * t * DT + i *
                                              ((p[1] > .33f    ? 1.f
                                                : p[1] > -.33f ? 2.f
                                                               : (L % 2 ? 3.f : 3.f))) /
                                              L);
      float c = cosf(ph), s = sinf(ph), up = s > 0 ? s : 0;
      for (int k = 0; k < W; k++) {
        float A = m.f[k].ang[i], ca = cosf(A), sa = sinf(A);
        float dx = d.x[k], dy = d.y[k];
        float tan_ = -sa * dx + ca * dy, rad = ca * dx + sa * dy;
        a[1 + i * 3][0][k] = p[2] * up + p[3] * rad * c + p[4] * .6f;
        a[1 + i * 3][1][k] = p[5] * tan_ * c * 1.3f;
        a[2 + i * 3][0][k] = p[6] * up + p[7] * rad * c + p[8] * .6f;
        a[2 + i * 3][1][k] = p[9] * tan_ * c;
        a[3 + i * 3][0][k] = p[10] * up + p[11] * rad * c + p[12] * .6f;
      }
    }
    m.actua(a);
    m.fisica();
    if (t >= T0) {
      sh += m.c.p[0].z;
      su_ += rot(m.c.q[0], v3(F(0), F(0), F(1))).z;
      nh++;
    }
  }
  if (quita < 0) x1 = m.c.p[0].x;
  for (int k = 0; k < W; k++) {
    ALT[k] = sh[k] / nh;
    UPZ[k] = su_[k] / nh;
    LAT[k] = fabsf(m.c.p[0].y[k]);
  }
  float dt = quita >= 0 ? 8.f : 10.f;
  for (int k = 0; k < W; k++) {
    float q = (x1[k] - x0[k]) / dt;
    v[k] = q == q && fabsf(q) < 20 ? q : -9;
  }
  ::operator delete(pm, std::align_val_t(64));
}
static double ha = 0, hu = 0, hl_ = 0;
int main(int c, char** v) {
  setvbuf(stdout, 0, _IOLBF, 0);
  int gens = atoi(v[1]);
  const bool rotas = atoi(v[3]) > 0, vuelca = atoi(v[3]) > 1;
  su.h.assign(1, std::vector<float>(NSUELO * NSUELO, 0.f));
  md = {0, 0, 0, 0};
  Azar z{(uint64_t)atoi(v[2])};
  Gen best;
  float bf = -9;
  for (auto& x : best.p) x = z.r(-1, 1);
  int P = 64;
  float sig = .35f;
  std::vector<Gen> el;
  auto eval = [&](const Gen& g, int nl, uint64_t sem, std::vector<float>* o) {
    float s = 0;
    int n = 0;
    for (int l = 0; l < nl; l++) {
      float r[W];
      corre(g, 5, sem + l, r);
      for (int k = 0; k < W; k++) {
        float q = r[k];
        s += 1 - fabsf(std::max(-1.f, std::min(q, 3.f)) - 1) - .5f * (1 - UPZ[k]) -
             .3f * std::max(0.f, .4f - ALT[k]) / .4f - .02f * LAT[k];
        n++;
        if (o) {
          o->push_back(q);
          ha += ALT[k];
          hu += UPZ[k];
          hl_ += LAT[k];
        }
      }
    }
    return s / n;
  };
  for (int g = 0; g < gens; g++) {
    std::vector<Gen> pob(P);
    std::vector<float> fi(P);
    for (int i = 0; i < P; i++) {
      if (g < 2) {
        for (auto& x : pob[i].p) x = z.r(-1, 1);
      } else {
        const Gen& a = el[z.u() % el.size()];
        pob[i] = a;
        for (auto& x : pob[i].p) {
          x += z.n() * sig;
          x = x < -1.3f ? -1.3f : x > 1.3f ? 1.3f : x;
        }
      }
    }
    std::vector<std::thread> th;
    for (int h = 0; h < 4; h++)
      th.emplace_back([&, h] {
        for (int i = h; i < P; i += 4) {
          fi[i] = eval(pob[i], 1, 1000 + (g % 24), 0);
          if (rotas) {
            float r[W], s = 0;
            corre(pob[i], 5, 5000 + (g % 24), r, g % 5);
            for (int k = 0; k < W; k++)
              s += 1 - fabsf(std::max(-1.f, std::min(r[k], 3.f)) - 1) - .5f * (1 - UPZ[k]) -
                   .3f * std::max(0.f, .4f - ALT[k]) / .4f;
            fi[i] = .5f * fi[i] + .5f * s / W;
          }
          if (vuelca) {
            volc = true;
            float r[W], s = 0;
            corre(pob[i], 5, 7000 + (g % 24), r);
            volc = false;
            for (int k = 0; k < W; k++)
              s += 1 - fabsf(std::max(-1.f, std::min(r[k], 3.f)) - 1) - .5f * (1 - UPZ[k]) -
                   .3f * std::max(0.f, .4f - ALT[k]) / .4f;
            fi[i] = .67f * fi[i] + .33f * s / W;
          }
        }
      });
    for (auto& t : th) t.join();
    std::vector<int> o(P);
    for (int i = 0; i < P; i++) o[i] = i;
    std::sort(o.begin(), o.end(), [&](int a, int b) { return fi[a] > fi[b]; });
    std::vector<Gen> ne;
    for (int i = 0; i < 10; i++) ne.push_back(pob[o[i]]);
    ne.push_back(best);
    el = ne;
    if (g % 10 == 9 ||
        g == gens - 1) { /* el mejor se elige con 160 cuerpos aparte, no con los del examen */
      std::vector<float> nt(10);
      std::vector<std::thread> t2;
      for (int h = 0; h < 4; h++)
        t2.emplace_back([&, h] {
          for (int i = h; i < 10; i += 4) {
            float a = eval(ne[i], 10, 40000, 0);
            if (rotas) {
              float s = 0;
              for (int l = 0; l < 10; l++) {
                float r[W];
                corre(ne[i], 5, 41000 + l, r, l % 5);
                for (int k = 0; k < W; k++)
                  s += 1 - fabsf(std::max(-1.f, std::min(r[k], 3.f)) - 1) - .5f * (1 - UPZ[k]) -
                       .3f * std::max(0.f, .4f - ALT[k]) / .4f;
              }
              a = .5f * a + .5f * s / 160;
            }
            if (vuelca) {
              volc = true;
              float s = 0;
              for (int l = 0; l < 10; l++) {
                float r[W];
                corre(ne[i], 5, 42000 + l, r);
                for (int k = 0; k < W; k++)
                  s += 1 - fabsf(std::max(-1.f, std::min(r[k], 3.f)) - 1) - .5f * (1 - UPZ[k]) -
                       .3f * std::max(0.f, .4f - ALT[k]) / .4f;
              }
              volc = false;
              a = .67f * a + .33f * s / 160;
            }
            nt[i] = a;
          }
        });
      for (auto& t : t2) t.join();
      for (int i = 0; i < 10; i++)
        if (nt[i] > bf) {
          bf = nt[i];
          best = ne[i];
        }
      printf("  vuelta %d, el mejor hasta ahora %.3f\n", g, bf);
    }
    sig = std::max(.05f, sig * .95f);
  }
  std::vector<float> r;
  eval(best, 12, 900000, &r);
  std::sort(r.begin(), r.end());
  double s = 0;
  int par = 0;
  for (float q : r) {
    s += q;
    par += q < .2f;
  }
  printf("altura %.2f derecho %.2f desvio lateral en 16 s %.2f\n", ha / r.size(), hu / r.size(),
         hl_ / r.size());
  printf("EXAMEN mano 192 cuerpos nuevos: media %.2f p10 %.2f p90 %.2f parados %d\n", s / r.size(),
         r[19], r[172], par);
  std::vector<float> w;
  for (int l = 0; l < 12; l++) {
    float q[W];
    corre(best, 5, 900000 + l, q, l % 5);
    for (float x : q) w.push_back(x);
  }
  s = 0;
  par = 0;
  for (float q : w) {
    s += q;
    par += q < .2f;
  }
  {
    int m5 = 0;
    for (float q : r) m5 += q >= .5f;
    printf("avanzan 5 m en 10 s: %d de 192\n", m5);
  }
  printf("recien perdida una: media %.2f parados %d\n", s / w.size(), par);
  FILE* J = fopen(v[4], "w");
  auto pon = [&](const char* n, const std::vector<float>& q, const char* f) {
    fprintf(J, "\"%s\":[", n);
    for (size_t i = 0; i < q.size(); i++) fprintf(J, "%s%.2f", i ? "," : "", q[i]);
    fprintf(J, "]%s", f);
  };
  fprintf(J, "{\"vueltas\":%d,\"semilla\":%s,\"rotas\":%s,\"numeros\":[", gens, v[2], v[3]);
  for (int i = 0; i < NPAR; i++) fprintf(J, "%s%.3f", i ? "," : "", best.p[i]);
  fprintf(J, "],");
  pon("llano", r, ",");
  pon("una", w, ",");
  volc = true;
  w.clear();
  for (int l = 0; l < 12; l++) {
    float q[W];
    corre(best, 5, 900000 + l, q);
    for (float x : q) w.push_back(x);
  }
  s = 0;
  par = 0;
  for (float q : w) {
    s += q;
    par += q < .2f;
  }
  printf("empieza volcada: media %.2f parados %d\n", s / w.size(), par);
  pon("volcada", w, "");
  for (int L : {3, 4, 6}) {
    w.clear();
    volc = false;
    for (int l = 0; l < 12; l++) {
      float q[W];
      corre(best, L, 900000 + l, q);
      for (float x : q) w.push_back(x);
    }
    s = 0;
    par = 0;
    for (float q : w) {
      s += q;
      par += q < .2f;
    }
    printf("con %d patas: media %.2f parados %d\n", L, s / w.size(), par);
    char n[20];
    snprintf(n, 20, "patas%d", L);
    fprintf(J, ",");
    pon(n, w, "");
  }
  fprintf(J, "}\n");
  fclose(J);
  for (float x : best.p) printf("%.2f ", x);
  puts("");
}
