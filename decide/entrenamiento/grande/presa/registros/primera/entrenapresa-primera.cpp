// Entrena a una presa para que se escape de unas cazadoras que no cambian. Es la red de los mundos
// grandes (redg.h) y sigue desde unos pesos ya entrenados, pero aquí solo juega ella: a las
// cazadoras las mueve otro programa, el mismo del examen y con todos sus futuros, que no aprende.
//   VEL=3 ./entrenapresa salida jugadas entrada cazadoras [ritmo]
//   salida: donde guarda la red; solo la media móvil, la que juega
//   jugadas: las que practica, en miles, contando las de la presa y las de ellas. El reloj son las
//   jugadas y no los minutos: así dos presas practican lo mismo aunque sus cazadoras piensen más o
//   menos deprisa
//   entrada: la red de la que parte
//   cazadoras: g:pesos.bin:futuros o regla:lejos:cuantas:mira, como en medirg.cpp
//   ritmo: el de aprendizaje (1e-3)
// Variables de entorno, todas opcionales; entre paréntesis, lo que vale si no se dice:
//   SEMILLA   la del azar con el que se empieza (1)
//   SIMF      futuros de la presa cuando busca a fondo (256)
//   SIMR      y cuando va deprisa (96)
//   PLENA     en qué parte de las jugadas busca a fondo (la mitad). Solo de esas aprende a qué jugar
//   MEJ       fuerza de la política mejorada (1); ver arbolg.h
//   PPOL      lo que pesa la política en la pérdida (2,5); el valor pesa 0,3
//   PASOSV    pasos de aprender en cada vuelta (20)
//   BUSCA     en su árbol, a las cazadoras no las prevé: busca lo que más les conviene
//   ANCHO, ALTO, K   el mundo del examen: 30, 18 y 6
//   NM        mundos distintos a la vez (900)
//   FOTOS     principio del nombre con el que guarda la red cada CADA miles de jugadas (200)
//
// Cada vuelta: 256 partidas avanzan 16 movimientos; cada situación se guarda como ejemplo, y la red
// aprende de ejemplos recientes al azar. De las suyas aprende a qué jugar (lo que dice su árbol) y
// cuánto le queda; de las de ellas, qué han hecho de verdad, para preverlo, y cuánto le queda.
#define ENTRENA
#include "arbolg.h"
#include "mundosg.h"
#include "mira.h"
#include "rapida.h"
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
static RedG red, momento_1, momento_2, media, congelada;
typedef ArbolG<40000, 1200> Busqueda;
typedef ArbolG<120000, 1300> BusquedaDeEllas;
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
  MapaBits bits;
};
int main(int argc, char** argv) {
  // ---------- opciones ----------
  const char* fichero_salida = argv[1];
  const double jugadas_pedidas = 1000 * atof(argv[2]);
  const char* fichero_entrada = argv[3];
  const string quien = argv[4];
  float ritmo_inicial = argc > 5 ? atof(argv[5]) : 1e-3f;
  auto del_entorno = [](const char* nombre, double si_no) {
    return getenv(nombre) ? atof(getenv(nombre)) : si_no;
  };
  VEL = 3;
  const double MEJ = del_entorno("MEJ", 1), PLENA = del_entorno("PLENA", .5),
               PPOL = del_entorno("PPOL", 2.5);
  const int PASOSV = del_entorno("PASOSV", 20), SIMF = del_entorno("SIMF", 256),
            SIMR = del_entorno("SIMR", 96);
  const int ANCHO = del_entorno("ANCHO", 30), ALTO = del_entorno("ALTO", 18);
  const int n_cazadoras = del_entorno("K", 6);
  const bool PREVE = !getenv("BUSCA");
  // ---------- las cazadoras, que no cambian ----------
  AManoG regla_de_ellas;
  int cuantas_mira = 0, futuros_de_ellas = 0;
  const bool con_regla = !quien.rfind("regla:", 0);
  if (con_regla) {
    sscanf(quien.c_str(), "regla:%f:%d:%d", &regla_de_ellas.peso_lejos, &regla_de_ellas.cuantas,
           &cuantas_mira);
    if (!cuantas_mira || ANCHO > 32 || ALTO > 32)
      return fprintf(stderr, "la regla, solo mirando la respuesta y hasta 32 por 32\n"), 1;
  } else {
    size_t ultimo = quien.rfind(':');
    FILE* f = fopen(quien.substr(2, ultimo - 2).c_str(), "rb");
    if (!f || !fread(&congelada, sizeof congelada, 1, f))
      return fprintf(stderr, "falta la red de las cazadoras\n"), 1;
    fclose(f);
    futuros_de_ellas = atoi(quien.c_str() + ultimo + 1);
  }
  int n_hilos = omp_get_max_threads();

  // ---------- los pesos de los que parte ----------
  mt19937 generador(getenv("SEMILLA") ? atoi(getenv("SEMILLA")) : 1);
  float *pesos = (float*)&red, *m1 = (float*)&momento_1, *m2 = (float*)&momento_2,
        *pesos_media = (float*)&media;
  long paso = 0;
  double partidas = 0, jugadas = 0, evaluaciones = 0;
  {
    FILE* f = fopen(fichero_entrada, "rb");
    if (!f || !fread(&media, sizeof media, 1, f))
      return fprintf(stderr, "no se puede abrir %s\n", fichero_entrada), 1;
    fclose(f);
    red = media;
  }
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
    bool viva = false, como_examen;
  };
  vector<unique_ptr<Partida>> en_juego(N_PARTIDAS);
  for (auto& partida : en_juego) partida = make_unique<Partida>();
  // lo que necesita cada hilo
  vector<Busqueda*> arboles(n_hilos);
  vector<BaseR*> bases(n_hilos);
  vector<BusquedaDeEllas*> arboles_de_ellas(n_hilos);
  vector<BaseR*> bases_de_ellas(n_hilos);
  vector<TrazaR*> trazas(n_hilos);
  vector<RedG*> gradientes(n_hilos);
  vector<Azar> azares(n_hilos);
  for (int i = 0; i < n_hilos; i++) {
    arboles[i] = new Busqueda;
    arboles[i]->conjuntas = false;
    arboles[i]->reloj = LARGO;
    arboles[i]->preve = PREVE;
    arboles[i]->n_cazadoras = n_cazadoras;
    arboles_de_ellas[i] = new BusquedaDeEllas;
    arboles_de_ellas[i]->conjuntas = false;
    arboles_de_ellas[i]->reloj = LARGO;
    arboles_de_ellas[i]->n_cazadoras = n_cazadoras;
    bases_de_ellas[i] = (BaseR*)aligned_alloc(64, sizeof(BaseR));
    bases[i] = (BaseR*)aligned_alloc(64, sizeof(BaseR));
    trazas[i] = (TrazaR*)aligned_alloc(64, (sizeof(TrazaR) + 63) / 64 * 64);
    gradientes[i] = (RedG*)aligned_alloc(64, sizeof(RedG));
    azares[i].estado = generador() * 7919ull + i + 1;
    for (int k = 0; k < 20; k++) azares[i].crudo();
  }

  // ---------- el reloj ----------
  auto empieza = chrono::steady_clock::now();
  auto cronometro = [&] {
    return chrono::duration<double>(chrono::steady_clock::now() - empieza).count();
  };

  auto mapa_nuevo = [&](Mundos& mapa, Azar& azar) {
    generaG(mapa.m, azar, ANCHO, ALTO);
    reparto(mapa.m, mapa.repartidos);
    mapa.bits.prepara(mapa.m);
  };
#pragma omp parallel for schedule(dynamic, 8)
  for (int i = 0; i < N_MAPAS; i++) {
    mapas[i] = make_unique<Mundos>();
    mapa_nuevo(*mapas[i], azares[omp_get_thread_num()]);
  }
  int siguiente_mapa = 0;

  // ---------- las cuentas ----------
  double segundos_jugando = 0, segundos_aprendiendo = 0, ultimo_registro = 0, segundos_ellas = 0;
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

  while (jugadas < jugadas_pedidas || n_ejemplos < 15000) {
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
    double n_jugadas = 0, n_partidas = 0, n_evaluaciones = 0, ellas_ahora = 0;
#pragma omp parallel for schedule(dynamic, 1) reduction(+ : n_jugadas, n_partidas, n_evaluaciones, ellas_ahora)
    for (int j = 0; j < N_PARTIDAS; j++) {
      int hilo = omp_get_thread_num();
      Partida& partida = *en_juego[j];
      Azar& azar = azares[hilo];
      Busqueda& arbol = *arboles[hilo];
      TrazaR& traza = *trazas[hilo];
      BaseR& base = *bases[hilo];
      BusquedaDeEllas& arbol_de_ellas = *arboles_de_ellas[hilo];
      BaseR& base_de_ellas = *bases_de_ellas[hilo];
      auto prepara = [&] {
        preparaR(media, mapas[partida.mapa]->m, n_cazadoras, base);
        if (!con_regla) preparaR(congelada, mapas[partida.mapa]->m, n_cazadoras, base_de_ellas);
      };
      if (partida.viva) prepara();
      for (int movimiento = 0; movimiento < 16; movimiento++) {
        // ---- una partida nueva ----
        if (!partida.viva) {
          partida.mapa = azar.entero(N_MAPAS);
          const MundoG& m = mapas[partida.mapa]->m;
          partida.turnos = 0;
          partida.tope = azar.entero(2) ? 150 : 600;
          partida.jugado.clear();
          partida.viva = true;
          partida.como_examen = azar.entero(2);
          if (partida.como_examen) {
            // la mitad, como en el examen: ellas al azar y la presa donde más turnos le quedan,
            // según la regla
            for (int i = 0; i < n_cazadoras; i++) partida.s.cazadora[i] = azar.entero(m.N);
            partida.s.tipo = 0;
            AManoRapida a_mano;
            a_mano.bits = &mapas[partida.mapa]->bits;
            float mayor = -1;
            int empatadas = 0;
            for (int p = 0; p < m.N; p++) {
              EstadoG e = partida.s;
              e.presa = p;
              float turnos = cazada(e, n_cazadoras) ? -1 : a_mano.turnos(m, n_cazadoras, e);
              if (turnos > mayor) {
                mayor = turnos;
                empatadas = 0;
              }
              if (turnos == mayor && azar.entero(++empatadas) == 0) partida.s.presa = p;
            }
          } else {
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
          }
          prepara();
          partida.historia.limpia();
          partida.historia.mete(partida.s, n_cazadoras);
        }
        const MundoG& m = mapas[partida.mapa]->m;
        const Reparto& repartidos = mapas[partida.mapa]->repartidos;
        // ---- mueven ellas, como en el examen ----
        if (partida.s.tipo == 1) {
          Pos ejemplo;
          ejemplo.mapa = partida.mapa;
          ejemplo.version = version[partida.mapa];
          ejemplo.s = partida.s;
          ejemplo.queda = 0;
          ejemplo.exploro = false;
          double antes = cronometro();
          EstadoG& s = partida.s;
          if (con_regla) {
            AManoRapida valor;
            (AManoG&)valor = regla_de_ellas;
            valor.bits = &mapas[partida.mapa]->bits;
            caza_mirando(valor, m, n_cazadoras, s, partida.historia, cuantas_mira);
          } else {
            auto evaluador = [&](const EstadoG& s, float politica[MAX_CAZADORAS][7]) {
              int cuerpos = s.tipo == 1 ? n_cazadoras : 1;
              float turnos =
                  adelanteR(congelada, m, repartidos, n_cazadoras, s, traza, &base_de_ellas);
              for (int i = 0; i < cuerpos; i++)
                Busqueda::a_probabilidades(traza.preferencia[i], politica[i],
                                           m.n_vecinos[cuerpos > 1 ? s.cazadora[i] : s.presa]);
              return turnos;
            };
            arbol_de_ellas.historia = &partida.historia;
            arbol_de_ellas.reinicia(s);
            for (int i = 0; i < futuros_de_ellas; i++)
              if (arbol_de_ellas.simula(m, evaluador) < 0) break;
            int k = 0;
            for (int i = 0; i < n_cazadoras; i++) {
              const auto& a = arbol_de_ellas.a;
              int hijo = k >= 0 && a[k].h0 >= 0 && a[k].n > 1 ? arbol_de_ellas.mas_visitado(k) : -1;
              if (hijo < 0) {
                int mejor = 0;
                float* prob = arbol_de_ellas.politica[0][i];
                for (int j = 1; j < m.n_vecinos[s.cazadora[i]]; j++)
                  if (prob[j] > prob[mejor]) mejor = j;
                s.cazadora[i] = m.vecinos[s.cazadora[i]][mejor];
                k = -1;
                continue;
              }
              k = hijo;
              s.cazadora[i] = a[hijo].cazadora[i];
            }
          }
          ellas_ahora += cronometro() - antes;
          // lo que han hecho, para aprender a preverlo
          for (int i = 0; i < n_cazadoras; i++) {
            int desde = ejemplo.s.cazadora[i];
            for (int j = 0; j < 7; j++)
              ejemplo.politica[i * 7 + j] =
                  j < m.n_vecinos[desde] && m.vecinos[desde][j] == s.cazadora[i];
            ejemplo.confianza[i] = 1;
          }
          partida.jugado.push_back(ejemplo);
          n_jugadas++;
        } else {
        // ---- imaginar ----
        auto evaluador = [&](const EstadoG& s, float politica[MAX_CAZADORAS][7]) {
          n_evaluaciones++;
          float turnos = adelanteR(media, m, repartidos, n_cazadoras, s, traza, &base);
          for (int i = 0; i < (s.tipo == 1 ? n_cazadoras : 1); i++)
            Busqueda::a_probabilidades(traza.preferencia[i], politica[i],
                                       m.n_vecinos[s.tipo == 1 ? s.cazadora[i] : s.presa]);
          return turnos;
        };
        arbol.reinicia(partida.s);
        arbol.simula(m, evaluador);
        float de_la_red[MAX_CAZADORAS][7];  // su política, antes de mezclarla con el ruido
        memcpy(de_la_red, arbol.politica[arbol.a[0].ev], sizeof de_la_red);
        // solo aprende a qué jugar de las veces que busca a fondo
        const bool a_fondo = azar.uniforme() < PLENA;
        if (a_fondo)
          arbol.ruido(m, azar, .25f);
        int cuantos = a_fondo ? SIMF : SIMR;
        for (int i = 1; i < cuantos; i++)
          if (arbol.simula(m, evaluador) < 0) break;
        // ---- apuntar el ejemplo ----
        Pos ejemplo;
        ejemplo.mapa = partida.mapa;
        ejemplo.version = version[partida.mapa];
        ejemplo.s = partida.s;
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
          {
            const int i = 0;
            int desde = partida.s.presa, elegida = -1;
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
            partida.s.presa = m.vecinos[desde][elegida];
          }
        }
        // ---- el turno siguiente ----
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
            if (este.s.tipo == 1)
              ;  // de cómo acabó desde ahí, tal cual
            else if (este.exploro && !(con_caza && i == (int)partida.jugado.size() - 1))
              valor = este.queda;
            else
              valor = .9f * valor + .1f * este.queda;
            este.queda = arbol.turnos_de_valor(valor);
            nuevos[hilo].push_back(este);
          }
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
      for (auto& ejemplo : de_un_hilo) {
        ejemplos[siguiente_ejemplo] = ejemplo;
        siguiente_ejemplo = (siguiente_ejemplo + 1) % MAX_EJEMPLOS;
        n_ejemplos = min(n_ejemplos + 1, (size_t)MAX_EJEMPLOS);
      }
    partidas += n_partidas;
    jugadas += n_jugadas;
    evaluaciones += n_evaluaciones;
    segundos_ellas += ellas_ahora / n_hilos;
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
      double perdida_valor = 0, perdida_politica = 0, entropia = 0, aciertos = 0, preguntas = 0;
#pragma omp parallel reduction(+ : perdida_valor, perdida_politica, entropia, aciertos, preguntas)
      {
        int hilo = omp_get_thread_num();
        memset(gradientes[hilo], 0, sizeof(RedG));
#pragma omp for schedule(dynamic, 16)
        for (int i = 0; i < LOTE; i++) {
          if (elegidos[i] < 0) continue;
          Perdida perdida;
          const Pos& ejemplo = ejemplos[elegidos[i]];
          const Mundos& mapa = *mapas[ejemplo.mapa];
          aprendeR(red, mapa.m, mapa.repartidos, n_cazadoras, ejemplo.s, ejemplo.politica,
                   ejemplo.confianza, ejemplo.queda, .3f / LOTE,
                   PPOL * (ejemplo.s.tipo == 1 ? 2.f / n_cazadoras : 1.f) / LOTE,
                   *trazas[hilo], *gradientes[hilo], perdida);
          if (ejemplo.s.tipo == 1)
            for (int k = 0; k < n_cazadoras; k++) {
              const float* preferencia = trazas[hilo]->preferencia[k];
              int mejor = 0;
              for (int j = 1; j < mapa.m.n_vecinos[ejemplo.s.cazadora[k]]; j++)
                if (preferencia[j] > preferencia[mejor]) mejor = j;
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
      // el ritmo sube en los 300 primeros pasos y luego baja, en forma de coseno, hasta el 6%
      float ritmo = ritmo_inicial * min(1., paso / 300.) *
                    (.06 + .94 * .5 * (1 + cos(3.14159 * min(1., jugadas / jugadas_pedidas))));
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
    auto guarda = [&](const char* nombre) {
      char provisional[300];
      snprintf(provisional, 300, "%s.tmp", nombre);
      FILE* f = fopen(provisional, "wb");
      if (!f) exit(1);
      fwrite(&media, sizeof red, 1, f);
      fclose(f);
      rename(provisional, nombre);
    };
    if (fotos && jugadas >= siguiente_foto) {
      char nombre[300];
      snprintf(nombre, 300, "%s-%.0f.bin", fotos, siguiente_foto / 1000);
      guarda(nombre);
      siguiente_foto += cada;
    }
    if (cronometro() - ultimo_registro > 60 || jugadas >= jugadas_pedidas) {
      printf(
          "%.1fm paso %ld part %.0f jug %.0fk | v %.3f p %.3f (e %.3f) preve %.3f | jugar %.0f%%, "
          "ellas %.0f%% | la cazan %.0f/%.0f, %.0f turnos\n",
          cronometro() / 60, paso, partidas, jugadas / 1e3, suma_perdida.valor / pasos_registro,
          suma_perdida.politica / pasos_registro, suma_perdida.entropia / pasos_registro,
          previstas / max(1., por_prever),
          100 * segundos_jugando / (segundos_jugando + segundos_aprendiendo),
          100 * segundos_ellas / (segundos_jugando + segundos_aprendiendo), cazas, partidas_largas,
          suma_turnos / max(1., partidas_largas));
      fflush(stdout);
      suma_perdida = Perdida();
      pasos_registro = 0;
      suma_turnos = partidas_largas = cazas = previstas = por_prever = 0;
      ultimo_registro = cronometro();
    }
    if (jugadas >= jugadas_pedidas) guarda(fichero_salida);
  }
}
