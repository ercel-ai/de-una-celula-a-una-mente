// Entrena a una presa para que se escape de unas cazadoras que no cambian. Es la red de los mundos
// grandes (../redg.h) y sigue desde unos pesos ya entrenados, pero aquí solo aprende ella: a las
// cazadoras las mueve otro programa, el mismo del examen (../medirg.cpp). Lo que comparte con
// ../entrenag.cpp está en ../practica.h.
//   ./entrena-presa salida jugadas entrada cazadoras [ritmo]
//   salida: donde guarda la red; solo la media móvil, la que juega
//   jugadas: las que practica, en miles, contando las de la presa y las de ellas. El reloj son las
//   jugadas y no los minutos: así dos presas practican lo mismo aunque sus cazadoras piensen más o
//   menos deprisa
//   entrada: la red de la que parte
//   cazadoras: g:pesos.bin:futuros o regla:lejos:cuantas:mira, como en medirg.cpp
//   ritmo: el de aprendizaje (1e-3)
// Variables de entorno, todas opcionales; entre paréntesis, lo que vale si no se dice:
//   SEMILLA   la del azar con el que se empieza (1)
//   LIGERAS   las mismas cazadoras pensando menos, para practicar más en el mismo rato:
//             g:pesos.bin:300 o regla:lejos:cuantas:64. Con ellas juega las partidas que empiezan
//             antes de la parte PARTE de la práctica (0,8); las demás, con las de verdad. Sin
//             LIGERAS, todas
//   SIMF      futuros de la presa cuando busca a fondo (128)
//   SIMR      y cuando va deprisa (32)
//   PLENA     en qué parte de las jugadas busca a fondo (un tercio). Solo de esas aprende a qué
//             jugar
//   FRIA      temperatura con la que elige jugada desde el turno 12 (0,25); antes, 1
//   MEJ       fuerza de la política mejorada (1); ver arbolg.h
//   PPOL      lo que pesa la política en la pérdida (2,5); el valor pesa 0,3
//   PASOSV    pasos de aprender en cada vuelta (20)
//   PREVE     en su árbol, a las cazadoras las prevé (preve, en arbolg.h). Si no se pone, busca lo
//             que más les conviene, empezando por lo que cree que harán
//   ANCHO, ALTO, K   el mundo y las cazadoras: los del examen, 30, 18 y 6
//   NM        mundos distintos a la vez (900)
//   FOTOS     principio del nombre con el que guarda la red cada CADA miles de jugadas (200)
//
// Cada vuelta: 256 partidas avanzan 16 movimientos; cada situación se guarda como ejemplo, y la red
// aprende de ejemplos recientes al azar. De las suyas aprende a qué jugar (lo que dice su árbol) y
// cuánto le queda; de las de ellas, qué han hecho de verdad, para preverlo, y cuánto le queda. Hasta
// tener 15.000 solo juega.
//
// Con un hilo (OMP_NUM_THREADS=1) sale siempre la misma red; con varios cambia el orden de las
// cuentas, y sale otra.
#include "../practica.h"
#include "../mundosg.h"
#include "../mira.h"
#include <chrono>
#include <cstdlib>
#include <memory>
#include <omp.h>
#include <string>
using namespace std;
// Uno de los mundos en que se practica, con todo lo suyo
struct Mundos {
  MundoG m;
  Reparto repartidos;
  MapaBits bits;
  const MapaBits* con_bits;  // nullptr si no cabe en ellos; ver rapida.h
};
// Una partida en marcha
struct Partida {
  int mapa, turnos, tope;  // los turnos que lleva y a los que se deja
  EstadoG s;
  vector<Pos> jugado;
  HistoriaG historia;
  bool viva = false;
  bool como_examen;  // empieza como las del examen
  int piensan;       // cuánto piensan sus cazadoras: futuros o jugadas que compara la regla
};

// ---------- las cazadoras, que no cambian ----------
typedef ArbolG<120000, 1300> BusquedaDeEllas;
struct Cazadoras {
  int cuantas;
  bool con_regla;
  AManoG regla;
  RedG red;
  int piensan, piensan_ligeras;
  // quien: como en medirg.cpp. ligeras: lo mismo con otro número al final, o nullptr
  bool lee(const string& quien, const char* ligeras) {
    con_regla = !quien.rfind("regla:", 0);
    const size_t ultimo = quien.rfind(':');
    if (con_regla) {
      piensan = 0;
      sscanf(quien.c_str(), "regla:%f:%d:%d", &regla.peso_lejos, &regla.cuantas, &piensan);
      if (!piensan) return fprintf(stderr, "la regla, solo mirando la respuesta\n"), false;
    } else {
      FILE* f = fopen(quien.substr(2, ultimo - 2).c_str(), "rb");
      if (!f || !fread(&red, sizeof red, 1, f))
        return fprintf(stderr, "falta la red de las cazadoras\n"), false;
      fclose(f);
      piensan = atoi(quien.c_str() + ultimo + 1);
    }
    piensan_ligeras = piensan;
    if (ligeras) {
      const string otras = ligeras;
      piensan_ligeras = atoi(otras.c_str() + otras.rfind(':') + 1);
      if (otras.substr(0, otras.rfind(':')) != quien.substr(0, ultimo))
        return fprintf(stderr, "las ligeras no son las mismas cazadoras\n"), false;
    }
    return true;
  }
};
static Cazadoras ellas;
// Lo que necesita cada hilo
struct PorHilo {
  Busqueda arbol;
  BaseR base;
  BusquedaDeEllas arbol_de_ellas;
  BaseR base_de_ellas;
  TrazaR traza;
  RedG gradiente;
  Azar azar;
};
// Lo que un árbol pregunta en cada nodo a la red R: turnos que faltan y probabilidad de cada jugada
static float pregunta(const RedG& R, const Mundos& mapa, const EstadoG& s, TrazaR& traza,
                      const BaseR& base, float politica[MAX_CAZADORAS][7]) {
  float turnos = adelanteR(R, mapa.m, mapa.repartidos, ellas.cuantas, s, traza, &base);
  for (int i = 0; i < (s.tipo == 1 ? ellas.cuantas : 1); i++)
    Busqueda::a_probabilidades(traza.preferencia[i], politica[i],
                               mapa.m.n_vecinos[s.tipo == 1 ? s.cazadora[i] : s.presa]);
  return turnos;
}
// Mueven ellas en la partida, como en el examen
static void mueven_ellas(Partida& partida, const Mundos& mapa, PorHilo& hilo) {
  const MundoG& m = mapa.m;
  EstadoG& s = partida.s;
  if (ellas.con_regla) {
    const Regla regla{ellas.regla, mapa.con_bits};
    caza_mirando(regla, m, ellas.cuantas, s, partida.historia, partida.piensan);
    return;
  }
  BusquedaDeEllas& arbol = hilo.arbol_de_ellas;
  auto evaluador = [&](const EstadoG& s, float politica[MAX_CAZADORAS][7]) {
    return pregunta(ellas.red, mapa, s, hilo.traza, hilo.base_de_ellas, politica);
  };
  arbol.historia = &partida.historia;
  arbol.reinicia(s);
  for (int i = 0; i < partida.piensan; i++)
    if (arbol.simula(m, evaluador) < 0) break;
  int k = 0;
  for (int i = 0; i < ellas.cuantas; i++) {
    k = k >= 0 && arbol.a[k].h0 >= 0 && arbol.a[k].n > 1 ? arbol.mas_visitado(k) : -1;
    if (k >= 0) {
      s.cazadora[i] = arbol.a[k].cazadora[i];
      continue;
    }
    // hasta aquí no llegó la búsqueda: lo que prefiere la red
    const float* prob = arbol.politica[0][i];
    int mejor = 0;
    for (int j = 1; j < m.n_vecinos[s.cazadora[i]]; j++)
      if (prob[j] > prob[mejor]) mejor = j;
    s.cazadora[i] = m.vecinos[s.cazadora[i]][mejor];
  }
}

// ---------- cómo empieza una partida ----------
// Como las del examen: ellas al azar y la presa donde más turnos le quedan, según la regla
static void coloca_como_en_el_examen(const Mundos& mapa, EstadoG& s, Azar& azar) {
  const MundoG& m = mapa.m;
  for (int i = 0; i < ellas.cuantas; i++) s.cazadora[i] = azar.entero(m.N);
  s.tipo = 0;
  const Regla a_mano{AManoG(), mapa.con_bits};
  float mayor = -1;
  int empatadas = 0;
  for (int sitio = 0; sitio < m.N; sitio++) {
    EstadoG e = s;
    e.presa = sitio;
    float turnos = cazada(e, ellas.cuantas) ? -1 : a_mano.turnos(m, ellas.cuantas, e);
    if (turnos > mayor) {
      mayor = turnos;
      empatadas = 0;
    }
    if (turnos == mayor && azar.entero(++empatadas) == 0) s.presa = sitio;
  }
}
// O al azar, y a quien sea le toca: una de cada cuatro veces, ellas todas juntas; y una de cada
// cuatro, la presa cerca
static void coloca_al_azar(const MundoG& m, EstadoG& s, Azar& azar) {
  if (azar.entero(4) == 0) {
    int c = azar.entero(m.N);
    for (int i = 0; i < ellas.cuantas; i++)
      s.cazadora[i] = m.cerca[c][azar.entero(minimo(m.N, 30))];
  } else
    for (int i = 0; i < ellas.cuantas; i++) s.cazadora[i] = azar.entero(m.N);
  do
    s.presa =
        azar.entero(4) ? azar.entero(m.N) : m.cerca[s.cazadora[0]][azar.entero(minimo(m.N, 60))];
  while (cazada(s, ellas.cuantas));
  s.tipo = azar.entero(4);
}

int main(int argc, char** argv) {
  // ---------- opciones ----------
  if (argc < 5) {
    fprintf(stderr, "uso: ./entrena-presa salida jugadas entrada cazadoras [ritmo]\n");
    return 1;
  }
  const char* fichero_salida = argv[1];
  const double jugadas_pedidas = 1000 * atof(argv[2]);
  const char* fichero_entrada = argv[3];
  const float ritmo_inicial = argc > 5 ? atof(argv[5]) : 1e-3f;
  auto del_entorno = [](const char* nombre, double si_no) {
    return getenv(nombre) ? atof(getenv(nombre)) : si_no;
  };
  VEL = 3;
  const double MEJ = del_entorno("MEJ", 1), PLENA = del_entorno("PLENA", 1. / 3),
               PPOL = del_entorno("PPOL", 2.5);
  const int PASOSV = del_entorno("PASOSV", 20), SIMF = del_entorno("SIMF", 128),
            SIMR = del_entorno("SIMR", 32);
  const int ANCHO = del_entorno("ANCHO", 30), ALTO = del_entorno("ALTO", 18);
  const float FRIA = del_entorno("FRIA", .25);
  const double PARTE = getenv("LIGERAS") ? del_entorno("PARTE", .8) : 0;
  ellas.cuantas = del_entorno("K", 6);
  if (!ellas.lee(argv[4], PARTE > 0 ? getenv("LIGERAS") : nullptr)) return 1;
  const int n_hilos = omp_get_max_threads();

  // ---------- los pesos de los que parte ----------
  FILE* f = fopen(fichero_entrada, "rb");
  if (!f || !fread(&media, sizeof media, 1, f))
    return fprintf(stderr, "no se puede abrir %s\n", fichero_entrada), 1;
  fclose(f);
  red = media;

  // ---------- mapas, partidas y ejemplos ----------
  const int N_MAPAS = del_entorno("NM", 900), N_PARTIDAS = 256;
  vector<unique_ptr<Mundos>> mapas(N_MAPAS);
  vector<int> version(N_MAPAS, 0);  // sube cada vez que un mapa se cambia por otro
  vector<int> en_uso(N_MAPAS, 0);
  Ejemplos ejemplos;
  vector<unique_ptr<Partida>> en_juego(N_PARTIDAS);
  for (auto& partida : en_juego) partida = make_unique<Partida>();
  mt19937 generador(getenv("SEMILLA") ? atoi(getenv("SEMILLA")) : 1);
  vector<unique_ptr<PorHilo>> hilos(n_hilos);
  vector<RedG*> gradientes;
  for (int i = 0; i < n_hilos; i++) {
    hilos[i] = make_unique<PorHilo>();
    PorHilo& hilo = *hilos[i];
    hilo.arbol.conjuntas = hilo.arbol_de_ellas.conjuntas = false;
    hilo.arbol.reloj = hilo.arbol_de_ellas.reloj = LARGO;
    hilo.arbol.n_cazadoras = hilo.arbol_de_ellas.n_cazadoras = ellas.cuantas;
    hilo.arbol.preve = getenv("PREVE");
    hilo.azar.estado = generador() * 7919ull + i + 1;
    for (int k = 0; k < 20; k++) hilo.azar.crudo();
    gradientes.push_back(&hilo.gradiente);
  }
  auto mapa_nuevo = [&](Mundos& mapa, Azar& azar) {
    generaG(mapa.m, azar, ANCHO, ALTO);
    reparto(mapa.m, mapa.repartidos);
    mapa.con_bits = MapaBits::cabe(ANCHO, ALTO) ? &mapa.bits : nullptr;
    if (mapa.con_bits) mapa.bits.prepara(mapa.m);
  };
#pragma omp parallel for schedule(dynamic, 8)
  for (int i = 0; i < N_MAPAS; i++) {
    mapas[i] = make_unique<Mundos>();
    mapa_nuevo(*mapas[i], hilos[omp_get_thread_num()]->azar);
  }
  int siguiente_mapa = 0;

  // ---------- las cuentas ----------
  long paso = 0;
  double partidas = 0, jugadas = 0;
  auto empieza = chrono::steady_clock::now();
  auto cronometro = [&] {
    return chrono::duration<double>(chrono::steady_clock::now() - empieza).count();
  };
  double segundos_jugando = 0, segundos_aprendiendo = 0, segundos_ellas = 0, ultimo_registro = 0;
  // De las partidas que empiezan como las del examen y duran hasta 600 turnos, desde el último
  // registro: turnos que duran, cuántas son y cuántas acaban en caza
  double suma_turnos = 0, partidas_largas = 0, cazas = 0;
  // Y cuánto acierta lo que harán ellas: la jugada de cada una que más probable ve
  double previstas = 0, por_prever = 0;
  Perdida suma_perdida;
  long pasos_registro = 0;
  const char* fotos = getenv("FOTOS");
  const double cada = 1000 * del_entorno("CADA", 200);
  double siguiente_foto = cada;

  while (jugadas < jugadas_pedidas || ejemplos.cuantos < 15000) {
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
      mapa_nuevo(*mapas[cambian[i]], hilos[omp_get_thread_num()]->azar);
    vector<vector<Pos>> nuevos(n_hilos);
    double n_jugadas = 0, n_partidas = 0, ellas_ahora = 0;
#pragma omp parallel for schedule(dynamic, 1) reduction(+ : n_jugadas, n_partidas, ellas_ahora)
    for (int j = 0; j < N_PARTIDAS; j++) {
      const int numero_hilo = omp_get_thread_num();
      PorHilo& hilo = *hilos[numero_hilo];
      Partida& partida = *en_juego[j];
      Busqueda& arbol = hilo.arbol;
      Azar& azar = hilo.azar;
      auto prepara = [&] {
        const MundoG& m = mapas[partida.mapa]->m;
        preparaR(media, m, ellas.cuantas, hilo.base);
        if (!ellas.con_regla) preparaR(ellas.red, m, ellas.cuantas, hilo.base_de_ellas);
      };
      if (partida.viva) prepara();
      for (int movimiento = 0; movimiento < 16; movimiento++) {
        // ---- una partida nueva ----
        if (!partida.viva) {
          partida.mapa = azar.entero(N_MAPAS);
          partida.turnos = 0;
          partida.tope = azar.entero(2) ? 150 : 600;
          partida.jugado.clear();
          partida.viva = true;
          partida.piensan =
              jugadas < PARTE * jugadas_pedidas ? ellas.piensan_ligeras : ellas.piensan;
          partida.como_examen = azar.entero(2);
          if (partida.como_examen)
            coloca_como_en_el_examen(*mapas[partida.mapa], partida.s, azar);
          else
            coloca_al_azar(mapas[partida.mapa]->m, partida.s, azar);
          prepara();
          partida.historia.limpia();
          partida.historia.mete(partida.s, ellas.cuantas);
        }
        const Mundos& mapa = *mapas[partida.mapa];
        const MundoG& m = mapa.m;
        n_jugadas++;
        partida.jugado.emplace_back();
        Pos& ejemplo = partida.jugado.back();
        ejemplo.mapa = partida.mapa;
        ejemplo.version = version[partida.mapa];
        ejemplo.s = partida.s;
        ejemplo.exploro = false;
        if (partida.s.tipo == 1) {
          // ---- mueven ellas, y se apunta lo que han hecho, para aprender a preverlo ----
          double antes = cronometro();
          mueven_ellas(partida, mapa, hilo);
          ellas_ahora += cronometro() - antes;
          ejemplo.queda = 0;
          for (int i = 0; i < ellas.cuantas; i++) {
            const int desde = ejemplo.s.cazadora[i];
            for (int jugada = 0; jugada < 7; jugada++)
              ejemplo.politica[i * 7 + jugada] =
                  jugada < m.n_vecinos[desde] && m.vecinos[desde][jugada] == partida.s.cazadora[i];
            ejemplo.confianza[i] = 1;
          }
        } else {
          // ---- la presa imagina ----
          auto evaluador = [&](const EstadoG& s, float politica[MAX_CAZADORAS][7]) {
            return pregunta(media, mapa, s, hilo.traza, hilo.base, politica);
          };
          arbol.reinicia(partida.s);
          arbol.simula(m, evaluador);
          float de_la_red[MAX_CAZADORAS][7];  // su política, antes de mezclarla con el ruido
          memcpy(de_la_red, arbol.politica[arbol.a[0].ev], sizeof de_la_red);
          const bool a_fondo = azar.uniforme() < PLENA;
          if (a_fondo) arbol.ruido(m, azar, .25f);
          for (int i = 1; i < (a_fondo ? SIMF : SIMR); i++)
            if (arbol.simula(m, evaluador) < 0) break;
          arbol.politica_mejorada(ejemplo.politica, ejemplo.confianza, de_la_red, MEJ);
          if (!a_fondo)
            for (float& x : ejemplo.confianza) x = 0;
          ejemplo.queda = arbol.valor_mejor_jugada();
          // ---- y mueve, al azar según las visitas ----
          const int desde = partida.s.presa;
          int k = 0;
          int elegida = sortea_jugada(arbol, k, de_la_red[0], m.n_vecinos[desde],
                                      partida.turnos < 12 ? 1.f : FRIA, 64, azar, ejemplo.exploro);
          partida.s.presa = m.vecinos[desde][elegida];
        }
        // ---- el turno siguiente ----
        if (partida.s.tipo != 1) partida.turnos++;
        partida.s.tipo = tipo_siguiente(partida.s.tipo);
        partida.historia.mete(partida.s, ellas.cuantas);
        // ---- si se acaba, cuánto quedaba en cada situación ----
        const bool con_caza = cazada(partida.s, ellas.cuantas);
        if (con_caza || partida.turnos >= partida.tope) {
          cuanto_quedaba(partida.jugado, con_caza, false, arbol);
          nuevos[numero_hilo].insert(nuevos[numero_hilo].end(), partida.jugado.rbegin(),
                                     partida.jugado.rend());
          n_partidas++;
          if (partida.tope > 150 && partida.como_examen)
#pragma omp critical
          {
            cazas += con_caza;
            suma_turnos += partida.turnos;
            partidas_largas++;
          }
          partida.viva = false;
        }
      }
    }
    for (auto& de_un_hilo : nuevos)
      for (auto& ejemplo : de_un_hilo) ejemplos.mete(ejemplo);
    partidas += n_partidas;
    jugadas += n_jugadas;
    segundos_ellas += ellas_ahora / n_hilos;
    segundos_jugando += cronometro() - empieza_a_jugar;
    double empieza_a_aprender = cronometro();
    if (ejemplos.cuantos < 15000) continue;

    // ---------- aprender ----------
    const int LOTE = 1024;
    for (int vez = 0; vez < PASOSV; vez++) {
      const vector<int> elegidos = ejemplos.sortea(LOTE, jugadas, version, generador);
      double perdida_valor = 0, perdida_politica = 0, entropia = 0, aciertos = 0, preguntas = 0;
#pragma omp parallel reduction(+ : perdida_valor, perdida_politica, entropia, aciertos, preguntas)
      {
        PorHilo& hilo = *hilos[omp_get_thread_num()];
        memset(&hilo.gradiente, 0, sizeof(RedG));
#pragma omp for schedule(dynamic, 16)
        for (int i = 0; i < LOTE; i++) {
          if (elegidos[i] < 0) continue;
          Perdida perdida;
          const Pos& ejemplo = ejemplos.todos[elegidos[i]];
          const Mundos& mapa = *mapas[ejemplo.mapa];
          aprendeR(red, mapa.m, mapa.repartidos, ellas.cuantas, ejemplo.s, ejemplo.politica,
                   ejemplo.confianza, ejemplo.queda, .3f / LOTE,
                   PPOL * (ejemplo.s.tipo == 1 ? 2.f / ellas.cuantas : 1.f) / LOTE, hilo.traza,
                   hilo.gradiente, perdida);
          if (ejemplo.s.tipo == 1)
            for (int k = 0; k < ellas.cuantas; k++) {
              const float* preferencia = hilo.traza.preferencia[k];
              int mejor = 0;
              for (int jugada = 1; jugada < mapa.m.n_vecinos[ejemplo.s.cazadora[k]]; jugada++)
                if (preferencia[jugada] > preferencia[mejor]) mejor = jugada;
              aciertos += ejemplo.politica[k * 7 + mejor] > .5f;
              preguntas++;
            }
          perdida_valor += perdida.valor;
          perdida_politica += perdida.politica;
          entropia += perdida.entropia;
        }
      }
      previstas += aciertos;
      por_prever += preguntas;
      suma_perdida.valor += perdida_valor / LOTE;
      suma_perdida.politica += perdida_politica / LOTE;
      suma_perdida.entropia += entropia / LOTE;
      pasos_registro++;
      paso++;
      float ritmo = ritmo_del_paso(ritmo_inicial, paso, jugadas / jugadas_pedidas);
      if (!da_un_paso(gradientes, paso, ritmo)) return 1;
    }
    segundos_aprendiendo += cronometro() - empieza_a_aprender;

    // ---------- guardar y contar cómo va ----------
    auto guarda = [&](const string& nombre) {
      const string provisional = nombre + ".tmp";
      FILE* f = fopen(provisional.c_str(), "wb");
      if (!f) exit(1);
      fwrite(&media, sizeof media, 1, f);
      fclose(f);
      rename(provisional.c_str(), nombre.c_str());
    };
    if (fotos && jugadas >= siguiente_foto) {
      guarda(string(fotos) + "-" + to_string(lround(siguiente_foto / 1000)) + ".bin");
      siguiente_foto += cada;
    }
    const bool se_acaba = jugadas >= jugadas_pedidas;
    if (cronometro() - ultimo_registro > 60 || se_acaba) {
      const double segundos = segundos_jugando + segundos_aprendiendo;
      printf("%.1fm paso %ld part %.0f jug %.0fk | ", cronometro() / 60, paso, partidas,
             jugadas / 1e3);
      printf("v %.3f p %.3f (e %.3f) ", suma_perdida.valor / pasos_registro,
             suma_perdida.politica / pasos_registro, suma_perdida.entropia / pasos_registro);
      printf("preve %.3f | jugar %.0f%%, ellas %.0f%% | ", previstas / max(1., por_prever),
             100 * segundos_jugando / segundos, 100 * segundos_ellas / segundos);
      printf("la cazan %.0f/%.0f, %.0f turnos\n", cazas, partidas_largas,
             suma_turnos / max(1., partidas_largas));
      fflush(stdout);
      suma_perdida = Perdida();
      pasos_registro = 0;
      suma_turnos = partidas_largas = cazas = previstas = por_prever = 0;
      ultimo_registro = cronometro();
    }
    if (se_acaba) guarda(fichero_salida);
  }
}
