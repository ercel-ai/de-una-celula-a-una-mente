// Busca los 14 números de la pata suelta: evolución sencilla en la misma física, con patas
// lanzadas alrededor de un centro que no se mueve.
//   ./busca 400 1 > pata.h    vueltas y semilla. Por la salida de errores, cómo va
// La nota de cada pata: si llega a donde el imán la coge, más cuanto antes; si no, lo que se ha
// acercado.
#include "repta.h"
#include <algorithm>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <thread>
#include <vector>
// una manera de reptar: sus números
struct Formula {
  float numeros[NPATA];
};
constexpr int LIMITE = 450;  // tics que tienen para llegar: quince segundos
constexpr int N_PATAS = 5;
static Suelos llano;
static Mando mando{0, 0, 0, 0};
// Nota media de las patas de un lote. Si se dan, suma a 'llegan' las que llegan y a 'tardan' los
// segundos de cada una; las que no llegan cuentan quince
static float prueba(const Formula& formula, uint64_t semilla, float* llegan = nullptr,
                    float* tardan = nullptr) {
  // ---------- las patas, saliendo despedidas ----------
  alignas(64) static thread_local Mundo m;
  m.crea(N_PATAS, semilla, &llano, &mando);
  Azar azar{semilla * 77 + 5};
  for (int k = 0; k < W; k++) {  // el cuerpo de la página
    m.cuerpo.escala_suelo[k] = 0;
    m.cuerpo.roce[k] = .6f + .5f * azar.uniforme();
    m.cuerpo.gravedad[k] = 9.81f;
    Forma& f = m.forma[k];
    f.escala = 1;
    f.radio_centro = .24f;
    f.largo[0] = f.largo[1] = .3f;
    f.largo[2] = .28f;
    f.radio[0] = .062f;
    f.radio[1] = .05f;
    f.radio[2] = .038f;
    const float primera = 6.2832f * azar.uniforme();
    for (int i = 0; i < PATAS; i++) f.angulo[i] = primera + i * 6.2832f / N_PATAS;
    masas(m.cuerpo, k, f, 1);
    for (int b = 1; b < PIEZAS; b++) {
      m.cuerpo.unida[b][k] = 1;
      m.cuerpo.rigidez[b][k] = 1;
    }
    pon(m.cuerpo.orientacion[0], k, {0, 0, 0, 1});
    pon(m.cuerpo.pos[0], k, 0, 0, .55f);
    pon(m.cuerpo.vel[0], k, 0, 0, 0);
    pon(m.cuerpo.vel_giro[0], k, 0, 0, 0);
    for (int i = 0; i < PATAS; i++) {
      const int j = 1 + i * SEG;
      // como la página al desmontarla
      const float angulo = f.angulo[i], brio = azar.entre(.95f, 1.4f);
      colocaPata(m.cuerpo, k, i, 0, azar.entre(-.4f, .4f), azar.entre(-.4f, .4f));
      m.cuerpo.unida[j][k] = 0;
      for (int s = 0; s < SEG; s++)
        pon(m.cuerpo.vel[j + s], k, 2.9f * brio * cosf(angulo) + azar.entre(-.5f, .5f),
            2.9f * brio * sinf(angulo) + azar.entre(-.5f, .5f), 1.7f * brio);
      m.sentido_rodilla[2 + i * SEG][k] = 1;
    }
  }

  // ---------- quince segundos ----------
  alignas(64) vf pide[PIEZAS][2];
  memset(pide, 0, sizeof pide);
  // de cada pata, metros del centro al tramo más cercano: al segundo de empezar, y ahora. Y en
  // qué tic llega, o 0
  float distancia_inicial[N_PATAS][W], distancia[N_PATAS][W], cuando[N_PATAS][W];
  for (auto& fila : cuando)
    for (float& x : fila) x = 0;
  for (int t = 0; t < LIMITE; t++) {
    for (int i = 0; i < N_PATAS; i++) {
      const int j = 1 + i * SEG;
      const vf x = m.cuerpo.pos[0].x - m.cuerpo.pos[j].x, y = m.cuerpo.pos[0].y - m.cuerpo.pos[j].y,
               d = raiz(x * x + y * y) + F(1e-3f);
      m.meta[1 + i] = {x / d, y / d, F(0)};
      for (int k = 0; k < W; k++) {
        distancia[i][k] = d[k];
        for (int s = 1; s < SEG; s++)
          distancia[i][k] =
              std::min(distancia[i][k], hypotf(m.cuerpo.pos[0].x[k] - m.cuerpo.pos[j + s].x[k],
                                               m.cuerpo.pos[0].y[k] - m.cuerpo.pos[j + s].y[k]));
        if (t == 30) distancia_inicial[i][k] = distancia[i][k];
        // antes de 2,4 segundos no se puede enganchar
        if (t >= 72 && !cuando[i][k] && distancia[i][k] < .46f) cuando[i][k] = t;
      }
    }
    repta(m, formula.numeros, t * DT, pide);
    m.actua(pide);
    m.fisica();
    for (int k = 0; k < W; k++) {  // el centro, quieto en su sitio
      pon(m.cuerpo.vel[0], k, 0, 0, 0);
      pon(m.cuerpo.vel_giro[0], k, 0, 0, 0);
      pon(m.cuerpo.pos[0], k, 0, 0, .24f);
      pon(m.cuerpo.orientacion[0], k, {0, 0, 0, 1});
    }
  }

  // ---------- la nota ----------
  float suma = 0;
  for (int i = 0; i < N_PATAS; i++)
    for (int k = 0; k < W; k++) {
      // acercado: qué parte del camino ha hecho
      const float llega = cuando[i][k], acercado = (distancia_inicial[i][k] - distancia[i][k]) /
                                                   std::max(.2f, distancia_inicial[i][k] - .46f);
      suma += llega                  ? 1 - .5f * llega / LIMITE
              : acercado == acercado ? .4f * std::max(-1.f, std::min(acercado, 1.f))
                                     : -.4f;
      if (llegan) {
        *llegan += llega > 0;
        *tardan += llega ? llega * DT : LIMITE * DT;
      }
    }
  return suma / (N_PATAS * W);
}
int main(int argc, char** argv) {
  const int vueltas = atoi(argv[1]), n_hilos = 4, n_hijos = 64;
  Azar azar{(uint64_t)atoi(argv[2])};
  llano.relieves.assign(1, std::vector<float>(CASILLAS_SUELO * CASILLAS_SUELO, 0.f));
  std::vector<Formula> padres, buenos;  // buenos: los tres mejores de cada diez vueltas
  float cambio = .35f;                  // cuánto se cambia cada número al azar; va bajando
  // la nota de cada candidata
  auto evalua = [&](std::vector<Formula>& candidatas, int lotes, uint64_t semilla) {
    std::vector<float> notas(candidatas.size());
    std::vector<std::thread> hilos;
    for (int h = 0; h < n_hilos; h++)
      hilos.emplace_back([&, h] {
        for (size_t i = h; i < candidatas.size(); i += n_hilos) {
          float suma = 0;
          for (int l = 0; l < lotes; l++) suma += prueba(candidatas[i], semilla + l);
          notas[i] = suma / lotes;
        }
      });
    for (auto& t : hilos) t.join();
    return notas;
  };
  for (int vuelta = 0; vuelta < vueltas; vuelta++) {
    std::vector<Formula> hijos(n_hijos);
    for (int i = 0; i < n_hijos; i++) {
      if (vuelta < 8) {  // ocho vueltas a ciegas, guardando a los mejores
        for (float& x : hijos[i].numeros) x = azar.entre(-1.5f, 1.5f);
        if (vuelta && i < (int)padres.size()) hijos[i] = padres[i];
        continue;
      }
      // los cuatro primeros son copias; los demás mezclan dos padres y cambian un poco
      const Formula &padre1 = padres[azar.entero() % padres.size()],
                    &padre2 = padres[azar.entero() % padres.size()];
      hijos[i] = padre1;
      if (i >= 4)
        for (int j = 0; j < NPATA; j++) {
          float& x = hijos[i].numeros[j];
          if (azar.uniforme() < .3f) x = padre2.numeros[j];
          x += azar.normal() * cambio;
          x = std::max(-2.5f, std::min(x, 2.5f));
        }
    }
    auto notas = evalua(hijos, 1, 1000 + vuelta);
    std::vector<int> orden(n_hijos);
    for (int i = 0; i < n_hijos; i++) orden[i] = i;
    std::sort(orden.begin(), orden.end(), [&](int x, int y) { return notas[x] > notas[y]; });
    padres.clear();
    for (int i = 0; i < 12; i++) padres.push_back(hijos[orden[i]]);
    cambio = std::max(.03f, cambio * .985f);
    if (vuelta % 10 == 9) buenos.insert(buenos.end(), padres.begin(), padres.begin() + 3);
    if (vuelta % 20 == 19) fprintf(stderr, "vuelta %d: %.3f\n", vuelta + 1, notas[orden[0]]);
  }
  // se elige con patas aparte, ni las de la búsqueda ni las del examen
  auto notas = evalua(buenos, 6, 500000);
  const int mejor = std::max_element(notas.begin(), notas.end()) - notas.begin();
  float llegan = 0, tardan = 0;
  for (int l = 0; l < 6; l++) prueba(buenos[mejor], 700000 + l, &llegan, &tardan);
  fprintf(stderr, "elegida: %.3f; llegan %.0f de %d patas, en %.1f s de media\n", notas[mejor],
          llegan, 6 * N_PATAS * W, tardan / (6 * N_PATAS * W));
  printf("// Lo escribe busca.cpp: ./busca %s %s\nstatic const float PATA[NPATA] = {", argv[1],
         argv[2]);
  for (int j = 0; j < NPATA; j++) printf("%s%.4ff", j ? ", " : "", buenos[mejor].numeros[j]);
  puts("};");
}
