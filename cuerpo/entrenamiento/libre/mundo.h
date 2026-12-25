// El mundo en el que aprende: cuerpos al azar, suelos, empujones, patas que se pierden y se
// recuperan. Es el de ../mundo.h, con cuerpos de uno o de varios centros. Con varios, casi siempre
// ve la luz (hacia dónde hay que ir) uno solo, 'centro_que_ve'; a los demás les tiene que llegar
// por los mensajes. Si se le pide, los suelos están rotos (../terreno/terreno.h) y las patas se
// pierden de otra manera: es como practicó la que cruza el suelo roto.
//
// Cada Mundo lleva W mundos a la vez, con una criatura en cada uno. El índice 'mundo' dice cuál,
// e i, la pata. Cada pieza pide dos ángulos: el 0, en vertical (y); el 1, en horizontal (z).
#pragma once
#include "red.h"
#ifndef SIN_TERRENO  // el motor de antes del suelo roto: ver cuerpo.h
#  include "../terreno/terreno.h"
#endif
#ifndef __wasm__
#  include <vector>
#endif
constexpr float DT = 1 / 30.f;        // segundos entre dos decisiones: un tic
constexpr int SUBPASOS = 8;           // de la física en cada tic
constexpr float VUELTA = 6.2831853f;  // en radianes

#ifndef __wasm__
#  ifndef SIN_TERRENO
// Los suelos rotos en los que se practica: de cada clase, once durezas y cuatro sitios. Hay una
// clase que no sale en el examen, PROFUNDAS: grietas anchas entre losas grandes que, según sube la
// dureza, se van haciendo más hondas y las losas más pequeñas
enum { DUREZAS = 11, SITIOS = 4, PROFUNDAS = 5, CLASES = 5 };
#  endif
// Los relieves en los que practica: mapas de alturas, en metros, de CASILLAS_SUELO de lado
struct Suelos {
  std::vector<std::vector<float>> relieves;
#  ifndef SIN_TERRENO
  // los rotos, y los mismos como los nota un centro. Cuál es cuál: ver cual_roto
  std::vector<std::vector<float>> rotos, rotos_de_bola;
  static int cual_roto(int clase, int dureza, int sitio) {
    return ((clase - 1) * DUREZAS + dureza) * SITIOS + sitio;
  }
  void crea_rotos(uint64_t semilla) {
    rotos.assign(CLASES * DUREZAS * SITIOS, std::vector<float>(CASILLAS_SUELO * CASILLAS_SUELO));
    rotos_de_bola = rotos;
    for (int clase = 1; clase <= CLASES; clase++)
      for (int d = 0; d < DUREZAS; d++)
        for (int sitio = 0; sitio < SITIOS; sitio++) {
          const int c = clase - 1, i = cual_roto(clase, d, sitio);
          const float dureza = .05f + .1f * d;
          Azar azar{semilla * 31 + c * 100 + d * 7 + sitio};
          // de más anchas y más o menos hondas que en el examen
          Grietas grietas;
          grietas.ancho = azar.entre(.15f, .5f);
          grietas.hondo = .08f + .6f * dureza;
          grietas.losas = azar.entre(1, 1.3f);
          if (clase == PROFUNDAS) {
            grietas.ancho = azar.entre(.26f, .45f);
            grietas.hondo = .26f + .44f * fminf(dureza, 1);
            grietas.losas = 1 + 2.2f * (1 - fminf(dureza, 1));
          }
          if (clase == ROTO) grietas.ancho *= .8f;
          // con todo a la vez, la mitad de los sitios son como los del examen
          const bool a_medida =
              clase == GRIETAS || clase == PROFUNDAS || (clase == ROTO && sitio % 2);
          pinta_terreno(rotos[i].data(), clase == PROFUNDAS ? GRIETAS : clase, dureza,
                        semilla + c * 1000 + d * 10 + sitio, a_medida ? &grietas : nullptr);
          engorda(rotos[i].data(), rotos_de_bola[i].data());
        }
  }
#  endif
  void crea(int cuantos, uint64_t semilla) {
    Azar azar{semilla};
    relieves.assign(cuantos, std::vector<float>(CASILLAS_SUELO * CASILLAS_SUELO));
    for (int i = 0; i < cuantos; i++) {
      auto& alturas = relieves[i];
      int tipo = i % 4;
      // suma una ondulación suave: alturas al azar en una malla de nudos x nudos, y curvas entre
      // ellas
      auto ondula = [&](int nudos, float altura) {
        std::vector<float> malla(nudos * nudos);
        for (auto& x : malla) x = azar.entre(-1, 1);
        for (int j = 0; j < CASILLAS_SUELO; j++)
          for (int k = 0; k < CASILLAS_SUELO; k++) {
            float fx = (float)k * nudos / CASILLAS_SUELO, fy = (float)j * nudos / CASILLAS_SUELO;
            int x0 = (int)fx, y0 = (int)fy;
            fx -= x0;
            fy -= y0;
            fx = fx * fx * (3 - 2 * fx);
            fy = fy * fy * (3 - 2 * fy);
            auto nudo = [&](int x, int y) { return malla[(y % nudos) * nudos + (x % nudos)]; };
            alturas[j * CASILLAS_SUELO + k] +=
                altura * ((nudo(x0, y0) * (1 - fx) + nudo(x0 + 1, y0) * fx) * (1 - fy) +
                          (nudo(x0, y0 + 1) * (1 - fx) + nudo(x0 + 1, y0 + 1) * fx) * fy);
          }
      };
      if (tipo == 0) {  // colinas
        ondula(8, .8f);
        ondula(16, .25f);
      }
      if (tipo == 1) {  // lomas pequeñas
        ondula(16, .35f);
        ondula(32, .16f);
      }
      if (tipo == 2) {  // terrazas, con escalones de 12 centímetros
        ondula(8, .7f);
        ondula(16, .4f);
        for (auto& x : alturas) x = roundf(x / .12f) * .12f;
      }
      if (tipo == 3) {  // baches
        ondula(32, .12f);
        ondula(64, .10f);
      }
    }
  }
};
#else
// En el navegador hay un solo relieve, que escribe la página, y no hay std::vector: esto se le
// parece lo justo para que Mundo no note la diferencia
struct Relieve {
  const float* alturas;
  const float* data() const { return alturas; }
};
struct Suelos {
  struct {
    Relieve x[1];
    int size() const { return 1; }
    const Relieve& operator[](int i) const { return x[i]; }
  } relieves;
};
#endif

// Estas cuatro se pueden cambiar al compilar, con -DNOMBRE=valor
#ifndef TOPE_SUELTA
#  define TOPE_SUELTA .25f  // m/s con los que una pata suelta gana un 1 por avanzar (ver premios)
#endif
#ifndef ROD0
#  define ROD0 1.f  // cómo nacen las rodillas: 1, bien; -1, con los cables cruzados
#endif
#ifndef SUELTAS
#  define SUELTAS .2f  // en qué parte de los mundos solo hay patas sueltas
#endif
#ifndef RUMBO0
#  define RUMBO0 1.f  // valor de RUMBO al empezar
#endif
// dificultad de cada cosa, 0..1
struct Mando {
  float suelo = 0;   // el relieve
  float rotura = 0;  // patas que se sueltan y que vuelven
  float empuje = 0;  // empujones
  float cable = 0;   // rodillas con los cables cruzados
};
// Lo que se ajusta en cada entrenamiento del suelo roto: qué practica y cuánto vale o cuesta cada
// cosa. Aquí están los valores de siempre, con los que no cambia nada; los de cada uno, en su orden
// (../terreno/ordenes). En el motor de antes no se pueden mover
#ifdef SIN_TERRENO
#  define AJUSTE static constexpr
#else
#  define AJUSTE static
#endif
// qué suelos. 1: tantas grietas como bloques. 2: con todas las patas, sobre todo grietas; perdiendo
// patas, sobre todo bloques y piedras
AJUSTE int MEZCLA = 0;
AJUSTE float YASABE = 0;               // 1: empieza por durezas más altas
AJUSTE float PIERDE = 0, JUNTAS = 0;   // en qué parte de los mundos pierde patas, y si se queda en
                                       // tres, en cuántos de esos son vecinas
AJUSTE float VMIN = 0, VMAX = 1.2f;    // entre qué velocidades se le pide (m/s)
AJUSTE float CORTE = 0;                // si se atasca, probabilidad de cambiarla por otra
AJUSTE float ARRASTRA = .12f;          // lo que cuesta arrastrar un pie apoyado, por m/s
AJUSTE float ALZA = 0, ALTO = .24f;    // lo que gana al posarlo por cada metro que lo levantó, y
                                       // cuántos metros se le cuentan como mucho
AJUSTE float HOYO = 0;                 // lo que cuesta tenerlo metido en una grieta, por metro
AJUSTE float VALLE = 0;                // mayor que 0: pasarse de rápida no sale peor que pararse
AJUSTE float COSTE = 1, AVANCE = 1;    // en suelo roto, por cuánto se multiplica lo que cuesta
                                       // moverse y lo que vale avanzar
AJUSTE float COSTEL = 1, AVANCEL = 1;  // lo mismo, en los mundos de siempre
// RUMBO 1: todas las piezas saben hacia dónde ir; 0: solo el centro. CIEGAS: al practicar, en
// qué parte de los mundos solo lo sabe el centro
static float RUMBO = RUMBO0, CIEGAS = 0.f;

struct Mundo {  // W mundos con el mismo árbol de piezas
  Cuerpo cuerpo;
  Azar azar;
  vf memoria[PIEZAS][MEM];
  // lo que nota cada pieza, y lo que además ve el crítico al puntuar: las listas, en mide()
  vf sentidos[PIEZAS][SENT], sentidos_critico[PIEZAS][SENT_CRITICO];
  // a dónde va cada parte (0, el cuerpo; 1+i, la pata i si va suelta): dirección y m/s que se
  // piden
  Vec3 meta[1 + PATAS];
  vf rapidez[1 + PATAS];
  // los dos ángulos que pidió la red, de -1 a 1, en este tic y en el anterior
  vf accion[PIEZAS][2], accion_previa[PIEZAS][2];
  Forma forma[W];
  // segundos: los que lleva, a los que se cambia por otra criatura, y los que faltan para otra meta
  float vida[W], vida_maxima[W], falta_meta[W][1 + PATAS];
  const Suelos* suelos;
  Mando* mando;
  vf tiempo_aire[PIEZAS];  // segundos que lleva cada pie sin tocar el suelo
#ifndef SIN_TERRENO
  vf altura_paso[PIEZAS];  // y lo más alto que ha pasado en ese tiempo, en metros
#endif
  // -1: los cables de esa rodilla están cruzados y dobla al revés de lo que se le pide
  vf sentido_rodilla[PIEZAS];
#ifndef SIN_TERRENO
  // Lo que lleva cada mundo cuando se practica en suelo roto. Las durezas van por caso: ver caso()
  struct {
    bool activo = false;  // ¿se practica en suelo roto? Vale para todo el lote
    vf roto;              // 1 en los mundos que lo tienen roto; sin activar, ninguno
    vf dureza_critico;    // lo que se le dice al crítico: de 0,5 a 1,5
    int clase[W];         // de suelo: ver terreno.h y PROFUNDAS
    float dureza[W][16];  // de 0 a 1,08. Sube si avanza y baja si se atasca
    // metros que ha avanzado y que se le han pedido, y segundos que lleva atascada
    float avanzado[W], pedido[W], atascada[W];
    bool se_cambia[W];                     // está atascada y le toca cambiarse por otra
    double suma_dureza[16], n_dureza[16];  // medidas para el cuaderno
    int pierde[W], por_soltar[W];          // cuántas patas pierde, y cuántas le quedan por soltar
    int vecinas[W];                        // desde qué pata van las tres que quedan; -1, da igual
    float cuando_suelta[W];                // la siguiente, en segundos de vida
  } terreno;
#endif
  vf premio[PIEZAS];
  vf sin_uso_1[PIEZAS];  // nadie lo lee ni lo escribe
  // del conjunto de piezas unidas al que pertenece cada una: velocidad, masa y altura
  vf vel_conjunto[PIEZAS][3], masa_conjunto[PIEZAS], altura_conjunto[PIEZAS];
  vf sin_uso_2[PIEZAS];  // nadie lo lee ni lo escribe
  // medidas para el cuaderno: sumas, y de cuántas veces. avance: m/s hacia la meta partidos por
  // los que se le exigen (ver premios), en cuerpos de un centro; el índice es cuántas patas le
  // quedan. avance_varios: lo mismo, en los de varios centros en que la luz la ve uno solo.
  // avance_suelta: m/s de las patas sueltas. altura: metros del suelo al primer centro
  double suma_avance[8], n_avance[8], suma_avance_suelta, n_avance_suelta, suma_altura, n_altura;
  double suma_avance_varios, n_avance_varios;
  vf enlazada[PIEZAS];   // 1 si la pieza sigue unida, directa o indirectamente, al primer centro
  int centro_que_ve[W];  // cuál de los centros ve la luz; -1, todos
  vf rumbo;              // 1 en los mundos en que todas las piezas saben hacia dónde ir
  vf guia[PIEZAS][3];    // la meta por la rapidez, en los ejes de cada pieza

  // ---------- sorteos ----------
  // cómo están los cables de las rodillas: todos bien, todos cruzados o cada uno a su suerte
  void cables(int mundo) {
    float suerte = azar.uniforme();
    for (int i = 0; i < PATAS; i++) {
      float sentido = suerte < .45f   ? 1.f
                      : suerte < .75f ? -1.f
                                      : (azar.uniforme() < .5f ? 1.f : -1.f);
      if (i < cuerpo.arbol.n_patas) sentido_rodilla[cuerpo.arbol.cadera[i] + 1][mundo] = sentido;
    }
  }
  // meta nueva para una parte: 0, el cuerpo; 1+i, la pata i si va suelta. A veces, quedarse quieta
  void meta1(int mundo, int parte) {
    float angulo = azar.entre(0, 6.2832f), suerte = azar.uniforme();
    float metros_por_segundo = suerte < (en_roto() ? .04f : .12f) ? 0
                               : parte                            ? azar.entre(.15f, .6f)
                               : en_roto() ? azar.entre(VMIN > 0 ? VMIN : VMAX * .5f, VMAX)
                                           : azar.entre(.3f, 1.35f);
    pon(meta[parte], mundo, cosf(angulo), sinf(angulo), 0);
    rapidez[parte][mundo] = metros_por_segundo;
    falta_meta[mundo][parte] = en_roto() ? azar.entre(4, 14) : azar.entre(2.5f, 8);
  }
  void suelta(int mundo, int pieza) { cuerpo.unida[pieza][mundo] = 0; }
  // vuelve a unir una pieza a su padre, y a ella todas las que van detrás en esa pata
  void une(int mundo, int pieza) {
    int pata = cuerpo.arbol.pata[pieza], tramo = cuerpo.nivel(pieza) - 1;
    cuerpo.unida[pieza][mundo] = 1;
    cuerpo.rigidez[pieza][mundo] = 1;
    colocaPata(cuerpo, mundo, pata, tramo, azar.entre(-.3f, .3f), azar.entre(-.3f, .3f));
    for (int otro = tramo + 1; otro < SEG; otro++)
      cuerpo.unida[cuerpo.arbol.cadera[pata] + otro][mundo] = 1;
  }

  // ---------- practicar en suelo roto ----------
#ifdef SIN_TERRENO
  // en el motor de antes no hay nada de esto
  static constexpr bool en_roto() { return false; }
  static vf suelo_roto() { return F(0); }
  static vf dureza_critico() { return F(0); }
  static vf desvio_de(vf referencia) { return referencia; }
  static void premia_levantar(vf*) {}
  void prepara_terreno(bool, uint64_t) {}
  void sortea_terreno(int) {}
  void pon_terreno(int) {}
  void sortea_perdidas(int) {}
  void pierde_patas(int) {}
  bool apunta_avance(int, float, float) { return false; }
  bool se_cambia(int) const { return false; }
#else
  bool en_roto() const { return terreno.activo; }
  vf suelo_roto() const { return terreno.roto; }
  vf dureza_critico() const { return terreno.dureza_critico; }
  static vf desvio_de(vf referencia) { return maximo(referencia, F(VALLE)); }
  // a cada pata: lo que gana cuando posa el pie, por lo que lo levantó sobre el suelo de debajo, y
  // lo que pierde por tenerlo metido en una grieta
  void premia_levantar(vf* por_pata) {
    for (int i = 0; i < cuerpo.n_patas; i++) {
      int pie = cuerpo.arbol.cadera[i] + SEG - 1;
      vf suelo;
      Vec3 normal, punta = cuerpo.pos[pie] + cuerpo.eje[pie] * cuerpo.medio_largo[pie];
      cuerpo.mide_suelo(punta, suelo, normal, true);
      vf levantado = punta.z - suelo - cuerpo.radio[pie];
      vi toca = cuerpo.apoyo[pie][0] > F(1);
      por_pata[i] = elige(toca & (tiempo_aire[pie] > F(.09f)),
                          acota(altura_paso[pie], 0, ALTO) * F(ALZA), F(0)) *
                    enlazada[pie] * elige(rapidez[0] < F(.05f), F(0), F(1));
      altura_paso[pie] = elige(toca, F(0), maximo(altura_paso[pie], levantado));
      por_pata[i] -= acota(-levantado - F(.05f), 0, .35f) * F(HOYO) * enlazada[pie];
    }
  }

  // al crear el lote: desde qué durezas empieza cada mundo
  void prepara_terreno(bool activo, uint64_t semilla) {
    terreno.activo = cuerpo.suelo_roto = activo;
    for (int mundo = 0; mundo < W; mundo++)
      for (int c = 0; c < 16; c++) {
        const float reparto = (float)((mundo * 7 + c * 3 + (int)(semilla % 13)) % 16) / 16;
        const int clase = c ? (c - 1) % 5 : 0;  // 0, bloques; 2, piedras
        const bool faciles = clase == 0 || clase == 2;
        float& dureza = terreno.dureza[mundo][c];
        if (!activo)
          dureza = 0;
        else if (YASABE)
          dureza = (faciles ? .3f + .7f * reparto : .1f + .4f * reparto) * (c > 5 ? .85f : 1.f);
        else
          dureza = .02f + .35f * reparto;
      }
  }
  // la dureza se lleva por separado según la clase de suelo y si no pierde patas, pierde alguna o
  // se queda en tres
  int caso(int mundo) const {
    const Arbol& arbol = cuerpo.arbol;
    const int pierde = terreno.pierde[mundo];
    const bool en_tres = arbol.n_patas - pierde <= 3 * arbol.n_centros;
    return terreno.clase[mundo] + 5 * (pierde <= 0 ? 0 : en_tres ? 2 : 1);
  }
  // al acabar una vida: si ha avanzado bastante de lo que se le pidió, la próxima será más dura
  void ajusta_dureza(int mundo) {
    if (!terreno.activo || !terreno.clase[mundo] || terreno.pedido[mundo] < 2.5f) return;
    const int c = caso(mundo);
    float parte = terreno.avanzado[mundo] / terreno.pedido[mundo];
    float& dureza = terreno.dureza[mundo][c];
    if (parte > .62f)
      dureza += .13f;
    else if (parte > .5f)
      dureza += .04f;
    else if (parte < .33f)
      dureza -= .06f;
    if (dureza < 0) dureza = 0;
    if (dureza > 1.08f) dureza = azar.entre(.2f, 1.08f);  // ya puede con todo: otra vez, cualquiera
    terreno.suma_dureza[c] += dureza;
    terreno.n_dureza[c]++;
  }
  // al nacer: qué clase de suelo le toca y cuántas patas va a perder
  void sortea_terreno(int mundo) {
    ajusta_dureza(mundo);
    const bool activo = terreno.activo;
    int& clase = terreno.clase[mundo];
    int& pierde = terreno.pierde[mundo];
    static const int REPARTO[2][8] = {
        {BLOQUES, PIEDRAS, GRIETAS, ROTO, BLOQUES, PIEDRAS, BLOQUES, PIEDRAS},
        {BLOQUES, PIEDRAS, GRIETAS, ROTO, GRIETAS, ROTO, BLOQUES, PIEDRAS}};
    clase = activo ? REPARTO[MEZCLA > 0][azar.entero() % 8] : LLANO;
    pierde = 0;
    if (activo && azar.uniforme() < PIERDE) {
      pierde = azar.uniforme() < .35f ? 1 : 9;  // una, o hasta quedarse en tres por centro
      int sobran = cuerpo.arbol.n_patas - 3 * cuerpo.arbol.n_centros;
      pierde = pierde > sobran ? (sobran < 0 ? 0 : sobran) : pierde;
    }
    if (activo && MEZCLA > 1) {
      static const int SEGUN_PIERDA[2][8] = {
          {BLOQUES, PIEDRAS, GRIETAS, ROTO, GRIETAS, ROTO, GRIETAS, ROTO},
          {BLOQUES, PIEDRAS, BLOQUES, PIEDRAS, BLOQUES, PIEDRAS, BLOQUES, PIEDRAS}};
      clase = SEGUN_PIERDA[pierde > 0][azar.entero() % 8];
      if (pierde > 0 && azar.uniforme() < .15f) clase = azar.uniforme() < .5f ? GRIETAS : ROTO;
    }
    terreno.avanzado[mundo] = terreno.pedido[mundo] = terreno.atascada[mundo] = 0;
    terreno.se_cambia[mundo] = false;
    terreno.roto[mundo] = clase > 0;
    terreno.dureza_critico[mundo] = 0;
    for (int pieza = 0; pieza < PIEZAS; pieza++) altura_paso[pieza][mundo] = 0;
  }
  // y uno de los suelos de esa clase, de la dureza por la que va
  void pon_terreno(int mundo) {
#  ifndef __wasm__
    const int clase = terreno.clase[mundo];
    if (!clase) return;
    int d = (int)(terreno.dureza[mundo][caso(mundo)] * 10 + azar.uniforme() * .8f);
    d = d < 0 ? 0 : d >= DUREZAS ? DUREZAS - 1 : d;
    int i = Suelos::cual_roto(clase, d, azar.entero() % SITIOS);
    cuerpo.alturas_suelo[mundo] = suelos->rotos[i].data();
    cuerpo.alturas_de_bola[mundo] = suelos->rotos_de_bola[i].data();
    cuerpo.escala_suelo[mundo] = 1;
    terreno.dureza_critico[mundo] = .5f + .1f * d;
#  endif
  }
  // cuándo las pierde. A veces, si se queda en tres, las tres son vecinas: es el equilibrio más
  // difícil
  void sortea_perdidas(int mundo) {
    const int n_patas = cuerpo.n_patas;
    terreno.por_soltar[mundo] = terreno.pierde[mundo];
    terreno.vecinas[mundo] = JUNTAS > 0 && cuerpo.arbol.n_centros == 1 &&
                                     terreno.pierde[mundo] == cuerpo.arbol.n_patas - 3 &&
                                     azar.uniforme() < JUNTAS
                                 ? (int)(azar.entero() % n_patas)
                                 : -1;
    terreno.cuando_suelta[mundo] = azar.uniforme() < .35f ? 0 : azar.entre(.5f, 5);
  }
  // en cada tic: suelta la que toque, entera
  void pierde_patas(int mundo) {
    if (terreno.por_soltar[mundo] <= 0 || vida[mundo] < terreno.cuando_suelta[mundo]) return;
    const int n_patas = cuerpo.n_patas, i = azar.entero() % n_patas;
    const int cadera = cuerpo.arbol.cadera[i], vecinas = terreno.vecinas[mundo];
    const bool se_queda = vecinas >= 0 && (i - vecinas + n_patas) % n_patas < 3;
    if (cuerpo.unida[cadera][mundo] > .5f && !se_queda) {
      suelta(mundo, cadera);
      terreno.por_soltar[mundo]--;
      terreno.cuando_suelta[mundo] += azar.entre(0, 3);
    }
  }
  // Apunta lo que avanza el cuerpo en este tic y si se ha quedado atascada. Devuelve si el suelo de
  // ese mundo está roto. avanza y pedida, en m/s
  bool apunta_avance(int mundo, float avanza, float pedida) {
    if (!terreno.clase[mundo]) return false;
    terreno.avanzado[mundo] += avanza * DT;
    terreno.pedido[mundo] += fminf(pedida, .8f) * DT;
    float& atascada = terreno.atascada[mundo];
    if (avanza < .12f)
      atascada += DT;
    else
      atascada = fmaxf(0, atascada - 2 * DT);
    if (atascada > 2.5f) {
      if (azar.uniforme() < CORTE) {
        // se cambia por otra, y cuenta como si hubiera seguido parada hasta los ocho segundos
        terreno.se_cambia[mundo] = true;
        if (vida[mundo] < 8) terreno.pedido[mundo] += .7f * (8 - vida[mundo]);
      } else
        atascada = -3;
    }
    return true;
  }
  bool se_cambia(int mundo) const { return terreno.se_cambia[mundo]; }
#endif

  // ---------- cuerpos de varios centros ----------
  static float a_media_vuelta(float angulo) { return atan2f(sinf(angulo), cosf(angulo)); }
  // Un cuerpo de varios centros, con las patas iguales y del derecho: los mismos sorteos que
  // cuerpos.js
  void rasgosVarios(int mundo) {
    const Arbol& arbol = cuerpo.arbol;
    Forma& f = forma[mundo];
    float escala = azar.entre(.85f, 1.15f), fuerza = azar.entre(.85f, 1.2f), largo[SEG];
    const float LARGO[SEG] = {.30f, .30f, .28f}, RADIO[SEG] = {.062f, .050f, .038f};
    f.escala = escala;
    f.a_medida = true;
    for (int tramo = 0; tramo < SEG; tramo++) largo[tramo] = LARGO[tramo] * azar.entre(.82f, 1.2f);
    float direccion[CENTROS];
    for (int c = 0; c < arbol.n_centros; c++) {
      f.radio_de_centro[c] = .24f * azar.entre(.88f, 1.12f) * escala;
      f.giro_centro[c] = 0;
      direccion[c] = 0;
    }
    f.radio_centro = f.radio_de_centro[0];

    // ---------- hacia dónde sale cada centro del que lo sujeta, en radianes: todos en fila, o
    // ---------- cada uno por donde deje más sitio a los que ya están
    bool cadena = true;  // ¿cuelga cada uno del anterior?
    for (int c = 1; c < arbol.n_centros; c++)
      cadena &= arbol.padre[arbol.centro[c]] == arbol.centro[c - 1];
    const bool en_fila = cadena && azar.uniforme() < (arbol.n_centros > 3 ? .65f : .4f);
    float de_la_fila = azar.entre(0, VUELTA);
    for (int c = 1; c < arbol.n_centros; c++) {
      if (en_fila) {
        direccion[c] = de_la_fila;
        continue;
      }
      int sujeta = arbol.centro_padre(c);
      float mejor = 0, mejor_hueco = -1;
      for (int intento = 0; intento < 24; intento++) {
        float prueba = azar.entre(0, VUELTA), hueco = 9;  // radianes hasta el centro más próximo
        for (int otro = 0; otro < arbol.n_centros; otro++) {
          if (otro && otro < c && arbol.centro_padre(otro) == sujeta)
            hueco = fminf(hueco, fabsf(a_media_vuelta(direccion[otro] - prueba)));
          if (otro == sujeta && otro)
            hueco = fminf(hueco, fabsf(a_media_vuelta(direccion[otro] + 3.14159265f - prueba)));
        }
        if (hueco > mejor_hueco) {
          mejor_hueco = hueco;
          mejor = prueba;
        }
        if (hueco > 1.9f) break;
      }
      direccion[c] = mejor;
    }
    for (int c = 1; c < arbol.n_centros; c++) {  // casi tocándose
      float distancia = (f.radio_de_centro[c] + f.radio_de_centro[arbol.centro_padre(c)]) * 1.08f;
      f.anclaje_centro[c][0] = distancia * cosf(direccion[c]);
      f.anclaje_centro[c][1] = distancia * sinf(direccion[c]);
      f.anclaje_centro[c][2] = 0;
    }

    // ---------- dónde se une cada pata: se reparten las de cada centro por los huecos que le
    // ---------- dejan los centros que toca
    float primera = azar.entre(0, VUELTA);  // hacia dónde va la primera, si no toca a ninguno
    for (int c = 0; c < arbol.n_centros; c++) {
      // hacia dónde quedan los centros que toca, de 0 a una vuelta y en orden
      float vecino[CENTROS + 1];
      int n_vecinos = 0;
      for (int otro = 1; otro < arbol.n_centros; otro++)
        if (arbol.centro_padre(otro) == c) vecino[n_vecinos++] = direccion[otro];
      if (c) vecino[n_vecinos++] = direccion[c] + 3.14159265f;
      for (int i = 0; i < n_vecinos; i++) vecino[i] -= VUELTA * floorf(vecino[i] / VUELTA);
      for (int i = 0; i < n_vecinos; i++)
        for (int j = i + 1; j < n_vecinos; j++)
          if (vecino[j] < vecino[i]) {
            float x = vecino[i];
            vecino[i] = vecino[j];
            vecino[j] = x;
          }
      int suyas[PATAS], n = 0;
      for (int i = 0; i < arbol.n_patas; i++)
        if (arbol.padre[arbol.cadera[i]] == arbol.centro[c]) suyas[n++] = i;
      if (!n) continue;
      // los huecos: a tres cuartos de radián de cada vecino. Los muy estrechos no cuentan
      struct {
        float empieza, ancho;
      } hueco[CENTROS + 1];
      int n_huecos = 0;
      if (!n_vecinos) {
        hueco[n_huecos].empieza = primera - 3.14159265f / n;
        hueco[n_huecos++].ancho = VUELTA;
      } else
        for (int i = 0; i < n_vecinos; i++) {
          float siguiente = i + 1 < n_vecinos ? vecino[i + 1] : vecino[0] + VUELTA;
          float ancho = siguiente - vecino[i] - 1.5f;
          if (ancho > .3f) {
            hueco[n_huecos].empieza = vecino[i] + .75f;
            hueco[n_huecos++].ancho = ancho;
          }
        }
      // cuántas patas van en cada hueco: cada una, a donde más holgada quede
      int cuantas[CENTROS + 1] = {0};
      for (int i = 0; i < n; i++) {
        int mejor = 0;
        for (int j = 0; j < n_huecos; j++)
          if (hueco[j].ancho / (cuantas[j] + 1) > hueco[mejor].ancho / (cuantas[mejor] + 1) + 1e-6f)
            mejor = j;
        cuantas[mejor]++;
      }
      // y en cada hueco, repartidas por igual con algo de desorden
      int puestas = 0;
      for (int j = 0; j < n_huecos; j++)
        for (int i = 0; i < cuantas[j]; i++) {
          int pata = suyas[puestas++];
          float sitio = hueco[j].ancho / cuantas[j];
          float angulo = hueco[j].empieza + (i + .5f) * sitio + azar.entre(-.25f, .25f) * sitio;
          float radio = f.radio_de_centro[c];
          f.anclaje_pata[pata][0] = .86f * radio * cosf(angulo);
          f.anclaje_pata[pata][1] = .86f * radio * sinf(angulo);
          f.anclaje_pata[pata][2] = .10f * radio;
          f.giro_pata[pata] = f.angulo[pata] = angulo;
        }
    }

    // ---------- sus medidas
    for (int i = 0; i < arbol.n_patas; i++) {
      f.elevacion_pata[i] = ANGULO_REPOSO[0];
      f.ladeo_pata[i] = 0;
      f.escala_pata[i] = escala;
      f.fuerza_pata[i] = fuerza;
      for (int tramo = 0; tramo < SEG; tramo++) {
        f.largo_pata[i][tramo] = largo[tramo] * escala;
        f.radio_pata[i][tramo] = RADIO[tramo] * escala;
      }
    }
    masas_a_medida(cuerpo, mundo, f);
  }

  // una criatura nueva: otro cuerpo, otro suelo, otra postura y otras averías
  void nace(int mundo) {
    const Arbol& arbol = cuerpo.arbol;
    const bool varios = arbol.n_centros > 1;
    sortea_terreno(mundo);
    // en uno de cada diez cuerpos de varios centros, la luz la ven todos
    centro_que_ve[mundo] =
        varios && azar.uniforme() >= .1f ? (int)(azar.entero() % arbol.n_centros) : -1;
#ifndef __wasm__
    rumbo[mundo] = CIEGAS > 0 && azar.uniforme() < CIEGAS ? 0 : RUMBO;
#endif
    // el cuerpo
    Forma& f = forma[mundo];
    float escala = azar.entre(.85f, 1.15f);
    f.escala = escala;
    f.radio_centro = .24f * azar.entre(.88f, 1.12f) * escala;
    const float LARGO[SEG] = {.30f, .30f, .28f}, RADIO[SEG] = {.062f, .050f, .038f};
    for (int tramo = 0; tramo < SEG; tramo++) {
      f.largo[tramo] = LARGO[tramo] * azar.entre(.82f, 1.2f) * escala;
      f.radio[tramo] = RADIO[tramo] * azar.entre(.9f, 1.15f) * escala;
    }
    int n_patas = cuerpo.n_patas;
    float primera = azar.entre(0, 6.2832f), desorden = azar.entre(0, .42f);
    for (int i = 0; i < PATAS; i++)
      f.angulo[i] = primera + (i + azar.entre(-desorden, desorden)) * 6.2832f / n_patas;
    if (varios) {  // lo que se acaba de sortear no vale: se sortea entero
      rasgosVarios(mundo);
      escala = f.escala;
    } else
      masas(cuerpo, mundo, f, azar.entre(.85f, 1.2f));
    // el sitio
    cuerpo.alturas_suelo[mundo] = suelos->relieves[azar.entero() % suelos->relieves.size()].data();
    cuerpo.escala_suelo[mundo] = azar.uniforme() < .35f ? 0 : azar.entre(0, 1) * mando->suelo;
    pon_terreno(mundo);
    cuerpo.roce[mundo] = azar.uniforme() < .2f ? azar.entre(.15f, .4f) : azar.entre(.5f, 1.2f);
    cuerpo.gravedad[mundo] = azar.uniforme() < .15f ? azar.entre(3, 7) : 9.81f;
    // la postura: de pie, o en cualquier otra y desde más alto
    bool de_pie = azar.uniforme() < (en_roto() ? .93f : varios ? .8f : .55f);
    Cuaternion1 giro;
    if (de_pie)
      giro = {0, 0, 0, 1};
    else {
      giro = {azar.normal(), azar.normal(), azar.normal(), azar.normal()};
      float inv_norma =
          1 / sqrtf(giro.x * giro.x + giro.y * giro.y + giro.z * giro.z + giro.w * giro.w);
      giro = {giro.x * inv_norma, giro.y * inv_norma, giro.z * inv_norma, giro.w * inv_norma};
    }
    vf x = F(0), y = x;
    vf altura;
    Vec3 normal;
    for (int intento = 0; intento < 12; intento++) {
      x[mundo] = azar.entre(-10, 10);
      y[mundo] = azar.entre(-10, 10);
      cuerpo.mide_suelo(vec3(x, y, F(0)), altura, normal, true);
      if (altura[mundo] > -.35f || !en_roto()) break;  // que no nazca dentro de una grieta
    }
    pon(cuerpo.orientacion[0], mundo, giro);
    const float desde =
        de_pie ? (en_roto() ? .6f : .45f) * escala : (.85f + .3f * (arbol.n_centros - 1)) * escala;
    pon(cuerpo.pos[0], mundo, x[mundo], y[mundo], altura[mundo] + desde);
    pon(cuerpo.vel[0], mundo, azar.entre(-.3f, .3f), azar.entre(-.3f, .3f), 0);
    pon(cuerpo.vel_giro[0], mundo, 0, 0, 0);
    cuerpo.impulso_normal[0][0][mundo] = cuerpo.impulso_roce1[0][0][mundo] =
        cuerpo.impulso_roce2[0][0][mundo] = 0;
    for (int c = 1; c < arbol.n_centros; c++) {
      cuerpo.unida[arbol.centro[c]][mundo] = 1;
      cuerpo.rigidez[arbol.centro[c]][mundo] = 1;
      colocaCentro(cuerpo, mundo, c);
      int pieza = arbol.centro[c];
      cuerpo.impulso_normal[pieza][0][mundo] = cuerpo.impulso_roce1[pieza][0][mundo] =
          cuerpo.impulso_roce2[pieza][0][mundo] = 0;
    }
    for (int i = 0; i < PATAS; i++) {
      // se sortean para las PATAS aunque tenga menos: así el azar da los mismos números después
      float angulo_y = azar.entre(-.4f, .4f), angulo_z = azar.entre(-.4f, .4f);
      if (i >= arbol.n_patas) continue;
      for (int tramo = 0; tramo < SEG; tramo++) {
        cuerpo.unida[arbol.cadera[i] + tramo][mundo] = 1;
        cuerpo.rigidez[arbol.cadera[i] + tramo][mundo] = 1;
      }
      colocaPata(cuerpo, mundo, i, 0, angulo_y, angulo_z);
    }
    // metas nuevas y nada que recordar
    for (int i = 0; i <= PATAS; i++) meta1(mundo, i);
    for (int pieza = 0; pieza < PIEZAS; pieza++) {
      for (int m = 0; m < MEM; m++) memoria[pieza][m][mundo] = 0;
      for (int a = 0; a < 2; a++) accion[pieza][a][mundo] = accion_previa[pieza][a][mundo] = 0;
      tiempo_aire[pieza][mundo] = 0;
    }
    // a algunas se les suelta una pata al nacer: tres de cada cuatro veces, entera; si no, desde
    // su segundo o su tercer tramo. En suelo roto se pierden de otra manera
    if (en_roto())
      sortea_perdidas(mundo);
    else if (azar.uniforme() < .35f * mando->rotura) {
      int i = azar.entero() % n_patas;
      suelta(mundo, arbol.cadera[i] + (azar.uniforme() < .75f ? 0 : 1 + azar.entero() % 2));
    }
    if (azar.uniforme() < (en_roto() ? 0.f : varios ? .1f : SUELTAS))
      for (int i = 0; i < n_patas; i++)
        suelta(mundo, arbol.cadera[i]);  // y en algunos mundos solo hay patas sueltas
    for (int i = 0; i < arbol.n_patas; i++) sentido_rodilla[arbol.cadera[i] + 1][mundo] = ROD0;
    if (azar.uniforme() < mando->cable) cables(mundo);
    vida[mundo] = 0;
    vida_maxima[mundo] = en_roto() ? azar.entre(8, 14) : azar.entre(10, 20);
  }
  // Las patas se reparten por turno entre los centros. arbol_centros: con cuatro centros o más, de
  // cuál cuelga el cuarto (y los siguientes): los tres primeros van siempre en cadena. suelo_roto:
  // si se practica en él; 'suelos' tiene que traer los rotos
  void crea(int n_patas, uint64_t semilla, const Suelos* suelos, Mando* mando, int n_centros = 1,
            int arbol_centros = 0, bool suelo_roto = false) {
    memset(this, 0, sizeof *this);
    prepara_terreno(suelo_roto, semilla);
    for (auto& r : sentido_rodilla) r = F(ROD0);
    cuerpo.n_patas = n_patas;
    Arbol& arbol = cuerpo.arbol;
    if (n_centros == 1)
      arbol.de_un_centro(n_patas);
    else {
      arbol.vacia();
      arbol.cuelga_centro(0);
      for (int c = 1; c < n_centros; c++)
        arbol.cuelga_centro(arbol.centro[c < 3 ? c - 1 : arbol_centros % c]);
      for (int i = 0; i < n_patas; i++) arbol.cuelga_pata(arbol.centro[i % n_centros]);
    }
    azar.estado = semilla;
    this->suelos = suelos;
    this->mando = mando;
    for (int mundo = 0; mundo < W; mundo++)
      cuerpo.alturas_suelo[mundo] = suelos->relieves[0].data();
    for (int mundo = 0; mundo < W; mundo++) {
      nace(mundo);
      vida[mundo] = azar.entre(0, 10);  // para que no acaben todas a la vez
    }
    mide();
  }
  // lo que puede pasar en un tic: otra meta, un empujón, una pieza que se suelta o que vuelve,
  // otros cables, otro roce del suelo. Los números que van con DT son veces por segundo, a la
  // dificultad máxima
  void azares() {
    for (int mundo = 0; mundo < W; mundo++) {
      vida[mundo] += DT;
      for (int i = 0; i <= cuerpo.n_patas; i++)
        if ((falta_meta[mundo][i] -= DT) < 0) meta1(mundo, i);
      if (azar.uniforme() < DT * .28f * mando->empuje) {
        int pieza = azar.uniforme() < .5f ? 0 : azar.entero() % cuerpo.n_piezas();
        float angulo = azar.entre(0, 6.2832f), golpe = (pieza ? 4.f : 1.6f) * azar.uniforme();
        cuerpo.vel[pieza].x[mundo] += golpe * cosf(angulo);
        cuerpo.vel[pieza].y[mundo] += golpe * sinf(angulo);
        cuerpo.vel[pieza].z[mundo] += azar.entre(-.3f, .8f) * golpe;
      }
      if (en_roto())
        pierde_patas(mundo);
      else if (azar.uniforme() < DT * .10f * mando->rotura) {
        int tramo = azar.uniforme() < .75f ? 0 : 1 + azar.entero() % 2;
        suelta(mundo, cuerpo.arbol.cadera[azar.entero() % cuerpo.n_patas] + tramo);
      }
      if (!en_roto() && azar.uniforme() < DT * .16f * mando->rotura) {
        int i = azar.entero() % cuerpo.n_patas;
        for (int tramo = 0; tramo < SEG; tramo++)
          if (cuerpo.unida[cuerpo.arbol.cadera[i] + tramo][mundo] < .5f) {
            une(mundo, cuerpo.arbol.cadera[i] + tramo);
            break;
          }
      }
      if (azar.uniforme() < DT * .12f * mando->cable) cables(mundo);
      if (cuerpo.arbol.n_centros > 1 && azar.uniforme() < DT * .06f)
        centro_que_ve[mundo] = azar.entero() % cuerpo.arbol.n_centros;  // a veces la ve otro
      if (azar.uniforme() < DT * .05f)
        cuerpo.roce[mundo] = azar.uniforme() < .3f ? azar.entre(.12f, .4f) : azar.entre(.5f, 1.2f);
    }
  }

  // ---------- un tic ----------
  // pasa lo que pide la red (-1..1) a ángulos de los músculos
  void actua(const vf pide[][2]) {
    for (int pieza = 1; pieza < cuerpo.n_piezas(); pieza++) {
      if (!cuerpo.nivel(pieza)) continue;  // a los centros no se les piden ángulos
      for (int x = 0; x < 2; x++) {
        accion_previa[pieza][x] = accion[pieza][x];
        accion[pieza][x] = acota(pide[pieza][x], -1, 1);
        int tramo = cuerpo.nivel(pieza) - 1;
        (x ? cuerpo.objetivo_z : cuerpo.objetivo_y)[pieza] =
            accion[pieza][x] * (x ? RECORRIDO_Z : RECORRIDO_Y)[tramo] *
            (tramo == 1 && !x ? sentido_rodilla[pieza] : F(1));
      }
    }
  }
  void fisica() { cuerpo.tic(SUBPASOS, DT); }

  // a dónde tiene que ir una pieza: a donde el cuerpo si está enlazada; si no, a donde su pata.
  // Devuelve la dirección, y la deja también en 'direccion'
  Vec3 meta_de(int pieza, Vec3& direccion, vf& metros_por_segundo) {
    int pata = cuerpo.arbol.pata[pieza];
    direccion = meta[0];
    metros_por_segundo = rapidez[0];
    if (pata >= 0) {
      vf con_centro = enlazada[pieza];
      direccion = elige(con_centro > F(.5f), meta[0], meta[1 + pata]);
      metros_por_segundo = elige(con_centro > F(.5f), rapidez[0], rapidez[1 + pata]);
    }
    return direccion;
  }
  // Quién sabe hacia dónde hay que ir: el centro y, en una pata suelta, su primer tramo. A los
  // demás se lo tienen que contar (salvo con RUMBO=1). De varios centros, solo lo sabe el que ve
  // la luz. 1, sí; 0, no
  vf sabe(int pieza) {
    if (!cuerpo.nivel(pieza)) {
      vf lo_ve;
      for (int mundo = 0; mundo < W; mundo++)
        lo_ve[mundo] =
            centro_que_ve[mundo] < 0 || cuerpo.arbol.centro[centro_que_ve[mundo]] == pieza;
      return lo_ve;
    }
    return cuerpo.nivel(pieza) == 1 ? elige(cuerpo.unida[pieza] > F(.5f), rumbo, F(1)) : rumbo;
  }
  // Mira cómo ha quedado todo después de un tic y llena los sentidos de cada pieza y los del
  // crítico. En el entrenador reparte además los premios; en el navegador eso se pide aparte, con
  // premia().
  void mide() {
    int n = cuerpo.n_piezas(), n_patas = cuerpo.n_patas;
#ifdef __wasm__
    rumbo = F(RUMBO);
#endif
    // ---------- los conjuntos: qué piezas siguen juntas, y cómo se mueven ----------
    enlazada[0] = F(1);
    for (int pieza = 1; pieza < n; pieza++)
      enlazada[pieza] = enlazada[cuerpo.padre(pieza)] * cuerpo.unida[pieza];
    // velocidad, masa y altura del conjunto al que pertenece cada pieza: sube y baja por el árbol.
    // Primero, de cada pieza con las que cuelgan de ella: kilos, kilos por velocidad y por altura
    vf masa[PIEZAS], momento[PIEZAS][3], masa_z[PIEZAS];
    for (int pieza = 0; pieza < n; pieza++) {
      masa[pieza] = cuerpo.masa[pieza];
      momento[pieza][0] = cuerpo.masa[pieza] * cuerpo.vel[pieza].x;
      momento[pieza][1] = cuerpo.masa[pieza] * cuerpo.vel[pieza].y;
      momento[pieza][2] = cuerpo.masa[pieza] * cuerpo.vel[pieza].z;
      masa_z[pieza] = cuerpo.masa[pieza] * cuerpo.pos[pieza].z;
    }
    for (int pieza = n - 1; pieza > 0; pieza--) {
      int id_padre = cuerpo.padre(pieza);
      masa[id_padre] += masa[pieza] * cuerpo.unida[pieza];
      masa_z[id_padre] += masa_z[pieza] * cuerpo.unida[pieza];
      for (int x = 0; x < 3; x++) momento[id_padre][x] += momento[pieza][x] * cuerpo.unida[pieza];
    }
    for (int pieza = 0; pieza < n; pieza++) {
      vf inv_masa = F(1) / masa[pieza];
      masa_conjunto[pieza] = masa[pieza];
      altura_conjunto[pieza] = masa_z[pieza] * inv_masa;
      for (int x = 0; x < 3; x++) vel_conjunto[pieza][x] = momento[pieza][x] * inv_masa;
      if (pieza) {
        vi unida = cuerpo.unida[pieza] > F(.5f);
        int id_padre = cuerpo.padre(pieza);
        masa_conjunto[pieza] = elige(unida, masa_conjunto[id_padre], masa_conjunto[pieza]);
        altura_conjunto[pieza] = elige(unida, altura_conjunto[id_padre], altura_conjunto[pieza]);
        for (int x = 0; x < 3; x++)
          vel_conjunto[pieza][x] = elige(unida, vel_conjunto[id_padre][x], vel_conjunto[pieza][x]);
      }
    }

    // ---------- los sentidos ----------
    // cuánto pueden ayudar las patas que quedan: cada una entera cuenta 1, y si le faltan tramos,
    // menos. En todo el cuerpo y en cada pieza que las sujeta
    vf utiles = F(0), utiles_de[PIEZAS];
    for (int pieza = 0; pieza < n; pieza++) utiles_de[pieza] = F(0);
    for (int i = 0; i < n_patas; i++) {
      int cadera = cuerpo.arbol.cadera[i];
      vf ayuda = cuerpo.unida[cadera] *
                 (F(.4f) + F(.3f) * cuerpo.unida[cadera + 1] + F(.3f) * cuerpo.unida[cadera + 2]);
      utiles += ayuda;
      utiles_de[cuerpo.padre(cadera)] += ayuda;
    }
    Vec3 arriba = gira(cuerpo.orientacion[0], vec3(F(0), F(0), F(1)));  // la espalda del primero
    cuerpo.planos_alt();
    for (int pieza = 0; pieza < n; pieza++) {
      Cuaternion giro = cuerpo.orientacion[pieza];
      vf* s = sentidos[pieza];
      Vec3 hacia;
      vf pedida;  // m/s
      meta_de(pieza, hacia, pedida);
      // todo lo que tiene dirección, en los ejes de la pieza
      Vec3 guia_local = gira_al_reves(giro, hacia * pedida);
      Vec3 vertical = gira_al_reves(giro, vec3(F(0), F(0), F(1)));
      Vec3 vel_local = gira_al_reves(giro, cuerpo.vel[pieza]);
      Vec3 vel_giro_local = gira_al_reves(giro, cuerpo.vel_giro[pieza]);
      // 0-2: hacia dónde queda arriba
      s[0] = vertical.x;
      s[1] = vertical.y;
      s[2] = vertical.z;
      // 3-5: hacia dónde hay que ir y a cuánto; cero en las que no lo saben
      guia[pieza][0] = guia_local.x;
      guia[pieza][1] = guia_local.y;
      guia[pieza][2] = guia_local.z;
      for (int x = 0; x < 3; x++) s[3 + x] = guia[pieza][x] * sabe(pieza);
      // 6-11: a qué velocidad se mueve y gira
      s[6] = vel_local.x * .7f;
      s[7] = vel_local.y * .7f;
      s[8] = vel_local.z * .7f;
      s[9] = acota(vel_giro_local.x * .15f, -3, 3);
      s[10] = acota(vel_giro_local.y * .15f, -3, 3);
      s[11] = acota(vel_giro_local.z * .15f, -3, 3);
      // 12-17, de su unión: qué ángulos tiene, a qué velocidad cambian y cuáles pidió la
      // última vez. En los centros, cero
      const int nivel = cuerpo.nivel(pieza);
      vf unida = nivel ? cuerpo.unida[pieza] : F(0);
      vf angulo_y = F(0), angulo_z = F(0), vel_y = F(0), vel_z = F(0);
      if (nivel) {
        int id_padre = cuerpo.padre(pieza);
        Cuaternion desde_reposo = compone(
            conjugado(compone(cuerpo.orientacion[id_padre], cuerpo.orientacion_reposo[pieza])),
            cuerpo.orientacion[pieza]);
        vf doble = elige(desde_reposo.w < F(0), F(-2), F(2));
        angulo_y = desde_reposo.y * doble * unida;
        angulo_z = desde_reposo.z * doble * unida;
        Vec3 vel_union = gira_al_reves(giro, cuerpo.vel_giro[pieza] - cuerpo.vel_giro[id_padre]);
        vel_y = vel_union.y * unida;
        vel_z = vel_union.z * unida;
      }
      s[12] = angulo_y;
      s[13] = angulo_z;
      s[14] = acota(vel_y * .12f, -3, 3);
      s[15] = acota(vel_z * .12f, -3, 3);
      s[16] = accion[pieza][0] * unida;
      s[17] = accion[pieza][1] * unida;
      // 18-21, de cada extremo: con cuánta fuerza apoya y a qué altura está del suelo
      s[18] = vtanh(cuerpo.apoyo[pieza][0] * .04f);
      s[19] = vtanh(cuerpo.apoyo[pieza][1] * .04f);
      s[20] = acota(cuerpo.altura_extremo[pieza][0], -.1f, .8f) * 1.5f;
      s[21] = nivel ? acota(cuerpo.altura_extremo[pieza][1], -.1f, .8f) * 1.5f : s[20];
      // 22-23: si está unida a su padre, y si sujeta ella a otra (un centro: cuántas patas tiene)
      s[22] = unida;
      s[23] = nivel == 0 ? utiles_de[pieza] * (1 / 3.f)
                         : (nivel < SEG ? cuerpo.unida[pieza + 1] : F(0));
      // 24-27: a cuántas uniones está de su centro. Un 1 en la que toca y 0 en las otras
      for (int t = 0; t < 4; t++) s[24 + t] = F(nivel == t);
      // 28-29. La cadera: en qué lado del centro va
      if (nivel == 1) {
        vf inv_norma = F(1) / raiz(cuerpo.anclaje[pieza].x * cuerpo.anclaje[pieza].x +
                                   cuerpo.anclaje[pieza].y * cuerpo.anclaje[pieza].y);
        s[28] = cuerpo.anclaje[pieza].x * inv_norma * unida;
        s[29] = cuerpo.anclaje[pieza].y * inv_norma * unida;
      } else if (nivel) {
        // los otros tramos: lo que pidió contra lo que pasó
        s[28] = acota(accion[pieza][0] * angulo_y * 2.f, -1, 1);
        s[29] = acota(accion[pieza][1] * angulo_z * 2.f, -1, 1);
      } else {
        // un centro: si la luz se la tienen que contar, y cuántos centros toca. Con uno solo, cero
        // y cero
#ifdef SIN_SENAL
        // a la red de antes nadie se lo dijo en la práctica: para medirla tal como era
        s[28] = s[29] = F(0);
#else
        int toca = pieza && !cuerpo.nivel(cuerpo.padre(pieza));
        for (int c = 0; c < cuerpo.arbol.n_centros; c++) {
          int otro = cuerpo.arbol.centro[c];
          toca += otro && cuerpo.padre(otro) == pieza;
        }
        s[28] = F(1) - sabe(pieza);
        s[29] = F(toca * (1 / 3.f));
#endif
      }
      // 30: su tamaño. 31: cuánto se esfuerzan sus dos músculos: 0, nada; 1,4, los dos a tope
      s[30] = (nivel ? cuerpo.medio_largo[pieza] * 2.f : cuerpo.radio[pieza]) * 3.f - F(.8f);
      s[31] = nivel ? cuerpo.esfuerzo[pieza] / cuerpo.par_maximo[pieza] * unida : F(0);

      // lo que solo ve el crítico al puntuar, no la red al decidir
      vf* c = sentidos_critico[pieza];
      vf avanza = vel_conjunto[pieza][0] * hacia.x + vel_conjunto[pieza][1] * hacia.y;
      vf se_desvia = vel_conjunto[pieza][1] * hacia.x - vel_conjunto[pieza][0] * hacia.y;
      vf con_centro = enlazada[pieza];
      c[0] = con_centro;
      c[1] = avanza;
      c[2] = se_desvia;
      c[3] = vel_conjunto[pieza][2];
      c[4] = pedida;
      c[5] = cuerpo.altura_extremo[0][0] * con_centro * 2.f;
      c[6] = arriba.z * con_centro;
      c[7] = utiles * con_centro * .25f;
      c[8] = cuerpo.roce;
      c[9] = cuerpo.gravedad * .1f;
      c[10] = cuerpo.escala_suelo + dureza_critico();
      c[11] = masa_conjunto[pieza] * .15f;
      c[12] = acota(raiz(prod_escalar(cuerpo.vel_giro[0], cuerpo.vel_giro[0])) * .2f, 0, 3) *
              con_centro;
      c[13] = accion[pieza][0] - accion_previa[pieza][0];
      c[14] = accion[pieza][1] - accion_previa[pieza][1];
      c[15] = nivel ? sentido_rodilla[pieza] : F(1);
#if !defined(__wasm__) && !defined(SIN_TERRENO)
      // 16-24: el suelo que hay delante, respecto al que hay debajo. Tres filas de tres, a 30, 63 y
      // 96 centímetros del centro, cruzadas a la marcha
      if (!pieza) {
        vf altura_aqui;
        Vec3 normal;
        cuerpo.mide_suelo(cuerpo.pos[0], altura_aqui, normal, true);
        int j = 16;
        for (int fila = 0; fila < 3; fila++)
          for (int columna = -1; columna < 2; columna++) {
            float delante = .3f + .33f * fila, al_lado = .36f * columna;
            Vec3 punto = cuerpo.pos[0] + vec3(hacia.x * delante - hacia.y * al_lado,
                                              hacia.y * delante + hacia.x * al_lado, F(0));
            vf altura;
            cuerpo.mide_suelo(punto, altura, normal);
            c[j++] =
                acota(altura - altura_aqui, -.6f, .6f) * 2.f * elige(pedida < F(.05f), F(0), F(1));
          }
      } else
        for (int j = 16; j < SENT_CRITICO; j++) c[j] = sentidos_critico[0][j] * con_centro;
#endif
    }

    // ---------- los premios ----------
    // recompensa de cada pieza en este tic: ir hacia la meta con garbo. En el navegador, mide() se
    // acaba aquí y esto es otra función, que toma las patas útiles por cero: exige un cuarto de
    // los m/s pedidos y no puntúa estar de pie
#ifdef __wasm__
  }
  void premia() {
    int n = cuerpo.n_piezas(), n_patas = cuerpo.n_patas;
    vf utiles = F(0);
    Vec3 arriba = vec3(F(0), F(0), F(1));
#endif
    const float coste = en_roto() ? COSTE : COSTEL;
    const float por_avanzar = en_roto() ? AVANCE : AVANCEL;
    vf por_levantar[PATAS];
    if (ALZA > 0) premia_levantar(por_levantar);
    for (int pieza = 0; pieza < n; pieza++) {
      Vec3 hacia;
      vf pedida;  // m/s
      meta_de(pieza, hacia, pedida);
      vf con_centro = enlazada[pieza];
      vf avanza = vel_conjunto[pieza][0] * hacia.x + vel_conjunto[pieza][1] * hacia.y;
      vf se_desvia = vel_conjunto[pieza][1] * hacia.x - vel_conjunto[pieza][0] * hacia.y;
      // con menos de tres patas se le exige menos
      vf capaz = minimo(utiles * (1 / 3.f), F(1));
      vf exigida = elige(con_centro > F(.5f), pedida * (F(.25f) + F(.75f) * capaz),
                         minimo(pedida, F(TOPE_SUELTA)));
      vi quieto = pedida < F(.05f);
      vf referencia = maximo(exigida, F(.12f));
      // lo mismo para todo el conjunto. Montada: avanzar lo exigido, sin desviarse ni pasarse
      vf de_mas = VALLE > 0
                      ? acota((avanza - referencia * 1.15f) / maximo(referencia, F(.8f)), 0, 1)
                      : maximo(avanza / referencia - F(1.15f), F(0));
      vf por_ir = minimo(avanza / referencia, F(1)) -
                  F(.35f) * minimo(valor_absoluto(se_desvia) / desvio_de(referencia), F(2)) -
                  F(.35f) * de_mas * con_centro;
#ifdef SIN_TERRENO
      // una pata suelta: cuanto más deprisa mejor, aunque se desvíe un poco
      vf por_ir_suelta = acota(avanza * F(1 / TOPE_SUELTA), -1, 2) -
                         F(.12f) * minimo(valor_absoluto(se_desvia) * F(1 / TOPE_SUELTA), F(2));
      por_ir = elige(con_centro > F(.5f), por_ir, por_ir_suelta);
#endif
      // OJO: al añadir el suelo roto, esas tres líneas se quedaron por error dentro de un
      // comentario: una pata suelta se premió como si siguiera montada, menos por pasarse de
      // rápida. Así están en el último programa, el único que se guardó. Se deja como se entrenó
      vf por_quedarse =
          F(.8f) - F(2.2f) * minimo(raiz(avanza * avanza + se_desvia * se_desvia), F(1));
      vf comun = elige(quieto, por_quedarse, por_ir * por_avanzar);
      // si le quedan patas para estar de pie: alta, derecha, sin balancearse y sin botar
      vf altura = acota((cuerpo.altura_extremo[0][0] / escalas() - F(.02f)) * (1 / .16f), 0, 1);
      vf puede_estar_de_pie = acota(utiles - F(1.5f), 0, 1);
      vf avanzando = VALLE > 0
                         ? elige(quieto, F(1), F(.4f) + F(.6f) * acota(avanza / referencia, 0, 1))
                         : F(1);
      comun += F(sqrtf(coste)) * con_centro * puede_estar_de_pie * avanzando *
               (F(.55f) * altura + F(.45f) * arriba.z -
                F(.05f) * minimo(cuerpo.vel_giro[0].x * cuerpo.vel_giro[0].x +
                                     cuerpo.vel_giro[0].y * cuerpo.vel_giro[0].y,
                                 F(8)) -
                F(.25f) * (F(1) - F(.8f) * suelo_roto()) *
                    minimo(cuerpo.vel[0].z * cuerpo.vel[0].z, F(4)));
      // lo de cada pieza
      vf propio = F(0);
      if (ALZA > 0 && cuerpo.nivel(pieza)) propio += por_levantar[cuerpo.arbol.pata[pieza]];
      if (cuerpo.nivel(pieza)) {
        vf unida = cuerpo.unida[pieza];
        vf cambio_y = accion[pieza][0] - accion_previa[pieza][0];
        vf cambio_z = accion[pieza][1] - accion_previa[pieza][1];
        vf esfuerzo = cuerpo.esfuerzo[pieza] / cuerpo.par_maximo[pieza];
        Vec3 vel_union = cuerpo.vel_giro[pieza] - cuerpo.vel_giro[cuerpo.padre(pieza)];
        // cuesta apartarse de la postura de reposo
        propio -= coste * unida * con_centro * puede_estar_de_pie * (F(1) - F(.6f) * suelo_roto()) *
                  (F(.045f) * cuerpo.angulo_y[pieza] * cuerpo.angulo_y[pieza] +
                   F(.07f) * cuerpo.angulo_z[pieza] * cuerpo.angulo_z[pieza]);
        // y los gestos bruscos, el esfuerzo y mover deprisa la unión
        propio -= coste * unida * (F(.35f) + F(.65f) * con_centro) *
                  (F(.012f) * (cambio_y * cambio_y + cambio_z * cambio_z) +
                   F(.10f) * esfuerzo * esfuerzo +
                   F(.0016f) * minimo(prod_escalar(vel_union, vel_union), F(300)));
        if (cuerpo.nivel(pieza) == SEG) {
          // el pie: que no resbale, y que dé pasos de más de .16 segundos en el aire
          Vec3 vel_pie =
              cuerpo.vel[pieza] +
              prod_vectorial(cuerpo.vel_giro[pieza], cuerpo.eje[pieza] * cuerpo.medio_largo[pieza]);
          vf resbala = raiz(vel_pie.x * vel_pie.x + vel_pie.y * vel_pie.y) *
                       elige(cuerpo.apoyo[pieza][0] > F(2), F(1), F(0));
          propio -= F(ARRASTRA) * minimo(resbala, F(3)) * con_centro;
          vi toca = cuerpo.apoyo[pieza][0] > F(1);
          vf paso = elige(toca & (tiempo_aire[pieza] > F(0)),
                          minimo(tiempo_aire[pieza], F(.4f)) - F(.16f), F(0)) *
                    elige(quieto, F(0), F(1)) * con_centro;
          propio += paso * 2.2f;
          tiempo_aire[pieza] = elige(toca, F(0), tiempo_aire[pieza] + F(DT));
        } else  // los otros tramos no deberían apoyarse
          propio -=
              F(.22f) * vtanh(cuerpo.apoyo[pieza][0] * .05f) * con_centro * puede_estar_de_pie;
      } else  // ni los centros
        propio -= F(.25f) * vtanh(cuerpo.apoyo[pieza][0] * .03f) * puede_estar_de_pie;
      premio[pieza] = (comun * .6f + propio) * .1f;
      // las medidas para el cuaderno
      for (int mundo = 0; mundo < W; mundo++)
        if (pedida[mundo] > .05f) {
          if (pieza == 0) {
            if (apunta_avance(mundo, avanza[mundo], pedida[mundo])) continue;
            int quedan = 0;
            for (int i = 0; i < n_patas; i++)
              quedan += cuerpo.unida[cuerpo.arbol.cadera[i]][mundo] > .5f;
            if (quedan > 7) quedan = 7;
            if (cuerpo.arbol.n_centros == 1) {
              suma_avance[quedan] += avanza[mundo] / exigida[mundo];
              n_avance[quedan]++;
            } else if (centro_que_ve[mundo] >= 0) {
              suma_avance_varios += avanza[mundo] / exigida[mundo];
              n_avance_varios++;
            }
            suma_altura += cuerpo.altura_extremo[0][0][mundo];
            n_altura++;
          } else if (cuerpo.nivel(pieza) == 1 && con_centro[mundo] < .5f) {
            suma_avance_suelta += avanza[mundo];
            n_avance_suelta++;
          }
        }
    }
  }

  // el tamaño de cada criatura
  vf escalas() {
    vf todas;
    for (int mundo = 0; mundo < W; mundo++) todas[mundo] = forma[mundo].escala;
    return todas;
  }
  // devuelve máscara de los que acaban; los rotos (números imposibles) también. Las dos
  // preguntas van escritas del revés para que un NaN no pase por bueno. En el entrenador hace
  // falta además -fno-finite-math-only: con -ffast-math a secas, el compilador da por hecho que no
  // hay ninguno
  vi acaba(vi& rotos) {
    vi acabados = (vi)(0);
    rotos = (vi)(0);
    int n = cuerpo.n_piezas();
    for (int mundo = 0; mundo < W; mundo++) {
      float velocidades = 0;
      for (int pieza = 0; pieza < n; pieza++)
        velocidades += fabsf(cuerpo.vel[pieza].x[mundo]) + fabsf(cuerpo.vel[pieza].y[mundo]) +
                       fabsf(cuerpo.vel[pieza].z[mundo]) +
                       fabsf(cuerpo.vel_giro[pieza].x[mundo]) * .1f;
      bool roto = !(velocidades < 400) || !(fabsf(cuerpo.pos[0].z[mundo]) < 50);
      if (roto) rotos[mundo] = -1;
      if (roto || vida[mundo] > vida_maxima[mundo] || se_cambia(mundo)) acabados[mundo] = -1;
    }
    return acabados;
  }
};
