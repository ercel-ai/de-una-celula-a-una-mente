// Lo que comparten las pruebas: leer los ficheros de la página, lanzar programas y saber qué hay
// instalado.
import { execFileSync, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import process from 'node:process';
import vm from 'node:vm';

if (+process.versions.node.split('.')[0] < 22)
  throw new Error(`hace falta Node 22 o posterior (hay ${process.versions.node})`);

export const RAIZ = path.resolve(import.meta.dirname, '..');
export const ruta = (...p) => path.join(RAIZ, ...p);
export const lee = (p) => fs.readFileSync(ruta(p));
export const texto = (p) => fs.readFileSync(ruta(p), 'utf8');
/** Algunas carpetas en la nube añaden a las imágenes un sello de procedencia, distinto en cada una. No cuenta como cambio. */
export const sinSello = (t) =>
  t.replace(/<metadata>[\s\S]*?<\/metadata>/, '').replace(/ xmlns:c2pa="[^"]*"/, '');

/** Cómo llama GitHub al sitio de un título, para enlazarlo. */
export const ancla = (titulo) =>
  titulo
    .replace(/[`*]/g, '')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .replace(/\s/g, '-');

/** Ejecuta un fichero de la página (`const RED=…`) y devuelve la constante que declara. */
export const constante = (fichero, nombre) =>
  vm.runInNewContext(`${texto(fichero)};${nombre}`, { atob, window: {} });

/** Lee un datos.js y devuelve window.DATOS[pieza]. */
export const datos = (pieza, fichero = `${pieza}/datos.js`) => {
  const w = {};
  w.window = w; // lo que cuelga de window se puede leer sin decir window
  vm.runInNewContext(texto(fichero), w);
  return w.DATOS[pieza] ?? Object.values(w.DATOS)[0];
};

export const b64 = (t) => Buffer.from(t, 'base64');
export const flotantes = (b, n = (b.length / 4) | 0) =>
  new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + 4 * n));

/** Deshace los enteros de la página: bloques de [cuántos, escala]. */
export function desempaca(b, bloques, bits = 16) {
  const q =
    bits === 8
      ? new Int8Array(b.buffer, b.byteOffset, b.length)
      : new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  const sal = new Float32Array(q.length);
  let o = 0;
  for (const [n, e] of bloques) for (const fin = o + n; o < fin; o++) sal[o] = q[o] * e;
  return sal;
}

export const hay = (orden, ...a) => spawnSync(orden, a, { stdio: 'ignore' }).status === 0;
export const avx512 =
  os.arch() === 'x64' &&
  fs.existsSync('/proc/cpuinfo') &&
  /avx512f/.test(fs.readFileSync('/proc/cpuinfo', 'utf8'));

export const carpeta = () => fs.mkdtempSync(path.join(os.tmpdir(), 'ercel-'));
export const lanza = (orden, a, op = {}) =>
  execFileSync(orden, a, {
    encoding: 'utf8',
    maxBuffer: 1 << 28,
    stdio: ['ignore', 'pipe', 'pipe'],
    ...op,
  });

/** Compila un .cpp de una carpeta del repositorio en una carpeta temporal y devuelve el programa. */
export function compila(dir, fuente, opciones = [], compilador = 'g++') {
  const sal = path.join(carpeta(), fuente.replace(/\.\w+$/, ''));
  lanza(compilador, ['-O3', '-march=native', '-ffast-math', '-w', ...opciones, fuente, '-o', sal], {
    cwd: ruta(dir),
  });
  return sal;
}

/** Los pesos de la que escribe que lleva la página, con las letras de la marca, y sus formas. */
export const LETRAS = 'nuevared/junta/con.bin';

/** Lee la salida de entrenamiento/comprueba.cpp. */
export function examenLetras(fichero = 'resultados/letras.txt') {
  if (!fs.existsSync(ruta(fichero))) return null;
  const t = texto(fichero);
  const [, formas, veces] = t.match(/: (\d+) formas x (\d+) veces/).map(Number);
  const filas = [...t.matchAll(/^ *(\d+) +([\d.]+) +([\d.]+) +([\d.]+) +(\d+) de (\d+)/gm)].map(
    (m) => m.slice(1).map(Number),
  );
  return {
    formas,
    veces,
    filas: filas.map(([paso, parecido, p10, peor, bien, de]) => ({
      paso,
      parecido,
      p10,
      peor,
      bien,
      de,
    })),
  };
}

/** Las partidas de medir.cpp de una carpeta, por configuración. Una derrota se guarda como 0 turnos; un turno son 0,2 s. */
export function partidas(dir) {
  const t = {};
  for (const f of fs
    .readdirSync(ruta(dir))
    .filter((f) => f.endsWith('-partidas.csv'))
    .sort())
    for (const l of texto(path.join(dir, f)).trim().split('\n').slice(1)) {
      const [semilla, mundo, partida, config, turnos] = l.split(',');
      const c = (t[config] ??= { de: 0, gana: 0, suma: 0, cazada: {} });
      c.de++;
      c.cazada[`${semilla}-${mundo}-${partida}`] = +turnos > 0;
      if (+turnos > 0) (c.gana++, (c.suma += +turnos));
    }
  for (const c of Object.values(t)) c.segundos = c.gana ? (c.suma * 0.2) / c.gana : null;
  return t;
}

/**
 * El examen de la que caza en mundos que no podemos resolver, contado desde las partidas de
 * grande/medidas/. Dos minutos son 600 turnos. «tanda»: por dónde empiezan los ficheros, x, y o z-26.
 */
export function cazaGrande(
  tanda,
  presa = 'g:r/qg.bin:400',
  dir = 'decide/entrenamiento/grande/medidas',
) {
  const t = {};
  for (const f of fs
    .readdirSync(ruta(dir))
    .filter((f) => f.startsWith(tanda) && f.endsWith('.csv'))
    .sort())
    for (const l of texto(`${dir}/${f}`).trim().split('\n').slice(1)) {
      const [semilla, mundo, , , quien, contra, turnos] = l.split(',');
      if (contra !== presa) continue;
      const c = (t[quien] ??= { turnos: [], mundos: new Set() });
      c.turnos.push(+turnos);
      c.mundos.add(`${semilla}-${mundo}`);
    }
  for (const c of Object.values(t)) {
    const cazadas = c.turnos.filter((x) => x > 0 && x <= 600);
    c.de = c.turnos.length;
    c.gana = cazadas.length;
    c.enUno = cazadas.filter((x) => x <= 300).length;
    c.segundos = (cazadas.reduce((a, b) => a + b, 0) * 0.2) / c.gana;
  }
  return t;
}
/**
 * Cómo se llaman en esos ficheros la red de la página, imaginando 1.200 futuros, la mejor regla y la
 * misma antes de afinarla, que es la del criterio del examen.
 */
export const GRANDE = {
  red: 'g:r/qg.bin:1200',
  regla: 'regla:.6:8:256',
  sinAfinar: 'regla:.3:8:16',
};

/** Las redes de la que caza entrenadas otra vez desde cero: con el dato del terreno y sin él. «de»: sus partidas están en otra carpeta. */
export const repetidas = (clase) =>
  fs
    .readdirSync(ruta('resultados/desde-cero'))
    .filter((d) => d.startsWith(`caza-${clase}-`))
    .sort()
    .map((d) => {
      const { de, ...entrenamiento } = JSON.parse(
        texto(`resultados/desde-cero/${d}/entrenamiento.json`),
      );
      const p = Object.entries(partidas(de ?? `resultados/desde-cero/${d}`));
      return {
        ...entrenamiento,
        mismosPasos: !!de,
        con: p.find(([c]) => c.endsWith(':1200'))[1],
        sola: p.find(([c]) => c.endsWith(':0'))[1],
      };
    });
