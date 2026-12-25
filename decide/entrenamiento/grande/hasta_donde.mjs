// Hasta dónde llega lo que imagina la red en el mundo grande: de los futuros de cada jugada, qué
// parte llega a mover a la presa y qué parte, a la jugada siguiente de las seis.
//
//   node hasta_donde.mjs decide-grande.js salida.csv [partidas] [primera semilla]
// node hasta_donde.mjs --cuenta salida.csv solo cuenta lo que hay en un fichero, o en un .gz
//
// decide-grande.js: el motor y la red de la página. partidas: cuántas (24). primera semilla: la del
// primer mundo; cada partida lleva la siguiente (7001). Las 24 tardan diez minutos de un núcleo.
//
// Se juega como en el examen: 30 por 18 casillas, la presa tres pasos por cada uno de ellas, 1.200
// futuros por jugada, la presa con 400 y la misma red, y dos minutos como mucho.
//
// Guarda una fila por jugada: la partida, en qué paso de la presa se piensa, las dos partes, y lo
// más lejos que llega algún futuro, en pasos de la presa. Lo que salió: medidas/hasta-donde.csv.gz.
import fs from 'node:fs';
import zlib from 'node:zlib';

const CAZADORAS = 6;
const VELOCIDAD = 3; // pasos de la presa por cada uno de ellas
const FUTUROS_CAZADORAS = 1200;
const FUTUROS_PRESA = 400;
const DOS_MINUTOS = 600; // pasos de la presa
// octetos de un tramo: qué parte pasa por ahí, quién y cuándo, de dónde a dónde
const POR_TRAMO = 12;
const CABECERA = 'semilla,paso,llegan_a_la_presa,llegan_a_la_siguiente,mas_lejos';

/** Juega las partidas y devuelve una fila por jugada. */
async function juega(ficheroRed, partidas, primera) {
  // ---------- el motor de la página, con sus números ----------
  const grande = new Function(`${fs.readFileSync(ficheroRed, 'utf8')};return DECIDE_GRANDE`)();
  const {
    instance: { exports: motor },
  } = await WebAssembly.instantiate(Buffer.from(grande.wasm, 'base64'));
  motor.__wasm_call_ctors();
  const enteros = new Int16Array(new Uint8Array(Buffer.from(grande.b64, 'base64')).buffer);
  const pesos = new Float32Array(motor.memory.buffer, motor.pesos(), motor.npesos());
  let desde = 0;
  for (const [n, escala] of grande.bloques) {
    for (let j = 0; j < n; j++) pesos[desde + j] = enteros[desde + j] * escala;
    desde += n;
  }
  /** De quién es el turno: 1, de las seis; más, de la presa. */
  const turnoDe = () =>
    new Int32Array(motor.memory.buffer, motor.sal(), CAZADORAS + 2)[CAZADORAS + 1];

  /** De lo que acaba de imaginar, qué parte de los futuros llega a cada sitio. */
  function loImaginado() {
    // se cuentan los pasos por los que ha pasado al menos un futuro de cada 1.250: todos
    const n = motor.calculaflujo(0.0008);
    const tramos = new DataView(motor.memory.buffer, motor.tramos(), n * POR_TRAMO);
    let aLaPresa = 0;
    let aLaSiguiente = 0;
    let masLejos = 0;
    for (let i = 0; i < n; i++) {
      const parte = tramos.getFloat32(i * POR_TRAMO, true);
      const quienCuando = tramos.getUint32(i * POR_TRAMO + 4, true);
      const quien = quienCuando >>> 16;
      const pasos = quienCuando & 0xffff; // los que ha dado la presa en ese futuro
      if (quien === CAZADORAS && pasos === 0) aLaPresa += parte;
      // la primera de las seis vuelve a mover cuando la presa ha dado sus tres pasos
      if (quien === 0 && pasos >= VELOCIDAD && pasos < 2 * VELOCIDAD) aLaSiguiente += parte;
      masLejos = Math.max(masLejos, pasos);
    }
    return [aLaPresa, aLaSiguiente, masLejos];
  }

  const filas = [];
  let cazadas = 0;
  for (let semilla = primera; semilla < primera + partidas; semilla++) {
    motor.inventa(semilla, 30, 18, CAZADORAS, VELOCIDAD);
    motor.salida(semilla);
    motor.pon(0);
    let fin = 0;
    let paso = 0;
    while (!fin && paso < DOS_MINUTOS) {
      const sonEllas = turnoDe() === 1;
      motor.empieza();
      motor.piensa(sonEllas ? FUTUROS_CAZADORAS : FUTUROS_PRESA);
      if (sonEllas) {
        const [presa, siguiente, lejos] = loImaginado();
        filas.push([semilla, paso, presa.toFixed(4), siguiente.toFixed(4), lejos].join());
        fin = motor.mueveellas();
      } else {
        fin = motor.muevepresa(-1);
        paso++;
      }
    }
    cazadas += !!fin;
  }
  console.log(`Caza ${cazadas} de ${partidas}.`);
  return filas;
}

// ---------- contar ----------
const media = (lista) => lista.reduce((a, b) => a + b, 0) / lista.length;
const mediana = (lista) => [...lista].sort((a, b) => a - b)[lista.length >> 1];
const cien = (x) => (100 * x).toFixed(1).replace('.', ',');

/** El margen del 95 % de una media de jugadas, sorteando partidas enteras. */
function margen(partidas) {
  const SORTEOS = 5000;
  let estado = 1;
  const azar = () => {
    estado = (Math.imul(estado, 1664525) + 1013904223) >>> 0;
    return estado / 2 ** 32;
  };
  const medias = Array.from({ length: SORTEOS }, () =>
    media(partidas.flatMap(() => partidas[Math.floor(azar() * partidas.length)])),
  ).sort((a, b) => a - b);
  return [0.025, 0.975].map((parte) => cien(medias[Math.floor(parte * SORTEOS)]));
}

function cuenta(filas) {
  const jugadas = filas.map((fila) => fila.split(',').map(Number));
  const partidas = [...Map.groupBy(jugadas, ([semilla]) => semilla).values()];
  console.log(`${partidas.length} partidas, ${jugadas.length} jugadas. De cada 100 futuros:`);
  for (const [que, columna] of [
    ['llegan a mover a la presa', 2],
    ['llegan a la jugada siguiente de las seis', 3],
  ]) {
    const porPartidas = partidas.map((suyas) => suyas.map((jugada) => jugada[columna]));
    const todas = porPartidas.flat();
    console.log(
      `  ${que}: ${cien(media(todas))} de media, entre ${margen(porPartidas).join(' y ')}`,
      `| la jugada mediana, ${cien(mediana(todas))}`,
      `| la media de las partidas, ${cien(media(porPartidas.map(media)))}`,
    );
  }
}

const argumentos = process.argv.slice(2);
if (argumentos.length < 2) {
  console.error('uso: node hasta_donde.mjs decide-grande.js salida.csv [partidas] [semilla]');
  process.exit(1);
}
if (argumentos[0] === '--cuenta') {
  const bytes = fs.readFileSync(argumentos[1]);
  const csv = argumentos[1].endsWith('.gz') ? zlib.gunzipSync(bytes) : bytes;
  cuenta(csv.toString().trim().split('\n').slice(1));
} else {
  const [ficheroRed, ficheroSalida, partidas = '24', primera = '7001'] = argumentos;
  const filas = await juega(ficheroRed, +partidas, +primera);
  fs.writeFileSync(ficheroSalida, [CABECERA, ...filas].join('\n') + '\n');
  cuenta(filas);
}
