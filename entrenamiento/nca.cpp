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
// Lo que se elige al lanzarlo.
struct Receta {
  const char *salida, *entrada;
  double minutos;
  f ritmo;
  int baja1, baja2;  // vueltas en las que el ritmo pasa a 0,35 y a 0,1
  int lote;          // hojas por vuelta
  int LO, HI;        // cada hoja da entre LO y HI pasos
  long tope;         // vueltas
  // Los ensayos de quitar cosas. SINAV: ni averías ni memoria larga, cada vuelta empieza de una célula.
  // SINHERIDA: con memoria larga y sin averías.
  bool sinav, sinherida;
};
static Receta lee_receta(int ac, char** av) {
  auto num = [&](int i, double si_falta) { return ac > i ? atof(av[i]) : si_falta; };
  Receta q;
  q.salida = av[1];
  q.minutos = atof(av[2]);
  q.entrada = ac > 3 ? av[3] : "-";
  q.ritmo = num(4, 2e-3);
  q.baja1 = num(5, 3000), q.baja2 = num(6, 8000);
  q.lote = num(7, 16);
  q.LO = num(8, 40), q.HI = num(9, 68);
  q.tope = getenv("TOPE") ? atol(getenv("TOPE")) : 1L << 60;
  q.sinav = getenv("SINAV"), q.sinherida = getenv("SINHERIDA");
  return q;
}
static vector<f> peso;  // cuánto practica cada forma; las que tienen 0 no se entrenan
static void lee(const char* nombre, void* donde, size_t bytes) {
  FILE* fp = fopen(nombre, "rb");
  if (!fp || fread(donde, 1, bytes, fp) != bytes) {
    fprintf(stderr, "falta %s o está cortado: python3 targets.py\n", nombre);
    exit(1);
  }
  fclose(fp);
}
static void carga_formas() {
  FILE* fp = fopen("S.bin", "rb");
  if (fp) fseek(fp, 0, SEEK_END), N = ftell(fp) / 8, fclose(fp);
  SD.resize(N * 2);
  T.resize((size_t)N * S * S * 3);
  peso.resize(N);
  lee("S.bin", SD.data(), SD.size() * 4);
  lee("T.bin", T.data(), T.size() * 4);
  lee("peso.bin", peso.data(), N * 4);
}
// La red de partida: al azar, y con W2 a cero, para que la primera red no haga nada en vez de hacer ruido.
static void al_azar(mt19937& mt) {
  normal_distribution<f> nd;
  for (auto& r : P.W1)
    for (auto& v : r) v = nd(mt) / sqrt(48.f);
  for (int i = 0; i < N; i++)
    for (auto& v : P.G[i]) v = nd(mt) * .35f;
}
// Un fichero de pesos lleva también las dos medias de Adam y la vuelta, para poder seguir donde se dejó.
static long sigue_desde(const char* nombre) {
  long it = 0;
  if (FILE* fp = fopen(nombre, "rb")) {
    for (Par* p : {&P, &M1, &M2})
      if (fread(p, sizeof(Par), 1, fp) != 1) exit(fprintf(stderr, "%s está cortado\n", nombre));
    if (fread(&it, 8, 1, fp) != 1) exit(fprintf(stderr, "%s está cortado\n", nombre));
    fclose(fp);
    printf("sigo desde %ld\n", it);
  }
  return it;
}
// Primero en otro fichero y luego el cambio de nombre: si se va la luz a mitad, queda el anterior entero.
static void guarda(const char* nombre, long it) {
  const string tmp = string(nombre) + ".tmp";
  FILE* fp = fopen(tmp.c_str(), "wb");
  if (!fp) return perror(tmp.c_str());
  for (const Par* p : {&P, &M1, &M2}) fwrite(p, sizeof(Par), 1, fp);
  fwrite(&it, 8, 1, fp);
  fclose(fp);
  rename(tmp.c_str(), nombre);
}
// Borra un círculo de la hoja.
static void averia(f* x, Rng& r) {
  const f q = 4 + r.u() * 8, cy = 6 + r.u() * (S - 12), cx = 6 + r.u() * (S - 12);
  for (int i = 0; i < S; i++)
    for (int j = 0; j < S; j++)
      if ((i - cy) * (i - cy) + (j - cx) * (j - cx) < q * q) memset(x + id(i, j) * C, 0, C * 4);
}
// Con qué empieza la vuelta hacia atrás: cuánto cambia el error por cada número de la hoja final.
static void error_final(const f* x, int L, int lote, f* gx) {
  memset(gx, 0, R * R * C * 4);
  const f* t = &T[(size_t)L * S * S * 3];
  for (int i = 0; i < S * S; i++) {
    const f* q = x + id(i / S, i % S) * C;
    f* g = gx + id(i / S, i % S) * C;
    for (int c = 0; c < 3; c++) g[c] = 2 * WV[c] * (q[c] - t[i * 3 + c]) / (S * S * 3) / lote;
    // un empujón hacia dentro a lo que se sale de más o menos 2, para que los números no crezcan sin freno
    for (int c = 0; c < C; c++) {
      if (q[c] > 2) g[c] += .05f / (S * S * C) / lote;
      if (q[c] < -2) g[c] -= .05f / (S * S * C) / lote;
    }
  }
}
// Un paso de Adam. Cada bloque de números se lleva antes a tamaño 1: con tantos pasos encadenados el
// gradiente puede salir enorme o diminuto, y así solo cuenta hacia dónde apunta.
static void aprende(const f* g, long it, const Receta& q) {
  double total = 0;
  for (size_t j = 0; j < NP; j++) total += g[j] * (double)g[j];
  if (!isfinite(total)) return;
  f ritmo = q.ritmo * (it < q.baja1 ? 1 : it < q.baja2 ? .35f : .1f);
  if (it < 50) ritmo *= it / 50.f;
  const f c1 = 1 - pow(.9, it), c2 = 1 - pow(.999, it);
  const size_t bloque[5] = {0, Y * H, Y * H + H, Y * H + H + H * C, NP};  // W1, b1, W2, G
  f *pp = (f*)&P, *m = (f*)&M1, *v = (f*)&M2;
  for (int b = 0; b < 4; b++) {
    double s = 0;
    for (size_t j = bloque[b]; j < bloque[b + 1]; j++) s += g[j] * (double)g[j];
    const f z = 1 / (sqrt(s) + 1e-8);
    for (size_t j = bloque[b]; j < bloque[b + 1]; j++) {
      const f a = g[j] * z;
      m[j] = .9f * m[j] + .1f * a;
      v[j] = .999f * v[j] + .001f * a * a;
      pp[j] -= ritmo * (m[j] / c1) / (sqrtf(v[j] / c2) + 1e-8f);
    }
  }
}
// La memoria larga: 16 hojas por forma que siguen vivas de una vuelta a otra. De practicar siempre desde la
// semilla saldría una red que hace la letra y no sabe mantenerla.
struct Deposito {
  vector<f> hojas;
  int n;
  Deposito() : hojas((size_t)N * 16 * R * R * C), n(N * 16) {
    for (int i = 0; i < n; i++) seed(hoja(i), forma(i));
  }
  f* hoja(int k) { return &hojas[(size_t)k * R * R * C]; }
  int forma(int k) const { return k % N; }
  // Saca «lote» hojas distintas, más de las formas que más pesan, ordenadas de peor a mejor.
  vector<pair<f, int>> saca(int lote, mt19937& mt) {
    const f mayor = *max_element(peso.begin(), peso.end());
    vector<pair<f, int>> o(lote);
    for (int i = 0; i < lote; i++) {
      int k;
      bool repetida;
      do {
        do k = mt() % n;
        while ((mt() % 4096) / 4096.f * mayor >= peso[forma(k)]);
        repetida = false;
        for (int j = 0; j < i; j++) repetida |= o[j].second == k;
      } while (repetida);
      o[i] = {-per(hoja(k), forma(k)), k};
    }
    sort(o.begin(), o.end());
    return o;
  }
};
int main(int ac, char** av) {
  if (ac < 3)
    return fprintf(stderr, "uso: nca salida.bin minutos [entrada.bin ritmo d1 d2 lote LO HI]\n"), 1;
  const Receta q = lee_receta(ac, av);
  carga_formas();
  mt19937 mt(time(0));
  al_azar(mt);
  long it = sigue_desde(q.entrada);
  if (getenv("SEMILLA")) mt.seed(atoi(getenv("SEMILLA")));
  Deposito deposito;
  vector<Work*> W;  // uno por hilo
  for (int i = 0; i < omp_get_max_threads(); i++) {
    W.push_back(new (aligned_alloc(64, (sizeof(Work) + 63) & ~63ull)) Work());
    W[i]->t.resize(q.HI + 1);
    W[i]->gx.resize(R * R * C + 16);
  }
  const auto t0 = chrono::steady_clock::now();
  auto segundos = [&] {
    return chrono::duration<double>(chrono::steady_clock::now() - t0).count();
  };
  double perdida = 0, semilla = 0, antes = 0;  // para el registro: medias de cada 100 vueltas
  const int B = q.lote;
  while (segundos() < q.minutos * 60 && it < q.tope) {
    const auto hojas = deposito.saca(B, mt);
    const int pasos = q.LO + mt() % (q.HI - q.LO + 1);
    const int qa = mt() % B,
              qb = mt() % B;  // estas dos vuelven a empezar de una célula, vayan como vayan
    vector<uint64_t> sd(B);
    for (auto& s : sd) s = ((uint64_t)mt() << 32) | mt() | 1;
    vector<f> error(B);
    for (auto w : W) memset(&w->g, 0, sizeof(Par));
#pragma omp parallel for schedule(dynamic, 1)
    for (int b = 0; b < B; b++) {
      Work& w = *W[omp_get_thread_num()];
      const auto [mal, k] = hojas[b];
      const int L = deposito.forma(k);
      f* x = deposito.hoja(k);
      Rng r{sd[b]};
      for (int i = 0; i < 8; i++) r.n();
      // las que están muy mal vuelven a la semilla y a las mejores se les hace una avería
      if (q.sinav || b == qa || b == qb || -mal > .10f)
        seed(x, L);
      else if (!q.sinherida && b >= B - B / 3 && it > 400)
        averia(x, r);
      for (int i = 0; i < pasos; i++) fwd(P, P.G[L], x, w.t[i], r);
      error[b] = per(x, L);
      error_final(x, L, B, w.gx.data());
      f antes_b1[H];
      memcpy(antes_b1, w.g.b1, sizeof antes_b1);
      for (int i = pasos - 1; i >= 0; i--) bwd(P, L, w.t[i], w.gx.data(), w.g);
      // el gen se suma a b1, así que le toca lo mismo que a b1 en esta hoja
      for (int i = 0; i < H; i++) w.g.G[L][i] += w.g.b1[i] - antes_b1[i];
      if (!isfinite(error[b])) seed(x, L);
    }
    f* g = (f*)&W[0]->g;
    for (size_t i = 1; i < W.size(); i++)
      for (size_t j = 0; j < NP; j++) g[j] += ((f*)&W[i]->g)[j];
    aprende(g, ++it, q);
    double suma = 0;
    for (f e : error) suma += e;
    perdida += suma / B;
    semilla += (error[qa] + error[qb]) / 2;
    if (it % 100 == 0) {
      printf("%ld perdida %.5f semilla %.5f %.3fs/it %.1fm\n", it, perdida / 100, semilla / 100,
             (segundos() - antes) / 100, segundos() / 60);
      fflush(stdout);
      perdida = semilla = 0;
      antes = segundos();
    }
    if (it % 200 == 0 || it == q.tope || segundos() > q.minutos * 60) guarda(q.salida, it);
  }
}
