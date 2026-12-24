// El mundo en el que aprende: cuerpos al azar, suelos, empujones, patas que se pierden y se
// recuperan.
//
// Cada Mundo lleva W mundos a la vez, con una criatura en cada uno. El índice 'mundo' dice cuál,
// e i, la pata. Cada pieza pide dos ángulos: el 0, en vertical (y); el 1, en horizontal (z).
#pragma once
#include "red.h"
#ifndef __wasm__
#  include <vector>
#endif
constexpr float DT = 1 / 30.f;  // segundos entre dos decisiones: un tic
constexpr int SUBPASOS = 8;     // de la física en cada tic

#ifndef __wasm__
// Los relieves en los que practica: mapas de alturas, en metros, de CASILLAS_SUELO de lado
struct Suelos {
  std::vector<std::vector<float>> relieves;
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
// RUMBO 1: todas las piezas saben hacia dónde ir; 0: solo el centro. CIEGAS: al practicar, en qué
// parte de los mundos solo lo sabe el centro
static float RUMBO = RUMBO0, CIEGAS = 0.f;

struct Mundo {  // W mundos con el mismo número de patas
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
  // -1: los cables de esa rodilla están cruzados y dobla al revés de lo que se le pide
  vf sentido_rodilla[PIEZAS];
  vf premio[PIEZAS];
  vf sin_uso_1[PIEZAS];  // nadie lo lee ni lo escribe
  // del conjunto de piezas unidas al que pertenece cada una: velocidad, masa y altura
  vf vel_conjunto[PIEZAS][3], masa_conjunto[PIEZAS], altura_conjunto[PIEZAS];
  vf sin_uso_2[PIEZAS];  // nadie lo lee ni lo escribe
  // medidas para el cuaderno: sumas, y de cuántas veces. avance: m/s hacia la meta partidos por
  // los que se le exigen (ver premios); el índice es cuántas patas le quedan. avance_suelta: m/s
  // de las patas sueltas. altura: metros del suelo al centro
  double suma_avance[8], n_avance[8], suma_avance_suelta, n_avance_suelta, suma_altura, n_altura;
  vf enlazada[PIEZAS];  // 1 si la pieza sigue unida, directa o indirectamente, al centro
  vf rumbo;             // 1 en los mundos en que todas las piezas saben hacia dónde ir
  vf guia[PIEZAS][3];   // la meta por la rapidez, en los ejes de cada pieza

  // ---------- sorteos ----------
  // cómo están los cables de las rodillas: todos bien, todos cruzados o cada uno a su suerte
  void cables(int mundo) {
    float suerte = azar.uniforme();
    for (int i = 0; i < PATAS; i++)
      sentido_rodilla[2 + i * SEG][mundo] = suerte < .45f   ? 1.f
                                            : suerte < .75f ? -1.f
                                                            : (azar.uniforme() < .5f ? 1.f : -1.f);
  }
  // meta nueva para una parte: 0, el cuerpo; 1+i, la pata i si va suelta. A veces, quedarse quieta
  void meta1(int mundo, int parte) {
    float angulo = azar.entre(0, 6.2832f), suerte = azar.uniforme();
    float metros_por_segundo =
        suerte < .12f ? 0 : (parte ? azar.entre(.15f, .6f) : azar.entre(.3f, 1.35f));
    pon(meta[parte], mundo, cosf(angulo), sinf(angulo), 0);
    rapidez[parte][mundo] = metros_por_segundo;
    falta_meta[mundo][parte] = azar.entre(2.5f, 8);
  }
  void suelta(int mundo, int pieza) { cuerpo.unida[pieza][mundo] = 0; }
  // vuelve a unir una pieza a su padre, y a ella todas las que van detrás en esa pata
  void une(int mundo, int pieza) {
    int pata = (pieza - 1) / SEG;
    cuerpo.unida[pieza][mundo] = 1;
    cuerpo.rigidez[pieza][mundo] = 1;
    colocaPata(cuerpo, mundo, pata, (pieza - 1) % SEG, azar.entre(-.3f, .3f),
               azar.entre(-.3f, .3f));
    for (int otra = pieza; otra < 1 + (pata + 1) * SEG; otra++)
      if (otra > pieza) cuerpo.unida[otra][mundo] = 1;
  }
  // una criatura nueva: otro cuerpo, otro suelo, otra postura y otras averías
  void nace(int mundo) {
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
    masas(cuerpo, mundo, f, azar.entre(.85f, 1.2f));
    // el sitio
    cuerpo.alturas_suelo[mundo] = suelos->relieves[azar.entero() % suelos->relieves.size()].data();
    cuerpo.escala_suelo[mundo] = azar.uniforme() < .35f ? 0 : azar.entre(0, 1) * mando->suelo;
    cuerpo.roce[mundo] = azar.uniforme() < .2f ? azar.entre(.15f, .4f) : azar.entre(.5f, 1.2f);
    cuerpo.gravedad[mundo] = azar.uniforme() < .15f ? azar.entre(3, 7) : 9.81f;
    // la postura: de pie, o en cualquier otra y desde más alto
    bool de_pie = azar.uniforme() < .55f;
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
    x[mundo] = azar.entre(-10, 10);
    y[mundo] = azar.entre(-10, 10);
    vf altura;
    Vec3 normal;
    cuerpo.mide_suelo(vec3(x, y, F(0)), altura, normal);
    pon(cuerpo.orientacion[0], mundo, giro);
    pon(cuerpo.pos[0], mundo, x[mundo], y[mundo],
        altura[mundo] + (de_pie ? .45f * escala : .85f * escala));
    pon(cuerpo.vel[0], mundo, azar.entre(-.3f, .3f), azar.entre(-.3f, .3f), 0);
    pon(cuerpo.vel_giro[0], mundo, 0, 0, 0);
    cuerpo.impulso_normal[0][0][mundo] = cuerpo.impulso_roce1[0][0][mundo] =
        cuerpo.impulso_roce2[0][0][mundo] = 0;
    for (int i = 0; i < PATAS; i++) {
      for (int tramo = 0; tramo < SEG; tramo++) {
        cuerpo.unida[1 + i * SEG + tramo][mundo] = 1;
        cuerpo.rigidez[1 + i * SEG + tramo][mundo] = 1;
      }
      colocaPata(cuerpo, mundo, i, 0, azar.entre(-.4f, .4f), azar.entre(-.4f, .4f));
    }
    // metas nuevas y nada que recordar
    for (int i = 0; i <= PATAS; i++) meta1(mundo, i);
    for (int pieza = 0; pieza < PIEZAS; pieza++) {
      for (int m = 0; m < MEM; m++) memoria[pieza][m][mundo] = 0;
      for (int a = 0; a < 2; a++) accion[pieza][a][mundo] = accion_previa[pieza][a][mundo] = 0;
      tiempo_aire[pieza][mundo] = 0;
    }
    // a algunas se les suelta una pata al nacer: tres de cada cuatro veces, entera; si no, desde
    // su segundo o su tercer tramo
    if (azar.uniforme() < .35f * mando->rotura)
      suelta(mundo, 1 + (azar.entero() % n_patas) * SEG +
                        (azar.uniforme() < .75f ? 0 : 1 + azar.entero() % 2));
    if (azar.uniforme() < SUELTAS)
      for (int i = 0; i < n_patas; i++)
        suelta(mundo, 1 + i * SEG);  // y en algunos mundos solo hay patas sueltas
    for (int i = 0; i < PATAS; i++) sentido_rodilla[2 + i * SEG][mundo] = ROD0;
    if (azar.uniforme() < mando->cable) cables(mundo);
    vida[mundo] = 0;
    vida_maxima[mundo] = azar.entre(10, 20);
  }
  void crea(int n_patas, uint64_t semilla, const Suelos* suelos, Mando* mando) {
    memset(this, 0, sizeof *this);
    for (auto& r : sentido_rodilla) r = F(ROD0);
    cuerpo.n_patas = n_patas;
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
      if (azar.uniforme() < DT * .10f * mando->rotura) {
        int tramo = azar.uniforme() < .75f ? 0 : 1 + azar.entero() % 2;
        suelta(mundo, 1 + (azar.entero() % cuerpo.n_patas) * SEG + tramo);
      }
      if (azar.uniforme() < DT * .16f * mando->rotura) {
        int i = azar.entero() % cuerpo.n_patas;
        for (int tramo = 0; tramo < SEG; tramo++)
          if (cuerpo.unida[1 + i * SEG + tramo][mundo] < .5f) {
            une(mundo, 1 + i * SEG + tramo);
            break;
          }
      }
      if (azar.uniforme() < DT * .12f * mando->cable) cables(mundo);
      if (azar.uniforme() < DT * .05f)
        cuerpo.roce[mundo] = azar.uniforme() < .3f ? azar.entre(.12f, .4f) : azar.entre(.5f, 1.2f);
    }
  }

  // ---------- un tic ----------
  // pasa lo que pide la red (-1..1) a ángulos de los músculos
  void actua(const vf pide[][2]) {
    for (int pieza = 1; pieza < cuerpo.n_piezas(); pieza++)
      for (int x = 0; x < 2; x++) {
        accion_previa[pieza][x] = accion[pieza][x];
        accion[pieza][x] = acota(pide[pieza][x], -1, 1);
        int tramo = (pieza - 1) % SEG;
        (x ? cuerpo.objetivo_z : cuerpo.objetivo_y)[pieza] =
            accion[pieza][x] * (x ? RECORRIDO_Z : RECORRIDO_Y)[tramo] *
            (tramo == 1 && !x ? sentido_rodilla[pieza] : F(1));
      }
  }
  void fisica() { cuerpo.tic(SUBPASOS, DT); }

  // a dónde tiene que ir una pieza: a donde el cuerpo si está enlazada; si no, a donde su pata.
  // Devuelve la dirección, y la deja también en 'direccion'
  Vec3 meta_de(int pieza, Vec3& direccion, vf& metros_por_segundo) {
    int pata = pieza ? (pieza - 1) / SEG : 0;
    direccion = meta[0];
    metros_por_segundo = rapidez[0];
    if (pieza) {
      vf con_centro = enlazada[pieza];
      direccion = elige(con_centro > F(.5f), meta[0], meta[1 + pata]);
      metros_por_segundo = elige(con_centro > F(.5f), rapidez[0], rapidez[1 + pata]);
    }
    return direccion;
  }
  // quién sabe hacia dónde hay que ir: el centro y, en una pata suelta, su primer tramo. A los
  // demás se lo tienen que contar (salvo con RUMBO=1)
  vf sabe_rumbo(int pieza) {
    if (!pieza) return F(1);
    return nivel(pieza) == 1 ? elige(cuerpo.unida[pieza] > F(.5f), rumbo, F(1)) : rumbo;
  }
  // cuánto pueden ayudar las patas que quedan: cada una entera cuenta 1, y si le faltan tramos,
  // menos
  METODO_EN_LINEA vf patas_utiles(int n_patas) {
    vf utiles = F(0);
    for (int i = 0; i < n_patas; i++)
      utiles += cuerpo.unida[1 + i * SEG] *
                (F(.4f) + F(.3f) * cuerpo.unida[2 + i * SEG] + F(.3f) * cuerpo.unida[3 + i * SEG]);
    return utiles;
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
      enlazada[pieza] = enlazada[padre(pieza)] * cuerpo.unida[pieza];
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
      int id_padre = padre(pieza);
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
        int id_padre = padre(pieza);
        masa_conjunto[pieza] = elige(unida, masa_conjunto[id_padre], masa_conjunto[pieza]);
        altura_conjunto[pieza] = elige(unida, altura_conjunto[id_padre], altura_conjunto[pieza]);
        for (int x = 0; x < 3; x++)
          vel_conjunto[pieza][x] = elige(unida, vel_conjunto[id_padre][x], vel_conjunto[pieza][x]);
      }
    }

    // ---------- los sentidos ----------
    vf utiles = patas_utiles(n_patas);
    Vec3 arriba = gira(cuerpo.orientacion[0], vec3(F(0), F(0), F(1)));  // la espalda del centro
    cuerpo.mide_alturas();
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
      for (int x = 0; x < 3; x++) s[3 + x] = guia[pieza][x] * sabe_rumbo(pieza);
      // 6-11: a qué velocidad se mueve y gira
      s[6] = vel_local.x * .7f;
      s[7] = vel_local.y * .7f;
      s[8] = vel_local.z * .7f;
      s[9] = acota(vel_giro_local.x * .15f, -3, 3);
      s[10] = acota(vel_giro_local.y * .15f, -3, 3);
      s[11] = acota(vel_giro_local.z * .15f, -3, 3);
      // 12-17, de su unión: qué ángulos tiene, a qué velocidad cambian y cuáles pidió la
      // última vez
      vf unida = pieza ? cuerpo.unida[pieza] : F(0);
      vf angulo_y = F(0), angulo_z = F(0), vel_y = F(0), vel_z = F(0);
      if (pieza) {
        int id_padre = padre(pieza);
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
      s[21] = pieza ? acota(cuerpo.altura_extremo[pieza][1], -.1f, .8f) * 1.5f : s[20];
      // 22-23: si está unida a su padre, y si sujeta ella a otra (el centro: cuántas patas tiene)
      s[22] = unida;
      s[23] =
          pieza == 0 ? utiles * (1 / 3.f) : (nivel(pieza) < SEG ? cuerpo.unida[pieza + 1] : F(0));
      // 24-27: a cuántas uniones está del centro. Un 1 en la que toca y 0 en las otras
      for (int t = 0; t < 4; t++) s[24 + t] = F(nivel(pieza) == t);
      // 28-29. La cadera: en qué lado del centro va
      if (nivel(pieza) == 1) {
        vf inv_norma = F(1) / raiz(cuerpo.anclaje[pieza].x * cuerpo.anclaje[pieza].x +
                                   cuerpo.anclaje[pieza].y * cuerpo.anclaje[pieza].y);
        s[28] = cuerpo.anclaje[pieza].x * inv_norma * unida;
        s[29] = cuerpo.anclaje[pieza].y * inv_norma * unida;
      } else if (pieza) {
        // los otros tramos: lo que pidió contra lo que pasó
        s[28] = acota(accion[pieza][0] * angulo_y * 2.f, -1, 1);
        s[29] = acota(accion[pieza][1] * angulo_z * 2.f, -1, 1);
      } else
        s[28] = s[29] = F(0);
      // 30: su tamaño. 31: cuánto se esfuerzan sus dos músculos: 0, nada; 1,4, los dos a tope
      s[30] = (pieza ? cuerpo.medio_largo[pieza] * 2.f : cuerpo.radio[0]) * 3.f - F(.8f);
      s[31] = pieza ? cuerpo.esfuerzo[pieza] / cuerpo.par_maximo[pieza] * unida : F(0);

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
      c[10] = cuerpo.escala_suelo;
      c[11] = masa_conjunto[pieza] * .15f;
      c[12] = acota(raiz(prod_escalar(cuerpo.vel_giro[0], cuerpo.vel_giro[0])) * .2f, 0, 3) *
              con_centro;
      c[13] = accion[pieza][0] - accion_previa[pieza][0];
      c[14] = accion[pieza][1] - accion_previa[pieza][1];
      c[15] = pieza ? sentido_rodilla[pieza] : F(1);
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
      vf por_ir = minimo(avanza / referencia, F(1)) -
                  F(.35f) * minimo(valor_absoluto(se_desvia) / referencia, F(2)) -
                  F(.35f) * maximo(avanza / referencia - F(1.15f), F(0)) * con_centro;
      // una pata suelta: cuanto más deprisa mejor, aunque se desvíe un poco
      vf por_ir_suelta = acota(avanza * F(1 / TOPE_SUELTA), -1, 2) -
                         F(.12f) * minimo(valor_absoluto(se_desvia) * F(1 / TOPE_SUELTA), F(2));
      por_ir = elige(con_centro > F(.5f), por_ir, por_ir_suelta);
      vf por_quedarse =
          F(.8f) - F(2.2f) * minimo(raiz(avanza * avanza + se_desvia * se_desvia), F(1));
      vf comun = elige(quieto, por_quedarse, por_ir);
      // si le quedan patas para estar de pie: alta, derecha, sin balancearse y sin botar
      vf altura = acota((cuerpo.altura_extremo[0][0] / escalas() - F(.02f)) * (1 / .16f), 0, 1);
      vf puede_estar_de_pie = acota(utiles - F(1.5f), 0, 1);
      comun += con_centro * puede_estar_de_pie *
               (F(.55f) * altura + F(.45f) * arriba.z -
                F(.05f) * minimo(cuerpo.vel_giro[0].x * cuerpo.vel_giro[0].x +
                                     cuerpo.vel_giro[0].y * cuerpo.vel_giro[0].y,
                                 F(8)) -
                F(.25f) * minimo(cuerpo.vel[0].z * cuerpo.vel[0].z, F(4)));
      // lo de cada pieza
      vf propio = F(0);
      if (pieza) {
        vf unida = cuerpo.unida[pieza];
        vf cambio_y = accion[pieza][0] - accion_previa[pieza][0];
        vf cambio_z = accion[pieza][1] - accion_previa[pieza][1];
        vf esfuerzo = cuerpo.esfuerzo[pieza] / cuerpo.par_maximo[pieza];
        Vec3 vel_union = cuerpo.vel_giro[pieza] - cuerpo.vel_giro[padre(pieza)];
        // cuesta apartarse de la postura de reposo
        propio -= unida * con_centro * puede_estar_de_pie *
                  (F(.045f) * cuerpo.angulo_y[pieza] * cuerpo.angulo_y[pieza] +
                   F(.07f) * cuerpo.angulo_z[pieza] * cuerpo.angulo_z[pieza]);
        // y los gestos bruscos, el esfuerzo y mover deprisa la unión
        propio -= unida * (F(.35f) + F(.65f) * con_centro) *
                  (F(.012f) * (cambio_y * cambio_y + cambio_z * cambio_z) +
                   F(.10f) * esfuerzo * esfuerzo +
                   F(.0016f) * minimo(prod_escalar(vel_union, vel_union), F(300)));
        if (nivel(pieza) == SEG) {
          // el pie: que no resbale, y que dé pasos de más de .16 segundos en el aire
          Vec3 vel_pie =
              cuerpo.vel[pieza] +
              prod_vectorial(cuerpo.vel_giro[pieza], cuerpo.eje[pieza] * cuerpo.medio_largo[pieza]);
          vf resbala = raiz(vel_pie.x * vel_pie.x + vel_pie.y * vel_pie.y) *
                       elige(cuerpo.apoyo[pieza][0] > F(2), F(1), F(0));
          propio -= F(.12f) * minimo(resbala, F(3)) * con_centro;
          vi toca = cuerpo.apoyo[pieza][0] > F(1);
          vf paso = elige(toca & (tiempo_aire[pieza] > F(0)),
                          minimo(tiempo_aire[pieza], F(.4f)) - F(.16f), F(0)) *
                    elige(quieto, F(0), F(1)) * con_centro;
          propio += paso * 2.2f;
          tiempo_aire[pieza] = elige(toca, F(0), tiempo_aire[pieza] + F(DT));
        } else  // los otros tramos no deberían apoyarse
          propio -=
              F(.22f) * vtanh(cuerpo.apoyo[pieza][0] * .05f) * con_centro * puede_estar_de_pie;
      } else  // ni el centro
        propio -= F(.25f) * vtanh(cuerpo.apoyo[0][0] * .03f) * puede_estar_de_pie;
      premio[pieza] = (comun * .6f + propio) * .1f;
      // las medidas para el cuaderno
      for (int mundo = 0; mundo < W; mundo++)
        if (pedida[mundo] > .05f) {
          if (pieza == 0) {
            int quedan = 0;
            for (int i = 0; i < n_patas; i++) quedan += cuerpo.unida[1 + i * SEG][mundo] > .5f;
            suma_avance[quedan] += avanza[mundo] / exigida[mundo];
            n_avance[quedan]++;
            suma_altura += cuerpo.altura_extremo[0][0][mundo];
            n_altura++;
          } else if (nivel(pieza) == 1 && con_centro[mundo] < .5f) {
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
  // devuelve máscara de los que acaban; los rotos (números imposibles) también. Las dos preguntas
  // van escritas del revés para que un NaN no pase por bueno. En el entrenador hace falta además
  // -fno-finite-math-only: con -ffast-math a secas, el compilador da por hecho que no hay ninguno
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
      if (roto || vida[mundo] > vida_maxima[mundo]) acabados[mundo] = -1;
    }
    return acabados;
  }
};
