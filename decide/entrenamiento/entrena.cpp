// Entrenamiento desde cero, jugando contra sí misma.
//   ./entrena salida minutos [entrada] [futuros] [ritmo]
//   entrada: un entrenamiento guardado con el que seguir; -, de cero
//   futuros: los que imagina al practicar antes de mover a las cazadoras (48); para la presa, la
//   séptima parte
//   ritmo: el de aprendizaje (1e-3)
// Variables de entorno, todas opcionales:
//   SEMILLA   la del azar con el que se empieza; si no, 1
//   RITMO     pasos por minuto: el reloj cuenta pasos, no segundos, y el entrenamiento no depende
//             de lo ocupada que esté la máquina
//   PASOS     al llegar a cuántos pasos guarda y acaba
//   FOTOS     principio del nombre con el que se guarda la red cada cierto número de partidas
//   SOLO      no aprende la red entera. 1: solo la salida que elige jugada; 2: también la que
//             calcula el tiempo, y esa más despacio
//   MEJ       aprende de la política mejorada (ver arbol.h), con esa fuerza; si no, de la que
//             sale de las visitas
//
// Cada vuelta: 256 partidas avanzan 16 movimientos, con la media móvil de la red; cada situación
// jugada se guarda como ejemplo, y la red da 10 pasos con ejemplos recientes al azar.
// RITMO y PASOS cuentan también los pasos que ya traiga la entrada; a-cero.py los pone a cero.
// Hasta tener 20.000 ejemplos solo juega: si los minutos se acaban antes, no guarda nada.
#define ENTRENA
#include "arbol.h"
#include <cstdio>
#include <cstdlib>
#include <cmath>
#include <vector>
#include <random>
#include <chrono>
#include <algorithm>
#include <memory>
#include <omp.h>
using namespace std;
static Red red;                          // la que aprende
static Red momento_1, momento_2, media;  // media: media móvil de red, la que juega y se guarda
#include "mundos.h"
typedef Arbol<9000, 1400> Busqueda;
// Una posición jugada, de la que se aprende
struct Pos {
  int mapa, version;  // el mapa, y cuántas veces se había cambiado por otro
  Estado s;
  float politica[21];  // la que se quiere, [cuerpo * 7 + jugada]
  float queda;         // mientras se juega, el valor que le da el árbol; al acabar, turnos
  bool exploro;        // se jugó algo que el árbol no prefería: lo que pasó después no cuenta
};
int main(int argc, char** argv) {
  // ---------- opciones ----------
  const char* fichero_salida = argv[1];
  double minutos = atof(argv[2]);
  const char* fichero_entrada = argc > 3 ? argv[3] : "-";
  int futuros = argc > 4 ? atoi(argv[4]) : 48;
  float ritmo_inicial = argc > 5 ? atof(argv[5]) : 1e-3f;
  int n_hilos = omp_get_max_threads();

  // ---------- pesos al azar ----------
  mt19937 generador(getenv("SEMILLA") ? atoi(getenv("SEMILLA")) : 1);
  normal_distribution<float> normal;
  float *pesos = (float*)&red, *m1 = (float*)&momento_1, *m2 = (float*)&momento_2,
        *pesos_media = (float*)&media;
  memset(&red, 0, sizeof red);
  auto sortea = [&](float* donde, int n, float desviacion) {
    for (int i = 0; i < n; i++) donde[i] = normal(generador) * desviacion;
  };
  sortea(red.tabla_terreno[0], N_DIST * D1, .3);
  sortea(red.tabla_presa[0], N_DIST * D1, .3);
  sortea(red.tabla_cazadora[0][0], 3 * N_DIST * D1, .3);
  sortea(red.tabla_carrera[0][0], 3 * 64 * D1, .3);
  sortea(red.tabla_forma[0], 64 * D1, .1);
  sortea(red.tabla_dos_pasos[0], 20 * D1, .1);
  sortea(red.tabla_lejania[0], 32 * D1, .1);
  sortea(red.tabla_tipo[0], 3 * D1, .2);
  sortea(red.W2[0], D1 * D2, sqrt(2. / D1));
  sortea(red.Wg[0], D2 * DG, sqrt(2. / D2));
  sortea(red.W3[0], D2 * D2, sqrt(2. / D2));
  sortea(red.Ug[0], DG * D2, .05);
  sortea(red.V1[0], 4 * D2 * DV, sqrt(1. / D2));
  sortea(red.V2, DV, .02);
  red.c2 = 5;
  sortea(red.W_tiron[0][0], 2 * D2 * CANALES, .05);
  sortea(red.tiron_destino[0][0], 2 * N_DIST * CANALES, .2);
  for (auto& fila : red.tiron_relevo)
    for (auto& x : fila) x = 1 + normal(generador) * .2;
  for (auto& fila : red.tiron_propio)
    for (auto& x : fila) x = 1 + normal(generador) * .2;

  // ---------- o los de un entrenamiento guardado ----------
  long paso = 0;
  double partidas = 0, jugadas = 0, evaluaciones = 0;
  media = red;
  FILE* f;
  if ((f = fopen(fichero_entrada, "rb"))) {
    if (fread(&media, sizeof red, 1, f) && fread(&red, sizeof red, 1, f) &&
        fread(&momento_1, sizeof red, 1, f) && fread(&momento_2, sizeof red, 1, f) &&
        fread(&paso, 8, 1, f) && fread(&partidas, 8, 1, f) && fread(&jugadas, 8, 1, f) &&
        fread(&evaluaciones, 8, 1, f))
      printf("sigo: %ld pasos, %.0f partidas\n", paso, partidas);
    else {
      fprintf(stderr, "%s no guarda un entrenamiento entero (las fotos son solo la red)\n",
              fichero_entrada);
      return 1;
    }
    fclose(f);
  } else if (strcmp(fichero_entrada, "-")) {
    fprintf(stderr, "no se puede abrir %s; para empezar de cero, pon -\n", fichero_entrada);
    return 1;
  }
  const double partidas_al_empezar = partidas;
  // qué números de la red son los tirones: las tablas de la política, de W_tiron a tiron_propio
  const int primer_tiron = (float*)&red.W_tiron - (float*)&red,
            fin_tirones = (float*)&red.W_destino - (float*)&red;
  printf("tirones %d a %d\n", primer_tiron, fin_tirones);

  // ---------- mapas, partidas y ejemplos ----------
  constexpr int N_MAPAS = 3000, MAX_EJEMPLOS = 1 << 20;
  vector<Mundo> mapas(N_MAPAS);
  vector<int> version(N_MAPAS, 0);     // sube cada vez que un mapa se cambia por otro
  vector<Pos> ejemplos(MAX_EJEMPLOS);  // al llenarse, los nuevos pisan los más viejos
  size_t siguiente_ejemplo = 0, n_ejemplos = 0;
  struct Partida {
    int mapa;
    Estado s;
    int turnos, tope;  // los que lleva y a los que se deja
    vector<Pos> jugado;
    Historia historia;
    bool viva = false;
  };
  const int N_PARTIDAS = 256;
  vector<Partida> en_juego(N_PARTIDAS);
  // lo que necesita cada hilo
  vector<unique_ptr<Busqueda>> arboles(n_hilos);
  vector<Base*> bases(n_hilos);
  for (auto& base : bases) base = (Base*)aligned_alloc(64, sizeof(Base));
  vector<Azar> azares(n_hilos);
  vector<unique_ptr<Traza>> trazas(n_hilos);
  for (int i = 0; i < n_hilos; i++) {
    arboles[i] = make_unique<Busqueda>();
    trazas[i] = make_unique<Traza>();
    azares[i].estado = generador() * 7919ull + i + 1;
  }
  vector<Red*> gradientes(n_hilos);
  for (auto& gradiente : gradientes) gradiente = (Red*)aligned_alloc(64, sizeof(Red));
#pragma omp parallel for schedule(dynamic, 8)
  for (int i = 0; i < N_MAPAS; i++) genera(mapas[i], azares[omp_get_thread_num()]);
  int siguiente_mapa = 0;

  // ---------- el reloj y las cuentas ----------
  auto empieza = chrono::steady_clock::now();
  const double RITMO = getenv("RITMO") ? atof(getenv("RITMO")) : 0;
  const long PASOS = getenv("PASOS") ? atol(getenv("PASOS")) : 0;
  auto segundos = [&] {
    return RITMO ? paso * 60 / RITMO
                 : chrono::duration<double>(chrono::steady_clock::now() - empieza).count();
  };
  double segundos_jugando = 0, segundos_aprendiendo = 0;
  // de las partidas largas (las que tienen el tope en 160 turnos), desde el último registro:
  // turnos que duran, cuántas son y cuántas acaban en caza
  double suma_turnos = 0, partidas_largas = 0, cazas = 0;
  Perdida suma_perdida;
  long pasos_registro = 0;
  double ultimo_registro = 0, ultimo_guardado = 0;
  const char* fotos = getenv("FOTOS");
  const bool SOLO = getenv("SOLO");
  // SOLO: primer número de la red que se toca
  const int primero_que_aprende =
      SOLO && atoi(getenv("SOLO")) == 2 ? (float*)&red.V1 - (float*)&red : primer_tiron;
  const float MEJ = getenv("MEJ") ? atof(getenv("MEJ")) : 0;  // 0: objetivo por visitas

  while (segundos() < minutos * 60) {
    double empieza_a_jugar = segundos();
    // ---------- jugar ----------
    for (int i = 0; i < 12; i++) {  // mapas nuevos, en lugar de los que no se usan
      Mundo& m = mapas[siguiente_mapa];
      bool libre = true;
      for (auto& partida : en_juego)
        if (partida.viva && partida.mapa == siguiente_mapa) libre = false;
      if (libre) {
        genera(m, azares[0]);
        version[siguiente_mapa]++;
      }
      siguiente_mapa = (siguiente_mapa + 1) % N_MAPAS;
    }
    vector<vector<Pos>> nuevos(n_hilos);
    double n_jugadas = 0, n_partidas = 0, n_evaluaciones = 0;
#pragma omp parallel for schedule(dynamic, 1) \
    reduction(+ : n_jugadas, n_partidas, n_evaluaciones, suma_turnos, partidas_largas, cazas)
    for (int j = 0; j < N_PARTIDAS; j++) {
      int hilo = omp_get_thread_num();
      Partida& partida = en_juego[j];
      Azar& azar = azares[hilo];
      Busqueda& arbol = *arboles[hilo];
      Traza& traza = *trazas[hilo];
      Base& base = *bases[hilo];
      if (partida.viva) prepara(media, mapas[partida.mapa], base);
      for (int movimiento = 0; movimiento < 16; movimiento++) {
        // ---- una partida nueva ----
        if (!partida.viva) {
          partida.mapa = azar.entero(N_MAPAS);
          Mundo& m = mapas[partida.mapa];
          partida.turnos = 0;
          partida.tope = azar.entero(2) ? 60 : 160;
          partida.jugado.clear();
          partida.viva = true;
          if (azar.entero(3) == 0) {  // una de cada tres, las tres juntas
            int c = azar.entero(m.N);
            partida.s.cazadora[0] = c;
            partida.s.cazadora[1] = m.vecinos[c][azar.entero(m.n_vecinos[c])];
            partida.s.cazadora[2] = m.vecinos[c][azar.entero(m.n_vecinos[c])];
          } else
            for (int i = 0; i < 3; i++) partida.s.cazadora[i] = azar.entero(m.N);
          do {
            partida.s.presa = azar.entero(m.N);
          } while (partida.s.presa == partida.s.cazadora[0] ||
                   partida.s.presa == partida.s.cazadora[1] ||
                   partida.s.presa == partida.s.cazadora[2]);
          partida.s.tipo = azar.entero(3);
          prepara(media, m, base);
          partida.historia.limpia();
          partida.historia.mete(partida.s);
        }
        // ---- imaginar ----
        const Mundo& m = mapas[partida.mapa];
        auto evaluador = [&](const Estado& s, float politica[3][7]) {
          n_evaluaciones++;
          float turnos = adelante(media, m, s, traza, &base);
          int cuerpos = s.tipo == 1 ? 3 : 1;
          for (int i = 0; i < cuerpos; i++)
            Busqueda::a_probabilidades(traza.preferencia[i], politica[i],
                                       m.n_vecinos[cuerpos == 3 ? s.cazadora[i] : s.presa]);
          return turnos;
        };
        arbol.historia = &partida.historia;
        arbol.reinicia(m, partida.s);
        arbol.simula(m, evaluador);
        float de_la_red[3][7];  // la política de la red, antes de mezclarla con el ruido
        memcpy(de_la_red, arbol.politica[arbol.a[0].ev], sizeof de_la_red);
        arbol.ruido(m, azar, .25f);
        int cuantos = partida.s.tipo == 1 ? futuros : futuros / 7;
        for (int i = 1; i < cuantos; i++)
          if (arbol.simula(m, evaluador) < 0) break;
        // ---- apuntar el ejemplo ----
        Pos ejemplo;
        ejemplo.mapa = partida.mapa;
        ejemplo.version = version[partida.mapa];
        ejemplo.s = partida.s;
        float politica[3][7];
        if (MEJ > 0)
          arbol.politica_mejorada(politica, de_la_red, MEJ);
        else
          arbol.politica_por_visitas(politica);
        memcpy(ejemplo.politica, politica, sizeof politica);
        ejemplo.queda = arbol.valor_mejor_jugada();
        ejemplo.exploro = false;
        partida.jugado.push_back(ejemplo);
        n_jugadas++;
        // ---- mover: al azar según las visitas, bajando por el árbol ----
        float temperatura = partida.turnos < 8 ? 1.f : .35f;
        int cuerpos = partida.s.tipo == 1 ? 3 : 1;
        int k = 0;
        for (int i = 0; i < cuerpos; i++) {
          const Nodo& x = arbol.a[k];
          float peso[7], suma = 0;
          int elegida = -1;
          if (x.h0 >= 0)
            for (int c = 0; c < x.n_hijos; c++) {
              float visitas = arbol.a[x.h0 + c].n;
              suma += peso[c] = visitas > 0 ? powf(visitas, 1 / temperatura) : 0;
            }
          int desde = cuerpos == 3 ? partida.s.cazadora[i] : partida.s.presa;
          if (suma <= 0) {  // el árbol no llega: al azar esta y las que faltan
            elegida = azar.entero(m.n_vecinos[desde]);
            if (cuerpos == 3) partida.s.cazadora[i] = m.vecinos[desde][elegida];
            k = -1;
            if (cuerpos == 3)
              for (int r = i + 1; r < 3; r++)
                partida.s.cazadora[r] = m.vecinos[partida.s.cazadora[r]]
                                                 [azar.entero(m.n_vecinos[partida.s.cazadora[r]])];
            break;
          }
          float resto = azar.uniforme() * suma;
          for (elegida = 0; elegida < x.n_hijos - 1; elegida++) {
            resto -= peso[elegida];
            if (resto < 0) break;
          }
          if (cuerpos == 3)
            partida.s.cazadora[i] = m.vecinos[desde][elegida];
          else
            partida.s.presa = m.vecinos[desde][elegida];
          k = x.h0 + elegida;
          {  // ¿el árbol miraba bastante más otra?
            float mas_visitas = 0;
            for (int c = 0; c < x.n_hijos; c++)
              mas_visitas = max(mas_visitas, (float)arbol.a[x.h0 + c].n);
            if (arbol.a[k].n < .7f * mas_visitas) partida.jugado.back().exploro = true;
          }
          if (arbol.a[k].fin && cuerpos == 3) {
            break;
          }
        }
        if (partida.s.tipo != 1) partida.turnos++;
        partida.s.tipo = (partida.s.tipo + 1) % 3;
        partida.historia.mete(partida.s);
        // ---- si se acaba, cuánto quedaba en cada situación ----
        // una mezcla de cómo acabó de verdad y de lo que pensó el árbol, hacia atrás
        bool con_caza = partida.s.presa == partida.s.cazadora[0] ||
                        partida.s.presa == partida.s.cazadora[1] ||
                        partida.s.presa == partida.s.cazadora[2];
        bool se_acaba = con_caza || partida.turnos >= partida.tope;
        if (se_acaba) {
          float valor = 1;
          if (!con_caza) {
            valor = partida.jugado.back().queda;
            if (partida.jugado.back().s.tipo != 1) valor /= GAM;
          }
          for (int i = (int)partida.jugado.size() - 1; i >= 0; i--) {
            Pos& este = partida.jugado[i];
            if (este.s.tipo != 1) valor *= GAM;
            if (este.exploro && !(con_caza && i == (int)partida.jugado.size() - 1))
              valor = este.queda;
            else
              valor = .88f * valor + .12f * este.queda;
            este.queda = turnos_de_valor(valor);
            nuevos[hilo].push_back(este);
          }
          n_partidas++;
          if (partida.tope > 60) {
            cazas += con_caza;
            suma_turnos += partida.turnos;
            partidas_largas++;
          }
          partida.viva = false;
        }
      }
    }
    for (auto& de_un_hilo : nuevos)
      for (auto& ejemplo : de_un_hilo) {
        ejemplos[siguiente_ejemplo] = ejemplo;
        siguiente_ejemplo = (siguiente_ejemplo + 1) % MAX_EJEMPLOS;
        n_ejemplos = min(n_ejemplos + 1, (size_t)MAX_EJEMPLOS);
      }
    partidas += n_partidas;
    jugadas += n_jugadas;
    evaluaciones += n_evaluaciones;
    segundos_jugando += segundos() - empieza_a_jugar;
    double empieza_a_aprender = segundos();
    if (n_ejemplos < 20000) continue;

    // ---------- aprender ----------
    int pasos = 10;
    // se eligen entre los últimos: al principio se olvida pronto, y luego cada vez menos
    size_t ventana = min(n_ejemplos, (size_t)(150000 + .25 * jugadas));
    const int LOTE = 1024;
    for (int vez = 0; vez < pasos; vez++) {
      for (auto gradiente : gradientes) memset(gradiente, 0, sizeof(Red));
      vector<int> elegidos(LOTE);
      for (auto& i : elegidos) {  // sin los de mapas que ya se han cambiado
        do {
          i = (siguiente_ejemplo + MAX_EJEMPLOS - 1 - (((u64)generador() * ventana) >> 32)) %
              MAX_EJEMPLOS;
        } while (ejemplos[i].version != version[ejemplos[i].mapa]);
      }
      double perdida_valor = 0, perdida_politica = 0, entropia = 0;
#pragma omp parallel for schedule(dynamic, 16) \
    reduction(+ : perdida_valor, perdida_politica, entropia)
      for (int i = 0; i < LOTE; i++) {
        int hilo = omp_get_thread_num();
        Perdida perdida;
        const Pos& ejemplo = ejemplos[elegidos[i]];
        aprende(red, mapas[ejemplo.mapa], ejemplo.s, ejemplo.politica, ejemplo.queda,
                (SOLO && primero_que_aprende == primer_tiron ? 0.f : .5f) / LOTE,
                (ejemplo.s.tipo == 1 ? .5f : 1.f) / LOTE, *trazas[hilo], *gradientes[hilo],
                perdida);
        perdida_valor += perdida.valor;
        perdida_politica += perdida.politica;
        entropia += perdida.entropia;
      }
      suma_perdida.valor += perdida_valor / LOTE;
      suma_perdida.politica += perdida_politica / LOTE;
      suma_perdida.entropia += entropia / LOTE;
      pasos_registro++;
      paso++;
      // el ritmo sube en los 300 primeros pasos y luego baja, en forma de coseno, hasta el 6%
      float ritmo = ritmo_inicial * min(1., paso / 300.) *
                    (.06 + .94 * .5 * (1 + cos(3.14159 * min(1., segundos() / (minutos * 60)))));
      // el gradiente de todos los hilos, sumado en el primero
      double norma2 = 0;
      float* suma_gradiente = (float*)gradientes[0];
#pragma omp parallel for reduction(+ : norma2)
      for (int i = 0; i < NPAR; i++) {
        float suma = 0;
        for (auto gradiente : gradientes) suma += ((float*)gradiente)[i];
        suma_gradiente[i] = suma;
        norma2 += (double)suma * suma;
      }
      // se recorta si es mayor que 1 o que el doble de lo que suele
      static double norma_habitual = 0;
      double norma = sqrt(norma2);
      if (norma_habitual == 0) norma_habitual = norma;
      float recorte = min({1., 1. / (norma + 1e-9), 2 * norma_habitual / (norma + 1e-9)});
      norma_habitual += .02 * (min(norma, 3 * norma_habitual) - norma_habitual);
      if (!isfinite(norma2)) {
        puts("NaN");
        return 1;
      }
      // Adam. Los momentos empiezan en cero: arranque_1 y _2 dicen qué parte llevan ya llena.
      // memoria: cuánto conserva la media móvil de la red en cada paso
      float arranque_1 = 1 - pow(.9, paso), arranque_2 = 1 - pow(.999, paso),
            memoria = min(.998, (paso + 1.) / (paso + 10.));
#pragma omp parallel for simd
      for (int i = 0; i < NPAR; i++) {
        float g = suma_gradiente[i] * recorte;
        m1[i] = .9f * m1[i] + .1f * g;
        m2[i] = .999f * m2[i] + .001f * g * g;
        float cambio = m1[i] / arranque_1 / (sqrtf(m2[i] / arranque_2) + 1e-6f);
        cambio = cambio > 2.f ? 2.f : cambio < -2.f ? -2.f : cambio;
        // los tirones van diez veces más despacio, salvo si solo se aprenden las salidas
        pesos[i] -= ritmo *
                    (SOLO ? (i >= primer_tiron          ? 1.f
                             : i >= primero_que_aprende ? .2f
                                                        : 0.f)
                          : (i >= primer_tiron && i < fin_tirones ? .1f : 1.f)) *
                    (cambio + 3e-4f * pesos[i]);
        pesos_media[i] = memoria * pesos_media[i] + (1 - memoria) * pesos[i];
      }
    }
    segundos_aprendiendo += segundos() - empieza_a_aprender;

    // ---------- guardar y contar cómo va ----------
    // todo: también lo que hace falta para seguir entrenando, y no solo la media, la que juega
    auto guarda = [&](const char* nombre, bool todo) {
      char provisional[300];
      snprintf(provisional, 300, "%s.tmp", nombre);
      FILE* f = fopen(provisional, "wb");
      if (!f) {
        fprintf(stderr, "no se puede escribir en %s\n", provisional);
        exit(1);
      }
      fwrite(&media, sizeof red, 1, f);
      if (todo) {
        fwrite(&red, sizeof red, 1, f);
        fwrite(&momento_1, sizeof red, 1, f);
        fwrite(&momento_2, sizeof red, 1, f);
      }
      fwrite(&paso, 8, 1, f);
      fwrite(&partidas, 8, 1, f);
      fwrite(&jugadas, 8, 1, f);
      fwrite(&evaluaciones, 8, 1, f);
      fclose(f);
      rename(provisional, nombre);
    };
    if (fotos) {  // a las 300 partidas, 533, 949...: cuatro cada vez que se multiplican por diez
      static double siguiente_foto = 0;
      if (siguiente_foto == 0) {
        siguiente_foto = 300;
        while (siguiente_foto < partidas_al_empezar) siguiente_foto *= 1.7782794;
      }
      while (partidas >= siguiente_foto) {
        char nombre[300];
        snprintf(nombre, 300, "%s-%.0f", fotos, siguiente_foto);
        guarda(nombre, false);
        siguiente_foto *= 1.7782794;
      }
    }
    if (segundos() - ultimo_registro > 20) {
      printf(
          "%.1fm paso %ld part %.0f evals %.1fM | caza %.3f dur %.1f | v %.4f p %.4f (e %.4f) | "
          "%.0f jug/s jugar %.0f%%\n",
          segundos() / 60, paso, partidas, evaluaciones / 1e6, cazas / max(1., partidas_largas),
          suma_turnos / max(1., partidas_largas), suma_perdida.valor / pasos_registro,
          suma_perdida.politica / pasos_registro, suma_perdida.entropia / pasos_registro,
          jugadas / segundos(), 100 * segundos_jugando / (segundos_jugando + segundos_aprendiendo));
      fflush(stdout);
      suma_perdida = Perdida();
      pasos_registro = 0;
      suma_turnos = partidas_largas = cazas = 0;
      ultimo_registro = segundos();
    }
    if (segundos() - ultimo_guardado > 60) {
      guarda(fichero_salida, true);
      ultimo_guardado = segundos();
    }
    if (segundos() >= minutos * 60 || (PASOS && paso >= PASOS)) {
      guarda(fichero_salida, true);
      break;
    }
  }
}
