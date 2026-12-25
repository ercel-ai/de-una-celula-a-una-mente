// Comprueba que la regla rápida (rapida.h) es la de siempre (AManoG, en grande.h): que cuenta los
// mismos turnos y elige las mismas jugadas, en mundos y situaciones al azar. Dice también cuánto
// tarda cada una. Un minuto, casi todo de la lenta.
//   g++ -O3 -march=native -ffast-math -std=c++20 comprueba.cpp -o comprueba
//   ./comprueba [mundos] [regla]
//   mundos: 30, si no se dice: 600.000 cuentas y 360 jugadas. regla: la del examen, si no se dice
// Sale con error si algo es distinto.
#include "../arbolg.h"
#include "../mundosg.h"
#include "../mira.h"
#include <chrono>
#include <cstdio>
#include <cstdlib>
#include <memory>
constexpr int CAZADORAS = 6, CUENTAS_POR_MUNDO = 20000, JUGADAS_POR_MUNDO = 12;
// Suma en 'segundos' lo que tarda en hacer una cosa, y devuelve lo que salga de ella
template <class Cosa>
static auto cronometra(double& segundos, const Cosa& cosa) {
  auto empieza = std::chrono::steady_clock::now();
  auto sale = cosa();
  segundos += std::chrono::duration<double>(std::chrono::steady_clock::now() - empieza).count();
  return sale;
}
int main(int argc, char** argv) {
  VEL = 3;
  const int n_mundos = argc > 1 ? atoi(argv[1]) : 30;
  // los pesos se leen de un texto, como en medirg.cpp. Si el compilador los sabe de antemano,
  // redondea el último decimal de otra manera en cada una
  AManoG pesos;
  int cuantas_mira = 0;
  const char* ajuste = argc > 2 ? argv[2] : "regla:.6:8:256";
  sscanf(ajuste, "regla:%f:%d:%d", &pesos.peso_lejos, &pesos.cuantas, &cuantas_mira);

  Azar azar;
  azar.estado = 12345;
  auto m = std::make_unique<MundoG>();
  auto bits = std::make_unique<MapaBits>();
  auto historia = std::make_unique<HistoriaG>();
  historia->limpia();  // ninguna situación ha salido antes
  long cuentas = 0, cuentas_distintas = 0, jugadas = 0, jugadas_distintas = 0;
  // [0, la lenta; 1, la rápida]
  double en_cuentas[2] = {}, en_jugadas[2] = {};
  auto al_azar = [&] {
    EstadoG s;
    for (int i = 0; i < CAZADORAS; i++) s.cazadora[i] = azar.entero(m->N);
    s.presa = azar.entero(m->N);
    s.tipo = 1;
    return s;
  };
  for (int mundo = 0; mundo < n_mundos; mundo++) {
    if (mundo % 3 == 2)
      generaG(*m, azar, 26, 16);
    else
      generaG(*m, azar, 30, 18);
    bits->prepara(*m);

    // los turnos: uno de cada dos mundos, contando los pasos de cuatro cazadoras y no de todas
    AManoG lenta = pesos;
    if (mundo % 2 == 0) lenta.cuantas = 4;
    const AManoRapida rapida{lenta, bits.get()};
    for (int i = 0; i < CUENTAS_POR_MUNDO; i++) {
      EstadoG s = al_azar();
      s.tipo = azar.entero(4);
      float una = cronometra(en_cuentas[0], [&] { return lenta.turnos(*m, CAZADORAS, s); });
      float otra = cronometra(en_cuentas[1], [&] { return rapida.turnos(*m, CAZADORAS, s); });
      cuentas_distintas += una != otra;
      cuentas++;
    }

    // las jugadas, mirando la respuesta de la presa
    for (int i = 0; i < JUGADAS_POR_MUNDO; i++) {
      EstadoG s;
      do s = al_azar();
      while (cazada(s, CAZADORAS));
      auto mueve = [&](const MapaBits* con) {
        EstadoG despues = s;
        caza_mirando(Regla{pesos, con}, *m, CAZADORAS, despues, *historia, cuantas_mira);
        return despues;
      };
      EstadoG una = cronometra(en_jugadas[0], [&] { return mueve(nullptr); });
      EstadoG otra = cronometra(en_jugadas[1], [&] { return mueve(bits.get()); });
      bool distinta = false;
      for (int k = 0; k < CAZADORAS; k++) distinta |= una.cazadora[k] != otra.cazadora[k];
      jugadas_distintas += distinta;
      jugadas++;
    }
  }
  printf("cuentas: %ld, distintas %ld; %.2f y %.2f millonésimas de segundo\n", cuentas,
         cuentas_distintas, 1e6 * en_cuentas[0] / cuentas, 1e6 * en_cuentas[1] / cuentas);
  printf("jugadas: %ld, distintas %ld; %.1f y %.1f milésimas\n", jugadas, jugadas_distintas,
         1e3 * en_jugadas[0] / jugadas, 1e3 * en_jugadas[1] / jugadas);
  return cuentas_distintas || jugadas_distintas;
}
