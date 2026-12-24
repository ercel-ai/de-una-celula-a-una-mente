// El mundo de los primeros cálculos exactos (dos.cpp, lento.cpp, viable.cpp), de cualquier medida:
// rejilla hexagonal, con las filas impares desplazadas media celda. Los huecos forman islas;
// siempre conexo. El que usan la red y el examen es Mundo, en cerebro.h, con las mismas palabras:
// celda, un hexágono cualquiera; sitio, uno que es suelo.
#pragma once
#include <vector>
#include <random>
#include <cstdint>
#include <cstring>
#include <algorithm>
#include <string>
#include <array>
using std::vector;
struct Mapa {
  int ancho, alto, N;                  // celdas de la rejilla; N: sitios
  vector<uint8_t> libre;               // [celda]: 1 si es suelo
  vector<int> sitio_de, celda_de;      // de celda a sitio (-1, hueco) y al revés
  vector<std::array<int, 7>> vecinos;  // [sitio]: a dónde se puede ir; el 0 es quedarse
  vector<int> n_vecinos;
  vector<uint8_t> distancia;  // [desde * N + hasta], en movimientos
  // Celda vecina en una de las seis direcciones; -1 si se sale
  static int vecina(int ancho, int alto, int celda, int direccion) {
    int fila = celda / ancho, columna = celda % ancho, impar = fila & 1;
    static const int mueve_fila[6] = {0, -1, -1, 0, 1, 1};
    static const int mueve_columna[2][6] = {{1, 0, -1, -1, -1, 0}, {1, 1, 0, -1, 0, 1}};
    int otra_fila = fila + mueve_fila[direccion];
    int otra_columna = columna + mueve_columna[impar][direccion];
    return otra_fila < 0 || otra_columna < 0 || otra_fila >= alto || otra_columna >= ancho
               ? -1
               : otra_fila * ancho + otra_columna;
  }
  // Con ancho, alto y libre ya puestos, numera los sitios y calcula las distancias. Devuelve false
  // si no hay ninguno o si el mapa está partido
  bool cierra() {
    N = 0;
    sitio_de.assign(ancho * alto, -1);
    celda_de.clear();
    for (int i = 0; i < ancho * alto; i++)
      if (libre[i]) {
        sitio_de[i] = N++;
        celda_de.push_back(i);
      }
    if (!N) return false;
    vecinos.assign(N, {});
    n_vecinos.assign(N, 0);
    for (int n = 0; n < N; n++) {
      vecinos[n][n_vecinos[n]++] = n;
      for (int k = 0; k < 6; k++) {
        int celda = vecina(ancho, alto, celda_de[n], k);
        if (celda >= 0 && libre[celda]) vecinos[n][n_vecinos[n]++] = sitio_de[celda];
      }
    }
    // distancias: desde cada sitio, una búsqueda en anchura
    distancia.assign((size_t)N * N, 255);
    vector<int> cola(N);
    for (int desde = 0; desde < N; desde++) {
      uint8_t* dist = &distancia[(size_t)desde * N];
      int leidos = 0, puestos = 0;
      cola[puestos++] = desde;
      dist[desde] = 0;
      while (leidos < puestos) {
        int sitio = cola[leidos++];
        for (int k = 1; k < n_vecinos[sitio]; k++) {
          int vecino = vecinos[sitio][k];
          if (dist[vecino] == 255) {
            dist[vecino] = dist[sitio] + 1;
            cola[puestos++] = vecino;
          }
        }
      }
      if (puestos < N) return false;
    }
    return true;
  }
};
// Un mapa con islas de hueco: caminos torcidos que no se tocan entre sí, de largo_minimo a
// largo_maximo pasos; uno de cada cuatro, de dos celdas de grueso. densidad: qué parte del mapa se
// quiere que sea hueco, de 0 a 1. generador() da un entero al azar
template <class Generador>
Mapa genera(Generador& generador, int ancho, int alto, double densidad, int largo_minimo,
            int largo_maximo) {
  auto entero = [&](int n) { return (int)(generador() % n); };  // de 0 a n-1
  for (;;) {
    Mapa m;
    m.ancho = ancho;
    m.alto = alto;
    m.libre.assign(ancho * alto, 1);
    vector<int> isla(ancho * alto, -1);  // a qué isla pertenece cada celda; -1, a ninguna
    int huecos = 0, huecos_pedidos = densidad * ancho * alto, esta_isla = 0;
    for (int intento = 0; intento < 4000 && huecos < huecos_pedidos; intento++) {
      int largo = largo_minimo + entero(largo_maximo - largo_minimo + 1);
      int celda = entero(ancho * alto), direccion = entero(6);
      vector<int> camino;
      bool sirve = true;
      int gruesa = entero(4) == 0;  // dos celdas de grueso en vez de una
      // celda que no está en el borde ni toca otra isla
      auto vale = [&](int c) {
        if (c < 0) return false;
        int fila = c / ancho, columna = c % ancho;
        if (fila == 0 || columna == 0 || fila == alto - 1 || columna == ancho - 1) return false;
        if (isla[c] >= 0 && isla[c] != esta_isla) return false;
        for (int j = 0; j < 6; j++) {
          int vecina = Mapa::vecina(ancho, alto, c, j);
          if (vecina >= 0 && isla[vecina] >= 0 && isla[vecina] != esta_isla) return false;
        }
        return true;
      };
      for (int i = 0; i < largo && sirve; i++) {
        if (!vale(celda)) {
          sirve = i >= largo_minimo;
          break;
        }
        camino.push_back(celda);
        if (gruesa) {
          int al_lado = Mapa::vecina(ancho, alto, celda, (direccion + 1) % 6);
          if (vale(al_lado)) camino.push_back(al_lado);
        }
        int giro = entero(10);
        if (giro < 2)
          direccion = (direccion + 1) % 6;
        else if (giro < 4)
          direccion = (direccion + 5) % 6;
        celda = Mapa::vecina(ancho, alto, celda, direccion);
      }
      if (!sirve || (int)camino.size() < largo_minimo) continue;
      for (int c : camino)
        if (isla[c] != esta_isla) {
          isla[c] = esta_isla;
          m.libre[c] = 0;
          huecos++;
        }
      esta_isla++;
    }
    if (m.cierra()) return m;
  }
}
// El mapa en letras: '.', suelo; '#', hueco; H, una cazadora; o, la presa
inline std::string dibuja(const Mapa& m, vector<int> cazadoras = {}, int presa = -1) {
  std::string texto;
  for (int fila = 0; fila < m.alto; fila++) {
    if (fila & 1) texto += ' ';
    for (int columna = 0; columna < m.ancho; columna++) {
      int celda = fila * m.ancho + columna;
      char letra = m.libre[celda] ? '.' : '#';
      if (m.libre[celda]) {
        for (int cazadora : cazadoras)
          if (m.sitio_de[celda] == cazadora) letra = 'H';
        if (m.sitio_de[celda] == presa) letra = 'o';
      }
      texto += letra;
      texto += ' ';
    }
    texto += '\n';
  }
  return texto;
}
