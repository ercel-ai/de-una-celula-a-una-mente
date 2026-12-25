// La red: una sola, copiada en cada pieza. Cada copia lee sus sentidos, su memoria y la de las
// piezas que toca. Es la de ../red.h, con los mismos pesos. Lo único que cambia es a quién oye
// cada pieza: lo dice el Arbol, y dos centros unidos se oyen como iguales.
// Aquí están la cuenta hacia delante (piensa), la del crítico que puntúa mientras se aprende
// (valora) y la derivada de las dos, escrita a mano (aprende).
#pragma once
#include "cuerpo.h"
// El crítico que puntúa en el entrenamiento del suelo roto ve además el suelo que hay delante, en
// nueve sitios. La red, no
#if defined(__wasm__) || defined(SIN_TERRENO)
#  define SENT_CRITICO_ 16
#else
#  define SENT_CRITICO_ 25
#endif
enum {
  SENT = 32,             // sentidos de cada pieza: la lista está en mundo.h
  MEM = 24,              // números de su memoria
  ENT = SENT + 3 * MEM,  // lo que entra: sentidos, su memoria y lo que oye de arriba y de abajo
  H1 = 48,               // neuronas de la primera capa
  H2 = 48,               // y de la segunda
  SAL = MEM + 2,         // lo que sale: la memoria que propone y los dos ángulos que pide
  SENT_CRITICO = SENT_CRITICO_,  // lo que ve además el crítico: la lista está en mundo.h
  H_CRITICO = 32                 // neuronas de su única capa oculta
};
// Todos los números que se aprenden. Las matrices van [lo que entra][lo que sale].
// Para andar bastan los N_PESOS_ACTOR primeros, hasta 'ritmo': son los que viajan al navegador
struct Pesos {
  float W1[ENT][H1], b1[H1];   // primera capa: matriz y sesgos
  float W2[H1][H2], b2[H2];    // segunda
  float Wo[H2][SAL], bo[SAL];  // salida
  // qué parte de cada número de la memoria se renueva en cada decisión; ritmos() la pasa a 0..1
  float ritmo[MEM];
  // logaritmo de la desviación del azar que se suma a cada ángulo al practicar
  float log_desv[2];
  // el crítico: una capa oculta y un solo número de salida, el premio que espera
  float critico_W1[H2 + SENT_CRITICO][H_CRITICO], critico_b1[H_CRITICO];
  float critico_W2[H_CRITICO][1], critico_b2[1];
};
constexpr int N_PESOS = sizeof(Pesos) / 4;
constexpr int N_PESOS_ACTOR = (ENT + 1) * H1 + (H1 + 1) * H2 + (H2 + 1) * SAL + MEM;

// ---------- multiplicar por una matriz ----------
// cuántas salidas se acumulan a la vez, sin pasar por la memoria
#if W == 16
enum { BLOQUE = 24 };
#else
enum { BLOQUE = 8 };
#endif
// mulsuma para ANCHO salidas seguidas. n_sal es el ancho de la matriz entera
template <int ANCHO>
EN_LINEA void mulsuma_bloque(const vf* __restrict entrada, int n_ent, const float* __restrict pesos,
                             int n_sal, vf* __restrict salida) {
  vf suma[ANCHO];
#pragma clang loop unroll(full)
  for (int o = 0; o < ANCHO; o++) suma[o] = salida[o];
  for (int i = 0; i < n_ent; i++) {
    vf xi = entrada[i];
    const float* pesos_i = pesos + (long)i * n_sal;
#pragma clang loop unroll(full)
    for (int o = 0; o < ANCHO; o++) suma[o] += xi * pesos_i[o];
  }
#pragma clang loop unroll(full)
  for (int o = 0; o < ANCHO; o++) salida[o] = suma[o];
}
// salida += entrada por la matriz pesos[n_ent][n_sal]
static void mulsuma(const vf* entrada, int n_ent, const float* pesos, int n_sal, vf* salida) {
  int o = 0;
  for (; o + BLOQUE <= n_sal; o += BLOQUE)
    mulsuma_bloque<BLOQUE>(entrada, n_ent, pesos + o, n_sal, salida + o);
  for (; o + 8 <= n_sal; o += 8) mulsuma_bloque<8>(entrada, n_ent, pesos + o, n_sal, salida + o);
  for (; o < n_sal; o++) mulsuma_bloque<1>(entrada, n_ent, pesos + o, n_sal, salida + o);
}
// recta por arriba, se satura en -1 por abajo
EN_LINEA vf activacion(vf x) {
  return elige(x > F(0), x, x / (F(1) - x));
}
EN_LINEA vf derivada_activacion(vf x) {
  vf d = F(1) / (F(1) - x);
  return elige(x > F(0), F(1), d * d);
}

// ---------- el gradiente de una matriz ----------
// traspone un bloque de WxW números: de un vf por salida a una fila por mundo. ancho: cuántos
// números hay de una fila de 'salida' a la siguiente
#if W == 16
#  include <immintrin.h>
static void traspone_bloque(const vf* entrada, float* salida, int ancho) {
  __m512 fila[16], temp[16];
  for (int i = 0; i < 16; i++) fila[i] = (__m512)entrada[i];
  for (int i = 0; i < 8; i++) {
    temp[2 * i] = _mm512_unpacklo_ps(fila[2 * i], fila[2 * i + 1]);
    temp[2 * i + 1] = _mm512_unpackhi_ps(fila[2 * i], fila[2 * i + 1]);
  }
  for (int i = 0; i < 4; i++) {
    __m512d a = _mm512_castps_pd(temp[4 * i]), b = _mm512_castps_pd(temp[4 * i + 2]);
    __m512d c = _mm512_castps_pd(temp[4 * i + 1]), d = _mm512_castps_pd(temp[4 * i + 3]);
    fila[4 * i] = _mm512_castpd_ps(_mm512_unpacklo_pd(a, b));
    fila[4 * i + 1] = _mm512_castpd_ps(_mm512_unpackhi_pd(a, b));
    fila[4 * i + 2] = _mm512_castpd_ps(_mm512_unpacklo_pd(c, d));
    fila[4 * i + 3] = _mm512_castpd_ps(_mm512_unpackhi_pd(c, d));
  }
  for (int i = 0; i < 4; i++) {
    temp[i] = _mm512_shuffle_f32x4(fila[i], fila[i + 4], 0x88);
    temp[i + 4] = _mm512_shuffle_f32x4(fila[i], fila[i + 4], 0xdd);
    temp[i + 8] = _mm512_shuffle_f32x4(fila[i + 8], fila[i + 12], 0x88);
    temp[i + 12] = _mm512_shuffle_f32x4(fila[i + 8], fila[i + 12], 0xdd);
  }
  for (int i = 0; i < 4; i++) {
    fila[i] = _mm512_shuffle_f32x4(temp[i], temp[i + 8], 0x88);
    fila[i + 4] = _mm512_shuffle_f32x4(temp[i + 4], temp[i + 12], 0x88);
    fila[i + 8] = _mm512_shuffle_f32x4(temp[i], temp[i + 8], 0xdd);
    fila[i + 12] = _mm512_shuffle_f32x4(temp[i + 4], temp[i + 12], 0xdd);
  }
  for (int i = 0; i < 16; i++) _mm512_storeu_ps(salida + i * ancho, fila[i]);
}
#else
static void traspone_bloque(const vf* entrada, float* salida, int ancho) {
  for (int i = 0; i < W; i++)
    for (int o = 0; o < W; o++) salida[i * ancho + o] = entrada[o][i];
}
#endif
// gradiente[i][o] += suma por mundo de entrada[i] * delta[o], con delta la derivada de la pérdida
// respecto a cada salida. Para que vaya rápido va por bloques: se ponen seguidas todas las salidas
// de un mundo y se acumulan varias entradas a la vez. Admite 64 salidas como mucho
static void grad(const vf* entrada, int n_ent, const vf* delta, int n_sal, float* gradiente) {
  alignas(64) float delta_mundo[W][64 + W];  // [mundo][salida]
  int n_vectores = (n_sal + W - 1) / W;      // vectores de W salidas; el último, relleno con ceros
  vf bloque[W];
  for (int v = 0; v < n_vectores; v++) {
    for (int o = 0; o < W; o++) bloque[o] = v * W + o < n_sal ? delta[v * W + o] : F(0);
    traspone_bloque(bloque, &delta_mundo[0][v * W], 64 + W);
  }
  constexpr int FILAS = W == 16 ? 6 : 2;  // entradas a la vez
  for (int v = 0; v < n_vectores; v += 4) {
    int columnas = n_vectores - v < 4 ? n_vectores - v : 4;  // vectores de esta tanda
    // las FILAS entradas de cada tanda por COLUMNAS vectores de salidas
    auto acumula = [&]<int COLUMNAS>() {
      for (int i = 0; i < n_ent; i += FILAS) {
        int filas = n_ent - i < FILAS ? n_ent - i : FILAS;
        vf suma[FILAS][COLUMNAS];
        for (auto& fila : suma)
          for (auto& s : fila) s = F(0);
        const float* x = (const float*)(entrada + i);
        if (filas == FILAS)
          for (int mundo = 0; mundo < W; mundo++) {
            vf d[COLUMNAS];
#pragma clang loop unroll(full)
            for (int c = 0; c < COLUMNAS; c++) d[c] = *(const vf*)&delta_mundo[mundo][(v + c) * W];
#pragma clang loop unroll(full)
            for (int f = 0; f < FILAS; f++) {
              vf xf = F(x[f * W + mundo]);
#pragma clang loop unroll(full)
              for (int c = 0; c < COLUMNAS; c++) suma[f][c] += xf * d[c];
            }
          }
        else
          for (int mundo = 0; mundo < W; mundo++)
            for (int f = 0; f < filas; f++)
              for (int c = 0; c < COLUMNAS; c++)
                suma[f][c] += F(x[f * W + mundo]) * *(const vf*)&delta_mundo[mundo][(v + c) * W];
        for (int f = 0; f < filas; f++)
          for (int c = 0; c < COLUMNAS; c++) {
            float* destino = gradiente + (i + f) * n_sal + (v + c) * W;
            int hasta_el_final = n_sal - (v + c) * W;
            if (hasta_el_final >= W) {
              vf total;
              memcpy(&total, destino, sizeof total);
              total += suma[f][c];
              memcpy(destino, &total, sizeof total);
            } else
              for (int o = 0; o < hasta_el_final; o++) destino[o] += suma[f][c][o];
          }
      }
    };
    if (columnas == 4)
      acumula.template operator()<4>();
    else if (columnas == 3)
      acumula.template operator()<3>();
    else if (columnas == 2)
      acumula.template operator()<2>();
    else
      acumula.template operator()<1>();
  }
}

// las matrices de Pesos, [lo que sale][lo que entra]: hacen falta para volver atrás
struct PesosTraspuestos {
  float W1[H1][ENT], W2[H2][H1], Wo[SAL][H2];
  float critico_W1[H_CRITICO][H2 + SENT_CRITICO], critico_W2[1][H_CRITICO];
};
static void trasponer(const Pesos& p, PesosTraspuestos& t) {
  for (int i = 0; i < ENT; i++)
    for (int o = 0; o < H1; o++) t.W1[o][i] = p.W1[i][o];
  for (int i = 0; i < H1; i++)
    for (int o = 0; o < H2; o++) t.W2[o][i] = p.W2[i][o];
  for (int i = 0; i < H2; i++)
    for (int o = 0; o < SAL; o++) t.Wo[o][i] = p.Wo[i][o];
  for (int i = 0; i < H2 + SENT_CRITICO; i++)
    for (int o = 0; o < H_CRITICO; o++) t.critico_W1[o][i] = p.critico_W1[i][o];
  for (int i = 0; i < H_CRITICO; i++) t.critico_W2[0][i] = p.critico_W2[i][0];
}

// ---------- una decisión ----------
// lo que hay que recordar para aprender de una decisión, de cada pieza
struct Paso {
  vf u[PIEZAS][ENT];  // lo que entró: sentidos, su memoria, lo de arriba y lo de abajo
  vf a1[PIEZAS][H1], h1[PIEZAS][H1];  // primera capa, antes y después de la activación
  vf a2[PIEZAS][H2];                  // segunda capa, igual. Detrás de h2 se ponen los sentidos
  vf h2[PIEZAS][H2 + SENT_CRITICO];   // del crítico, que lee las dos cosas seguidas
  vf o[PIEZAS][SAL];                  // salida
  vf c[PIEZAS][MEM];                  // memoria que propone: la salida, llevada a -1..1
  vf critico_a1[PIEZAS][H_CRITICO], critico_h1[PIEZAS][H_CRITICO];
  vf valor[PIEZAS];  // premio que el crítico espera de aquí en adelante
};
// por cuánto se multiplica lo que un centro oye de cada una de sus patas. Entre tramos, y entre
// centros, no se multiplica
constexpr float ENTRE = 1.f / 3.f;
#ifdef __wasm__
// multiplicaciones hechas por la red, por criatura: las que se enseñan en la página
static double MULTIPLICACIONES = 0;
#  define CUENTA_MULTIPLICACIONES(n) MULTIPLICACIONES += (n)
#else
#  define CUENTA_MULTIPLICACIONES(n)
#endif

// Los dos bloques entre marcas, <<oye y <<piensa, son los que se enseñan en la página: los de
// ../red.h, con los mismos nombres y con 'arbol' en vez del número de patas. Los de este:
//   b       la pieza que escucha
//   arbol   de quién cuelga cada pieza y a qué nivel está (cuerpo.h): 0, los centros
//   s       la memoria de todas las piezas, con MEM números cada una
//   unida   1 si la pieza está unida a la que la sujeta, 0 si está suelta
//   arriba  lo que le llega de la que la sujeta; abajo, de las que cuelgan de ella. Un centro que
//           cuelga de otro lo oye por abajo, como a sus patas
//   vf      un número por cada mundo que se calcula a la vez (vec.h); F(0), un cero en todos
//   ENTRE   lo que un centro oye de cada pata va multiplicado por esto
// clang-format off
//<<oye
static float NERVIO = 1.00f;  // 1: se oyen entre ellas. 0: mensajes cortados

// Lo que oye una pieza: la memoria de la que la sujeta y la de las que cuelgan
// de ella. Hacia dónde hay que ir solo lo sabe el centro: a las patas les tiene
// que llegar por aquí, de tramo en tramo.
static void escucha(int b, const Arbol &arbol, const vf s[][MEM],
                    const vf *unida, vf *arriba, vf *abajo) {
  for (int k = 0; k < MEM; k++) arriba[k] = abajo[k] = F(0);
  const bool es_centro = arbol.nivel[b] == 0;
  if (b > 0) {  // la que la sujeta. Entre centros se oyen como iguales
    vf *oido = es_centro ? abajo : arriba;
    for (int k = 0; k < MEM; k++)
      oido[k] = s[arbol.padre[b]][k] * (unida[b] * NERVIO);
  }
  for (int j = b + 1; j < arbol.n_piezas; j++) {  // y las que cuelgan de ella
    if (arbol.padre[j] != b) continue;
    // un centro oye a sus patas a un tercio: son varias
    vf m = es_centro && arbol.nivel[j] ? unida[j] * ENTRE * NERVIO
                                       : unida[j] * NERVIO;
    for (int k = 0; k < MEM; k++) abajo[k] += s[j][k] * m;
  }
}
//>>
// clang-format on

// una capa: y = sesgos + x por la matriz pesos[n_ent][n_sal]
static void capa(const vf* x, int n_ent, const float* pesos, const float* sesgos, int n_sal,
                 vf* y) {
  for (int k = 0; k < n_sal; k++) y[k] = F(sesgos[k]);
  mulsuma(x, n_ent, pesos, n_sal, y);
  CUENTA_MULTIPLICACIONES(n_ent * n_sal);
}
static void activa(const vf* x, int n, vf* y) {
  for (int k = 0; k < n; k++) y[k] = activacion(x[k]);
}
static void copia(vf* destino, const vf* origen, int n) {
  memcpy(destino, origen, n * sizeof(vf));
}
// qué parte de cada número de la memoria se renueva en una decisión, de 0 a 1
EN_LINEA void ritmos(const Pesos& p, float* parte) {
  for (int k = 0; k < MEM; k++) parte[k] = 1 / (1 + expf(-p.ritmo[k]));
}

// Los nombres del bloque que sigue, además de los de arriba:
//   p       los pesos de la red (Pesos): W1, b1, W2, b2, Wo y bo son la matriz y los sesgos de cada
//           capa
//   obs     los sentidos de cada pieza; SENT, cuántos son
//   s, s1   la memoria de antes y la de después de esta decisión
//   mu      los dos ángulos que pide cada pieza, sin el azar que se les suma al practicar
//   z       todo lo que se calcula por el camino (Paso): u, a1, h1, a2, h2, o y c
//   a       qué parte de cada número de la memoria se renueva
//   ENT, H1, H2, SAL   cuántos números entran, hay en cada capa y salen
//   capa, activa, copia, ritmos   las funciones de aquí arriba; vtanh, la de vec.h
// clang-format off
//<<piensa
// Una decisión de una criatura. Todas sus piezas hacen esta misma cuenta con los
// mismos 8690 números: 32 sentidos, su memoria y lo que oye; 48; 48; y salen
// su memoria nueva y los dos ángulos que le pide al músculo.
static void piensa(const Pesos &p, const Arbol &arbol, const vf obs[][SENT],
                   const vf *unida, const vf s[][MEM], vf s1[][MEM],
                   vf mu[][2], Paso &z) {
  float a[MEM];
  ritmos(p, a);  // cada número de la memoria olvida a su propio ritmo
  for (int b = 0; b < arbol.n_piezas; b++) {
    vf *u = z.u[b];
    copia(u, obs[b], SENT);
    copia(u + SENT, s[b], MEM);
    escucha(b, arbol, s, unida, u + SENT + MEM, u + SENT + 2 * MEM);
    capa(u, ENT, p.W1[0], p.b1, H1, z.a1[b]);
    activa(z.a1[b], H1, z.h1[b]);
    capa(z.h1[b], H1, p.W2[0], p.b2, H2, z.a2[b]);
    activa(z.a2[b], H2, z.h2[b]);
    capa(z.h2[b], H2, p.Wo[0], p.bo, SAL, z.o[b]);
    for (int k = 0; k < MEM; k++) {
      z.c[b][k] = vtanh(z.o[b][k]);
      s1[b][k] = s[b][k] + (z.c[b][k] - s[b][k]) * a[k];
    }
    copia(mu[b], z.o[b] + MEM, 2);
  }
}
//>>
// clang-format on

// el crítico: cuánto premio espera cada pieza de aquí en adelante. Lee la segunda capa de la
// red, que ya ha dejado piensa en 'paso', y sus propios sentidos
static void valora(const Pesos& p, const Arbol& arbol, const vf sentidos_critico[][SENT_CRITICO],
                   Paso& paso) {
  int n = arbol.n_piezas;
  for (int b = 0; b < n; b++) {
    memcpy(paso.h2[b] + H2, sentidos_critico[b], SENT_CRITICO * sizeof(vf));
    for (int k = 0; k < H_CRITICO; k++) paso.critico_a1[b][k] = F(p.critico_b1[k]);
    mulsuma(paso.h2[b], H2 + SENT_CRITICO, p.critico_W1[0], H_CRITICO, paso.critico_a1[b]);
    for (int k = 0; k < H_CRITICO; k++) paso.critico_h1[b][k] = activacion(paso.critico_a1[b][k]);
    paso.valor[b] = F(p.critico_b2[0]);
    mulsuma(paso.critico_h1[b], H_CRITICO, p.critico_W2[0], 1, &paso.valor[b]);
  }
}

// al volver atrás, d pasa de ser respecto a lo que sale de la activación a serlo respecto a lo
// que entra, que es también lo que toca a los sesgos
template <int n>
EN_LINEA void cruza_activacion(const vf (&entro)[n], vf* d, float (&d_sesgos)[n]) {
  for (int k = 0; k < n; k++) {
    d[k] *= derivada_activacion(entro[k]);
    d_sesgos[k] += suma_mundos(d[k]);
  }
}
// Vuelta atrás de una decisión: de las derivadas de la pérdida respecto a lo que salió, a las
// de lo que entró y a las de los pesos. Los nombres con d_ son derivadas de la pérdida respecto a
// lo que dicen.
//   d_memoria_nueva   respecto a la memoria que quedó después
//   d_memoria         respecto a la de antes: aquí se va sumando
//   d_angulos, d_valor   respecto a los dos ángulos y al valor del crítico
//   gradiente         respecto a cada peso: también se va sumando
static void aprende(const Pesos& p, const PesosTraspuestos& t, const Arbol& arbol, const vf* unida,
                    Paso& paso, const vf d_memoria_nueva[][MEM], vf d_memoria[][MEM],
                    const vf d_angulos[][2], const vf* d_valor, Pesos& gradiente) {
  int n = arbol.n_piezas;
  float renueva[MEM];
  ritmos(p, renueva);
  for (int b = 0; b < n; b++) {
    // memoria: nueva = vieja + (tanh(salida) - vieja) * renueva
    vf d_o[SAL];
    for (int k = 0; k < MEM; k++) {
      vf d_nueva = d_memoria_nueva[b][k];
      {
        // derivada de vtanh: ((x² - 9) / (x² + 3))² / 9
        vf x = acota(paso.o[b][k], -3.f, 3.f), x2 = x * x, cociente = (x2 - F(9)) / (x2 + F(3));
        d_o[k] = d_nueva * renueva[k] * cociente * cociente * (1.f / 9);
      }
      d_memoria[b][k] += d_nueva * (1 - renueva[k]);
      gradiente.ritmo[k] += suma_mundos(d_nueva * (paso.c[b][k] - paso.u[b][SENT + k])) *
                            renueva[k] * (1 - renueva[k]);
    }
    d_o[MEM] = d_angulos[b][0];
    d_o[MEM + 1] = d_angulos[b][1];
    vf d_h2[H2 + SENT_CRITICO];
    for (auto& x : d_h2) x = F(0);
    {  // el crítico
      vf d_v = d_valor[b];
      gradiente.critico_b2[0] += suma_mundos(d_v);
      grad(paso.critico_h1[b], H_CRITICO, &d_v, 1, gradiente.critico_W2[0]);
      vf d_critico[H_CRITICO];
      for (int k = 0; k < H_CRITICO; k++) {
        d_critico[k] = d_v * p.critico_W2[k][0] * derivada_activacion(paso.critico_a1[b][k]);
        gradiente.critico_b1[k] += suma_mundos(d_critico[k]);
      }
      grad(paso.h2[b], H2 + SENT_CRITICO, d_critico, H_CRITICO, gradiente.critico_W1[0]);
      mulsuma(d_critico, H_CRITICO, t.critico_W1[0], H2 + SENT_CRITICO, d_h2);
    }
    // capa de salida
    for (int k = 0; k < SAL; k++) gradiente.bo[k] += suma_mundos(d_o[k]);
    grad(paso.h2[b], H2, d_o, SAL, gradiente.Wo[0]);
    mulsuma(d_o, SAL, t.Wo[0], H2, d_h2);
    // segunda capa
    cruza_activacion(paso.a2[b], d_h2, gradiente.b2);
    grad(paso.h1[b], H1, d_h2, H2, gradiente.W2[0]);
    // primera capa
    vf d_h1[H1];
    for (auto& x : d_h1) x = F(0);
    mulsuma(d_h2, H2, t.W2[0], H1, d_h1);
    cruza_activacion(paso.a1[b], d_h1, gradiente.b1);
    grad(paso.u[b], ENT, d_h1, H1, gradiente.W1[0]);
    // la entrada: lo que leyó de cada memoria vuelve a la pieza de la que venía, como en escucha
    vf d_u[ENT];
    for (auto& x : d_u) x = F(0);
    mulsuma(d_h1, H1, t.W1[0], ENT, d_u);
    vf *d_arriba = d_u + SENT + MEM, *d_abajo = d_arriba + MEM;
    for (int k = 0; k < MEM; k++) d_memoria[b][k] += d_u[SENT + k];
    const bool es_centro = arbol.nivel[b] == 0;
    if (b) {
      int id_padre = arbol.padre[b];
      const vf* d_oido = es_centro ? d_abajo : d_arriba;
      for (int k = 0; k < MEM; k++) d_memoria[id_padre][k] += d_oido[k] * unida[b] * NERVIO;
    }
    for (int j = b + 1; j < n; j++)
      if (arbol.padre[j] == b) {
        float parte = es_centro && arbol.nivel[j] ? ENTRE * NERVIO : NERVIO;
        for (int k = 0; k < MEM; k++) d_memoria[j][k] += d_abajo[k] * unida[j] * parte;
      }
  }
}
