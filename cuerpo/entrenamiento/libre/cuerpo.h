// Física de un cuerpo de cualquier forma: un árbol de hasta CENTROS centros y PATAS patas de tres
// tramos. Es la de ../cuerpo.h, que lleva un solo centro y todas las patas en él. Lo que cambia:
// quién sujeta a quién lo dice un Arbol, hay centros que cuelgan de otros, y masas_a_medida deja
// que cada pata tenga sus propias medidas.
//
// Coordenadas máximas, impulsos secuenciales con subpasos (Macklin 2019; restricciones blandas al
// estilo de Catto): cada pieza es un sólido suelto, con su posición y su giro, y lo que las
// mantiene juntas son impulsos. Un centro es una bola; cada tramo de pata, un palo de puntas
// redondas a lo largo de su eje x: el extremo 0 es el de fuera y el 1, el que se une a la pieza que
// lo sujeta (su padre).
// Unidades: metros, kilos, segundos, radianes, newtons. La z va hacia arriba.
#pragma once
#include "../vec.h"
// Cuántas patas y cuántos centros caben. Se cambia al compilar: 12 y 6 para la página
#ifndef PATAS_
#  define PATAS_ 6
#  define CENTROS_ 1
#endif
// Con SIN_TERRENO sale el motor de antes del suelo roto, con el que se midió casi todo lo de esta
// carpeta: el suelo tiene la mitad de casillas por lado y lo que hace falta para romperlo no está
#ifdef SIN_TERRENO
#  define CASILLAS_ 128
#else
#  define CASILLAS_ 256
#endif
enum {
  PATAS = PATAS_,
  CENTROS = CENTROS_,
  SEG = 3,                         // tramos de cada pata
  PIEZAS = CENTROS + PATAS * SEG,  // las que caben: los centros y todos los tramos
  CASILLAS_SUELO = CASILLAS_       // el suelo es una cuadrícula de este lado, que se repite
};
// El árbol del cuerpo: qué piezas tiene y cuál sujeta a cada una. Van numeradas en orden: la que
// sujeta, siempre antes que la sujetada. La 0 es el primer centro
struct Arbol {
  int n_piezas, n_patas, n_centros;
  // de cada pieza: cuál la sujeta; su nivel (0, centro; 1, cadera; 2, rodilla; 3, pie); de qué
  // pata es (-1, los centros), y cuál le sigue en su pata (-1, ninguna)
  int padre[PIEZAS], nivel[PIEZAS], pata[PIEZAS], siguiente[PIEZAS];
  int cadera[PATAS];    // qué pieza es el primer tramo de cada pata
  int centro[CENTROS];  // qué pieza es cada centro
  void vacia() { n_piezas = n_patas = n_centros = 0; }
  // cuelga otro centro de la pieza 'de' y devuelve qué pieza es. El primero cuelga de sí mismo
  int cuelga_centro(int de) {
    int pieza = n_piezas++;
    padre[pieza] = de;
    nivel[pieza] = 0;
    pata[pieza] = -1;
    siguiente[pieza] = -1;
    centro[n_centros++] = pieza;
    return pieza;
  }
  // cuelga una pata entera de la pieza 'de' y devuelve qué pata es
  int cuelga_pata(int de) {
    int i = n_patas++;
    cadera[i] = n_piezas;
    for (int tramo = 0; tramo < SEG; tramo++) {
      int pieza = n_piezas++;
      padre[pieza] = tramo ? pieza - 1 : de;
      nivel[pieza] = tramo + 1;
      pata[pieza] = i;
      siguiente[pieza] = tramo < SEG - 1 ? pieza + 1 : -1;
    }
    return i;
  }
  // el cuerpo de siempre: un centro con todas las patas
  void de_un_centro(int cuantas_patas) {
    vacia();
    cuelga_centro(0);
    for (int i = 0; i < cuantas_patas; i++) cuelga_pata(0);
  }
  // cuál de los centros es una pieza, y de cuál cuelga el centro c
  int cual_centro(int pieza) const {
    for (int c = 0; c < n_centros; c++)
      if (centro[c] == pieza) return c;
    return 0;
  }
  int centro_padre(int c) const { return cual_centro(padre[centro[c]]); }
};
constexpr float LADO_SUELO = 24.f;  // metros que mide la cuadrícula antes de repetirse
// cuántos extremos pueden tocar el suelo: el primer centro es una bola y solo tiene uno. A los
// demás centros se les miran los dos, que en una bola son el mismo punto
EN_LINEA int n_extremos(int pieza) {
  return pieza ? 2 : 1;
}

// Las uniones y los contactos no se resuelven de golpe, sino como un muelle amortiguado (Catto,
// «soft constraints»). Estos tres números dicen cuánto ceden
struct RestriccionBlanda {
  float correccion;      // qué parte del error se quita, por segundo
  float escala_masa;     // cuánto del impulso calculado se aplica
  float escala_impulso;  // cuánto del impulso ya acumulado se devuelve
};
// amortiguamiento: 1 es el justo para que no oscile
EN_LINEA RestriccionBlanda restriccion_blanda(float hercios, float amortiguamiento, float dt) {
  const float omega = 6.2832f * hercios;
  const float a1 = 2 * amortiguamiento + dt * omega;
  const float a2 = dt * omega * a1;
  const float a3 = 1 / (1 + a2);
  return {omega / a1, a2 * a3, a3};
}

// Lo que se calcula una vez por subpaso de la unión de una pieza con su padre. Una masa efectiva
// dice qué impulso hace falta para cambiar en uno la velocidad en el punto de unión
struct Articulacion {
  Vec3 brazo_padre, brazo;         // del centro de cada pieza al punto de unión
  Vec3 separacion;                 // lo que se han separado los dos puntos que deberían coincidir
  Vec3 eje_torsion, eje_y, eje_z;  // en ejes del mundo
  vf masa_xx, masa_xy, masa_xz, masa_yy, masa_yz, masa_zz;  // de la unión: matriz simétrica
  vf masa_torsion, masa_y, masa_z;                          // de girar alrededor de cada eje
  vf cesion_y, cesion_z;          // cuánto cede cada músculo por cada unidad de impulso que lleva
  vf correccion_y, correccion_z;  // rad/s con los que cada músculo quita el error de ángulo
  vf error_torsion;               // radianes que se ha retorcido la unión
  vf impulso_maximo;              // de cada músculo en este subpaso
};
// Lo mismo, del contacto de un extremo con el suelo
struct Contacto {
  Vec3 brazo;  // del centro de la pieza al punto que toca
  vf masa_normal, masa_roce1, masa_roce2;
  vf separacion;  // metros entre el extremo y el suelo; negativa si se ha hundido
  // 1 si está a menos de 3 centímetros, 0 si no. El extremo de dentro, además, solo cuenta si la
  // pieza está suelta
  vf activo;
};

struct Cuerpo {
  int n_patas;  // patas que existen en este lote
  Arbol arbol;
  int padre(int pieza) const { return arbol.padre[pieza]; }
  int nivel(int pieza) const { return arbol.nivel[pieza]; }
  // estado de cada pieza: posición de su centro, velocidad, velocidad de giro (en ejes del mundo)
  // y hacia dónde mira su eje x
  Vec3 pos[PIEZAS], vel[PIEZAS], vel_giro[PIEZAS], eje[PIEZAS];
  Cuaternion orientacion[PIEZAS];
  // inv_inercia: 1 / inercia al girar de través. inv_inercia_extra: lo que hay que sumarle cuando
  // gira alrededor de su eje x, que cuesta menos
  vf masa[PIEZAS], inv_masa[PIEZAS], inv_inercia[PIEZAS], inv_inercia_extra[PIEZAS];
  vf medio_largo[PIEZAS], radio[PIEZAS];
  // unión con el padre: 1 unida, 0 suelta. rigidez: de 0 a 1, cuánto aprieta esa unión; en la
  // página, una pieza que se vuelve a unir empieza casi en 0 y va subiendo
  vf unida[PIEZAS], rigidez[PIEZAS];
  Vec3 anclaje[PIEZAS];                   // punto de unión, en los ejes del padre
  Cuaternion orientacion_reposo[PIEZAS];  // respecto al padre, con los músculos a cero
  // ángulos que pide la red y los de antes
  vf objetivo_y[PIEZAS], objetivo_z[PIEZAS];
  vf objetivo_previo_y[PIEZAS], objetivo_previo_z[PIEZAS];
  // el músculo: muelle (N·m por radián), freno (N·m por radián/s) y par máximo (N·m)
  vf muelle[PIEZAS], freno[PIEZAS], par_maximo[PIEZAS];
  // impulsos acumulados en cada unión. Se guardan para empezar con ellos el subpaso siguiente
  Vec3 impulso_union[PIEZAS];
  vf impulso_torsion[PIEZAS], impulso_y[PIEZAS], impulso_z[PIEZAS];
  // plano tangente al suelo bajo cada extremo: su normal, dos direcciones del plano y su distancia
  // al origen
  Vec3 normal[PIEZAS][2], tangente1[PIEZAS][2], tangente2[PIEZAS][2];
  vf distancia_plano[PIEZAS][2];
  vf impulso_normal[PIEZAS][2], impulso_roce1[PIEZAS][2], impulso_roce2[PIEZAS][2];
  vf roce, gravedad;            // coeficiente de roce con el suelo; m/s² hacia abajo
  Vec3 fuerza_externa[PIEZAS];  // nadie la pone: siempre es cero
  // medidas: ángulos, esfuerzo (N·m), y fuerza de apoyo (N) y altura de cada extremo
  vf angulo_y[PIEZAS], angulo_z[PIEZAS], esfuerzo[PIEZAS];
  vf apoyo[PIEZAS][2], altura_extremo[PIEZAS][2];
  const float* alturas_suelo[W];  // suelo de cada mundo
#ifndef SIN_TERRENO
  // el mismo suelo tal como lo nota un centro: es una bola, y por una grieta más estrecha que ella
  // no se cuela (ver engorda, en ../terreno/terreno.h). Si es nulo, vale el otro
  const float* alturas_de_bola[W];
#endif
  vf escala_suelo;  // y por cuánto se multiplican sus alturas
#ifndef SIN_TERRENO
  bool suelo_roto = false;  // el suelo se vuelve a mirar cada dos subpasos: ver repasa_planos
#endif

  int n_piezas() const { return arbol.n_piezas; }

  // el mapa de alturas de un mundo. bola: el que nota un centro
  METODO_EN_LINEA const float* mapa_suelo(int mundo, bool bola) const {
#ifndef SIN_TERRENO
    if (bola && alturas_de_bola[mundo]) return alturas_de_bola[mundo];
#endif
    return alturas_suelo[mundo];
  }
  // altura del suelo en la vertical de un punto, y hacia dónde mira ahí su superficie
  void mide_suelo(Vec3 punto, vf& altura, Vec3& normal_suelo, bool bola = false) const {
    float casillas_por_metro = CASILLAS_SUELO / LADO_SUELO;
    vf fx = (punto.x + F(LADO_SUELO * .5f)) * casillas_por_metro;
    vf fy = (punto.y + F(LADO_SUELO * .5f)) * casillas_por_metro;
    // la casilla, y en qué punto de ella (de 0 a 1)
    vf casilla_x = redondea_abajo(fx), casilla_y = redondea_abajo(fy);
    fx -= casilla_x;
    fy -= casilla_y;
    vi columna = __builtin_convertvector(casilla_x, vi) & (CASILLAS_SUELO - 1);
    vi fila = __builtin_convertvector(casilla_y, vi) & (CASILLAS_SUELO - 1);
    // alturas de sus cuatro esquinas: h10, la de la columna siguiente; h01, la de la fila siguiente
    vf h00, h10, h01, h11;
    for (int k = 0; k < W; k++) {
      const float* alturas = mapa_suelo(k, bola);
      int i = columna[k], j = fila[k];
      int i1 = (i + 1) & (CASILLAS_SUELO - 1), j1 = (j + 1) & (CASILLAS_SUELO - 1);
      h00[k] = alturas[j * CASILLAS_SUELO + i];
      h10[k] = alturas[j * CASILLAS_SUELO + i1];
      h01[k] = alturas[j1 * CASILLAS_SUELO + i];
      h11[k] = alturas[j1 * CASILLAS_SUELO + i1];
    }
    vf h0 = h00 + (h10 - h00) * fx, h1 = h01 + (h11 - h01) * fx;
    altura = (h0 + (h1 - h0) * fy) * escala_suelo;
    vf pendiente_x =
        ((h10 - h00) * (F(1) - fy) + (h11 - h01) * fy) * casillas_por_metro * escala_suelo;
    vf pendiente_y = (h1 - h0) * casillas_por_metro * escala_suelo;
    vf inv_norma = F(1) / raiz(F(1) + pendiente_x * pendiente_x + pendiente_y * pendiente_y);
    normal_suelo = {-pendiente_x * inv_norma, -pendiente_y * inv_norma, inv_norma};
  }

  // del centro de la pieza a uno de sus extremos
  METODO_EN_LINEA Vec3 hasta_extremo(int pieza, int extremo) const {
    return eje[pieza] * (extremo ? -medio_largo[pieza] : medio_largo[pieza]);
  }

  // Plano tangente del suelo bajo cada extremo. La primera vez de cada decisión pone además a cero
  // el apoyo y el esfuerzo, que se van sumando en cada subpaso
  METODO_EN_LINEA void mira_planos(bool otra_vez) {
    for (int pieza = 0; pieza < n_piezas(); pieza++) {
      eje[pieza] = gira(orientacion[pieza], vec3(F(1), F(0), F(0)));
      for (int extremo = 0; extremo < n_extremos(pieza); extremo++) {
        // el extremo de dentro solo hace falta si la pieza está suelta
        if (extremo && otra_vez && !alguno(unida[pieza] < F(.5f))) continue;
        Vec3 punta = pos[pieza] + hasta_extremo(pieza, extremo);
        vf altura;
        Vec3 n;
        mide_suelo(punta, altura, n, !nivel(pieza));
        normal[pieza][extremo] = n;
        distancia_plano[pieza][extremo] = n.x * punta.x + n.y * punta.y + n.z * altura;
        vf inv_norma = F(1) / raiz(n.z * n.z + n.x * n.x);
        Vec3 tangente{n.z * inv_norma, F(0), -n.x * inv_norma};
        tangente1[pieza][extremo] = tangente;
        tangente2[pieza][extremo] = prod_vectorial(n, tangente);
        if (!otra_vez) apoyo[pieza][extremo] = F(0);
      }
    }
    if (!otra_vez)
      for (int pieza = 0; pieza < n_piezas(); pieza++) esfuerzo[pieza] = F(0);
  }
  // planos y planos_alt no se renombran: el .wasm lleva dentro los nombres de las funciones y lo que
  // reciben, y así sale igual que el que se midió
#ifdef SIN_TERRENO
  void planos() { mira_planos(false); }
#else
  void planos(bool otra_vez = false) { mira_planos(otra_vez); }
#endif
  // En suelo liso o de colinas basta con mirar el plano una vez por decisión. En suelo roto, a un
  // palmo ya es otro: se vuelve a mirar cada dos subpasos. s: por qué subpaso va
  METODO_EN_LINEA void repasa_planos(int s) {
#ifndef SIN_TERRENO
    if (suelo_roto && s && s % 2 == 0) planos(true);
#endif
  }

  // a cuántos metros del suelo está cada extremo, medidos en perpendicular a él
  void planos_alt() {
    for (int pieza = 0; pieza < n_piezas(); pieza++)
      for (int extremo = 0; extremo < n_extremos(pieza); extremo++) {
        Vec3 punta = pos[pieza] + hasta_extremo(pieza, extremo);
        vf altura;
        Vec3 n;
        mide_suelo(punta, altura, n, !nivel(pieza));
        altura_extremo[pieza][extremo] = (punta.z - altura) * n.z - radio[pieza];
      }
  }

  // ---------- impulsos ----------
  // cuánto cambia la velocidad de giro de una pieza con un impulso de giro
  static METODO_EN_LINEA Vec3 cambio_de_giro(vf inv_inercia, vf inv_inercia_extra, Vec3 eje,
                                             Vec3 impulso_giro) {
    return impulso_giro * inv_inercia + eje * (inv_inercia_extra * prod_escalar(eje, impulso_giro));
  }
  // empuja una pieza en el punto de unión, y a su padre al contrario
  void empuja_union(const Articulacion (&uniones)[PIEZAS], int pieza, Vec3 impulso) {
    int id_padre = padre(pieza);
    const Articulacion& a = uniones[pieza];
    vel[pieza] = vel[pieza] + impulso * inv_masa[pieza];
    vel_giro[pieza] =
        vel_giro[pieza] + cambio_de_giro(inv_inercia[pieza], inv_inercia_extra[pieza], eje[pieza],
                                         prod_vectorial(a.brazo, impulso));
    vel[id_padre] = vel[id_padre] - impulso * inv_masa[id_padre];
    vel_giro[id_padre] =
        vel_giro[id_padre] - cambio_de_giro(inv_inercia[id_padre], inv_inercia_extra[id_padre],
                                            eje[id_padre], prod_vectorial(a.brazo_padre, impulso));
  }
  // hace girar una pieza, y a su padre al contrario
  void gira_union(int pieza, Vec3 impulso_giro) {
    int id_padre = padre(pieza);
    vel_giro[pieza] = vel_giro[pieza] + cambio_de_giro(inv_inercia[pieza], inv_inercia_extra[pieza],
                                                       eje[pieza], impulso_giro);
    vel_giro[id_padre] =
        vel_giro[id_padre] - cambio_de_giro(inv_inercia[id_padre], inv_inercia_extra[id_padre],
                                            eje[id_padre], impulso_giro);
  }
  // empuja una pieza en el punto en que toca el suelo
  void empuja_contacto(const Contacto (&contactos)[PIEZAS][2], int pieza, int extremo,
                       Vec3 impulso) {
    vel[pieza] = vel[pieza] + impulso * inv_masa[pieza];
    vel_giro[pieza] =
        vel_giro[pieza] + cambio_de_giro(inv_inercia[pieza], inv_inercia_extra[pieza], eje[pieza],
                                         prod_vectorial(contactos[pieza][extremo].brazo, impulso));
  }

  // ---------- las partes de un subpaso (n: cuántas piezas hay) ----------
  // la gravedad y el aire. queda_vel, queda_giro: qué parte de cada velocidad deja el aire
  METODO_EN_LINEA void frena_y_cae(int pieza, float dt, vf queda_vel, vf queda_giro) {
    vel[pieza] = vel[pieza] * queda_vel + fuerza_externa[pieza] * (inv_masa[pieza] * dt);
    vel[pieza].z -= gravedad * dt;
    vel_giro[pieza] = vel_giro[pieza] * queda_giro;
    eje[pieza] = gira(orientacion[pieza], vec3(F(1), F(0), F(0)));
  }

  // mezcla: de 0 a 1, cuánto se ha pasado ya del ángulo que se pedía antes al que se pide ahora
  METODO_EN_LINEA void prepara_uniones(Articulacion (&uniones)[PIEZAS], int n, float dt,
                                       float mezcla) {
    for (int pieza = 1; pieza < n; pieza++) {
      Articulacion& a = uniones[pieza];
      int id_padre = padre(pieza);
      // el punto de unión, visto desde cada una de las dos piezas
      a.brazo_padre = gira(orientacion[id_padre], anclaje[pieza]);
      a.brazo = eje[pieza] * (-medio_largo[pieza]);
      a.separacion = pos[pieza] + a.brazo - pos[id_padre] - a.brazo_padre;
      // masa efectiva: la inversa de la matriz k. Cada pieza le resta a la diagonal su inversa de
      // inercia (A, B) por su brazo (u, v) consigo mismo. Aquí se toma la misma inercia en todos
      // los ejes
      vf diagonal = inv_masa[id_padre] + inv_masa[pieza] +
                    inv_inercia[id_padre] * prod_escalar(a.brazo_padre, a.brazo_padre) +
                    inv_inercia[pieza] * prod_escalar(a.brazo, a.brazo);
      Vec3 u = a.brazo_padre, v = a.brazo;
      vf A = inv_inercia[id_padre], B = inv_inercia[pieza];
      vf k00 = diagonal - A * u.x * u.x - B * v.x * v.x;
      vf k01 = -A * u.x * u.y - B * v.x * v.y;
      vf k02 = -A * u.x * u.z - B * v.x * v.z;
      vf k11 = diagonal - A * u.y * u.y - B * v.y * v.y;
      vf k12 = -A * u.y * u.z - B * v.y * v.z;
      vf k22 = diagonal - A * u.z * u.z - B * v.z * v.z;
      // su inversa: los adjuntos divididos por el determinante. Si está suelta, cero
      vf i00 = k11 * k22 - k12 * k12, i01 = k02 * k12 - k01 * k22, i02 = k01 * k12 - k02 * k11;
      vf i11 = k00 * k22 - k02 * k02, i12 = k01 * k02 - k00 * k12, i22 = k00 * k11 - k01 * k01;
      vf inv_det = unida[pieza] / (k00 * i00 + k01 * i01 + k02 * i02);
      a.masa_xx = i00 * inv_det;
      a.masa_xy = i01 * inv_det;
      a.masa_xz = i02 * inv_det;
      a.masa_yy = i11 * inv_det;
      a.masa_yz = i12 * inv_det;
      a.masa_zz = i22 * inv_det;
      // cuánto ha girado desde su reposo. En giros pequeños, el ángulo alrededor de cada eje es
      // el doble de esa componente del cuaternión
      Cuaternion en_reposo = compone(orientacion[id_padre], orientacion_reposo[pieza]);
      Cuaternion giro = compone(conjugado(en_reposo), orientacion[pieza]);
      vf signo = elige(giro.w < F(0), F(-1), F(1));
      giro = {giro.x * signo, giro.y * signo, giro.z * signo, giro.w * signo};
      angulo_y[pieza] = giro.y * 2.f;
      angulo_z[pieza] = giro.z * 2.f;
      a.eje_torsion = gira(orientacion[pieza], vec3(giro.w, -giro.z, giro.y));
      a.error_torsion = giro.x * 2.f;
      a.eje_y = gira(orientacion[pieza], vec3(F(0), F(1), F(0)));
      a.eje_z = prod_vectorial(eje[pieza], a.eje_y);
      // el ángulo que se pide en este subpaso, hecho cuaternión. coseno: el de medio ángulo.
      // seno: el de medio ángulo, dividido por el ángulo entero. Los dos, por su serie
      vf pide_y =
          objetivo_previo_y[pieza] + (objetivo_y[pieza] - objetivo_previo_y[pieza]) * mezcla;
      vf pide_z =
          objetivo_previo_z[pieza] + (objetivo_z[pieza] - objetivo_previo_z[pieza]) * mezcla;
      vf mitad2 = (pide_y * pide_y + pide_z * pide_z) * .25f;  // medio ángulo, al cuadrado
      vf seno = F(.5f) * (F(1) - mitad2 * (1 / 6.f) + mitad2 * mitad2 * (1 / 120.f));
      vf coseno = F(1) - mitad2 * .5f + mitad2 * mitad2 * (1 / 24.f) -
                  mitad2 * mitad2 * mitad2 * (1 / 720.f);
      Cuaternion pedido_al_reves{F(0), -pide_y * seno, -pide_z * seno, coseno};
      // el error: lo que ha girado de más respecto a lo pedido
      Cuaternion de_mas = compone(pedido_al_reves, giro);
      vf doble = elige(de_mas.w < F(0), F(-2), F(2));
      vf error_y = de_mas.y * doble, error_z = de_mas.z * doble;
      // velocidad de giro que gana la unión por cada unidad de impulso alrededor de un eje
      auto giro_por_impulso = [&](Vec3 alrededor) {
        vf con_padre = prod_escalar(alrededor, eje[id_padre]);
        vf con_pieza = prod_escalar(alrededor, eje[pieza]);
        return prod_escalar(alrededor, alrededor) * (inv_inercia[id_padre] + inv_inercia[pieza]) +
               inv_inercia_extra[id_padre] * con_padre * con_padre +
               inv_inercia_extra[pieza] * con_pieza * con_pieza;
      };
      // el músculo, como restricción blanda: un muelle con freno
      vf dureza = muelle[pieza] * rigidez[pieza], freno_musculo = freno[pieza];
      vf freno_total = freno_musculo + dureza * dt;  // con lo que añade el muelle en un subpaso
      vf cesion = F(1) / (freno_total * dt);
      a.cesion_y = cesion;
      a.cesion_z = cesion;
      a.correccion_y = error_y * dureza / freno_total;
      a.correccion_z = error_z * dureza / freno_total;
      // el tope solo se nota si la unión se retuerce casi media vuelta: ahí el eje de torsión se
      // anula
      a.masa_torsion =
          unida[pieza] / maximo(giro_por_impulso(a.eje_torsion),
                                (inv_inercia[id_padre] + inv_inercia[pieza]) * F(.05f));
      a.masa_y = unida[pieza] / (giro_por_impulso(a.eje_y) + cesion);
      a.masa_z = unida[pieza] / (giro_por_impulso(a.eje_z) + cesion);
      a.impulso_maximo = par_maximo[pieza] * dt;
    }
  }

  // qué extremos están tan cerca del suelo que hay que tenerlos en cuenta, y con qué masa
  // efectiva
  METODO_EN_LINEA void prepara_contactos(Contacto (&contactos)[PIEZAS][2], int n) {
    for (int pieza = 0; pieza < n; pieza++)
      for (int extremo = 0; extremo < n_extremos(pieza); extremo++) {
        Contacto& c = contactos[pieza][extremo];
        // el extremo de dentro solo choca con el suelo si la pieza está suelta
        if (extremo && !alguno(unida[pieza] < F(.5f))) {
          c.activo = F(0);
          impulso_normal[pieza][extremo] = impulso_roce1[pieza][extremo] =
              impulso_roce2[pieza][extremo] = F(0);
          continue;
        }
        Vec3 n_suelo = normal[pieza][extremo];
        Vec3 punta = eje[pieza] * (extremo ? -medio_largo[pieza] : medio_largo[pieza]);
        c.brazo = punta - n_suelo * radio[pieza];
        c.separacion = prod_escalar(n_suelo, pos[pieza] + punta) - distancia_plano[pieza][extremo] -
                       radio[pieza];
        // qué impulso hace falta para cambiar en uno la velocidad del punto en una dirección
        auto masa_efectiva = [&](Vec3 direccion) {
          Vec3 palanca = prod_vectorial(c.brazo, direccion);
          vf con_eje = prod_escalar(palanca, eje[pieza]);
          return F(1) / (inv_masa[pieza] + inv_inercia[pieza] * prod_escalar(palanca, palanca) +
                         inv_inercia_extra[pieza] * con_eje * con_eje);
        };
        c.activo = elige(c.separacion < F(.03f), F(1), F(0));
        if (extremo) c.activo *= elige(unida[pieza] < F(.5f), F(1), F(0));
        impulso_normal[pieza][extremo] *= c.activo;
        impulso_roce1[pieza][extremo] *= c.activo;
        impulso_roce2[pieza][extremo] *= c.activo;
        c.masa_normal = masa_efectiva(n_suelo) * c.activo;
        c.masa_roce1 = masa_efectiva(tangente1[pieza][extremo]) * c.activo;
        c.masa_roce2 = masa_efectiva(tangente2[pieza][extremo]) * c.activo;
      }
  }

  // arranque en caliente: se vuelven a dar los impulsos del subpaso anterior, que serán parecidos
  METODO_EN_LINEA void repite_impulsos(const Articulacion (&uniones)[PIEZAS],
                                       const Contacto (&contactos)[PIEZAS][2], int n) {
    for (int pieza = 1; pieza < n; pieza++) {
      vf sigue = unida[pieza];
      impulso_union[pieza] = impulso_union[pieza] * sigue;
      impulso_torsion[pieza] *= sigue;
      impulso_y[pieza] *= sigue;
      impulso_z[pieza] *= sigue;
      empuja_union(uniones, pieza, impulso_union[pieza]);
      gira_union(pieza, uniones[pieza].eje_torsion * impulso_torsion[pieza] +
                            uniones[pieza].eje_y * impulso_y[pieza] +
                            uniones[pieza].eje_z * impulso_z[pieza]);
    }
    for (int pieza = 0; pieza < n; pieza++)
      for (int extremo = 0; extremo < n_extremos(pieza); extremo++) {
        if (extremo && !alguno(contactos[pieza][extremo].activo > F(0))) continue;
        empuja_contacto(contactos, pieza, extremo,
                        normal[pieza][extremo] * impulso_normal[pieza][extremo] +
                            tangente1[pieza][extremo] * impulso_roce1[pieza][extremo] +
                            tangente2[pieza][extremo] * impulso_roce2[pieza][extremo]);
      }
  }

  // la pieza no puede retorcerse alrededor de su propio eje
  METODO_EN_LINEA void resuelve_torsion(const Articulacion (&uniones)[PIEZAS], int pieza,
                                        int id_padre, const RestriccionBlanda& blanda,
                                        bool corrige) {
    const Articulacion& a = uniones[pieza];
    vf vel_relativa = prod_escalar(a.eje_torsion, vel_giro[pieza] - vel_giro[id_padre]);
    vf impulso =
        corrige ? -a.masa_torsion *
                          (vel_relativa +
                           acota(a.error_torsion * blanda.correccion * rigidez[pieza], -8.f, 8.f)) *
                          blanda.escala_masa -
                      impulso_torsion[pieza] * blanda.escala_impulso
                : -a.masa_torsion * vel_relativa;
    impulso *= unida[pieza];
    impulso_torsion[pieza] += impulso;
    gira_union(pieza, a.eje_torsion * impulso);
  }

  // Una vuelta a las uniones, de fuera adentro. corrige: si además quita los errores de posición.
  // Cada paso calcula el impulso que falta, lo suma al que la unión llevaba dado y lo aplica
  METODO_EN_LINEA void resuelve_uniones(const Articulacion (&uniones)[PIEZAS], int n,
                                        const RestriccionBlanda& blanda, bool corrige) {
    for (int pieza = n - 1; pieza >= 1; pieza--) {
      const Articulacion& a = uniones[pieza];
      int id_padre = padre(pieza);
      {  // un músculo tira hacia el ángulo pedido alrededor de y, sin pasar de su fuerza
        vf vel_relativa = prod_escalar(a.eje_y, vel_giro[pieza] - vel_giro[id_padre]);
        vf cambio = -a.masa_y * (vel_relativa + a.correccion_y + a.cesion_y * impulso_y[pieza]);
        vf nuevo = minimo(maximo(impulso_y[pieza] + cambio, -a.impulso_maximo), a.impulso_maximo);
        vf impulso = nuevo - impulso_y[pieza];
        impulso_y[pieza] = nuevo;
        gira_union(pieza, a.eje_y * impulso);
      }
      {  // y otro, igual, alrededor de z
        vf vel_relativa = prod_escalar(a.eje_z, vel_giro[pieza] - vel_giro[id_padre]);
        vf cambio = -a.masa_z * (vel_relativa + a.correccion_z + a.cesion_z * impulso_z[pieza]);
        vf nuevo = minimo(maximo(impulso_z[pieza] + cambio, -a.impulso_maximo), a.impulso_maximo);
        vf impulso = nuevo - impulso_z[pieza];
        impulso_z[pieza] = nuevo;
        gira_union(pieza, a.eje_z * impulso);
      }
      resuelve_torsion(uniones, pieza, id_padre, blanda, corrige);
      {  // unión: sus dos puntos no pueden separarse
        Vec3 vel_relativa = vel[pieza] + prod_vectorial(vel_giro[pieza], a.brazo) - vel[id_padre] -
                            prod_vectorial(vel_giro[id_padre], a.brazo_padre);
        if (corrige) {
          Vec3 vuelve = a.separacion * (blanda.correccion * rigidez[pieza]);
          vuelve = {acota(vuelve.x, -4.f, 4.f), acota(vuelve.y, -4.f, 4.f),
                    acota(vuelve.z, -4.f, 4.f)};
          vel_relativa = vel_relativa + vuelve;
        }
        Vec3 impulso{
            a.masa_xx * vel_relativa.x + a.masa_xy * vel_relativa.y + a.masa_xz * vel_relativa.z,
            a.masa_xy * vel_relativa.x + a.masa_yy * vel_relativa.y + a.masa_yz * vel_relativa.z,
            a.masa_xz * vel_relativa.x + a.masa_yz * vel_relativa.y + a.masa_zz * vel_relativa.z};
        if (corrige)
          impulso = impulso * -blanda.escala_masa -
                    impulso_union[pieza] * (unida[pieza] * blanda.escala_impulso);
        else
          impulso = impulso * -1.f;
        impulso_union[pieza] = impulso_union[pieza] + impulso;
        empuja_union(uniones, pieza, impulso);
      }
    }
  }

  // va sumando el esfuerzo y el apoyo; tic() los divide después por el número de subpasos
  METODO_EN_LINEA void suma_medidas(int n, float dt) {
    for (int pieza = 1; pieza < n; pieza++)
      esfuerzo[pieza] +=
          raiz(impulso_y[pieza] * impulso_y[pieza] + impulso_z[pieza] * impulso_z[pieza]) *
          (1.f / dt);
    for (int pieza = 0; pieza < n; pieza++)
      for (int extremo = 0; extremo < n_extremos(pieza); extremo++)
        apoyo[pieza][extremo] += impulso_normal[pieza][extremo] * (1.f / dt);
  }

  // Avanza dt segundos la física de todas las piezas. mezcla: la de prepara_uniones
  void subpaso(float dt, float mezcla) {
    int n = n_piezas();
    const RestriccionBlanda blanda_union = restriccion_blanda(60.f, 2.f, dt);
    const RestriccionBlanda blanda_contacto = restriccion_blanda(40.f, 6.f, dt);
    Articulacion uniones[PIEZAS];
    Contacto contactos[PIEZAS][2];
    vf queda_vel = F(1.f - .04f * dt), queda_giro = F(1.f - .6f * dt);
    for (int pieza = 0; pieza < n; pieza++) frena_y_cae(pieza, dt, queda_vel, queda_giro);
    prepara_uniones(uniones, n, dt, mezcla);
    prepara_contactos(contactos, n);
    repite_impulsos(uniones, contactos, n);
    // la primera vuelta corrige además los errores de posición, y mueve las piezas; la segunda
    // quita la velocidad que metió esa corrección
    for (int vuelta = 0; vuelta < 2; vuelta++) {
      bool corrige = vuelta == 0;
      resuelve_uniones(uniones, n, blanda_union, corrige);

      // ---------- los contactos con el suelo
      for (int pieza = 0; pieza < n; pieza++)
        for (int extremo = 0; extremo < n_extremos(pieza); extremo++) {
          const Contacto& c = contactos[pieza][extremo];
          if (extremo && !alguno(c.activo > F(0))) continue;
          Vec3 n_suelo = normal[pieza][extremo];
          Vec3 vel_punto = vel[pieza] + prod_vectorial(vel_giro[pieza], c.brazo);
          {  // roce: frena el punto que toca, como mucho en proporción a lo que aprieta
            vf vel1 = prod_escalar(tangente1[pieza][extremo], vel_punto);
            vf vel2 = prod_escalar(tangente2[pieza][extremo], vel_punto);
            vf nuevo1 = impulso_roce1[pieza][extremo] - c.masa_roce1 * vel1,
               nuevo2 = impulso_roce2[pieza][extremo] - c.masa_roce2 * vel2;
            vf roce_maximo = roce * impulso_normal[pieza][extremo];
            vf cuadrado = nuevo1 * nuevo1 + nuevo2 * nuevo2 + F(1e-12f);
            vf recorte = minimo(F(1), roce_maximo / raiz(cuadrado));
            nuevo1 *= recorte;
            nuevo2 *= recorte;
            Vec3 impulso = tangente1[pieza][extremo] * (nuevo1 - impulso_roce1[pieza][extremo]) +
                           tangente2[pieza][extremo] * (nuevo2 - impulso_roce2[pieza][extremo]);
            impulso_roce1[pieza][extremo] = nuevo1;
            impulso_roce2[pieza][extremo] = nuevo2;
            empuja_contacto(contactos, pieza, extremo, impulso);
            vel_punto = vel[pieza] + prod_vectorial(vel_giro[pieza], c.brazo);
          }
          {  // apoyo: el suelo empuja, nunca tira, y no deja que el extremo se hunda
            vf vel_normal = prod_escalar(n_suelo, vel_punto);
            vf cambio;
            vi en_el_aire = c.separacion > F(0);
            vf vel_de_llegada = c.separacion * (1.f / dt);  // la justa para tocar al acabar
            if (corrige) {
              vf vel_de_salida = maximo(c.separacion * blanda_contacto.correccion, F(-3.f));
              vf si_no_toca = -c.masa_normal * (vel_normal + vel_de_llegada);
              vf si_toca =
                  -c.masa_normal * (vel_normal + vel_de_salida) * blanda_contacto.escala_masa -
                  impulso_normal[pieza][extremo] * blanda_contacto.escala_impulso * c.activo;
              cambio = elige(en_el_aire, si_no_toca, si_toca);
            } else
              cambio = -c.masa_normal * (vel_normal + maximo(vel_de_llegada, F(0)));
            vf nuevo = maximo(impulso_normal[pieza][extremo] + cambio, F(0));
            vf impulso = nuevo - impulso_normal[pieza][extremo];
            impulso_normal[pieza][extremo] = nuevo;
            empuja_contacto(contactos, pieza, extremo, n_suelo * impulso);
          }
        }

      // ---------- mover y girar cada pieza según la velocidad que le ha quedado
      if (corrige)
        for (int pieza = 0; pieza < n; pieza++) {
          pos[pieza] = pos[pieza] + vel[pieza] * dt;
          Vec3 medio_giro = vel_giro[pieza] * (dt * .5f);
          Cuaternion& q = orientacion[pieza];
          Cuaternion cambio =
              compone(Cuaternion{medio_giro.x, medio_giro.y, medio_giro.z, F(0)}, q);
          Cuaternion nueva{q.x + cambio.x, q.y + cambio.y, q.z + cambio.z, q.w + cambio.w};
          vf inv_norma = F(1) / raiz(nueva.x * nueva.x + nueva.y * nueva.y + nueva.z * nueva.z +
                                     nueva.w * nueva.w);
          q = {nueva.x * inv_norma, nueva.y * inv_norma, nueva.z * inv_norma, nueva.w * inv_norma};
        }
    }
    suma_medidas(n, dt);
  }

  // una decisión entera: dt segundos repartidos en subpasos
  void tic(int subpasos, float dt) {
    planos();
    float dt_subpaso = dt / subpasos;
    for (int s = 0; s < subpasos; s++) {
      repasa_planos(s);
      subpaso(dt_subpaso, (s + 1.f) / subpasos);
    }
    for (int pieza = 1; pieza < n_piezas(); pieza++) {
      objetivo_previo_y[pieza] = objetivo_y[pieza];
      objetivo_previo_z[pieza] = objetivo_z[pieza];
      esfuerzo[pieza] *= 1.f / subpasos;
    }
    for (int pieza = 0; pieza < n_piezas(); pieza++)
      for (int extremo = 0; extremo < 2; extremo++) apoyo[pieza][extremo] *= 1.f / subpasos;
    for (int pieza = 0; pieza < n_piezas(); pieza++)
      eje[pieza] = gira(orientacion[pieza], vec3(F(1), F(0), F(0)));
  }
};

// ---------- medidas de un cuerpo ----------
struct Forma {
  // radio del primer centro, largo y radio de cada tramo, y en qué ángulo del centro va cada pata
  float radio_centro, largo[SEG], radio[SEG], angulo[PATAS];
  float escala;  // tamaño de todo el cuerpo: 1 es el normal
  // Desde aquí, solo los cuerpos a medida (masas_a_medida): cada pata y cada centro, con lo suyo
  bool a_medida;  // nadie lo lee
  float largo_pata[PATAS][SEG], radio_pata[PATAS][SEG];
  // escala: de la masa y los músculos de la pata, que los largos ya vienen dados. fuerza: solo de
  // los músculos; 1 es la normal
  float escala_pata[PATAS], fuerza_pata[PATAS];
  float anclaje_pata[PATAS][3];  // dónde se une, en los ejes de la pieza que la sujeta
  // radianes de la cadera en reposo: cuánto se levanta, hacia dónde sale y cuánto se ladea sobre
  // su propio eje (media vuelta: la pata va del revés)
  float elevacion_pata[PATAS], giro_pata[PATAS], ladeo_pata[PATAS];
  // de cada centro: su radio y, si cuelga de otro, dónde se une a él, en los ejes de ese otro, y
  // cuánto va girado, en radianes alrededor de z (siempre es cero)
  float radio_de_centro[CENTROS], anclaje_centro[CENTROS][3], giro_centro[CENTROS];
};
// radianes que se levanta cada tramo en reposo respecto a la pieza que lo sujeta; en negativo, baja
constexpr float ANGULO_REPOSO[SEG] = {.42f, -1.25f, -.62f};
// radianes que puede pedir la red a cada lado del reposo: alrededor del eje y (en vertical;
// positivo, hacia abajo) y del eje z (en horizontal)
constexpr float RECORRIDO_Y[SEG] = {.95f, 1.15f, .9f};
constexpr float RECORRIDO_Z[SEG] = {.8f, .45f, .45f};

// las funciones pon escriben en uno solo de los W mundos
EN_LINEA void pon(Vec3& destino, int mundo, float x, float y, float z) {
  destino.x[mundo] = x;
  destino.y[mundo] = y;
  destino.z[mundo] = z;
}
// lo mismo que Cuaternion, para un solo mundo
struct Cuaternion1 {
  float x, y, z, w;
};
EN_LINEA void pon(Cuaternion& destino, int mundo, Cuaternion1 giro) {
  destino.x[mundo] = giro.x;
  destino.y[mundo] = giro.y;
  destino.z[mundo] = giro.z;
  destino.w[mundo] = giro.w;
}
EN_LINEA Cuaternion1 lee(const Cuaternion& giro, int mundo) {
  return {giro.x[mundo], giro.y[mundo], giro.z[mundo], giro.w[mundo]};
}
EN_LINEA Cuaternion1 compone(Cuaternion1 a, Cuaternion1 b) {
  float x = a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y;
  float y = a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x;
  float z = a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w;
  float w = a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z;
  return {x, y, z, w};
}
EN_LINEA void gira(Cuaternion1 q, const float* v, float* girado) {
  float tx = 2 * (q.y * v[2] - q.z * v[1]);
  float ty = 2 * (q.z * v[0] - q.x * v[2]);
  float tz = 2 * (q.x * v[1] - q.y * v[0]);
  girado[0] = v[0] + q.w * tx + q.y * tz - q.z * ty;
  girado[1] = v[1] + q.w * ty + q.z * tx - q.x * tz;
  girado[2] = v[2] + q.w * tz + q.x * ty - q.y * tx;
}

// unión de la cadera en el ángulo pedido, en un cuerpo de un solo centro
static void anclaPata(Cuerpo& cuerpo, int mundo, int pata, const Forma& forma) {
  int cadera = 1 + pata * SEG;
  float angulo = forma.angulo[pata], radio = forma.radio_centro;
  pon(cuerpo.anclaje[cadera], mundo, .86f * radio * cosf(angulo), .86f * radio * sinf(angulo),
      .10f * radio);
  Cuaternion1 hacia_fuera{0, 0, sinf(angulo / 2), cosf(angulo / 2)};
  Cuaternion1 levantada{0, sinf(-ANGULO_REPOSO[0] / 2), 0, cosf(-ANGULO_REPOSO[0] / 2)};
  pon(cuerpo.orientacion_reposo[cadera], mundo, compone(hacia_fuera, levantada));
}
// de cada tramo, en una pata de escala 1: kilos, par máximo (N·m) y dureza del muelle (N·m por
// radián)
constexpr float MASA[SEG] = {.38f, .27f, .18f}, PAR[SEG] = {24, 18, 9}, MUELLE[SEG] = {42, 34, 18};
// inercia: al girar de través; inercia_eje: alrededor de su eje x
EN_LINEA void pon_masa(Cuerpo& cuerpo, int mundo, int pieza, float masa, float inercia,
                       float inercia_eje) {
  cuerpo.masa[pieza][mundo] = masa;
  cuerpo.inv_masa[pieza][mundo] = 1 / masa;
  cuerpo.inv_inercia[pieza][mundo] = 1 / inercia;
  cuerpo.inv_inercia_extra[pieza][mundo] = 1 / inercia_eje - 1 / inercia;
}
// masas, inercias, músculos y uniones de un cuerpo de un centro con las patas iguales. fuerza: la
// de los músculos; 1 es la normal
static void masas(Cuerpo& cuerpo, int mundo, const Forma& forma, float fuerza) {
  float escala = forma.escala;
  float masa_centro = 2.4f * escala;
  pon_masa(cuerpo, mundo, 0, masa_centro,
           .4f * masa_centro * forma.radio_centro * forma.radio_centro,
           .4f * masa_centro * forma.radio_centro * forma.radio_centro);
  cuerpo.medio_largo[0][mundo] = 0;
  cuerpo.radio[0][mundo] = forma.radio_centro * .92f;
  for (int pata = 0; pata < PATAS && 1 + pata * SEG + 2 < PIEZAS; pata++)
    for (int tramo = 0; tramo < SEG; tramo++) {
      int pieza = 1 + pata * SEG + tramo;
      float masa = MASA[tramo] * escala, largo = forma.largo[tramo] + forma.radio[tramo];
      float inercia = masa * largo * largo / 12 + .0006f;
      pon_masa(cuerpo, mundo, pieza, masa, inercia, .35f * inercia);
      cuerpo.medio_largo[pieza][mundo] = forma.largo[tramo] * .5f;
      cuerpo.radio[pieza][mundo] = forma.radio[tramo];
      cuerpo.muelle[pieza][mundo] = MUELLE[tramo] * fuerza * escala;
      cuerpo.freno[pieza][mundo] = MUELLE[tramo] * fuerza * escala * .035f;
      cuerpo.par_maximo[pieza][mundo] = PAR[tramo] * fuerza * escala;
      if (tramo) {
        pon(cuerpo.anclaje[pieza], mundo, forma.largo[tramo - 1] * .5f, 0, 0);
        pon(cuerpo.orientacion_reposo[pieza], mundo,
            {0, sinf(-ANGULO_REPOSO[tramo] / 2), 0, cosf(-ANGULO_REPOSO[tramo] / 2)});
      } else
        anclaPata(cuerpo, mundo, pata, forma);
    }
}
// lo mismo, de un cuerpo a medida: cada pieza pesa y empuja según su propio tamaño
static void masas_a_medida(Cuerpo& cuerpo, int mundo, const Forma& forma) {
  const Arbol& arbol = cuerpo.arbol;
  for (int i = 0; i < arbol.n_centros; i++) {
    int pieza = arbol.centro[i];
    float radio = forma.radio_de_centro[i];
    // en proporción al cuadrado del radio. El normal, en un cuerpo de escala 1, es de 24 cm
    float masa =
        2.4f * forma.escala * (radio * radio) / (.24f * .24f * forma.escala * forma.escala);
    pon_masa(cuerpo, mundo, pieza, masa, .4f * masa * radio * radio, .4f * masa * radio * radio);
    cuerpo.medio_largo[pieza][mundo] = 0;
    cuerpo.radio[pieza][mundo] = radio * .92f;
    if (i) {  // unión con el centro del que cuelga, mucho más firme que la de una pata
      pon(cuerpo.anclaje[pieza], mundo, forma.anclaje_centro[i][0], forma.anclaje_centro[i][1],
          forma.anclaje_centro[i][2]);
      pon(cuerpo.orientacion_reposo[pieza], mundo,
          {0, 0, sinf(forma.giro_centro[i] / 2), cosf(forma.giro_centro[i] / 2)});
      cuerpo.muelle[pieza][mundo] = 260 * forma.escala;
      cuerpo.freno[pieza][mundo] = 12 * forma.escala;
      cuerpo.par_maximo[pieza][mundo] = 160 * forma.escala;
    }
  }
  for (int pata = 0; pata < arbol.n_patas; pata++)
    for (int tramo = 0; tramo < SEG; tramo++) {
      int pieza = arbol.cadera[pata] + tramo;
      float escala = forma.escala_pata[pata], masa = MASA[tramo] * escala;
      float largo = forma.largo_pata[pata][tramo] + forma.radio_pata[pata][tramo];
      float inercia = masa * largo * largo / 12 + .0006f;
      pon_masa(cuerpo, mundo, pieza, masa, inercia, .35f * inercia);
      cuerpo.medio_largo[pieza][mundo] = forma.largo_pata[pata][tramo] * .5f;
      cuerpo.radio[pieza][mundo] = forma.radio_pata[pata][tramo];
      float fuerza = forma.fuerza_pata[pata] * escala;
      cuerpo.muelle[pieza][mundo] = MUELLE[tramo] * fuerza;
      cuerpo.freno[pieza][mundo] = MUELLE[tramo] * fuerza * .035f;
      cuerpo.par_maximo[pieza][mundo] = PAR[tramo] * fuerza;
      if (tramo) {
        pon(cuerpo.anclaje[pieza], mundo, forma.largo_pata[pata][tramo - 1] * .5f, 0, 0);
        pon(cuerpo.orientacion_reposo[pieza], mundo,
            {0, sinf(-ANGULO_REPOSO[tramo] / 2), 0, cosf(-ANGULO_REPOSO[tramo] / 2)});
      } else {
        pon(cuerpo.anclaje[pieza], mundo, forma.anclaje_pata[pata][0], forma.anclaje_pata[pata][1],
            forma.anclaje_pata[pata][2]);
        // bajada: alrededor de y, lo positivo es hacia abajo
        float giro = forma.giro_pata[pata], bajada = -forma.elevacion_pata[pata];
        float ladeo = forma.ladeo_pata[pata];
        Cuaternion1 hacia_fuera{0, 0, sinf(giro / 2), cosf(giro / 2)};
        Cuaternion1 levantada{0, sinf(bajada / 2), 0, cosf(bajada / 2)};
        Cuaternion1 sin_ladear = compone(hacia_fuera, levantada);
        Cuaternion1 ladeada{sinf(ladeo / 2), 0, 0, cosf(ladeo / 2)};
        pon(cuerpo.orientacion_reposo[pieza], mundo, compone(sin_ladear, ladeada));
      }
    }
}
// Coloca una pata en su postura de reposo (o con los ángulos dados) unida a su padre, desde el
// tramo 'desde' hasta la punta.
// colocaPata y colocaCentro no se renombran: el .wasm lleva dentro sus nombres, y así sale igual
// que el que se midió
static void colocaPata(Cuerpo& cuerpo, int mundo, int pata, int desde, float angulo_y,
                       float angulo_z) {
  for (int tramo = desde; tramo < SEG; tramo++) {
    int pieza = cuerpo.arbol.cadera[pata] + tramo, id_padre = cuerpo.padre(pieza);
    Cuaternion1 giro_padre = lee(cuerpo.orientacion[id_padre], mundo);
    Cuaternion1 reposo = lee(cuerpo.orientacion_reposo[pieza], mundo);
    float mitad = sqrtf(angulo_y * angulo_y + angulo_z * angulo_z) * .5f;
    float seno = mitad > 1e-6f ? sinf(mitad) / mitad * .5f : .5f;  // partido por el ángulo entero
    Cuaternion1 giro =
        compone(compone(giro_padre, reposo), {0, angulo_y * seno, angulo_z * seno, cosf(mitad)});
    float inv_norma =
        1 / sqrtf(giro.x * giro.x + giro.y * giro.y + giro.z * giro.z + giro.w * giro.w);
    giro = {giro.x * inv_norma, giro.y * inv_norma, giro.z * inv_norma, giro.w * inv_norma};
    pon(cuerpo.orientacion[pieza], mundo, giro);
    // del centro del padre a la unión, y de la unión al centro de esta
    float anclaje[3] = {cuerpo.anclaje[pieza].x[mundo], cuerpo.anclaje[pieza].y[mundo],
                        cuerpo.anclaje[pieza].z[mundo]};
    float hasta_union[3], medio_largo[3] = {cuerpo.medio_largo[pieza][mundo], 0, 0};
    float desde_union[3];
    gira(giro_padre, anclaje, hasta_union);
    gira(giro, medio_largo, desde_union);
    pon(cuerpo.pos[pieza], mundo, cuerpo.pos[id_padre].x[mundo] + hasta_union[0] + desde_union[0],
        cuerpo.pos[id_padre].y[mundo] + hasta_union[1] + desde_union[1],
        cuerpo.pos[id_padre].z[mundo] + hasta_union[2] + desde_union[2]);
    cuerpo.vel[pieza].x[mundo] = cuerpo.vel[id_padre].x[mundo];
    cuerpo.vel[pieza].y[mundo] = cuerpo.vel[id_padre].y[mundo];
    cuerpo.vel[pieza].z[mundo] = cuerpo.vel[id_padre].z[mundo];
    pon(cuerpo.vel_giro[pieza], mundo, 0, 0, 0);
    cuerpo.objetivo_y[pieza][mundo] = cuerpo.objetivo_previo_y[pieza][mundo] = angulo_y;
    cuerpo.objetivo_z[pieza][mundo] = cuerpo.objetivo_previo_z[pieza][mundo] = angulo_z;
    cuerpo.impulso_torsion[pieza][mundo] = cuerpo.impulso_y[pieza][mundo] =
        cuerpo.impulso_z[pieza][mundo] = 0;
    pon(cuerpo.impulso_union[pieza], mundo, 0, 0, 0);
    for (int extremo = 0; extremo < 2; extremo++)
      cuerpo.impulso_normal[pieza][extremo][mundo] = cuerpo.impulso_roce1[pieza][extremo][mundo] =
          cuerpo.impulso_roce2[pieza][extremo][mundo] = 0;
  }
}
// coloca un centro que cuelga de otro, quieto y en su sitio. i: cuál de los centros
static void colocaCentro(Cuerpo& cuerpo, int mundo, int i) {
  int pieza = cuerpo.arbol.centro[i], id_padre = cuerpo.padre(pieza);
  Cuaternion1 giro_padre = lee(cuerpo.orientacion[id_padre], mundo);
  Cuaternion1 reposo = lee(cuerpo.orientacion_reposo[pieza], mundo);
  pon(cuerpo.orientacion[pieza], mundo, compone(giro_padre, reposo));
  float anclaje[3] = {cuerpo.anclaje[pieza].x[mundo], cuerpo.anclaje[pieza].y[mundo],
                      cuerpo.anclaje[pieza].z[mundo]};
  float hasta_union[3];
  gira(giro_padre, anclaje, hasta_union);
  pon(cuerpo.pos[pieza], mundo, cuerpo.pos[id_padre].x[mundo] + hasta_union[0],
      cuerpo.pos[id_padre].y[mundo] + hasta_union[1],
      cuerpo.pos[id_padre].z[mundo] + hasta_union[2]);
  pon(cuerpo.vel[pieza], mundo, 0, 0, 0);
  pon(cuerpo.vel_giro[pieza], mundo, 0, 0, 0);
  cuerpo.objetivo_y[pieza][mundo] = cuerpo.objetivo_previo_y[pieza][mundo] =
      cuerpo.objetivo_z[pieza][mundo] = cuerpo.objetivo_previo_z[pieza][mundo] =
          cuerpo.impulso_torsion[pieza][mundo] = cuerpo.impulso_y[pieza][mundo] =
              cuerpo.impulso_z[pieza][mundo] = 0;
  pon(cuerpo.impulso_union[pieza], mundo, 0, 0, 0);
}
