// El examen de los mundos grandes, partida a partida. No hay solución exacta: la presa la mueve
// también un programa. Todas las cazadoras juegan las mismas salidas contra todas las presas.
//   VEL=3 ./medirg salida.csv mundos partidas semilla ancho alto n_cazadoras tope
//                  cazadora,cazadora... presa,presa...
// partidas: por mundo. tope: turnos (pasos de la presa); a cinco por segundo, 600 son dos minutos.
// Los mundos dependen solo del tamaño, de la semilla y de su número; el azar de cada partida, del
// número del mundo y del suyo: con menos mundos o partidas salen las primeras.
//
// Cazadoras y presas:
//   g:pesos.bin:futuros
//       la red de los mundos grandes (redg.h) y la búsqueda. Con 0 futuros, sin búsqueda: cada
//       cuerpo elige por su cuenta
//   j:pesos.bin:futuros
//       lo mismo, comparando en la búsqueda jugadas de todas las cazadoras a la vez
//   m:pesos.bin:futuros
//       lo mismo que g:, con el reloj con que se entrenó la primera red (MEDIO, en redg.h)
//   pesos.bin:futuros
//       la red de la obra (../cerebro.h), sin entrenarla más. Solo con VEL=1 o 2: no aprendió a
//       jugar con dos turnos de descanso, y sus tablas no tienen sitio para ellos
//   regla:lejos[:cuantas[:mira]]
//       la regla escrita a mano (AManoG, en grande.h), sin red ni búsqueda. lejos: su peso_lejos;
//       cuantas: de cuántas cazadoras cuenta los pasos; mira: cuántas jugadas compara mirando la
//       respuesta de la presa (mira.h), 0 si no la mira
//   mano:futuros:libres:lejos[:cuantas]
//       la búsqueda, con el valor de esa regla y todas las jugadas iguales
// Solo cazadoras:
//   u1:pesos.bin:n, u2:pesos.bin:n
//       la red de los mundos grandes mirando un solo paso, sin búsqueda: mejora la jugada de todas
//       cambiando de una en una (u1) o de dos en dos (u2). n no cambia nada: solo sale en el
//       nombre, que en el CSV y en el resumen es g:pesos.bin:n
//   directas
//       sin red: cada una va por el camino más corto a por la presa
// Solo presas:
//   p:pesos.bin:futuros
//       lo mismo que g:, pero en su búsqueda no espera de ellas la jugada que más les conviene:
//       prevé la que suelen hacer (preve, en arbolg.h)
//   exacta
//       juega con la solución exacta de ../exacto2.h. Hay que compilar con -DEXACTA y usar tres
//       cazadoras, VEL=2 y mundos de menos de 256 sitios
//
// Variables de entorno, todas opcionales:
//   VEL       pasos de la presa por cada uno de ellas: 1, 2 (si no se dice nada) o 3
//   TRAZA     añade al CSV las celdas de todos en cada momento y escribe los mundos en
//             salida.csv.mundos.json
//   TOTAL     la regla sin mirar la respuesta prueba todas las combinaciones de jugadas, como hace
//             siempre con tres cazadoras; si no, de dos en dos hasta que ninguna pareja mejora
//   LENTA     la regla que mira la respuesta cuenta con AManoG y no con rapida.h. Salen las mismas
//             partidas y tarda varias veces más: es para comprobarlo
//   JUNTAS    para j:, cuántas jugadas de todas compara (8)
//   RAIZ      para j:, cuántas al empezar (32)
//   ACTIVAS   cuántas cazadoras piensan (todas)
//   VENTANA, LEJOS, SUMA
//             para la red de la obra: ventana, lejos y escala_resumen
// De JUNTAS en adelante son los campos de Ajustes, y en grande.h está lo que hace cada uno.
//
// Por la salida sale el resumen: cuántas caza cada una contra cada presa y en cuántos segundos de
// media.
#include "arbolg.h"
#include "mundosg.h"
#include "mira.h"
#include <cstdio>
#include <cstdlib>
#include <map>
#include <memory>
#include <string>
#include <vector>
#include <chrono>
#include <sys/stat.h>
#ifdef EXACTA
#  include "../exacto2.h"
#else
#  include <omp.h>
#endif
using namespace std;
typedef ArbolG<400000, 12000> Busqueda;
// Quién juega: ver arriba
struct Config {
  string nombre;  // como se escribió en la orden; ver u1 y u2
  const Red* red = nullptr;
  const RedG* red_grande = nullptr;
  int futuros = 0;
  bool medio = false;      // m:
  bool conjuntas = false;  // j:
  bool preve = false;      // p:
  bool mano = false, regla = false, exacta = false;
  int uno = 0;  // 1, u1:; 2, u2:
  AManoG valor;
  int cuantas_mira = 0;
};
static map<string, Red*> redes;  // por fichero, para no leer dos veces la misma
static map<string, RedG*> redes_grandes;
// Las configuraciones de una lista separada por comas
static vector<Config> lee_configs(const char* lista) {
  vector<Config> configs;
  string texto = lista;
  for (size_t desde = 0; desde < texto.size();) {
    size_t hasta = texto.find(',', desde);
    if (hasta == string::npos) hasta = texto.size();
    Config config;
    config.nombre = texto.substr(desde, hasta - desde);
    const char* nombre = config.nombre.c_str();
    if (!config.nombre.rfind("regla:", 0)) {
      config.regla = true;
      sscanf(nombre, "regla:%f:%d:%d", &config.valor.peso_lejos, &config.valor.cuantas,
             &config.cuantas_mira);
    } else if (!config.nombre.rfind("mano:", 0)) {
      config.mano = true;
      sscanf(nombre, "mano:%d:%f:%f:%d", &config.futuros, &config.valor.peso_libres,
             &config.valor.peso_lejos, &config.valor.cuantas);
    } else if (config.nombre == "exacta")
      config.exacta = true;
    else if (!config.nombre.rfind("g:", 0) || !config.nombre.rfind("j:", 0) ||
             !config.nombre.rfind("m:", 0) || !config.nombre.rfind("p:", 0) ||
             !config.nombre.rfind("u", 0)) {
      config.conjuntas = nombre[0] == 'j';
      config.medio = nombre[0] == 'm';
      config.preve = nombre[0] == 'p';
      if (nombre[0] == 'u') {
        config.uno = nombre[1] - '0';
        string resto = config.nombre.substr(2), con_g = "g" + move(resto);
        config.nombre = move(con_g);
        nombre = config.nombre.c_str();
      }
      size_t ultimo = config.nombre.rfind(':');
      string fichero = config.nombre.substr(2, ultimo - 2);
      config.futuros = atoi(nombre + ultimo + 1);
      if (!redes_grandes[fichero]) {
        redes_grandes[fichero] = (RedG*)aligned_alloc(64, sizeof(RedG));
        FILE* f = fopen(fichero.c_str(), "rb");
        if (!f || !fread(redes_grandes[fichero], sizeof(RedG), 1, f)) {
          fprintf(stderr, "falta %s\n", fichero.c_str());
          exit(1);
        }
        fclose(f);
      }
      config.red_grande = redes_grandes[fichero];
    } else if (config.nombre != "directas") {
      size_t ultimo = config.nombre.rfind(':');
      string fichero = config.nombre.substr(0, ultimo);
      config.futuros = atoi(nombre + ultimo + 1);
      if (!redes[fichero]) {
        redes[fichero] = (Red*)aligned_alloc(64, sizeof(Red));
        FILE* f = fopen(fichero.c_str(), "rb");
        if (!f || !fread(redes[fichero], sizeof(Red), 1, f)) {
          fprintf(stderr, "falta %s\n", fichero.c_str());
          exit(1);
        }
        fclose(f);
      }
      config.red = redes[fichero];
    }
    configs.push_back(config);
    desde = hasta + 1;
  }
  return configs;
}
// Lo que necesita cada hilo. Las bases, [0, las cazadoras; 1, la presa]
struct PorHilo {
  Busqueda arbol;
  TrazaG traza;  // de la red de la obra
  TrazaR traza_grande;
  BaseG base[2];
  BaseR base_grande[2];
  HistoriaG historia;
};
int main(int argc, char** argv) {
  // ---------- opciones ----------
  int n_mundos = atoi(argv[2]), n_partidas = atoi(argv[3]), semilla = atoi(argv[4]);
  int ancho = atoi(argv[5]), alto = atoi(argv[6]), n_cazadoras = atoi(argv[7]);
  const int tope = atoi(argv[8]);
  auto cazadoras = lee_configs(argv[9]), presas = lee_configs(argv[10]);
  auto del_entorno = [](const char* nombre, float si_no) {
    return getenv(nombre) ? (float)atof(getenv(nombre)) : si_no;
  };
  ajustes.ventana = del_entorno("VENTANA", ajustes.ventana);
  ajustes.lejos = del_entorno("LEJOS", ajustes.lejos);
  ajustes.activas = del_entorno("ACTIVAS", ajustes.activas);
  ajustes.escala_resumen = del_entorno("SUMA", 1);
  ajustes.conjuntas = del_entorno("JUNTAS", 8);
  ajustes.conjuntas_raiz = del_entorno("RAIZ", 32);
  VEL = del_entorno("VEL", 2);
  bool total = getenv("TOTAL"), con_traza = getenv("TRAZA");
  FILE* f = fopen(argv[1], "w");
  fprintf(f, "semilla,mundo,sitios,partida,cazadoras,presa,turnos%s\n", con_traza ? ",traza" : "");

  // ---------- los mundos ----------
  Azar azar_mundos;
  azar_mundos.estado = MEZCLA * semilla;
  for (int i = 0; i < 20; i++) azar_mundos.crudo();
  vector<unique_ptr<MundoG>> mundos;
  double suma_sitios = 0;
  vector<Reparto> repartos(n_mundos);
  for (int i = 0; i < n_mundos; i++) {
    auto nuevo = make_unique<MundoG>();
    mundos.push_back(move(nuevo));
    generaG(*mundos[i], azar_mundos, ancho, alto);
    reparto(*mundos[i], repartos[i]);
    suma_sitios += mundos[i]->N;
  }
  // y con un bit por celda, para la regla que mira la respuesta. Los que no caben, sin ellos
  const bool con_bits = MapaBits::cabe(ancho, alto) && !getenv("LENTA");
  vector<MapaBits> bits(con_bits ? n_mundos : 0);
  for (size_t i = 0; i < bits.size(); i++) bits[i].prepara(*mundos[i]);
#ifdef EXACTA
  vector<unique_ptr<Mundo>> pequenos;  // los mismos mundos, como los quiere exacto2.h
  vector<unique_ptr<Exacto>> exactas;
  for (int i = 0; i < n_mundos; i++) {
    auto pequeno = make_unique<Mundo>();
    pequeno->ancho = ancho;
    pequeno->alto = alto;
    for (int c = 0; c < ancho * alto; c++) pequeno->libre[c] = mundos[i]->libre[c];
    pequeno->cierra();
    exactas.push_back(make_unique<Exacto>(*pequeno));
    pequenos.push_back(move(pequeno));
  }
#endif

  // ---------- las partidas ----------
  int n_config_caza = cazadoras.size(), n_config_presa = presas.size();
  int total_partidas = n_mundos * n_partidas * n_config_caza * n_config_presa;
  vector<int> turnos_caza(total_partidas);  // los que tarda en cazarla; 0, no la caza
  vector<string> trazas(total_partidas);
  double empieza = omp_get_wtime(), n_decisiones = 0, segundos_cazadoras = 0;
#pragma omp parallel for schedule(dynamic, 1) reduction(+ : n_decisiones, segundos_cazadoras)
  for (int numero = 0; numero < total_partidas; numero++) {
    static thread_local PorHilo* hilo = (PorHilo*)aligned_alloc(64, sizeof(PorHilo));
    int numero_config_presa = numero % n_config_presa;
    int numero_config_caza = numero / n_config_presa % n_config_caza;
    int numero_partida = numero / n_config_presa / n_config_caza % n_partidas;
    int numero_mundo = numero / n_config_presa / n_config_caza / n_partidas;
    const MundoG& m = *mundos[numero_mundo];
    const Config &config_caza = cazadoras[numero_config_caza],
                 &config_presa = presas[numero_config_presa];
    Busqueda* arbol = &hilo->arbol;
    arbol->n_cazadoras = n_cazadoras;
    if (config_caza.red) preparaG(*config_caza.red, m, hilo->base[0]);
    if (config_presa.red) preparaG(*config_presa.red, m, hilo->base[1]);
    if (config_caza.red_grande)
      preparaR(*config_caza.red_grande, m, n_cazadoras, hilo->base_grande[0]);
    if (config_presa.red_grande)
      preparaR(*config_presa.red_grande, m, n_cazadoras, hilo->base_grande[1]);
    // el mismo azar para todas las configuraciones
    Azar azar;
    azar.estado = (numero_mundo * 1000003ull + numero_partida * 7919ull + 1) * MEZCLA | 1;
    for (int i = 0; i < 20; i++) azar.crudo();

    // ---------- con búsqueda ----------
    // Un árbol nuevo desde s, con todos los futuros de la configuración
    auto piensa = [&](const EstadoG& s, const Config& config, const BaseG& base,
                      const BaseR& base_grande) {
      // lo que el árbol pregunta en cada nodo: turnos que faltan y probabilidad de cada jugada
      auto evaluador = [&](const EstadoG& s, float politica[MAX_CAZADORAS][7]) {
        int cuerpos = s.tipo == 1 ? n_cazadoras : 1;
        if (config.mano) {  // todas las jugadas iguales
          for (int i = 0; i < cuerpos; i++) {
            int n = m.n_vecinos[cuerpos == n_cazadoras ? s.cazadora[i] : s.presa];
            for (int j = 0; j < n; j++) politica[i][j] = 1.f / n;
          }
          return fminimo(config.valor.turnos(m, n_cazadoras, s), arbol->reloj.max_turnos);
        }
        float turnos = config.red_grande
                           ? adelanteR(*config.red_grande, m, repartos[numero_mundo], n_cazadoras,
                                       s, hilo->traza_grande, &base_grande)
                           : adelanteG(*config.red, m, n_cazadoras, s, hilo->traza, base);
        for (int i = 0; i < cuerpos; i++)
          Busqueda::a_probabilidades(
              config.red_grande ? hilo->traza_grande.preferencia[i] : hilo->traza.preferencia[i],
              politica[i], m.n_vecinos[s.tipo == 1 ? s.cazadora[i] : s.presa]);
        return turnos;
      };
      arbol->reloj = config.medio ? MEDIO : config.red_grande || config.mano ? LARGO : CORTO;
      arbol->conjuntas = config.conjuntas;
      arbol->preve = config.preve;
      arbol->reinicia(s);
      for (int i = 0; i < config.futuros; i++)
        if (arbol->simula(m, evaluador) < 0) break;
      if (!config.futuros) arbol->evalua(0, evaluador);
    };

    // ---------- mueven las cazadoras ----------
    auto mueve_cazadoras = [&](EstadoG& s) {
      // ---- la regla, mirando la respuesta de la presa ----
      if (config_caza.regla && config_caza.cuantas_mira) {
        const Regla regla{config_caza.valor, con_bits ? &bits[numero_mundo] : nullptr};
        caza_mirando(regla, m, n_cazadoras, s, hilo->historia, config_caza.cuantas_mira);
        return;
      }
      // ---- la regla a un solo paso: la jugada que mejor deja las cosas, sin repetir situación.
      // Con tres, todas las combinaciones; con más, de dos en dos hasta que nada mejora ----
      if (config_caza.regla) {
        float menos_turnos = 1e9f;
        EstadoG mejor = s;
        auto prueba = [&](EstadoG e) {
          bool coge = cazada(e, n_cazadoras);
          if (!coge &&
              hilo->historia.hay(tipo_siguiente(1), claveG(e.cazadora, e.presa, n_cazadoras)))
            return;
          e.tipo = tipo_siguiente(1);
          float turnos = coge ? -1 : config_caza.valor.turnos(m, n_cazadoras, e);
          if (turnos < menos_turnos) {
            menos_turnos = turnos;
            mejor = e;
          }
        };
        if (n_cazadoras == 3 || total) {
          int combinaciones = 1;
          for (int i = 0; i < n_cazadoras; i++) combinaciones *= m.n_vecinos[s.cazadora[i]];
          for (int combinacion = 0; combinacion < combinaciones; combinacion++) {
            EstadoG e = s;
            int resto = combinacion;
            for (int i = 0; i < n_cazadoras; i++) {
              e.cazadora[i] = m.vecinos[s.cazadora[i]][resto % m.n_vecinos[s.cazadora[i]]];
              resto /= m.n_vecinos[s.cazadora[i]];
            }
            prueba(e);
          }
        } else
          for (float antes = 1e10f; menos_turnos < antes;) {
            antes = menos_turnos;
            for (int i = 0; i < n_cazadoras; i++)
              for (int j = i + 1; j < n_cazadoras; j++) {
                EstadoG e = mejor;
                for (int a = 0; a < m.n_vecinos[s.cazadora[i]]; a++)
                  for (int b = 0; b < m.n_vecinos[s.cazadora[j]]; b++) {
                    e.cazadora[i] = m.vecinos[s.cazadora[i]][a];
                    e.cazadora[j] = m.vecinos[s.cazadora[j]][b];
                    prueba(e);
                  }
              }
          }
        for (int i = 0; i < n_cazadoras; i++) s.cazadora[i] = mejor.cazadora[i];
        return;
      }
      // ---- directas: por el camino más corto a la presa; si hay varios, uno al azar ----
      if (!config_caza.red && !config_caza.red_grande && !config_caza.mano) {
        for (int i = 0; i < n_cazadoras; i++) {
          int menor = 999, empatadas = 0, mejor = 0;
          for (int j = 0; j < m.n_vecinos[s.cazadora[i]]; j++) {
            int dist = m.distancia[m.vecinos[s.cazadora[i]][j]][s.presa];
            if (dist < menor) {
              menor = dist;
              empatadas = 0;
            }
            if (dist == menor && azar.entero(++empatadas) == 0) mejor = m.vecinos[s.cazadora[i]][j];
          }
          s.cazadora[i] = mejor;
        }
        return;
      }
      // ---- la red a un solo paso: parte de quedarse quietas y va cambiando de una en una o de
      // dos en dos, sin repetir situación, hasta que ningún cambio mejora ----
      if (config_caza.uno) {
        float menos_turnos = 1e9f;
        EstadoG mejor = s;
        mejor.tipo = tipo_siguiente(1);
        // turnos que calcula la red que quedan en e
        auto queda = [&](EstadoG& e) {
          bool coge = cazada(e, n_cazadoras);
          if (!coge &&
              hilo->historia.hay(tipo_siguiente(1), claveG(e.cazadora, e.presa, n_cazadoras)))
            return 1e8f;
          return coge ? -1.f
                      : adelanteR(*config_caza.red_grande, m, repartos[numero_mundo], n_cazadoras,
                                  e, hilo->traza_grande, &hilo->base_grande[0]);
        };
        menos_turnos = queda(mejor);
        for (float antes = 1e10f; menos_turnos < antes;) {
          antes = menos_turnos;
          if (config_caza.uno == 1)
            for (int i = 0; i < n_cazadoras; i++) {
              EstadoG e = mejor;
              for (int a = 0; a < m.n_vecinos[s.cazadora[i]]; a++) {
                e.cazadora[i] = m.vecinos[s.cazadora[i]][a];
                if (e.cazadora[i] == mejor.cazadora[i]) continue;
                float turnos = queda(e);
                if (turnos < menos_turnos) {
                  menos_turnos = turnos;
                  mejor = e;
                }
              }
            }
          else
            for (int i = 0; i < n_cazadoras; i++)
              for (int j = i + 1; j < n_cazadoras; j++) {
                EstadoG e = mejor;
                for (int a = 0; a < m.n_vecinos[s.cazadora[i]]; a++)
                  for (int b = 0; b < m.n_vecinos[s.cazadora[j]]; b++) {
                    e.cazadora[i] = m.vecinos[s.cazadora[i]][a];
                    e.cazadora[j] = m.vecinos[s.cazadora[j]][b];
                    float turnos = queda(e);
                    if (turnos < menos_turnos) {
                      menos_turnos = turnos;
                      mejor = e;
                    }
                  }
              }
        }
        for (int i = 0; i < n_cazadoras; i++) s.cazadora[i] = mejor.cazadora[i];
        return;
      }
      // ---- con búsqueda: a donde más futuros han ido ----
      arbol->historia = &hilo->historia;
      piensa(s, config_caza, hilo->base[0], hilo->base_grande[0]);
      if (config_caza.conjuntas) {
        int hijo = arbol->a[0].n > 1 ? arbol->mas_visitado(0) : -1;
        if (hijo >= 0) {
          for (int i = 0; i < n_cazadoras; i++) s.cazadora[i] = arbol->a[hijo].cazadora[i];
          return;
        }
      }
      int k = 0;  // el nodo por el que se va bajando; -1, el árbol ya no llega
      for (int i = 0; i < n_cazadoras; i++) {
        int hijo = k >= 0 && arbol->a[k].h0 >= 0 && arbol->a[k].n > 1 ? arbol->mas_visitado(k) : -1;
        if (hijo < 0) {  // no ha imaginado nada: la jugada que prefiere la red
          int mejor = 0;
          float* prob = arbol->politica[0][i];
          for (int j = 1; j < m.n_vecinos[s.cazadora[i]]; j++)
            if (prob[j] > prob[mejor]) mejor = j;
          s.cazadora[i] = m.vecinos[s.cazadora[i]][mejor];
          k = -1;
          continue;
        }
        k = hijo;
        s.cazadora[i] = arbol->a[hijo].cazadora[i];
      }
    };

    // ---------- mueve la presa ----------
    auto mueve_presa = [&](EstadoG& s) {
#ifdef EXACTA
      // ---- la perfecta: a donde más aguanta; si empatan, al azar ----
      if (config_presa.exacta) {
        int mayor = -1, empatadas = 0, mejor = s.presa;
        for (int i = 0; i < m.n_vecinos[s.presa]; i++) {
          EstadoG e = s;
          e.presa = m.vecinos[s.presa][i];
          e.tipo = s.tipo == 0 ? 1 : 0;
          Estado pequeno;
          for (int k = 0; k < 3; k++) pequeno.cazadora[k] = e.cazadora[k];
          pequeno.presa = e.presa;
          pequeno.tipo = e.tipo;
          int aguanta = cazada(e, n_cazadoras) ? 0 : exactas[numero_mundo]->turnos(pequeno);
          if (aguanta > mayor) {
            mayor = aguanta;
            empatadas = 0;
          }
          if (aguanta == mayor && azar.entero(++empatadas) == 0) mejor = e.presa;
        }
        s.presa = mejor;
        return;
      }
#endif
      // ---- la misma regla al revés: el sitio donde más turnos le quedan, mirando sus dos pasos
      // cuando los tiene ----
      if (config_presa.regla) {
        float mayor = -1;
        int empatadas = 0, mejor = s.presa;
        for (int i = 0; i < m.n_vecinos[s.presa]; i++) {
          EstadoG e = s;
          e.presa = m.vecinos[s.presa][i];
          e.tipo = tipo_siguiente(s.tipo);
          float turnos = -1;
          if (!cazada(e, n_cazadoras)) {
            if (e.tipo == 1)
              turnos = config_presa.valor.turnos(m, n_cazadoras, e);
            else
              for (int j = 0; j < m.n_vecinos[e.presa]; j++) {
                EstadoG dos_pasos = e;
                dos_pasos.presa = m.vecinos[e.presa][j];
                dos_pasos.tipo = tipo_siguiente(e.tipo);
                if (!cazada(dos_pasos, n_cazadoras))
                  turnos = fmaximo(turnos, config_presa.valor.turnos(m, n_cazadoras, dos_pasos));
              }
          }
          if (turnos > mayor) {
            mayor = turnos;
            empatadas = 0;
          }
          if (turnos == mayor && azar.entero(++empatadas) == 0) mejor = e.presa;
        }
        s.presa = mejor;
        return;
      }
      // ---- con búsqueda: a donde más futuros han ido. No se fija en si repite situación ----
      arbol->historia = nullptr;
      piensa(s, config_presa, hilo->base[1], hilo->base_grande[1]);
      int hijo = arbol->a[0].n > 1 ? arbol->mas_visitado(0) : -1;
      if (hijo >= 0) {
        s.presa = arbol->a[hijo].presa;
        return;
      }
      int mejor = 0;  // no ha imaginado nada: la jugada que prefiere la red
      float* prob = arbol->politica[0][0];
      for (int j = 1; j < m.n_vecinos[s.presa]; j++)
        if (prob[j] > prob[mejor]) mejor = j;
      s.presa = m.vecinos[s.presa][mejor];
    };

    // ---- la salida: ellas al azar y la presa donde más turnos le quedan, según la regla ----
    EstadoG s;
    for (int i = 0; i < n_cazadoras; i++) s.cazadora[i] = azar.entero(m.N);
    s.tipo = 0;
    {
      AManoG a_mano;
      float mayor = -1;
      int empatadas = 0;
      for (int p = 0; p < m.N; p++) {
        EstadoG e = s;
        e.presa = p;
        float turnos = cazada(e, n_cazadoras) ? -1 : a_mano.turnos(m, n_cazadoras, e);
        if (turnos > mayor) {
          mayor = turnos;
          empatadas = 0;
        }
        if (turnos == mayor && azar.entero(++empatadas) == 0) s.presa = p;
      }
    }

    // ---------- la partida ----------
    hilo->historia.limpia();
    hilo->historia.mete(s, n_cazadoras);
    int turnos = 0;
    string& traza = trazas[numero];
    auto apunta = [&] {  // las celdas de todos: «c1.c2.c3.c4.c5.c6.presa »
      if (!con_traza) return;
      char celda[16];
      for (int i = 0; i <= n_cazadoras; i++) {
        snprintf(celda, 16, i < n_cazadoras ? "%d." : "%d ",
                 m.celda_de[i < n_cazadoras ? s.cazadora[i] : s.presa]);
        traza += celda;
      }
    };
    apunta();
    while (turnos < tope) {
      if (s.tipo == 1) {
        double antes = omp_get_wtime();
        mueve_cazadoras(s);
        segundos_cazadoras += omp_get_wtime() - antes;
        n_decisiones++;
      } else {
        turnos++;
        mueve_presa(s);
      }
      s.tipo = tipo_siguiente(s.tipo);
      hilo->historia.mete(s, n_cazadoras);
      apunta();
      if (cazada(s, n_cazadoras)) break;
    }
    turnos_caza[numero] = cazada(s, n_cazadoras) ? turnos : 0;
  }

  // ---------- el resumen ----------
  printf("%dx%d sitios %.0f K %d vel %d | %.0f s, %.1f ms por jugada\n", ancho, alto,
         suma_sitios / n_mundos, n_cazadoras, VEL, omp_get_wtime() - empieza,
         1e3 * segundos_cazadoras / n_decisiones);
  for (int c = 0; c < n_config_caza; c++) {
    printf("  %-28s", cazadoras[c].nombre.c_str());
    for (int p = 0; p < n_config_presa; p++) {
      int ganadas = 0;
      double suma_turnos = 0;
      for (int j = 0; j < n_mundos * n_partidas; j++) {
        int turnos = turnos_caza[(j * n_config_caza + c) * n_config_presa + p];
        ganadas += turnos > 0;
        suma_turnos += turnos;
      }
      printf(" | %s %d/%d %.1fs", presas[p].nombre.c_str(), ganadas, n_mundos * n_partidas,
             ganadas ? suma_turnos / ganadas * .2 : 0.);
    }
    puts("");
  }

  // ---------- a los ficheros ----------
  for (int j = 0; j < total_partidas; j++)
    fprintf(f, "%d,%d,%d,%d,%s,%s,%d%s%s\n", semilla,
            j / n_config_presa / n_config_caza / n_partidas,
            mundos[j / n_config_presa / n_config_caza / n_partidas]->N,
            j / n_config_presa / n_config_caza % n_partidas,
            cazadoras[j / n_config_presa % n_config_caza].nombre.c_str(),
            presas[j % n_config_presa].nombre.c_str(), turnos_caza[j], con_traza ? "," : "",
            trazas[j].c_str());
  fclose(f);
  if (con_traza) {  // los mundos: {"número":[ancho,alto,"1 o 0 por celda"],...}
    f = fopen((string(argv[1]) + ".mundos.json").c_str(), "w");
    for (int i = 0; i < n_mundos; i++) {
      fprintf(f, "%s\"%d\":[%d,%d,\"", i ? "," : "{", i, ancho, alto);
      for (int c = 0; c < ancho * alto; c++) fputc(mundos[i]->libre[c] ? '1' : '0', f);
      fputs("\"]", f);
    }
    fputs("}", f);
    fclose(f);
  }
}
