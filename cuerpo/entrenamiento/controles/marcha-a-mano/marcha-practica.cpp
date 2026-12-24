// La misma marcha a mano que marcha.cpp, una onda por pata y 13 números, practicando más cosas y
// más rato. Luego se examina con 192 cuerpos nuevos: en llano, recién perdida una pata, empezando
// volcada y con tres, cuatro y seis patas.
//   ./marcha-practica VUELTAS SEMILLA ROTAS salida.json
//     ROTAS: qué practica. 0, en llano; 1, también con una pata recién perdida; 2, además volcada
// Escribe lo que va encontrando y las cifras del examen. En salida.json, los números y la
// velocidad de cada cuerpo en cada caso. La orden de compilar está en LEEME.md
#include "mundo.h"
#include <stdio.h>
#include <stdlib.h>
#include <thread>
#include <vector>
#include <algorithm>
enum { NPAR = 13 };
// una marcha: sus 13 números, entre -1,3 y 1,3. Lo que hace cada uno se ve en corre()
struct Marcha {
  float numeros[NPAR];
};
static Suelos suelos;  // uno solo, llano
static Mando mando;
// Llena un lote con W cuerpos sorteados como en el examen, de pie sobre el llano
static void prepara(Mundo& m, int n_patas, uint64_t semilla) {
  m.crea(n_patas, semilla, &suelos, &mando);
  Azar azar{semilla * 77 + 5};
  for (int k = 0; k < W; k++) {
    m.cuerpo.escala_suelo[k] = 0;
    m.cuerpo.roce[k] = .5f + .7f * azar.uniforme();
    m.cuerpo.gravedad[k] = 9.81f;
    m.cuerpo.alturas_suelo[k] = suelos.relieves[0].data();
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
    float fuerza = .85f + .35f * azar.uniforme();
    for (int i = 0; i < PATAS; i++)
      f.angulo[i] = primera + (i + (azar.uniforme() - .5f) * .5f) * 6.2832f / n_patas;
    masas(m.cuerpo, k, f, fuerza);
    for (int b = 1; b < PIEZAS; b++) {
      m.cuerpo.unida[b][k] = 1;
      m.cuerpo.rigidez[b][k] = 1;
    }
    pon(m.cuerpo.orientacion[0], k, {0, 0, 0, 1});
    pon(m.cuerpo.pos[0], k, 0, 0, .6f);
    pon(m.cuerpo.vel[0], k, 0, 0, 0);
    pon(m.cuerpo.vel_giro[0], k, 0, 0, 0);
    for (int i = 0; i < PATAS; i++) {
      colocaPata(m.cuerpo, k, i, 0, 0, 0);
      if (i >= n_patas)  // las que no existen, lejos
        for (int s = 0; s < SEG; s++)
          pon(m.cuerpo.pos[1 + i * SEG + s], k, 300 + i * 3, s * 2, .1f);
      m.sentido_rodilla[2 + i * SEG][k] = 1;
    }
  }
}
// lo que mide corre() de cada cuerpo, además de la velocidad: a qué altura lleva el centro
// (metros), cómo de derecha va (1, derecha; -1, boca arriba) y cuánto acaba desviado (metros)
static thread_local float altura_media[W], derecha[W], desvio[W];
static thread_local bool volcada = false;  // si empiezan volcadas
// Anda con una marcha hacia +x y mide a qué velocidad, en m/s, del segundo 6 al 16. Si se le quita
// una pata, es en el segundo 6, y se mide del 8 al 16. quita: qué pata se le quita al primer
// cuerpo del lote; al siguiente, la siguiente
static void corre(const Marcha& marcha, int n_patas, uint64_t semilla, float* velocidad,
                  int quita = -1) {
  vf suma_altura = F(0), suma_derecha = F(0);
  int n_medidas = 0;
  auto* p_mundo = new (std::align_val_t(64)) Mundo;
  Mundo& m = *p_mundo;
  prepara(m, n_patas, semilla);
  if (volcada) {
    Azar azar{semilla + 3};
    for (int k = 0; k < W; k++) {
      float vuelta = 1.2f + azar.uniforme() * 3.6f, hacia = azar.uniforme() * 6.28f;
      pon(m.cuerpo.orientacion[0], k,
          {sinf(vuelta / 2) * cosf(hacia), sinf(vuelta / 2) * sinf(hacia), 0, cosf(vuelta / 2)});
      for (int i = 0; i < n_patas; i++) colocaPata(m.cuerpo, k, i, 0, 0, 0);
    }
  }

  // ---------- anda, tic a tic ----------
  vf x_antes, x_despues;
  vf pide[PIEZAS][2];
  memset(pide, 0, sizeof pide);
  const float* p = marcha.numeros;
  int desde = 180, hasta = 480;  // tics
  int de_mas = quita >= 0 ? 180 : 0;
  for (int t = 0; t < hasta + de_mas; t++) {
    if (t == desde && quita >= 0)
      for (int k = 0; k < W; k++) m.cuerpo.unida[1 + ((quita + k) % n_patas) * SEG][k] = 0;
    if (t == desde + (quita >= 0 ? 60 : 0)) x_antes = m.cuerpo.pos[0].x;
    if (quita >= 0 && t == desde + 300) {
      x_despues = m.cuerpo.pos[0].x;
      break;
    }
    // la marcha. rumbo: hacia dónde hay que ir, en los ejes del centro. orden: en cuál pisan
    Vec3 rumbo = gira_al_reves(m.cuerpo.orientacion[0], vec3(F(1), F(0), F(0)));
    float pasos_por_segundo = 1.5f + 2.5f * fabsf(p[0]);
    for (int i = 0; i < n_patas; i++) {
      float vueltas = pasos_por_segundo * t * DT;
      float orden = p[1] > .33f    ? 1.f
                    : p[1] > -.33f ? 2.f
                                   : (n_patas % 2 ? 3.f : 3.f);  // siempre 3
      float fase = 6.2832f * (vueltas + i * orden / n_patas);
      float c = cosf(fase), s = sinf(fase), alza = s > 0 ? s : 0;
      for (int k = 0; k < W; k++) {
        float angulo = m.forma[k].angulo[i], ca = cosf(angulo), sa = sinf(angulo);
        float dx = rumbo.x[k], dy = rumbo.y[k];
        // cuánto queda el rumbo hacia un lado de esta pata y cuánto hacia donde apunta
        float lado = -sa * dx + ca * dy, frente = ca * dx + sa * dy;
        pide[1 + i * 3][0][k] = p[2] * alza + p[3] * frente * c + p[4] * .6f;
        pide[1 + i * 3][1][k] = p[5] * lado * c * 1.3f;
        pide[2 + i * 3][0][k] = p[6] * alza + p[7] * frente * c + p[8] * .6f;
        pide[2 + i * 3][1][k] = p[9] * lado * c;
        pide[3 + i * 3][0][k] = p[10] * alza + p[11] * frente * c + p[12] * .6f;
      }
    }
    m.actua(pide);
    m.fisica();
    if (t >= desde) {
      suma_altura += m.cuerpo.pos[0].z;
      suma_derecha += gira(m.cuerpo.orientacion[0], vec3(F(0), F(0), F(1))).z;
      n_medidas++;
    }
  }

  // ---------- lo medido ----------
  if (quita < 0) x_despues = m.cuerpo.pos[0].x;
  for (int k = 0; k < W; k++) {
    altura_media[k] = suma_altura[k] / n_medidas;
    derecha[k] = suma_derecha[k] / n_medidas;
    desvio[k] = fabsf(m.cuerpo.pos[0].y[k]);
  }
  float segundos = quita >= 0 ? 8.f : 10.f;
  for (int k = 0; k < W; k++) {
    float v = (x_despues[k] - x_antes[k]) / segundos;
    velocidad[k] = v == v && fabsf(v) < 20 ? v : -9;  // -9: la física se ha roto
  }
  ::operator delete(p_mundo, std::align_val_t(64));
}
// La nota de un cuerpo: ir a 1 m/s hacia la meta, derecho y con el centro a más de 40 centímetros
EN_LINEA float nota_sin_desvio(float velocidad, int k) {
  return 1 - fabsf(std::max(-1.f, std::min(velocidad, 3.f)) - 1) - .5f * (1 - derecha[k]) -
         .3f * std::max(0.f, .4f - altura_media[k]) / .4f;
}
// sumas de lo que mide corre(), para enseñar la media del examen
static double suma_alturas = 0, suma_derechas = 0, suma_desvios = 0;
int main(int argc, char** argv) {
  setvbuf(stdout, 0, _IOLBF, 0);
  int generaciones = atoi(argv[1]);
  // qué practica, además del llano: 1, también con una pata recién perdida; 2, también volcada
  const bool rotas = atoi(argv[3]) > 0, vuelca = atoi(argv[3]) > 1;
  suelos.relieves.assign(1, std::vector<float>(CASILLAS_SUELO * CASILLAS_SUELO, 0.f));
  mando = {0, 0, 0, 0};
  Azar azar{(uint64_t)atoi(argv[2])};

  // ---------- la búsqueda: evolución sencilla ----------
  Marcha mejor;
  float mejor_nota = -9;
  for (auto& x : mejor.numeros) x = azar.entre(-1, 1);
  int n_candidatas = 64;
  float cambio = .35f;  // cuánto se cambia cada número al azar; va bajando
  std::vector<Marcha> padres;
  // nota media en llano de una marcha en esos lotes de cuerpos. Si se le da 'velocidades', las
  // apunta y suma las demás medidas
  auto evalua = [&](const Marcha& marcha, int lotes, uint64_t semilla,
                    std::vector<float>* velocidades) {
    float suma = 0;
    int n = 0;
    for (int l = 0; l < lotes; l++) {
      float velocidad[W];
      corre(marcha, 5, semilla + l, velocidad);
      for (int k = 0; k < W; k++) {
        float v = velocidad[k];
        suma += nota_sin_desvio(v, k) - .02f * desvio[k];
        n++;
        if (velocidades) {
          velocidades->push_back(v);
          suma_alturas += altura_media[k];
          suma_derechas += derecha[k];
          suma_desvios += desvio[k];
        }
      }
    }
    return suma / n;
  };
  for (int generacion = 0; generacion < generaciones; generacion++) {
    std::vector<Marcha> candidatas(n_candidatas);
    std::vector<float> notas(n_candidatas);
    for (int i = 0; i < n_candidatas; i++) {
      if (generacion < 2) {  // las dos primeras, a ciegas
        for (auto& x : candidatas[i].numeros) x = azar.entre(-1, 1);
      } else {
        candidatas[i] = padres[azar.entero() % padres.size()];
        for (auto& x : candidatas[i].numeros) {
          x += azar.normal() * cambio;
          x = x < -1.3f ? -1.3f : x > 1.3f ? 1.3f : x;
        }
      }
    }
    std::vector<std::thread> hilos;
    for (int h = 0; h < 4; h++)
      hilos.emplace_back([&, h] {
        for (int i = h; i < n_candidatas; i += 4) {
          notas[i] = evalua(candidatas[i], 1, 1000 + (generacion % 24), 0);
          if (rotas) {
            float velocidad[W], suma = 0;
            corre(candidatas[i], 5, 5000 + (generacion % 24), velocidad, generacion % 5);
            for (int k = 0; k < W; k++) suma += nota_sin_desvio(velocidad[k], k);
            notas[i] = .5f * notas[i] + .5f * suma / W;
          }
          if (vuelca) {
            volcada = true;
            float velocidad[W], suma = 0;
            corre(candidatas[i], 5, 7000 + (generacion % 24), velocidad);
            volcada = false;
            for (int k = 0; k < W; k++) suma += nota_sin_desvio(velocidad[k], k);
            notas[i] = .67f * notas[i] + .33f * suma / W;
          }
        }
      });
    for (auto& t : hilos) t.join();
    // las diez mejores, y la mejor de todas, son los padres de las siguientes
    std::vector<int> orden(n_candidatas);
    for (int i = 0; i < n_candidatas; i++) orden[i] = i;
    std::sort(orden.begin(), orden.end(), [&](int a, int b) { return notas[a] > notas[b]; });
    std::vector<Marcha> elegidas;
    for (int i = 0; i < 10; i++) elegidas.push_back(candidatas[orden[i]]);
    elegidas.push_back(mejor);
    padres = elegidas;
    // el mejor se elige con 160 cuerpos aparte, no con los del examen
    if (generacion % 10 == 9 || generacion == generaciones - 1) {
      std::vector<float> notas_aparte(10);
      std::vector<std::thread> hilos_aparte;
      for (int h = 0; h < 4; h++)
        hilos_aparte.emplace_back([&, h] {
          for (int i = h; i < 10; i += 4) {
            float nota = evalua(elegidas[i], 10, 40000, 0);
            if (rotas) {
              float suma = 0;
              for (int l = 0; l < 10; l++) {
                float velocidad[W];
                corre(elegidas[i], 5, 41000 + l, velocidad, l % 5);
                for (int k = 0; k < W; k++) suma += nota_sin_desvio(velocidad[k], k);
              }
              nota = .5f * nota + .5f * suma / 160;
            }
            if (vuelca) {
              volcada = true;
              float suma = 0;
              for (int l = 0; l < 10; l++) {
                float velocidad[W];
                corre(elegidas[i], 5, 42000 + l, velocidad);
                for (int k = 0; k < W; k++) suma += nota_sin_desvio(velocidad[k], k);
              }
              volcada = false;
              nota = .67f * nota + .33f * suma / 160;
            }
            notas_aparte[i] = nota;
          }
        });
      for (auto& t : hilos_aparte) t.join();
      for (int i = 0; i < 10; i++)
        if (notas_aparte[i] > mejor_nota) {
          mejor_nota = notas_aparte[i];
          mejor = elegidas[i];
        }
      printf("  vuelta %d, el mejor hasta ahora %.3f\n", generacion, mejor_nota);
    }
    cambio = std::max(.05f, cambio * .95f);
  }

  // ---------- el examen, con 192 cuerpos nuevos: en llano ----------
  std::vector<float> en_llano;
  evalua(mejor, 12, 900000, &en_llano);
  std::sort(en_llano.begin(), en_llano.end());
  double suma = 0;
  int parados = 0;
  for (float v : en_llano) {
    suma += v;
    parados += v < .2f;
  }
  printf("altura %.2f derecho %.2f desvio lateral en 16 s %.2f\n", suma_alturas / en_llano.size(),
         suma_derechas / en_llano.size(), suma_desvios / en_llano.size());
  printf("EXAMEN mano 192 cuerpos nuevos: media %.2f p10 %.2f p90 %.2f parados %d\n",
         suma / en_llano.size(), en_llano[19], en_llano[172], parados);

  // ---------- el examen, recién perdida una pata ----------
  std::vector<float> otras;  // velocidades de los otros casos
  for (int l = 0; l < 12; l++) {
    float velocidad[W];
    corre(mejor, 5, 900000 + l, velocidad, l % 5);
    for (float x : velocidad) otras.push_back(x);
  }
  suma = 0;
  parados = 0;
  for (float v : otras) {
    suma += v;
    parados += v < .2f;
  }
  {
    int llegan = 0;
    for (float v : en_llano) llegan += v >= .5f;
    printf("avanzan 5 m en 10 s: %d de 192\n", llegan);
  }
  printf("recien perdida una: media %.2f parados %d\n", suma / otras.size(), parados);

  // ---------- lo mismo, al fichero ----------
  FILE* fichero = fopen(argv[4], "w");
  auto escribe_lista = [&](const char* nombre, const std::vector<float>& lista, const char* fin) {
    fprintf(fichero, "\"%s\":[", nombre);
    for (size_t i = 0; i < lista.size(); i++) fprintf(fichero, "%s%.2f", i ? "," : "", lista[i]);
    fprintf(fichero, "]%s", fin);
  };
  fprintf(fichero, "{\"vueltas\":%d,\"semilla\":%s,\"rotas\":%s,\"numeros\":[", generaciones,
          argv[2], argv[3]);
  for (int i = 0; i < NPAR; i++) fprintf(fichero, "%s%.3f", i ? "," : "", mejor.numeros[i]);
  fprintf(fichero, "],");
  escribe_lista("llano", en_llano, ",");
  escribe_lista("una", otras, ",");

  // ---------- el examen, empezando volcada ----------
  volcada = true;
  otras.clear();
  for (int l = 0; l < 12; l++) {
    float velocidad[W];
    corre(mejor, 5, 900000 + l, velocidad);
    for (float x : velocidad) otras.push_back(x);
  }
  suma = 0;
  parados = 0;
  for (float v : otras) {
    suma += v;
    parados += v < .2f;
  }
  printf("empieza volcada: media %.2f parados %d\n", suma / otras.size(), parados);
  escribe_lista("volcada", otras, "");

  // ---------- y con otro número de patas ----------
  for (int n_patas : {3, 4, 6}) {
    otras.clear();
    volcada = false;
    for (int l = 0; l < 12; l++) {
      float velocidad[W];
      corre(mejor, n_patas, 900000 + l, velocidad);
      for (float x : velocidad) otras.push_back(x);
    }
    suma = 0;
    parados = 0;
    for (float v : otras) {
      suma += v;
      parados += v < .2f;
    }
    printf("con %d patas: media %.2f parados %d\n", n_patas, suma / otras.size(), parados);
    char nombre[20];
    snprintf(nombre, 20, "patas%d", n_patas);
    fprintf(fichero, ",");
    escribe_lista(nombre, otras, "");
  }
  fprintf(fichero, "}\n");
  fclose(fichero);
  for (float x : mejor.numeros) printf("%.2f ", x);
  puts("");
}
