// Examen de «la que escribe». Uso: examen red.bin repeticiones salida.csv [brazos=ABC] [semilla=1]
// [formas]
//   examen red.bin -1 salida.bin brazo forma repeticion semilla paso,paso,...   -> dibujos (alfa y
// tono) de un caso, con el mismo azar
// Brazos: A crece 100, herida, y sigue hasta 2.000. B igual sin herida. C herida en el paso 60,
// dentro de lo que las dos entrenaron.
#include "nucleo.h"
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <cmath>
#include <vector>
#include <string>
#include <algorithm>
#include <omp.h>
using namespace std;
static Red P;
static vector<f> T;
static vector<int> SD;
static vector<f> peso;
static vector<uint8_t> M;
static int N;
static vector<int> cortes(char b) {
  if (b == 'A') return {100, 200, 300, 500, 750, 1000, 1500, 2000};
  if (b == 'B') return {30, 40, 50, 60, 66, 80, 100, 200, 300, 500, 750, 1000, 1500, 2000};
  if (b == 'D') return {40, 50, 60, 66};
  if (b == 'E') return {100, 200, 1000};
  return {60, 160, 260, 560};
}
static int cuando(char b) {
  return b == 'A' || b == 'E' ? 100 : b == 'C' ? 60 : -1;
}
static f perdida(const f* x, int l) {
  static const f W[3] = {1.4f, .8f, .8f};
  double s = 0;
  for (int i = 0; i < S * S; i++)
    for (int c = 0; c < 3; c++) {
      f e = x[id(i / S, i % S) * C + c] - T[(size_t)(l * S * S + i) * 3 + c];
      s += W[c] * e * e;
    }
  return s / (S * S * 3);
}  // la misma del registro del entrenamiento
static f erralfa(const f* x, int l) {
  double s = 0;
  for (int i = 0; i < S * S; i++)
    s += fabs(min(1.f, max(0.f, x[id(i / S, i % S) * C])) - T[(size_t)(l * S * S + i) * 3]);
  return s / (S * S);
}
struct Med {
  f p, l, e;
  int n;
  f rec;
  int cual;
};
static vector<int> us;  // las formas que se usan en la página
static int cualquiera(const f* x) {
  int k = -1;
  f m = -1;
  for (int l : us) {
    f p = parecido(x, &M[l * S * S]);
    if (p > m) {
      m = p;
      k = l;
    }
  }
  return k;
}  // la forma a la que más se parece
struct Caso {
  char b;
  int l, r;
  Disco d;
  int quita;
  f base, basel;
  vector<Med> m;
  long ops;
};
template <class F>
static void corre(Caso& k, uint64_t sem, const vector<int>& ps, F cada) {
  static thread_local vector<f> xx(R * R * C + 16);
  static thread_local Hueco w;
  f* x = (f*)(((uintptr_t)xx.data() + 63) & ~63ull);
  const uint8_t* m = &M[k.l * S * S];
  Rng az{mezcla(sem * 1000003 + k.l * 4099 + k.r) | 1}, he{mezcla(az.s ^ 0xabcdef) | 1};
  for (int i = 0; i < 8; i++)
    az.n(), he.n();  // las dos redes reciben el mismo azar y la misma herida
  siembra(x, SD[k.l * 2], SD[k.l * 2 + 1]);
  vector<uint8_t> fuera(S * S);
  k.quita = 0;
  k.ops = 0;
  k.d = {0, 0, 0};
  k.base = k.basel = -1;
  size_t c = 0;
  int h = cuando(k.b);
  for (int t = 1; t <= ps.back(); t++) {
    k.ops += paso(P, P.G[k.l], x, az, w);
    if (t == ps[c]) {
      int v = 0, re = 0;
      for (int i = 0; i < S * S; i++) {
        bool a = x[id(i / S, i % S) * C] > .5f;
        v += a;
        re += a && fuera[i] && m[i];
      }
      k.m.push_back({parecido(x, m), perdida(x, k.l), erralfa(x, k.l), v,
                     k.quita ? f(re) / k.quita : -1, cualquiera(x)});
      cada(t, x);
      c++;
    }
    if (t == h) {
      k.d = sortea(he, m);
      for (int i = 0; i < S * S; i++) {
        fuera[i] = k.d.en(i / S, i % S) && x[id(i / S, i % S) * C] > .5f;
        k.quita += fuera[i] && m[i];
      }
      arranca(x, k.d);
      k.base = parecido(x, m);
      k.basel = perdida(x, k.l);
      cada(-t, x);
    }
  }
}
int main(int ac, char** av) {
  auto lee = [](const char* n, auto& v) {
    FILE* g = fopen(n, "rb");
    if (!g) {
      perror(n);
      exit(1);
    }
    fseek(g, 0, 2);
    size_t b = ftell(g);
    rewind(g);
    v.resize(b / sizeof(v[0]));
    if (fread(v.data(), 1, b, g) != b) exit(1);
    fclose(g);
  };
  lee("../S.bin", SD);
  N = SD.size() / 2;
  lee("../T.bin", T);
  lee("../peso.bin", peso);
  M.resize(N * S * S);
  for (int i = 0; i < N * S * S; i++) M[i] = T[(size_t)i * 3] > .5f;
  FILE* g = fopen(av[1], "rb");
  if (!g || fread(&P, 1, sizeof P, g) != sizeof P) {
    perror(av[1]);
    return 1;
  }
  long it = 0;
  fseek(g, -8, SEEK_END);
  if (fread(&it, 8, 1, g) != 1) return 1;
  fclose(g);
  if (!getenv("CRUDA")) {
    f* q = (f*)&P;
    for (size_t n : {(size_t)Y * H, (size_t)H, (size_t)H * C, (size_t)N * H}) {
      f m = 0;
      for (size_t i = 0; i < n; i++) m = max(m, fabsf(q[i]));
      double e = (double)m / 32767;
      for (size_t i = 0; i < n; i++) q[i] = nearbyint(q[i] / e) * e;
      q += n;
    }
  }  // enteros de 16 bits, como exporta.py: se examina lo que corre en la página
  int reps = atoi(av[2]);
  for (int i = 0; i < N; i++)
    if (peso[i] > 0) us.push_back(i);
  if (reps < 0) {
    Caso k{av[4][0], atoi(av[5]), atoi(av[6])};
    vector<int> ps;
    for (char* p = strtok(av[8], ","); p; p = strtok(0, ",")) ps.push_back(atoi(p));
    g = fopen(av[3], "wb");
    corre(k, atoll(av[7]), ps, [&](int t, const f* x) {
      f c = t;
      fwrite(&c, 4, 1, g);
      for (int h = 0; h < 3; h += 2)
        for (int i = 0; i < S * S; i++) fwrite(&x[id(i / S, i % S) * C + h], 4, 1, g);
    });
    fclose(g);
    printf("%.3f %.3f %.3f %d base %.3f", k.d.cy, k.d.cx, k.d.q, k.quita, k.base);
    for (auto& m : k.m) printf(" %.3f", m.p);
    puts("");
    return 0;
  }
  string br = ac > 4 ? av[4] : "ABC";
  uint64_t sem = ac > 5 ? atoll(av[5]) : 1;
  vector<Caso> cs;
  for (char b : br)
    for (int r = 0; r < reps; r++)
      for (int l : us) cs.push_back({b, l, r});
  double t0 = omp_get_wtime();
  long hechos = 0;
#pragma omp parallel for schedule(dynamic, 1)
  for (size_t i = 0; i < cs.size(); i++) {
    corre(cs[i], sem, cortes(cs[i].b), [](int, const f*) {});
    long h;
#pragma omp atomic capture
    h = ++hechos;
    if (h % 500 == 0) fprintf(stderr, "%ld/%zu %.0fs\n", h, cs.size(), omp_get_wtime() - t0);
  }
  g = fopen(av[3], "w");
  fprintf(g,
          "# red %s vuelta %ld semilla %lu repeticiones "
          "%d\nbrazo,forma,rep,cy,cx,radio,quita,ops,base_parecido,base_perdida,paso,parecido,"
          "perdida,error_alfa,visibles,repuesto,se_lee_como\n",
          av[1], it, sem, reps);
  for (auto& k : cs) {
    auto ps = cortes(k.b);
    for (size_t j = 0; j < ps.size(); j++) {
      auto& m = k.m[j];
      fprintf(g, "%c,%d,%d,%.2f,%.2f,%.2f,%d,%ld,%.4f,%.5f,%d,%.4f,%.5f,%.5f,%d,%.4f,%d\n", k.b,
              k.l, k.r, k.d.cy, k.d.cx, k.d.q, k.quita, k.ops, k.base, k.basel, ps[j], m.p, m.l,
              m.e, m.n, m.rec, m.cual);
    }
  }
  fclose(g);
  fprintf(stderr, "%s vuelta %ld: %zu casos en %.0f s\n", av[1], it, cs.size(),
          omp_get_wtime() - t0);
}
