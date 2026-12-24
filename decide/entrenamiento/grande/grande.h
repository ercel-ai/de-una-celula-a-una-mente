// «La que caza» en mundos grandes: hasta 1.024 sitios, de tres a ocho cazadoras y una presa que
// da VEL pasos por cada uno de ellas. Aquí están el mapa (MundoG), la situación (EstadoG), a
// quién le toca, la red de la obra puesta a jugar en estos mundos (adelanteG) y la regla escrita a
// mano (AManoG). La red entrenada para ellos está en redg.h.
//
// Lo que acaba en G es la pareja, para mundos grandes, de lo que se llama igual en ../cerebro.h;
// ahí están explicadas las palabras (celda, sitio, turno) y las letras que se repiten. Aquí hay
// una más: f, una fila, que es uno de los sitios que se miran (ver TrazaG).
#pragma once
#include "../cerebro.h"
constexpr int MAX_SITIOS_G = 1024, MAX_CELDAS_G = 1728, MAX_CAZADORAS = 8;
// Sitios que mira adelanteG(): el barrio de la presa y a donde puedan ir ellas
constexpr int MAX_BARRIO = 256 + 7 * MAX_CAZADORAS;
// Lo que medirg.cpp deja cambiar con variables de entorno
struct Ajustes {
  // De adelanteG(). ventana: sitios del barrio, 256 como mucho; 146 son los que tenían de media
  // los mundos en que practicó la red de la obra. lejos: más pasos que estos hasta una cazadora
  // se cuentan como estos
  int ventana = 146, lejos = 20;
  // De la búsqueda (arbolg.h). activas: cuántas cazadoras piensan, las más cercanas a la presa;
  // las demás van por lo que prefiere la red. conjuntas: cuántas jugadas de todas a la vez se
  // comparan (0, se deciden una detrás de otra), y cuántas en la primera decisión
  int activas = MAX_CAZADORAS, conjuntas = 0, conjuntas_raiz = 0;
  float escala_resumen = 1;  // de adelanteG(): por cuánto se multiplica lo que suma todo el barrio
};
static Ajustes ajustes;

// ---------- mundo ----------
struct MundoG {
  int ancho, alto, N;                                    // celdas de la rejilla; N: sitios
  u8 libre[MAX_CELDAS_G];                                // [celda]: 1 si es suelo
  short sitio_de[MAX_CELDAS_G], celda_de[MAX_SITIOS_G];  // de celda a sitio (-1, hueco) y al revés
  // [sitio]: a dónde se puede ir en un movimiento. El 0 es quedarse; luego, hasta seis vecinos
  short vecinos[MAX_SITIOS_G][7];
  u8 n_vecinos[MAX_SITIOS_G];
  // Cómo es el mundo visto desde cada sitio
  u8 forma[MAX_SITIOS_G];        // un bit por dirección: 1 si por ahí hay suelo
  u8 a_dos_pasos[MAX_SITIOS_G];  // sitios a dos movimientos o menos, él incluido; 19 como mucho
  u8 lejania[MAX_SITIOS_G];      // el doble de la distancia media a los 146 más cercanos; tope, 31
  // Movimientos para ir de un sitio a otro, 254 como mucho. Del sitio N en adelante, 255: se leen
  // de 64 en 64
  alignas(64) u8 distancia[MAX_SITIOS_G][MAX_SITIOS_G];
  short cerca[MAX_SITIOS_G][256];  // los más cercanos a cada sitio, por orden; -1, no hay más
  static int vecina(int ancho, int alto, int celda, int direccion) {
    return Mundo::vecina(ancho, alto, celda, direccion);
  }
  // Con ancho, alto y libre ya puestos, calcula todo lo demás. Devuelve false si el mundo no vale:
  // sin sitios, con demasiados o partido en trozos
  bool cierra() {
    N = 0;
    for (int i = 0; i < ancho * alto; i++) {
      sitio_de[i] = -1;
      if (libre[i]) {
        if (N >= MAX_SITIOS_G) return false;
        celda_de[N] = i;
        sitio_de[i] = N++;
      }
    }
    if (!N) return false;
    for (int n = 0; n < N; n++) {
      n_vecinos[n] = 0;
      vecinos[n][n_vecinos[n]++] = n;
      int abiertas = 0;
      for (int k = 0; k < 6; k++) {
        int celda = vecina(ancho, alto, celda_de[n], k);
        if (celda >= 0 && libre[celda]) {
          vecinos[n][n_vecinos[n]++] = sitio_de[celda];
          abiertas |= 1 << k;
        }
      }
      forma[n] = abiertas;
    }
    // distancias: desde cada sitio, una búsqueda en anchura. nuevos: los sitios según se
    // descubren; acaba siendo la lista de todos, del más cercano al más lejano
    static thread_local short nuevos[MAX_SITIOS_G];
    for (int desde = 0; desde < N; desde++) {
      u8* dist = distancia[desde];
      for (int i = 0; i < MAX_SITIOS_G; i++) dist[i] = 255;
      int leidos = 0, puestos = 0, a_dos = 0, suma = 0, sumados = 0;
      nuevos[puestos++] = desde;
      dist[desde] = 0;
      while (leidos < puestos) {
        int sitio = nuevos[leidos++];
        if (dist[sitio] <= 2) a_dos++;
        if (sumados < 146) {
          suma += dist[sitio];
          sumados++;
        }
        for (int k = 1; k < n_vecinos[sitio]; k++) {
          int vecino = vecinos[sitio][k];
          if (dist[vecino] == 255) {
            dist[vecino] = minimo(254, dist[sitio] + 1);
            nuevos[puestos++] = vecino;
          }
        }
      }
      if (puestos < N) return false;
      for (int i = 0; i < 256; i++) cerca[desde][i] = i < N ? nuevos[i] : -1;
      a_dos_pasos[desde] = minimo(a_dos, 19);
      lejania[desde] = minimo(suma * 2 / sumados, 31);
    }
    return true;
  }
};

// ---------- la situación y los turnos ----------
// Cuántos pasos da la presa por cada uno de ellas: 1, 2 o 3
static int VEL = 2;
// Una situación: dónde está cada cuerpo (sitios) y a quién le toca.
// tipo 0: mueve la presa y luego ellas; 1: mueven ellas; 2: mueve la presa y ellas descansan un
// turno; 3: mueve la presa y ellas descansan dos
struct EstadoG {
  short cazadora[MAX_CAZADORAS];
  short presa;
  u8 tipo;
};
EN_LINEA bool cazada(const EstadoG& s, int n_cazadoras) {
  for (int i = 0; i < n_cazadoras; i++)
    if (s.cazadora[i] == s.presa) return true;
  return false;
}
// Turnos que llevan ganados ellas, según a quién le toque
EN_LINEA int ventaja(int tipo) {
  return tipo == 1 ? VEL : VEL - 1 - (tipo ? tipo - 1 : 0);
}
// El tipo de la situación que viene después
EN_LINEA int tipo_siguiente(int tipo) {
  return tipo == 0 ? 1 : tipo == 1 ? (VEL == 1 ? 0 : VEL) : tipo == 2 ? 0 : 2;
}

// ---------- la red de la obra, en un mundo grande ----------
typedef u8 v64 __attribute__((vector_size(64)));  // 64 números de un byte que se operan a la vez
EN_LINEA v64 vminimo(v64 a, v64 b) {
  return a < b ? a : b;
}
EN_LINEA v64 vmaximo(v64 a, v64 b) {
  return a > b ? a : b;
}
// La parte de la primera capa que solo depende del mapa, [tipo][sitio]: se calcula una vez
struct BaseG {
  alignas(64) float suma[3][MAX_SITIOS_G][D1];
};
static void preparaG(const Red& R, const MundoG& m, BaseG& B) {
  for (int tipo = 0; tipo < 3; tipo++)
    for (int c = 0; c < m.N; c++)
      for (int k = 0; k < D1; k++)
        B.suma[tipo][c][k] = R.tabla_forma[m.forma[c]][k] + R.tabla_dos_pasos[m.a_dos_pasos[c]][k] +
                             R.tabla_lejania[m.lejania[c]][k] + R.tabla_tipo[tipo][k];
}
// Lo que se calcula en una pasada. Los sitios que se miran van en filas, de 0 a MAX_BARRIO - 1
struct TrazaG {
  // [sitio]: pasos hasta la cazadora más cercana, la segunda y la tercera, y turnos en que llega
  // la presa; 255, no llega
  alignas(64) u8 pasos_1[MAX_SITIOS_G], pasos_2[MAX_SITIOS_G], pasos_3[MAX_SITIOS_G],
      llega_presa[MAX_SITIOS_G];
  short fila_de[MAX_SITIOS_G], sitio_en[MAX_BARRIO];  // de sitio a fila (-1, fuera) y al revés
  short cola[MAX_SITIOS_G];
  alignas(64) float x[MAX_BARRIO][D1], y[MAX_BARRIO][D2], z[MAX_BARRIO][D2];  // las tres capas
  // cuánto atrae cada sitio: en general y al cuerpo que se esté mirando
  alignas(64) float tiron[MAX_BARRIO][CANALES], tiron_cuerpo[MAX_BARRIO][CANALES];
  // g y G: el resumen, antes y después de su capa. r: lo que lee el valor; v: su capa oculta
  alignas(64) float g[D2], G[DG], r[4 * D2], v[DV];
  float o;                              // salida del valor: raíz(turnos + 1) - 1
  float preferencia[MAX_CAZADORAS][7];  // [cuerpo][jugada], sin normalizar
  int sin_usar;                         // hueco: sin él, el código máquina sale otro
};
// Una pasada de la red de la obra, con los mismos números; no se entrena nada. Devuelve los turnos
// que faltan. Lo único que cambia es cómo se le enseña el mundo:
//  - mira solo el barrio de la presa (los 'ventana' sitios más cercanos a ella), del tamaño de
//    los mundos en que practicó;
//  - de cada sitio ve las tres cazadoras que antes llegan, haya las que haya;
//  - a la que está lejos se le acortan las distancias, para que lo que ve sea como lo que vio al
//    practicar.
// Los tipos, de 0 a 2: el 3, que solo sale con VEL=3, no lo conoce.
static float adelanteG(const Red& R, const MundoG& m, int n_cazadoras, const EstadoG& s, TrazaG& t,
                       const BaseG& B) {
  const int N = m.N, tipo = s.tipo, grupos = (N + 63) / 64;
  const u8* dist_presa = m.distancia[s.presa];
  // ---- las tres cazadoras más cercanas a cada sitio, de 64 sitios en 64 ----
  {
    v64 *pasos_1 = (v64*)t.pasos_1, *pasos_2 = (v64*)t.pasos_2, *pasos_3 = (v64*)t.pasos_3;
    for (int k = 0; k < grupos; k++) {
      v64 primera = v64{} + (u8)255, segunda = primera, tercera = primera;
      for (int i = 0; i < n_cazadoras; i++) {
        v64 dist = ((const v64*)m.distancia[s.cazadora[i]])[k];
        v64 menor_1 = vminimo(primera, dist), resto_1 = vmaximo(primera, dist);
        v64 menor_2 = vminimo(segunda, resto_1), resto_2 = vmaximo(segunda, resto_1);
        primera = menor_1;
        segunda = menor_2;
        tercera = vminimo(tercera, resto_2);
      }
      pasos_1[k] = primera;
      pasos_2[k] = segunda;
      pasos_3[k] = tercera;
    }
  }
  // ---- el barrio: los sitios más cercanos a la presa. Detrás, sin contar para el resumen ni
  // para los tirones, los que pisan o pueden pisar ellas ----
  int n_barrio = minimo(N, ajustes.ventana), n_filas = n_barrio;
  const short* cerca = m.cerca[s.presa];
  for (int i = 0; i < N; i++) t.fila_de[i] = -1;
  for (int f = 0; f < n_barrio; f++) {
    t.sitio_en[f] = cerca[f];
    t.fila_de[cerca[f]] = f;
  }
  auto mete = [&](int sitio) {
    if (t.fila_de[sitio] < 0) {
      t.fila_de[sitio] = n_filas;
      t.sitio_en[n_filas++] = sitio;
    }
  };
  if (n_barrio < N) {
    if (tipo == 1) {
      for (int i = 0; i < n_cazadoras; i++)
        for (int j = 0; j < m.n_vecinos[s.cazadora[i]]; j++) mete(m.vecinos[s.cazadora[i]][j]);
    } else {
      for (int i = 0; i < n_cazadoras; i++) mete(s.cazadora[i]);
    }
  }
  // ---- hasta dónde llega la presa sin pasar por donde una cazadora llega antes o a la vez ----
  {
    int ventaja_ahora = ventaja(tipo), leidos = 0, puestos = 0;
    for (int k = 0; k < grupos; k++) ((v64*)t.llega_presa)[k] = v64{} + (u8)255;
    t.cola[puestos++] = s.presa;
    t.llega_presa[s.presa] = 0;
    while (leidos < puestos) {
      int sitio = t.cola[leidos++], turno = t.llega_presa[sitio] + 1;
      if (turno >= N_DIST) break;
      for (int i = 1; i < m.n_vecinos[sitio]; i++) {
        int vecino = m.vecinos[sitio][i];
        if (t.llega_presa[vecino] == 255 && turno < t.pasos_1[vecino] * VEL - ventaja_ahora) {
          t.llega_presa[vecino] = turno;
          t.cola[puestos++] = vecino;
        }
      }
    }
  }
  // ---- la primera capa, como en mira() ----
  const int lejos = ajustes.lejos;
  v16 cero = {};
  for (int f = 0; f < n_filas; f++) {
    int c = t.sitio_en[f], a_la_presa = minimo(dist_presa[c], 31);
    int d0 = minimo(t.pasos_1[c], lejos), d1 = minimo(t.pasos_2[c], lejos);
    int d2 = minimo(t.pasos_3[c], lejos);
    // e: las filas que se suman
    const v16* e[9] = {(v16*)R.tabla_terreno[minimo(t.llega_presa[c], N_DIST - 1)],
                       (v16*)R.tabla_presa[a_la_presa],
                       (v16*)R.tabla_cazadora[0][d0],
                       (v16*)R.tabla_cazadora[1][d1],
                       (v16*)R.tabla_cazadora[2][d2],
                       (v16*)R.tabla_carrera[0][maximo(0, minimo(63, 2 * d0 - a_la_presa + 24))],
                       (v16*)R.tabla_carrera[1][maximo(0, minimo(63, 2 * d1 - a_la_presa + 24))],
                       (v16*)R.tabla_carrera[2][maximo(0, minimo(63, 2 * d2 - a_la_presa + 24))],
                       (v16*)B.suma[tipo][c]};
    v16* x = (v16*)t.x[f];
    for (int r = 0; r < D1 / 16; r++) {
      v16 suma = e[0][r];
      for (int k = 1; k < 9; k++) suma += e[k][r];
      x[r] = suma > cero ? suma : cero;
    }
  }
  // ---- la segunda, el resumen y la tercera ----
  const float escala = ajustes.escala_resumen;
  alignas(64) float b[D2];  // el sesgo de la tercera capa
  densa<D1, D2>(t.x[0], R.W2[0], R.b2, t.y[0], n_filas);
  resume(t.y[0], t.g, n_barrio);
  for (int i = 0; i < D2; i++) t.g[i] *= escala;
  densa<D2, DG>(t.g, R.Wg[0], R.bg[tipo], t.G, 1);
  reparte(R, t.G, b);
  densa<D2, D2>(t.y[0], R.W3[0], b, t.z[0], n_filas);
  // ---- el valor: el mundo, su resumen, la presa y las tres cazadoras que tiene más cerca ----
  resume(t.z[0], t.r, n_barrio);
  int tres[3] = {0, 1, 2};
  if (n_cazadoras > 3) {
    int n = 0;
    for (int i = 0; i < n_cazadoras; i++) {
      int dist = m.distancia[s.cazadora[i]][s.presa], j = n < 3 ? n++ : 2;
      if (j == 2 && n == 3 && i >= 3 && dist >= m.distancia[s.cazadora[tres[2]]][s.presa]) continue;
      while (j > 0 && m.distancia[s.cazadora[tres[j - 1]]][s.presa] > dist) {
        tres[j] = tres[j - 1];
        j--;
      }
      tres[j] = i;
    }
  }
  for (int k = 0; k < D2; k++) {
    t.r[k] *= escala;
    t.r[D2 + k] = t.g[k];
    t.r[2 * D2 + k] = t.z[t.fila_de[s.presa]][k];
    t.r[3 * D2 + k] = t.z[t.fila_de[s.cazadora[tres[0]]]][k] +
                      t.z[t.fila_de[s.cazadora[tres[1]]]][k] +
                      t.z[t.fila_de[s.cazadora[tres[2]]]][k];
  }
  densa<4 * D2, DV>(t.r, R.V1[0], R.c1[tipo], t.v, 1);
  float o = R.c2;
  for (int i = 0; i < DV; i++) o += t.v[i] * R.V2[i];
  t.o = o;
  // ---- qué jugada prefiere cada una, como en opina() ----
  const int ellas = tipo == 1;
  for (int f = 0; f < n_barrio; f++) {
    v16 suma = {};
    for (int i = 0; i < D2; i++) suma += t.z[f][i] * ((v16*)R.W_tiron[ellas][i])[0];
    *(v16*)t.tiron[f] = suma;
  }
  for (int i = 0; i < (ellas ? n_cazadoras : 1); i++) {
    int desde = ellas ? s.cazadora[i] : s.presa;
    int acorta = 0;  // pasos que se quitan a todas sus distancias, por estar lejos de la presa
    const u8* dist_cuerpo = m.distancia[desde];
    if (ellas) {
      acorta = maximo(0, dist_cuerpo[s.presa] - lejos + 4);
      for (int f = 0; f < n_barrio; f++) {
        int c = t.sitio_en[f];
        *(v16*)t.tiron_cuerpo[f] =
            *(v16*)t.tiron[f] *
            *(v16*)R.tiron_relevo[maximo(0, minimo(dist_cuerpo[c] - t.pasos_1[c], 7))] *
            *(v16*)R.tiron_propio[maximo(0, minimo(dist_cuerpo[c] - acorta, N_DIST - 1))];
      }
    } else
      for (int f = 0; f < n_barrio; f++) *(v16*)t.tiron_cuerpo[f] = *(v16*)t.tiron[f];
    for (int j = 0; j < m.n_vecinos[desde]; j++) {
      int destino = m.vecinos[desde][j];
      const u8* dist_destino = m.distancia[destino];
      v16 suma = {};
      for (int f = 0; f < n_barrio; f++)
        suma += *(v16*)t.tiron_cuerpo[f] *
                *(v16*)R.tiron_destino[ellas][maximo(
                    0, minimo(dist_destino[t.sitio_en[f]] - acorta, N_DIST - 1))];
      float total = 0;
      for (int k = 0; k < CANALES; k++) total += suma[k];
      total *= escala / 16.f;
      for (int k = 0; k < D2; k++) total += t.z[t.fila_de[destino]][k] * R.W_destino[ellas][k];
      if (!j) total += R.quieta[tipo];
      t.preferencia[i][j] = total;
    }
  }
  return aT(o);
}

// ---------- la regla escrita a mano ----------
// La pareja de AMano (../mano.h), para las cazadoras que haya: cuántos sitios alcanza la presa
// antes que nadie y lo lejos que están ellas
struct AManoG {
  float peso_libres = 1, peso_lejos = .6f;  // turnos por sitio alcanzable y por paso de lejos
  int cuantas = MAX_CAZADORAS;              // de cuántas se cuentan los pasos: las más cercanas
  // turnos que calcula que faltan para cazarla
  float turnos(const MundoG& m, int n_cazadoras, const EstadoG& s) const {
    alignas(64) u8 pasos_1[MAX_SITIOS_G], alcanzado[MAX_SITIOS_G];  // [sitio]
    short cola[MAX_SITIOS_G];
    int grupos = (m.N + 63) / 64, ventaja_ahora = ventaja(s.tipo);
    for (int k = 0; k < grupos; k++) {
      v64 menor = ((const v64*)m.distancia[s.cazadora[0]])[k];
      for (int i = 1; i < n_cazadoras; i++)
        menor = vminimo(menor, ((const v64*)m.distancia[s.cazadora[i]])[k]);
      ((v64*)pasos_1)[k] = menor;
      ((v64*)alcanzado)[k] = v64{};
    }
    int alcanza = 0, leidos = 0, turno = 0;
    cola[alcanza++] = s.presa;
    alcanzado[s.presa] = 1;
    while (leidos < alcanza) {
      turno++;
      for (int hasta = alcanza; leidos < hasta;) {  // los que alcanzó en el turno anterior
        int sitio = cola[leidos++];
        for (int i = 1; i < m.n_vecinos[sitio]; i++) {
          int vecino = m.vecinos[sitio][i];
          if (!alcanzado[vecino] && turno < pasos_1[vecino] * VEL - ventaja_ahora) {
            alcanzado[vecino] = 1;
            cola[alcanza++] = vecino;
          }
        }
      }
    }
    int pasos[MAX_CAZADORAS], lejos = 0;
    for (int i = 0; i < n_cazadoras; i++) pasos[i] = m.distancia[s.cazadora[i]][s.presa];
    if (cuantas < n_cazadoras) {
      for (int i = 1; i < n_cazadoras; i++) {  // de menor a mayor
        int este = pasos[i], j = i;
        while (j > 0 && pasos[j - 1] > este) {
          pasos[j] = pasos[j - 1];
          j--;
        }
        pasos[j] = este;
      }
      for (int i = 0; i < cuantas; i++) lejos += pasos[i];
    } else
      for (int i = 0; i < n_cazadoras; i++) lejos += pasos[i];
    return peso_libres * alcanza + peso_lejos * lejos;
  }
};
