// Mide el símbolo de nueve placas con las reglas del examen grande: crece 100 pasos, se le arranca
// un disco (radio 4 a 12, centro sobre la forma) y sigue hasta 2.000.
// Uso: mide_placas red.bin veces [semilla] [salida.json]: con salida, guarda los valores y los
// dibujos del caso del medio. Lee own.bin, sitio.bin y forma.bin (placas.npz). Los genes de las
// placas son las formas 46 a 54.
#include "nucleo.h"
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <algorithm>
#include <omp.h>
using namespace std;
static Red P;
constexpr int N = 44;
static int own[N * N], si[9][4];
static uint8_t F[N * N];
int main(int ac, char** av) {
  auto lee = [](const char* n, void* p, size_t b) {
    FILE* g = fopen(n, "rb");
    if (!g || fread(p, 1, b, g) != b) {
      perror(n);
      exit(1);
    }
    fclose(g);
  };
  lee("own.bin", own, sizeof own);
  lee("sitio.bin", si, sizeof si);
  lee("forma.bin", F, sizeof F);
  lee(av[1], &P, sizeof P);
  int R0 = atoi(av[2]);
  uint64_t sem = ac > 3 ? atoll(av[3]) : 1;
  {
    f* q = (f*)&P;
    for (size_t n : {(size_t)Y * H, (size_t)H, (size_t)H * C, (size_t)46 * H, (size_t)9 * H}) {
      f m = 0;
      for (size_t i = 0; i < n; i++) m = max(m, fabsf(q[i]));
      double e = (double)m / 32767;
      if (m > 0)
        for (size_t i = 0; i < n; i++) q[i] = nearbyint(q[i] / e) * e;
      q += n;
    }
  }  // 16 bits, como en la página
  const vector<int> ps = {30, 45, 60, 80, 100, 200, 300, 500, 1000, 2000};
  vector<vector<f>> v(ps.size() + 1, vector<f>(R0));
  vector<f> rep(R0);
  vector<vector<vector<uint8_t>>> dib(
      R0, vector<vector<uint8_t>>(3));  // paso 100, recién herida, paso 2.000
#pragma omp parallel for schedule(dynamic, 1)
  for (int r = 0; r < R0; r++) {
    Rng az{mezcla(sem * 1000003 + r) | 1}, he{mezcla(az.s ^ 0xabcdef) | 1};
    for (int i = 0; i < 8; i++) az.n(), he.n();
    vector<vector<f>> X(9, vector<f>(::R * ::R * C + 16));
    Hueco w;
    f* x[9];
    for (int p = 0; p < 9; p++) {
      x[p] = (f*)(((uintptr_t)X[p].data() + 63) & ~63ull);
      siembra(x[p], si[p][0], si[p][1]);
    }
    auto en = [&](int p, int i, int j, int& u, int& c) {
      u = i + si[p][2];
      c = j + si[p][3];
      return u >= 0 && c >= 0 && u < N && c < N && own[u * N + c] == p + 1;
    };
    auto ve = [&](vector<uint8_t>& a) {
      a.assign(N * N, 0);
      for (int p = 0; p < 9; p++)
        for (int i = 0; i < S; i++)
          for (int j = 0; j < S; j++) {
            int u, c;
            if (en(p, i, j, u, c) && x[p][id(i, j) * C] > .5f) a[u * N + c] = 1;
          }
    };
    auto mide = [&] {
      vector<uint8_t> a;
      ve(a);
      int y = 0, o = 0;
      for (int i = 0; i < N * N; i++) {
        y += a[i] && F[i];
        o += a[i] || F[i];
      }
      return f(y) / o;
    };
    auto foto = [&] {
      vector<uint8_t> g(1600, 0);
      for (int p = 0; p < 9; p++)
        for (int i = 0; i < S; i++)
          for (int j = 0; j < S; j++) {
            int u, c;
            if (!en(p, i, j, u, c) || u < 2 || c < 2 || u >= 42 || c >= 42) continue;
            const f* q = x[p] + id(i, j) * C;
            int a = min(15, max(0, int(q[0] * 15 + .5f))),
                h = min(15, max(0, int(q[2] * 15 + .5f)));
            g[(u - 2) * 40 + c - 2] = a << 4 | h;
          }
      return g;
    };
    size_t k = 0;
    vector<uint8_t> antes;
    Disco d{};
    for (int t = 1; t <= 2000; t++) {
      for (int p = 0; p < 9; p++) {
        paso(P, P.G[46 + p], x[p], az, w);
        for (int i = 0; i < S; i++)
          for (int j = 0; j < S; j++) {
            int u, c;
            if (!en(p, i, j, u, c))
              for (int q = 0; q < C; q++) x[p][id(i, j) * C + q] = 0;
          }
      }
      if (t == ps[k]) {
        v[k][r] = mide();
        if (t == 100) dib[r][0] = foto();
        if (t == 2000) dib[r][2] = foto();
        if (t == 200) {
          vector<uint8_t> a;
          ve(a);
          int q = 0, b = 0;
          for (int i = 0; i < N; i++)
            for (int j = 0; j < N; j++)
              if (d.en(i, j) && antes[i * N + j] && F[i * N + j]) {
                q++;
                b += a[i * N + j];
              }
          rep[r] = f(b) / max(1, q);
        }
        k++;
      }
      if (t == 100) {
        ve(antes);
        do {
          d.q = 4 + he.u() * 8;
          d.cy = 3.5 + he.u() * 37;
          d.cx = 3.5 + he.u() * 37;
        } while (!F[int(d.cy + .5f) * N + int(d.cx + .5f)]);
        for (int p = 0; p < 9; p++)
          for (int i = 0; i < S; i++)
            for (int j = 0; j < S; j++)
              if (d.en(i + si[p][2], j + si[p][3]))
                for (int q = 0; q < C; q++) x[p][id(i, j) * C + q] = 0;
        v[ps.size()][r] = mide();
        dib[r][1] = foto();
      }
    }
  }
  auto di = [&](const char* n, int t, vector<f>& a) {
    double s = 0;
    int b = 0;
    f p = 1;
    for (f z : a) {
      s += z;
      b += z >= .9f;
      p = min(p, z);
    }
    printf("%s %d: media %.3f, peor %.3f, %d de %d a 0,90 o mas\n", n, t, s / a.size(), p, b,
           (int)a.size());
  };
  for (size_t i = 0; i < ps.size(); i++) {
    if (ps[i] == 200) di("recien herida", 100, v[ps.size()]);
    di("paso", ps[i], v[i]);
  }
  double s = 0;
  for (f z : rep) s += z;
  if (ac > 4) {
    vector<int> o(R0);
    for (int i = 0; i < R0; i++) o[i] = i;
    sort(o.begin(), o.end(),
         [&](int a, int b) { return v[ps.size() - 1][a] < v[ps.size() - 1][b]; });
    int m = o[R0 / 2];
    FILE* g = fopen(av[4], "w");
    auto li = [&](const char* n, vector<f>& a) {
      fprintf(g, "\"%s\":[", n);
      for (int i = 0; i < R0; i++) fprintf(g, "%s%.3f", i ? "," : "", a[i]);
      fprintf(g, "],");
    };
    fprintf(g, "{");
    li("p100", v[4]);
    li("herida", v[ps.size()]);
    li("p200", v[5]);
    li("p2000", v.at(ps.size() - 1));
    li("repuesto", rep);
    fprintf(g, "\"medio\":%d,\"dibujos\":[", m);
    for (int q = 0; q < 3; q++) {
      fprintf(g, "%s[", q ? "," : "");
      for (int i = 0; i < 1600; i++) fprintf(g, "%s%d", i ? "," : "", dib[m][q][i]);
      fprintf(g, "]");
    }
    fprintf(g, "]}\n");
    fclose(g);
  }
  printf("celulas arrancadas que vuelven en 100 pasos: %.1f de cada 100\n", 100 * s / R0);
}
