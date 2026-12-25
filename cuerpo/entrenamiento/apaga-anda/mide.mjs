// Cómo se mide si la que anda sigue andando con unos pesos cualesquiera. El motor y la red salen de
// web/cuerpo.js, tal como se publican.
import { desempaca, motores, redes } from '../terreno/examen/pagina.mjs';

const VUELTA = Math.PI * 2;
const PATAS = 5;
const PIEZAS = 19; // las que guarda el motor por cuerpo
const LOTE = 4; // cuerpos que van a la vez
const CUADROS = 30; // por segundo
const ARRANQUE = 4 * CUADROS;
const MEDIDA = 8 * CUADROS;

const { edades } = redes();
/** La red de la página: la última edad de su entrenamiento. */
export const RED = desempaca(edades.at(-1));
/** El azar que lleva cada gesto, el de la página. */
export const RUIDO = edades.at(-1).r;

/** Azar con semilla (mulberry32), el mismo del examen de la pieza. */
export function azar(semilla) {
  let s = semilla | 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function abre() {
  const env = {
    sinf: Math.sin,
    cosf: Math.cos,
    expf: Math.exp,
    logf: Math.log,
    atan2f: Math.atan2,
  };
  const { instance } = await WebAssembly.instantiate(motores().wasm, { env });
  const motor = instance.exports;
  const memoria = motor.memory.buffer;
  const pesos = new Float32Array(memoria, motor.pesos(0), motor.npesos());
  const salida = new Float32Array(memoria, motor.salida(), PIEZAS * 32);

  /** Cuatro cuerpos de pie, con medidas y roce sorteados. */
  function coloca(semilla) {
    const u = azar(semilla);
    motor.crea(0, PATAS, 0, semilla, 0);
    motor.ponRuido(0, RUIDO);
    motor.ponNervio(0, 1);
    for (let k = 0; k < LOTE; k++) {
      motor.mundo(0, k, 0.5 + 0.7 * u(), 9.81);
      const talla = 0.85 + 0.3 * u();
      const giro = u() * VUELTA;
      const largo = 0.24 * (0.88 + 0.24 * u());
      const tramos = [0.3, 0.3, 0.28].map((t) => t * (0.82 + 0.38 * u()));
      motor.forma(0, k, talla, largo, ...tramos, 0.85 + 0.35 * u());
      for (let i = 0; i < PATAS; i++)
        motor.angulo(0, k, i, giro + ((i + (u() - 0.5) * 0.5) * VUELTA) / PATAS);
      motor.coloca(0, k, 0, 0, 0.62 * talla, 0, 0);
      motor.olvida(0, k);
    }
  }

  /** Lo que hacen esos cuatro: velocidad, parte del tiempo de pie y si eso cuenta como andar. */
  function lote(semilla) {
    coloca(semilla);
    const dePie = new Array(LOTE).fill(0);
    const pasa = (cuadros, contando) => {
      for (let i = 0; i < cuadros; i++) {
        for (let k = 0; k < LOTE; k++) for (let j = 0; j < 7; j++) motor.meta(0, k, j, 1, 0, 1);
        motor.tic(0, 1);
        if (!contando) continue;
        for (let k = 0; k < LOTE; k++) {
          const o = k * PIEZAS * 8;
          const derecho = 1 - 2 * (salida[o + 3] ** 2 + salida[o + 4] ** 2);
          dePie[k] += salida[o + 2] >= 0.25 && derecho >= 0.3;
        }
      }
    };
    pasa(ARRANQUE, false);
    const antes = dePie.map((_, k) => salida[k * PIEZAS * 8]);
    pasa(MEDIDA, true);
    return dePie.map((cuadros, k) => {
      const v = (salida[k * PIEZAS * 8] - antes[k]) / (MEDIDA / CUADROS);
      const pie = cuadros / MEDIDA;
      return { v: isFinite(v) ? v : 0, pie, anda: v >= 0.5 && pie >= 0.9 };
    });
  }

  /** El cuerpo de la página echa a andar con la red entera; luego se le pone esa otra. Segundos que tarda en caerse, o null si en cinco no se cae. */
  function caida(red, vez) {
    pesos.set(RED);
    motor.crea(0, PATAS, 0, 40 + vez, 0);
    motor.ponRuido(0, RUIDO);
    motor.ponNervio(0, 1);
    for (let k = 0; k < LOTE; k++) {
      motor.mundo(0, k, 0.9, 9.81);
      motor.forma(0, k, 1, 0.24, 0.3, 0.3, 0.28, 1);
      for (let i = 0; i < PATAS; i++) motor.angulo(0, k, i, 0.3 + (i * VUELTA) / PATAS);
      motor.coloca(0, k, 0, k * 40, 0.62, 0, 0);
      motor.olvida(0, k);
    }
    const tic = () => {
      for (let k = 0; k < LOTE; k++) for (let j = 0; j < 7; j++) motor.meta(0, k, j, 1, 0, 1);
      motor.tic(0, 1);
    };
    for (let i = 0; i < 90 + vez; i++) tic();
    pesos.set(red);
    for (let i = 1; i <= 5 * CUADROS; i++) {
      tic();
      const derecho = 1 - 2 * (salida[3] ** 2 + salida[4] ** 2);
      if (salida[2] < 0.25 || derecho < 0.3) return i / CUADROS;
    }
    return null;
  }

  /** Pone esa red y la hace andar con lotes × 4 cuerpos. */
  function prueba(red, semilla, lotes) {
    pesos.set(red);
    const casos = [];
    for (let g = 0; g < lotes; g++) casos.push(...lote(semilla + g * 7919));
    const suma = (que) => casos.reduce((total, caso) => total + caso[que], 0);
    const n = casos.length;
    return { bien: suma('anda'), de: n, v: suma('v') / n, pie: suma('pie') / n };
  }

  return { prueba, caida };
}

/** La red con esos números a cero. Se cuentan desde 0: el 8.119 es el 8118. */
export function sin(...cuales) {
  const red = RED.slice();
  for (const i of cuales) red[i] = 0;
  return red;
}
