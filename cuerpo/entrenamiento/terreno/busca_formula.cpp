// Busca los números de la fórmula del suelo roto (regla.h), con CMA-ES: sortea cuarenta juegos de
// números alrededor de uno, los echa a andar, se corre hacia los veinte mejores y aprende hacia
// dónde y cuánto conviene cambiar la próxima vez. Practica en las mismas clases de suelo que la red
// y con la misma física, y puntúa lo que se examina: 6 metros en 15 segundos y de pie.
//
//   clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -Wno-everything \
//     busca_formula.cpp -o busca_formula
//   ./busca_formula SEMILLA MILLONES SALIDA.txt INICIO.txt [PASO] [JUEGO]
//
// MILLONES: de decisiones. INICIO: de qué números parte, uno o tres juegos de 45. PASO: cuánto
// cambia cada número al empezar (0,25). JUEGO: cuál de los tres se busca. 0, con todas las patas; 1,
// si le falta alguna; 2, si le quedan tres. Los otros dos salen como entraron.
//
// Las órdenes con las que salieron los números de formulas/ están en formulas/LEEME.md. Con las
// mismas opciones da siempre lo mismo, sean cuantos sean los hilos (HILOS, 4 si no se dice).
#include "regla.h"
#include <stdio.h>
#include <stdlib.h>
#include <algorithm>
#include <atomic>
#include <chrono>
#include <cmath>
#include <functional>
#include <thread>
#include <vector>
static double segundos() {
  return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();
}
static int N_HILOS = 4;
// llama a tarea(i) para cada i de 0 a n-1, repartidas entre los hilos
template <class Fn>
static void paral(int n, Fn tarea) {
  std::atomic<int> siguiente{0};
  std::vector<std::thread> hilos;
  for (int h = 0; h < N_HILOS; h++)
    hilos.emplace_back([&] {
      int i;
      while ((i = siguiente++) < n) tarea(i);
    });
  for (auto& x : hilos) x.join();
}

// ---------- echar a andar una fórmula ----------
constexpr float SEGUNDOS = 15, LEJOS = 6;  // metros
// los que se le añaden para que pierda las patas: el reloj no cuenta hasta que pierde la última
constexpr float SEGUNDOS_PERDIENDO = 4;
// qué patas pierde por el camino: las del juego de números que se busca
enum Pierde { NINGUNA = 0, ALGUNA = 1, HASTA_TRES = 2 };
// Lo que ha hecho un cuerpo desde que pierde la última pata: metros que avanza hacia la meta, y qué
// parte del rato va de pie y qué parte apoyando la panza
struct Sale {
  float metros, de_pie, panza;
  bool cruza;
};
static Suelos SIN_RELIEVE;
static Mando SIN_SORPRESAS;

// Un cuerpo nuevo en su terreno, con la meta hacia +x. sorteo: lo que tiene de distinto cada uno
static void prepara(Mundo& mundo, int k, int n_patas, Pierde pierde, const float* alturas,
                    const float* alturas_de_bola, Azar& sorteo) {
  Cuerpo& cuerpo = mundo.cuerpo;
  cuerpo.alturas_suelo[k] = alturas;
  cuerpo.alturas_de_bola[k] = alturas_de_bola;
  cuerpo.escala_suelo[k] = 1;
  cuerpo.roce[k] = .9f;
  cuerpo.gravedad[k] = 9.81f;
  mundo.centro_que_ve[k] = -1;
  Forma& f = mundo.forma[k];
  const float escala = sorteo.entre(.85f, 1.15f), primera = sorteo.entre(0, 6.2832f);
  f.escala = escala;
  f.radio_centro = .24f * sorteo.entre(.88f, 1.12f) * escala;
  const float LARGO[SEG] = {.30f, .30f, .28f}, RADIO[SEG] = {.062f, .050f, .038f};
  for (int tramo = 0; tramo < SEG; tramo++) {
    f.largo[tramo] = LARGO[tramo] * sorteo.entre(.82f, 1.2f) * escala;
    f.radio[tramo] = RADIO[tramo] * escala;
  }
  if (pierde != NINGUNA && sorteo.uniforme() < .5f) {
    // las patas como quedan al volver a montarse: con huecos muy desiguales, pero sin juntarse más
    // de lo que cabe
    const float menor = fminf(.95f, .8f * 6.2832f / n_patas);
    float hueco[PATAS], suma = 0, angulo = primera;
    for (int i = 0; i < n_patas; i++) suma += hueco[i] = -logf(1 - sorteo.uniforme() * .999f);
    for (int i = 0; i < PATAS; i++) {
      f.angulo[i] = angulo;
      if (i < n_patas) angulo += menor + (6.2832f - n_patas * menor) * hueco[i] / suma;
    }
  } else {
    // repartidas con más o menos desorden. Si no pierde ninguna, el del examen
    const float desorden = pierde != NINGUNA ? sorteo.entre(0, .42f) : .25f;
    for (int i = 0; i < PATAS; i++)
      f.angulo[i] = primera + (i + sorteo.entre(-desorden, desorden)) * 6.2832f / n_patas;
  }
  masas(cuerpo, k, f, sorteo.entre(.85f, 1.2f));
  vf origen = F(0), altura;
  Vec3 normal;
  cuerpo.mide_suelo(vec3(origen, origen, origen), altura, normal, true);
  pon(cuerpo.orientacion[0], k, {0, 0, 0, 1});
  pon(cuerpo.pos[0], k, 0, 0, altura[k] + .6f * escala);
  pon(cuerpo.vel[0], k, 0, 0, 0);
  pon(cuerpo.vel_giro[0], k, 0, 0, 0);
  for (int b = 1; b < cuerpo.n_piezas(); b++) cuerpo.unida[b][k] = cuerpo.rigidez[b][k] = 1;
  for (int i = 0; i < n_patas; i++) colocaPata(cuerpo, k, i, 0, 0, 0);
  for (int i = 0; i <= PATAS; i++) {
    pon(mundo.meta[i], k, 1, 0, 0);
    mundo.rapidez[i][k] = 1;
  }
  for (int b = 0; b < PIEZAS; b++) {
    mundo.sentido_rodilla[b][k] = 1;
    for (int m = 0; m < MEM; m++) mundo.memoria[b][m][k] = 0;
    for (int x = 0; x < 2; x++) mundo.accion[b][x][k] = mundo.accion_previa[b][x][k] = 0;
  }
}

// W cuerpos con las mismas patas, cada uno en su terreno, movidos por los tres juegos de 'numeros'
static void recorre(const float* numeros, int n_patas, uint64_t semilla, Pierde pierde,
                    const float* const* alturas, const float* const* alturas_de_bola, Sale* sale) {
  static thread_local Mundo* mundo_del_hilo = new (std::align_val_t(64)) Mundo;
  static thread_local EstadoR estado;
  Mundo& mundo = *mundo_del_hilo;
  Cuerpo& cuerpo = mundo.cuerpo;
  mundo.crea(n_patas, semilla * 31 + 7, &SIN_RELIEVE, &SIN_SORPRESAS);
  Azar sorteo{semilla * 77 + 5};
  estado.nace();
  cuerpo.suelo_roto = true;
  for (int k = 0; k < W; k++)
    prepara(mundo, k, n_patas, pierde, alturas[k], alturas_de_bola[k], sorteo);

  // La mitad de las veces las pierde justo como en el examen: desde los 2 segundos, una cada dos o,
  // hasta quedarse en tres, una por segundo. La otra mitad, todas a la vez a cualquier hora
  int por_soltar[W] = {};
  float cuando[W] = {};
  bool como_en_el_examen[W] = {};
  if (pierde != NINGUNA)
    for (int k = 0; k < W; k++) {
      por_soltar[k] = pierde == HASTA_TRES ? 9 : n_patas > 5 && sorteo.uniforme() < .5f ? 2 : 1;
      por_soltar[k] = std::min(por_soltar[k], std::max(0, n_patas - 3));
      como_en_el_examen[k] = sorteo.uniforme() < .5f;
      cuando[k] = como_en_el_examen[k] ? 2 : sorteo.entre(.3f, 4.f);
    }
  mundo.rumbo = F(0);
  mundo.mide();

  // el reloj y los metros empiezan a contar cuando se suelta la última
  const int tics_que_cuentan = (int)(SEGUNDOS * 30 + .5f);
  const int tics = (int)((SEGUNDOS + (pierde != NINGUNA ? SEGUNDOS_PERDIENDO : 0)) * 30 + .5f);
  int empieza[W] = {};
  float desde[W] = {}, lo_mas_lejos[W] = {}, de_pie[W] = {}, panza[W] = {};
  bool roto[W] = {};
  for (int t = 0; t < tics; t++) {
    for (int k = 0; k < W; k++)
      while (por_soltar[k] > 0 && t * DT >= cuando[k]) {
        int cadera = cuerpo.arbol.cadera[sorteo.entero() % n_patas];
        if (cuerpo.unida[cadera][k] < .5f) continue;
        cuerpo.unida[cadera][k] = 0;
        por_soltar[k]--;
        if (como_en_el_examen[k]) cuando[k] += pierde == HASTA_TRES ? 1 : 2;
        empieza[k] = t;
        desde[k] = lo_mas_lejos[k] = cuerpo.pos[0].x[k];
        de_pie[k] = panza[k] = 0;
      }
    vf pide[PIEZAS][2];
    memset(pide, 0, sizeof pide);
    regla(mundo, numeros, estado, pide, false, true);
    mundo.actua(pide);
    mundo.fisica();
    mundo.mide();
    vf derecha = gira(cuerpo.orientacion[0], vec3(F(0), F(0), F(1))).z;
    for (int k = 0; k < W; k++) {
      if (t - empieza[k] >= tics_que_cuentan) continue;
      float x = cuerpo.pos[0].x[k];
      if (!(fabsf(x) < 1e3f)) roto[k] = true;
      lo_mas_lejos[k] = fmaxf(lo_mas_lejos[k], x);
      de_pie[k] += derecha[k] > .3f;
      panza[k] += cuerpo.apoyo[0][0][k] > 2;
    }
  }
  for (int k = 0; k < W; k++) {
    const float contados = std::min(tics_que_cuentan, tics - empieza[k]);
    const float metros = lo_mas_lejos[k] - desde[k];
    sale[k].metros = roto[k] ? 0.f : metros;
    sale[k].de_pie = de_pie[k] / contados;
    sale[k].panza = panza[k] / contados;
    sale[k].cruza = !roto[k] && metros >= LEJOS && de_pie[k] >= .8f * contados;
  }
}

// ---------- los terrenos y la nota ----------
// Diez casos: el llano y las cuatro clases de suelo, dos veces cada uno. Cada caso lleva su dureza
// aparte, que sube cuando lo cruza más de la mitad
constexpr int CASOS = 10;
// de cada clase, sitios de blando a duro. Hay otros tantos que solo se usan para elegir al final
constexpr int SITIOS_DE_CADA = 48, SITIOS_EN_TOTAL = 4 * SITIOS_DE_CADA;
struct Terrenos {
  std::vector<float> llano;
  std::vector<std::vector<float>> alturas, alturas_de_bola;
  void pinta(uint64_t semilla) {
    llano.assign(CASILLAS_SUELO * CASILLAS_SUELO, 0.f);
    alturas.assign(2 * SITIOS_EN_TOTAL, std::vector<float>(CASILLAS_SUELO * CASILLAS_SUELO));
    alturas_de_bola = alturas;
    paral(2 * SITIOS_EN_TOTAL, [&](int i) {
      const float dureza = .05f + 1.f * (i % SITIOS_DE_CADA) / (SITIOS_DE_CADA - 1);
      const int clase = 1 + i / SITIOS_DE_CADA % 4;
      // las grietas, de más anchas y más o menos hondas que en el examen. Con todo a la vez, en la
      // mitad de los sitios
      Azar azar{semilla * 77 + i};
      Grietas grietas;
      grietas.ancho = azar.entre(.15f, .5f);
      grietas.hondo = .08f + .6f * dureza;
      grietas.losas = azar.entre(1, 1.3f);
      if (clase == ROTO) grietas.ancho *= .8f;
      const bool a_medida = clase == GRIETAS || (clase == ROTO && i % 2);
      pinta_terreno(alturas[i].data(), clase, dureza, 5000000 + semilla * 1000 + i,
                    a_medida ? &grietas : nullptr);
      allana(alturas[i].data(), 0, 0, .7f, 1.2f);
      engorda(alturas[i].data(), alturas_de_bola[i].data());
    });
  }
};
static Terrenos TERRENOS;
static float DUREZA[CASOS] = {0, .4f, .2f, .4f, .2f, 0, .4f, .2f, .4f, .2f};

// cuántas patas tiene de nacimiento el cuerpo del turno que toca
static int patas_de(Pierde pierde, uint64_t turno) {
  const int TODAS[4] = {5, 5, 4, 6}, PARA_TRES[4] = {4, 5, 6, 5};
  return pierde == HASTA_TRES ? PARA_TRES[turno % 4]
         : pierde == ALGUNA   ? 5 + turno % 2
                              : TODAS[turno % 4];
}
// La nota media de unos números. juegos: los tres. sorteo: qué cuerpos y qué sitios le tocan, los
// mismos para todos los que se comparan. cruzan: si se da, suma cuántos cruzan en cada caso. al_final:
// en los sitios que no se han usado para buscar, de cualquier dureza
static float nota(const float* juegos, Pierde pierde, uint64_t sorteo, int repeticiones,
                  int* cruzan = nullptr, bool al_final = false) {
  float suma = 0;
  int cuantos = 0;
  for (int r = 0; r < repeticiones; r++)
    for (int caso = 0; caso < CASOS; caso++) {
      const int clase = caso % 5;
      const float *alturas[W], *alturas_de_bola[W];
      Azar azar{sorteo * 1000003ull + r * 77 + caso * 13 + 1};
      for (int k = 0; k < W; k++) {
        // un tercio de las veces, de cualquier dureza: si no, nunca practicaría las más altas
        const bool cualquiera = al_final || azar.uniforme() < .35f;
        float menor = cualquiera ? 0 : fmaxf(0, DUREZA[caso] - .3f);
        float mayor = cualquiera ? 1 : fminf(1, DUREZA[caso] + .12f);
        int sitio = (al_final ? SITIOS_EN_TOTAL : 0) + (clase - 1) * SITIOS_DE_CADA +
                    (int)((menor + (mayor - menor) * azar.uniforme()) * (SITIOS_DE_CADA - 1) + .5f);
        alturas[k] = (clase ? TERRENOS.alturas[sitio] : TERRENOS.llano).data();
        alturas_de_bola[k] = (clase ? TERRENOS.alturas_de_bola[sitio] : TERRENOS.llano).data();
      }
      Sale sale[W];
      recorre(juegos, patas_de(pierde, sorteo + r + caso), sorteo * 100 + r * 10 + caso, pierde,
              alturas, alturas_de_bola, sale);
      // los bloques y las piedras pesan el triple que las grietas y que todo a la vez
      const float pesa = !clase ? .6f : clase & 1 ? 1.5f : .5f;
      const float lejos = pierde != NINGUNA ? 12 : 8;  // más metros no puntúan más
      for (auto& uno : sale) {
        if (cruzan) cruzan[caso] += uno.cruza;
        suma += pesa * (.6f * fminf(uno.metros, lejos) / lejos + .4f * uno.cruza -
                        .4f * (1 - uno.de_pie) - .1f * uno.panza);
        cuantos++;
      }
    }
  return suma / cuantos;
}

// ---------- la búsqueda ----------
typedef std::vector<double> Fila;
typedef std::vector<Fila> Matriz;
// Los ejes de una matriz simétrica y la raíz de lo que mide en cada uno (Jacobi): da vueltas hasta
// que solo queda la diagonal
static void saca_ejes(Matriz matriz, Matriz& ejes, Fila& largos) {
  const int n = matriz.size();
  for (int i = 0; i < n; i++)
    for (int j = 0; j < n; j++) ejes[i][j] = i == j;
  for (int pasada = 0; pasada < 30; pasada++) {
    double fuera = 0;  // lo que queda fuera de la diagonal
    for (int i = 0; i < n; i++)
      for (int j = i + 1; j < n; j++) fuera += matriz[i][j] * matriz[i][j];
    if (fuera < 1e-16) break;
    for (int p = 0; p < n; p++)
      for (int q = p + 1; q < n; q++) {
        if (fabs(matriz[p][q]) < 1e-14) continue;
        double t = (matriz[q][q] - matriz[p][p]) / (2 * matriz[p][q]);
        t = (t >= 0 ? 1 : -1) / (fabs(t) + sqrt(t * t + 1));
        const double coseno = 1 / sqrt(t * t + 1), seno = t * coseno;
        for (int k = 0; k < n; k++) {
          double a = matriz[k][p], b = matriz[k][q];
          matriz[k][p] = coseno * a - seno * b;
          matriz[k][q] = seno * a + coseno * b;
        }
        for (int k = 0; k < n; k++) {
          double a = matriz[p][k], b = matriz[q][k];
          matriz[p][k] = coseno * a - seno * b;
          matriz[q][k] = seno * a + coseno * b;
        }
        for (int k = 0; k < n; k++) {
          double a = ejes[k][p], b = ejes[k][q];
          ejes[k][p] = coseno * a - seno * b;
          ejes[k][q] = seno * a + coseno * b;
        }
      }
  }
  for (int i = 0; i < n; i++) largos[i] = sqrt(std::max(1e-12, matriz[i][i]));
}
struct Hijo {
  Fila suerte, cambio;  // números al azar, y los mismos estirados según la covarianza
  float numeros[NREG];
  float nota;
};

int main(int argc, char** argv) {
  if (argc < 5) {
    puts("busca_formula SEMILLA MILLONES SALIDA.txt INICIO.txt [PASO] [JUEGO]");
    return 1;
  }
  const uint64_t semilla = atoll(argv[1]);
  const double tics_totales = atof(argv[2]) * 1e6;
  double paso = argc > 5 ? atof(argv[5]) : .25;  // cuánto cambian los números, en conjunto
  const Pierde juego = (Pierde)(argc > 6 ? atoi(argv[6]) : 0);
  if (getenv("HILOS")) N_HILOS = atoi(getenv("HILOS"));
  static float juegos[NREG * JUEGOS];
  {
    FILE* f = fopen(argv[4], "r");
    int leidos = 0;
    while (f && leidos < NREG * JUEGOS && fscanf(f, "%f", juegos + leidos) == 1) leidos++;
    if (leidos < NREG) {
      puts("no puedo leer los números de los que parte");
      return 1;
    }
    for (; leidos < NREG * JUEGOS; leidos++) juegos[leidos] = juegos[leidos - NREG];
    fclose(f);
  }
  // los tres juegos, con otros números en el que se busca
  auto nota_de = [&](const float* numeros, uint64_t sorteo, int repeticiones, int* cruzan = nullptr,
                     bool al_final = false) {
    float todos[NREG * JUEGOS];
    memcpy(todos, juegos, sizeof todos);
    memcpy(todos + NREG * juego, numeros, NREG * 4);
    return nota(todos, juego, sorteo, repeticiones, cruzan, al_final);
  };
  Azar azar{semilla * 991 + 3};
  SIN_RELIEVE.relieves.assign(1, std::vector<float>(CASILLAS_SUELO * CASILLAS_SUELO, 0.f));
  TERRENOS.pinta(semilla);

  // CMA-ES (Hansen), con las constantes de siempre para n números
  const int n = NREG, n_hijos = 40, n_padres = 20;
  Fila pesa(n_padres);  // cuánto cuenta cada padre: más, cuanto mejor
  double suma_pesa = 0, suma_pesa2 = 0;
  for (int i = 0; i < n_padres; i++) {
    pesa[i] = log(n_padres + .5) - log(i + 1.);
    suma_pesa += pesa[i];
  }
  for (auto& x : pesa) {
    x /= suma_pesa;
    suma_pesa2 += x * x;
  }
  const double padres_de_verdad = 1 / suma_pesa2;  // los que harían falta si todos contaran igual
  // qué parte se renueva en cada vuelta: del camino del paso, del de la covarianza, y de ella por
  // el camino y por los padres
  const double renueva_paso = (padres_de_verdad + 2) / (n + padres_de_verdad + 5);
  const double renueva_camino = (4 + padres_de_verdad / n) / (n + 4 + 2 * padres_de_verdad / n);
  const double por_camino = 2 / ((n + 1.3) * (n + 1.3) + padres_de_verdad);
  const double por_padres =
      std::min(1 - por_camino, 2 * (padres_de_verdad - 2 + 1 / padres_de_verdad) /
                                   ((n + 2.) * (n + 2.) + padres_de_verdad));
  const double freno_paso =
      1 + 2 * std::max(0., sqrt((padres_de_verdad - 1) / (n + 1)) - 1) + renueva_paso;
  // lo que mide de media un vector de n números al azar
  const double largo_normal = sqrt(n) * (1 - 1. / (4 * n) + 1. / (21. * n * n));
  Fila centro(n, 0), camino_paso(n, 0), camino(n, 0), largos(n, 1);
  Matriz covarianza(n, Fila(n, 0)), ejes = covarianza;
  for (int i = 0; i < n; i++) {
    centro[i] = juegos[NREG * juego + i];
    covarianza[i][i] = ejes[i][i] = 1;
  }

  std::vector<Hijo> hijos(n_hijos);
  std::vector<std::vector<float>> buenos;  // cada diez vueltas, el centro y el mejor hijo
  const double empieza = segundos();
  const double tics_por_vuelta =
      n_hijos * (double)CASOS * W *
      (int)((SEGUNDOS + (juego != NINGUNA ? SEGUNDOS_PERDIENDO : 0)) * 30 + .5f);
  double tics = 0;
  for (int vuelta = 0; tics < tics_totales; vuelta++) {
    // ---------- 1. sortear los hijos y ponerles nota ----------
    for (auto& hijo : hijos) {
      hijo.suerte.resize(n);
      hijo.cambio.assign(n, 0);
      for (auto& x : hijo.suerte) x = azar.normal();
      for (int i = 0; i < n; i++)
        for (int j = 0; j < n; j++) hijo.cambio[i] += ejes[i][j] * largos[j] * hijo.suerte[j];
      for (int i = 0; i < n; i++) hijo.numeros[i] = centro[i] + paso * hijo.cambio[i];
    }
    std::vector<int> cruzan(n_hijos * CASOS, 0);
    paral(n_hijos, [&](int i) {
      hijos[i].nota = nota_de(hijos[i].numeros, semilla * 100000 + vuelta, 1, &cruzan[i * CASOS]);
    });
    tics += tics_por_vuelta;
    // la dureza de cada caso sube si cruza más de la mitad y baja si no llega a un tercio
    for (int caso = 1; caso < CASOS; caso++) {
      if (caso == 5) continue;  // el otro llano
      float total = 0;
      for (int i = 0; i < n_hijos; i++) total += cruzan[i * CASOS + caso];
      float parte = total / (n_hijos * W);
      DUREZA[caso] = limita(DUREZA[caso] + (parte > .55f  ? .02f
                                            : parte < .3f ? -.015f
                                                          : 0),
                            .05f, 1);
    }
    std::sort(hijos.begin(), hijos.end(),
              [](const Hijo& a, const Hijo& b) { return a.nota > b.nota; });

    // ---------- 2. correr el centro hacia los mejores ----------
    Fila cambio(n, 0), suerte(n, 0);
    for (int i = 0; i < n_padres; i++)
      for (int j = 0; j < n; j++) {
        cambio[j] += pesa[i] * hijos[i].cambio[j];
        suerte[j] += pesa[i] * hijos[i].suerte[j];
      }
    for (int j = 0; j < n; j++) centro[j] += paso * cambio[j];

    // ---------- 3. aprender de lo que ha funcionado: el paso y la covarianza ----------
    double largo_camino = 0;
    Fila girada(n, 0);
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++) girada[i] += ejes[i][j] * suerte[j];
    for (int i = 0; i < n; i++) {
      camino_paso[i] = (1 - renueva_paso) * camino_paso[i] +
                       sqrt(renueva_paso * (2 - renueva_paso) * padres_de_verdad) * girada[i];
      largo_camino += camino_paso[i] * camino_paso[i];
    }
    largo_camino = sqrt(largo_camino);
    // si el paso está creciendo mucho, la covarianza no se estira además en esa dirección
    const bool sigue =
        largo_camino / sqrt(1 - pow(1 - renueva_paso, 2 * (vuelta + 1))) / largo_normal <
        1.4 + 2. / (n + 1);
    for (int i = 0; i < n; i++)
      camino[i] =
          (1 - renueva_camino) * camino[i] +
          (sigue ? sqrt(renueva_camino * (2 - renueva_camino) * padres_de_verdad) * cambio[i] : 0);
    for (int i = 0; i < n; i++)
      for (int j = 0; j < n; j++) {
        double de_los_padres = 0;
        for (int k = 0; k < n_padres; k++)
          de_los_padres += pesa[k] * hijos[k].cambio[i] * hijos[k].cambio[j];
        covarianza[i][j] =
            (1 - por_camino - por_padres) * covarianza[i][j] +
            por_camino * (camino[i] * camino[j] +
                          (sigue ? 0 : renueva_camino * (2 - renueva_camino) * covarianza[i][j])) +
            por_padres * de_los_padres;
      }
    paso *= exp((renueva_paso / freno_paso) * (largo_camino / largo_normal - 1));
    paso = std::min(paso, .6);
    if (vuelta % 4 == 3) saca_ejes(covarianza, ejes, largos);

    // ---------- 4. guardar candidatos y contar cómo va ----------
    if (vuelta % 10 == 9) {
      buenos.push_back(std::vector<float>(centro.begin(), centro.end()));
      buenos.push_back(std::vector<float>(hijos[0].numeros, hijos[0].numeros + n));
    }
    if (vuelta % 20 == 19) {
      printf(
          "%4d %6.1fM mejor %.3f media %.3f paso %.3f min %.1f  bloques %.2f grietas %.2f piedras "
          "%.2f todo %.2f | perdiendo %.2f %.2f %.2f %.2f\n",
          vuelta + 1, tics / 1e6, hijos[0].nota, hijos[n_hijos / 2].nota, paso,
          (segundos() - empieza) / 60, DUREZA[1], DUREZA[2], DUREZA[3], DUREZA[4], DUREZA[6],
          DUREZA[7], DUREZA[8], DUREZA[9]);
      fflush(stdout);
    }
  }

  // se elige entre los últimos con cuerpos y sitios aparte
  const int primero = std::max(0, (int)buenos.size() - 24);
  std::vector<std::pair<float, int>> notas(buenos.size() - primero);
  paral(notas.size(), [&](int i) {
    notas[i] = {nota_de(buenos[primero + i].data(), 77777, 8, nullptr, true), primero + i};
  });
  std::sort(notas.rbegin(), notas.rend());
  printf("elegida %.3f\n", notas[0].first);
  memcpy(juegos + NREG * juego, buenos[notas[0].second].data(), NREG * 4);
  FILE* f = fopen(argv[3], "w");
  for (float x : juegos) fprintf(f, "%.5f ", x);
  fclose(f);
}
