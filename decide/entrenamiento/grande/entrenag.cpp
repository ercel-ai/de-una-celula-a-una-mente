// Entrena desde cero, jugando contra sí misma, la red de los mundos grandes (redg.h), con la presa
// el triple de rápida.
//   ./entrenag salida minutos [entrada] [futuros] [ritmo]
//   entrada: un entrenamiento guardado con el que seguir; -, de cero
//   futuros: los que imagina antes de mover a las cazadoras cuando va deprisa (128); para la
//   presa, la cuarta parte
//   ritmo: el de aprendizaje (2e-3)
// Variables de entorno, todas opcionales; entre paréntesis, lo que vale si no se dice:
//   SEMILLA   la del azar con el que se empieza (1)
//   CERO      con entrada: sigue desde su media móvil, con los momentos y los pasos a cero. Así la
//             entrada puede ser también una foto
//   DESDE     minutos que ya lleva hechos la entrada, si se cortó: el reloj empieza ahí (0)
//   PASOS_POR_MINUTO  el reloj no va con la hora, va con los pasos: cada tantos es un minuto. Así
//             se dan los mismos aunque la máquina sea más lenta o esté haciendo otras cosas
//   SIMF      futuros cuando busca a fondo (192); para la presa, la cuarta parte
//   PLENA     en qué parte de las jugadas busca a fondo (un tercio). Solo de esas aprende a qué
//             jugar
//   JUNTAS    jugadas de todas las cazadoras a la vez que compara el árbol; 0, se deciden una
//             detrás de otra (0)
//   RAIZ      con JUNTAS, cuántas sortea en la primera decisión cuando busca a fondo (32); si va
//             deprisa, la mitad
//   MEJ       fuerza de la política mejorada (1); ver arbolg.h
//   PPOL      lo que pesa la política en la pérdida (2,5); el valor pesa 0,3
//   PASOSV    pasos de aprender en cada vuelta (20)
//   SOLOK     solo mundos con estas cazadoras, de entre AMIN (230) y AMAX (640) celdas; 0, de 4 a
//             6 cazadoras y mundos que crecen cuando los caza (0)
//   TAM       con SOLOK=0, celdas que tienen al empezar los mayores mundos de 4, 5 y 6
//             cazadoras (150,200,260)
//   NM        mundos distintos a la vez (900)
//   FOTOS     principio del nombre con el que guarda la red cada CADA minutos (10). Las fotos son
//             solo la media móvil: sirven para jugar, y para seguir solo con CERO
//
// Cada vuelta: 256 partidas avanzan 16 movimientos, con la media móvil de la red; cada situación
// jugada se guarda como ejemplo, y la red aprende de ejemplos recientes al azar. Hasta tener 15.000
// solo juega; si los minutos se acaban antes, sigue hasta tenerlos y aprende una vuelta.
#define ENTRENA
#include "arbolg.h"
#include "mundosg.h"
#include <cmath>
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <memory>
#include <omp.h>
#include <random>
#include <vector>
using namespace std;
// red: la que aprende. media: su media móvil, la que juega y se guarda
static RedG red, momento_1, momento_2, media;
typedef ArbolG<40000, 1200> Busqueda;
// Una posición jugada, de la que se aprende
struct Pos {
  int mapa, version;  // el mapa, y cuántas veces se había cambiado por otro
  EstadoG s;
  float politica[MAX_CAZADORAS * 7];  // la que se quiere, [cuerpo * 7 + jugada]
  float confianza[MAX_CAZADORAS];     // cuánto fiarse de ella, por cuerpo
  float queda;   // mientras se juega, el valor que le da el árbol; al acabar, turnos
  bool exploro;  // se jugó algo que el árbol no prefería: lo que pasó después no cuenta
};
// Uno de los mundos en que se practica, con todo lo suyo
struct Mundos {
  MundoG m;
  Reparto repartidos;
  int n_cazadoras;
  bool suelto;  // no cuenta para decidir si los mundos crecen
};
int main(int argc, char** argv) {
  // ---------- opciones ----------
  const char* fichero_salida = argv[1];
  double minutos = atof(argv[2]);
  const char* fichero_entrada = argc > 3 ? argv[3] : "-";
  int futuros = argc > 4 ? atoi(argv[4]) : 128;
  float ritmo_inicial = argc > 5 ? atof(argv[5]) : 2e-3f;
  auto del_entorno = [](const char* nombre, double si_no) {
    return getenv(nombre) ? atof(getenv(nombre)) : si_no;
  };
  VEL = 3;
  const double MEJ = del_entorno("MEJ", 1);
  const int PASOSV = del_entorno("PASOSV", 20), SIMF = del_entorno("SIMF", 192);
  const int JUNTAS = del_entorno("JUNTAS", 0), RAIZ = del_entorno("RAIZ", 32);
  ajustes.conjuntas = JUNTAS;
  ajustes.conjuntas_raiz = RAIZ;
  const int SOLOK = del_entorno("SOLOK", 0);
  const double AMIN = del_entorno("AMIN", 230), AMAX = del_entorno("AMAX", 640);
  const double PLENA = del_entorno("PLENA", 1. / 3), PPOL = del_entorno("PPOL", 2.5);
  int n_hilos = omp_get_max_threads();

  // ---------- pesos al azar ----------
  mt19937 generador(getenv("SEMILLA") ? atoi(getenv("SEMILLA")) : 1);
  normal_distribution<float> normal;
  float *pesos = (float*)&red, *m1 = (float*)&momento_1, *m2 = (float*)&momento_2,
        *pesos_media = (float*)&media;
  auto sortea = [&](float* donde, int n, float desviacion) {
    for (int i = 0; i < n; i++) donde[i] = normal(generador) * desviacion;
  };
  sortea(red.tabla_terreno[0], N_DIST_G * D1, .3);
  sortea(red.tabla_presa[0], N_DIST_G * D1, .3);
  sortea(red.tabla_cazadora[0][0], 3 * N_DIST_G * D1, .3);
  sortea(red.tabla_carrera[0][0], 3 * N_DIST_G * D1, .3);
  sortea(red.tabla_a_la_vez[0], 8 * D1, .2);
  sortea(red.tabla_alcance[0], 16 * D1, .2);
  sortea(red.tabla_forma[0], 64 * D1, .1);
  sortea(red.tabla_dos_pasos[0], 20 * D1, .1);
  sortea(red.tabla_lejania[0], 32 * D1, .1);
  sortea(red.tabla_tipo[0], 4 * D1, .2);
  sortea(red.tabla_cuantas[0], (MAX_CAZADORAS + 1) * D1, .1);
  sortea(red.tabla_sitios[0], 16 * D1, .1);
  // las tablas de distancias empiezan suaves: dos distancias vecinas, parecidas
  auto suaviza = [&](float* tabla) {
    for (int dist = 1; dist < N_DIST_G; dist++)
      for (int k = 0; k < D1; k++)
        tabla[dist * D1 + k] = .9f * tabla[(dist - 1) * D1 + k] + .436f * tabla[dist * D1 + k];
  };
  suaviza(red.tabla_terreno[0]);
  suaviza(red.tabla_presa[0]);
  for (int k = 0; k < 3; k++) {
    suaviza(red.tabla_cazadora[k][0]);
    suaviza(red.tabla_carrera[k][0]);
  }
  sortea(red.W2[0], D1 * D2, sqrt(2. / D1));
  sortea(red.Wg[0], (2 * D2 + N_MEDIDAS) * DG, sqrt(1. / D2));
  sortea(red.W3[0], D2 * D2, sqrt(2. / D2));
  sortea(red.Ug[0], DG * D2, .05);
  sortea(red.V1[0], (7 * D2 + N_MEDIDAS) * DV, sqrt(1. / (2 * D2)));
  sortea(red.V1[7 * D2], N_MEDIDAS * DV, .25);
  sortea(red.V2, DV, .02);
  red.c2 = 8;
  sortea(red.W_tiron[0][0], 2 * D2 * CANALES, .05);
  sortea(red.tiron_destino[0][0][0], 4 * N_DIST_G * CANALES, .2);
  for (auto& fila : red.tiron_relevo)
    for (auto& x : fila) x = 1 + normal(generador) * .2;
  for (auto& tabla : red.tiron_propio)
    for (auto& fila : tabla)
      for (auto& x : fila) x = 1 + normal(generador) * .2;

  // ---------- o los de un entrenamiento guardado ----------
  long paso = 0;
  double partidas = 0, jugadas = 0, evaluaciones = 0;
  media = red;
  FILE* f;
  if ((f = fopen(fichero_entrada, "rb"))) {
    // la media, la red, los dos momentos y las cuentas; en una foto, la media y las cuentas
    const bool de_cero = getenv("CERO");
    const long cuentas = 32;  // bytes
    fseek(f, 0, SEEK_END);
    const long redes = ftell(f) - cuentas;
    bool vale = redes == 4 * (long)sizeof red || (de_cero && redes == (long)sizeof red);
    rewind(f);
    vale = vale && fread(&media, sizeof red, 1, f);
    if (!de_cero)
      vale = vale && fread(&red, sizeof red, 1, f) && fread(&momento_1, sizeof red, 1, f) &&
             fread(&momento_2, sizeof red, 1, f);
    vale = vale && !fseek(f, redes, SEEK_SET) && fread(&paso, 8, 1, f) &&
           fread(&partidas, 8, 1, f) && fread(&jugadas, 8, 1, f) && fread(&evaluaciones, 8, 1, f);
    if (!vale)
      return fprintf(stderr, "%s no guarda un entrenamiento entero de esta red\n", fichero_entrada),
             1;
    printf("sigo: %ld pasos, %.0f partidas\n", paso, partidas);
    fclose(f);
    if (de_cero) {
      paso = 0;
      red = media;
    }
  } else if (strcmp(fichero_entrada, "-"))
    return fprintf(stderr, "no se puede abrir %s\n", fichero_entrada), 1;
  // qué números de la red son los tirones: las tablas de la política, de W_tiron a tiron_propio
  const int primer_tiron = (float*)&red.W_tiron - (float*)&red,
            fin_tirones = (float*)&red.W_destino - (float*)&red;

  // ---------- mapas, partidas y ejemplos ----------
  const int N_MAPAS = del_entorno("NM", 900);
  constexpr int MAX_EJEMPLOS = 1 << 19, N_PARTIDAS = 256;
  vector<unique_ptr<Mundos>> mapas(N_MAPAS);
  vector<int> version(N_MAPAS, 0);  // sube cada vez que un mapa se cambia por otro
  vector<int> en_uso(N_MAPAS, 0);
  vector<Pos> ejemplos(MAX_EJEMPLOS);  // al llenarse, los nuevos pisan los más viejos
  size_t siguiente_ejemplo = 0, n_ejemplos = 0;
  struct Partida {
    int mapa, turnos, tope;  // los turnos que lleva y a los que se deja
    EstadoG s;
    vector<Pos> jugado;
    HistoriaG historia;
    bool viva = false;
  };
  vector<unique_ptr<Partida>> en_juego(N_PARTIDAS);
  for (auto& partida : en_juego) partida = make_unique<Partida>();
  // lo que necesita cada hilo
  vector<Busqueda*> arboles(n_hilos);
  vector<BaseR*> bases(n_hilos);
  vector<TrazaR*> trazas(n_hilos);
  vector<RedG*> gradientes(n_hilos);
  vector<Azar> azares(n_hilos);
  for (int i = 0; i < n_hilos; i++) {
    arboles[i] = new Busqueda;
    arboles[i]->conjuntas = JUNTAS > 0;
    arboles[i]->reloj = LARGO;
    bases[i] = (BaseR*)aligned_alloc(64, sizeof(BaseR));
    trazas[i] = (TrazaR*)aligned_alloc(64, (sizeof(TrazaR) + 63) / 64 * 64);
    gradientes[i] = (RedG*)aligned_alloc(64, sizeof(RedG));
    azares[i].estado = generador() * 7919ull + i + 1;
    for (int k = 0; k < 20; k++) azares[i].crudo();
  }

  // ---------- el reloj ----------
  auto empieza = chrono::steady_clock::now();
  const double ya_hechos = del_entorno("DESDE", 0) * 60;
  const double pasos_por_minuto = del_entorno("PASOS_POR_MINUTO", 0);
  const long paso_de_salida = paso;
  auto cronometro = [&] {
    return chrono::duration<double>(chrono::steady_clock::now() - empieza).count();
  };
  auto segundos = [&] {
    return ya_hechos +
           (pasos_por_minuto > 0 ? 60 * (paso - paso_de_salida) / pasos_por_minuto : cronometro());
  };

  // ---------- de qué tamaño son los mundos ----------
  // Lo pone ella: con cada número de cazadoras, los mundos crecen cuando la caza y encogen cuando
  // no puede. [n_cazadoras]: las celdas de los mayores y en qué parte de las últimas partidas la
  // caza
  double tamano[7] = {0, 0, 0, 110, 150, 200, 260}, parte_caza[7] = {0, 0, 0, .5, .5, .5, .5};
  if (getenv("TAM")) sscanf(getenv("TAM"), "%lf,%lf,%lf", tamano + 4, tamano + 5, tamano + 6);
  auto mapa_nuevo = [&](Mundos& mapa, Azar& azar) {
    static const int menor[7] = {0, 0, 0, 60, 90, 110, 130},
                     mayor[7] = {0, 0, 0, 130, 440, 900, 1400};
    int suerte = azar.entero(20);
    mapa.n_cazadoras = suerte < 2 ? 4 : suerte < 6 ? 5 : 6;
    double desde = menor[mapa.n_cazadoras],
           hasta = max(desde * 1.2, min((double)mayor[mapa.n_cazadoras], tamano[mapa.n_cazadoras]));
    if (azar.entero(2)) desde = max(desde, .6 * hasta);
    double celdas = desde * pow(hasta / desde, azar.uniforme());
    double alargado = pow(1.75, 2 * azar.uniforme() - 1);  // ancho partido por alto
    // y de vez en cuando, de cualquier tamaño
    if ((mapa.suelto = azar.entero(8) == 0)) {
      celdas = 130 * pow(1100. / 130, azar.uniforme());
      mapa.n_cazadoras = celdas < 250 ? 5 : 6;
    }
    if (SOLOK) {
      mapa.n_cazadoras = SOLOK;
      mapa.suelto = true;
      celdas = AMIN * pow(AMAX / AMIN, azar.uniforme());
    }
    int ancho = max(8., sqrt(celdas * alargado)), alto = max(8., celdas / ancho);
    generaG(mapa.m, azar, ancho, alto);
    reparto(mapa.m, mapa.repartidos);
  };
#pragma omp parallel for schedule(dynamic, 8)
  for (int i = 0; i < N_MAPAS; i++) {
    mapas[i] = make_unique<Mundos>();
    mapa_nuevo(*mapas[i], azares[omp_get_thread_num()]);
  }
  int siguiente_mapa = 0;

  // ---------- las cuentas ----------
  double segundos_jugando = 0, segundos_aprendiendo = 0, ultimo_registro = 0, ultimo_guardado = 0;
  // De las partidas largas (las que tienen el tope en 600 turnos), desde el último registro:
  // [n_cazadoras][0, mundos pequeños; 1, de más de 250 sitios]: turnos que duran, cuántas son y
  // cuántas acaban en caza
  double suma_turnos[7][2] = {}, partidas_largas[7][2] = {}, cazas[7][2] = {};
  Perdida suma_perdida;
  long pasos_registro = 0;
  const char* fotos = getenv("FOTOS");
  double siguiente_foto = del_entorno("CADA", 10);  // en minutos

  while (segundos() < minutos * 60 || n_ejemplos < 15000) {
    double empieza_a_jugar = cronometro();
    // ---------- jugar ----------
    // mapas nuevos, en lugar de los que no se usan
    for (int i = 0; i < N_MAPAS; i++) en_uso[i] = 0;
    for (auto& partida : en_juego)
      if (partida->viva) en_uso[partida->mapa] = 1;
    vector<int> cambian;
    for (int i = 0; i < 10; i++) {
      if (!en_uso[siguiente_mapa]) {
        cambian.push_back(siguiente_mapa);
        version[siguiente_mapa]++;
      }
      siguiente_mapa = (siguiente_mapa + 1) % N_MAPAS;
    }
#pragma omp parallel for schedule(dynamic, 1)
    for (size_t i = 0; i < cambian.size(); i++)
      mapa_nuevo(*mapas[cambian[i]], azares[omp_get_thread_num()]);
    vector<vector<Pos>> nuevos(n_hilos);
    double n_jugadas = 0, n_partidas = 0, n_evaluaciones = 0;
#pragma omp parallel for schedule(dynamic, 1) reduction(+ : n_jugadas, n_partidas, n_evaluaciones)
    for (int j = 0; j < N_PARTIDAS; j++) {
      int hilo = omp_get_thread_num();
      Partida& partida = *en_juego[j];
      Azar& azar = azares[hilo];
      Busqueda& arbol = *arboles[hilo];
      TrazaR& traza = *trazas[hilo];
      BaseR& base = *bases[hilo];
      if (partida.viva)
        preparaR(media, mapas[partida.mapa]->m, mapas[partida.mapa]->n_cazadoras, base);
      for (int movimiento = 0; movimiento < 16; movimiento++) {
        // ---- una partida nueva ----
        if (!partida.viva) {
          partida.mapa = azar.entero(N_MAPAS);
          const MundoG& m = mapas[partida.mapa]->m;
          int n_cazadoras = mapas[partida.mapa]->n_cazadoras;
          partida.turnos = 0;
          partida.tope = azar.entero(2) ? 150 : 600;
          partida.jugado.clear();
          partida.viva = true;
          if (azar.entero(4) == 0) {  // una de cada cuatro, todas juntas
            int c = azar.entero(m.N);
            for (int i = 0; i < n_cazadoras; i++)
              partida.s.cazadora[i] = m.cerca[c][azar.entero(minimo(m.N, 30))];
          } else
            for (int i = 0; i < n_cazadoras; i++) partida.s.cazadora[i] = azar.entero(m.N);
          do  // y una de cada cuatro, la presa cerca
            partida.s.presa = azar.entero(4)
                                  ? azar.entero(m.N)
                                  : m.cerca[partida.s.cazadora[0]][azar.entero(minimo(m.N, 60))];
          while (cazada(partida.s, n_cazadoras));
          partida.s.tipo = azar.entero(4);
          preparaR(media, m, n_cazadoras, base);
          partida.historia.limpia();
          partida.historia.mete(partida.s, n_cazadoras);
        }
        // ---- imaginar ----
        const MundoG& m = mapas[partida.mapa]->m;
        const Reparto& repartidos = mapas[partida.mapa]->repartidos;
        const int n_cazadoras = mapas[partida.mapa]->n_cazadoras;
        auto evaluador = [&](const EstadoG& s, float politica[MAX_CAZADORAS][7]) {
          n_evaluaciones++;
          float turnos = adelanteR(media, m, repartidos, n_cazadoras, s, traza, &base);
          for (int i = 0; i < (s.tipo == 1 ? n_cazadoras : 1); i++)
            Busqueda::a_probabilidades(traza.preferencia[i], politica[i],
                                       m.n_vecinos[s.tipo == 1 ? s.cazadora[i] : s.presa]);
          return turnos;
        };
        int cuerpos = partida.s.tipo == 1 ? n_cazadoras : 1;
        if (cuerpos > 1)  // se barajan: a cada una le toca pensar la primera alguna vez
          for (int i = n_cazadoras - 1; i > 0; i--) {
            int k = azar.entero(i + 1);
            swap(partida.s.cazadora[i], partida.s.cazadora[k]);
          }
        arbol.n_cazadoras = n_cazadoras;
        arbol.historia = &partida.historia;
        arbol.reinicia(partida.s);
        arbol.simula(m, evaluador);
        float de_la_red[MAX_CAZADORAS][7];  // su política, antes de mezclarla con el ruido
        memcpy(de_la_red, arbol.politica[arbol.a[0].ev], sizeof de_la_red);
        // una de cada tres veces busca a fondo, y solo de esas aprende a qué jugar; las demás van
        // deprisa
        const bool a_fondo = azar.uniforme() < PLENA;
        if (JUNTAS && cuerpos > 1)
          arbol.sortea(m, azar, a_fondo ? RAIZ : RAIZ / 2, a_fondo ? .2f : 0.f);
        else if (a_fondo)
          arbol.ruido(m, azar, .25f);
        int cuantos =
            a_fondo ? (cuerpos > 1 ? SIMF : SIMF / 4) : (cuerpos > 1 ? futuros : futuros / 4);
        for (int i = 1; i < cuantos; i++)
          if (arbol.simula(m, evaluador) < 0) break;
        // ---- apuntar el ejemplo ----
        Pos ejemplo;
        ejemplo.mapa = partida.mapa;
        ejemplo.version = version[partida.mapa];
        ejemplo.s = partida.s;
        if (JUNTAS && cuerpos > 1)
          arbol.politica_mejorada_conjuntas(m, ejemplo.politica, ejemplo.confianza, MEJ);
        else
          arbol.politica_mejorada(ejemplo.politica, ejemplo.confianza, de_la_red, MEJ);
        if (!a_fondo)
          for (float& x : ejemplo.confianza) x = 0;
        ejemplo.queda = arbol.valor_mejor_jugada();
        ejemplo.exploro = false;
        partida.jugado.push_back(ejemplo);
        n_jugadas++;
        // ---- mover: al azar según las visitas ----
        float temperatura = partida.turnos < 12 ? 1.f : .35f;
        int k = 0;
        if (JUNTAS && cuerpos > 1) {  // todas a la vez
          const NodoG& x = arbol.a[0];
          float peso[96], suma = 0, mas_visitas = 0;
          for (int c = 0; c < x.n_hijos; c++) {
            float visitas = arbol.a[x.h0 + c].n;
            mas_visitas = max(mas_visitas, visitas);
            suma += peso[c] = visitas > 0 ? powf(visitas, 1 / temperatura) : 0;
          }
          float resto = azar.uniforme() * suma;
          int elegida = 0;
          for (; elegida < x.n_hijos - 1; elegida++) {
            resto -= peso[elegida];
            if (resto < 0) break;
          }
          // ¿el árbol miraba bastante más otra?
          if (arbol.a[x.h0 + elegida].n < .6f * mas_visitas && mas_visitas >= 5)
            partida.jugado.back().exploro = true;
          for (int i = 0; i < cuerpos; i++)
            partida.s.cazadora[i] = arbol.a[x.h0 + elegida].cazadora[i];
        } else
          for (int i = 0; i < cuerpos; i++) {  // de una en una, bajando por el árbol
            int desde = cuerpos > 1 ? partida.s.cazadora[i] : partida.s.presa, elegida = -1;
            float peso[7], suma = 0;
            if (k >= 0 && arbol.a[k].h0 >= 0)
              for (int c = 0; c < arbol.a[k].n_hijos; c++) {
                float visitas = arbol.a[arbol.a[k].h0 + c].n;
                suma += peso[c] = visitas > 0 ? powf(visitas, 1 / temperatura) : 0;
              }
            if (suma <= 0) {  // hasta aquí no llegó la búsqueda: lo que prefiere la red
              float resto = azar.uniforme();
              for (elegida = 0; elegida < m.n_vecinos[desde] - 1; elegida++) {
                resto -= de_la_red[i][elegida];
                if (resto < 0) break;
              }
              k = -1;
            } else {
              const NodoG& x = arbol.a[k];
              float resto = azar.uniforme() * suma;
              for (elegida = 0; elegida < x.n_hijos - 1; elegida++) {
                resto -= peso[elegida];
                if (resto < 0) break;
              }
              float mas_visitas = 0;
              for (int c = 0; c < x.n_hijos; c++)
                mas_visitas = max(mas_visitas, (float)arbol.a[x.h0 + c].n);
              k = x.h0 + elegida;
              if (arbol.a[k].n < .6f * mas_visitas && mas_visitas >= 8)
                partida.jugado.back().exploro = true;
            }
            if (cuerpos > 1)
              partida.s.cazadora[i] = m.vecinos[desde][elegida];
            else
              partida.s.presa = m.vecinos[desde][elegida];
            if (k >= 0 && arbol.a[k].fin && cuerpos > 1) break;
          }
        if (partida.s.tipo != 1) partida.turnos++;
        partida.s.tipo = tipo_siguiente(partida.s.tipo);
        partida.historia.mete(partida.s, n_cazadoras);
        // ---- si se acaba, cuánto quedaba en cada situación ----
        // una mezcla de cómo acabó de verdad y de lo que pensó el árbol, hacia atrás
        bool con_caza = cazada(partida.s, n_cazadoras);
        bool se_acaba = con_caza || partida.turnos >= partida.tope;
        if (se_acaba) {
          float valor = 1;
          const float gam = LARGO.gam;
          if (!con_caza) {
            valor = partida.jugado.back().queda;
            if (partida.jugado.back().s.tipo != 1) valor /= gam;
          }
          for (int i = (int)partida.jugado.size() - 1; i >= 0; i--) {
            Pos& este = partida.jugado[i];
            if (este.s.tipo != 1) valor *= gam;
            if (este.exploro && !(con_caza && i == (int)partida.jugado.size() - 1))
              valor = este.queda;
            else
              valor = .9f * valor + .1f * este.queda;
            este.queda = arbol.turnos_de_valor(valor);
            nuevos[hilo].push_back(este);
          }
          n_partidas++;
          if (partida.tope > 150) {
            int grande = m.N > 250;
#pragma omp critical
            {
              cazas[n_cazadoras][grande] += con_caza;
              suma_turnos[n_cazadoras][grande] += partida.turnos;
              partidas_largas[n_cazadoras][grande]++;
              // en los mundos que ya son grandes para ella se ve si hay que cambiar el tamaño
              if (m.ancho * m.alto > .6 * tamano[n_cazadoras] && !mapas[partida.mapa]->suelto) {
                double &celdas = tamano[n_cazadoras], &caza = parte_caza[n_cazadoras];
                caza += .02 * (con_caza - caza);
                celdas = min((double)1400, max(90., celdas * (caza > .55   ? 1.006
                                                              : caza < .35 ? .997
                                                                           : 1)));
              }
            }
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
    segundos_jugando += cronometro() - empieza_a_jugar;
    double empieza_a_aprender = cronometro();
    if (n_ejemplos < 15000) continue;

    // ---------- aprender ----------
    // se eligen entre los últimos: al principio se olvida pronto, y luego cada vez menos
    size_t ventana = min(n_ejemplos, (size_t)(120000 + .25 * jugadas));
    const int LOTE = 1024;
    for (int vez = 0; vez < PASOSV; vez++) {
      vector<int> elegidos(LOTE);
      for (auto& i : elegidos) {  // sin los de mapas que ya se han cambiado; -1, no lo encuentra
        int intentos = 0;
        do
          i = (siguiente_ejemplo + MAX_EJEMPLOS - 1 - (((u64)generador() * ventana) >> 32)) %
              MAX_EJEMPLOS;
        while (ejemplos[i].version != version[ejemplos[i].mapa] && ++intentos < 1000);
        if (ejemplos[i].version != version[ejemplos[i].mapa]) i = -1;
      }
      double perdida_valor = 0, perdida_politica = 0, entropia = 0;
#pragma omp parallel reduction(+ : perdida_valor, perdida_politica, entropia)
      {
        int hilo = omp_get_thread_num();
        memset(gradientes[hilo], 0, sizeof(RedG));
#pragma omp for schedule(dynamic, 16)
        for (int i = 0; i < LOTE; i++) {
          if (elegidos[i] < 0) continue;
          Perdida perdida;
          const Pos& ejemplo = ejemplos[elegidos[i]];
          const Mundos& mapa = *mapas[ejemplo.mapa];
          aprendeR(red, mapa.m, mapa.repartidos, mapa.n_cazadoras, ejemplo.s, ejemplo.politica,
                   ejemplo.confianza, ejemplo.queda, .3f / LOTE,
                   PPOL * (ejemplo.s.tipo == 1 ? 2.f / mapa.n_cazadoras : 1.f) / LOTE,
                   *trazas[hilo], *gradientes[hilo], perdida);
          perdida_valor += perdida.valor;
          perdida_politica += perdida.politica;
          entropia += perdida.entropia;
        }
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
      for (int i = 0; i < NPAR_G; i++) {
        float suma = 0;
        for (auto gradiente : gradientes) suma += ((float*)gradiente)[i];
        suma_gradiente[i] = suma;
        norma2 += (double)suma * suma;
      }
      // se recorta si es mayor que 1 o que el doble de lo que suele
      static double norma_habitual = 0;
      double norma = sqrt(norma2);
      if (!isfinite(norma2)) {
        puts("NaN");
        return 1;
      }
      if (norma_habitual == 0) norma_habitual = norma;
      float recorte = min({1., 1. / (norma + 1e-9), 2 * norma_habitual / (norma + 1e-9)});
      norma_habitual += .02 * (min(norma, 3 * norma_habitual) - norma_habitual);
      // Adam. Los momentos empiezan en cero: arranque_1 y _2 dicen qué parte llevan ya llena.
      // memoria: cuánto conserva la media móvil de la red en cada paso
      float arranque_1 = 1 - pow(.9, paso), arranque_2 = 1 - pow(.999, paso),
            memoria = min(.998, (paso + 1.) / (paso + 10.));
#pragma omp parallel for simd
      for (int i = 0; i < NPAR_G; i++) {
        float g = suma_gradiente[i] * recorte;
        m1[i] = .9f * m1[i] + .1f * g;
        m2[i] = .999f * m2[i] + .001f * g * g;
        float cambio = m1[i] / arranque_1 / (sqrtf(m2[i] / arranque_2) + 1e-6f);
        cambio = cambio > 2.f ? 2.f : cambio < -2.f ? -2.f : cambio;
        // los tirones van casi siete veces más despacio
        pesos[i] -= ritmo * (i >= primer_tiron && i < fin_tirones ? .15f : 1.f) *
                    (cambio + 3e-4f * pesos[i]);
        pesos_media[i] = memoria * pesos_media[i] + (1 - memoria) * pesos[i];
      }
    }
    segundos_aprendiendo += cronometro() - empieza_a_aprender;

    // ---------- guardar y contar cómo va ----------
    // todo: también lo que hace falta para seguir entrenando, y no solo la media, la que juega
    auto guarda = [&](const char* nombre, bool todo) {
      char provisional[300];
      snprintf(provisional, 300, "%s.tmp", nombre);
      FILE* f = fopen(provisional, "wb");
      if (!f) exit(1);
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
    if (fotos && segundos() / 60 >= siguiente_foto) {
      char nombre[300];
      snprintf(nombre, 300, "%s-%.0f.bin", fotos, siguiente_foto);
      guarda(nombre, false);
      siguiente_foto += del_entorno("CADA", 10);
    }
    if (segundos() - ultimo_registro > 60) {
      printf(
          "%.1fm paso %ld part %.0f evals %.0fM jug %.2fM | v %.3f p %.3f (e %.3f) | jugar %.0f%% "
          "|",
          segundos() / 60, paso, partidas, evaluaciones / 1e6, jugadas / 1e6,
          suma_perdida.valor / pasos_registro, suma_perdida.politica / pasos_registro,
          suma_perdida.entropia / pasos_registro,
          100 * segundos_jugando / (segundos_jugando + segundos_aprendiendo));
      // por número de cazadoras y tamaño del mundo (p, pequeño; G, grande): parte que caza /
      // turnos
      for (int k = 3; k < 7; k++)
        for (int grande = 0; grande < 2; grande++)
          if (partidas_largas[k][grande] > 0)
            printf(" %d%s %.2f/%.0f", k, grande ? "G" : "p",
                   cazas[k][grande] / partidas_largas[k][grande],
                   suma_turnos[k][grande] / partidas_largas[k][grande]);
      printf(" | mundos hasta %.0f %.0f %.0f\n", tamano[4], tamano[5], tamano[6]);
      fflush(stdout);
      suma_perdida = Perdida();
      pasos_registro = 0;
      memset(suma_turnos, 0, sizeof suma_turnos);
      memset(partidas_largas, 0, sizeof partidas_largas);
      memset(cazas, 0, sizeof cazas);
      ultimo_registro = segundos();
    }
    if (segundos() - ultimo_guardado > 120) {
      guarda(fichero_salida, true);
      ultimo_guardado = segundos();
    }
    if (segundos() >= minutos * 60) guarda(fichero_salida, true);
  }
}
