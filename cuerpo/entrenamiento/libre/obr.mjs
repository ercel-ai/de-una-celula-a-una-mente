// El obrero de la página, fuera de la página: para medir y para buscarle fallos.
//   Sin decir nada, con la red y el motor de antes: todos los centros ven la luz.
//   RED=cadena/nueva.bin: como en la página, a los cuerpos de varios centros los mueve esa otra
//   red, y la luz la ve un solo centro.
//   BASE=otra.bin: otra red para los de un centro, en vez de pub.bin.
import fs from 'node:fs';
import { ruta } from './comun.mjs';

const PESOS = 8690; // los que usa el motor de cada .bin
const lee = (archivo) => fs.readFileSync(archivo);
const leeRed = (archivo) => new Float32Array(new Uint8Array(lee(archivo)).buffer).slice(0, PESOS);

/** La red de los cuerpos de varios centros, si es otra. */
export const otraRed = process.env.RED;

globalThis.cola = []; // lo que contesta
/** Crea un obrero y devuelve la función con la que se le manda cada orden. */
export async function obrero({ manada = 40, numero = 0, obreros = 1, semilla = 0 } = {}) {
  const [cuerpos, codigo] = ['cuerpos.js', 'obrero.js'].map((f) =>
    fs.readFileSync(ruta(f), 'utf8'),
  );
  const recibe = new Function(
    'postMessage',
    'setTimeout',
    `let onmessage;\n${cuerpos}\n${codigo}\nOBRERO();\nreturn onmessage;`,
  )(
    (m) => cola.push(m),
    () => 0,
  );
  const manda = (data) => recibe({ data });
  // lo mismo que le manda la página: qué es cada cosa, en obrero.js
  const cfg = {
    ...{ prota: numero === 0, numero, obreros, manada, semilla: 11 + (numero + semilla) * 37 },
    ...{ area: 1.75, radio: 30, claro: 3.3, caidas: 0.5, tregua: 5, vuelve: 4.4, espera: 0.95 },
    ...{ iman: 0.24, tiron: 0.3, vista: 0, cx: 0, cy: 0 },
  };
  const red = leeRed(process.env.BASE ?? ruta('pub.bin'));
  const edades = [red, red, red];
  if (otraRed) {
    cfg.base = 2;
    cfg.otra = edades.push(leeRed(otraRed)) - 1;
  }
  // este obrero pinta el relieve en 128x128 casillas: el motor de ahora, de 256x256, no le vale
  const motorElla = ruta(otraRed ? 'sin-terreno.wasm' : 'antes.wasm');
  await manda({
    q: 'crea',
    wasm: lee(ruta('../cuerpo.wasm')),
    libre: numero ? null : lee(motorElla),
    edades,
    guiadas: edades.map(() => false),
    edad: 2,
    ruido: 0.15,
    cfg,
  });
  return manda;
}
