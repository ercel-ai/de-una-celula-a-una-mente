// Aprendizaje por refuerzo (PPO) con memoria, escrito a mano. Un agente por trozo, todos con los
// mismos pesos.
#include "mundo.h"
#include <stdio.h>
#include <stdlib.h>
#include <chrono>
#include <thread>
#include <functional>
#include <memory>
#include <string>
#include <algorithm>
#include <atomic>
static double ya() {
  return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();
}
constexpr int T = 24;
static inline vf mix_(float a, float b, vf t) {
  return F(a) + (F(b) - F(a)) * t;
}  // los trozos sueltos se comparan entre sí, no con los que andan
struct Rollo {
  vf s0[NB][MEM], obs[T][NB][SENT], pv[T + 1][NB][PV], att[T][NB], a[T][NB][2], lp[T][NB],
      v[T + 1][NB], r[T][NB], adv[T][NB], ret[T][NB], mu[T][NB][2], mt[T][NB][2], st[NB][MEM];
  vf fin[T];
};
static int NH = 4;
template <class Fn>
static void paral(int n, Fn fn) {
  std::atomic<int> i{0};
  std::vector<std::thread> t;
  for (int h = 0; h < NH; h++)
    t.emplace_back([&, h] {
      int k;
      while ((k = i++) < n) fn(k, h);
    });
  for (auto& x : t) x.join();
}
int main(int c, char** v) {
  auto arg = [&](const char* n, double d) {
    for (int i = 1; i < c - 1; i++)
      if (!strcmp(v[i], n)) return atof(v[i + 1]);
    return d;
  };
  auto args = [&](const char* n, const char* d) -> std::string {
    for (int i = 1; i < c - 1; i++)
      if (!strcmp(v[i], n)) return v[i + 1];
    return d;
  };
  NERVIO = arg("-nervio", 1);
  RUMBO = arg("-rumbo", 1);
  const double cie0 = arg("-cie0", 0), cie1 = arg("-cie1", 0), cieA = arg("-ciea", 0),
               cieB = arg("-cieb",
                          1);  // de tics cieA a cieB, la parte de mundos «ciegos» va de cie0 a cie1
  // segunda parte: a las patas se les deja de decir hacia dónde ir. Durante «imi» decisiones imita
  // a la red que era antes, que sí lo sabía; luego sigue practicando sola
  static Pesos MA;
  const std::string maestro = args("-maestro", "");
  const double imiN = arg("-imi", 0), imiA = arg("-imi0", 0), imiB = arg("-imib", 1),
               imiX = arg("-imax", 1), imiM = arg("-imin", 0);
  const float imiS = arg("-imis", 1);
  const bool mudoM = arg("-mnervio", 1) < .5;
  double imi = 0;
  if (maestro.size()) {
    FILE* f = fopen(maestro.c_str(), "rb");
    if (!f || fread((float*)&MA, 4, NP, f) != NP) {
      puts("no puedo leer al maestro");
      return 1;
    }
    fclose(f);
  }
  const bool JUNTA =
      arg("-junta", 0) > 0;  // ensayos: sin mensajes; una sola normalización para todos
  NH = (int)arg("-h", 4);
  int NL = (int)arg("-lotes", 96), EP = (int)arg("-ep", 3), MB = (int)arg("-mb", 4);
  double prim = 0;
  double lim = arg("-tics", 1e8), lr = arg("-lr", 1e-3), ent = arg("-ent", .003),
         gam = arg("-gam", .98), lam = .95, kl0 = arg("-kl", .012), lrmin = arg("-lrmin", 5e-5),
         lrmax = arg("-lrmax", 1e-2), suave = arg("-suave", .1), lsm = arg("-lsm", -1.6);
  std::string sal = args("-o", "r"), ini = args("-i", "");
  double cur = arg("-cur", 3e7);
  double curA = arg("-cur0", 0);
  float peso_s = arg("-ps", 1.);
  double cab0 = arg("-cable", 1e18);
  Azar z{(uint64_t)arg("-sem", 1) * 7919 + 13};
  static Pesos P;
  float* p = (float*)&P;
  memset(p, 0, sizeof P);
  auto ini_ = [&](float* w, int a, int b, float g) {
    for (int i = 0; i < a * b; i++) w[i] = z.n() * g / sqrtf(a);
  };
  ini_(P.W1[0], ENT, H1, 1.3f);
  ini_(P.W2[0], H1, H2, 1.3f);
  ini_(P.Wo[0], H2, SAL, .8f);
  for (int i = 0; i < H2; i++) {
    P.Wo[i][MEM] *= .05f;
    P.Wo[i][MEM + 1] *= .05f;
  }
  ini_(P.V1[0], H2 + PV, HV, 1.3f);
  ini_(P.V2[0], HV, 1, .3f);
  for (int k = 0; k < MEM; k++) P.al[k] = -1.5f + 3.f * k / (MEM - 1);
  P.ls[0] = P.ls[1] = -.7f;
  double tics0 = 0;
  if (ini.size()) {
    FILE* f = fopen(ini.c_str(), "rb");
    if (!f || fread(p, 4, NP, f) != NP) {
      puts("no puedo leer");
      return 1;
    }
    double t;
    if (fread(&t, 8, 1, f) == 1) tics0 = t;
    fclose(f);
    if (arg("-ls", 9) < 9) P.ls[0] = P.ls[1] = arg("-ls", 0);
  }
  static float m1[NP], m2[NP];
  double paso = 0;
  Suelos su;
  su.crea(32, 99);
  Mando md;
  std::vector<std::unique_ptr<Mundo>> M(NL);
  std::vector<std::unique_ptr<Rollo>> R(NL);
  const int pl[8] = {4, 5, 6, 4, 3, 5, 4, 6};
  for (int i = 0; i < NL; i++) {
    M[i].reset(new (std::align_val_t(64)) Mundo);
    R[i].reset(new (std::align_val_t(64)) Rollo);
    M[i]->crea(pl[i % 8], i * 1234567ull + arg("-sem", 1) * 99991, &su, &md);
  }
  struct Hilo {
    Pesos G;
    double kl, nk, pl, vl, en, sat, ei[2], en2[2], em[2];
    Paso z[T];
  };
  std::vector<std::unique_ptr<Hilo>> H(NH);
  for (auto& h : H) h.reset(new (std::align_val_t(64)) Hilo);
  static Tras tr;
  double tics = tics0, t0 = ya(), tl = t0,
         prox = arg("-guarda", 0) > 0 ? tics0
                : tics0               ? tics0 * 1.25
                                      : 1;
  int it = 0;
  auto guarda = [&](std::string n) {
    FILE* f = fopen(n.c_str(), "wb");
    fwrite(p, 4, NP, f);
    fwrite(&tics, 8, 1, f);
    fclose(f);
  };
  while (tics < lim) {
    double u = std::min(1., std::max(0., (tics - curA) / cur));
    md.suelo = u;
    md.rotura = std::min(1., .6 + u);
    md.empuje = u;
    CIEGAS = cie1 > 0
                 ? cie0 + (cie1 - cie0) * std::min(1., std::max(0., (tics - cieA) / (cieB - cieA)))
                 : 0;
    md.cable = std::min(1., std::max(0., (tics - cab0) / 4e6));
    if (tics >= prox) {
      char b[256];
      snprintf(b, 256, "%s_%011.0f.bin", sal.c_str(), tics);
      guarda(b);
      prox = arg("-guarda", 0) > 0 ? tics + arg("-guarda", 0) * (prim += prim * .35 + .02)
                                   : std::max(tics * 1.25, 1e5);
    }
    if (maestro.size() && imiN > 0)
      imi = std::min(imiX, std::max(imiM, 1 - std::max(0., tics - tics0 - imiA) / imiN));
    float sg[2] = {expf(P.ls[0]), expf(P.ls[1])};
    paral(NL, [&](int l, int h) {
      Mundo& m = *M[l];
      Rollo& r = *R[l];
      Paso& zz = H[h]->z[0];
      int n = m.c.nb();
      memcpy(r.s0, m.s, sizeof m.s);
      for (int t = 0; t < T; t++) {
        vf s1[NB][MEM], mu[NB][2], a[NB][2];
        memcpy(r.obs[t], m.obs, sizeof m.obs);
        memcpy(r.pv[t], m.pv, sizeof m.pv);
        memcpy(r.att[t], m.c.att, sizeof m.c.att);
        piensa(P, m.c.L, m.obs, m.c.att, m.s, s1, mu, zz);
        valora(P, m.c.L, m.pv, zz);
        memcpy(r.v[t], zz.v, sizeof zz.v);
        memcpy(r.mu[t], mu, sizeof mu);
        if (imi > 0) {
          static thread_local Paso zm;
          vf ob[NB][SENT], s2[NB][MEM], at[NB];
          memcpy(ob, m.obs, sizeof ob);
          for (int b = 0; b < n; b++) {
            at[b] = mudoM ? F(0) : m.c.att[b];
            for (int x = 0; x < 3; x++) ob[b][3 + x] = m.guia[b][x];
          }
          piensa(MA, m.c.L, ob, at, r.st, s2, r.mt[t], zm);
          memcpy(r.st, s2, sizeof s2);
        }
        for (int b = 0; b < n; b++) {
          r.lp[t][b] = F(0);
          for (int x = 0; x < 2; x++) {
            vf e;
            for (int k = 0; k < W; k++) e[k] = m.z.n();
            a[b][x] = mu[b][x] + e * sg[x];
            r.lp[t][b] -= e * e * .5f + F(P.ls[x]);
          }
        }
        memcpy(r.a[t], a, sizeof a);
        memcpy(m.s, s1, sizeof s1);
        m.actua(a);
        m.fisica();
        m.azares();
        vi mal, f;
        f = m.acaba(mal);
        if (alguno(mal)) {
          for (int k = 0; k < W; k++)
            if (mal[k]) m.nace(k);
        }
        m.mide();
        for (int b = 0; b < n; b++) r.r[t][b] = sel(mal, F(-1), clampv(m.rec[b], -1, 1));
        r.fin[t] = sel(f, F(1), F(0));
        if (imi > 0)
          for (int b = 0; b < n; b++)
            for (int k = 0; k < MEM; k++) r.st[b][k] *= F(1) - r.fin[t];
        vi corte = f & ~mal;
        if (alguno(corte)) {  // se acaba el tiempo, no la vida: se añade lo que valía seguir
          vf s2[NB][MEM];
          piensa(P, m.c.L, m.obs, m.c.att, m.s, s2, mu, zz);
          valora(P, m.c.L, m.pv, zz);
          for (int b = 0; b < n; b++) r.r[t][b] += sel(corte, zz.v[b] * (float)gam, F(0));
          for (int k = 0; k < W; k++)
            if (corte[k]) m.nace(k);
          m.mide();
        }
      }
      {
        vf s1[NB][MEM], mu[NB][2];
        piensa(P, m.c.L, m.obs, m.c.att, m.s, s1, mu, zz);
        valora(P, m.c.L, m.pv, zz);
        memcpy(r.v[T], zz.v, sizeof zz.v);
      }
      for (int b = 0; b < n; b++) {
        vf g = F(0);
        for (int t = T - 1; t >= 0; t--) {
          vf nf = F(1) - r.fin[t];
          vf d = r.r[t][b] + r.v[t + 1][b] * nf * (float)gam - r.v[t][b];
          g = d + g * nf * (float)(gam * lam);
          r.adv[t][b] = g;
          r.ret[t][b] = g + r.v[t][b];
        }
      }
    });
    double tn = 0;
    for (int l = 0; l < NL; l++) tn += T * W;
    tics += tn;
    double kls = 0, nks = 0, pls = 0, vls = 0, sats = 0;
    std::vector<int> ord(NL);
    for (int i = 0; i < NL; i++) ord[i] = i;
    for (int e = 0; e < EP; e++) {
      for (int i = NL - 1; i > 0; i--) std::swap(ord[i], ord[z.u() % (i + 1)]);
      for (int mb = 0; mb < MB; mb++) {
        int a0 = mb * NL / MB, a1 = (mb + 1) * NL / MB;
        trasponer(P, tr);
        double sa[2] = {}, sq[2] = {}, nn[2] = {};
        for (int i = a0; i < a1; i++) {
          Rollo& r = *R[ord[i]];
          int n = M[ord[i]]->c.nb();
          for (int t = 0; t < T; t++)
            for (int b = 1; b < n; b++) {
              vf u = r.pv[t][b][0];
              for (int q = 0; q < 2; q++) {
                vf w = r.att[t][b] * (q ? u : F(1) - u), x = r.adv[t][b];
                sa[q] += suma(x * w);
                sq[q] += suma(x * x * w);
                nn[q] += suma(w);
              }
            }
        }
        float med[2], des[2];
        double na = nn[0] + nn[1];
        if (JUNTA) {
          sa[0] = sa[1] = sa[0] + sa[1];
          sq[0] = sq[1] = sq[0] + sq[1];
          nn[0] = nn[1] = nn[0] + nn[1];
        }
        for (int q = 0; q < 2; q++) {
          double k = std::max(1., nn[q]);
          med[q] = sa[q] / k;
          des[q] = sqrt(std::max(1e-8, sq[q] / k - med[q] * med[q]));
        }
        double nt = 0;
        for (int i = a0; i < a1; i++) nt += T * W * M[ord[i]]->c.nb();
        for (auto& h : H) {
          memset(&h->G, 0, sizeof(Pesos));
          h->kl = h->nk = h->pl = h->vl = h->en = h->sat = 0;
        }
        if (e == 0 && mb == 0)
          for (auto& h : H)
            for (int q = 0; q < 2; q++) h->ei[q] = h->en2[q] = h->em[q] = 0;
        float is2[2] = {expf(-2 * P.ls[0]), expf(-2 * P.ls[1])};
        paral(a1 - a0, [&](int i, int hh) {
          Hilo& h = *H[hh];
          int l = ord[a0 + i];
          Rollo& r = *R[l];
          int L = M[l]->c.L, n = 1 + L * SEG;
          vf s[NB][MEM], s1[NB][MEM], mu[NB][2];
          memcpy(s, r.s0, sizeof s);
          static thread_local vf dm[T][NB][2], dv[T][NB];
          for (int t = 0; t < T; t++) {
            Paso& q = h.z[t];
            piensa(P, L, r.obs[t], r.att[t], s, s1, mu, q);
            valora(P, L, r.pv[t], q);
            vf viva = F(1) - r.fin[t];
            for (int b = 0; b < n; b++)
              for (int k = 0; k < MEM; k++) s[b][k] = s1[b][k] * viva;
            for (int b = 0; b < n; b++) {
              vf w = b ? r.att[t][b] : F(0);
              vf lp = F(0), d[2];
              for (int x = 0; x < 2; x++) {
                d[x] = r.a[t][b][x] - mu[b][x];
                lp -= d[x] * d[x] * (.5f * is2[x]) + F(P.ls[x]);
              }
              vf dif = clampv(lp - r.lp[t][b], -3, 3), ra;
              for (int k = 0; k < W; k++) ra[k] = expf(dif[k]);
              vf jun = r.pv[t][b][0];
              vf A = (r.adv[t][b] - mix_(med[0], med[1], jun)) *
                     mix_(peso_s / des[0], 1 / des[1], jun);
              vi lib = ((A > F(0)) & (ra < F(1.2f))) | ((A <= F(0)) & (ra > F(.8f)));
              vf g = sel(lib, -A * ra, F(0)) * w * (float)(1 / na);
              for (int x = 0; x < 2; x++) {
                dm[t][b][x] = g * d[x] * is2[x] * (float)(1 - imi);
                if (imi > 0) {
                  vf u = r.pv[t][b][0], ee = mu[b][x] - r.mt[t][b][x];
                  for (int q = 0; q < 2; q++) {
                    vf ww = w * (q ? u : F(1) - u);
                    h.ei[q] += suma(ee * ee * ww);
                    h.em[q] += suma(r.mt[t][b][x] * r.mt[t][b][x] * ww);
                    h.en2[q] += suma(ww);
                  }
                }
                if (imi > 0)
                  dm[t][b][x] += clampv(mu[b][x] - r.mt[t][b][x], -1, 1) * w * mix_(imiS, 1, jun) *
                                 (float)(imi * imiB * is2[x] / na);
                h.G.ls[x] += suma(g * (d[x] * d[x] * is2[x] - F(1))) - (float)(ent * suma(w) / na);
                vf ex = mu[b][x] - clampv(mu[b][x], -1, 1);
                dm[t][b][x] += ex * w * (float)(.02 / na);
                h.sat += suma(vabs(ex) * w);
              }
              h.pl += suma(-A * ra * w) / na;
              h.kl += suma((ra - F(1) - dif) * w);
              h.nk += suma(w);
              vf ev = q.v[b] - r.ret[t][b];
              dv[t][b] = ev * (float)(1.0 / nt);
              h.vl += suma(ev * ev) / nt;
            }
          }
          // gestos suaves: que lo que pide ahora se parezca a lo que pidió antes
          for (int t = 1; t < T; t++) {
            vf viva = F(1) - r.fin[t - 1];
            for (int b = 1; b < n; b++)
              for (int x = 0; x < 2; x++) {
                vf e = (h.z[t].o[b][MEM + x] - h.z[t - 1].o[b][MEM + x]) * viva * r.att[t][b] *
                       (float)(suave / na);
                dm[t][b][x] += e;
                dm[t - 1][b][x] -= e;
              }
          }
          vf g1[NB][MEM], g0[NB][MEM];
          memset(g1, 0, sizeof g1);
          for (int t = T - 1; t >= 0; t--) {
            vf viva = F(1) - r.fin[t];
            for (int b = 0; b < n; b++)
              for (int k = 0; k < MEM; k++) g1[b][k] *= viva;
            memset(g0, 0, sizeof g0);
            aprende(P, tr, L, r.att[t], h.z[t], g1, g0, dm[t], dv[t], h.G);
            memcpy(g1, g0, sizeof g0);
          }
        });
        float* g = (float*)&H[0]->G;
        for (int h = 1; h < NH; h++) {
          float* q = (float*)&H[h]->G;
          for (int i = 0; i < NP; i++) g[i] += q[i];
        }
        double kl = 0, nk = 0;
        for (auto& h : H) {
          kl += h->kl;
          nk += h->nk;
          pls += h->pl;
          vls += h->vl;
          sats += h->sat;
        }
        kls += kl;
        nks += nk;
        double gn = 0;
        for (int i = 0; i < NP; i++) gn += (double)g[i] * g[i];
        gn = sqrt(gn);
        if (!(gn < 1e9)) {
          puts("gradiente roto");
          return 1;
        }
        double cl = std::min(1., 1. / gn);
        paso++;
        double k1 = 1 - pow(.9, paso), k2 = 1 - pow(.999, paso);
        for (int i = 0; i < NP; i++) {
          double x = g[i] * cl;
          m1[i] = .9f * m1[i] + .1f * x;
          m2[i] = .999f * m2[i] + .001f * x * x;
          p[i] -= lr * (m1[i] / k1) / (sqrt(m2[i] / k2) + 1e-6);
        }
        for (int x = 0; x < 2; x++) P.ls[x] = fminf(fmaxf(P.ls[x], (float)lsm), 0.f);
      }
      double k = kls / nks;
      if (k > kl0 * 2.5 && imi <= .05) break;
    }
    double k = kls / nks;
    if (imi > .05) {
    } else if (k > kl0 * 1.6)
      lr = std::max(lrmin, lr / 1.4);
    else if (k < kl0 * .6)
      lr = std::min(lrmax, lr * 1.2);
    if (++it % 20 == 0) {
      double av[8] = {}, an[8] = {}, as = 0, ns = 0, al = 0, nl = 0;
      for (auto& m : M) {
        for (int i = 0; i < 8; i++) {
          av[i] += m->av[i];
          an[i] += m->an_[i];
          m->av[i] = m->an_[i] = 0;
        }
        as += m->avs;
        ns += m->ans;
        al += m->alt_;
        nl += m->nalt;
        m->avs = m->ans = m->alt_ = m->nalt = 0;
      }
      double y = ya();
      printf("%6d %7.2fM %4.0fk/s kl %.4f lr %.5f v %.4f sat %.3f s %.2f %.2f | patas", it,
             tics / 1e6, 20 * tn / (y - tl) / 1e3, k, lr, vls / (EP * MB), sats / nks,
             expf(P.ls[0]), expf(P.ls[1]));
      for (int i = 1; i < 7; i++) printf(" %d:%.2f", i, an[i] ? av[i] / an[i] : 0.);
      printf(" suelta %.3f alt %.3f dif %.2f min %.1f\n", ns ? as / ns : 0, al / nl, u,
             (y - t0) / 60);
      if (imi > 0) {
        double a[6] = {};
        for (auto& h : H)
          for (int q = 0; q < 2; q++) {
            a[q] += h->ei[q];
            a[2 + q] += h->em[q];
            a[4 + q] += h->en2[q];
          }
        printf(
            "       imita %.2f: error sueltas %.4f de %.4f (n %.0f), unidas %.4f de %.4f (n "
            "%.0f)\n",
            imi, a[0] / a[4], a[2] / a[4], a[4], a[1] / a[5], a[3] / a[5], a[5]);
      }
      fflush(stdout);
      tl = y;
      guarda(sal + "_ult.bin");
    }
  }
  guarda(sal + "_fin.bin");
}
