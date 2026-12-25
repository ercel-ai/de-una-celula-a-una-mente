// La fórmula que corre al lado de la red por el suelo roto: una marcha escrita a mano, sin red, con
// reloj, tacto y reflejos. Es para cuerpos de un solo centro.
//
// Los 18 primeros números son los de la marcha de antes (../controles/marcha-18/marcha.h). Los demás
// son reflejos como los que se usan en los robots con patas: levantar más al tropezar, bajar a
// buscar el suelo, tantear si no lo hay, esperar a que el pie apoye, enderezarse y salir de un
// atasco. Los busca un programa en estos mismos suelos: ver LEEME.md.
//
// Se le da hecho lo que la red no tiene: un reloj común, el rumbo en cada pata, cuántas patas hay,
// cuáles faltan, en qué ángulo está cada una y lo que nota cada pie. Tampoco ella ve el suelo que
// tiene delante.
#pragma once
#include "../libre/mundo.h"
#include "../libre/mano.h"

// Qué hace cada número. Los que van con alza, zancada, lado o reflejos son partes del recorrido del
// músculo, que llega a 1
enum Numero {
  PASOS = 0,  // por segundo: 1,5, y hasta cuatro
  ORDEN = 1,  // en qué orden pisan
  // las tres uniones de cada pata, de arriba abajo: cuánto se alza al volar, cuánto va adelante y
  // atrás si el rumbo es hacia donde apunta, y el ángulo fijo. Y cuánto va de lado, las dos primeras
  CADERA_ALZA = 2,
  CADERA_ZANCADA = 3,
  CADERA_FIJO = 4,
  CADERA_LADO = 5,
  RODILLA_ALZA = 6,
  RODILLA_ZANCADA = 7,
  RODILLA_FIJO = 8,
  RODILLA_LADO = 9,
  PIE_ALZA = 10,
  PIE_ZANCADA = 11,
  PIE_FIJO = 12,
  // enderezarse: lo que empuja la pata hacia la que se vence el cuerpo
  CADERA_ENDEREZA = 13,
  RODILLA_ENDEREZA = 14,
  // cuánto se corren las patas de al lado hacia el hueco de una que falta
  CADERA_HUECO = 15,
  RODILLA_HUECO = 16,
  PASOS_SI_FALTA = 17,  // pasos por segundo de más cuando falta alguna pata
  // tropezar: tocar algo mientras la pata vuela
  CADERA_TROPIEZO = 18,
  RODILLA_TROPIEZO = 19,
  DURA_TROPIEZO = 20,  // segundos que tarda en pasarse
  // no levantar bastante: a qué altura quiere pasar el pie, y cuánto sube si no llega
  CADERA_CORTO = 21,
  ALTURA_DE_PASO = 22,
  RODILLA_CORTO = 23,
  // buscar el suelo: bajar la pata que ya tendría que estar apoyada
  CADERA_BUSCA = 24,
  RODILLA_BUSCA = 25,
  PISA_ANTES = 26,  // si toca antes de tiempo, cuánto se adelanta su reloj
  ESPERA = 27,      // y si aún no ha tocado, cuánto lo frena
  // salir de un atasco: alzar más, ir más deprisa y tirar hacia un lado
  ATASCO_ALZA = 28,
  ATASCO_PASOS = 29,
  ATASCO_LADO = 30,
  ATASCO_VEL = 31,      // por debajo de cuántos metros por segundo cree que está atascada
  FRENA_GIRO = 32,      // lo que empuja para que el cuerpo no se balancee
  CORRIGE_ALTURA = 33,  // y para que vaya ni muy alto ni muy bajo
  PIE_TROPIEZO = 34,
  FRENA_TROPIEZO = 35,  // cuánto frena su reloj al tropezar
  // tantear: debajo del pie no hay nada, y lo mueve hasta que lo encuentra
  HAY_VACIO = 36,  // a partir de cuántos metros
  CADERA_TANTEA = 37,
  RODILLA_TANTEA = 38,
  LADO_TANTEA = 39,
  FRENA_TANTEO = 40,  // cuánto frena su reloj mientras tanto
  RITMO_TANTEO = 41,
  // los tres últimos, solo para cuando faltan patas
  REPARTE = 42,          // cuánto se corrigen los turnos de las que quedan para que sean iguales
  REPARTE_SENTIDO = 43,  // y si va antes la de un lado o la del otro
  MAS_APOYADA = 44,      // cuánto más rato pasa cada una apoyada que en el aire
  NREG = 45
};
// Tres juegos de números: con todas las patas, si le falta alguna y si le quedan tres. La fórmula
// sabe siempre cuántas le quedan
constexpr int JUEGOS = 3;

// Lo que recuerda la fórmula de una decisión a otra, por pata y por mundo.
// EstadoR, nace y trae no se renombran: el .wasm lleva dentro sus nombres, y así sale igual que el
// que se midió
struct EstadoR {
  float fase[PATAS][W];      // el reloj de la pata, de 0 a 1. Hasta 0,5 va por el aire
  float tropiezo[PATAS][W];  // 1 al tropezar, y baja a 0
  float busca[PATAS][W];     // de 0 a 1, según lleva sin apoyar cuando ya debería
  float tantea[PATAS][W];    // cuánto lleva tanteando
  float vel_media[W];        // hacia la meta, m/s
  float atasco[W];           // segundos que lleva sin avanzar
  float lado[W];             // hacia cuál tira para salir: 1 o -1
  bool nuevo[W];             // acaba de nacer: hay que repartir los turnos
  void nace(int k) {
    for (int i = 0; i < PATAS; i++) fase[i][k] = tropiezo[i][k] = busca[i][k] = tantea[i][k] = 0;
    vel_media[k] = .6f;
    atasco[k] = 0;
    lado[k] = 1;
    nuevo[k] = true;
  }
  void nace() {
    for (int k = 0; k < W; k++) nace(k);
  }
  // copia de otro estado lo de un solo mundo
  void trae(const EstadoR& otro, int k) {
    for (int i = 0; i < PATAS; i++) {
      fase[i][k] = otro.fase[i][k];
      tropiezo[i][k] = otro.tropiezo[i][k];
      busca[i][k] = otro.busca[i][k];
      tantea[i][k] = otro.tantea[i][k];
    }
    vel_media[k] = otro.vel_media[k];
    atasco[k] = otro.atasco[k];
    lado[k] = otro.lado[k];
    nuevo[k] = otro.nuevo[k];
  }
};

// ¿cuenta como pata perdida la que ha perdido un trozo? Si no, solo la que falta entera
static bool ROTA_CUENTA = true;

// Lo que ven todas las patas de una criatura, en los ejes de su centro
struct Vista {
  Vec3 rumbo, arriba, vel_giro;
};

// Vencida más de 60 grados mandan los números de levantarse de la marcha de antes. El turno va por
// el orden en que las patas rodean el cuerpo, no por su número: al volver a montarse ya no
// coinciden
EN_LINEA void levanta(const Mundo& m, int k, int n_patas, const Vista& vista, EstadoR& estado,
                      vf pide[][2]) {
  const Arbol& arbol = m.cuerpo.arbol;
  const float tau = 6.2831853f;
  const Forma& f = m.forma[k];
  float pasos_por_segundo = 1.5f + 2.5f * fabsf(MARCHA[1][0]);
  const float* p = MARCHA[1];
  int orden = p[1] > .33f ? 1 : p[1] > -.33f ? 2 : 3;
  for (int i = 0; i < n_patas; i++) {
    int turno = 0;
    const float sitio = sin_vueltas_enteras((f.angulo[i] - f.angulo[0]) / tau);
    for (int j = 1; j < n_patas; j++)
      if (j != i && sin_vueltas_enteras((f.angulo[j] - f.angulo[0]) / tau) < sitio) turno++;
    if (i > 0) turno++;
    estado.fase[i][k] = sin_vueltas_enteras(estado.fase[i][k] + pasos_por_segundo * DT);
    float angulo = f.angulo[i], ca = cosf(angulo), sa = sinf(angulo);
    float fase = tau * sin_vueltas_enteras(estado.fase[0][k] + (float)(turno * orden) / n_patas);
    float c = cosf(fase), s = sinf(fase), alza = s > 0 ? s : 0;
    float lado = ca * vista.rumbo.y[k] - sa * vista.rumbo.x[k];
    float frente = ca * vista.rumbo.x[k] + sa * vista.rumbo.y[k];
    float cae = ca * vista.arriba.x[k] + sa * vista.arriba.y[k];
    vf(*tramo)[2] = pide + arbol.cadera[i];
    tramo[0][0][k] = p[2] * alza + p[3] * frente * c + p[4] * .6f + 2.f * p[13] * cae;
    tramo[0][1][k] = p[5] * lado * c * 1.3f;
    tramo[1][0][k] = p[6] * alza + p[7] * frente * c + p[8] * .6f + 2.f * p[14] * cae;
    tramo[1][1][k] = p[9] * lado * c;
    tramo[2][0][k] = p[10] * alza + p[11] * frente * c + p[12] * .6f;
    tramo[2][1][k] = 0;
  }
}

// Con patas de menos, las que quedan se reparten el turno por igual, en el orden en que rodean el
// cuerpo. Se van corriendo poco a poco
EN_LINEA void reparte_turnos(const Mundo& m, int k, const float* p, EstadoR& estado) {
  const Arbol& arbol = m.cuerpo.arbol;
  const float tau = 6.2831853f;
  int quedan[PATAS], n = 0;  // en orden
  for (int i = 0; i < arbol.n_patas; i++)
    if (m.cuerpo.unida[arbol.cadera[i]][k] >= .5f) {
      float sitio = sin_vueltas_enteras(m.forma[k].angulo[i] / tau);
      int q = n++;
      while (q > 0 && sin_vueltas_enteras(m.forma[k].angulo[quedan[q - 1]] / tau) > sitio) {
        quedan[q] = quedan[q - 1];
        q--;
      }
      quedan[q] = i;
    }
  const float paso = fminf(1, fabsf(p[REPARTE])) * 6 * DT;
  for (int q = 1; q < n; q++) {
    // cuánto le falta a su reloj, en vueltas, por el camino más corto
    float falta = estado.fase[quedan[0]][k] + (p[REPARTE_SENTIDO] < 0 ? -1.f : 1.f) * q / n -
                  estado.fase[quedan[q]][k];
    falta -= floorf(falta + .5f);
    estado.fase[quedan[q]][k] = sin_vueltas_enteras(estado.fase[quedan[q]][k] + paso * falta + 1);
  }
}

// Una decisión de la fórmula, para los W mundos. numeros: NREG o, si 'tres', JUEGOS veces NREG.
// pide: los dos ángulos de cada pieza, de -1 a 1, como los que pide la red. con_prisa: solo cuando
// hace de maestra; la zancada, según la prisa que se le pida
static void regla(const Mundo& m, const float* numeros, EstadoR& estado, vf pide[][2],
                  bool con_prisa = false, bool tres = false) {
  const Arbol& arbol = m.cuerpo.arbol;
  const Cuerpo& cuerpo = m.cuerpo;
  const int n_patas = arbol.n_patas;
  const float tau = 6.2831853f;  // una vuelta
  Vista vista;
  vista.rumbo = gira_al_reves(cuerpo.orientacion[0], m.meta[0]);
  vista.arriba = gira_al_reves(cuerpo.orientacion[0], vec3(F(0), F(0), F(1)));
  vista.vel_giro = gira_al_reves(cuerpo.orientacion[0], cuerpo.vel_giro[0]);
  const vf derecha = vista.arriba.z;
  for (int k = 0; k < W; k++) {
    // ---------- cuántas patas le faltan, y con qué juego de números va ----------
    float faltan = 0;
    for (int i = 0; i < n_patas; i++)
      faltan += ROTA_CUENTA ? fminf(1, (cuerpo.unida[arbol.cadera[i]][k] < .5f) +
                                           (cuerpo.unida[arbol.cadera[i] + 1][k] < .5f) +
                                           (cuerpo.unida[arbol.cadera[i] + 2][k] < .5f))
                            : cuerpo.unida[arbol.cadera[i]][k] < .5f;
    const float* p = numeros + (tres ? NREG * (faltan <= 0               ? 0
                                               : n_patas - faltan <= 3.f ? 2
                                                                         : 1)
                                     : 0);
    const int orden = p[ORDEN] > .33f ? 1 : p[ORDEN] > -.33f ? 2 : 3;
    float pasos_por_segundo =
        1.5f + 2.5f * fabsf(p[PASOS]) + (faltan > 0 ? 1.5f * p[PASOS_SI_FALTA] : 0.f);
    if (estado.nuevo[k]) {
      for (int i = 0; i < n_patas; i++)
        estado.fase[i][k] = sin_vueltas_enteras(m.forma[k].angulo[i] * (float)orden / tau);
      estado.nuevo[k] = false;
    }

    // ---------- ¿está atascada? Cada tres segundos prueba hacia el otro lado ----------
    float avanza =
        m.vel_conjunto[0][0][k] * m.meta[0].x[k] + m.vel_conjunto[0][1][k] * m.meta[0].y[k];
    estado.vel_media[k] += (avanza - estado.vel_media[k]) * DT / .8f;
    if (estado.vel_media[k] < .12f + .25f * fabsf(p[ATASCO_VEL]))
      estado.atasco[k] = fminf(estado.atasco[k] + DT, 3);
    else
      estado.atasco[k] = fmaxf(estado.atasco[k] - 2 * DT, 0);
    if (estado.atasco[k] >= 3) {
      estado.atasco[k] = 1;
      estado.lado[k] = -estado.lado[k];
    }
    const float atasco = limita(estado.atasco[k] - .5f, 0, 1);

    const bool volcada = derecha[k] < .5f;
    float altura_centro = cuerpo.altura_extremo[0][0][k];
    if (volcada) {
      levanta(m, k, n_patas, vista, estado, pide);
      continue;
    }
    if (faltan > 0 && p[REPARTE] != 0) reparte_turnos(m, k, p, estado);
    const float mas_apoyada = faltan > 0 ? limita(fabsf(p[MAS_APOYADA]), 0, 1) : 0;

    for (int i = 0; i < n_patas; i++) {
      int cadera = arbol.cadera[i];
      float angulo = m.forma[k].angulo[i], ca = cosf(angulo), sa = sinf(angulo);
      float reloj = estado.fase[i][k];
      bool vuela = reloj < .5f;

      // ---------- lo que nota: pisa con el último trozo que le queda a la pata ----------
      const int pie = cuerpo.unida[cadera + 1][k] < .5f   ? cadera
                      : cuerpo.unida[cadera + 2][k] < .5f ? cadera + 1
                                                          : cadera + 2;
      float apoya = cuerpo.apoyo[pie][0][k];                                 // newtons
      float apoya_antes = pie > cadera ? cuerpo.apoyo[pie - 1][0][k] : 0.f;  // el trozo de encima
      float altura_pie = cuerpo.altura_extremo[pie][0][k];
      bool toca = apoya > 3;
      if (vuela && (apoya_antes > 3 || (toca && reloj < .3f && reloj > .06f)))
        estado.tropiezo[i][k] = 1;
      else
        estado.tropiezo[i][k] =
            fmaxf(0, estado.tropiezo[i][k] - DT / (.08f + .4f * fabsf(p[DURA_TROPIEZO])));
      if (!vuela && !toca)
        estado.busca[i][k] = fminf(1, estado.busca[i][k] + DT / .25f);
      else
        estado.busca[i][k] = 0;
      bool vacio =
          altura_pie > .16f + .4f * fabsf(p[HAY_VACIO]) && !toca && (reloj > .3f && reloj < .8f);
      if (vacio)
        estado.tantea[i][k] = fminf(estado.tantea[i][k] + DT / .3f, 3);
      else if (toca || reloj < .15f)
        estado.tantea[i][k] = 0;
      const float tantea = estado.tantea[i][k];
      const float vaiven =
          tantea > 0 ? sinf(3.14159f * tantea * (.5f + fabsf(p[RITMO_TANTEO]))) : 0;

      // ---------- su reloj, que los reflejos adelantan o frenan ----------
      float ritmo = vuela ? 1 + 2 * mas_apoyada : 1 - .5f * mas_apoyada;
      if (tantea > 0) ritmo *= 1 - limita(p[FRENA_TANTEO], 0, 1);
      if (vuela && reloj > .3f && toca) ritmo += 3 * fmaxf(0, p[PISA_ANTES]);
      if (!vuela && reloj < .75f && !toca) ritmo *= 1 - limita(fabsf(p[ESPERA]), 0, 1);
      if (vuela && estado.tropiezo[i][k] > 0) ritmo *= 1 - .7f * limita(p[FRENA_TROPIEZO], 0, 1);
      reloj = estado.fase[i][k] = sin_vueltas_enteras(
          reloj + pasos_por_segundo * (1 + .5f * p[ATASCO_PASOS] * atasco) * ritmo * DT);

      // ---------- la onda ----------
      float fase = tau * reloj, c = cosf(fase), s = sinf(fase);
      float alza = (s > 0 ? s : 0) * (1 + limita(p[ATASCO_ALZA], -1, 2) * atasco);
      // cuánto queda el rumbo hacia un lado de esta pata y cuánto hacia donde apunta
      float lado = ca * vista.rumbo.y[k] - sa * vista.rumbo.x[k];
      float frente = ca * vista.rumbo.x[k] + sa * vista.rumbo.y[k];
      // negativo si el cuerpo se vence hacia esta pata; y a qué velocidad se está venciendo
      float cae = ca * vista.arriba.x[k] + sa * vista.arriba.y[k];
      float gira = -(ca * vista.vel_giro.y[k] - sa * vista.vel_giro.x[k]);
      if (con_prisa) {
        float parte = limita(m.rapidez[0][k] / 2.f, 0, 1);
        lado *= parte;
        frente *= parte;
        alza *= .55f + .45f * parte;
      }
      {  // atascada, de lado según hacia dónde va, no según cómo está girado el cuerpo
        const float tira = p[ATASCO_LADO] * atasco * estado.lado[k];
        lado += tira * (ca * vista.rumbo.x[k] + sa * vista.rumbo.y[k]);
        frente += tira * (sa * vista.rumbo.x[k] - ca * vista.rumbo.y[k]);
      }
      float hueco = 0;  // hacia dónde queda la pata que falta, si está al lado
      if (faltan > 0)
        for (int j = 0; j < n_patas; j++)
          if (cuerpo.unida[arbol.cadera[j]][k] < .5f) {
            float d = m.forma[k].angulo[j] - angulo;
            d -= tau * floorf(d / tau + .5f);
            float cerca = 1 - fabsf(d) / 1.9f;
            if (cerca > 0) hueco += d > 0 ? cerca : -cerca;
          }

      // ---------- los reflejos ----------
      // lo que le falta al pie para pasar a la altura que quiere
      float corto =
          s > 0 ? fmaxf(0, .05f + .25f * fabsf(p[ALTURA_DE_PASO]) - altura_pie) * 4 * s : 0;
      float busca = estado.busca[i][k], tropiezo = estado.tropiezo[i][k];
      float nivel = 2.f * p[CADERA_ENDEREZA] * cae + .3f * p[FRENA_GIRO] * gira +
                    2 * p[CORRIGE_ALTURA] * (.32f * m.forma[k].escala - altura_centro);
      vf(*tramo)[2] = pide + cadera;
      tramo[0][0][k] = p[CADERA_ALZA] * alza + p[CADERA_ZANCADA] * frente * c +
                       p[CADERA_FIJO] * .6f + nivel + p[CADERA_TROPIEZO] * tropiezo +
                       p[CADERA_CORTO] * corto + p[CADERA_BUSCA] * busca +
                       p[CADERA_TANTEA] * vaiven;
      tramo[0][1][k] = p[CADERA_LADO] * lado * c * 1.3f + p[CADERA_HUECO] * hueco +
                       p[LADO_TANTEA] * vaiven * estado.lado[k];
      tramo[1][0][k] = p[RODILLA_ALZA] * alza + p[RODILLA_ZANCADA] * frente * c +
                       p[RODILLA_FIJO] * .6f + 2.f * p[RODILLA_ENDEREZA] * cae +
                       p[RODILLA_TROPIEZO] * tropiezo + p[RODILLA_CORTO] * corto +
                       p[RODILLA_BUSCA] * busca + p[RODILLA_TANTEA] * vaiven;
      tramo[1][1][k] = p[RODILLA_LADO] * lado * c + p[RODILLA_HUECO] * hueco;
      tramo[2][0][k] = p[PIE_ALZA] * alza + p[PIE_ZANCADA] * frente * c + p[PIE_FIJO] * .6f +
                       p[PIE_TROPIEZO] * tropiezo;
      tramo[2][1][k] = 0;
    }
  }
}

// los de la marcha de antes, que no tiene reflejos
static void regla_de_antes(float* numeros) {
  for (int i = 0; i < NREG; i++) numeros[i] = i < 18 ? MARCHA[0][i] : 0;
}
