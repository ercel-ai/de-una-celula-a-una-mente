// ¿Dan juego tres cazadoras tan rápidas como la presa? Resuelve mapas al azar y mira cuánto
// duran las partidas perfectas.
//   ./viable ancho alto densidad largo_minimo largo_maximo cuantos    (los de genera(), en mapa.h)
#include "exacto.h"
#include <chrono>
int main(int argc, char** argv) {
  int ancho = atoi(argv[1]), alto = atoi(argv[2]);
  double densidad = atof(argv[3]);
  int largo_minimo = atoi(argv[4]), largo_maximo = atoi(argv[5]);
  int cuantos = atoi(argv[6]);
  std::mt19937 generador(7);
  for (int numero_mapa = 0; numero_mapa < cuantos; numero_mapa++) {
    Mapa m = genera(generador, ancho, alto, densidad, largo_minimo, largo_maximo);
    auto empieza = std::chrono::steady_clock::now();
    Exacto exacta(m);
    double segundos =
        std::chrono::duration<double>(std::chrono::steady_clock::now() - empieza).count();
    // salida típica: cazadoras juntas en un sitio, presa donde quiera; y cazadoras al azar
    // turnos que duran; las que no acaban nunca cuentan como 255
    double suma_juntas = 0, suma_azar = 0, mayor = 0;
    int salidas = 3000;
    for (int j = 0; j < salidas; j++) {
      int juntas = generador() % m.N;
      int aguanta = 0;  // turnos, con la presa en el mejor sitio para ella
      for (int p = 0; p < m.N; p++)
        aguanta = std::max<int>(aguanta, exacta.turnos_mueve_presa(juntas, juntas, juntas, p));
      suma_juntas += aguanta;
      int a = generador() % m.N, b = generador() % m.N, c = generador() % m.N;
      int p = generador() % m.N;
      int turnos = exacta.turnos_mueve_presa(a, b, c, p);
      suma_azar += turnos;
      mayor = std::max<double>(mayor, aguanta);
    }
    printf("N=%d muros=%d max=%d sinfin=%.4f juntas(mejor presa)=%.1f max %.0f azar=%.1f  %.1fs\n",
           m.N, ancho * alto - m.N, exacta.max_turnos, exacta.parte_sin_captura,
           suma_juntas / salidas, mayor, suma_azar / salidas, segundos);
    if (numero_mapa == 0) puts(dibuja(m).c_str());
    fflush(stdout);
  }
}
