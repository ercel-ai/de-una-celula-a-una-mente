// El entrenador de la que escribe: un autómata celular neuronal, con las derivadas escritas a mano.
//
//   g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp -DHIDN=128 nca.cpp -o nca
//   ./nca salida.bin minutos entrada.bin ritmo d1 d2 lote LO HI
//
// Lee T.bin (las formas), S.bin (la célula de la que nace cada una) y peso.bin (cuánto practica cada una),
// que escribe targets.py. El ritmo baja a 0,35 en la vuelta d1 y a 0,1 en la d2. Cada vuelta entrena
// «lote» hojas durante un número de pasos al azar entre LO y HI.
//
// La hoja: 40 x 40 células con un marco vacío alrededor, para no preguntar por los bordes. Cada célula son
// 16 números: 0 cuánta letra hay, 1 relieve, 2 tono, y trece más que usa como quiere. Los 16 caben en un
// registro de AVX-512, y por eso todo va de célula en célula.
#include <immintrin.h>
#include <omp.h>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cmath>
#include <vector>
#include <algorithm>
#include <random>
#include <chrono>
using namespace std;
constexpr int S = 40, C = 16, H = HIDN, Y = 48, R = S + 2, HV = H / 16;
int N;
typedef float f;
// Todos los números que se aprenden. Lo que ve una célula son 48: sus 16 y cuánto cambian de izquierda a
// derecha y de arriba abajo. W1 y b1 los pasan a H números intermedios y W2 los convierte en el cambio.
// G es lo único propio de cada forma: H números que se suman a b1.
struct alignas(64) Par {
  f W1[Y][H];
  f b1[H];
  f W2[H][C];
  f G[64][H];
};
constexpr size_t NP = sizeof(Par) / 4;
static Par P, M1, M2;
vector<f> T;
vector<int> SD;
struct Rng {
  uint64_t s;
  uint32_t n() {
    s ^= s << 13;
    s ^= s >> 7;
    s ^= s << 17;
    return s >> 32;
  }
  f u() { return n() * 2.3283064e-10f; }
};
// Lo que hay que recordar de un paso para poder recorrerlo hacia atrás: qué células cambiaron, lo que
// vieron (y), los números intermedios (h) y cuáles quedaron vivas (m).
struct Tape {
  int n;
  vector<int> idx;
  vector<f> y, h;
  vector<uint8_t> m;
};
struct Work {
  Par g;
  vector<Tape> t;
  vector<f> x, gx, gn;
};
inline int id(int i, int j) {
  return ((i + 1) * R + j + 1);
}
// Una célula está viva si ella o una vecina tiene bastante letra. Lo demás se borra en cada paso: así solo
// se crece desde el borde de lo que ya hay.
static void alive(const f* x, uint8_t* o) {  // R*R -> S*S
  static thread_local f a[R * R], b[R * R];
  for (int i = 0; i < R * R; i++) a[i] = x[i * C];
  for (int i = 0; i < R; i++)
    for (int j = 1; j <= S; j++)
      b[i * R + j] = max(max(a[i * R + j - 1], a[i * R + j]), a[i * R + j + 1]);
  for (int i = 0; i < S; i++)
    for (int j = 0; j < S; j++) {
      int k = id(i, j);
      o[i * S + j] = max(max(b[k - R], b[k]), b[k + R]) > .1f;
    }
}
// Un paso de la hoja. Cambia la mitad de las células vivas, elegidas al azar: así no dependen de ir a la vez.
static void fwd(const Par& p, const f* g, f* x, Tape& t, Rng& r) {
  t.idx.resize(S * S);
  t.y.resize(S * S * Y + 16);
  t.h.resize(S * S * H + 16);
  t.m.resize(S * S);
  static thread_local uint8_t pre[S * S], post[S * S];
  static thread_local vector<f> d;
  d.resize(S * S * C);
  alive(x, pre);
  int n = 0;
  __m512 e = _mm512_set1_ps(.125f), two = _mm512_set1_ps(2);
  f *yy = (f*)(((uintptr_t)t.y.data() + 63) & ~63ull),
    *hh = (f*)(((uintptr_t)t.h.data() + 63) & ~63ull);
  for (int i = 0; i < S * S; i++)
    if (pre[i] && (r.n() & 1)) {
      int k = id(i / S, i % S);
      t.idx[n] = k;
      f* y = yy + n * Y;
      const f* q = x + k * C;
      constexpr int U = R * C;
#define L(o) _mm512_loadu_ps(q + (o))
      __m512 a = L(-U - C), b = L(-U), c = L(-U + C), dd = L(-C), ff = L(C), gg = L(U - C),
             hh2 = L(U), ii = L(U + C);
      _mm512_store_ps(y, L(0));
      _mm512_store_ps(
          y + 16, _mm512_mul_ps(e, _mm512_sub_ps(_mm512_add_ps(_mm512_fmadd_ps(two, ff, c), ii),
                                                 _mm512_add_ps(_mm512_fmadd_ps(two, dd, a), gg))));
      _mm512_store_ps(
          y + 32, _mm512_mul_ps(e, _mm512_sub_ps(_mm512_add_ps(_mm512_fmadd_ps(two, hh2, gg), ii),
                                                 _mm512_add_ps(_mm512_fmadd_ps(two, b, a), c))));
      n++;
    }
  t.n = n;
  alignas(64) f bg[H];
  for (int k = 0; k < H; k++) bg[k] = p.b1[k] + g[k];
  for (int i = 0; i < n; i++) {
    const f* y = yy + i * Y;
    f* h = hh + i * H;
    for (int b = 0; b < HV; b += 4) {
      __m512 a0 = _mm512_load_ps(bg + b * 16), a1 = _mm512_load_ps(bg + b * 16 + 16),
             a2 = _mm512_load_ps(bg + b * 16 + 32), a3 = _mm512_load_ps(bg + b * 16 + 48);
      for (int k = 0; k < Y; k++) {
        __m512 v = _mm512_set1_ps(y[k]);
        const f* w = p.W1[k] + b * 16;
        a0 = _mm512_fmadd_ps(v, _mm512_load_ps(w), a0);
        a1 = _mm512_fmadd_ps(v, _mm512_load_ps(w + 16), a1);
        a2 = _mm512_fmadd_ps(v, _mm512_load_ps(w + 32), a2);
        a3 = _mm512_fmadd_ps(v, _mm512_load_ps(w + 48), a3);
      }
      __m512 z = _mm512_setzero_ps();
      _mm512_store_ps(h + b * 16, _mm512_max_ps(a0, z));
      _mm512_store_ps(h + b * 16 + 16, _mm512_max_ps(a1, z));
      _mm512_store_ps(h + b * 16 + 32, _mm512_max_ps(a2, z));
      _mm512_store_ps(h + b * 16 + 48, _mm512_max_ps(a3, z));
    }
    __m512 a[4] = {_mm512_setzero_ps(), _mm512_setzero_ps(), _mm512_setzero_ps(),
                   _mm512_setzero_ps()};
    for (int k = 0; k < H; k += 4)
      for (int u = 0; u < 4; u++)
        a[u] = _mm512_fmadd_ps(_mm512_set1_ps(h[k + u]), _mm512_load_ps(p.W2[k + u]), a[u]);
    _mm512_storeu_ps(&d[i * C],
                     _mm512_add_ps(_mm512_add_ps(a[0], a[1]), _mm512_add_ps(a[2], a[3])));
  }
  for (int i = 0; i < n; i++) {
    f* q = x + t.idx[i] * C;
    for (int c = 0; c < C; c++) q[c] += d[i * C + c];
  }
  alive(x, post);
  for (int i = 0; i < S * S; i++) {
    t.m[i] = pre[i] && post[i];
    if (!t.m[i]) memset(x + id(i / S, i % S) * C, 0, C * 4);
  }
}
// El mismo paso hacia atrás: gx entra con cuánto cambia el error por cada número de la hoja al acabar el
// paso y sale con lo mismo al empezarlo. De camino suma en g lo que toca a cada número de la red.
// La máscara de vivas se trata como fija, y las células que no cambiaron no cuestan nada.
static void bwd(const Par& p, int L, Tape& t, f* gx, Par& g) {
  int n = t.n;
  f *yy = (f*)(((uintptr_t)t.y.data() + 63) & ~63ull),
    *hh = (f*)(((uintptr_t)t.h.data() + 63) & ~63ull);
  for (int i = 0; i < S * S; i++)
    if (!t.m[i]) memset(gx + id(i / S, i % S) * C, 0, C * 4);
  static thread_local vector<f> gd;
  gd.resize(n * C + 1);
  for (int i = 0; i < n; i++) memcpy(&gd[i * C], gx + t.idx[i] * C, C * 4);
  alignas(64) f gh[H], gy[Y];
  __m512 e = _mm512_set1_ps(.125f), e2 = _mm512_set1_ps(.25f);
  for (int i = 0; i < n; i++) {
    const f* d = &gd[i * C];
    __m512 dv = _mm512_loadu_ps(d);
    f *h = hh + i * H, *y = yy + i * Y;
    for (int k = 0; k < H; k++) {
      if (h[k] > 0) {
        _mm512_store_ps(g.W2[k],
                        _mm512_fmadd_ps(_mm512_set1_ps(h[k]), dv, _mm512_load_ps(g.W2[k])));
        gh[k] = _mm512_reduce_add_ps(_mm512_mul_ps(dv, _mm512_load_ps(p.W2[k])));
      } else
        gh[k] = 0;
    }
    __m512 q[HV];
    for (int b = 0; b < HV; b++) {
      q[b] = _mm512_load_ps(gh + b * 16);
      _mm512_store_ps(g.b1 + b * 16, _mm512_add_ps(q[b], _mm512_load_ps(g.b1 + b * 16)));
    }
    for (int k = 0; k < Y; k++) {
      __m512 v = _mm512_set1_ps(y[k]), a = _mm512_setzero_ps(), a2 = a;
      for (int b = 0; b < HV; b += 2) {
        f* w = g.W1[k] + b * 16;
        _mm512_store_ps(w, _mm512_fmadd_ps(v, q[b], _mm512_load_ps(w)));
        _mm512_store_ps(w + 16, _mm512_fmadd_ps(v, q[b + 1], _mm512_load_ps(w + 16)));
        const f* wp = p.W1[k] + b * 16;
        a = _mm512_fmadd_ps(q[b], _mm512_load_ps(wp), a);
        a2 = _mm512_fmadd_ps(q[b + 1], _mm512_load_ps(wp + 16), a2);
      }
      gy[k] = _mm512_reduce_add_ps(_mm512_add_ps(a, a2));
    }
    f* z = gx + t.idx[i] * C;
    constexpr int U = R * C;
    __m512 g0 = _mm512_load_ps(gy), gX = _mm512_mul_ps(e, _mm512_load_ps(gy + 16)),
           gY = _mm512_mul_ps(e, _mm512_load_ps(gy + 32)), gX2 = _mm512_add_ps(gX, gX),
           gY2 = _mm512_add_ps(gY, gY);
#define A(o, v) _mm512_storeu_ps(z + (o), _mm512_add_ps(_mm512_loadu_ps(z + (o)), v))
#define NEG(v) _mm512_sub_ps(_mm512_setzero_ps(), v)
    A(0, g0);
    A(C, gX2);
    A(-C, NEG(gX2));
    A(U, gY2);
    A(-U, NEG(gY2));
    A(-U + C, _mm512_sub_ps(gX, gY));
    A(U + C, _mm512_add_ps(gX, gY));
    A(-U - C, NEG(_mm512_add_ps(gX, gY)));
    A(U - C, _mm512_sub_ps(gY, gX));
  }
}
// Cuánto pesa cada cosa en el error: la forma, más que el relieve y el tono.
static const f WV[3] = {1.4f, .8f, .8f};
static f per(const f* x, int L) {
  double s = 0;
  const f* t = &T[(size_t)L * S * S * 3];
  for (int i = 0; i < S * S; i++) {
    const f* q = x + id(i / S, i % S) * C;
    for (int c = 0; c < 3; c++) {
      f e = q[c] - t[i * 3 + c];
      s += WV[c] * e * e;
    }
  }
  return s / (S * S * 3);
}
// La hoja vacía con una sola célula encendida.
static void seed(f* x, int L) {
  memset(x, 0, R * R * C * 4);
  f* q = x + id(SD[L * 2], SD[L * 2 + 1]) * C;
  for (int c = 0; c < C; c++) q[c] = 1;
}
int main(int ac, char** av) {
  const char* out = av[1];
  double mins = atof(av[2]);
  const char* in = ac > 3 ? av[3] : "-";
  f lr0 = ac > 4 ? atof(av[4]) : 2e-3;
  int d1 = ac > 5 ? atoi(av[5]) : 3000, d2 = ac > 6 ? atoi(av[6]) : 8000;
  int B = ac > 7 ? atoi(av[7]) : 16;
  int LO = ac > 8 ? atoi(av[8]) : 40, HI = ac > 9 ? atoi(av[9]) : 68;
  FILE* fp = fopen("S.bin", "rb");
  fseek(fp, 0, 2);
  N = ftell(fp) / 8;
  rewind(fp);
  SD.resize(N * 2);
  fread(SD.data(), 4, N * 2, fp);
  fclose(fp);
  T.resize((size_t)N * S * S * 3);
  fp = fopen("T.bin", "rb");
  fread(T.data(), 4, T.size(), fp);
  fclose(fp);
  mt19937 mt(time(0));
  normal_distribution<f> nd;
  long it = 0;
  memset(&P, 0, sizeof P);
  memset(&M1, 0, sizeof P);
  memset(&M2, 0, sizeof P);
  for (auto& r : P.W1)
    for (auto& v : r) v = nd(mt) / sqrt(48.f);
  for (int i = 0; i < N; i++)
    for (auto& v : P.G[i]) v = nd(mt) * .35f;
  if ((fp = fopen(in, "rb"))) {
    fread(&P, 1, sizeof P, fp);
    fread(&M1, 1, sizeof P, fp);
    fread(&M2, 1, sizeof P, fp);
    fread(&it, 8, 1, fp);
    fclose(fp);
    printf("sigo desde %ld\n", it);
  }
  // El depósito: 16 hojas por forma que siguen vivas de una vuelta a otra. De practicar siempre desde la
  // semilla saldría una red que hace la letra y no sabe mantenerla.
  int PN = N * 16;
  vector<f> X((size_t)PN * R * R * C);
  for (int i = 0; i < PN; i++) seed(&X[(size_t)i * R * R * C], i % N);
  int NT = omp_get_max_threads();
  vector<Work*> W;
  for (int i = 0; i < NT; i++) {
    Work* w = (Work*)aligned_alloc(64, (sizeof(Work) + 63) & ~63ull);
    new (w) Work();
    w->t.resize(HI + 1);
    w->gx.resize(R * R * C + 16);
    W.push_back(w);
  }
  auto t0 = chrono::steady_clock::now();
  auto el = [&] { return chrono::duration<double>(chrono::steady_clock::now() - t0).count(); };
  double lacc = 0, sacc = 0;
  int ln = 0;
  double tl = 0;
  long it0 = it;
  vector<f> gn(R * R * C);
  vector<f> wt(N, 1);
  if ((fp = fopen("peso.bin", "rb"))) {
    fread(wt.data(), 4, N, fp);
    fclose(fp);
  }
  f wm = *max_element(wt.begin(), wt.end());
  if (getenv("CHECK")) {  // comprobacion numerica del gradiente
    Work& w = *W[0];
    int L = 3;
    vector<f> x(R * R * C);
    auto run = [&](const Par& p, bool tp) {
      seed(x.data(), L);
      Rng r{12345};
      for (int i = 0; i < 24; i++) fwd(p, p.G[L], x.data(), w.t[i], r);
      return per(x.data(), L);
    };
    for (auto& r : P.W2)
      for (auto& v : r) v = nd(mt) * .01f;
    run(P, 1);
    memset(&w.g, 0, sizeof(Par));
    f* gx = w.gx.data();
    memset(gx, 0, R * R * C * 4);
    for (int i = 0; i < S * S; i++)
      for (int c = 0; c < 3; c++)
        gx[id(i / S, i % S) * C + c] =
            2 * WV[c] * (x[id(i / S, i % S) * C + c] - T[(size_t)L * S * S * 3 + i * 3 + c]) /
            (S * S * 3);
    for (int i = 23; i >= 0; i--) bwd(P, L, w.t[i], gx, w.g);
    memcpy(w.g.G[L], w.g.b1, sizeof w.g.b1);
    auto chk = [&](f* pp, f* gg, const char* n) {
      f o = *pp, e = 2e-3;
      *pp = o + e;
      double a = run(P, 0);
      *pp = o - e;
      double b = run(P, 0);
      *pp = o;
      printf("%s num %.6g ana %.6g\n", n, (a - b) / (2 * e), *gg);
    };
    chk(&P.W1[0][5], &w.g.W1[0][5], "W1a");
    chk(&P.W1[17][9], &w.g.W1[17][9], "W1x");
    chk(&P.W1[33][40], &w.g.W1[33][40], "W1y");
    chk(&P.W2[5][0], &w.g.W2[5][0], "W2");
    chk(&P.W2[77][1], &w.g.W2[77][1], "W2b");
    chk(&P.b1[9], &w.g.b1[9], "b1");
    chk(&P.G[L][12], &w.g.G[L][12], "G");
    return 0;
  }
  while (el() < mins * 60) {
    vector<int> id_(B);
    vector<pair<f, int>> o(B);
    for (int i = 0; i < B; i++) {
      int k;
      bool rep;
      do {
        do k = mt() % PN;
        while ((mt() % 4096) / 4096.f * wm >= wt[k % N]);
        rep = false;
        for (int j = 0; j < i; j++) rep |= o[j].second == k;
      } while (rep);
      o[i] = {-per(&X[(size_t)k * R * R * C], k % N), k};
    }
    // de peor a mejor: las que están muy mal vuelven a la semilla y a las mejores se les hace una avería
    sort(o.begin(), o.end());
    int ns = LO + mt() % (HI - LO + 1);
    int qa = mt() % B, qb = mt() % B;
    vector<uint64_t> sd(B);
    for (auto& s : sd) s = ((uint64_t)mt() << 32) | mt() | 1;
    vector<f> ls(B);
    for (auto w : W) memset(&w->g, 0, sizeof(Par));
#pragma omp parallel for schedule(dynamic, 1)
    for (int b = 0; b < B; b++) {
      Work& w = *W[omp_get_thread_num()];
      int k = o[b].second, L = k % N;
      f* x = &X[(size_t)k * R * R * C];
      Rng r{sd[b]};
      for (int i = 0; i < 8; i++) r.n();
      if (b == qa || b == qb || -o[b].first > .10f)
        seed(x, L);
      else if (b >= B - B / 3 && it - it0 * 0 > 400) {
        f q = 4 + r.u() * 8, cy = 6 + r.u() * (S - 12), cx = 6 + r.u() * (S - 12);
        for (int i = 0; i < S; i++)
          for (int j = 0; j < S; j++)
            if ((i - cy) * (i - cy) + (j - cx) * (j - cx) < q * q)
              memset(x + id(i, j) * C, 0, C * 4);
      }
      for (int i = 0; i < ns; i++) fwd(P, P.G[L], x, w.t[i], r);
      ls[b] = per(x, L);
      f* gx = w.gx.data();
      memset(gx, 0, R * R * C * 4);
      const f* t = &T[(size_t)L * S * S * 3];
      for (int i = 0; i < S * S; i++) {
        const f* q = x + id(i / S, i % S) * C;
        f* g = gx + id(i / S, i % S) * C;
        for (int c = 0; c < 3; c++) g[c] = 2 * WV[c] * (q[c] - t[i * 3 + c]) / (S * S * 3) / B;
        for (int c = 0; c < C; c++) {
          if (q[c] > 2) g[c] += .05f / (S * S * C) / B;
          if (q[c] < -2) g[c] -= .05f / (S * S * C) / B;
        }
      }
      f bs[H];
      memcpy(bs, w.g.b1, sizeof bs);
      for (int i = ns - 1; i >= 0; i--) bwd(P, L, w.t[i], gx, w.g);
      for (int i = 0; i < H; i++) w.g.G[L][i] += w.g.b1[i] - bs[i];
      if (!isfinite(ls[b])) seed(x, L);
    }
    // se suma lo de cada hilo y se da el paso: cada bloque de números se normaliza por separado, y luego Adam
    f* g = (f*)&W[0]->g;
    for (int i = 1; i < NT; i++) {
      f* q = (f*)&W[i]->g;
      for (size_t j = 0; j < NP; j++) g[j] += q[j];
    }
    it++;
    f lr = lr0 * (it < d1 ? 1 : it < d2 ? .35f : .1f);
    if (it < 50) lr *= it / 50.f;
    f c1 = 1 - pow(.9, it), c2 = 1 - pow(.999, it);
    size_t of[5] = {0, Y * H, Y * H + H, Y * H + H + H * C, NP};
    f *pp = (f*)&P, *m = (f*)&M1, *v = (f*)&M2;
    bool ok = true;
    double tot = 0;
    for (size_t j = 0; j < NP; j++) tot += g[j] * (double)g[j];
    ok = isfinite(tot);
    if (ok)
      for (int q = 0; q < 4; q++) {
        double s = 0;
        for (size_t j = of[q]; j < of[q + 1]; j++) s += g[j] * (double)g[j];
        f z = 1 / (sqrt(s) + 1e-8);
        for (size_t j = of[q]; j < of[q + 1]; j++) {
          f a = g[j] * z;
          m[j] = .9f * m[j] + .1f * a;
          v[j] = .999f * v[j] + .001f * a * a;
          pp[j] -= lr * (m[j] / c1) / (sqrtf(v[j] / c2) + 1e-8f);
        }
      }
    double a = 0;
    for (f l : ls) a += l;
    lacc += a / B;
    double s2 = (ls[qa] + ls[qb]) / 2;
    sacc += s2;
    ln++;
    if (it % 100 == 0) {
      printf("%ld perdida %.5f semilla %.5f %.3fs/it %.1fm\n", it, lacc / ln, sacc / ln,
             (el() - tl) / 100, el() / 60);
      fflush(stdout);
      lacc = sacc = 0;
      ln = 0;
      tl = el();
    }
    if (it % 200 == 0 || el() > mins * 60) {
      char tmp[256];
      snprintf(tmp, 256, "%s.tmp", out);
      fp = fopen(tmp, "wb");
      fwrite(&P, 1, sizeof P, fp);
      fwrite(&M1, 1, sizeof P, fp);
      fwrite(&M2, 1, sizeof P, fp);
      fwrite(&it, 8, 1, fp);
      fclose(fp);
      rename(tmp, out);
    }
  }
}
