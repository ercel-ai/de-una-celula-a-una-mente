// El obrero de la página, fuera de la página: para medir y para buscarle fallos.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const lee = (f, como) => fs.readFileSync(fileURLToPath(new URL(f, import.meta.url)), como);

globalThis.cola = []; // lo que contesta
/** Crea un obrero y devuelve la función con la que se le manda cada orden. */
export async function obrero({ manada = 40, numero = 0, obreros = 1, semilla = 0 } = {}) {
  const fuente = `let onmessage;\n${lee('cuerpos.js', 'utf8')}\n${lee('obrero.js', 'utf8')}\nOBRERO();\nreturn onmessage;`;
  const recibe = new Function('postMessage', 'setTimeout', fuente)((m) => cola.push(m), () => 0);
  const manda = (data) => recibe({ data });
  const cfg = {
    ...{ prota: numero === 0, numero, obreros, manada, semilla: 11 + (numero + semilla) * 37 },
    ...{ area: 1.75, radio: 30, claro: 3.3, caidas: 0.5, tregua: 5, vuelve: 4.4, espera: 0.95 },
    ...{ iman: 0.24, tiron: 0.3, vista: 0, cx: 0, cy: 0 },
  };
  const red = new Float32Array(new Uint8Array(lee('pub.bin')).buffer).slice(0, 8690);
  const libre = numero ? null : lee('libre.wasm');
  await manda({ q: 'crea', wasm: lee('../cuerpo.wasm'), libre, edades: [red], guiadas: [false], edad: 0, ruido: 0.15, cfg });
  return manda;
}
