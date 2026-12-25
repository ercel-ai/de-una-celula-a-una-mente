// Aprendizaje por refuerzo (PPO) con memoria, escrito a mano. Un agente por pieza, todos con los
// mismos pesos. Es ../../entrena.cpp, para que ande cuando la luz la ve un solo centro. Cambia que:
//   - parte de los mundos son de cuerpos de varios centros (-varios);
//   - el maestro es la red de antes, a la que se le cuenta la luz en todos los centros;
//   - además de los gestos del maestro, los centros imitan su memoria (-imem);
//   - los centros no mueven nada: ni sus ángulos ni sus ventajas cuentan.
//
// Cada ronda: todos los lotes de criaturas viven TICS_ROLLO tics con los pesos de ahora y graban un
// rollo con lo que pasa; con esos rollos se corrigen los pesos unas cuantas veces, y otra ronda.
// Un tic es una decisión de una criatura.
//
// En los bucles: t, el tic; b, la pieza; k, el mundo del lote o el número de la memoria; x, cuál
// de los dos ángulos; c, el centro; i, el lote o el peso. q: 0, las piezas sueltas; 1, las unidas
// al centro.
#define SIN_TERRENO  // se entrenó antes de que hubiera suelo roto: ver ../cuerpo.h
#include "mundo.h"
#include <stdio.h>
#include <stdlib.h>
#include <chrono>
#include <thread>
#include <functional>
#include <memory>
#include <string>
#include <algorithm>
#include <atomic>
// segundos, para cronometrar
static double segundos() {
  return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count();
}
// de 0 a 1 a lo largo de esos tics: 0 en 'desde' y antes, 1 desde que han pasado 'cuantos'
EN_LINEA double rampa(double tics, double desde, double cuantos) {
  return std::min(1., std::max(0., (tics - desde) / cuantos));
}
constexpr int TICS_ROLLO = 24;
// un número para las piezas sueltas y otro para las unidas al centro (con_centro: 0 o 1).
// Las piezas sueltas se comparan entre sí, no con las que andan
static inline vf segun_centro(float sueltas, float unidas, vf con_centro) {
  return F(sueltas) + (F(unidas) - F(sueltas)) * con_centro;
}
// lo que vive un lote en una ronda, grabado: [tic][pieza]
struct Rollo {
  vf memoria_inicial[PIEZAS][MEM], sentidos[TICS_ROLLO][PIEZAS][SENT];
  vf sentidos_critico[TICS_ROLLO + 1][PIEZAS][SENT_CRITICO], unida[TICS_ROLLO][PIEZAS];
  vf accion[TICS_ROLLO][PIEZAS][2];  // lo que pidió, ya con su azar
  vf log_prob[TICS_ROLLO][PIEZAS];   // logaritmo de lo probable que era pedir eso
  vf valor[TICS_ROLLO + 1][PIEZAS];  // el premio futuro que esperaba el crítico
  vf premio[TICS_ROLLO][PIEZAS];
  vf ventaja[TICS_ROLLO][PIEZAS];   // cuánto mejor salió de lo que esperaba el crítico
  vf retorno[TICS_ROLLO][PIEZAS];   // lo que el crítico tendría que haber esperado
  vf media[TICS_ROLLO][PIEZAS][2];  // lo que pedía la red antes de sumarle azar. Nadie lo lee
  // si se imita a un maestro: lo que habría pedido él, y su memoria en el último tic
  vf media_maestro[TICS_ROLLO][PIEZAS][2], memoria_maestro[PIEZAS][MEM];
  // de cada centro: la memoria del maestro en cada tic, y a cuántos centros está del que ve la
  // luz
  vf memoria_centros[TICS_ROLLO][CENTROS][MEM], saltos_a_la_luz[TICS_ROLLO][CENTROS];
  vf acaba[TICS_ROLLO];  // 1 si la criatura se acaba en ese tic
};
// a cuántos centros está uno de otro: lo que sube 'uno' hasta la primera pieza que sujeta a los
// dos, más lo que sube 'otro'
static int saltos(const Arbol& arbol, int uno, int otro) {
  int sube = 0;
  uno = arbol.centro[uno];
  otro = arbol.centro[otro];
  int distancia[PIEZAS], n = 0;  // de 'uno' a cada pieza que lo sujeta
  for (int b = uno;; b = arbol.padre[b]) {
    distancia[b] = n++;
    if (!b) break;
  }
  bool lo_sujeta[PIEZAS] = {};
  for (int b = uno;; b = arbol.padre[b]) {
    lo_sujeta[b] = true;
    if (!b) break;
  }
  for (int b = otro;; b = arbol.padre[b], sube++)
    if (lo_sujeta[b]) return sube + distancia[b];
}
static int N_HILOS = 4;
// llama a tarea(i, hilo) para cada i de 0 a n-1, repartidas entre los hilos
template <class Fn>
static void paral(int n, Fn tarea) {
  std::atomic<int> siguiente{0};
  std::vector<std::thread> hilos;
  for (int h = 0; h < N_HILOS; h++)
    hilos.emplace_back([&, h] {
      int i;
      while ((i = siguiente++) < n) tarea(i, h);
    });
  for (auto& x : hilos) x.join();
}
namespace {
// lo que acumula cada hilo por su cuenta. En los pares, 0 son las piezas sueltas y 1 las unidas
struct Hilo {
  Pesos gradiente;
  double kl, n_kl;  // cuánto ha cambiado lo que hace la red, y de cuántas decisiones es la suma
  double perdida_accion, perdida_valor, sin_uso;  // sin_uso: nadie lo lee
  double exceso;                                  // cuánto se salen de -1..1 los ángulos que pide
  // diferencia con lo que pide el maestro, al cuadrado, y de cuántos ángulos es la suma
  double error_imita[2], n_imita[2];
  double maestro2[2];  // lo que pide el maestro, al cuadrado
  // lo mismo que error_imita, de la memoria de los centros
  double error_memoria, n_memoria;
  Paso pasos[TICS_ROLLO];
};
}  // namespace

// ---------- para vivir (paso 2 de main) ----------
// lo que notan las piezas en este tic, al rollo
EN_LINEA void graba_lo_que_nota(const Mundo& mundo, Rollo& rollo, int t) {
  memcpy(rollo.sentidos[t], mundo.sentidos, sizeof mundo.sentidos);
  memcpy(rollo.sentidos_critico[t], mundo.sentidos_critico, sizeof mundo.sentidos_critico);
  memcpy(rollo.unida[t], mundo.cuerpo.unida, sizeof mundo.cuerpo.unida);
}
// una decisión y su valor sin mover nada: deja en 'media' los ángulos y en 'paso', lo que espera
// el crítico
EN_LINEA void piensa_y_valora(const Pesos& pesos, const Mundo& mundo, vf (&media)[PIEZAS][2],
                              Paso& paso) {
  vf memoria_nueva[PIEZAS][MEM];
  piensa(pesos, mundo.cuerpo.arbol, mundo.sentidos, mundo.cuerpo.unida, mundo.memoria,
         memoria_nueva, media, paso);
  valora(pesos, mundo.cuerpo.arbol, mundo.sentidos_critico, paso);
}
// lo que espera el crítico después del último tic
EN_LINEA void valora_el_final(const Pesos& pesos, const Mundo& mundo, Rollo& rollo, Paso& paso) {
  vf media[PIEZAS][2];
  piensa_y_valora(pesos, mundo, media, paso);
  memcpy(rollo.valor[TICS_ROLLO], paso.valor, sizeof paso.valor);
}
// Hace lo que se ha decidido y mira qué pasa. Las criaturas rotas nacen otra vez; las que acaban
// por tiempo, todavía no
EN_LINEA void avanza_un_tic(Mundo& mundo, const vf (&accion)[PIEZAS][2], vi& rotos, vi& acabados) {
  mundo.actua(accion);
  mundo.fisica();
  mundo.azares();
  acabados = mundo.acaba(rotos);
  if (alguno(rotos)) {
    for (int k = 0; k < W; k++)
      if (rotos[k]) mundo.nace(k);
  }
  mundo.mide();
}

// ---------- para aprender (paso 3 de main) ----------
// suma, cuadrado y cuántas son las ventajas de los lotes orden[desde..hasta-1]: de las piezas
// sueltas (0) y de las unidas al centro (1)
EN_LINEA void suma_ventajas(const std::vector<std::unique_ptr<Rollo>>& rollos,
                            const std::vector<std::unique_ptr<Mundo>>& mundos,
                            const std::vector<int>& orden, int desde, int hasta, double (&suma)[2],
                            double (&suma2)[2], double (&cuantas)[2]) {
  for (int i = desde; i < hasta; i++) {
    Rollo& rollo = *rollos[orden[i]];
    int n = mundos[orden[i]]->cuerpo.n_piezas();
    for (int t = 0; t < TICS_ROLLO; t++)
      for (int b = 1; b < n; b++)
        if (mundos[orden[i]]->cuerpo.arbol.nivel[b]) {  // los centros no mueven nada
          vf con_centro = rollo.sentidos_critico[t][b][0];
          for (int q = 0; q < 2; q++) {
            vf cuenta = rollo.unida[t][b] * (q ? con_centro : F(1) - con_centro);
            vf ventaja = rollo.ventaja[t][b];
            suma[q] += suma_mundos(ventaja * cuenta);
            suma2[q] += suma_mundos(ventaja * ventaja * cuenta);
            cuantas[q] += suma_mundos(cuenta);
          }
        }
  }
}
// Cuántas veces más probable es ahora lo que hizo una pieza que cuando lo hizo (razon), y su
// logaritmo. desvio: lo que puso el azar en cada ángulo, visto desde la red de ahora
EN_LINEA void mide_razon(const vf (&accion)[2], const vf (&media)[2],
                         const float (&inv_varianza)[2], const Pesos& pesos,
                         const vf& log_prob_antes, vf (&desvio)[2], vf& log_razon, vf& razon) {
  vf log_prob = F(0);
  for (int x = 0; x < 2; x++) {
    desvio[x] = accion[x] - media[x];
    log_prob -= desvio[x] * desvio[x] * (.5f * inv_varianza[x]) + F(pesos.log_desv[x]);
  }
  log_razon = acota(log_prob - log_prob_antes, -3, 3);
  for (int k = 0; k < W; k++) razon[k] = expf(log_razon[k]);
}
// apunta para el cuaderno cuánto se parece un ángulo al que pide el maestro. cuenta: 1 en los
// mundos en que esa pieza mueve algo
EN_LINEA void compara_con_maestro(const Rollo& rollo, int t, int b, int x,
                                  const vf (&media)[PIEZAS][2], const vf& cuenta, Hilo& hilo) {
  vf con_centro = rollo.sentidos_critico[t][b][0];
  vf diferencia = media[b][x] - rollo.media_maestro[t][b][x];
  for (int q = 0; q < 2; q++) {
    vf cuenta_q = cuenta * (q ? con_centro : F(1) - con_centro);
    hilo.error_imita[q] += suma_mundos(diferencia * diferencia * cuenta_q);
    hilo.maestro2[q] +=
        suma_mundos(rollo.media_maestro[t][b][x] * rollo.media_maestro[t][b][x] * cuenta_q);
    hilo.n_imita[q] += suma_mundos(cuenta_q);
  }
}
// suma al gradiente del primer hilo los de los demás
EN_LINEA void junta_gradientes(std::vector<std::unique_ptr<Hilo>>& hilos, float* gradiente) {
  for (int h = 1; h < N_HILOS; h++) {
    float* otro = (float*)&hilos[h]->gradiente;
    for (int i = 0; i < N_PESOS; i++) gradiente[i] += otro[i];
  }
}
// una corrección de los pesos con el método Adam. momento1 y momento2: medias móviles del
// gradiente y de su cuadrado. Como empiezan en cero, al principio se quedan cortas: arranque1 y
// arranque2 dicen qué parte llevan ya llena. recorte: por cuánto se multiplica antes el gradiente
EN_LINEA void adam(float* peso, const float* gradiente, float* momento1, float* momento2,
                   double recorte, const double& ritmo_aprendizaje, double arranque1,
                   double arranque2) {
  for (int i = 0; i < N_PESOS; i++) {
    double x = gradiente[i] * recorte;
    momento1[i] = .9f * momento1[i] + .1f * x;
    momento2[i] = .999f * momento2[i] + .001f * x * x;
    peso[i] -=
        ritmo_aprendizaje * (momento1[i] / arranque1) / (sqrt(momento2[i] / arranque2) + 1e-6);
  }
}

int main(int argc, char** argv) {
  // ---------- opciones de la consola ----------
  auto opcion = [&](const char* nombre, double por_defecto) {
    for (int i = 1; i < argc - 1; i++)
      if (!strcmp(argv[i], nombre)) return atof(argv[i + 1]);
    return por_defecto;
  };
  auto opcion_texto = [&](const char* nombre, const char* por_defecto) -> std::string {
    for (int i = 1; i < argc - 1; i++)
      if (!strcmp(argv[i], nombre)) return argv[i + 1];
    return por_defecto;
  };
  NERVIO = opcion("-nervio", 1);
  RUMBO = opcion("-rumbo", 1);
  // qué parte de los mundos son «ciegos» (ver CIEGAS): de los tics ciegas_desde a ciegas_hasta,
  // va de ciegas_primero a ciegas_luego
  const double ciegas_primero = opcion("-cie0", 0), ciegas_luego = opcion("-cie1", 0);
  const double ciegas_desde = opcion("-ciea", 0), ciegas_hasta = opcion("-cieb", 1);
  // el maestro: la red que era antes, a la que se le sigue diciendo hacia dónde ir en todos los
  // centros. Al principio la imita; lo va dejando durante «imi» tics y sigue practicando sola
  static Pesos maestro;
  const std::string fichero_maestro = opcion_texto("-maestro", "");
  const double imita_tics = opcion("-imi", 0);     // en cuántos tics deja de imitar
  const double imita_espera = opcion("-imi0", 0);  // tics antes de empezar a dejarlo
  const double imita_fuerza = opcion("-imib", 1);  // cuánto pesa parecerse al maestro
  const double imita_maximo = opcion("-imax", 1), imita_minimo = opcion("-imin", 0);
  // cuánto pesa que la memoria de los centros se parezca a la del maestro, y cuánto más por cada
  // centro que haya hasta el que ve la luz
  const double imita_memoria = opcion("-imem", 1), imita_lejos = opcion("-imemlejos", 0);
  const int n_varios = (int)opcion("-varios", 48);       // lotes con cuerpos de varios centros
  const float imita_sueltas = opcion("-imis", 1);        // cuánto más pesa en las piezas sueltas
  const bool maestro_mudo = opcion("-mnervio", 1) < .5;  // aquí nadie lo mira
  // de 0 a 1: cuánto imita ahora; lo demás, practicar. No sale de imita_minimo..imita_maximo
  double imita = 0;
  if (fichero_maestro.size()) {
    FILE* f = fopen(fichero_maestro.c_str(), "rb");
    if (!f || fread((float*)&maestro, 4, N_PESOS, f) != N_PESOS) {
      puts("no puedo leer a la red de antes");
      return 1;
    }
    fclose(f);
  }
  // para ensayos: una sola media y desviación de las ventajas para todas las piezas, en vez de una
  // para las sueltas y otra para las unidas al centro
  const bool normaliza_junto = opcion("-junta", 0) > 0;
  N_HILOS = (int)opcion("-h", 4);
  int n_lotes = (int)opcion("-lotes", 96);  // de W criaturas cada uno
  int vueltas = (int)opcion("-ep", 3);      // veces que se repasan los rollos de cada ronda
  // en cuántas tandas de lotes se parte cada vuelta. Con cada tanda se corrigen los pesos una vez
  int n_tandas = (int)opcion("-mb", 4);
  // con -guarda: por cuánto se multiplica la espera hasta guardar otra vez
  double crece_espera = 0;
  double tics_totales = opcion("-tics", 1e8);
  double ritmo_aprendizaje = opcion("-lr", 1e-3);  // tamaño de las correcciones
  double entropia = opcion("-ent", .003);          // premio por seguir probando cosas
  double descuento = opcion("-gam", .98);          // cuánto vale un premio un tic más tarde
  double lambda = .95;  // cuánto se fían las ventajas de lo vivido, y no del crítico
  double kl_buscada = opcion("-kl", .012);  // cuánto se quiere que cambie la red en cada ronda
  double ritmo_aprendizaje_minimo = opcion("-lrmin", 5e-5),
         ritmo_aprendizaje_maximo = opcion("-lrmax", 1e-2);
  double suavidad = opcion("-suave", .1);  // cuánto cuesta que dos gestos seguidos sean distintos
  double log_desv_minimo = opcion("-lsm", -1.6);  // el azar de los ángulos no baja de aquí
  // cómo empiezan los nombres de los ficheros que escribe, y con qué pesos arranca
  std::string salida = opcion_texto("-o", "r"), inicial = opcion_texto("-i", "");
  double dificultad_tics = opcion("-cur", 3e7);  // en cuántos tics llega a la dificultad máxima
  double dificultad_desde = opcion("-cur0", 0);  // y en cuál empieza a subir
  float peso_sueltas = opcion("-ps", 1.);        // cuánto cuentan las piezas sueltas
  double cables_desde = opcion("-cable", 1e18);  // tic en que empiezan a cruzarse los cables

  // ---------- los pesos: al azar o los de un fichero ----------
  Azar azar{(uint64_t)opcion("-sem", 1) * 7919 + 13};
  static Pesos pesos;
  float* peso = (float*)&pesos;  // los mismos, en fila
  memset(peso, 0, sizeof pesos);
  auto sortea = [&](float* matriz, int n_ent, int n_sal, float escala) {
    for (int i = 0; i < n_ent * n_sal; i++) matriz[i] = azar.normal() * escala / sqrtf(n_ent);
  };
  sortea(pesos.W1[0], ENT, H1, 1.3f);
  sortea(pesos.W2[0], H1, H2, 1.3f);
  sortea(pesos.Wo[0], H2, SAL, .8f);
  for (int i = 0; i < H2; i++) {  // al principio, casi sin mover los músculos
    pesos.Wo[i][MEM] *= .05f;
    pesos.Wo[i][MEM + 1] *= .05f;
  }
  sortea(pesos.critico_W1[0], H2 + SENT_CRITICO, H_CRITICO, 1.3f);
  sortea(pesos.critico_W2[0], H_CRITICO, 1, .3f);
  // memoria de todos los ritmos: de la que se renueva despacio a la que se renueva deprisa
  for (int k = 0; k < MEM; k++) pesos.ritmo[k] = -1.5f + 3.f * k / (MEM - 1);
  pesos.log_desv[0] = pesos.log_desv[1] = -.7f;
  double tics_previos = 0;  // los que ya había practicado la red del fichero
  if (inicial.size()) {
    FILE* f = fopen(inicial.c_str(), "rb");
    if (!f || fread(peso, 4, N_PESOS, f) != N_PESOS) {
      puts("no puedo leer");
      return 1;
    }
    double t;
    if (fread(&t, 8, 1, f) == 1) tics_previos = t;
    fclose(f);
    if (opcion("-ls", 9) < 9) pesos.log_desv[0] = pesos.log_desv[1] = opcion("-ls", 0);
  }

  // ---------- mundos, rollos e hilos ----------
  static float momento1[N_PESOS], momento2[N_PESOS];  // de Adam: medias del gradiente y su cuadrado
  double correcciones = 0;                            // las que lleva hechas a los pesos
  Suelos suelos;
  suelos.crea(32, 99);
  Mando mando;
  std::vector<std::unique_ptr<Mundo>> mundos(n_lotes);
  std::vector<std::unique_ptr<Rollo>> rollos(n_lotes);
  // patas que tiene cada lote, por turno, según cuántos centros tenga
  const int PATAS_DE_LOTE[8] = {4, 5, 6, 4, 3, 5, 4, 6};
  const int PATAS_CON_2[5] = {4, 5, 6, 7, 8}, PATAS_CON_3[4] = {6, 7, 8, 9};
  const int PATAS_CON_4[4] = {8, 9, 8, 10};
  for (int i = 0; i < n_lotes; i++) {
    mundos[i].reset(new (std::align_val_t(64)) Mundo);
    rollos[i].reset(new (std::align_val_t(64)) Rollo);
    uint64_t semilla = i * 1234567ull + opcion("-sem", 1) * 99991;
    // Los últimos lotes son los de varios centros. Con CENTROS 4, de cada 24: 6 con dos, 7 con
    // tres y 11 con cuatro. Con CENTROS 3, de cada 5: 2 con dos y 3 con tres
    int j = i - (n_lotes - n_varios);
    if (j < 0)
      mundos[i]->crea(PATAS_DE_LOTE[i % 8], semilla, &suelos, &mando);
    else if (CENTROS > 3 && j % 24 >= 13) {
      // de los 11 con cuatro centros, el último cuelga del tercero en 7, del segundo en 2 y del
      // primero en 2
      int cual = j % 24 - 13;
      mundos[i]->crea(PATAS_CON_4[(cual + j / 24) % 4], semilla, &suelos, &mando, 4,
                      cual % 11 < 7 ? 2 : cual % 2);
    } else if (CENTROS > 3 ? j % 24 < 6 : j % 5 < 2)
      mundos[i]->crea(PATAS_CON_2[(CENTROS > 3 ? j % 24 + j / 24 * 6 : j / 5) % 5], semilla,
                      &suelos, &mando, 2);
    else
      mundos[i]->crea(PATAS_CON_3[(j * 3 + j / 5) % 4], semilla, &suelos, &mando, 3);
  }
  std::vector<std::unique_ptr<Hilo>> hilos(N_HILOS);
  for (auto& h : hilos) h.reset(new (std::align_val_t(64)) Hilo);
  static PesosTraspuestos traspuestos;
  double tics = tics_previos, empieza = segundos(), ultimo_aviso = empieza;
  double proximo_guardado = opcion("-guarda", 0) > 0 ? tics_previos
                            : tics_previos           ? tics_previos * 1.25
                                                     : 1;
  int ronda = 0;
  auto guarda = [&](std::string nombre) {
    FILE* f = fopen(nombre.c_str(), "wb");
    fwrite(peso, 4, N_PESOS, f);
    fwrite(&tics, 8, 1, f);
    fclose(f);
  };
  while (tics < tics_totales) {
    // ---------- 1. la dificultad de esta ronda, y guardar si toca ----------
    double dificultad = rampa(tics, dificultad_desde, dificultad_tics);
    mando.suelo = dificultad;
    mando.rotura = std::min(1., .6 + dificultad);
    mando.empuje = dificultad;
    CIEGAS =
        ciegas_luego > 0
            ? ciegas_primero + (ciegas_luego - ciegas_primero) *
                                   std::min(1., std::max(0., (tics - ciegas_desde) /
                                                                 (ciegas_hasta - ciegas_desde)))
            : 0;
    mando.cable = rampa(tics, cables_desde, 4e6);
    if (tics >= proximo_guardado) {
      char nombre[256];
      snprintf(nombre, 256, "%s_%011.0f.bin", salida.c_str(), tics);
      guarda(nombre);
      proximo_guardado =
          opcion("-guarda", 0) > 0
              ? tics + opcion("-guarda", 0) * (crece_espera += crece_espera * .35 + .02)
              : std::max(tics * 1.25, 1e5);
    }
    if (fichero_maestro.size() && imita_tics > 0)
      imita = std::min(imita_maximo,
                       std::max(imita_minimo,
                                1 - std::max(0., tics - tics_previos - imita_espera) / imita_tics));
    float desv[2] = {expf(pesos.log_desv[0]), expf(pesos.log_desv[1])};

    // ---------- 2. vivir: cada lote graba su rollo ----------
    paral(n_lotes, [&](int lote, int hilo) {
      Mundo& mundo = *mundos[lote];
      Rollo& rollo = *rollos[lote];
      Paso& paso = hilos[hilo]->pasos[0];
      const Arbol& arbol = mundo.cuerpo.arbol;
      int n = mundo.cuerpo.n_piezas();
      memcpy(rollo.memoria_inicial, mundo.memoria, sizeof mundo.memoria);
      for (int t = 0; t < TICS_ROLLO; t++) {
        // pensar
        vf memoria_nueva[PIEZAS][MEM], media[PIEZAS][2], accion[PIEZAS][2];
        graba_lo_que_nota(mundo, rollo, t);
        piensa(pesos, arbol, mundo.sentidos, mundo.cuerpo.unida, mundo.memoria, memoria_nueva,
               media, paso);
        valora(pesos, arbol, mundo.sentidos_critico, paso);
        memcpy(rollo.valor[t], paso.valor, sizeof paso.valor);
        memcpy(rollo.media[t], media, sizeof media);
        if (imita > 0) {  // qué habría pedido el maestro, que sabe el rumbo en todos los centros
          static thread_local Paso paso_maestro;
          vf sentidos[PIEZAS][SENT], memoria_maestro[PIEZAS][MEM], unida[PIEZAS];
          memcpy(sentidos, mundo.sentidos, sizeof sentidos);
          for (int b = 0; b < n; b++) {
            unida[b] = mundo.cuerpo.unida[b];
            if (arbol.nivel[b]) continue;
            for (int x = 0; x < 3; x++) sentidos[b][3 + x] = mundo.guia[b][x];
            sentidos[b][28] = sentidos[b][29] = F(0);  // él no tenía estos dos (ver mide)
          }
          piensa(maestro, arbol, sentidos, unida, rollo.memoria_maestro, memoria_maestro,
                 rollo.media_maestro[t], paso_maestro);
          memcpy(rollo.memoria_maestro, memoria_maestro, sizeof memoria_maestro);
          for (int c = 0; c < arbol.n_centros; c++) {
            memcpy(rollo.memoria_centros[t][c], memoria_maestro[arbol.centro[c]],
                   sizeof rollo.memoria_centros[t][c]);
            for (int k = 0; k < W; k++)
              rollo.saltos_a_la_luz[t][c][k] =
                  mundo.centro_que_ve[k] < 0 ? 0 : saltos(arbol, mundo.centro_que_ve[k], c);
          }
        }
        // sumarle azar, y apuntar cómo de probable era
        for (int b = 0; b < n; b++) {
          rollo.log_prob[t][b] = F(0);
          for (int x = 0; x < 2; x++) {
            vf suerte;
            for (int k = 0; k < W; k++) suerte[k] = mundo.azar.normal();
            accion[b][x] = media[b][x] + suerte * desv[x];
            rollo.log_prob[t][b] -= suerte * suerte * .5f + F(pesos.log_desv[x]);
          }
        }
        // hacerlo, y ver qué pasa
        memcpy(rollo.accion[t], accion, sizeof accion);
        memcpy(mundo.memoria, memoria_nueva, sizeof memoria_nueva);
        vi rotos, acabados;
        avanza_un_tic(mundo, accion, rotos, acabados);
        for (int b = 0; b < n; b++)  // romperse cuesta un punto
          rollo.premio[t][b] = elige(rotos, F(-1), acota(mundo.premio[b], -1, 1));
        rollo.acaba[t] = elige(acabados, F(1), F(0));
        if (imita > 0)
          for (int b = 0; b < n; b++)
            for (int k = 0; k < MEM; k++) rollo.memoria_maestro[b][k] *= F(1) - rollo.acaba[t];
        vi sin_tiempo = acabados & ~rotos;
        if (alguno(sin_tiempo)) {
          // se acaba el tiempo, no la vida: se añade lo que valía seguir
          piensa_y_valora(pesos, mundo, media, paso);
          for (int b = 0; b < n; b++)
            rollo.premio[t][b] += elige(sin_tiempo, paso.valor[b] * (float)descuento, F(0));
          for (int k = 0; k < W; k++)
            if (sin_tiempo[k]) mundo.nace(k);
          mundo.mide();
        }
      }
      valora_el_final(pesos, mundo, rollo, paso);
      // ventajas, del último tic al primero (GAE)
      for (int b = 0; b < n; b++) {
        vf ventaja = F(0);
        for (int t = TICS_ROLLO - 1; t >= 0; t--) {
          vf sigue = F(1) - rollo.acaba[t];
          vf sorpresa = rollo.premio[t][b] + rollo.valor[t + 1][b] * sigue * (float)descuento -
                        rollo.valor[t][b];
          ventaja = sorpresa + ventaja * sigue * (float)(descuento * lambda);
          rollo.ventaja[t][b] = ventaja;
          rollo.retorno[t][b] = ventaja + rollo.valor[t][b];
        }
      }
    });
    double tics_ronda = 0;
    for (int l = 0; l < n_lotes; l++) tics_ronda += TICS_ROLLO * W;
    tics += tics_ronda;

    // ---------- 3. aprender: unas vueltas a todos los rollos, por tandas ----------
    double kl_ronda = 0, n_kl_ronda = 0, perdida_accion = 0, perdida_valor = 0, exceso = 0;
    std::vector<int> orden(n_lotes);
    for (int i = 0; i < n_lotes; i++) orden[i] = i;
    for (int vuelta = 0; vuelta < vueltas; vuelta++) {
      for (int i = n_lotes - 1; i > 0; i--) std::swap(orden[i], orden[azar.entero() % (i + 1)]);
      for (int tanda = 0; tanda < n_tandas; tanda++) {
        int desde = tanda * n_lotes / n_tandas, hasta = (tanda + 1) * n_lotes / n_tandas;
        trasponer(pesos, traspuestos);
        // 3a. media y desviación de las ventajas: de las piezas sueltas (0) y de las unidas (1)
        double suma[2] = {}, suma2[2] = {}, cuantas[2] = {};
        suma_ventajas(rollos, mundos, orden, desde, hasta, suma, suma2, cuantas);
        float media_ventaja[2], desv_ventaja[2];
        double n_acciones = cuantas[0] + cuantas[1];
        if (normaliza_junto) {
          suma[0] = suma[1] = suma[0] + suma[1];
          suma2[0] = suma2[1] = suma2[0] + suma2[1];
          cuantas[0] = cuantas[1] = cuantas[0] + cuantas[1];
        }
        for (int q = 0; q < 2; q++) {
          double divisor = std::max(1., cuantas[q]);
          media_ventaja[q] = suma[q] / divisor;
          desv_ventaja[q] =
              sqrt(std::max(1e-8, suma2[q] / divisor - media_ventaja[q] * media_ventaja[q]));
        }
        double n_valores = 0;
        for (int i = desde; i < hasta; i++)
          n_valores += TICS_ROLLO * W * mundos[orden[i]]->cuerpo.n_piezas();
        for (auto& h : hilos) {
          memset(&h->gradiente, 0, sizeof(Pesos));
          h->kl = h->n_kl = h->perdida_accion = h->perdida_valor = h->sin_uso = h->exceso = 0;
        }
        if (vuelta == 0 && tanda == 0)
          for (auto& h : hilos)
            for (int q = 0; q < 2; q++)
              h->error_imita[q] = h->n_imita[q] = h->maestro2[q] = h->error_memoria = h->n_memoria =
                  0;
        float inv_varianza[2] = {expf(-2 * pesos.log_desv[0]), expf(-2 * pesos.log_desv[1])};

        // 3b. el gradiente de la tanda, cada hilo el de sus lotes
        paral(hasta - desde, [&](int i, int que_hilo) {
          Hilo& hilo = *hilos[que_hilo];
          int lote = orden[desde + i];
          Rollo& rollo = *rollos[lote];
          const Arbol& arbol = mundos[lote]->cuerpo.arbol;
          const int n = arbol.n_piezas;
          vf memoria[PIEZAS][MEM], memoria_nueva[PIEZAS][MEM], media[PIEZAS][2];
          memcpy(memoria, rollo.memoria_inicial, sizeof memoria);
          // derivadas de la pérdida respecto a los ángulos que pide, al valor del crítico y a la
          // memoria de los centros
          static thread_local vf d_media[TICS_ROLLO][PIEZAS][2], d_valor[TICS_ROLLO][PIEZAS],
              d_centros[TICS_ROLLO][CENTROS][MEM];
          for (int t = 0; t < TICS_ROLLO; t++) {
            // se vuelve a pensar lo mismo, con los pesos de ahora
            Paso& paso = hilo.pasos[t];
            piensa(pesos, arbol, rollo.sentidos[t], rollo.unida[t], memoria, memoria_nueva, media,
                   paso);
            valora(pesos, arbol, rollo.sentidos_critico[t], paso);
            if (imita > 0)  // que los centros recuerden lo que recordaba el maestro
              for (int c = 0; c < arbol.n_centros; c++) {
                vf pesa = F(1) + rollo.saltos_a_la_luz[t][c] * (float)imita_lejos;
                for (int k = 0; k < MEM; k++) {
                  vf error = memoria_nueva[arbol.centro[c]][k] - rollo.memoria_centros[t][c][k];
                  d_centros[t][c][k] = error * pesa * (float)(imita * imita_memoria / n_acciones);
                  hilo.error_memoria += suma_mundos(error * error);
                  hilo.n_memoria += W;
                }
              }
            vf sigue = F(1) - rollo.acaba[t];
            for (int b = 0; b < n; b++)
              for (int k = 0; k < MEM; k++) memoria[b][k] = memoria_nueva[b][k] * sigue;
            for (int b = 0; b < n; b++) {
              // 1 si la pieza mueve algo: ni un centro ni una suelta de su padre tienen músculo
              vf cuenta = arbol.nivel[b] ? rollo.unida[t][b] : F(0);
              if (!arbol.nivel[b])
                for (auto& d : d_media[t][b]) d = F(0);
              vf desvio[2], log_razon, razon;
              mide_razon(rollo.accion[t][b], media[b], inv_varianza, pesos, rollo.log_prob[t][b],
                         desvio, log_razon, razon);
              vf con_centro = rollo.sentidos_critico[t][b][0];
              vf ventaja =
                  (rollo.ventaja[t][b] -
                   segun_centro(media_ventaja[0], media_ventaja[1], con_centro)) *
                  segun_centro(peso_sueltas / desv_ventaja[0], 1 / desv_ventaja[1], con_centro);
              // el recorte de PPO: si ya ha cambiado un 20 % en el buen sentido, no empuja más
              vi empuja =
                  ((ventaja > F(0)) & (razon < F(1.2f))) | ((ventaja <= F(0)) & (razon > F(.8f)));
              vf d_log_prob =
                  elige(empuja, -ventaja * razon, F(0)) * cuenta * (float)(1 / n_acciones);
              for (int x = 0; x < 2; x++) {
                d_media[t][b][x] = d_log_prob * desvio[x] * inv_varianza[x] * (float)(1 - imita);
                if (imita > 0) {  // cuánto se parece al maestro, para el cuaderno
                  compara_con_maestro(rollo, t, b, x, media, cuenta, hilo);
                }
                if (imita > 0)  // y tirar hacia lo que pide él
                  d_media[t][b][x] += acota(media[b][x] - rollo.media_maestro[t][b][x], -1, 1) *
                                      cuenta * segun_centro(imita_sueltas, 1, con_centro) *
                                      (float)(imita * imita_fuerza * inv_varianza[x] / n_acciones);
                hilo.gradiente.log_desv[x] +=
                    suma_mundos(d_log_prob * (desvio[x] * desvio[x] * inv_varianza[x] - F(1))) -
                    (float)(entropia * suma_mundos(cuenta) / n_acciones);
                // los músculos no pasan de -1..1: que no pida más
                vf de_mas = media[b][x] - acota(media[b][x], -1, 1);
                d_media[t][b][x] += de_mas * cuenta * (float)(.02 / n_acciones);
                hilo.exceso += suma_mundos(valor_absoluto(de_mas) * cuenta);
              }
              hilo.perdida_accion += suma_mundos(-ventaja * razon * cuenta) / n_acciones;
              hilo.kl += suma_mundos((razon - F(1) - log_razon) * cuenta);
              hilo.n_kl += suma_mundos(cuenta);
              vf error_valor = paso.valor[b] - rollo.retorno[t][b];
              d_valor[t][b] = error_valor * (float)(1.0 / n_valores);
              hilo.perdida_valor += suma_mundos(error_valor * error_valor) / n_valores;
            }
          }
          // gestos suaves: que lo que pide ahora se parezca a lo que pidió antes
          for (int t = 1; t < TICS_ROLLO; t++) {
            vf sigue = F(1) - rollo.acaba[t - 1];
            for (int b = 1; b < n; b++)
              for (int x = 0; x < 2; x++) {
                vf cambio = (hilo.pasos[t].o[b][MEM + x] - hilo.pasos[t - 1].o[b][MEM + x]) *
                            sigue * (arbol.nivel[b] ? rollo.unida[t][b] : F(0)) *
                            (float)(suavidad / n_acciones);
                d_media[t][b][x] += cambio;
                d_media[t - 1][b][x] -= cambio;
              }
          }
          // la vuelta atrás, del último tic al primero
          vf d_memoria_nueva[PIEZAS][MEM], d_memoria[PIEZAS][MEM];
          memset(d_memoria_nueva, 0, sizeof d_memoria_nueva);
          for (int t = TICS_ROLLO - 1; t >= 0; t--) {
            vf sigue = F(1) - rollo.acaba[t];
            for (int b = 0; b < n; b++)
              for (int k = 0; k < MEM; k++) d_memoria_nueva[b][k] *= sigue;
            if (imita > 0)
              for (int c = 0; c < arbol.n_centros; c++)
                for (int k = 0; k < MEM; k++)
                  d_memoria_nueva[arbol.centro[c]][k] += d_centros[t][c][k];
            memset(d_memoria, 0, sizeof d_memoria);
            aprende(pesos, traspuestos, arbol, rollo.unida[t], hilo.pasos[t], d_memoria_nueva,
                    d_memoria, d_media[t], d_valor[t], hilo.gradiente);
            memcpy(d_memoria_nueva, d_memoria, sizeof d_memoria);
          }
        });

        // 3c. juntar lo de todos los hilos en el primero
        float* gradiente = (float*)&hilos[0]->gradiente;
        junta_gradientes(hilos, gradiente);
        double kl = 0, n_kl = 0;
        for (auto& h : hilos) {
          kl += h->kl;
          n_kl += h->n_kl;
          perdida_accion += h->perdida_accion;
          perdida_valor += h->perdida_valor;
          exceso += h->exceso;
        }
        kl_ronda += kl;
        n_kl_ronda += n_kl;

        // 3d. corregir los pesos (Adam), con el gradiente recortado a longitud 1. «Gradiente
        // roto» solo nota un NaN si se compila con -fno-finite-math-only, y aquí no se hizo
        double norma = 0;
        for (int i = 0; i < N_PESOS; i++) norma += (double)gradiente[i] * gradiente[i];
        norma = sqrt(norma);
        if (!(norma < 1e9)) {
          puts("gradiente roto");
          return 1;
        }
        double recorte = std::min(1., 1. / norma);
        correcciones++;
        double arranque1 = 1 - pow(.9, correcciones), arranque2 = 1 - pow(.999, correcciones);
        adam(peso, gradiente, momento1, momento2, recorte, ritmo_aprendizaje, arranque1, arranque2);
        for (int x = 0; x < 2; x++)
          pesos.log_desv[x] = fminf(fmaxf(pesos.log_desv[x], (float)log_desv_minimo), 0.f);
      }
      double kl = kl_ronda / n_kl_ronda;
      if (kl > kl_buscada * 2.5 && imita <= .05) break;  // ya ha cambiado demasiado
    }
    // el ritmo sube o baja para que la red cambie en cada ronda lo que se busca. Mientras imita
    // no se toca
    double kl = kl_ronda / n_kl_ronda;
    if (imita > .05) {
    } else if (kl > kl_buscada * 1.6)
      ritmo_aprendizaje = std::max(ritmo_aprendizaje_minimo, ritmo_aprendizaje / 1.4);
    else if (kl < kl_buscada * .6)
      ritmo_aprendizaje = std::min(ritmo_aprendizaje_maximo, ritmo_aprendizaje * 1.2);

    // ---------- 4. cada 20 rondas, contar cómo va y guardar ----------
    if (++ronda % 20 == 0) {
      // sumado de todos los mundos, que se quedan a cero: ver las medidas de Mundo
      double avance[8] = {}, n_avance[8] = {}, suelta = 0, n_suelta = 0, altura = 0, n_altura = 0;
      for (auto& m : mundos) {
        for (int i = 0; i < 8; i++) {
          avance[i] += m->suma_avance[i];
          n_avance[i] += m->n_avance[i];
          m->suma_avance[i] = m->n_avance[i] = 0;
        }
        suelta += m->suma_avance_suelta;
        n_suelta += m->n_avance_suelta;
        altura += m->suma_altura;
        n_altura += m->n_altura;
        m->suma_avance_suelta = m->n_avance_suelta = m->suma_altura = m->n_altura = 0;
      }
      double ahora = segundos();
      printf("%6d %7.2fM %4.0fk/s kl %.4f lr %.5f v %.4f sat %.3f s %.2f %.2f | patas", ronda,
             tics / 1e6, 20 * tics_ronda / (ahora - ultimo_aviso) / 1e3, kl, ritmo_aprendizaje,
             perdida_valor / (vueltas * n_tandas), exceso / n_kl_ronda, expf(pesos.log_desv[0]),
             expf(pesos.log_desv[1]));
      for (int i = 1; i < 7; i++) printf(" %d:%.2f", i, n_avance[i] ? avance[i] / n_avance[i] : 0.);
      {  // y el de los cuerpos de varios centros en que la luz la ve uno solo
        double suma[8] = {}, cuantos[8] = {};  // según cuántos centros tengan, menos uno
        for (auto& m : mundos) {
          int q = m->cuerpo.arbol.n_centros - 1;
          suma[q] += m->suma_avance_varios;
          cuantos[q] += m->n_avance_varios;
          m->suma_avance_varios = m->n_avance_varios = 0;
        }
        printf(" | centros 2:%.2f 3:%.2f 4:%.2f", cuantos[1] ? suma[1] / cuantos[1] : 0,
               cuantos[2] ? suma[2] / cuantos[2] : 0, cuantos[3] ? suma[3] / cuantos[3] : 0);
      }
      printf(" suelta %.3f alt %.3f dif %.2f min %.1f\n", n_suelta ? suelta / n_suelta : 0,
             altura / n_altura, dificultad, (ahora - empieza) / 60);
      if (imita > 0) {
        double error[2] = {}, maestro2[2] = {}, cuantas[2] = {};
        for (auto& h : hilos)
          for (int q = 0; q < 2; q++) {
            error[q] += h->error_imita[q];
            maestro2[q] += h->maestro2[q];
            cuantas[q] += h->n_imita[q];
          }
        printf(
            "       imita %.2f: error sueltas %.4f de %.4f (n %.0f), unidas %.4f de %.4f (n "
            "%.0f)\n",
            imita, error[0] / cuantas[0], maestro2[0] / cuantas[0], cuantas[0],
            error[1] / cuantas[1], maestro2[1] / cuantas[1], cuantas[1]);
        double error_memoria = 0, n_memoria = 0;
        for (auto& h : hilos) {
          error_memoria += h->error_memoria;
          n_memoria += h->n_memoria;
        }
        printf("       memoria de los centros: error %.5f\n",
               error_memoria / std::max(1., n_memoria));
      }
      fflush(stdout);
      ultimo_aviso = ahora;
      guarda(salida + "_ult.bin");
    }
  }
  guarda(salida + "_fin.bin");
}
