// Entrenador propio de la red de garabatos: lo mismo que entrena.py, a mano para AMX bf16 y
// AVX-512.
// Cada hilo genera sus dibujos, calcula su gradiente y se queda con una parte de la suma y del
// optimizador.
#include "datos.h"
#include "optim.h"
#include <array>
#include <atomic>
#include <chrono>
#include <pthread.h>
using Reloj = std::chrono::steady_clock;
static double ahora() {
  return std::chrono::duration<double>(Reloj::now().time_since_epoch()).count();
}

struct Barrera {  // espera activa y, si se alarga, cede el núcleo
  const int n;
  alignas(64) std::atomic<int> q{0};
  alignas(64) std::atomic<unsigned> g{0};
  explicit Barrera(int n) : n(n) {}
  void espera() {
    unsigned v = g.load();
    if (q.fetch_add(1) + 1 == n) {
      q = 0;
      g.store(v + 1);
      return;
    }
    for (int i = 0; g.load(std::memory_order_acquire) == v; i++)
      if (i < 20000)
        _mm_pause();
      else
        sched_yield();
  }
};
struct Args {
  double min = 5;
  std::string sal = "cpp0", de, buenos, notas, puntos, otros, cabeza, prueba, vuelca, tren, examen,
              lotes;
  float lr = .02f;
  int tok = 11000, hilos = 4, micro = 1024;
  bool decae = false;
  float flojos = 1, parte = .3f;
  double meseta = .7;
  int64_t cuantos = 0;
  uint64_t sem = 0;
};

// --- pesos en disco: "DIBP", contadores y tensores con la forma de PyTorch ---
static void guarda(const std::string& ruta, const float* p, double vistos, double fichas,
                   double seg, double pasos) {
  std::string t = ruta + ".tmp";
  FILE* f = fopen(t.c_str(), "wb");
  if (!f) {
    perror(t.c_str());
    return;
  }
  double c[4] = {vistos, fichas, seg, pasos};
  int n = TB.t.size();
  fwrite("DIBP", 1, 4, f);
  fwrite(c, 8, 4, f);
  fwrite(&n, 4, 1, f);
  std::vector<float> b;
  for (auto& x : TB.t) {
    int h[3] = {(int)x.nom.size(), x.f, x.c};
    fwrite(h, 4, 3, f);
    fwrite(x.nom.data(), 1, h[0], f);
    b.resize((size_t)x.f * x.c);
    const float* q = p + x.o;
    for (int i = 0; i < x.f; i++)
      for (int j = 0; j < x.c; j++)
        b[(size_t)i * x.c + j] = x.tr ? q[(size_t)j * x.cp + i] : q[(size_t)i * x.cp + j];
    fwrite(b.data(), 4, b.size(), f);
  }
  bool mal = ferror(f);
  if (fclose(f) || mal || rename(t.c_str(), ruta.c_str())) perror(ruta.c_str());
}
static void carga(const std::string& ruta, float* p) {
  FILE* f = fopen(ruta.c_str(), "rb");
  if (!f) {
    perror(ruta.c_str());
    exit(1);
  }
  char m[4];
  double c[4];
  int n;
  auto lee = [&](void* d, size_t b) {
    if (fread(d, 1, b, f) != b) {
      fprintf(stderr, "%s cortado\n", ruta.c_str());
      exit(1);
    }
  };
  lee(m, 4);
  lee(c, 32);
  lee(&n, 4);
  const int n0 = TB.t.size();
  if (memcmp(m, "DIBP", 4) || n < n0 - 3 || n > n0) {
    fprintf(stderr, "%s no vale\n", ruta.c_str());
    exit(1);
  }
  std::vector<float> b;
  std::vector<char> visto(n0);
  for (int k = 0; k < n; k++) {
    int h[3];
    lee(h, 12);
    std::string s(h[0], 0);
    lee(&s[0], h[0]);
    const Tens* x = 0;
    for (int i = 0; i < n0; i++)
      if (TB.t[i].nom == s) {
        x = &TB.t[i];
        visto[i] = 1;
      }
    if (!x || x->f != h[1] || x->c != h[2]) {
      fprintf(stderr, "tensor inesperado %s\n", s.c_str());
      exit(1);
    }
    b.resize((size_t)h[1] * h[2]);
    lee(b.data(), b.size() * 4);
    float* q = p + x->o;
    for (int i = 0; i < x->f; i++)
      for (int j = 0; j < x->c; j++)
        (x->tr ? q[(size_t)j * x->cp + i] : q[(size_t)i * x->cp + j]) = b[(size_t)i * x->c + j];
  }
  for (int i = 0; i < n0; i++)
    if (!visto[i] && TB.t[i].nom != "eq.weight" && TB.t[i].nom.compare(0, 3, "hq.")) {
      fprintf(stderr, "faltan tensores en %s\n", ruta.c_str());
      exit(1);
    }
  fclose(f);
}
// Mismo arranque que red.py: uniforme ±1/raíz(entradas), incrustaciones N(0,.02) y salidas a cero
static void inicia(float* p, uint64_t sem) {
  Azar z(sem + 12345);
  memset(p, 0, TB.tot * 4);
  for (auto& x : TB.t) {
    const std::string& s = x.nom;
    float* q = p + x.o;
    auto acaba = [&](const char* e) {
      size_t n = strlen(e);
      return s.size() >= n && !s.compare(s.size() - n, n, e);
    };
    if (acaba(".g") || acaba(".t"))
      for (int j = 0; j < x.c; j++) q[j] = 1;
    else if (s == "ec.weight" || s == "ep.weight")
      for (int i = 0; i < x.r; i++)
        for (int j = 0; j < x.c; j++) q[(size_t)i * x.cp + j] = z.normal(.02);
    else if (acaba("qkv.weight") || acaba("a.weight") || s == "ent.weight" || s == "ex.weight" ||
             s == "mx.weight") {
      double a = 1 / sqrt((double)x.c);
      int cc = x.tr ? x.f : x.c;
      for (int i = 0; i < x.r; i++)
        for (int j = 0; j < cc; j++) q[(size_t)i * x.cp + j] = z.u(-a, a);
    }
  }
}
static std::vector<uint32_t> lee_buenos(const std::string& ruta, int64_t n) {
  std::vector<uint32_t> r;
  if (ruta.empty()) return r;
  FILE* f = fopen(ruta.c_str(), "rb");
  if (!f) {
    perror(ruta.c_str());
    exit(1);
  }
  unsigned char h[10];
  size_t salto = 0;
  if (fread(h, 1, 10, f) == 10 && !memcmp(h, "\x93NUMPY", 6)) {
    salto = h[6] == 1 ? 10 + h[8] + 256 * h[9] : 0;
    if (!salto) {
      fprintf(stderr, "versión de .npy no admitida\n");
      exit(1);
    }
    std::string c(salto - 10, 0);
    if (fread(&c[0], 1, c.size(), f) != c.size() ||
        (c.find("|u1") == std::string::npos && c.find("|b1") == std::string::npos)) {
      fprintf(stderr, "--buenos: hace falta uint8 o bool\n");
      exit(1);
    }
  }
  fseek(f, 0, SEEK_END);
  if (ftell(f) - (long)salto != n) {
    fprintf(stderr, "--buenos: %ld marcas para %ld dibujos\n", ftell(f) - (long)salto, (long)n);
    exit(1);
  }
  fseek(f, salto, SEEK_SET);
  std::vector<uint8_t> b(n);
  if (fread(b.data(), 1, n, f) != (size_t)n) exit(1);
  fclose(f);
  for (int64_t i = 0; i < n; i++)
    if (b[i]) r.push_back(i);
  if (r.empty()) {
    fprintf(stderr, "--buenos: vacío\n");
    exit(1);
  }
  return r;
}

int main(int argc, char** argv) {
  setvbuf(stdout, 0, _IOLBF, 0);
  std::string aqui = argv[0];
  aqui = aqui.find('/') == std::string::npos ? "." : aqui.substr(0, aqui.rfind('/'));
  Args a;
  a.tren = aqui + "/tren.bin";
  a.examen = aqui + "/examen.bin";
  a.lotes = aqui + "/valida.lotes";
  for (int i = 1; i < argc; i++) {
    std::string k = argv[i];
    auto v = [&] {
      if (i + 1 >= argc) {
        fprintf(stderr, "falta el valor de %s\n", k.c_str());
        exit(1);
      }
      return std::string(argv[++i]);
    };
    if (k == "--min")
      a.min = stod(v());
    else if (k == "--sal")
      a.sal = v();
    else if (k == "--lr")
      a.lr = stof(v());
    else if (k == "--tok")
      a.tok = stoi(v());
    else if (k == "--de")
      a.de = v();
    else if (k == "--hilos")
      a.hilos = stoi(v());
    else if (k == "--buenos")
      a.buenos = v();
    else if (k == "--decae")
      a.decae = true;
    else if (k == "--notas")
      a.notas = v();
    else if (k == "--puntos")
      a.puntos = v();
    else if (k == "--otros")
      a.otros = v();
    else if (k == "--parte")
      a.parte = stof(v());
    else if (k == "--flojos")
      a.flojos = stof(v());
    else if (k == "--cabeza")
      a.cabeza = v();
    else if (k == "--cuantos")
      a.cuantos = stoll(v());
    else if (k == "--meseta")
      a.meseta = stod(v());
    else if (k == "--sem")
      a.sem = stoull(v());
    else if (k == "--micro")
      a.micro = stoi(v());
    else if (k == "--tren")
      a.tren = v();
    else if (k == "--examen")
      a.examen = v();
    else if (k == "--prueba")
      a.prueba = v();
    else if (k == "--vuelca")
      a.vuelca = v();
    else {
      fprintf(stderr, "argumento desconocido %s\n", k.c_str());
      return 1;
    }
  }
  amx_permiso();
  Optim op;
  if (a.de.empty())
    inicia(op.p, a.sem);
  else
    carga(a.de, op.p);
  memcpy(op.ema, op.p, TB.tot * 4);
  const bool prueba = !a.prueba.empty();
  std::vector<std::vector<Dibujo>> lp;
  Banco *B = 0, *B2 = 0, *Bp = 0;
  Grupos *gr = 0, *gr2 = 0;
  Azar zm(time(0));
  if (prueba) {
    lp = lee_lotes(a.prueba);
    if (lp.empty()) {
      fprintf(stderr, "sin lotes de prueba\n");
      return 1;
    }
  } else {
    B = new Banco(a.tren);
    auto trae = [](const std::string& ruta, std::vector<uint8_t>& v, size_t n) {
      if (ruta.empty()) return;
      v.resize(n);
      FILE* f = fopen(ruta.c_str(), "rb");
      if (!f || fread(v.data(), 1, n, f) != n) {
        fprintf(stderr, "%s no vale\n", ruta.c_str());
        exit(1);
      }
      fclose(f);
    };
    trae(a.notas, B->nota, B->n);
    trae(a.puntos, B->pun, B->n);
    if (!a.otros.empty()) {
      B2 = new Banco(a.otros);
      trae(a.otros + ".notas", B2->nota, B2->n);
      trae(a.otros + ".puntos", B2->pun, B2->n);
      trae(a.otros + ".nb", B2->nb, B2->n);
      gr2 = new Grupos(*B2, {}, a.tok, std::min<int64_t>(60000, B2->n), a.sem * 7919 + time(0) + 1);
      gr2->flojos = a.flojos;
      printf("otros %ld\n", (long)B2->n);
    }
    auto ok = lee_buenos(a.buenos, B->n);
    printf("dibujos %ld %ld\n", (long)B->n, (long)(ok.empty() ? B->n : ok.size()));
    gr = new Grupos(*B, std::move(ok), a.tok, 60000, a.sem * 7919 + time(0));
    if (!a.notas.empty()) gr->flojos = a.flojos;
  }
  size_t np = 0;
  for (auto& x : TB.t) np += (size_t)x.f * x.c;
  printf("números %zu\n", np);
  // validación: los mismos 12+12 lotes que entrena.py si están volcados; si no, equivalentes
  std::vector<std::vector<Dibujo>> vl;
  if (!prueba) {
    vl = lee_lotes(a.lotes);
    if (vl.size() != 24) {
      vl.clear();
      Banco E(a.examen);
      for (int m = 0; m < 2; m++) {
        Azar z(7 + m);
        Grupos ge(E, {}, 6000, 6000, 70 + m);
        std::vector<uint32_t> ids;
        for (int i = 0; i < 12; i++) {
          ge.da(ids);
          vl.emplace_back(ids.size());
          for (size_t k = 0; k < ids.size(); k++)
            dibuja(E, ids[k], z, m ? DICHO : CIEGO, vl.back()[k]);
        }
      }
    }
  }

  if (!a.cabeza
           // pone nota a los dibujos: red + cabeza (media y última ficha -> 64 -> 1) y guarda un
           // float por dibujo (NAN, sin mirar)
           .empty()) {
    std::vector<float> W(2 * D * 64 + 64 + 64 + 1);
    FILE* f = fopen(a.cabeza.c_str(), "rb");
    if (!f || fread(W.data(), 4, W.size(), f) != W.size()) {
      fprintf(stderr, "cabeza no vale\n");
      return 1;
    }
    fclose(f);
    std::vector<float> R(B->n, NAN);
    std::vector<uint32_t> ord(B->n);
    for (int64_t i = 0; i < B->n; i++) ord[i] = i;
    Azar z(5);
    if (a.cuantos && a.cuantos < B->n)
      for (int64_t i = 0; i < a.cuantos; i++) std::swap(ord[i], ord[i + z.entero(B->n - i)]);
    const int64_t M = a.cuantos ? std::min(a.cuantos, B->n) : B->n;
    std::atomic<int64_t> c{0};
    double t0 = ahora();
    Paquetes pq;
    {
      bf* t = reserva<bf>(D * ML + 4096);
      for (size_t i = 0; i < TB.t.size(); i++) pq.arma(i, op.p, t);
    }
    auto h1 = [&](int id) {
      cpu_set_t s;
      CPU_ZERO(&s);
      CPU_SET(id, &s);
      pthread_setaffinity_np(pthread_self(), sizeof s, &s);
      amx_abre();
      Hilo h(2048);
      std::vector<Dibujo> d(32);
      std::vector<const Dibujo*> p;
      for (auto& x : d) p.push_back(&x);
      for (int64_t i; (i = c.fetch_add(32)) < M;) {
        int n = std::min<int64_t>(32, M - i);
        for (int k = 0; k < n; k++) dibuja_fijo(*B, ord[i + k], d[k]);
        int a0 = 0;
        while (a0 < n) {
          int b = a0, T = 0;
          while (b < n && T + d[b].T + 1 <= 1500) {
            T += d[b].T + 1;
            b++;
          }
          h.coloca(p.data() + a0, b - a0);
          h.entra(pq, op.p);
          h.capas(pq, op.p);
          for (int k = a0; k < b; k++) {
            int o = h.so[k - a0], T = d[k].T;
            float v[2 * D];
            for (int j = 0; j < D; j++) {
              float s = 0;
              for (int t = 0; t < T; t++) s += h.H[(size_t)(o + t) * D + j];
              v[j] = s / T;
              v[D + j] = h.H[(size_t)(o + T - 1) * D + j];
            }
            const float *w = W.data(), *b1 = w + 2 * D * 64, *w2 = b1 + 64;
            float y = w2[64];
            for (int q = 0; q < 64; q++) {
              float s = b1[q];
              const float* e = w + q * 2 * D;
              for (int j = 0; j < 2 * D; j++) s += e[j] * v[j];
              if (s > 0) y += s * w2[q];
            }
            R[ord[i + k]] = y;
          }
          a0 = b;
        }
        if (id == 0 && (i / 32) % 4096 < 4) printf("%.0f %ld\n", ahora() - t0, (long)i);
      }
    };
    std::vector<std::thread> th;
    for (int i = 1; i < a.hilos; i++) th.emplace_back(h1, i);
    h1(0);
    for (auto& t : th) t.join();
    f = fopen(a.sal.c_str(), "wb");
    fwrite(R.data(), 4, R.size(), f);
    fclose(f);
    printf("%ld dibujos en %.0f s\n", (long)M, ahora() - t0);
    _exit(0);
  }
  const int H = a.hilos;
  Barrera bar(H);
  std::vector<Hilo*> hs(H);
  Paquetes pq, pe;
  std::atomic<int> cola{0};
  // estado compartido del paso; lo escribe el hilo 0 entre barreras
  std::vector<uint32_t> ids;
  std::vector<double> ns(H * 8), nks(H * 8), nqs(H * 8), nor(H * 8);
  double nqt = 0, acq = 0;
  double nn = 0, nc = 0, t0 = 0, tl = 0, tv = 0, nd = 0, nt = 0;
  float lr = 0, rec = 1, e = 0;
  int paso = 0;
  bool fin = false, valida = false;
  double ac[6];
  bool hay = false;
  std::vector<Suma> vs(vl.size());
  std::vector<std::array<double, 2>> vn(vl.size());
  for (size_t i = 0; i < vl.size(); i++)
    for (auto& d : vl[i]) {
      vn[i][0] += d.T;
      vn[i][1] += std::min(d.hh, d.T);
    }
  double fase[6] = {0};  // generar, red, suma, optimizador, espera
  auto hilo = [&](int id) {
    {
      cpu_set_t c;
      CPU_ZERO(&c);
      CPU_SET(id % sysconf(_SC_NPROCESSORS_ONLN), &c);
      if (H > 1) pthread_setaffinity_np(pthread_self(), sizeof c, &c);
    }
    amx_abre();
    Hilo& h = *(hs[id] = new Hilo(std::max(a.micro * 2, 2048)));
    Optim::Mesa mesa;
    Azar z(a.sem * 1000003 + time(0) * 64 + id + 1);
    std::vector<Dibujo> dib(1200);
    std::vector<const Dibujo*> dp;
    const int nten = TB.t.size();
    auto empaqueta = [&](const float* p, Paquetes& q) {
      for (int i; (i = cola.fetch_add(1)) < nten;) q.arma(i, p, mesa.tmp);
    };
    // Reparte los dibujos `dp` en puñados de unas `micro` fichas
    auto corre = [&](const Paquetes& w, const float* p, double n, double c, bool atras) {
      int T = 0;
      for (auto d : dp) T += (d->T + 1) & ~1;
      int m = std::max(1, int(T / (double)a.micro + .5));
      size_t k = 0;
      int hecho = 0;
      for (int i = 1; i <= m; i++) {
        size_t j = k;
        int meta = (int64_t)T * i / m;
        while (j < dp.size() && (i == m || hecho < meta)) hecho += (dp[j++]->T + 1) & ~1;
        if (j > k) h.pasa(w, p, dp.data() + k, j - k, n, c, atras);
        k = j;
      }
    };
    auto evalua = [&] {  // 12 lotes a ciegas y 12 con la clase dicha, con los pesos medios
      if (id == 0) cola = 0;
      bar.espera();
      empaqueta(op.ema, pe);
      bar.espera();
      if (id == 0) cola = 0;
      bar.espera();
      for (int i; (i = cola.fetch_add(1)) < (int)vl.size();) {
        dp.clear();
        for (auto& d : vl[i]) dp.push_back(&d);
        h.sum = Suma();
        h.nq = 0;
        corre(pe, op.ema, vn[i][0], vn[i][1], false);
        vs[i] = h.sum;
      }
      bar.espera();
      if (id == 0) {
        double r[4] = {0};
        for (int i = 0; i < 24; i++) {
          double l = (vs[i].lp + vs[i].lx + vs[i].ly) / vn[i][0];
          if (i < 12) {
            r[0] += l / 12;
            r[1] += vs[i].lc / vn[i][1] / 12;
            r[2] += vs[i].ac / vn[i][1] / 12;
          } else
            r[3] += l / 12;
        }
        printf("%s ciego %.4f clase %.3f acierta %.3f | dicho %.4f %s\n",
               fin ? "FIN VAL" : "   VAL", r[0], r[1], r[2], r[3],
               fin ? (std::to_string(paso) + " " + std::to_string((long)nd)).c_str() : "");
        guarda(a.sal + ".bin", op.ema, nd, nt, ahora() - t0, paso);
      }
      bar.espera();
    };
    if (id == 0) cola = 0;
    bar.espera();
    empaqueta(op.p, pq);
    bar.espera();
    if (id == 0) t0 = tl = tv = ahora();
    bar.espera();
    for (;;) {
      if (id == 0) {
        double t = ahora(), f = (t - t0) / (a.min * 60);
        fin = prueba ? paso >= (int)lp.size() : f >= 1;
        if (prueba) f = 0;
        double k =
            std::min(1., (paso + 1) / 150.) * (a.decae ? 1 - f : std::min(1., (1 - f) / a.meseta));
        lr = a.lr * std::max(k, .01);
        if (prueba) lr = a.lr;
        e = std::min(.999, (paso + 1.) / (paso + 20));
        if (!fin && !prueba) {
          const bool o = gr2 && zm.u() < a.parte;
          (o ? gr2 : gr)->da(ids);
          Bp = o ? B2 : B;
        }
      }
      bar.espera();
      if (fin) break;
      double r0 = ahora();
      // 1. cada hilo prepara sus dibujos
      dp.clear();
      if (prueba) {
        auto& L = lp[paso];
        for (size_t i = id; i < L.size(); i += H) dp.push_back(&L[i]);
      } else {
        size_t n = 0;
        if (dib.size() < ids.size() / H + 1) dib.resize(ids.size() / H + 1);
        for (size_t i = id; i < ids.size(); i += H) {
          dibuja(*Bp, ids[i], z, MEZCLA, dib[n]);
          dp.push_back(&dib[n++]);
        }
      }
      double x = 0, y = 0, w = 0;
      for (auto d : dp) {
        x += d->T - d->des;
        y += std::max(0, std::min(d->hh, d->T) - d->des);
        w += d->y == d->y && d->hh < d->T;
      }
      ns[id * 8] = x;
      nks[id * 8] = y;
      nqs[id * 8] = w;
      h.sum = Suma();
      bar.espera();
      double n = 0, c = 0, nq = 0;
      for (int i = 0; i < H; i++) {
        n += ns[i * 8];
        c += nks[i * 8];
        nq += nqs[i * 8];
      }
      h.nq = nq;
      if (id == 0) nqt = nq;
      double r1 = ahora();
      // 2. ida y vuelta
      corre(pq, op.p, n, c, true);
      double r2 = ahora();
      bar.espera();
      double r3 = ahora();
      // 3. suma de gradientes y norma, cada hilo un tramo
      {
        size_t t = (TB.tot / H + 63) & ~size_t(63), i0 = std::min(TB.tot, t * id),
               i1 = std::min(TB.tot, i0 + t);
        double s = 0;
        float* G[64];
        for (int i = 0; i < H; i++) G[i] = hs[i]->G;
        for (size_t b = i0; b < i1; b += 4096) {
          v16 q = cero();
          for (size_t i = b; i < std::min(i1, b + 4096); i += 16) {
            v16 u = ld(G[0] + i);
            st(G[0] + i, cero());
            for (int j = 1; j < H; j++) {
              u = _mm512_add_ps(u, ld(G[j] + i));
              st(G[j] + i, cero());
            }
            st(op.g + i, u);
            q = _mm512_fmadd_ps(u, u, q);
          }
          s += red_(q);
        }
        nor[id * 8] = s;
      }
      if (id == 0) cola = 0;
      bar.espera();
      double r4 = ahora();
      if (id == 0) {
        double s = 0;
        for (int i = 0; i < H; i++) s += nor[i * 8];
        rec = std::min(1., 2 / (sqrt(s) + 1e-6));
        nn = n;
        nc = c;
        if (prueba) {
          Suma t;
          for (auto q : hs) t.mas(q->sum);
          printf(
              "prueba %d perdida %.9g pluma %.9g x %.9g y %.9g clase %.9g acierto %.9g norma "
              "%.9g\n",
              paso, (t.lp + t.lx + t.ly) / n + .25 * t.lc / c, t.lp / n, t.lx / n, t.ly / n,
              t.lc / c, t.ac / c, sqrt(s));
          if (!a.vuelca.empty())
            guarda(a.vuelca + std::to_string(paso) + ".grad", op.g, 0, 0, 0, 0);
        }
      }
      bar.espera();
      // 4. optimizador, media móvil y empaquetado
      for (int i; (i = cola.fetch_add(1)) < nten;) {
        auto& k = op.tareas[i];
        op.hace(k, mesa, lr, paso + 1, rec, e);
        pq.arma(k.t, op.p, mesa.tmp);
      }
      double r5 = ahora();
      bar.espera();
      if (id == 0) {
        paso++;
        nd += prueba ? lp[paso - 1].size() : ids.size();
        nt += nn;
        Suma t;
        for (auto q : hs) t.mas(q->sum);
        if (nqt > 0) acq = acq ? acq * .98 + t.lq / nqt * .02 : t.lq / nqt;
        double v[6] = {
            (t.lp + t.lx + t.ly) / nn, t.lc / nc, t.lp / nn, t.lx / nn, t.ly / nn, t.ac / nc};
        if (nc > 0 || !hay)
          for (int i = 0; i < 6; i++) ac[i] = hay ? ac[i] * .98 + v[i] * .02 : v[i];
        hay = true;
        fase[0] += r1 - r0;
        fase[1] += r2 - r1;
        fase[2] += r3 - r2;
        fase[3] += r4 - r3;
        fase[4] += r5 - r4;
        double s = ahora();
        fase[5] += s - r5;
        valida = !prueba && s - tv > 300;
        if (prueba && !a.vuelca.empty()) {
          guarda(a.vuelca + std::to_string(paso - 1) + ".pesos", op.p, 0, 0, 0, 0);
          guarda(a.vuelca + std::to_string(paso - 1) + ".ema", op.ema, 0, 0, 0, 0);
        }
        if (!prueba && (paso == 1 || s - tl > (a.min < 10 ? 20 : 60))) {
          tl = s;
          printf(
              "%.1fm paso %d dib %.0fk %.0f/s fich/s %.0f lr %.2f | %.3f %.3f %.3f %.3f %.3f %.3f "
              "nota %.3f\n",
              (s - t0) / 60, paso, nd / 1e3, nd / (s - t0), nt / (s - t0), lr / a.lr, ac[0], ac[1],
              ac[2], ac[3], ac[4], ac[5], acq);
        }
        if (valida) tv = s;
      }
      bar.espera();
      if (valida) evalua();
    }
#ifndef PERFIL
    if (!prueba) evalua();
#endif
  };
  std::vector<std::thread> th;
  for (int i = 1; i < H; i++) th.emplace_back(hilo, i);
  hilo(0);
  for (auto& t : th) t.join();
#ifdef PERFIL
  {
    const char* q[] = {"entra",   "norma1", "mm qkv",     "giro qkv", "atención",
                       "o+densa", "pluma",  "clase",      "xy",       "v densa",
                       "g densa", "v o",    "v atención", "v qkv",    "v entra"};
    double s = 0;
    for (int i = 0; i < 15; i++) {
      printf("%s %.0f, ", q[i], CIC[i] / nt);
      s += CIC[i] / nt;
    }
    printf("total %.0f ciclos/ficha\n", s);
  }
#endif
  printf(
      "fases (s): generar %.1f, red %.1f, espera %.1f, suma %.1f, optimizador %.1f, espera %.1f | "
      "%.0f fichas en %.1f s\n",
      fase[0], fase[1], fase[2], fase[3], fase[4], fase[5], nt, ahora() - t0);
  fflush(stdout);
  _exit(0);
}
