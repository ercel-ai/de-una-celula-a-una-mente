// Una letra de la página, para medirla desde aquí: la red de web/red.js, creciendo con
// web/freno.js, que es lo que corre en la pantalla «El freno», y su molde, de web/objetivos.js. Lo
// usan mide_obra.mjs, umbrales.mjs y mira.mjs.
import fs from 'node:fs';

const WEB = new URL('../../../web/', import.meta.url);
const texto = (fichero) => fs.readFileSync(new URL(fichero, WEB), 'utf8');

const RED = new Function(`${texto('red.js')};return RED`)();
const ventana = {};
for (const fichero of ['freno.js', 'objetivos.js']) new Function('window', texto(fichero))(ventana);
const { FRENO, ESCRIBE_OBJETIVOS: MOLDES } = ventana;

export const LADO = RED.S;
export const NEURONAS = RED.H;
const CELULAS = LADO * LADO;
const NUMEROS_CELULA = 16; // el primero es su luz
const COMUNES = 48 * RED.H + RED.H + RED.H * NUMEROS_CELULA;
export const SE_VE = 0.5; // con más luz que esto, la célula está encendida
export const PASOS = 100; // los que tarda en crecer
const LA_DEL_FRENO = 60;

/** Los pesos de la página: enteros de 16 bits, por bloques de [cuántos, escala]. */
function desempaca() {
  const bytes = Buffer.from(RED.b64, 'base64');
  const enteros = new Int16Array(bytes.buffer, bytes.byteOffset, bytes.length / 2);
  const pesos = new Float32Array(enteros.length);
  let primero = 0;
  for (const [cuantos, escala] of RED.bloques) {
    for (let i = 0; i < cuantos; i++) pesos[primero + i] = enteros[primero + i] * escala;
    primero += cuantos;
  }
  return pesos;
}
const PESOS = desempaca();

/** Las 36 formas que se entrenaron, en el orden de la red. */
export const EN_USO = MOLDES.usadas.map((forma) => [...MOLDES.letras][forma]);

/**
 * La red con los números propios de una letra. Con pon(valor) se mueve el umbral de una neurona; si
 * no se dice cuál, el 6.204. «base» es el suyo.
 */
export function letraViva(letra, neurona = LA_DEL_FRENO) {
  const forma = [...RED.letras].indexOf(letra);
  const primero = COMUNES + forma * RED.H;
  return FRENO(PESOS, {
    g: PESOS.slice(primero, primero + RED.H),
    sem: RED.sem[forma],
    n: neurona - 1,
  });
}

/** Nace otra vez, con ese azar, y crece hasta el paso en el que se mide. */
export function creceCon(viva, semilla) {
  viva.siembra(semilla);
  for (let paso = 0; paso < PASOS; paso++) viva.paso();
}

/** 1 en las células que son de la letra. */
export function moldeDe(letra) {
  const bits = Buffer.from(MOLDES.mascara, 'base64');
  const primero = EN_USO.indexOf(letra) * CELULAS;
  return Array.from(
    { length: CELULAS },
    (_, i) => (bits[(primero + i) >> 3] >> ((primero + i) & 7)) & 1,
  );
}

/** La luz de una célula. La hoja lleva un marco vacío de una célula. */
export const luzDe = (viva, fila, columna) =>
  viva.x[((fila + 1) * viva.R + columna + 1) * NUMEROS_CELULA];

/** Lo que le aprieta el freno. */
export const frenoDe = (viva, fila, columna) => viva.h[(fila + 1) * viva.R + columna + 1];

/** Cuántas células se ven, y cuánto se parecen a su molde: las comunes entre las de alguno. */
export function mide(viva, molde) {
  let [celulas, enLosDos, enAlguno] = [0, 0, 0];
  for (let i = 0; i < CELULAS; i++) {
    const seVe = luzDe(viva, Math.floor(i / LADO), i % LADO) > SE_VE;
    const esSuya = molde[i] === 1;
    celulas += seVe;
    enLosDos += seVe && esSuya;
    enAlguno += seVe || esSuya;
  }
  return { celulas, parecido: enAlguno ? enLosDos / enAlguno : 0 };
}
