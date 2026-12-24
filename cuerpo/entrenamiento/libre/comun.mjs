// Lo que comparten las medidas: cuerpos.js y el motor compilado, fuera de la página.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

/** La ruta de un archivo de esta carpeta. */
export const ruta = (archivo) => fileURLToPath(new URL(archivo, import.meta.url));

/** Lo que da CUERPOS() en cuerpos.js. */
export const cuerpos = new Function(
  `${fs.readFileSync(ruta('cuerpos.js'), 'utf8')};return CUERPOS()`,
)();

/** Abre un motor compilado y le pone las redes, una por edad: archivos .bin de entrena.cpp. */
export async function abreMotor(archivo, ...redes) {
  const { sin, cos, exp, log, atan2 } = Math;
  const env = { sinf: sin, cosf: cos, expf: exp, logf: log, atan2f: atan2 };
  const motor = (await WebAssembly.instantiate(fs.readFileSync(archivo), { env })).instance.exports;
  redes.forEach((red, edad) => {
    const cuantos = motor.npesos();
    const pesos = new Float32Array(new Uint8Array(fs.readFileSync(red)).buffer, 0, cuantos);
    new Float32Array(motor.memory.buffer, motor.pesos(edad), cuantos).set(pesos);
  });
  return motor;
}

/**
 * Pasa el examen de cuerpos.js a un número de cuerpos de una clase. Al azar, cada caso es una
 * forma distinta. En las demás clases, cada sorteo da cuatro cuerpos de la misma.
 */
export function examinaVarios(motor, clase, cuantos, semilla, opciones) {
  const casos = [];
  for (let g = 0; casos.length < cuantos; g++) {
    const cuatro = cuerpos.examina(motor, clase, semilla + g * 7919, opciones);
    casos.push(...(clase === 'azar' ? cuatro.slice(0, 1) : cuatro));
  }
  return casos;
}

/** Andar es ir a 0,5 metros por segundo o más y de pie nueve de cada diez instantes. */
export const anda = ({ v, pie }) => v >= 0.5 && pie >= 0.9;

/**
 * Un cuerpo sorteado, en seis números: centros, patas, si son de tamaños distintos, cuántas del
 * revés, cuántas cuelgan de otra y si va en fila.
 */
export const ficha = ({ d: { c, p, cl } }) => [
  c.length,
  p.length,
  cl.dist ? 1 : 0,
  cl.rev || 0,
  cl.en || 0,
  cl.fila && c.length > 2 ? 1 : 0,
];
