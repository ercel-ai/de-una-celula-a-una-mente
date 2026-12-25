// El entrenamiento del suelo roto: aprendizaje por refuerzo (PPO) con memoria, escrito a mano. Un
// agente por pieza, todos con los mismos pesos. Es ../libre/cadena/entrena.cpp, y cambia que:
//   - parte de los mundos (-rotos) tienen el suelo roto. Lo que se practica en ellos y lo que vale
//     cada cosa se elige con opciones que acaban en ../libre/mundo.h: -pierde, -coste, -alza...;
//   - puede imitar a cinco maestras a la vez, cada una en sus mundos (ver Maestras). Una no es una
//     red: es la fórmula de regla.h, que al principio puede hasta llevar el cuerpo mientras la red
//     mira (-guia);
//   - guarda también la media de los últimos pesos, que anda mejor que los últimos;
//   - si lo que cruza se cae de golpe, vuelve a los mejores pesos que tuvo (-salva).
//
// Cada ronda: todos los lotes de criaturas viven TICS_ROLLO tics con los pesos de ahora y graban un
// rollo con lo que pasa; con esos rollos se corrigen los pesos, y otra ronda. Un tic es una decisión
// de una criatura: 1/30 de segundo de su vida.
//
//   clang++ -O3 -march=native -ffast-math -std=c++20 -pthread -DPATAS_=6 -DCENTROS_=1 \
//     -DSUELTAS=.33f -DTOPE_SUELTA=.35f -Wno-everything entrena.cpp -o entrena
//   ./entrena -i de-que-red-parte.bin -o nombre OPCIONES…
//
// Las opciones de cada entrenamiento están en registros/ORDENES.md, y la cadena que lleva a la red
// de la página, en desde-cero.sh. Escribe nombre_ult.bin y nombre_med.bin (la media) cada 20 rondas,
// y nombre_fin.bin al acabar.
//
// En los bucles: t, el tic; b, la pieza; k, el mundo del lote o el número de la memoria; x, cuál
// de los dos ángulos; c, el centro; i, el lote, la pata o el peso. q: 0, las piezas sueltas; 1, las
// unidas al centro.
#include "regla.h"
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
  vf ventaja[TICS_ROLLO][PIEZAS];  // cuánto mejor salió de lo que esperaba el crítico
  vf retorno[TICS_ROLLO][PIEZAS];  // lo que el crítico tendría que haber esperado
  // si se imita: lo que habría pedido la maestra, cuánto pesa copiarlo en ese tic, y la memoria de
  // la maestra en el último. Cuando enseñan dos redes en el mismo mundo, la de la segunda aparte
  vf media_maestra[TICS_ROLLO][PIEZAS][2], pesa_copiar[TICS_ROLLO];
  vf memoria_maestra[PIEZAS][MEM], memoria_segunda[PIEZAS][MEM];
  // de cada centro: la memoria de la maestra en cada tic, y a cuántos centros está del que ve la
  // luz
  vf memoria_centros[TICS_ROLLO][CENTROS][MEM], saltos_a_la_luz[TICS_ROLLO][CENTROS];
  vf acaba[TICS_ROLLO];  // 1 si la criatura se acaba en ese tic
  // 1 en los mundos en los que el cuerpo lo lleva la maestra y la red mira: en cada tic, y ahora
  vf la_llevan[TICS_ROLLO], la_lleva_ahora;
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

// ---------- a quién imita ----------
// Las maestras. En cada mundo enseña una, o dos que se reparten las piezas o los momentos:
//   formula       la de regla.h, solo con un centro. En suelo roto, y si se pide también en llano
//   antes         la red que era antes: en llano. Es la única a la que se le dice hacia dónde ir en
//                 todas las piezas
//   varios        la red de varios centros: en los cuerpos que tienen varios
//   especialista  la que mejor cruza: en suelo roto con un centro
//   entera        otra especialista, que manda en su lugar mientras el cuerpo tiene todas las patas
struct Maestras {
  Pesos antes, varios, especialista, entera;
  float formula[NREG];
  bool hay_antes, hay_varios, hay_especialista, hay_entera, hay_formula;
  // cuánto se imita ahora, de 0 a 1: a las redes y a la fórmula. Lo demás es practicar
  double imita, imita_formula;

  // ---------- opciones ----------
  bool formula_en_llano, formula_solo_en_llano;
  bool especialista_en_llano;  // enseña también a andar de pie por lo llano
  bool cada_pata_a_lo_suyo;    // ver acompasa()
  double corre_reloj;          // cuánto se deja llevar el reloj de la fórmula por el de la red
  double la_llevan;            // en qué parte de los mundos lleva el cuerpo la maestra al empezar
  double minimo;               // de imita: lo que queda cuando ya la ha soltado
  double en_llano;             // por cuánto se multiplica lo que imita a la de antes
  // y a la especialista, cuando ya está en el mínimo
  double en_roto_al_final;
  float cuesta;  // a partir de qué escala del relieve lo llano ya es una cuesta
  // en llano, cuánto más pesa copiar volcada y cuánto más en una cuesta
  float pesa_volcada, pesa_en_cuesta;

  // ¿a este lote le enseña la fórmula?
  bool ensena_formula(const Mundo& mundo) const {
    return hay_formula && mundo.cuerpo.arbol.n_centros == 1 &&
           (mundo.en_roto() ? !hay_especialista && !formula_solo_en_llano : formula_en_llano);
  }
  // cuánto imita este lote
  double cuanto(const Mundo& mundo) const {
    const bool un_centro = mundo.cuerpo.arbol.n_centros == 1;
    if (ensena_formula(mundo)) return imita_formula;
    if (mundo.en_roto()) {
      if (!hay_especialista || !un_centro) return 0;
      return imita <= minimo + .001 ? imita * en_roto_al_final : imita;
    }
    if (un_centro) return hay_antes ? imita * en_llano : 0;
    return imita;
  }
};
static Maestras MAESTRAS;

namespace {
// lo que acumula cada hilo por su cuenta. En los pares, 0 son las piezas sueltas y 1 las unidas
struct Hilo {
  Pesos gradiente;
  double kl, n_kl;  // cuánto ha cambiado lo que hace la red, y de cuántas decisiones es la suma
  double perdida_accion, perdida_valor;
  double exceso;  // cuánto se salen de -1..1 los ángulos que pide
  // diferencia con lo que pide una red maestra, al cuadrado, y de cuántos ángulos es la suma
  double error_imita[2], n_imita[2];
  double maestra2[2];  // lo que pide la maestra, al cuadrado
  // lo mismo que error_imita, de la memoria de los centros
  double error_memoria, n_memoria;
  // en suelo roto, de las piezas unidas: 0, la diferencia al cuadrado con lo que pide la maestra; 1,
  // lo que pide ella, al cuadrado. La fórmula, cuando lleva el cuerpo la red y cuando la red solo
  // mira; y la especialista
  double a_la_formula[2], mirando[2], a_la_especialista[2];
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
// lo que pide una red maestra, que lleva su propia memoria de un tic a otro
static void pide_una_red(const Pesos& maestra, const Mundo& mundo, const vf sentidos[][SENT],
                         vf (&memoria)[PIEZAS][MEM], vf media[][2]) {
  static thread_local Paso paso;
  vf memoria_nueva[PIEZAS][MEM];
  piensa(maestra, mundo.cuerpo.arbol, sentidos, mundo.cuerpo.unida, memoria, memoria_nueva, media,
         paso);
  memcpy(memoria, memoria_nueva, sizeof memoria_nueva);
}
// cuánto mira hacia arriba el lomo: 1, de pie; 0, de lado; -1, del revés. Quien lo llama corta en
// .3, que es ir vencida menos de 72 grados
EN_LINEA vf cuanto_derecha(const Mundo& mundo) {
  return gira(mundo.cuerpo.orientacion[0], vec3(F(0), F(0), F(1))).z;
}
// -1 en los mundos con todas las patas puestas. La red no sabe qué suelo pisa hasta que lo pisa,
// pero sí cuántas patas tiene
static vi con_todas(const Mundo& mundo) {
  const Arbol& arbol = mundo.cuerpo.arbol;
  vi todas;
  for (int k = 0; k < W; k++) {
    todas[k] = -1;
    for (int i = 0; i < arbol.n_patas; i++)
      if (mundo.cuerpo.unida[arbol.cadera[i]][k] < .5f) todas[k] = 0;
  }
  return todas;
}
// Pone el reloj de la fórmula al paso de la red: prueba a atrasarlo y a adelantarlo un poco, mira
// con cuál se parece más a lo que la red acaba de decidir, y lo corre hacia allí. Así la fórmula no
// le dice cuándo mover las patas, solo cómo. Con cada_pata_a_lo_suyo, cada una por su cuenta
static void acompasa(const Mundo& mundo, const vf (&media)[PIEZAS][2], EstadoR& estado) {
  const Arbol& arbol = mundo.cuerpo.arbol;
  static thread_local vf error[3][PATAS];  // con el reloj atrasado, como está y adelantado
  for (int prueba = 0; prueba < 3; prueba++) {
    EstadoR otro = estado;
    vf pide[PIEZAS][2];
    for (auto& x : pide) x[0] = x[1] = F(0);
    for (int i = 0; i < arbol.n_patas; i++)
      for (int k = 0; k < W; k++)
        otro.fase[i][k] = sin_vueltas_enteras(otro.fase[i][k] + .08f * (prueba - 1));
    regla(mundo, MAESTRAS.formula, otro, pide, !mundo.en_roto());
    for (int i = 0; i < arbol.n_patas; i++) {
      error[prueba][i] = F(0);
      for (int tramo = 0; tramo < SEG; tramo++)
        for (int x = 0; x < 2; x++) {
          int b = arbol.cadera[i] + tramo;
          vf diferencia = acota(pide[b][x], -1, 1) - acota(media[b][x], -1, 1);
          error[prueba][i] += diferencia * diferencia;
        }
    }
  }
  if (!MAESTRAS.cada_pata_a_lo_suyo)
    for (int prueba = 0; prueba < 3; prueba++) {
      vf suma = F(0);
      for (int i = 0; i < arbol.n_patas; i++)
        suma += error[prueba][i] * mundo.cuerpo.unida[arbol.cadera[i]];
      for (int i = 0; i < arbol.n_patas; i++) error[prueba][i] = suma;
    }
  for (int k = 0; k < W; k++)
    for (int i = 0; i < arbol.n_patas; i++) {
      // el mínimo de la parábola que pasa por las tres pruebas
      float antes = error[0][i][k], ahora = error[1][i][k], luego = error[2][i][k];
      float curva = antes - 2 * ahora + luego;
      float hacia = curva > 1e-3f ? .5f * (antes - luego) / curva : (antes < luego ? -1.f : 1.f);
      hacia = hacia < -1 ? -1 : hacia > 1 ? 1 : hacia;
      estado.fase[i][k] =
          sin_vueltas_enteras(estado.fase[i][k] + .08f * (float)MAESTRAS.corre_reloj * hacia);
    }
}
// lo que habría pedido la fórmula, al rollo. En llano, a las patas sueltas y a las paradas les
// enseña la red de antes, si la hay
static void ensena_la_formula(const Mundo& mundo, const vf (&media)[PIEZAS][2], EstadoR& estado,
                              Rollo& rollo, int t) {
  const int n = mundo.cuerpo.n_piezas();
  vf pide[PIEZAS][2];
  for (auto& x : pide) x[0] = x[1] = F(0);
  acompasa(mundo, media, estado);
  regla(mundo, MAESTRAS.formula, estado, pide, !mundo.en_roto());
  for (int b = 0; b < n; b++)
    for (int x = 0; x < 2; x++) rollo.media_maestra[t][b][x] = acota(pide[b][x], -1, 1);
  if (mundo.en_roto() || !MAESTRAS.hay_antes) return;
  vf otra[PIEZAS][2];
  pide_una_red(MAESTRAS.antes, mundo, mundo.sentidos, rollo.memoria_maestra, otra);
  for (int b = 1; b < n; b++)
    for (int x = 0; x < 2; x++)
      rollo.media_maestra[t][b][x] =
          elige((mundo.enlazada[b] < F(.5f)) | (mundo.rapidez[0] < F(.05f)),
                acota(otra[b][x], -1, 1), rollo.media_maestra[t][b][x]);
}
// lo que habrían pedido las redes maestras, al rollo
static void ensenan_las_redes(const Mundo& mundo, Rollo& rollo, int t) {
  const Arbol& arbol = mundo.cuerpo.arbol;
  const int n = mundo.cuerpo.n_piezas();
  const bool roto = mundo.en_roto(), un_centro = arbol.n_centros == 1;
  const bool la_de_varios = !un_centro && MAESTRAS.hay_varios;
  vf(*pide)[2] = rollo.media_maestra[t];
  vf sentidos[PIEZAS][SENT];
  memcpy(sentidos, mundo.sentidos, sizeof sentidos);
  if (!la_de_varios && !roto)
    for (int c = 0; c < arbol.n_centros; c++) {
      int b = arbol.centro[c];
      for (int x = 0; x < 3; x++) sentidos[b][3 + x] = mundo.guia[b][x];
      sentidos[b][28] = sentidos[b][29] = F(0);  // la de antes no tenía estos dos (ver mide)
    }
  pide_una_red(roto           ? MAESTRAS.especialista
               : la_de_varios ? MAESTRAS.varios
                              : MAESTRAS.antes,
               mundo, sentidos, rollo.memoria_maestra, pide);
  for (int c = 0; c < arbol.n_centros; c++) {
    memcpy(rollo.memoria_centros[t][c], rollo.memoria_maestra[arbol.centro[c]],
           sizeof rollo.memoria_centros[t][c]);
    for (int k = 0; k < W; k++)
      rollo.saltos_a_la_luz[t][c][k] =
          mundo.centro_que_ve[k] < 0 ? 0 : saltos(arbol, mundo.centro_que_ve[k], c);
  }
  if (!un_centro) return;
  vf otra[PIEZAS][2];
  if (MAESTRAS.hay_entera && roto) {
    pide_una_red(MAESTRAS.entera, mundo, mundo.sentidos, rollo.memoria_segunda, otra);
    vi todas = con_todas(mundo);
    for (int b = 0; b < n; b++)
      for (int x = 0; x < 2; x++) pide[b][x] = elige(todas, otra[b][x], pide[b][x]);
  }
  // en llano, de pie y con prisa, a las piezas unidas les enseña la especialista; volcada, parada,
  // en cuesta o suelta, la de antes
  if (MAESTRAS.especialista_en_llano && !roto) {
    pide_una_red(MAESTRAS.especialista, mundo, mundo.sentidos, rollo.memoria_segunda, otra);
    vi le_toca = (cuanto_derecha(mundo) > F(.3f)) & (mundo.rapidez[0] > F(.05f)) &
                 (mundo.cuerpo.escala_suelo < F(MAESTRAS.cuesta));
    for (int b = 1; b < n; b++)
      for (int x = 0; x < 2; x++)
        pide[b][x] = elige(le_toca & (mundo.enlazada[b] > F(.5f)), otra[b][x], pide[b][x]);
  }
}
// cuánto pesa copiar a la maestra en este tic: en llano se puede pedir que más cuando está volcada
// o en una cuesta, que es lo que antes se olvida
static vf cuanto_pesa_copiar(const Mundo& mundo) {
  if (MAESTRAS.pesa_volcada == 1 || mundo.en_roto() || mundo.cuerpo.arbol.n_centros > 1)
    return F(1);
  const vi con_prisa = mundo.rapidez[0] > F(.05f);
  return elige((cuanto_derecha(mundo) < F(.3f)) & con_prisa, F(MAESTRAS.pesa_volcada),
               elige((mundo.cuerpo.escala_suelo >= F(MAESTRAS.cuesta)) & con_prisa,
                     F(MAESTRAS.pesa_en_cuesta), F(1)));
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
// apunta para el cuaderno cuánto se parece un ángulo al que pide la maestra. cuenta: 1 en los
// mundos en que esa pieza mueve algo
EN_LINEA void compara_con_maestra(const Rollo& rollo, int t, int b, int x,
                                  const vf (&media)[PIEZAS][2], const vf& cuenta, bool formula,
                                  bool roto, Hilo& hilo) {
  vf con_centro = rollo.sentidos_critico[t][b][0];
  vf pide = rollo.media_maestra[t][b][x];
  vf diferencia = media[b][x] - pide;
  // suma a un par la diferencia al cuadrado y, al cuadrado, lo que pide la maestra
  auto apunta = [&](double(&par)[2], const vf& cuales) {
    par[0] += suma_mundos(diferencia * diferencia * cuales);
    par[1] += suma_mundos(pide * pide * cuales);
  };
  for (int q = 0; q < 2; q++) {
    vf cuenta_q = cuenta * (q ? con_centro : F(1) - con_centro);
    if (formula && q) {
      vf solo_mira = cuenta_q * rollo.la_llevan[t];
      apunta(hilo.a_la_formula, cuenta_q - solo_mira);
      apunta(hilo.mirando, solo_mira);
    } else if (roto && q)
      apunta(hilo.a_la_especialista, cuenta_q);
    else if (!formula) {
      hilo.error_imita[q] += suma_mundos(diferencia * diferencia * cuenta_q);
      hilo.maestra2[q] += suma_mundos(pide * pide * cuenta_q);
      hilo.n_imita[q] += suma_mundos(cuenta_q);
    }
  }
}
// suma al gradiente del primer hilo los de los demás
EN_LINEA void junta_gradientes(std::vector<std::unique_ptr<Hilo>>& hilos, float* gradiente) {
  for (int h = 1; h < N_HILOS; h++) {
    float* otro = (float*)&hilos[h]->gradiente;
    for (int i = 0; i < N_PESOS; i++) gradiente[i] += otro[i];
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

  // ---------- las maestras ----------
  auto lee_red = [&](const char* nombre, Pesos& red, bool& hay) {
    const std::string fichero = opcion_texto(nombre, "");
    hay = fichero.size();
    if (!hay) return;
    FILE* f = fopen(fichero.c_str(), "rb");
    if (!f || fread((float*)&red, 4, N_PESOS, f) != N_PESOS) {
      printf("no puedo leer %s\n", fichero.c_str());
      exit(1);
    }
    fclose(f);
  };
  lee_red("-maestro", MAESTRAS.antes, MAESTRAS.hay_antes);
  lee_red("-maestrog", MAESTRAS.especialista, MAESTRAS.hay_especialista);
  lee_red("-maestroh", MAESTRAS.entera, MAESTRAS.hay_entera);
  lee_red("-maestrov", MAESTRAS.varios, MAESTRAS.hay_varios);
  const std::string fichero_formula = opcion_texto("-maestror", "");
  MAESTRAS.hay_formula = fichero_formula.size();
  if (MAESTRAS.hay_formula) {  // de un fichero con tres juegos se queda con el primero
    FILE* f = fopen(fichero_formula.c_str(), "r");
    for (float& x : MAESTRAS.formula)
      if (!f || fscanf(f, "%f", &x) != 1) {
        puts("no puedo leer la fórmula");
        return 1;
      }
    fclose(f);
  }
  // A las redes las imita entre imita_minimo e imita_maximo: espera unos tics y lo va dejando a lo
  // largo de otros. A la fórmula, igual, con sus propias opciones
  const double imita_tics = opcion("-imi", 0), imita_espera = opcion("-imi0", 0);
  const double imita_maximo = opcion("-imax", 1), imita_minimo = opcion("-imin", 0);
  const double formula_tics = opcion("-imir", 0), formula_espera = opcion("-imir0", 0);
  const double formula_maximo = opcion("-imirmax", 1), formula_minimo = opcion("-imirmin", 0);
  const double imita_fuerza = opcion("-imib", 1);  // cuánto pesa parecerse a la maestra
  const float imita_sueltas = opcion("-imis", 1);  // cuánto más, en las piezas sueltas
  const float imita_unidas = opcion("-imij", 1);   // y en las unidas, en llano y con un centro
  // cuánto pesa que la memoria de los centros se parezca a la de la maestra, y cuánto más por cada
  // centro que haya hasta el que ve la luz. En suelo roto no se mira
  const double imita_memoria = opcion("-imem", 1), imita_lejos = opcion("-imemlejos", 0);
  MAESTRAS.minimo = imita_minimo;
  MAESTRAS.en_llano = opcion("-imiu", 1);
  MAESTRAS.en_roto_al_final = opcion("-imr", 1);
  MAESTRAS.formula_en_llano = opcion("-llanos", 0) > 0;
  MAESTRAS.formula_solo_en_llano = opcion("-llanos", 0) > 1;
  MAESTRAS.especialista_en_llano = opcion("-gllano", 0) > 0;
  MAESTRAS.cada_pata_a_lo_suyo = opcion("-porpata", 0) > 0;
  MAESTRAS.corre_reloj = opcion("-corre", .35);
  MAESTRAS.la_llevan = opcion("-guia", 0);
  MAESTRAS.cuesta = opcion("-cuesta", .5);
  MAESTRAS.pesa_volcada = opcion("-imv", 1);
  MAESTRAS.pesa_en_cuesta = opcion("-imc", 1);

  // ---------- los mundos ----------
  const int n_varios = (int)opcion("-varios", 48);  // lotes con cuerpos de varios centros, en llano
  // lotes en suelo roto; de ellos, los que además tienen varios centros
  const int n_rotos = (int)opcion("-rotos", 0), n_rotos_varios = (int)opcion("-rotosv", 0);
  // lo que se ajusta en suelo roto: qué es cada cosa, en ../libre/mundo.h
  MEZCLA = (int)opcion("-mezcla", 0);
  YASABE = opcion("-yasabe", 0);
  PIERDE = opcion("-pierde", 0);
  JUNTAS = opcion("-juntas", 0);
  VMIN = opcion("-vmin", 0);
  VMAX = opcion("-vmax", 1.2);
  CORTE = opcion("-corte", 0);
  ARRASTRA = opcion("-arrastra", .12);
  ALZA = opcion("-alza", 0);
  ALTO = opcion("-alto", .24);
  HOYO = opcion("-hoyo", 0);
  VALLE = opcion("-valle", 0);
  COSTE = opcion("-coste", 1);
  AVANCE = opcion("-avance", 1);
  COSTEL = opcion("-costel", 1);
  AVANCEL = opcion("-avancel", 1);

  // ---------- cómo aprende ----------
  // para ensayos: una sola media y desviación de las ventajas para todas las piezas, en vez de una
  // para las sueltas y otra para las unidas al centro
  const bool normaliza_junto = opcion("-junta", 0) > 0;
  N_HILOS = (int)opcion("-h", 4);
  int n_lotes = (int)opcion("-lotes", 96);  // de W criaturas cada uno
  // veces que se repasan los rollos de cada ronda, y en cuántas tandas de lotes se parte cada
  // vuelta. Con cada tanda se corrigen los pesos una vez. Mientras imita mucho pueden ser otras: con
  // pasos más pequeños y muchos más copia mejor
  const int vueltas_solo = (int)opcion("-ep", 3), tandas_solo = (int)opcion("-mb", 4);
  const int vueltas_imita = (int)opcion("-epi", vueltas_solo);
  const int tandas_imita = (int)opcion("-mbi", tandas_solo);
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
  // Qué parte conservan las dos medias de Adam en cada corrección. Iguales las dos: con las de
  // siempre, .9 y .999, tras muchas horas de práctica daba saltos y lo aprendido se caía en dos
  // minutos
  const float conserva1 = opcion("-b1", .99), conserva2 = opcion("-b2", .99);
  const float tope_critico = opcion("-topv", 1.5);       // un error mayor no tira más del crítico
  const double conserva_pesos = opcion("-media", .998);  // lo mismo, para la media de los pesos
  // Si aun así se cae: cuánto puede bajar la dureza que cruza antes de volver a los mejores pesos.
  // Cero, nunca
  const double caida_maxima = opcion("-salva", .07);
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
      puts("no puedo leer la red de la que parte");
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
  static float peso_medio[N_PESOS];  // la media de los últimos: se mueve menos y anda mejor
  memcpy(peso_medio, peso, sizeof peso_medio);
  // los que mejor cruzaban, y a qué dureza llegaban. dureza_media: la de ahora, sin los saltos
  static float mejor_medio[N_PESOS];
  double dureza_mejor = -1, dureza_media = -1;
  Suelos suelos;
  suelos.crea(32, 99);
  suelos.crea_rotos(4242);
  Mando mando;
  std::vector<std::unique_ptr<Mundo>> mundos(n_lotes);
  std::vector<std::unique_ptr<Rollo>> rollos(n_lotes);
  // el reloj y los reflejos de la fórmula, en los lotes en que hace de maestra
  std::vector<EstadoR> estados_formula(n_lotes);
  std::vector<char> sin_empezar(n_lotes, 1);
  // patas que tiene cada lote, por turno, según cuántos centros tenga
  const int PATAS_DE_LOTE[8] = {4, 5, 6, 4, 3, 5, 4, 6};
  const int PATAS_EN_ROTO[8] = {5, 4, 5, 6, 5, 3, 5, 4};
  const int PATAS_CON_2[5] = {4, 5, 6, 7, 8}, PATAS_CON_3[4] = {6, 7, 8, 9};
  const int PATAS_CON_4[4] = {8, 9, 8, 10};
  for (int i = 0; i < n_lotes; i++) {
    mundos[i].reset(new (std::align_val_t(64)) Mundo);
    rollos[i].reset(new (std::align_val_t(64)) Rollo);
    Mundo& mundo = *mundos[i];
    uint64_t semilla = i * 1234567ull + opcion("-sem", 1) * 99991;
    // Primero, los de suelo roto: con un centro y, los últimos, con dos, tres y cuatro por turno
    if (i < n_rotos - n_rotos_varios) {
      mundo.crea(PATAS_EN_ROTO[i % 8], semilla, &suelos, &mando, 1, 0, true);
      continue;
    }
    if (i < n_rotos) {
      int j = i - (n_rotos - n_rotos_varios), n_centros = 2 + j % 3;
      int n_patas = n_centros == 2   ? PATAS_CON_2[j / 3 % 5]
                    : n_centros == 3 ? PATAS_CON_3[j / 3 % 4]
                                     : PATAS_CON_4[j / 3 % 4];
      mundo.crea(n_patas, semilla, &suelos, &mando, n_centros,
                 n_centros == 4 ? (j % 2 ? 2 : j % 6) : 0, true);
      continue;
    }
    // Luego los de siempre. Los últimos lotes son los de varios centros. Con CENTROS 4, de cada 24:
    // 6 con dos, 7 con tres y 11 con cuatro. Con CENTROS 3, de cada 5: 2 con dos y 3 con tres
    int j = i - (n_lotes - n_varios);
    if (j < 0)
      mundo.crea(PATAS_DE_LOTE[i % 8], semilla, &suelos, &mando);
    else if (CENTROS > 3 && j % 24 >= 13) {
      // de los 11 con cuatro centros, el último cuelga del tercero en 7, del segundo en 2 y del
      // primero en 2
      int cual = j % 24 - 13;
      mundo.crea(PATAS_CON_4[(cual + j / 24) % 4], semilla, &suelos, &mando, 4,
                 cual % 11 < 7 ? 2 : cual % 2);
    } else if (CENTROS > 3 ? j % 24 < 6 : j % 5 < 2)
      mundo.crea(PATAS_CON_2[(CENTROS > 3 ? j % 24 + j / 24 * 6 : j / 5) % 5], semilla, &suelos,
                 &mando, 2);
    else
      mundo.crea(PATAS_CON_3[(j * 3 + j / 5) % 4], semilla, &suelos, &mando, 3);
  }
  std::vector<std::unique_ptr<Hilo>> hilos(N_HILOS);
  for (auto& h : hilos) h.reset(new (std::align_val_t(64)) Hilo);
  static PesosTraspuestos traspuestos;
  double tics = tics_previos, empieza = segundos(), ultimo_aviso = empieza;
  double proximo_guardado = opcion("-guarda", 0) > 0 ? tics_previos
                            : tics_previos           ? tics_previos * 1.25
                                                     : 1;
  int ronda = 0;
  auto guarda = [&](std::string nombre, const float* cuales) {
    FILE* f = fopen(nombre.c_str(), "wb");
    fwrite(cuales, 4, N_PESOS, f);
    fwrite(&tics, 8, 1, f);
    fclose(f);
  };
  // Mientras copia, el azar de los ángulos se queda como al empezar: Adam agranda hasta el gradiente
  // más pequeño. Se apunta con la primera corrección
  float log_desv_al_copiar[2];
  bool log_desv_apuntado = false;
  bool copiaba = false;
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
      guarda(nombre, peso);
      proximo_guardado =
          opcion("-guarda", 0) > 0
              ? tics + opcion("-guarda", 0) * (crece_espera += crece_espera * .35 + .02)
              : std::max(tics * 1.25, 1e5);
    }
    double& imita = MAESTRAS.imita;
    double& imita_formula = MAESTRAS.imita_formula;
    if ((MAESTRAS.hay_antes || MAESTRAS.hay_varios || MAESTRAS.hay_especialista) && imita_tics > 0)
      imita = std::min(imita_maximo,
                       std::max(imita_minimo,
                                1 - std::max(0., tics - tics_previos - imita_espera) / imita_tics));
    if (MAESTRAS.hay_formula && formula_tics > 0)
      imita_formula = std::max(
          formula_minimo,
          formula_maximo * (1 - std::max(0., tics - tics_previos - formula_espera) / formula_tics));
    const bool copia = imita_formula > .3 || imita > .3;
    const int n_tandas = copia ? tandas_imita : tandas_solo;
    const int vueltas = copia ? vueltas_imita : vueltas_solo;
    if (copiaba && !copia)  // al dejar de copiar, otro ritmo
      ritmo_aprendizaje = std::min(ritmo_aprendizaje, (double)opcion("-lr2", ritmo_aprendizaje));
    copiaba = copia;
    float desv[2] = {expf(pesos.log_desv[0]), expf(pesos.log_desv[1])};

    // ---------- 2. vivir: cada lote graba su rollo ----------
    paral(n_lotes, [&](int lote, int hilo) {
      Mundo& mundo = *mundos[lote];
      Rollo& rollo = *rollos[lote];
      EstadoR& estado_formula = estados_formula[lote];
      const double imita = MAESTRAS.cuanto(mundo);
      const bool formula = MAESTRAS.ensena_formula(mundo);
      auto sortea_quien_lleva = [&](int k) {
        rollo.la_lleva_ahora[k] = imita > 0 && mundo.azar.uniforme() < MAESTRAS.la_llevan * imita;
      };
      if (sin_empezar[lote]) {
        estado_formula.nace();
        sin_empezar[lote] = 0;
        for (int k = 0; k < W; k++) sortea_quien_lleva(k);
      }
      auto nace_otra = [&](int k) {
        mundo.nace(k);
        estado_formula.nace(k);
        sortea_quien_lleva(k);
      };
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
        // qué habría pedido la maestra
        if (imita > 0 && formula)
          ensena_la_formula(mundo, media, estado_formula, rollo, t);
        else if (imita > 0)
          ensenan_las_redes(mundo, rollo, t);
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
        // en parte de los mundos es la maestra la que mueve el cuerpo, y la red mira: así nota qué
        // se siente al andar así. El azar, algo menor
        rollo.la_llevan[t] = rollo.la_lleva_ahora;
        rollo.pesa_copiar[t] = imita > 0 ? cuanto_pesa_copiar(mundo) : F(1);
        if (imita > 0)
          for (int b = 1; b < n; b++)
            for (int x = 0; x < 2; x++) {
              vf la_lleva =
                  rollo.la_lleva_ahora * (formula && mundo.en_roto() ? mundo.enlazada[b] : F(1));
              accion[b][x] =
                  elige(la_lleva > F(.5f),
                        rollo.media_maestra[t][b][x] + (accion[b][x] - media[b][x]) * F(.6f),
                        accion[b][x]);
            }
        // hacerlo, y ver qué pasa. Las criaturas rotas nacen otra vez; las que acaban por tiempo,
        // todavía no
        memcpy(rollo.accion[t], accion, sizeof accion);
        memcpy(mundo.memoria, memoria_nueva, sizeof memoria_nueva);
        mundo.actua(accion);
        mundo.fisica();
        mundo.azares();
        vi rotos, acabados = mundo.acaba(rotos);
        if (alguno(rotos)) {
          for (int k = 0; k < W; k++)
            if (rotos[k]) nace_otra(k);
        }
        mundo.mide();
        for (int b = 0; b < n; b++)  // romperse cuesta un punto
          rollo.premio[t][b] = elige(rotos, F(-1), acota(mundo.premio[b], -1, 1));
        rollo.acaba[t] = elige(acabados, F(1), F(0));
        if (imita > 0)
          for (int b = 0; b < n; b++)
            for (int k = 0; k < MEM; k++) {
              rollo.memoria_maestra[b][k] *= F(1) - rollo.acaba[t];
              rollo.memoria_segunda[b][k] *= F(1) - rollo.acaba[t];
            }
        vi sin_tiempo = acabados & ~rotos;
        if (alguno(sin_tiempo)) {
          // se acaba el tiempo, no la vida: se añade lo que valía seguir
          piensa_y_valora(pesos, mundo, media, paso);
          for (int b = 0; b < n; b++)
            rollo.premio[t][b] += elige(sin_tiempo, paso.valor[b] * (float)descuento, F(0));
          for (int k = 0; k < W; k++)
            if (sin_tiempo[k]) nace_otra(k);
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
          h->kl = h->n_kl = h->perdida_accion = h->perdida_valor = h->exceso = 0;
        }
        if (vuelta == 0 && tanda == 0)
          for (auto& h : hilos)
            for (int q = 0; q < 2; q++)
              h->error_imita[q] = h->n_imita[q] = h->maestra2[q] = h->a_la_formula[q] =
                  h->mirando[q] = h->a_la_especialista[q] = h->error_memoria = h->n_memoria = 0;
        float inv_varianza[2] = {expf(-2 * pesos.log_desv[0]), expf(-2 * pesos.log_desv[1])};

        // 3b. el gradiente de la tanda, cada hilo el de sus lotes
        paral(hasta - desde, [&](int i, int que_hilo) {
          Hilo& hilo = *hilos[que_hilo];
          int lote = orden[desde + i];
          Rollo& rollo = *rollos[lote];
          const double imita = MAESTRAS.cuanto(*mundos[lote]);
          const bool formula = MAESTRAS.ensena_formula(*mundos[lote]);
          const bool roto = mundos[lote]->en_roto();
          const bool imita_centros = imita > 0 && !formula && !roto;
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
            if (imita_centros)  // que los centros recuerden lo que recordaba la maestra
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
              // de lo que hizo la maestra no se aprende practicando
              vf d_log_prob = elige(empuja, -ventaja * razon, F(0)) * cuenta *
                              (F(1) - rollo.la_llevan[t]) * (float)(1 / n_acciones);
              for (int x = 0; x < 2; x++) {
                // la fórmula no sabe nada de patas sueltas: en suelo roto, esas solo practican
                d_media[t][b][x] =
                    d_log_prob * desvio[x] * inv_varianza[x] *
                    (formula && roto ? F(1) - (float)imita * con_centro : F((float)(1 - imita)));
                if (imita > 0) {
                  compara_con_maestra(rollo, t, b, x, media, cuenta, formula, roto, hilo);
                  // y tirar hacia lo que pide la maestra
                  vf con_prisa = rollo.sentidos_critico[t][b][4] < F(.05f) ? F(0) : F(1);
                  d_media[t][b][x] +=
                      acota(media[b][x] - rollo.media_maestra[t][b][x], -1, 1) * cuenta *
                      rollo.pesa_copiar[t] *
                      (formula && roto
                           ? con_centro * con_prisa
                           : segun_centro(imita_sueltas,
                                          arbol.n_centros > 1 || roto ? 1.f : imita_unidas,
                                          con_centro)) *
                      (float)(imita * imita_fuerza * inv_varianza[x] / n_acciones);
                }
                hilo.gradiente.log_desv[x] +=
                    suma_mundos(d_log_prob * (desvio[x] * desvio[x] * inv_varianza[x] - F(1))) *
                        (float)(1 - imita) -
                    (float)((1 - imita) * entropia * suma_mundos(cuenta) / n_acciones);
                // los músculos no pasan de -1..1: que no pida más
                vf de_mas = media[b][x] - acota(media[b][x], -1, 1);
                d_media[t][b][x] += de_mas * cuenta * (float)(.02 / n_acciones);
                hilo.exceso += suma_mundos(valor_absoluto(de_mas) * cuenta);
              }
              hilo.perdida_accion += suma_mundos(-ventaja * razon * cuenta) / n_acciones;
              const vf practica = cuenta * (F(1) - rollo.la_llevan[t]);
              hilo.kl += suma_mundos((razon - F(1) - log_razon) * practica);
              hilo.n_kl += suma_mundos(practica);
              vf error_valor = paso.valor[b] - rollo.retorno[t][b];
              d_valor[t][b] =
                  acota(error_valor, -tope_critico, tope_critico) * (float)(1.0 / n_valores);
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
            if (imita_centros)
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
        // qué parte llevan ya llena las dos medias, que empiezan en cero
        double arranque1 = 1 - pow((double)conserva1, correcciones),
               arranque2 = 1 - pow((double)conserva2, correcciones);
        for (int i = 0; i < N_PESOS; i++) {
          double x = gradiente[i] * recorte;
          momento1[i] = conserva1 * momento1[i] + (1 - conserva1) * x;
          momento2[i] = conserva2 * momento2[i] + (1 - conserva2) * x * x;
          peso[i] -= ritmo_aprendizaje * (momento1[i] / arranque1) /
                     (sqrt(momento2[i] / arranque2) + 1e-6);
        }
        {  // al principio, la media de los pesos es de menos correcciones
          const float conserva = (float)std::min(conserva_pesos, 1 - 1. / (1 + correcciones * .2));
          for (int i = 0; i < N_PESOS; i++)
            peso_medio[i] = peso_medio[i] * conserva + peso[i] * (1 - conserva);
        }
        if (!log_desv_apuntado) {
          log_desv_apuntado = true;
          log_desv_al_copiar[0] = log_desv_al_copiar[1] = opcion("-ls", pesos.log_desv[0]);
        }
        if (copia)
          for (int x = 0; x < 2; x++) pesos.log_desv[x] = log_desv_al_copiar[x];
        for (int x = 0; x < 2; x++)
          pesos.log_desv[x] = fminf(fmaxf(pesos.log_desv[x], (float)log_desv_minimo), 0.f);
      }
      double kl = kl_ronda / n_kl_ronda;
      if (kl > kl_buscada * 2.5 && imita <= .2 && imita_formula <= .2)
        break;  // ya ha cambiado demasiado
    }
    // el ritmo sube o baja para que la red cambie en cada ronda lo que se busca. Mientras imita
    // no se toca
    double kl = kl_ronda / n_kl_ronda;
    if (imita <= .2 && imita_formula <= .2) {
      if (kl > kl_buscada * 1.6)
        ritmo_aprendizaje = std::max(ritmo_aprendizaje_minimo, ritmo_aprendizaje / 1.4);
      else if (kl < kl_buscada * .6)
        ritmo_aprendizaje = std::min(ritmo_aprendizaje_maximo, ritmo_aprendizaje * 1.2);
    }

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
      if (imita > 0 || imita_formula > 0) {
        double error[2] = {}, maestra2[2] = {}, cuantas[2] = {};
        double a_la_formula[2] = {}, mirando[2] = {}, a_la_especialista[2] = {};
        double error_memoria = 0, n_memoria = 0;
        for (auto& h : hilos) {
          for (int q = 0; q < 2; q++) {
            error[q] += h->error_imita[q];
            maestra2[q] += h->maestra2[q];
            cuantas[q] += h->n_imita[q];
            a_la_formula[q] += h->a_la_formula[q];
            mirando[q] += h->mirando[q];
            a_la_especialista[q] += h->a_la_especialista[q];
          }
          error_memoria += h->error_memoria;
          n_memoria += h->n_memoria;
        }
        printf(
            "       imita %.2f, a la fórmula %.2f: error sueltas %.4f de %.4f (n %.0f), unidas "
            "%.4f de %.4f (n %.0f)\n",
            imita, imita_formula, error[0] / cuantas[0], maestra2[0] / cuantas[0], cuantas[0],
            error[1] / cuantas[1], maestra2[1] / cuantas[1], cuantas[1]);
        printf(
            "       a la fórmula le falla %.3f de lo que mueve; mirando, %.3f; a la especialista, "
            "%.3f\n",
            a_la_formula[0] / std::max(1., a_la_formula[1]), mirando[0] / std::max(1., mirando[1]),
            a_la_especialista[0] / std::max(1., a_la_especialista[1]));
        printf("       memoria de los centros: error %.5f\n",
               error_memoria / std::max(1., n_memoria));
      }
      {
        double premio[2] = {}, cuantos[2] = {};  // en llano (0) y en suelo roto (1)
        for (int l = 0; l < n_lotes; l++) {
          int roto = mundos[l]->en_roto();
          for (int t = 0; t < TICS_ROLLO; t++)
            for (int b = 0; b < mundos[l]->cuerpo.n_piezas(); b++) {
              vf con_centro = rollos[l]->sentidos_critico[t][b][0];
              premio[roto] += suma_mundos(rollos[l]->premio[t][b] * con_centro);
              cuantos[roto] += suma_mundos(con_centro);
            }
        }
        printf("       premio por trozo unido: llano %.4f, roto %.4f\n",
               premio[0] / std::max(1., cuantos[0]), premio[1] / std::max(1., cuantos[1]));
      }
      if (n_rotos) {
        // de 1 a 5, cada clase de suelo con todas las patas; de 6 a 10, perdiendo alguna o
        // quedándose en tres: ver Mundo::caso
        double suma[16] = {}, cuantas[16] = {};
        for (auto& m : mundos)
          for (int caso = 1; caso < 16; caso++) {
            int cual = caso > 10 ? caso - 5 : caso;
            suma[cual] += m->terreno.suma_dureza[caso];
            cuantas[cual] += m->terreno.n_dureza[caso];
            m->terreno.suma_dureza[caso] = m->terreno.n_dureza[caso] = 0;
          }
        auto dureza = [&](int cual) { return suma[cual] / std::max(1., cuantas[cual]); };
        printf(
            "       dureza a la que llega: bloques %.2f grietas %.2f piedras %.2f todo %.2f hondas "
            "%.2f | perdiendo patas: %.2f %.2f %.2f %.2f %.2f\n",
            dureza(1), dureza(2), dureza(3), dureza(4), dureza(5), dureza(6), dureza(7), dureza(8),
            dureza(9), dureza(10));
        if (caida_maxima > 0 && cuantas[1] && cuantas[3] && cuantas[6] && cuantas[8]) {
          // la de bloques y piedras, con todas las patas y con menos
          const double ahora_llega = (suma[1] / cuantas[1] + suma[3] / cuantas[3] +
                                      suma[6] / cuantas[6] + suma[8] / cuantas[8]) /
                                     4;
          dureza_media =
              dureza_media < 0 ? ahora_llega : dureza_media + .4 * (ahora_llega - dureza_media);
          if (dureza_media > dureza_mejor) {
            dureza_mejor = dureza_media;
            memcpy(mejor_medio, peso_medio, sizeof mejor_medio);
          } else if (dureza_media < dureza_mejor - caida_maxima) {
            printf("       se cae (%.3f, llegó a %.3f): vuelve a la mejor\n", dureza_media,
                   dureza_mejor);
            memcpy(peso, mejor_medio, sizeof mejor_medio);
            memcpy(peso_medio, mejor_medio, sizeof mejor_medio);
            memset(momento1, 0, sizeof momento1);
            memset(momento2, 0, sizeof momento2);
            correcciones = 0;
            ritmo_aprendizaje = ritmo_aprendizaje_maximo * .3;
            ritmo_aprendizaje_maximo *= .7;
            dureza_mejor = dureza_media = -1;
          }
        }
      }
      fflush(stdout);
      ultimo_aviso = ahora;
      guarda(salida + "_ult.bin", peso);
      guarda(salida + "_med.bin", peso_medio);
    }
  }
  guarda(salida + "_fin.bin", peso);
}
