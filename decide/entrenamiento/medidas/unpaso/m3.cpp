#include <omp.h>
// El examen, partida a partida. Resuelve cada mundo entero y juega contra la presa perfecta con cada configuración.
//   ./medir carpeta mapas partidas semilla config...
//   config: pesos.bin:futuros[:repite]   repite = sin la regla de no volver a una situación ya vista
//           directas                      sin red: los tres van por el camino más corto a por la presa
//           mano:futuros[:libres:lejos]   sin red: la misma búsqueda con un valor escrito a mano (mano.h)
// Mismo orden de azar que examen.cpp: con s2.bin:1200 tienen que salir las mismas partidas.
#include "arbol.h"
#include "exacto2.h"
#include "mano.h"
#include <bitset>
#include <cmath>
#include <map>
#include <memory>
#include <string>
#include <sys/stat.h>
#include "mundos.h"
typedef Arbol<120000, 20000> A;
struct Config {
  std::string nombre;
  const Red *red = nullptr;
  int futuros = 0;
  bool repite = false, mano = false; int modo = 0; float tau=5; // 1: valor de la red a un paso; 2: politica red + valor mano; 3: valor red + politica uniforme; 4: mano a dos pasos (minimax)
  AMano valor;
};
struct Partida {
  int turnos = 0, minimo = 0;
  std::string traza;
};
struct Suelta {
  float calcula;
  int real;
};
static bool fin(const Estado &s) { return s.p == s.h[0] || s.p == s.h[1] || s.p == s.h[2]; }

// Con dos cuerpos: desde qué sitios se escapa siempre. Análisis hacia atrás, como exacto2.h pero con dos.
struct Dos {
  typedef std::bitset<256> B;
  int N;
  vector<B> L0, L2;
  double escapa = 0;
  Dos(const Mundo &m) : N(m.N), L0(N * N), L2(N * N) {
    for (int a = 0; a < N; a++)
      for (int b = 0; b < N; b++) {
        L0[a * N + b][a] = L0[a * N + b][b] = 1;
        L2[a * N + b] = L0[a * N + b];
      }
    for (bool cambia = true; cambia;) {
      cambia = false;
      vector<B> n0 = L0, n2 = L2;
#pragma omp parallel for reduction(| : cambia)
      for (int a = 0; a < N; a++)
        for (int b = 0; b < N; b++) {
          B r;
          for (int i = 0; i < m.nv[a]; i++)
            for (int j = 0; j < m.nv[b]; j++) r |= L2[m.v[a][i] * N + m.v[b][j]];
          int k = a * N + b;
          for (int p = 0; p < N; p++) {
            bool t0 = true, t2 = true;
            for (int i = 0; i < m.nv[p]; i++) {
              t0 &= r[m.v[p][i]];
              t2 &= L0[k][m.v[p][i]];
            }
            if (t0 && !L0[k][p]) n0[k][p] = 1, cambia = true;
            if (t2 && !L2[k][p]) n2[k][p] = 1, cambia = true;
          }
        }
      L0.swap(n0);
      L2.swap(n2);
    }
    double c = 0;
    for (auto &x : L0) c += x.count();
    escapa = 1 - c / ((double)N * N * N);
  }
};

int main(int ac, char **av) {
  std::string dir = av[1];
  int NM = atoi(av[2]), NG = atoi(av[3]), semilla = atoi(av[4]);
  vector<Config> C;
  std::map<std::string, Red *> redes;
  for (int i = 5; i < ac; i++) {
    std::string s = av[i];
    Config c;
    c.nombre = s;
    auto carga=[&](const char*f){ if(!redes[f]){redes[f]=(Red*)aligned_alloc(64,sizeof(Red)); FILE*q=fopen(f,"rb"); if(!q||!fread(redes[f],sizeof(Red),1,q)) exit(1); fclose(q);} return redes[f]; };
    if (s.rfind("uno:",0)==0) { c.modo=1; c.red=carga(s.c_str()+4); }
    else if (s.rfind("polred:",0)==0) { c.modo=2; c.red=carga("pesos.bin"); c.futuros=atoi(s.c_str()+7); c.valor.libres=1; c.valor.lejos=1; }
    else if (s.rfind("valred:",0)==0) { c.modo=3; c.red=carga("pesos.bin"); c.futuros=atoi(s.c_str()+7); }
    else if (s.rfind("manopol:",0)==0) { c.modo=5; c.mano=true; float tau=5; sscanf(s.c_str(),"manopol:%d:%f",&c.futuros,&tau); c.valor.libres=1; c.valor.lejos=.6; c.tau=tau; }
    else if (s.rfind("mano2",0)==0) { c.modo=4; c.mano=true; c.valor.libres=1; c.valor.lejos=.6; }
    else if (s.rfind("mano:", 0) == 0) {
      c.mano = true;
      sscanf(s.c_str(), "mano:%d:%f:%f", &c.futuros, &c.valor.libres, &c.valor.lejos);
    } else if (s != "directas") {
      size_t a = s.find(':'), b = s.find(':', a + 1);
      std::string f = s.substr(0, a);
      c.futuros = atoi(s.c_str() + a + 1);
      c.repite = b != std::string::npos;
      if (!redes[f]) {
        redes[f] = (Red *)aligned_alloc(64, sizeof(Red));
        FILE *q = fopen(f.c_str(), "rb");
        if (!q || !fread(redes[f], sizeof(Red), 1, q))
          return fprintf(stderr, "falta %s\n", f.c_str()), 1;
        fclose(q);
      }
      c.red = redes[f];
    }
    C.push_back(c);
  }
  mkdir(dir.c_str(), 0755); // si ya existe, no pasa nada
  std::string base = dir + "/" + std::to_string(semilla);
  FILE *fp = fopen((base + "-partidas.csv").c_str(), "w"),
       *fs = fopen((base + "-calculo.csv").c_str(), "w"),
       *fm = fopen((base + "-mundos.csv").c_str(), "w"),
       *ft = fopen((base + "-trazas.txt").c_str(), "w");
  setvbuf(fp,0,_IONBF,0); if (!fp || !fs || !fm || !ft) return fprintf(stderr, "no existe la carpeta %s\n", dir.c_str()), 1;
  fprintf(fp, "semilla,mundo,partida,config,turnos,minimo\n");
  fprintf(fs, "semilla,mundo,partida,config,calcula,real\n");
  fprintf(fm, "semilla,mundo,ancho,alto,sitios,posiciones,captura_mas_larga,escapa_con_tres,escapa_"
              "con_dos,casillas\n");
  Azar z;
  z.s = 0x9E3779B97F4A7C15ull * semilla;
  for (int i = 0; i < 20; i++) z.n();
  for (int q = 0; q < NM; q++) {
    auto m = std::make_unique<Mundo>();
    do genera(*m, z);
    while (m->N > 158);
    static int DE=getenv("DE")?atoi(getenv("DE")):0, A_=getenv("A")?atoi(getenv("A")):999;
    if (q<DE||q>=A_) continue;
    double t0_=omp_get_wtime(); Exacto X(*m); fprintf(stderr,"resuelto %.1f s\n",omp_get_wtime()-t0_);
    struct {double escapa=0;} dos;
    fprintf(fm, "%d,%d,%d,%d,%d,%.0f,%d,%.6f,%.4f,", semilla, q, m->W, m->H, m->N, X.estados,
            X.maxT, X.escapa, dos.escapa);
    for (int i = 0; i < m->W * m->H; i++) fputc(m->libre[i] ? '1' : '0', fm);
    fputc('\n', fm);
    fflush(fm);
    int NC = C.size();
    vector<Partida> P(NC * NG);
    vector<vector<Suelta>> S(NC * NG);
#pragma omp parallel for schedule(dynamic, 1) collapse(2)
    for (int g = 0; g < NG; g++)
      for (int c = 0; c < NC; c++) {
        static thread_local A *t = new A;
        static thread_local Traza *tr = new Traza;
        static thread_local Base *B = (Base *)aligned_alloc(64, sizeof(Base));
        static thread_local Historia *H = new Historia;
        const Config &K = C[c];
        if (K.red) prepara(*K.red, *m, *B);
        Azar y;
        y.s = (q * 1000003ull + g * 7919ull + 1) * 0x9E3779B97F4A7C15ull | 1;
        for (int i = 0; i < 20; i++) y.n();
        auto ev = [&](const Estado &s, float pol[3][7]) {
          int k = s.tipo == 1 ? 3 : 1;
          if (K.modo==5) {
            for (int i = 0; i < k; i++) {
              int de = k==3 ? s.h[i] : s.p, n = m->nv[de]; float l[7];
              for (int j = 0; j < n; j++) { Estado e = s; if (k==3) e.h[i]=m->v[de][j]; else e.p=m->v[de][j]; e.tipo=(s.tipo+1)%3;
                float v = fin(e) ? -3 : K.valor.turnos(*m,e); l[j] = (k==3?-v:v)/K.tau; }
              A::blando(l,pol[i],n);
            }
            return K.valor.turnos(*m, s);
          }
          if (K.mano) {
            for (int i = 0; i < k; i++) {
              int n = m->nv[k == 3 ? s.h[i] : s.p];
              for (int j = 0; j < n; j++) pol[i][j] = 1.f / n;
            }
            return K.valor.turnos(*m, s);
          }
          float v = adelante(*K.red, *m, s, *tr, B);
          if (K.modo==3) { for (int i = 0; i < k; i++) { int n = m->nv[k == 3 ? s.h[i] : s.p]; for (int j = 0; j < n; j++) pol[i][j] = 1.f / n; } return v; }
          if (K.modo==2) v = K.valor.turnos(*m, s);
          for (int i = 0; i < k; i++) A::blando(tr->lg[i], pol[i], m->nv[k == 3 ? s.h[i] : s.p]);
          return v;
        };
        auto piensa = [&](const Estado &s) {
          t->reinicia(*m, s);
          t->simula(*m, ev);
          for (int i = 1; i < K.futuros; i++)
            if (t->simula(*m, ev) < 0) break;
        };
        // la regla a mano sin búsqueda: de todas las jugadas de las tres, la que mejor deja las cosas, sin repetir
        auto unpaso = [&](Estado &s) {
          float mejor = 1e9f;
          Estado b = s;
          for (int i = 0; i < m->nv[s.h[0]]; i++)
            for (int j = 0; j < m->nv[s.h[1]]; j++)
              for (int k = 0; k < m->nv[s.h[2]]; k++) {
                Estado e = s;
                e.h[0] = m->v[s.h[0]][i];
                e.h[1] = m->v[s.h[1]][j];
                e.h[2] = m->v[s.h[2]][k];
                e.tipo = 2;
                if (!fin(e) && H->hay(2, clave(e.h, e.p))) continue;
                float v;
                if (fin(e)) v=-1;
                else if (K.modo==1) v = adelante(*K.red, *m, e, *tr, B);
                else if (K.modo==4) { // la presa hace sus dos movimientos, y se mira el peor
                  v=-1;
                  for(int a=0;a<m->nv[e.p]&&v<mejor;a++){ Estado e1=e; e1.p=m->v[e.p][a]; e1.tipo=0; if(fin(e1)) continue;
                    for(int b2=0;b2<m->nv[e1.p]&&v<mejor;b2++){ Estado e2=e1; e2.p=m->v[e1.p][b2]; e2.tipo=1; if(fin(e2)) continue;
                      // responden las tres con la mejor jugada barata: valor en su turno
                      float w=K.valor.turnos(*m,e2); if(w>v) v=w; } }
                }
                else v = K.valor.turnos(*m, e);
                if (v < mejor) mejor = v, b = e;
              }
          b.tipo = s.tipo;
          s = b;
        };
        auto cazadoras = [&](Estado &s) {
          piensa(s);
          int k = 0;
          for (int i = 0; i < 3; i++) {
            int b = k >= 0 ? t->masvisto(k) : -1;
            if (b < 0) {
              int j0 = 0;
              float *L = t->pol[0][i];
              for (int j = 1; j < m->nv[s.h[i]]; j++)
                if (L[j] > L[j0]) j0 = j;
              s.h[i] = m->v[s.h[i]][j0];
              k = -1;
              continue;
            }
            k = b;
            s.h[i] = t->a[b].h[i];
          }
        };
        auto directas = [&](Estado &s) {
          for (int i = 0; i < 3; i++) {
            int M = 999, n = 0, b = 0;
            for (int j = 0; j < m->nv[s.h[i]]; j++) {
              int d = m->D[m->v[s.h[i]][j]][s.p];
              if (d < M) M = d, n = 0;
              if (d == M && y.k(++n) == 0) b = m->v[s.h[i]][j];
            }
            s.h[i] = b;
          }
        };
        auto perfecta = [&](Estado &s) {
          int M = -1, n = 0, b = s.p;
          for (int i = 0; i < m->nv[s.p]; i++) {
            Estado e = s;
            e.p = m->v[s.p][i];
            e.tipo = s.tipo == 0 ? 1 : 0;
            int v = fin(e) ? 0 : X.t(e);
            if (v > M) M = v, n = 0;
            if (v == M && y.k(++n) == 0) b = e.p;
          }
          s.p = b;
        };
        Estado ini;
        for (int i = 0; i < 3; i++) ini.h[i] = y.k(m->N);
        ini.tipo = 0;
        {
          int M = -1, n = 0;
          for (int p = 0; p < m->N; p++) {
            Estado e = ini;
            e.p = p;
            int v = X.t(e);
            if (v > M) M = v, n = 0;
            if (v == M && y.k(++n) == 0) ini.p = p;
          }
        }
        for (int i = 0; i < 3; i++) {
          Estado s;
          do {
            for (int k = 0; k < 3; k++) s.h[k] = y.k(m->N);
            s.p = y.k(m->N);
            s.tipo = y.k(3);
          } while (fin(s));
          int o = X.t(s);
          continue;
          piensa(s);
          S[c * NG + g].push_back({t->valor(), o});
        }
        Estado s = ini;
        int n = 0;
        H->limpia();
        H->mete(s);
        t->his = K.repite ? nullptr : H;
        Partida &R = P[c * NG + g];
        R.minimo = X.t(ini);
        auto apunta = [&] {
          char b[40];
          snprintf(b, 40, "%d.%d.%d.%d ", m->celda[s.h[0]], m->celda[s.h[1]], m->celda[s.h[2]],
                   m->celda[s.p]);
          R.traza += b;
        };
        apunta();
        while (n < 300) {
          if (s.tipo == 1) {
            if (K.modo==1 || (K.mano && !K.futuros)) unpaso(s);
            else if (K.red || K.mano) cazadoras(s);
            else directas(s);
          } else {
            n++;
            perfecta(s);
          }
          s.tipo = (s.tipo + 1) % 3;
          H->mete(s);
          apunta();
          if (fin(s)) break;
        }
        t->his = nullptr;
        R.turnos = fin(s) ? n : 0;
        {
#pragma omp critical
 fprintf(stdout,"%d,%d,%d,%s,%d,%d\n",semilla,q,g,C[c].nombre.c_str(),R.turnos,R.minimo),fflush(stdout);}
      }
    for (int c = 0; c < NC; c++)
      for (int g = 0; g < NG; g++) {
        const Partida &R = P[c * NG + g];
        fprintf(fp, "%d,%d,%d,%s,%d,%d\n", semilla, q, g, C[c].nombre.c_str(), R.turnos, R.minimo);
        for (auto &e : S[c * NG + g])
          fprintf(fs, "%d,%d,%d,%s,%.2f,%d\n", semilla, q, g, C[c].nombre.c_str(), e.calcula,
                  e.real);
        if (c < 2 || !C[c].red)
          fprintf(ft, "%d %d %s %s\n", q, g, C[c].nombre.c_str(), R.traza.c_str());
      }
    fflush(fp);
    fflush(fs);
    fflush(ft);
    fprintf(stderr, "%d ", q);
  }
}
