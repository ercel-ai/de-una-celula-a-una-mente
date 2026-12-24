// Lotes al vuelo, con los mismos aumentos y probabilidades que datos.py
#pragma once
#include "red.h"
#include <fcntl.h>
#include <sys/stat.h>
#include <thread>
struct Azar {  // xoshiro256+
  uint64_t s[4];
  explicit Azar(uint64_t x) {
    for (auto& v : s) {
      x += 0x9e3779b97f4a7c15ull;
      uint64_t z = x;
      z = (z ^ (z >> 30)) * 0xbf58476d1ce4e5b9ull;
      z = (z ^ (z >> 27)) * 0x94d049bb133111ebull;
      v = z ^ (z >> 31);
    }
  }
  uint64_t crudo() {
    uint64_t r = s[0] + s[3], t = s[1] << 17;
    s[2] ^= s[0];
    s[3] ^= s[1];
    s[1] ^= s[2];
    s[0] ^= s[3];
    s[2] ^= t;
    s[3] = (s[3] << 45) | (s[3] >> 19);
    return r;
  }
  double u() { return (crudo() >> 11) * 0x1p-53; }
  double u(double a, double b) { return a + (b - a) * u(); }
  double normal(double d) {
    double r = sqrt(-2 * log(1 - u()));
    return d * r * cos(2 * M_PI * u());
  }
  uint32_t entero(uint32_t n) { return uint32_t(((crudo() >> 32) * (uint64_t)n) >> 32); }
};
struct Banco {  // binario de a_bin.py proyectado en memoria
  int64_t n, m;
  const int64_t* ini;
  const uint8_t *L, *xy, *pl;
  std::vector<uint32_t> O;
  std::vector<uint8_t> nota, pun, nb;  // nota de cada dibujo, si la hay
  explicit Banco(const std::string& ruta) {
    int f = open(ruta.c_str(), O_RDONLY);
    struct stat e;
    if (f < 0 || fstat(f, &e)) {
      perror(ruta.c_str());
      exit(1);
    }
    const uint8_t* b = (const uint8_t*)mmap(0, e.st_size, PROT_READ, MAP_SHARED, f, 0);
    if (b == MAP_FAILED || memcmp(b, "DIB1", 4)) {
      fprintf(stderr, "%s no vale\n", ruta.c_str());
      exit(1);
    }
    n = *(const int64_t*)(b + 8);
    m = *(const int64_t*)(b + 16);
    ini = (const int64_t*)(b + 24);
    size_t p = 24 + 8 * (NC + 1);
    L = b + p;
    p = (p + n + 63) & ~size_t(63);
    xy = b + p;
    p = (p + 2 * m + 63) & ~size_t(63);
    pl = b + p;
    O.resize(n);
    uint32_t o = 0;
    for (int64_t i = 0; i < n; i++) {
      O[i] = o;
      o += L[i];
    }
    if (o != m) {
      fprintf(stderr, "índice roto\n");
      exit(1);
    }
    std::thread([=] {
      madvise((void*)b, e.st_size, 22 /*POPULATE_READ*/);
    }).detach();  // calienta la caché de disco sin esperar
  }
  int clase(uint32_t i) const {
    return int(std::upper_bound(ini, ini + NC + 1, (int64_t)i) - ini) - 1;
  }
};
// Reparte los dibujos en lotes de longitud parecida con unas `tok` fichas
struct Grupos {
  float flojos = 1;  // parte de los dibujos flojos que se queda
  const Banco& b;
  std::vector<uint32_t> ok;
  int tok, trozo;
  Azar az;
  std::vector<uint64_t> v;
  std::vector<std::pair<int, int>> lim;
  size_t k = 0;
  Grupos(const Banco& b, std::vector<uint32_t> ok, int tok, int trozo, uint64_t sem)
      : b(b), ok(std::move(ok)), tok(tok), trozo(trozo), az(sem), v(trozo) {}
  void baraja() {
    uint32_t n = ok.empty() ? b.n : ok.size();
    for (auto& x : v) {
      uint32_t i = az.entero(n);
      if (!ok.empty()) i = ok[i];
      while (flojos < 1 && b.nota[i] == 3 && az.u() > flojos) {
        i = az.entero(n);
        if (!ok.empty()) i = ok[i];
      }
      float c = b.L[i] + az.u() * 3;
      uint32_t cb;
      memcpy(&cb, &c, 4);
      x = (uint64_t)cb << 32 | i;
    }
    std::sort(v.begin(), v.end());
    lim.clear();
    for (int i = 0; i < trozo;) {
      int j = std::min(trozo, i + tok / (b.L[(uint32_t)v[std::min(i + 100, trozo - 1)]] + 3));
      lim.push_back({i, j});
      i = j;
    }
    for (size_t i = lim.size() - 1; i > 0; i--) std::swap(lim[i], lim[az.entero(i + 1)]);
    k = 0;
  }
  void da(std::vector<uint32_t>& ids) {
    for (;;) {
      if (k >= lim.size()) baraja();
      auto [i, j] = lim[k++];
      if (j - i > 30) {
        ids.resize(j - i);
        for (int q = i; q < j; q++) ids[q - i] = (uint32_t)v[q];
        return;
      }
    }
  }
};
enum Modo { MEZCLA, CIEGO, DICHO };
// Lo que lleva letras o números no se pone del revés: despertador, reloj, calculadora, calendario,
// coche de policía y señal de stop
static bool derecho(int c) {
  return c == 1 || c == 29 || c == 142 || c == 143 || c == 206 || c == 232;
}
static void dibuja(const Banco& B, uint32_t id, Azar& z, Modo modo, Dibujo& d) {
  int L = B.L[id];
  const uint32_t o = B.O[id];
  const uint8_t* s = B.xy + 2 * (size_t)o;
  float x[TX], y[TX];
  uint8_t p[TX];
  // giro, espejo, estirón e inclinación
  double a = z.normal(.07), f = z.u() < .5 && !derecho(B.clase(id)) ? -1 : 1,
         ex = exp(z.normal(.07));
  float sh = z.normal(.05), c = cos(a), sn = sin(a), fx = f * ex, lx = 1e9, ly = 1e9, hx = -1e9,
        hy = -1e9;
  for (int i = 0; i < L; i++) {
    float v = (s[2 * i] - 128.f) * fx, w = s[2 * i + 1] - 128.f;
    v += sh * w;
    x[i] = v * c - w * sn;
    y[i] = v * sn + w * c;
    lx = std::min(lx, x[i]);
    hx = std::max(hx, x[i]);
    ly = std::min(ly, y[i]);
    hy = std::max(hy, y[i]);
    uint32_t q = o + i;
    p[i] = B.pl[q >> 3] >> (q & 7) & 1;
  }
  // tamaño y sitio en el lienzo
  float wx = hx - lx, wy = hy - ly, e = z.u(85, 238) / std::max(std::max(wx, wy), 1.f);
  wx *= e;
  wy *= e;
  double ux = z.u(), uy = z.u();
  if (z.u() < .5) {
    ux = .5 + (ux - .5) * .35;
    uy = .5 + (uy - .5) * .35;
  }
  float ox = 6 + ux * (256 - 12 - wx), oy = 6 + uy * (256 - 12 - wy);
  for (int i = 0; i < L; i++) {
    x[i] = (x[i] - lx) * e + ox;
    y[i] = (y[i] - ly) * e + oy;
  }
  // punto de más a mitad de un segmento
  int nb = B.nb.empty() ? 0 : B.nb[id], h = -1;
  bool q = z.u() < .35;
  int i = 1 + int(z.u() * (L - 1));
  if (q && i < L && !p[i]) {
    float fr = z.u(.15, .9);
    for (int k = L; k > i; k--) {
      x[k] = x[k - 1];
      y[k] = y[k - 1];
      p[k] = p[k - 1];
    }
    x[i] = x[i - 1] * (1 - fr) + x[i + 1] * fr;
    y[i] = y[i - 1] * (1 - fr) + y[i + 1] * fr;
    p[i] = 0;
    L++;
    if (z.u() < .5) h = i + 1;
    if (i < nb) nb++;
  }
  // fichas: inicio + puntos. Pluma: 0 línea, 1 salto, 2 inicio/fin
  d.T = L + 1;
  d.c = B.clase(id);
  d.xy[0][0] = d.xy[0][1] = d.ini[0][0] = d.ini[0][1] = 0;
  d.pen[0] = 2;
  int t0 = 0;
  for (int k = 0; k < L; k++) {
    if (p[k]) t0 = k;
    d.xy[k + 1][0] = x[k];
    d.xy[k + 1][1] = y[k];
    d.ini[k + 1][0] = x[t0];
    d.ini[k + 1][1] = y[t0];
    d.pen[k + 1] = p[k];
    d.obp[k] = p[k];
    d.ob[k][0] = std::clamp(x[k], 0.f, 255.f);
    d.ob[k][1] = std::clamp(y[k], 0.f, 255.f);
  }
  d.obp[L] = 2;
  d.ob[L][0] = d.ob[L][1] = 0;
  d.q = B.nota.empty() || modo != MEZCLA || z.u() < .25 ? 0 : B.nota[id];
  d.y = B.pun.empty() || !B.pun[id]
            ? NAN
            : (B.pun[id] - 1) * (5.f / 254) - 2.5f;  // en desviaciones típicas
  // relevo: a partir de la ficha hh la red sabe qué se le pide dibujar
  double r = z.u(), mj = -1;
  int hs = 1, hu = 1 + int(z.u() * L);
  for (int k = 0; k < L; k++)
    if (k == L - 1 || p[k + 1]) {
      double v = z.u();
      if (v > mj) {
        mj = v;
        hs = k + 1;
      }
    }
  d.hh = h > 0 ? h : r < .17 ? 0 : r < .37 ? 999 : r < .75 ? hs : hu;
  if (modo == CIEGO) d.hh = 999;
  if (modo == DICHO) d.hh = 0;
  d.des = 0;
  if (nb)
    d.hh = d.des = std::min(nb, L - 1);  // lo practicado: solo se aprende de lo que añadió la red
}
// Sin deformar, centrado y a 170 de lado, con la cosa dicha desde el principio: para ponerle nota
static void dibuja_fijo(const Banco& B, uint32_t id, Dibujo& d) {
  int L = B.L[id];
  const uint32_t o = B.O[id];
  const uint8_t* s = B.xy + 2 * (size_t)o;
  float lx = 1e9, ly = 1e9, hx = -1e9, hy = -1e9;
  for (int i = 0; i < L; i++) {
    lx = std::min(lx, (float)s[2 * i]);
    hx = std::max(hx, (float)s[2 * i]);
    ly = std::min(ly, (float)s[2 * i + 1]);
    hy = std::max(hy, (float)s[2 * i + 1]);
  }
  float e = 170 / std::max(std::max(hx - lx, hy - ly), 1.f), ox = 6 + .5f * (244 - (hx - lx) * e),
        oy = 6 + .5f * (244 - (hy - ly) * e);
  int t0 = 1;
  d.T = L + 1;
  d.c = B.clase(id);
  d.hh = 0;
  d.q = 0;
  d.xy[0][0] = d.xy[0][1] = d.ini[0][0] = d.ini[0][1] = 0;
  d.pen[0] = 2;
  for (int k = 0; k < L; k++) {
    uint32_t q = o + k;
    int p = B.pl[q >> 3] >> (q & 7) & 1;
    if (p) t0 = k + 1;
    d.xy[k + 1][0] = (s[2 * k] - lx) * e + ox;
    d.xy[k + 1][1] = (s[2 * k + 1] - ly) * e + oy;
    d.pen[k + 1] = p;
    d.ini[k + 1][0] = d.xy[t0][0];
    d.ini[k + 1][1] = d.xy[t0][1];
  }
}
// Lotes volcados desde Python (vuelca.py), para comprobar y para validar con los mismos dibujos
static std::vector<std::vector<Dibujo>> lee_lotes(const std::string& ruta) {
  std::vector<std::vector<Dibujo>> r;
  FILE* f = fopen(ruta.c_str(), "rb");
  if (!f) return r;
  int n;
  auto lee = [&](void* p, size_t b) {
    if (fread(p, 1, b, f) != b) {
      fprintf(stderr, "%s cortado\n", ruta.c_str());
      exit(1);
    }
  };
  while (fread(&n, 4, 1, f) == 1) {
    r.emplace_back(n);
    for (auto& d : r.back()) {
      int c[3];
      lee(c, 12);
      d.T = c[0];
      d.c = c[1];
      d.hh = c[2] & 0xffff;
      d.q = c[2] >> 16 & 3;
      if (c[2] >> 18) d.y = ((c[2] >> 18) - 1) * (5.f / 254) - 2.5f;
      lee(d.xy, 8 * d.T);
      lee(d.ini, 8 * d.T);
      lee(d.pen, d.T);
      lee(d.obp, d.T);
      lee(d.ob, 2 * d.T);
    }
  }
  fclose(f);
  return r;
}
