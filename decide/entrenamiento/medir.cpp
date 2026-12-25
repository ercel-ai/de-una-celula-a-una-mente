// El examen, partida a partida. Resuelve cada mundo entero y juega contra la presa perfecta con
// cada configuración. Escribe en la carpeta cuatro ficheros que empiezan por la semilla.
//   ./medir carpeta mundos partidas semilla config...
// Configuraciones:
//   pesos.bin:futuros[:repite]
//       la red y la búsqueda. Con 0 futuros, sin búsqueda: cada cuerpo elige por su cuenta.
//       repite: sin la regla de no volver a una situación ya vista
//   directas
//       sin red: los tres van por el camino más corto a por la presa
//   mano:futuros[:libres:lejos[:reparto]]
//       sin red: la misma búsqueda con un valor escrito a mano (mano.h). Con 0 futuros compara
//       todas las jugadas de las tres a un solo movimiento. Con reparto, la regla pone también las
//       preferencias; cuanto menor, más se fía de ellas
//   mano2[:libres:lejos]
//       sin red ni búsqueda: lo mismo a un movimiento, contando con la mejor respuesta de la presa
//   mira:lejos:cuantas:jugadas
//       sin red ni búsqueda: la regla de los mundos grandes (grande/mira.h). De las 'jugadas' que
//       mejor dejan las cosas, la que menos deja tras la respuesta de la presa y la contestación
//       de ellas. Suma lo lejos que están las 'cuantas' más cercanas
//   uno:pesos.bin
//       la red, a un solo movimiento, igual que mano:0
//   prefiere:pesos.bin:futuros[:libres:lejos]
//       la búsqueda con las preferencias de la red y el valor escrito a mano
//   valora:pesos.bin:futuros[:libres:lejos:reparto]
//       la búsqueda con el valor de la red y sin sus preferencias: todas las jugadas iguales o,
//       con reparto, las de la regla
// Mismo orden de azar que examen.cpp: con pesos.bin:1200 tienen que salir las mismas partidas.
#include "arbol.h"
#include "exacto2.h"
#include "grande/mira.h"
#include "mano.h"
#include <bitset>
#include <cmath>
#include <map>
#include <memory>
#include <string>
#include <sys/stat.h>
#include "mundos.h"
typedef Arbol<120000, 20000> Busqueda;
constexpr int MAX_SITIOS_EXAMEN = 158;  // los mundos con más quedan fuera
constexpr int LIMITE = 300;             // turnos: un minuto
// Quién juega: ver arriba
struct Config {
  std::string nombre;  // tal como se escribió en la orden
  const Red* red = nullptr;
  int futuros = 0;
  bool repite = false, mano = false;  // mano: no hay red
  // sin búsqueda, comparando las jugadas de las tres. uno: por cómo quedan las cosas; dos:
  // contando además con la respuesta de la presa
  bool uno = false, dos = false;
  int mira = 0;       // cuántas jugadas compara la regla de los mundos grandes; 0, no es ella
  AManoG regla_mira;  // sus pesos
  bool prefiere = false, valora = false;  // de la red, solo las preferencias o solo el valor
  float reparto = 0;  // las preferencias, de la regla a mano; 0: todas las jugadas empiezan iguales
  AMano valor;
};
struct Partida {
  int turnos = 0, minimo = 0;  // los que tarda (0, no la caza) y los de unas cazadoras perfectas
  std::string traza;           // las cuatro celdas en cada momento: «c1.c2.c3.presa c1.c2...»
};
// Una situación al azar: los turnos que calcula que faltan y los que faltan con juego perfecto
struct Suelta {
  float calcula;
  int real;
};

// Con dos cuerpos: desde qué sitios se escapa siempre. Análisis hacia atrás, como exacto2.h pero
// con dos
struct Dos {
  typedef std::bitset<256> Sitios;
  int N;
  // [a * N + b]: sitios donde está perdida la presa si le toca mover. L0: después mueven ellos;
  // L2: después descansan
  vector<Sitios> L0, L2;
  double escapa = 0;  // en qué parte de las situaciones de L0 se escapa
  Dos(const Mundo& m) : N(m.N), L0(N * N), L2(N * N) {
    for (int a = 0; a < N; a++)
      for (int b = 0; b < N; b++) {
        L0[a * N + b][a] = L0[a * N + b][b] = 1;
        L2[a * N + b] = L0[a * N + b];
      }
    for (bool cambia = true; cambia;) {
      cambia = false;
      vector<Sitios> L0_nueva = L0, L2_nueva = L2;
#pragma omp parallel for reduction(| : cambia)
      for (int a = 0; a < N; a++)
        for (int b = 0; b < N; b++) {
          Sitios alguna;  // perdidos si mueven ellos: en alguna de sus jugadas la presa pierde
          for (int i = 0; i < m.n_vecinos[a]; i++)
            for (int j = 0; j < m.n_vecinos[b]; j++)
              alguna |= L2[m.vecinos[a][i] * N + m.vecinos[b][j]];
          int k = a * N + b;
          for (int p = 0; p < N; p++) {
            bool pierde_0 = true, pierde_2 = true;
            for (int i = 0; i < m.n_vecinos[p]; i++) {
              pierde_0 &= alguna[m.vecinos[p][i]];
              pierde_2 &= L0[k][m.vecinos[p][i]];
            }
            if (pierde_0 && !L0[k][p]) {
              L0_nueva[k][p] = 1;
              cambia = true;
            }
            if (pierde_2 && !L2[k][p]) {
              L2_nueva[k][p] = 1;
              cambia = true;
            }
          }
        }
      L0.swap(L0_nueva);
      L2.swap(L2_nueva);
    }
    double perdidas = 0;
    for (auto& sitios : L0) perdidas += sitios.count();
    escapa = 1 - perdidas / ((double)N * N * N);
  }
};

// La misma situación, para grande/
static EstadoG a_grande(const Estado& s) {
  EstadoG e = {};
  for (int k = 0; k < 3; k++) e.cazadora[k] = s.cazadora[k];
  e.presa = s.presa;
  e.tipo = s.tipo;
  return e;
}

int main(int argc, char** argv) {
  std::string carpeta = argv[1];
  int n_mundos = atoi(argv[2]), n_partidas = atoi(argv[3]), semilla = atoi(argv[4]);

  // ---------- las configuraciones ----------
  vector<Config> configs;
  std::map<std::string, Red*> redes;  // por fichero, para no leer dos veces la misma
  for (int i = 5; i < argc; i++) {
    std::string texto = argv[i];
    Config config;
    config.nombre = texto;
    if (texto.rfind("uno:", 0) == 0) {
      config.uno = true;
      texto = texto.substr(4) + ":0";
    }
    if (texto.rfind("valora:", 0) == 0) {
      config.valora = true;
      texto = texto.substr(7);
      sscanf(texto.c_str() + texto.find(':'), ":%*d:%f:%f:%f", &config.valor.peso_libres,
             &config.valor.peso_lejos, &config.reparto);
      texto = texto.substr(0, texto.find(':', texto.find(':') + 1));
    }
    if (texto.rfind("prefiere:", 0) == 0) {
      config.prefiere = true;
      texto = texto.substr(9);
      sscanf(texto.c_str() + texto.find(':'), ":%*d:%f:%f", &config.valor.peso_libres,
             &config.valor.peso_lejos);
      texto = texto.substr(0, texto.find(':', texto.find(':') + 1));
    }
    if (texto.rfind("mano:", 0) == 0) {
      config.mano = true;
      sscanf(texto.c_str(), "mano:%d:%f:%f:%f", &config.futuros, &config.valor.peso_libres,
             &config.valor.peso_lejos, &config.reparto);
      config.uno = !config.futuros;
    } else if (texto.rfind("mano2", 0) == 0) {
      config.mano = config.dos = true;
      sscanf(texto.c_str(), "mano2:%f:%f", &config.valor.peso_libres, &config.valor.peso_lejos);
    } else if (texto.rfind("mira:", 0) == 0) {
      sscanf(texto.c_str(), "mira:%f:%d:%d", &config.regla_mira.peso_lejos,
             &config.regla_mira.cuantas, &config.mira);
    } else if (texto != "directas") {
      size_t primero = texto.find(':'), segundo = texto.find(':', primero + 1);
      std::string fichero = texto.substr(0, primero);
      config.futuros = atoi(texto.c_str() + primero + 1);
      config.repite = segundo != std::string::npos;
      if (!redes[fichero]) {
        redes[fichero] = (Red*)aligned_alloc(64, sizeof(Red));
        FILE* f = fopen(fichero.c_str(), "rb");
        if (!f || !fread(redes[fichero], sizeof(Red), 1, f)) {
          fprintf(stderr, "falta %s\n", fichero.c_str());
          return 1;
        }
        fclose(f);
      }
      config.red = redes[fichero];
    }
    configs.push_back(config);
  }

  // ---------- los ficheros que escribe ----------
  mkdir(carpeta.c_str(), 0755);  // si ya existe, no pasa nada
  std::string principio = carpeta + "/" + std::to_string(semilla);
  FILE *csv_partidas = fopen((principio + "-partidas.csv").c_str(), "w"),
       *csv_calculo = fopen((principio + "-calculo.csv").c_str(), "w"),
       *csv_mundos = fopen((principio + "-mundos.csv").c_str(), "w"),
       *txt_trazas = fopen((principio + "-trazas.txt").c_str(), "w");
  if (!csv_partidas || !csv_calculo || !csv_mundos || !txt_trazas) {
    fprintf(stderr, "no existe la carpeta %s\n", carpeta.c_str());
    return 1;
  }
  fprintf(csv_partidas, "semilla,mundo,partida,config,turnos,minimo\n");
  fprintf(csv_calculo, "semilla,mundo,partida,config,calcula,real\n");
  fprintf(csv_mundos,
          "semilla,mundo,ancho,alto,sitios,posiciones,captura_mas_larga,escapa_con_tres,escapa_"
          "con_dos,casillas\n");

  Azar azar_mundos;
  azar_mundos.estado = MEZCLA * semilla;
  for (int i = 0; i < 20; i++) azar_mundos.crudo();
  for (int numero_mundo = 0; numero_mundo < n_mundos; numero_mundo++) {
    // ---------- un mundo, resuelto entero ----------
    auto m = std::make_unique<Mundo>();
    do {
      genera(*m, azar_mundos);
    } while (m->N > MAX_SITIOS_EXAMEN);
    Exacto exacta(*m);
    Dos dos(*m);
    // el mismo mundo, para grande/: numera los sitios igual
    auto mundo_g = std::make_unique<MundoG>();
    mundo_g->ancho = m->ancho;
    mundo_g->alto = m->alto;
    std::copy_n(m->libre, m->ancho * m->alto, mundo_g->libre);
    if (!mundo_g->cierra()) return 1;
    fprintf(csv_mundos, "%d,%d,%d,%d,%d,%.0f,%d,%.6f,%.4f,", semilla, numero_mundo, m->ancho,
            m->alto, m->N, exacta.estados, exacta.max_turnos, exacta.escapa, dos.escapa);
    for (int i = 0; i < m->ancho * m->alto; i++) fputc(m->libre[i] ? '1' : '0', csv_mundos);
    fputc('\n', csv_mundos);
    fflush(csv_mundos);

    int n_configs = configs.size();
    vector<Partida> partidas(n_configs * n_partidas);
    vector<vector<Suelta>> sueltas(n_configs * n_partidas);
#pragma omp parallel for schedule(dynamic, 1) collapse(2)
    for (int numero_partida = 0; numero_partida < n_partidas; numero_partida++)
      for (int numero_config = 0; numero_config < n_configs; numero_config++) {
        static thread_local Busqueda* arbol = new Busqueda;
        static thread_local Traza* traza = new Traza;
        static thread_local Base* base = (Base*)aligned_alloc(64, sizeof(Base));
        static thread_local Historia* historia = new Historia;
        static thread_local HistoriaG* historia_g = new HistoriaG;
        const Config& config = configs[numero_config];
        if (config.red) prepara(*config.red, *m, *base);
        // el mismo azar para todas las configuraciones
        Azar azar;
        azar.estado = (numero_mundo * 1000003ull + numero_partida * 7919ull + 1) * MEZCLA | 1;
        for (int i = 0; i < 20; i++) azar.crudo();

        // ---------- con búsqueda ----------
        // lo que el árbol pregunta en cada nodo: turnos que faltan y probabilidad de cada jugada
        auto evaluador = [&](const Estado& s, float politica[3][7]) {
          int cuerpos = s.tipo == 1 ? 3 : 1;
          auto iguales = [&] {
            for (int i = 0; i < cuerpos; i++) {
              int n = m->n_vecinos[cuerpos == 3 ? s.cazadora[i] : s.presa];
              for (int j = 0; j < n; j++) politica[i][j] = 1.f / n;
            }
          };
          // cada jugada, según lo que diga la regla si solo se mueve ese cuerpo
          auto segun_la_regla = [&] {
            for (int i = 0; i < cuerpos; i++) {
              int desde = cuerpos == 3 ? s.cazadora[i] : s.presa, n = m->n_vecinos[desde];
              float preferencia[7];
              for (int j = 0; j < n; j++) {
                Estado e = s;
                (cuerpos == 3 ? e.cazadora[i] : e.presa) = m->vecinos[desde][j];
                e.tipo = (s.tipo + 1) % 3;
                float turnos = cazada(e) ? -3 : config.valor.turnos(*m, e);
                preferencia[j] = (cuerpos == 3 ? -turnos : turnos) / config.reparto;
              }
              Busqueda::a_probabilidades(preferencia, politica[i], n);
            }
          };
          if (config.mano || config.valora) config.reparto ? segun_la_regla() : iguales();
          if (config.mano) return config.valor.turnos(*m, s);
          float turnos = adelante(*config.red, *m, s, *traza, base);
          if (config.valora) return turnos;
          if (config.prefiere) turnos = config.valor.turnos(*m, s);
          for (int i = 0; i < cuerpos; i++)
            Busqueda::a_probabilidades(traza->preferencia[i], politica[i],
                                       m->n_vecinos[cuerpos == 3 ? s.cazadora[i] : s.presa]);
          return turnos;
        };
        auto piensa = [&](const Estado& s) {
          arbol->reinicia(*m, s);
          arbol->simula(*m, evaluador);
          for (int i = 1; i < config.futuros; i++)
            if (arbol->simula(*m, evaluador) < 0) break;
        };
        // las tres van a donde más futuros han ido
        auto mueve_cazadoras = [&](Estado& s) {
          piensa(s);
          int k = 0;  // el nodo por el que se va bajando; -1, el árbol ya no llega
          for (int i = 0; i < 3; i++) {
            int hijo = k >= 0 ? arbol->mas_visitado(k) : -1;
            if (hijo < 0) {  // no ha imaginado nada: la jugada que prefiere la red
              int mejor = 0;
              float* prob = arbol->politica[0][i];
              for (int j = 1; j < m->n_vecinos[s.cazadora[i]]; j++)
                if (prob[j] > prob[mejor]) mejor = j;
              s.cazadora[i] = m->vecinos[s.cazadora[i]][mejor];
              k = -1;
              continue;
            }
            k = hijo;
            s.cazadora[i] = arbol->a[hijo].cazadora[i];
          }
        };

        // ---------- sin búsqueda ----------
        // turnos que calcula que quedan en e; si ya no baja de 'tope', puede dejar de mirar
        auto queda = [&](const Estado& e, float tope) -> float {
          if (cazada(e)) return -1;
          if (!config.mano) return adelante(*config.red, *m, e, *traza, base);
          if (!config.dos) return config.valor.turnos(*m, e);
          float peor = -1;  // la presa se mueve dos veces, y se cuenta con lo que mejor le venga
          for (int a = 0; a < m->n_vecinos[e.presa] && peor < tope; a++) {
            Estado un_paso = e;
            un_paso.presa = m->vecinos[e.presa][a];
            un_paso.tipo = 0;
            if (cazada(un_paso)) continue;
            for (int b = 0; b < m->n_vecinos[un_paso.presa] && peor < tope; b++) {
              Estado dos_pasos = un_paso;
              dos_pasos.presa = m->vecinos[un_paso.presa][b];
              dos_pasos.tipo = 1;
              if (!cazada(dos_pasos)) peor = fmaximo(peor, config.valor.turnos(*m, dos_pasos));
            }
          }
          return peor;
        };
        // de todas las jugadas de las tres, la que mejor deja las cosas, sin repetir situación
        auto mueve_a_un_paso = [&](Estado& s) {
          float menos_turnos = 1e9f;
          Estado mejor = s;
          for (int i = 0; i < m->n_vecinos[s.cazadora[0]]; i++)
            for (int j = 0; j < m->n_vecinos[s.cazadora[1]]; j++)
              for (int k = 0; k < m->n_vecinos[s.cazadora[2]]; k++) {
                Estado e = s;
                e.cazadora[0] = m->vecinos[s.cazadora[0]][i];
                e.cazadora[1] = m->vecinos[s.cazadora[1]][j];
                e.cazadora[2] = m->vecinos[s.cazadora[2]][k];
                e.tipo = 2;
                if (!cazada(e) && historia->hay(2, clave(e.cazadora, e.presa))) continue;
                float turnos = queda(e, menos_turnos);
                if (turnos < menos_turnos) {
                  menos_turnos = turnos;
                  mejor = e;
                }
              }
          mejor.tipo = s.tipo;
          s = mejor;
        };
        // la regla de los mundos grandes
        auto mueve_mirando = [&](Estado& s) {
          EstadoG e = a_grande(s);
          caza_mirando(Regla{config.regla_mira, nullptr}, *mundo_g, 3, e, *historia_g, config.mira);
          for (int k = 0; k < 3; k++) s.cazadora[k] = e.cazadora[k];
        };
        // cada una, por el camino más corto a la presa; si hay varios, uno al azar
        auto mueve_directas = [&](Estado& s) {
          for (int i = 0; i < 3; i++) {
            int menor = 999, empatadas = 0, mejor = 0;
            for (int j = 0; j < m->n_vecinos[s.cazadora[i]]; j++) {
              int dist = m->distancia[m->vecinos[s.cazadora[i]][j]][s.presa];
              if (dist < menor) {
                menor = dist;
                empatadas = 0;
              }
              if (dist == menor && azar.entero(++empatadas) == 0)
                mejor = m->vecinos[s.cazadora[i]][j];
            }
            s.cazadora[i] = mejor;
          }
        };

        // ---------- la presa perfecta: a donde más aguanta; si empatan, al azar ----------
        auto mueve_presa_perfecta = [&](Estado& s) {
          int mayor = -1, empatadas = 0, mejor = s.presa;
          for (int i = 0; i < m->n_vecinos[s.presa]; i++) {
            Estado e = s;
            e.presa = m->vecinos[s.presa][i];
            e.tipo = s.tipo == 0 ? 1 : 0;
            int aguanta = cazada(e) ? 0 : exacta.turnos(e);
            if (aguanta > mayor) {
              mayor = aguanta;
              empatadas = 0;
            }
            if (aguanta == mayor && azar.entero(++empatadas) == 0) mejor = e.presa;
          }
          s.presa = mejor;
        };

        // ---------- la salida: las tres al azar y la presa donde más aguanta ----------
        Estado salida;
        for (int i = 0; i < 3; i++) salida.cazadora[i] = azar.entero(m->N);
        salida.tipo = 0;
        {
          int mayor = -1, empatadas = 0;
          for (int p = 0; p < m->N; p++) {
            Estado e = salida;
            e.presa = p;
            int aguanta = exacta.turnos(e);
            if (aguanta > mayor) {
              mayor = aguanta;
              empatadas = 0;
            }
            if (aguanta == mayor && azar.entero(++empatadas) == 0) salida.presa = p;
          }
        }

        // ---------- tres situaciones sueltas: qué tal calcula lo que falta ----------
        for (int i = 0; i < 3; i++) {
          Estado s;
          do {
            for (int k = 0; k < 3; k++) s.cazadora[k] = azar.entero(m->N);
            s.presa = azar.entero(m->N);
            s.tipo = azar.entero(3);
          } while (cazada(s));
          int real = exacta.turnos(s);
          if (real == 255 || config.uno || config.dos || !(config.red || config.mano)) continue;
          piensa(s);
          sueltas[numero_config * n_partidas + numero_partida].push_back({arbol->turnos(), real});
        }

        // ---------- la partida ----------
        Estado s = salida;
        int turnos = 0;
        historia->limpia();
        historia->mete(s);
        historia_g->limpia();
        historia_g->mete(a_grande(s), 3);
        arbol->historia = config.repite ? nullptr : historia;
        Partida& partida = partidas[numero_config * n_partidas + numero_partida];
        partida.minimo = exacta.turnos(salida);
        auto apunta = [&] {
          char celdas[40];
          snprintf(celdas, 40, "%d.%d.%d.%d ", m->celda_de[s.cazadora[0]],
                   m->celda_de[s.cazadora[1]], m->celda_de[s.cazadora[2]], m->celda_de[s.presa]);
          partida.traza += celdas;
        };
        apunta();
        while (turnos < LIMITE) {
          if (s.tipo == 1) {
            if (config.uno || config.dos)
              mueve_a_un_paso(s);
            else if (config.mira)
              mueve_mirando(s);
            else if (config.red || config.mano)
              mueve_cazadoras(s);
            else
              mueve_directas(s);
          } else {
            turnos++;
            mueve_presa_perfecta(s);
          }
          s.tipo = (s.tipo + 1) % 3;
          historia->mete(s);
          historia_g->mete(a_grande(s), 3);
          apunta();
          if (cazada(s)) break;
        }
        arbol->historia = nullptr;
        partida.turnos = cazada(s) ? turnos : 0;
      }

    // ---------- a los ficheros ----------
    for (int numero_config = 0; numero_config < n_configs; numero_config++)
      for (int numero_partida = 0; numero_partida < n_partidas; numero_partida++) {
        const Partida& partida = partidas[numero_config * n_partidas + numero_partida];
        fprintf(csv_partidas, "%d,%d,%d,%s,%d,%d\n", semilla, numero_mundo, numero_partida,
                configs[numero_config].nombre.c_str(), partida.turnos, partida.minimo);
        for (auto& suelta : sueltas[numero_config * n_partidas + numero_partida])
          fprintf(csv_calculo, "%d,%d,%d,%s,%.2f,%d\n", semilla, numero_mundo, numero_partida,
                  configs[numero_config].nombre.c_str(), suelta.calcula, suelta.real);
        // trazas, solo de las dos primeras configuraciones y de las que no llevan red
        if (numero_config < 2 || !configs[numero_config].red)
          fprintf(txt_trazas, "%d %d %s %s\n", numero_mundo, numero_partida,
                  configs[numero_config].nombre.c_str(), partida.traza.c_str());
      }
    fflush(csv_partidas);
    fflush(csv_calculo);
    fflush(txt_trazas);
    fprintf(stderr, "%d ", numero_mundo);
  }
}
