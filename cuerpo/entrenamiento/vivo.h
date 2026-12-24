// Aprender en el aparato del visitante: el mismo método del entrenador, repartido entre obreros.
// Cada obrero graba lo que viven sus criaturas, calcula hacia dónde mover los números y lo manda;
// la página junta y reparte.
//
// Hay dos tandas de cintas, con una cinta por lote en cada una: mientras se graba una tanda, la
// página estudia la otra. Una tanda pasa por estos estados: grabando, por_cerrar (le falta el
// último premio, que se mide en el tic siguiente), llena y, cuando la página llama a libera(),
// libre otra vez. Los nombres de los bucles, como en web.cpp.
#pragma once
enum {
  TICS_CINTA = 16,
  RED_VIVA = EDADES - 1  // en cuál de las redes se aprende
};
// Lo que vivió un lote en TICS_CINTA tics. Lo mismo que Rollo, en entrena.cpp
struct Cinta {
  vf memoria_inicial[PIEZAS][MEM], sentidos[TICS_CINTA][PIEZAS][SENT];
  vf sentidos_critico[TICS_CINTA][PIEZAS][SENT_CRITICO], unida[TICS_CINTA][PIEZAS];
  vf accion[TICS_CINTA][PIEZAS][2];  // lo que pidió, ya con su azar
  vf log_prob[TICS_CINTA][PIEZAS];   // logaritmo de lo probable que era pedir eso
  vf valor[TICS_CINTA + 1][PIEZAS];  // el premio futuro que esperaba el crítico
  vf premio[TICS_CINTA][PIEZAS];
  vf ventaja[TICS_CINTA][PIEZAS];  // cuánto mejor salió de lo que esperaba el crítico
  vf retorno[TICS_CINTA][PIEZAS];  // lo que el crítico tendría que haber esperado
};
static Cinta* cintas = 0;  // [tanda * n_grabados + lote]
static Paso* pasos = 0;    // uno por tic, para la vuelta atrás
static Pesos gradiente_punado;
static PesosTraspuestos traspuestos;
// los lotes que se graban, y si se está aprendiendo
static int primer_lote = 0, n_grabados = 0, aprendiendo = 0;
// qué tanda está en cada estado (-1, ninguna) y por qué tic va la que se graba
static int grabando = -1, tic_cinta = 0, por_cerrar = -1, llena = -1, ocupada[2] = {0, 0};
static int orden[MAX_LOTES];  // en el que se estudian los lotes
// del puñado que se estudia: media y desviación de las ventajas, y cuántas acciones y valores
// tiene
static float media_ventaja, desv_ventaja, n_acciones, n_valores;
static Azar azar_orden{77};

static void vivo_reinicia() {
  grabando = por_cerrar = llena = -1;
  tic_cinta = 0;
  ocupada[0] = ocupada[1] = 0;
}
// Empieza a aprender con n lotes a partir de 'primero', o lo deja si 'si' es 0. La memoria se pide
// la primera vez, y los lotes se quedan los de entonces. Devuelve cuántos lotes graba, 0 si no hay
// memoria o 1 si lo ha dejado
EXPORTA int vivo(int primero, int n, int si) {
  if (!si) {
    aprendiendo = 0;
    vivo_reinicia();
    return 1;
  }
  if (!cintas) {
    size_t bytes = 2 * (size_t)n * sizeof(Cinta) + TICS_CINTA * sizeof(Paso) + 256;
    long pagina = __builtin_wasm_memory_grow(0, (bytes + 65535) >> 16);  // de 64 KB
    if (pagina < 0) return 0;
    // cada cosa, en una dirección múltiplo de 64
    size_t direccion = ((size_t)pagina << 16) + 63 & ~(size_t)63;
    pasos = (Paso*)direccion;
    cintas = (Cinta*)(direccion + TICS_CINTA * sizeof(Paso) + 63 & ~(size_t)63);
    n_grabados = n;
    primer_lote = primero;
  }
  vivo_reinicia();
  for (int l = primer_lote; l < primer_lote + n_grabados; l++)
    for (int b = 0; b < PIEZAS; b++) mundos[l].tiempo_aire[b] = F(0);
  aprendiendo = 1;
  return n_grabados;
}
// al empezar un tic: si no se graba nada y hay una tanda libre, empieza a grabar en ella
static void vivo_abre() {
  if (!aprendiendo || grabando >= 0) return;
  for (int i = 0; i < 2; i++)
    if (!ocupada[i]) {
      grabando = i;
      ocupada[i] = 1;
      tic_cinta = 0;
      return;
    }
}
// al acabar un tic: pasa las tandas de un estado a otro
static void vivo_cierra() {
  if (!aprendiendo) return;
  if (por_cerrar >= 0) {
    llena = por_cerrar;
    por_cerrar = -1;
  }
  if (grabando >= 0 && ++tic_cinta == TICS_CINTA) {
    por_cerrar = grabando;
    grabando = -1;
    tic_cinta = 0;
  }
}
// cuánto vale un premio un tic más tarde, y cuánto se fían las ventajas de lo vivido
constexpr float DESCUENTO = .98f, LAMBDA = .95f;
// Las ventajas de una cinta, del último tic al primero (GAE). valor_final: lo que espera el
// crítico después del último
static void vivo_salda(Cinta& cinta, const vf* valor_final, int n) {
  for (int b = 0; b < n; b++) {
    cinta.valor[TICS_CINTA][b] = valor_final[b];
    vf ventaja = F(0);
    for (int t = TICS_CINTA - 1; t >= 0; t--) {
      vf sorpresa = cinta.premio[t][b] + cinta.valor[t + 1][b] * DESCUENTO - cinta.valor[t][b];
      ventaja = sorpresa + ventaja * (DESCUENTO * LAMBDA);
      cinta.ventaja[t][b] = ventaja;
      cinta.retorno[t][b] = ventaja + cinta.valor[t][b];
    }
  }
}

// ---------- lo que llama la página para estudiar una tanda ----------
// qué tanda está llena, o -1
EXPORTA int cinta() {
  return llena;
}
EXPORTA void libera() {
  if (llena >= 0) {
    ocupada[llena] = 0;
    llena = -1;
  }
}
// pone los lotes en otro orden
EXPORTA void baraja() {
  for (int i = 0; i < n_grabados; i++) orden[i] = i;
  for (int i = n_grabados - 1; i > 0; i--) {
    int j = azar_orden.entero() % (i + 1);
    int guardado = orden[i];
    orden[i] = orden[j];
    orden[j] = guardado;
  }
}
// Prepara un puñado de lotes, orden[desde..hasta-1]: mide la media y la desviación de sus
// ventajas, para saber después cuánto se sale cada decisión de lo normal, y vacía el gradiente.
// Devuelve cuántas decisiones tiene
EXPORTA float punado(int desde, int hasta) {
  memset(&gradiente_punado, 0, sizeof gradiente_punado);
  trasponer(redes[RED_VIVA], traspuestos);
  double suma = 0, suma2 = 0, cuantas = 0, valores = 0;
  for (int i = desde; i < hasta; i++) {
    int l = orden[i];
    Cinta& cinta = cintas[llena * n_grabados + l];
    int n = mundos[primer_lote + l].cuerpo.n_piezas();
    valores += TICS_CINTA * W * n;
    for (int t = 0; t < TICS_CINTA; t++)
      for (int b = 1; b < n; b++) {
        vf unida = cinta.unida[t][b], ventaja = cinta.ventaja[t][b];
        suma += suma_mundos(ventaja * unida);
        suma2 += suma_mundos(ventaja * ventaja * unida);
        cuantas += suma_mundos(unida);
      }
  }
  media_ventaja = suma / cuantas;
  float varianza = suma2 / cuantas - media_ventaja * media_ventaja;
  desv_ventaja = sqrtf(varianza > 1e-8f ? varianza : 1e-8f);
  n_acciones = cuantas;
  n_valores = valores;
  return cuantas;
}
EXPORTA float* gradiente() {
  return (float*)&gradiente_punado;
}
// Suma al gradiente el del lote orden[i]. suavidad: cuánto se castiga que dos gestos seguidos sean
// distintos. Es lo que hace entrena.cpp en 3b, pero más simple: sin maestro, con las ventajas de
// todas las piezas juntas y sin tocar cuánto azar se suma (log_desv)
EXPORTA void estudia(int i, float suavidad) {
  const Pesos& red = redes[RED_VIVA];
  int l = orden[i];
  Cinta& cinta = cintas[llena * n_grabados + l];
  int n_patas = mundos[primer_lote + l].cuerpo.n_patas, n = 1 + n_patas * SEG;
  vf memoria[PIEZAS][MEM], memoria_nueva[PIEZAS][MEM], media[PIEZAS][2];
  memcpy(memoria, cinta.memoria_inicial, sizeof memoria);
  // derivadas de la pérdida respecto a los ángulos que pide y al valor del crítico
  static vf d_media[TICS_CINTA][PIEZAS][2], d_valor[TICS_CINTA][PIEZAS];
  float inv_varianza[2] = {expf(-2 * red.log_desv[0]), expf(-2 * red.log_desv[1])};
  for (int t = 0; t < TICS_CINTA; t++) {
    // se vuelve a pensar lo mismo, con los pesos de ahora
    Paso& paso = pasos[t];
    piensa(red, n_patas, cinta.sentidos[t], cinta.unida[t], memoria, memoria_nueva, media, paso);
    valora(red, n_patas, cinta.sentidos_critico[t], paso);
    memcpy(memoria, memoria_nueva, sizeof memoria);
    for (int b = 0; b < n; b++) {
      // 1 si la pieza mueve algo: ni el centro ni una suelta de su padre tienen músculo
      vf cuenta = b ? cinta.unida[t][b] : F(0);
      vf log_prob = F(0), desvio[2];  // desvio: lo que puso el azar
      for (int x = 0; x < 2; x++) {
        desvio[x] = cinta.accion[t][b][x] - media[b][x];
        log_prob -= desvio[x] * desvio[x] * (.5f * inv_varianza[x]) + F(red.log_desv[x]);
      }
      // cuántas veces más probable es ahora lo que hizo
      vf log_razon = acota(log_prob - cinta.log_prob[t][b], -3, 3), razon;
      for (int k = 0; k < W; k++) razon[k] = expf(log_razon[k]);
      vf ventaja = (cinta.ventaja[t][b] - F(media_ventaja)) * (1 / desv_ventaja);
      // el recorte de PPO: si ya ha cambiado un 20 % en el buen sentido, no empuja más
      vi empuja = ((ventaja > F(0)) & (razon < F(1.2f))) | ((ventaja <= F(0)) & (razon > F(.8f)));
      vf d_log_prob = elige(empuja, -ventaja * razon, F(0)) * cuenta * (1 / n_acciones);
      for (int x = 0; x < 2; x++) {
        d_media[t][b][x] = d_log_prob * desvio[x] * inv_varianza[x];
        // los músculos no pasan de -1..1: que no pida más
        vf de_mas = media[b][x] - acota(media[b][x], -1, 1);
        d_media[t][b][x] += de_mas * cuenta * (.02f / n_acciones);
      }
      d_valor[t][b] = (paso.valor[b] - cinta.retorno[t][b]) * (1 / n_valores);
    }
  }
  // gestos suaves: que lo que pide ahora se parezca a lo que pidió antes
  for (int t = 1; t < TICS_CINTA; t++)
    for (int b = 1; b < n; b++)
      for (int x = 0; x < 2; x++) {
        vf cambio = (pasos[t].o[b][MEM + x] - pasos[t - 1].o[b][MEM + x]) * cinta.unida[t][b] *
                    (suavidad / n_acciones);
        d_media[t][b][x] += cambio;
        d_media[t - 1][b][x] -= cambio;
      }
  // la vuelta atrás, del último tic al primero
  vf d_memoria_nueva[PIEZAS][MEM], d_memoria[PIEZAS][MEM];
  memset(d_memoria_nueva, 0, sizeof d_memoria_nueva);
  for (int t = TICS_CINTA - 1; t >= 0; t--) {
    memset(d_memoria, 0, sizeof d_memoria);
    aprende(red, traspuestos, n_patas, cinta.unida[t], pasos[t], d_memoria_nueva, d_memoria,
            d_media[t], d_valor[t], gradiente_punado);
    memcpy(d_memoria_nueva, d_memoria, sizeof d_memoria);
  }
}

// ---------- ajustes y medidas ----------
// cómo doblan las rodillas de todas las criaturas: 1, bien; -1, con los cables cruzados
EXPORTA void rodillas(float sentido) {
  for (int l = 0; l < n_lotes; l++)
    for (int b = 2; b < PIEZAS; b += SEG) mundos[l].sentido_rodilla[b] = F(sentido);
}
// a qué parte de los m/s pedidos van, de media, los cuerpos de los lotes desde..hasta-1. No cuenta
// los que tienen que ir a menos de 0,3
EXPORTA float ritmo(int desde, int hasta) {
  float suma = 0, cuantas = 0;
  for (int l = desde; l < hasta; l++) {
    Mundo& m = mundos[l];
    for (int k = 0; k < W; k++) {
      float pedido = m.rapidez[0][k];  // m/s
      if (pedido < .3f) continue;
      float parte =
          (m.vel_conjunto[0][0][k] * m.meta[0].x[k] + m.vel_conjunto[0][1][k] * m.meta[0].y[k]) /
          pedido;
      suma += parte < -1 ? -1 : parte > 1.3f ? 1.3f : parte;
      cuantas++;
    }
  }
  return cuantas > 0 ? suma / cuantas : 0;
}
