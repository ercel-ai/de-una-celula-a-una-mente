// Lo que comparten las cuentas de las frases: abrir los ficheros de medidas y resumir listas. No
// apunta ninguna frase.
import zlib from 'node:zlib';
import { lee, texto } from '../comun.mjs';

export const json = (f) => JSON.parse(f.endsWith('.gz') ? zlib.gunzipSync(lee(f)) : texto(f));

const valor = (v) => (v === '' || Number.isNaN(+v) ? v : +v);
/** Las filas de un CSV, comprimido o no, con el nombre de cada columna. */
export function filas(f) {
  const t = f.endsWith('.gz') ? zlib.gunzipSync(lee(f)).toString() : texto(f);
  const [cabeza, ...resto] = t
    .trim()
    .split('\n')
    .filter((l) => !l.startsWith('#'))
    .map((l) => l.split(','));
  return resto.map((l) => {
    const fila = {};
    for (let i = 0; i < l.length; i++) fila[cabeza[i]] = valor(l[i]);
    return fila;
  });
}

export const suma = (l) => l.reduce((a, b) => a + b, 0);
export const media = (l) => suma(l) / l.length;
export const mediana = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
/**
 * La prueba de los signos: de las veces que solo gana una, a y b, cuánto daría la casualidad un
 * reparto así o más desigual. De 0 a 1.
 */
export function signos(a, b) {
  const n = a + b;
  let caben = 1; // de cuántas maneras se eligen i de n
  let hasta = 0;
  for (let i = 0; i <= Math.min(a, b); i++) {
    hasta += caben;
    caben *= (n - i) / (i + 1);
  }
  return Math.min(1, 2 * hasta * 0.5 ** n);
}
/** Una frase por juego de cifras, cuando varias solo se diferencian en ellas. */
export const cada = (patron, listas, motivo) => listas.map((l) => [patron, l, motivo]);

/** Una cifra de la página que no es la de las medidas, y lo sabemos: la que pone y la que sale. */
export const noCuadra = (pone, sale) => ({ pone, noCuadra: sale });
/** «8.700 billones»: los ceros del final no cuentan. */
export const redondea = (x, a) => Math.round(x / a) * a;

// ---------- motivos que se repiten ----------
export const AHORA = 'lo cuenta la página mientras se mira';
export const DATOS = 'lo pone la página con su fichero de datos, que sale de las medidas';
export const DISENO = 'es como está hecho el dibujo o el juego, no una medida';
export const CASO = 'dice qué caso es o cómo se prueba, no lo que salió';
export const AJENO = 'es de un trabajo de otros, y está citado';
export const REGISTROS = 'sale de los registros del entrenamiento';
