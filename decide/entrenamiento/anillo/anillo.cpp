// El examen de la página con tres puertas más, para que la presa perfecta pueda jugar contra el
// motor de la película, que lleva su propia cuenta de la partida. Se compila con compila.sh.
#include "../examen_web.cpp"

// El sitio que le toca a una celda de la hoja: el examen da celdas y el motor quiere sitios
EXPORTA(sitio) int sitio(int celda) {
  return mapa.sitio_de[celda];
}

// A qué sitio iría la presa perfecta desde una situación cualquiera
EXPORTA(perfecta) int perfecta(int a, int b, int c, int presa, int tipo) {
  Estado s;
  s.cazadora[0] = a;
  s.cazadora[1] = b;
  s.cazadora[2] = c;
  s.presa = presa;
  s.tipo = tipo;
  mueve_presa_perfecta(s);
  return s.presa;
}

// Cuántos pasos hay de un sitio a otro
EXPORTA(lejos) int lejos(int desde, int hasta) {
  return mapa.distancia[desde][hasta];
}
