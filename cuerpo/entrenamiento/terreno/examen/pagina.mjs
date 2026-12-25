// Lo que usan datos_terreno.mjs y repite.mjs de la página: los motores, las redes, la fórmula y el
// obrero, sacados de web/cuerpo.js tal como se publican.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const CUERPO = fileURLToPath(new URL('../../../../web/cuerpo.js', import.meta.url));
const codigo = fs.readFileSync(CUERPO, 'utf8');

/** Dónde acaba la lista o el objeto que se abre en i, sin mirar lo que hay dentro de los textos. */
function cierra(i) {
  let abiertos = 0;
  for (let j = i; j < codigo.length; j++) {
    const letra = codigo[j];
    if (letra === "'" || letra === '"' || letra === '`') {
      for (j++; codigo[j] !== letra; j++) if (codigo[j] === '\\') j++;
    } else if (letra === '[' || letra === '{') abiertos++;
    else if ((letra === ']' || letra === '}') && !--abiertos) return j + 1;
  }
  throw new Error('no se cierra');
}

/** El valor de una constante de la página: una lista, un objeto o un texto. */
function constante(nombre) {
  const empieza = codigo.match(new RegExp(`\\bconst ${nombre} =\\s*`));
  if (!empieza) throw new Error(`no está ${nombre} en ${CUERPO}`);
  const i = empieza.index + empieza[0].length;
  const acaba = codigo[i] === "'" ? codigo.indexOf("'", i + 1) + 1 : cierra(i);
  return new Function(`return ${codigo.slice(i, acaba)}`)();
}

const bytes = (base64) => new Uint8Array(Buffer.from(base64, 'base64'));

/** Los pesos de una red de la página: enteros de 16 bits, en bloques de [cuántos, escala]. */
export function desempaca({ b, k }) {
  const enteros = new Int16Array(bytes(b).buffer);
  const pesos = new Float32Array(enteros.length);
  let i = 0;
  for (const [cuantos, escala] of k)
    for (const fin = i + cuantos; i < fin; i++) pesos[i] = enteros[i] * escala;
  return pesos;
}

/** Los doce primeros signos del sha256 de unos números: para saber si son los mismos. */
export const huella = (numeros) =>
  crypto.createHash('sha256').update(new Uint8Array(numeros.buffer)).digest('hex').slice(0, 12);

/** Los motores ya compilados: el de la manada y el de la protagonista. */
export const motores = () => ({
  wasm: bytes(constante('MOTOR_CUERPO')).buffer,
  libre: bytes(constante('MOTOR_LIBRE')).buffer,
});

/** RED_CUERPO: las redes, cuánto azar lleva cada una y las cifras que se enseñan. */
export const redes = () => constante('RED_CUERPO');

/** Los tres juegos de números de la fórmula con reflejos. */
export const formula = () => constante('REGLA');

/** El código del obrero, el que lleva la física en segundo plano, con el de los cuerpos. */
export function obrero() {
  const [desde, hasta] = ['cuerpos.js', 'examen.js'].map((f) => codigo.indexOf(`// ===== ${f}`));
  if (desde < 0 || hasta < desde) throw new Error(`no encuentro el obrero en ${CUERPO}`);
  return codigo.slice(desde, hasta);
}
