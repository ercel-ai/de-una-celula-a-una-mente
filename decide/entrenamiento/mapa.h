#pragma once
// Mundo: rejilla hexagonal (filas impares desplazadas media celda). Muros = islas; siempre conexo.
#include <vector>
#include <random>
#include <cstdint>
#include <cstring>
#include <algorithm>
#include <string>
#include <array>
using std::vector;
struct Mapa {
  int W, H, N;
  vector<uint8_t> libre;
  vector<int> id, celda; // id: casilla->nodo ; celda: nodo->casilla
  vector<std::array<int, 7>> v;
  vector<int> nv;    // vecinos (el primero es quedarse)
  vector<uint8_t> D; // distancias N*N
  static int vec(int W, int H, int c, int k) {
    int r = c / W, x = c % W, o = r & 1;
    static const int dr[6] = {0, -1, -1, 0, 1, 1};
    static const int dc[2][6] = {{1, 0, -1, -1, -1, 0}, {1, 1, 0, -1, 0, 1}};
    int a = r + dr[k], b = x + dc[o][k];
    return a < 0 || b < 0 || a >= H || b >= W ? -1 : a * W + b;
  }
  bool cierra() { // numera, comprueba conexion y calcula distancias
    N = 0;
    id.assign(W * H, -1);
    celda.clear();
    for (int i = 0; i < W * H; i++)
      if (libre[i]) {
        id[i] = N++;
        celda.push_back(i);
      }
    if (!N) return false;
    v.assign(N, {});
    nv.assign(N, 0);
    for (int n = 0; n < N; n++) {
      v[n][nv[n]++] = n;
      for (int k = 0; k < 6; k++) {
        int c = vec(W, H, celda[n], k);
        if (c >= 0 && libre[c]) v[n][nv[n]++] = id[c];
      }
    }
    D.assign((size_t)N * N, 255);
    vector<int> q(N);
    for (int s = 0; s < N; s++) {
      uint8_t *d = &D[(size_t)s * N];
      int a = 0, b = 0;
      q[b++] = s;
      d[s] = 0;
      while (a < b) {
        int x = q[a++];
        for (int k = 1; k < nv[x]; k++) {
          int y = v[x][k];
          if (d[y] == 255) {
            d[y] = d[x] + 1;
            q[b++] = y;
          }
        }
      }
      if (b < N) return false;
    }
    return true;
  }
};
// islas: caminos torcidos de muro que no se tocan entre si
template <class R> Mapa genera(R &g, int W, int H, double dens, int lmin, int lmax) {
  auto u = [&](int n) { return (int)(g() % n); };
  for (;;) {
    Mapa m;
    m.W = W;
    m.H = H;
    m.libre.assign(W * H, 1);
    vector<int> isla(W * H, -1);
    int muros = 0, obj = dens * W * H, k = 0;
    for (int t = 0; t < 4000 && muros < obj; t++) {
      int L = lmin + u(lmax - lmin + 1), c = u(W * H), d = u(6);
      vector<int> s;
      bool ok = true;
      int grosor = u(4) == 0;
      auto vale = [&](int x) {
        if (x < 0) return false;
        int r = x / W, q = x % W;
        if (r == 0 || q == 0 || r == H - 1 || q == W - 1) return false;
        if (isla[x] >= 0 && isla[x] != k) return false;
        for (int j = 0; j < 6; j++) {
          int y = Mapa::vec(W, H, x, j);
          if (y >= 0 && isla[y] >= 0 && isla[y] != k) return false;
        }
        return true;
      };
      for (int i = 0; i < L && ok; i++) {
        if (!vale(c)) {
          ok = i >= lmin;
          break;
        }
        s.push_back(c);
        if (grosor) {
          int y = Mapa::vec(W, H, c, (d + 1) % 6);
          if (vale(y)) s.push_back(y);
        }
        int z = u(10);
        if (z < 2) d = (d + 1) % 6;
        else if (z < 4) d = (d + 5) % 6;
        c = Mapa::vec(W, H, c, d);
      }
      if (!ok || (int)s.size() < lmin) continue;
      for (int x : s)
        if (isla[x] != k) {
          isla[x] = k;
          m.libre[x] = 0;
          muros++;
        }
      k++;
    }
    if (m.cierra()) return m;
  }
}
inline std::string dibuja(const Mapa &m, vector<int> h = {}, int p = -1) {
  std::string s;
  for (int r = 0; r < m.H; r++) {
    if (r & 1) s += ' ';
    for (int c = 0; c < m.W; c++) {
      int i = r * m.W + c;
      char x = m.libre[i] ? '.' : '#';
      if (m.libre[i]) {
        for (int q : h)
          if (m.id[i] == q) x = 'H';
        if (m.id[i] == p) x = 'o';
      }
      s += x;
      s += ' ';
    }
    s += '\n';
  }
  return s;
}
