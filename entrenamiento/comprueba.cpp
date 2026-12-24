// Segunda opinión sobre la que escribe: otro examen, más corto que examen/examen.cpp. La red está
// escrita aquí otra vez, sin instrucciones especiales, así que además comprueba que nca.cpp hace lo
// que dice.
//
//   g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 comprueba.cpp -o comprueba
//   ./comprueba red-ercel-30000.bin [repeticiones=8] [semilla=1] [pasos=3000]
//   ./comprueba nuevared/junta/con.bin 8 1 3000 nuevared duerme      # la de la página
//
// El quinto argumento es la carpeta de las formas (T.bin y S.bin); sin él, ésta. Con «duerme», cada
// célula se para cuando se le acaban los pasos de vigilia: tiene 90 al nacer y cada vez que su luz
// cambia más de 0,3 de un paso al siguiente, pierde uno por paso y, si una vecina está más despierta,
// se queda con los de ella menos uno. De la herida no le avisa nadie.
//
// Cada forma crece desde una sola célula. A los 200 pasos se le borra un círculo de 8 células de radio,
// centrado en una célula suya al azar, y se la deja seguir. Se mira:
//   parecido  células encendidas en las dos hojas entre las encendidas en alguna (1 es calcada)
//   acierta   veces que lo escrito se parece más a su forma que a cualquiera de las otras
#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <random>
#include <string>
#include <vector>
using namespace std;

constexpr int S = 40, R = S + 2, C = 16, SENT = 48, H = 128;
static float W1[SENT][H], b1[H], W2[H][C], G[64][H];
static vector<float> forma;  // N x S x S x 3: cuánta letra hay, relieve y tono
static vector<int> semilla;
static vector<float> peso;
static int N;
constexpr int VIGILIA = 90;
constexpr float SALTO = .3f;
static bool duerme = false;

template <class T>
static vector<T> lee(const string& f) {
  FILE* a = fopen(f.c_str(), "rb");
  if (!a) printf("no encuentro %s\n", f.c_str()), exit(1);
  fseek(a, 0, SEEK_END);
  vector<T> v(ftell(a) / sizeof(T));
  rewind(a);
  if (fread(v.data(), sizeof(T), v.size(), a) != v.size()) exit(1);
  fclose(a);
  return v;
}

struct Hoja {
  float x[R * R][C], y[R * R][C];
  bool antes[R * R];
  int vigilia[R * R];  // cuántos pasos le quedan despierta a cada célula
  float luz[R * R];    // la que tenía hace un paso
  bool viva(int k) const {
    float m = 0;
    for (int i = -1; i < 2; i++)
      for (int j = -1; j < 2; j++) m = max(m, x[k + i * R + j][0]);
    return m > .1f;
  }
  void nace(int l) {
    const int k = (semilla[2 * l] + 1) * R + semilla[2 * l + 1] + 1;
    memset(x, 0, sizeof x), memset(vigilia, 0, sizeof vigilia), memset(luz, 0, sizeof luz);
    for (float& v : x[k]) v = 1;
    vigilia[k] = VIGILIA;
  }
  void nota_el_salto() {
    for (int k = 0; k < R * R; k++) {
      if (fabs(x[k][0] - luz[k]) > SALTO) vigilia[k] = VIGILIA;
      luz[k] = x[k][0];
    }
  }
  void gasta_vigilia() {
    int queda[R * R] = {};
    for (int i = 1; i <= S; i++)
      for (int j = 1; j <= S; j++) {
        const int k = i * R + j;
        int mayor = vigilia[k];
        for (int di = -1; di < 2; di++)
          for (int dj = -1; dj < 2; dj++) mayor = max(mayor, vigilia[k + di * R + dj] - 1);
        queda[k] = max(0, mayor - 1);
      }
    memcpy(vigilia, queda, sizeof queda);
  }
  void paso(int l, mt19937& az) {
    if (duerme) nota_el_salto();
    memcpy(y, x, sizeof x);
    for (int i = 1; i <= S; i++)
      for (int j = 1; j <= S; j++) {
        const int k = i * R + j;
        antes[k] = viva(k);
        if (!antes[k] || (az() >> 16 & 1) || (duerme && !vigilia[k])) continue;
        float s[SENT], h[H];
        for (int c = 0; c < C; c++) {
          auto en = [&](int di, int dj) { return x[k + di * R + dj][c]; };
          s[c] = en(0, 0);
          s[c + 16] =
              (en(-1, 1) + 2 * en(0, 1) + en(1, 1) - en(-1, -1) - 2 * en(0, -1) - en(1, -1)) / 8;
          s[c + 32] =
              (en(1, -1) + 2 * en(1, 0) + en(1, 1) - en(-1, -1) - 2 * en(-1, 0) - en(-1, 1)) / 8;
        }
        for (int q = 0; q < H; q++) h[q] = b1[q] + G[l][q];
        for (int e = 0; e < SENT; e++)
          for (int q = 0; q < H; q++) h[q] += s[e] * W1[e][q];
        for (int q = 0; q < H; q++)
          if (h[q] > 0)
            for (int c = 0; c < C; c++) y[k][c] += h[q] * W2[q][c];
      }
    memcpy(x, y, sizeof x);
    static thread_local bool sigue[R * R];
    for (int i = 1; i <= S; i++)
      for (int j = 1; j <= S; j++) sigue[i * R + j] = antes[i * R + j] && viva(i * R + j);
    for (int i = 1; i <= S; i++)
      for (int j = 1; j <= S; j++)
        if (!sigue[i * R + j]) memset(x[i * R + j], 0, sizeof x[0]);
    if (duerme) gasta_vigilia();
  }
  float parecido(int l) const {
    int los_dos = 0, alguno = 0;
    for (int i = 0; i < S; i++)
      for (int j = 0; j < S; j++) {
        const bool a = x[(i + 1) * R + j + 1][0] > .5f, b = forma[((l * S + i) * S + j) * 3] > .5f;
        los_dos += a && b;
        alguno += a || b;
      }
    return alguno ? float(los_dos) / alguno : 0;
  }
};

int main(int n, char** a) {
  auto p = lee<float>(a[1]);
  const float* q = p.data();
  auto saca = [&](float* d, int m) { memcpy(d, q, m * 4), q += m; };
  saca(W1[0], SENT * H), saca(b1, H), saca(W2[0], H * C), saca(G[0], 64 * H);
  const string carpeta = n > 5 ? string(a[5]) + "/" : "";
  forma = lee<float>(carpeta + "T.bin"), semilla = lee<int>(carpeta + "S.bin"),
  peso = lee<float>("peso.bin");
  duerme = n > 6 && string(a[6]) == "duerme";
  N = semilla.size() / 2;
  const int veces = n > 2 ? atoi(a[2]) : 8, base = n > 3 ? atoi(a[3]) : 1;
  vector<int> mira = {24, 48, 96, 200, 201, 224, 248, 296, 400, 1000, 3000};
  while (n > 4 && mira.back() > atoi(a[4])) mira.pop_back();
  vector<int> usa;
  for (int l = 0; l < N; l++)
    if (peso[l] > 0) usa.push_back(l);
  const int casos = usa.size() * veces;
  vector<vector<float>> par(mira.size(), vector<float>(casos));
  vector<vector<char>> bien(mira.size(), vector<char>(casos));
#pragma omp parallel for schedule(dynamic)
  for (int c = 0; c < casos; c++) {
    const int l = usa[c / veces];
    mt19937 az(base * 100003u + c);
    Hoja h;
    h.nace(l);
    size_t m = 0;
    for (int t = 1; m < mira.size(); t++) {
      h.paso(l, az);
      if (t == 201) {  // se le borra un círculo
        vector<int> suyas;
        for (int i = 0; i < S * S; i++)
          if (forma[(l * S * S + i) * 3] > .5f) suyas.push_back(i);
        const int w = suyas[az() % suyas.size()];
        for (int i = 0; i < S; i++)
          for (int j = 0; j < S; j++)
            if (hypot(i - w / S, j - w % S) < 8) memset(h.x[(i + 1) * R + j + 1], 0, sizeof h.x[0]);
      }
      if (t != mira[m]) continue;
      par[m][c] = h.parecido(l);
      bool gana = par[m][c] > 0;
      for (int o : usa) gana &= o == l || h.parecido(o) < par[m][c];
      bien[m++][c] = gana;
    }
  }
  printf("%s%s: %zu formas x %d veces\n paso  parecido  peor de cada diez  peor   acierta\n", a[1],
         duerme ? " durmiéndose" : "", usa.size(), veces);
  for (size_t m = 0; m < mira.size(); m++) {
    auto v = par[m];
    sort(v.begin(), v.end());
    double s = 0;
    for (float x : v) s += x;
    printf("%5d  %.3f     %.3f              %.3f  %d de %d%s\n", mira[m], s / casos, v[casos / 10],
           v[0], int(count(bien[m].begin(), bien[m].end(), 1)), casos,
           mira[m] == 201 ? "  <- recién borrado" : "");
  }
}
