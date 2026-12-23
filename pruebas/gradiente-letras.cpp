// Derivadas de nca.cpp contra diferencias finitas, con la red ya entrenada y la hoja a medio crecer.
// Por cada bloque se mueve la red un poco a lo largo de su propio gradiente: el error tiene que cambiar
// justo lo que mide ese gradiente. El paso se achica hasta que mover los números no apague ni encienda
// ninguna célula, porque ahí el error da un salto y no tiene derivada.
#define main entrena
#include "nca.cpp"
#undef main

int main(int, char** a) {
  FILE* f = fopen("S.bin", "rb");
  fseek(f, 0, 2);
  N = ftell(f) / 8;
  rewind(f);
  SD.resize(N * 2);
  if (!fread(SD.data(), 8, N, f)) return 1;
  fclose(f);
  T.resize(size_t(N) * S * S * 3);
  f = fopen("T.bin", "rb");
  if (!fread(T.data(), 4, T.size(), f)) return 1;
  fclose(f);
  f = fopen(a[1], "rb");
  if (!fread(&P, 1, sizeof P, f)) return 1;
  fclose(f);

  const int PASOS = 24;
  static Work w;
  static Par q;
  w.t.resize(PASOS);
  vector<::f> x0(R * R * C), x, gx(R * R * C + 16);
  const char* nombre[4] = {"W1", "b1", "W2", "gen"};
  for (int L : {0, 4, 17}) {
    seed(x0.data(), L);
    Tape suelta;
    Rng r{99};
    for (int i = 0; i < 30; i++) fwd(P, P.G[L], x0.data(), suelta, r);
    vector<uint8_t> firma;
    auto error = [&](const Par& p) {
      x = x0;
      Rng z{12345};
      firma.clear();
      for (int i = 0; i < PASOS; i++) {
        fwd(p, p.G[L], x.data(), w.t[i], z);
        firma.insert(firma.end(), w.t[i].m.begin(), w.t[i].m.end());
      }
      double s = 0;
      for (int i = 0; i < S * S; i++)
        for (int c = 0; c < 3; c++) {
          double e = double(x[id(i / S, i % S) * C + c]) - T[(size_t(L) * S * S + i) * 3 + c];
          s += WV[c] * e * e;
        }
      return s / (S * S * 3);
    };
    error(P);
    const auto base = firma;
    memset(&w.g, 0, sizeof w.g);
    fill(gx.begin(), gx.end(), 0);
    for (int i = 0; i < S * S; i++)
      for (int c = 0; c < 3; c++) {
        const int k = id(i / S, i % S) * C + c;
        gx[k] = 2 * WV[c] * (x[k] - T[(size_t(L) * S * S + i) * 3 + c]) / (S * S * 3);
      }
    for (int i = PASOS - 1; i >= 0; i--) bwd(P, L, w.t[i], gx.data(), w.g);
    memcpy(w.g.G[L], w.g.b1, sizeof w.g.b1);
    const float* g[4] = {w.g.W1[0], w.g.b1, w.g.W2[0], w.g.G[L]};
    float* p[4] = {q.W1[0], q.b1, q.W2[0], q.G[L]};
    const int cuantos[4] = {Y * H, H, H * C, H};
    for (int b = 0; b < 4; b++) {
      double m = 0;
      for (int i = 0; i < cuantos[b]; i++) m += double(g[b][i]) * g[b][i];
      m = sqrt(m);
      for (double e = 2e-2; e > 1e-6; e /= 2) {
        double l[2];
        bool igual = true;
        for (int s = 0; s < 2; s++) {
          q = P;
          for (int i = 0; i < cuantos[b]; i++) p[b][i] += (s ? -e : e) * g[b][i] / m;
          l[s] = error(q);
          igual &= firma == base;
        }
        if (!igual) continue;
        printf("%s forma %d: %.6g medido, %.6g calculado, paso %.1g\n", nombre[b], L, (l[0] - l[1]) / (2 * e), m, e);
        break;
      }
    }
  }
}
