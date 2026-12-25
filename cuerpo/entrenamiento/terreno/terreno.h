// El suelo roto: bloques a distinta altura, grietas, piedras y todo a la vez. Lo pinta el mismo
// programa para practicar, para el examen y en la página. Lo usan los dos motores, el de libre/ y el
// de ../web.cpp: quien lo incluye tiene que haber incluido antes su cuerpo.h, de donde salen
// CASILLAS_SUELO, LADO_SUELO y Azar.
//
// Es un mapa de alturas, en metros, de LADO_SUELO de lado (24 metros), y se repite. 'dureza' va de 0
// a 1, y al practicar, algo más. La misma semilla da siempre el mismo suelo.
#pragma once
enum Suelo {
  LLANO = 0,
  BLOQUES = 1,  // baldosas de 42 a 95 centímetros, cada una a una altura
  GRIETAS = 2,  // losas de 95 a 170 centímetros, separadas
  PIEDRAS = 3,  // sueltas por el llano; caen al azar y a veces se amontonan
  ROTO = 4      // las tres cosas
};
constexpr float HONDO = .7f;  // metros que baja una grieta. Con poca dureza, menos

// Un muro de ladrillos irregular visto desde arriba: filas de distinto ancho, cada una partida por
// su cuenta.
// Losas, crea y engorda no se renombran: el .wasm lleva dentro sus nombres, y así sale igual que el
// que se midió
struct Losas {
  enum { FILAS = 48, COLUMNAS = 48 };  // las que caben
  int n_filas;
  float borde_fila[FILAS + 1];
  int n_columnas[FILAS];
  float borde_columna[FILAS][COLUMNAS + 1];
  float altura[FILAS][COLUMNAS];  // de 0 a 1

  // menor y mayor: entre qué medidas se sortean los lados de cada losa
  void crea(Azar& azar, float menor, float mayor, float lado) {
    // deja en 'borde' por dónde se corta y devuelve en cuántos trozos
    auto parte = [&](float* borde, int caben) {
      int n = 0;
      borde[0] = 0;
      float x = 0;
      while (n < caben - 1) {
        float largo = azar.entre(menor, mayor);
        if (x + largo > lado - menor * .6f) break;  // la última se queda con lo que sobra
        x += largo;
        borde[++n] = x;
      }
      borde[++n] = lado;
      return n;
    };
    n_filas = parte(borde_fila, FILAS);
    for (int f = 0; f < n_filas; f++) {
      n_columnas[f] = parte(borde_columna[f], COLUMNAS);
      for (int c = 0; c < n_columnas[f]; c++) altura[f][c] = azar.uniforme();
    }
  }
};

// lo que queda de x al quitarle vueltas enteras de tamaño m
static float resto(float x, float m) {
  return x - m * floorf(x / m);
}

// Unas grietas a medida, para practicar: metros de ancho y de hondo, y por cuánto se multiplica el
// tamaño de las losas
struct Grietas {
  float ancho, hondo, losas;
};

// Pinta en 'alturas' un suelo de esa clase. grietas: si se dan, así son, en vez de como toca por la
// dureza
static void pinta_terreno(float* alturas, int clase, float dureza, uint64_t semilla,
                          const Grietas* grietas = nullptr) {
  const float casilla = LADO_SUELO / CASILLAS_SUELO;  // metros
  Azar azar{semilla * 7919ull + clase * 104729ull + 11};
  for (int i = 0; i < CASILLAS_SUELO * CASILLAS_SUELO; i++) alturas[i] = 0;
  if (!clase) return;
  const bool todo = clase == ROTO;
  static thread_local Losas losas;

  // ---------- las losas, y las grietas que las separan ----------
  if (clase == BLOQUES || clase == GRIETAS || todo) {
    // metros entre la losa más alta y la más baja, y de grieta
    const float desnivel = clase == GRIETAS ? 0 : (todo ? .30f : .42f) * dureza;
    const float ancho = clase == BLOQUES ? 0
                        : grietas        ? grietas->ancho
                                         : (todo ? .10f + .28f * dureza : .12f + .42f * dureza);
    const float veces = grietas ? grietas->losas : 1;
    if (clase == GRIETAS)
      losas.crea(azar, .95f * veces, 1.7f * veces, LADO_SUELO);
    else if (todo)
      losas.crea(azar, .7f * veces, 1.4f * veces, LADO_SUELO);
    else
      losas.crea(azar, .42f, .95f, LADO_SUELO);
    const float hondo = grietas ? grietas->hondo : HONDO * fminf(1, .05f + 1.4f * dureza);
    // dónde empieza el muro. Cada fila va corrida respecto a la anterior
    const float corre_y = azar.entre(0, LADO_SUELO), corre_x = azar.entre(0, LADO_SUELO);
    for (int j = 0; j < CASILLAS_SUELO; j++) {
      float y = resto(j * casilla + corre_y, LADO_SUELO);
      int f = 0;
      while (f < losas.n_filas - 1 && y >= losas.borde_fila[f + 1]) f++;
      for (int i = 0; i < CASILLAS_SUELO; i++) {
        float x = resto(i * casilla + corre_x + f * .37f, LADO_SUELO);
        int c = 0;
        while (c < losas.n_columnas[f] - 1 && x >= losas.borde_columna[f][c + 1]) c++;
        float altura = (losas.altura[f][c] - .5f) * desnivel;
        if (ancho > 0) {
          float al_borde =
              fminf(fminf(x - losas.borde_columna[f][c], losas.borde_columna[f][c + 1] - x),
                    fminf(y - losas.borde_fila[f], losas.borde_fila[f + 1] - y));
          // con todo a la vez, solo seis de cada diez losas tienen grieta alrededor
          bool con_grieta = !todo || resto(losas.altura[f][c] * 37.f, 1.f) < .6f;
          if (con_grieta && al_borde < ancho * .5f) altura = -hondo;
        }
        alturas[j * CASILLAS_SUELO + i] = altura;
      }
    }
  }

  // ---------- las piedras: medios huevos algo chatos, girados cada uno a su aire ----------
  const float desnivel = todo ? .30f * dureza : 0;
  if (clase == PIEDRAS || todo) {
    int cuantas = (int)(LADO_SUELO * LADO_SUELO * (todo ? .35f : 1.1f));  // tantas por m²
    for (int p = 0; p < cuantas; p++) {
      float centro_x = azar.entre(0, LADO_SUELO), centro_y = azar.entre(0, LADO_SUELO);
      float radio = azar.entre(.16f, .42f);
      float alto = azar.entre(.35f, 1.f) * (todo ? .32f : .44f) * dureza;
      float estira = azar.entre(.7f, 1.3f);  // de largo, y encoge otro tanto de ancho
      float angulo = azar.entre(0, 3.14159f), ca = cosf(angulo), sa = sinf(angulo);
      int alcance = (int)(radio * 1.35f / casilla) + 2;  // casillas a cada lado
      int ix = (int)(centro_x / casilla), iy = (int)(centro_y / casilla);
      float base =
          alturas[(iy & (CASILLAS_SUELO - 1)) * CASILLAS_SUELO + (ix & (CASILLAS_SUELO - 1))];
      if (base < -.7f * desnivel - .06f) continue;  // ha caído en una grieta: se pierde
      for (int b = -alcance; b <= alcance; b++)
        for (int a = -alcance; a <= alcance; a++) {
          float px = (ix + a) * casilla - centro_x, py = (iy + b) * casilla - centro_y;
          float x = (px * ca + py * sa) / estira, y = (py * ca - px * sa) * estira;
          float lejos2 = (x * x + y * y) / (radio * radio);  // 0 en medio y 1 en el borde
          if (lejos2 >= 1) continue;
          float sube = alto * sqrtf(1 - lejos2 * lejos2);
          float& suelo = alturas[((iy + b) & (CASILLAS_SUELO - 1)) * CASILLAS_SUELO +
                                 ((ix + a) & (CASILLAS_SUELO - 1))];
          if (suelo > -.7f * desnivel - .06f && base + sube > suelo) suelo = base + sube;
        }
    }
  }
}

// El mismo suelo tal como lo nota por debajo una bola de ese radio: por una grieta más estrecha que
// ella no se cuela. Son 22 centímetros, los de un centro
static void engorda(const float* alturas, float* de_bola, float radio = .22f) {
  const float casilla = LADO_SUELO / CASILLAS_SUELO;
  int alcance = (int)(radio / casilla);
  for (int j = 0; j < CASILLAS_SUELO; j++)
    for (int i = 0; i < CASILLAS_SUELO; i++) {
      float toca = alturas[j * CASILLAS_SUELO + i];
      for (int b = -alcance; b <= alcance; b++)
        for (int a = -alcance; a <= alcance; a++) {
          float queda = radio * radio - (a * a + b * b) * casilla * casilla;
          if (queda <= 0) continue;
          float altura = alturas[((j + b) & (CASILLAS_SUELO - 1)) * CASILLAS_SUELO +
                                 ((i + a) & (CASILLAS_SUELO - 1))] +
                         sqrtf(queda) - radio;
          if (altura > toca) toca = altura;
        }
      de_bola[j * CASILLAS_SUELO + i] = toca;
    }
}

// Una plazoleta llana de la que se sale, con el centro en (x, y): llana del todo hasta el radio
// 'llano', y desde ahí sube o baja poco a poco hasta el suelo que había en el radio 'borde'
static void allana(float* alturas, float x, float y, float llano, float borde) {
  const float casilla = LADO_SUELO / CASILLAS_SUELO;
  int alcance = (int)(borde / casilla) + 2;
  int ix = (int)floorf((x + LADO_SUELO * .5f) / casilla);
  int iy = (int)floorf((y + LADO_SUELO * .5f) / casilla);
  for (int b = -alcance; b <= alcance; b++)
    for (int a = -alcance; a <= alcance; a++) {
      float px = (ix + a) * casilla - LADO_SUELO * .5f - x;
      float py = (iy + b) * casilla - LADO_SUELO * .5f - y;
      float queda = (sqrtf(px * px + py * py) - llano) / (borde - llano);
      queda = queda < 0 ? 0 : queda > 1 ? 1 : queda;
      queda = queda * queda * (3 - 2 * queda);
      alturas[((iy + b) & (CASILLAS_SUELO - 1)) * CASILLAS_SUELO +
              ((ix + a) & (CASILLAS_SUELO - 1))] *= queda;
    }
}
