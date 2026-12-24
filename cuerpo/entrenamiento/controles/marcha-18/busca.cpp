// Busca los 18 números de la marcha escrita a mano: evolución sencilla en la misma física y con
// los mismos cuerpos sorteados que la red.
//   ./busca sana 300 1 > sana.h
//       solo ha practicado entera y en llano
//   ./busca completa 250 1 > completa.h
//       además, con una pata recién perdida y en cuestas
//   ./busca erguida 250 1 > erguida.h
//       lo mismo que completa, y le cuesta puntos ir arrastrándose
//   ./busca levanta 250 1 > levanta.h
//       lo mismo que erguida, y además empezando volcada
//   ./busca sololevanta 400 1 > sololevanta.h
//       solo empezando volcada, y le cuesta puntos ir arrastrándose
//   ./busca relevo 400 1 > relevo.h
//       los 18 números que mandan mientras está volcada; de pie manda erguida.h
// Los dos números son las vueltas y la semilla. Escribe la marcha por la salida y, por la de
// errores, cómo va. La orden de compilar está en LEEME.md
#include "marcha.h"
#include "erguida.h"
#include <algorithm>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <thread>
#include <vector>
// una marcha: sus números
struct Marcha {
  float numeros[NPAR];
};
enum Caso { LLANO, UNA_MENOS, CUESTAS, VOLCADA };
static Suelos llano, cuestas;
static Mando mando{0, 0, 0, 0};
// llena un lote con W cuerpos sorteados, cada uno en un sitio, con la meta hacia +x
static void prepara(Mundo& m, int n_patas, uint64_t semilla, Caso caso) {
  m.crea(n_patas, semilla, caso == CUESTAS ? &cuestas : &llano, &mando);
  Azar azar{semilla * 77 + 5};
  for (int k = 0; k < W; k++) {
    m.cuerpo.escala_suelo[k] = caso == CUESTAS ? .3f + .5f * azar.uniforme() : 0;
    m.cuerpo.roce[k] = .5f + .7f * azar.uniforme();
    m.cuerpo.gravedad[k] = 9.81f;
    m.cuerpo.alturas_suelo[k] =
        caso == CUESTAS ? cuestas.relieves[azar.entero() % cuestas.relieves.size()].data()
                        : llano.relieves[0].data();
    Forma& f = m.forma[k];
    float escala = .85f + .3f * azar.uniforme(), primera = azar.uniforme() * 6.2832f;
    f.escala = escala;
    f.radio_centro = .24f * (.88f + .24f * azar.uniforme()) * escala;
    f.largo[0] = .3f * (.82f + .38f * azar.uniforme()) * escala;
    f.largo[1] = .3f * (.82f + .38f * azar.uniforme()) * escala;
    f.largo[2] = .28f * (.82f + .38f * azar.uniforme()) * escala;
    f.radio[0] = .062f * escala;
    f.radio[1] = .05f * escala;
    f.radio[2] = .038f * escala;
    for (int i = 0; i < PATAS; i++)
      f.angulo[i] = primera + (i + (azar.uniforme() - .5f) * .5f) * 6.2832f / n_patas;
    masas(m.cuerpo, k, f, .85f + .35f * azar.uniforme());
    for (int b = 1; b < PIEZAS; b++) {
      m.cuerpo.unida[b][k] = 1;
      m.cuerpo.rigidez[b][k] = 1;
    }
    float x = 20 * azar.uniforme() - 10, y = 20 * azar.uniforme() - 10;
    Vec3 normal;
    vf altura;
    m.cuerpo.mide_suelo(vec3(F(x), F(y), F(0)), altura, normal);
    Cuaternion1 giro{0, 0, 0, 1};
    // en cualquier postura, sorteada como en la práctica de la red (Mundo::nace)
    if (caso == VOLCADA) {
      giro = {azar.normal(), azar.normal(), azar.normal(), azar.normal()};
      float inv_norma =
          1 / sqrtf(giro.x * giro.x + giro.y * giro.y + giro.z * giro.z + giro.w * giro.w);
      giro = {giro.x * inv_norma, giro.y * inv_norma, giro.z * inv_norma, giro.w * inv_norma};
    }
    pon(m.cuerpo.orientacion[0], k, giro);
    pon(m.cuerpo.pos[0], k, x, y, altura[k] + .6f);
    pon(m.cuerpo.vel[0], k, 0, 0, 0);
    pon(m.cuerpo.vel_giro[0], k, 0, 0, 0);
    pon(m.meta[0], k, 1, 0, 0);
    for (int i = 0; i < PATAS; i++) {
      colocaPata(m.cuerpo, k, i, 0, 0, 0);
      m.sentido_rodilla[2 + i * SEG][k] = 1;
    }
  }
}
static bool relevo;  // si se busca la segunda marcha del relevo
// Metros por segundo hacia la meta, cuánto va derecha y qué parte del rato va por el suelo (la
// misma cuenta que «caida» en datos.mjs). Mide 10 segundos, después de 6 de andar.
static void anda(const Marcha& candidata, int n_patas, uint64_t semilla, Caso caso,
                 float* velocidad, float* derecha, float* por_el_suelo) {
  alignas(64) static thread_local Mundo m;
  prepara(m, n_patas, semilla, caso);
  alignas(64) vf pide[PIEZAS][2];
  memset(pide, 0, sizeof pide);
  vf x_antes = F(0), suma_derecha = F(0);
  float tics_bajo[W] = {0};
  int desde = 180, hasta = 480;  // tics
  for (int t = 0; t < hasta; t++) {
    if (t == 120 && caso == UNA_MENOS)
      for (int k = 0; k < W; k++) m.cuerpo.unida[1 + (int)((semilla + k) % n_patas) * SEG][k] = 0;
    if (t == desde) x_antes = m.cuerpo.pos[0].x;
    if (relevo) {
      float dos[2][NPAR];
      memcpy(dos[0], MARCHA, sizeof MARCHA);
      memcpy(dos[1], candidata.numeros, sizeof candidata.numeros);
      marcha(m, dos, t * DT, pide);
    } else
      marcha(m, candidata.numeros, t * DT, pide);
    m.actua(pide);
    m.fisica();
    if (t >= desde) {
      vf arriba = gira(m.cuerpo.orientacion[0], vec3(F(0), F(0), F(1))).z, altura;
      Vec3 normal;
      m.cuerpo.mide_suelo(vec3(m.cuerpo.pos[0].x, m.cuerpo.pos[0].y, F(0)), altura, normal);
      suma_derecha += arriba;
      for (int k = 0; k < W; k++)
        tics_bajo[k] += m.cuerpo.pos[0].z[k] - altura[k] < .25f || arriba[k] < .3f;
    }
  }
  for (int k = 0; k < W; k++) {
    float v = (m.cuerpo.pos[0].x[k] - x_antes[k]) / 10;
    velocidad[k] = v == v && fabsf(v) < 20 ? v : -1;
    derecha[k] = suma_derecha[k] == suma_derecha[k] ? suma_derecha[k] / 300 : -1;
    por_el_suelo[k] = tics_bajo[k] / 300;
  }
}
static bool erguida;  // si cuesta puntos ir arrastrándose
static std::vector<Caso> casos;
// nota media de una marcha en todos los casos: 1, si va a 1 m/s hacia la meta y derecha
static float nota(const Marcha& candidata, int lotes, uint64_t semilla) {
  float suma = 0;
  int n = 0;
  for (int l = 0; l < lotes; l++)
    for (Caso caso : casos) {
      float velocidad[W], derecha[W], por_el_suelo[W];
      anda(candidata, 5, semilla + l, caso, velocidad, derecha, por_el_suelo);
      for (int k = 0; k < W; k++) {
        suma += 1 - fabsf(std::max(-1.f, velocidad[k]) - 1) - .2f * (1 - derecha[k]) -
                (erguida ? por_el_suelo[k] : 0);
        n++;
      }
    }
  return suma / n;
}
int main(int argc, char** argv) {
  const bool levanta = !strcmp(argv[1], "levanta"), solo = !strcmp(argv[1], "sololevanta");
  relevo = !strcmp(argv[1], "relevo");
  erguida = levanta || solo || relevo || !strcmp(argv[1], "erguida");
  if (solo || relevo)
    casos = {VOLCADA};
  else if (!strcmp(argv[1], "sana"))
    casos = {LLANO};
  else
    casos = {LLANO, UNA_MENOS, CUESTAS};
  if (levanta) casos.push_back(VOLCADA);
  int vueltas = atoi(argv[2]), n_hilos = 4, n_hijos = 64;
  Azar azar{(uint64_t)atoi(argv[3])};
  llano.relieves.assign(1, std::vector<float>(CASILLAS_SUELO * CASILLAS_SUELO, 0.f));
  cuestas.crea(8, 77);
  std::vector<Marcha> padres;
  std::vector<Marcha> buenos;  // los tres mejores de cada diez vueltas
  float cambio = .35f;         // cuánto se cambia cada número al azar; va bajando
  // la nota de cada marcha
  auto evalua = [&](std::vector<Marcha>& marchas, int lotes, uint64_t semilla) {
    std::vector<float> notas(marchas.size());
    std::vector<std::thread> hilos;
    for (int h = 0; h < n_hilos; h++)
      hilos.emplace_back([&, h] {
        for (size_t i = h; i < marchas.size(); i += n_hilos)
          notas[i] = nota(marchas[i], lotes, semilla);
      });
    for (auto& t : hilos) t.join();
    return notas;
  };
  for (int vuelta = 0; vuelta < vueltas; vuelta++) {
    std::vector<Marcha> hijos(n_hijos);
    for (int i = 0; i < n_hijos; i++) {
      if (vuelta < 4) {  // cuatro vueltas a ciegas, guardando a los mejores
        for (float& x : hijos[i].numeros) x = azar.entre(-1, 1);
        if (vuelta && i < (int)padres.size()) hijos[i] = padres[i];
        continue;
      }
      // los cuatro primeros son copias; los demás mezclan dos padres y cambian un poco
      const Marcha &padre1 = padres[azar.entero() % padres.size()],
                   &padre2 = padres[azar.entero() % padres.size()];
      hijos[i] = padre1;
      if (i >= 4)
        for (int j = 0; j < NPAR; j++) {
          float& x = hijos[i].numeros[j];
          if (azar.uniforme() < .3f) x = padre2.numeros[j];
          x += azar.normal() * cambio;
          x = std::max(-1.5f, std::min(x, 1.5f));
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
  // se elige con cuerpos aparte, ni los de la búsqueda ni los del examen
  auto notas = evalua(buenos, 6, 500000);
  int mejor = std::max_element(notas.begin(), notas.end()) - notas.begin();
  fprintf(stderr, "elegida: %.3f en %d cuerpos aparte\n", notas[mejor], 6 * W * (int)casos.size());
  auto pinta = [](const float* p) {
    for (int j = 0; j < NPAR; j++) printf("%s%.4ff", j ? ", " : "", p[j]);
  };
  printf("// Lo escribe busca.cpp: ./busca %s %s %s\nstatic const float MARCHA%s[NPAR] = {",
         argv[1], argv[2], argv[3], relevo ? "[2]" : "");
  if (relevo) {
    printf("{");
    pinta(MARCHA);
    printf("},\n  {");
    pinta(buenos[mejor].numeros);
    puts("}};");
  } else {
    pinta(buenos[mejor].numeros);
    puts("};");
  }
}
