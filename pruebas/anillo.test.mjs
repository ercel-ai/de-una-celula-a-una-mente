// Cuánto acierta el anillo de «La que caza» (decide/entrenamiento/anillo/): que las cifras salen de
// las partidas guardadas y que, jugada otra vez, una partida sale igual turno a turno.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { carpeta, hay, lanza, ruta, texto } from './comun.mjs';
import { filas, json } from './frases/medidas.mjs';

const DIR = 'decide/entrenamiento/anillo';
const enDir = { cwd: ruta(DIR) };
const plano = (x) => JSON.parse(JSON.stringify(x));
const cien = (a, de) => Math.round((100 * a) / de);
const es = (x) => x.toFixed(1).replace('.', ',');
const enumera = (l) => `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`;

test('el anillo: de las partidas salen los dos resultados y el fichero de la página', () => {
  const sale = carpeta();
  lanza('python3', ['-B', 'resume.py', 'partidas.csv.gz', `${sale}/resultado.json`], enDir);
  lanza('python3', ['-B', 'segun_dice.py', `${sale}/segun-dice.json`], enDir);
  for (const f of ['resultado.json', 'segun-dice.json'])
    assert.deepEqual(JSON.parse(fs.readFileSync(`${sale}/${f}`)), json(`${DIR}/${f}`), f);
  lanza('python3', ['-B', 'para_la_pagina.py', sale], enDir);
  const lee = (codigo) => {
    const ventana = { DATOS: { decide: {} } };
    new Function('window', codigo)(ventana);
    return plano(ventana.DATOS.decide.anillo);
  };
  assert.deepEqual(
    lee(fs.readFileSync(`${sale}/datos-anillo.js`, 'utf8')),
    lee(texto('web/datos-anillo.js')),
  );
});

test('el anillo: la nota dice lo medido', () => {
  const { perfecta, pelicula } = json(`${DIR}/resultado.json`);
  const dice = json(`${DIR}/segun-dice.json`);
  const nota = texto(`${DIR}/LEEME.md`);
  const deCerca = (presa) => presa.tabla.filter((x) => x.seg >= 1 && x.seg <= 8);
  for (const x of deCerca(perfecta)) {
    const d = dice.perfecta.find((y) => y.dice === x.seg);
    const aciertan = [x.pegado, x.exacto, x.ingenuo].map((a) => cien(a, x.de));
    const fila = [...aciertan, cien(d.acierta, d.turnos)].map((c) => `${c} %`).join(' | ');
    assert.ok(nota.includes(`| ${x.seg} | ${fila} |`), `falta: ${x.seg} | ${fila}`);
  }
  // y el anillo de la película se cierra según lo que acierta cuando lo dice
  const cierra = texto('web/decide.js').match(/const ACIERTA = \[([^\]]+)\]/)[1];
  assert.deepEqual(
    cierra.split(',').map(Number),
    dice.perfecta.map((d) => cien(d.acierta, d.turnos) / 100),
  );
  for (const suyos of [deCerca(pelicula), pelicula.tramos])
    assert.ok(nota.includes(`${enumera(suyos.map((x) => cien(x.pegado, x.de)))} %`));
  // y desde tres segundos, la mayoría de las veces falta más de lo que dice
  for (const d of dice.perfecta) assert.equal(d.falta_mas > d.turnos / 2, d.dice >= 3, d.dice);
  const nueveDeDiez = [2, 5, 8].map((seg) => perfecta.tabla.find((x) => x.seg === seg));
  const [a2, a5, a8] = nueveDeDiez.map((x) => es(x.anillo_tiempo_90));
  assert.ok(nota.includes(`como mucho ${a2} segundos a dos, ${a5} a cinco y ${a8} a ocho`));
});

test('el anillo: los tramos que pedía la nota de antes de medir, contados aquí otra vez', () => {
  const POR_SEGUNDO = 5;
  const [ULTIMO, TURNO] = [8, 1 / POR_SEGUNDO];
  const { perfecta, pelicula } = json(`${DIR}/resultado.json`);
  const partidas = filas(`${DIR}/partidas.csv.gz`).filter((x) => x.caza);
  const acierta = (x) => x.anillo >= 0 && x.dista <= 1;
  const cuantos = (l, cumple) => l.filter(cumple).length;
  const tramosDe = (presa, tramo) => {
    const tramos = Array.from({ length: ULTIMO + 1 }, () => []);
    for (const x of partidas)
      if (x.presa === presa) tramos[Math.min(ULTIMO, tramo(x.caza - x.k))].push(x);
    return tramos;
  };
  const suyo = (turnos) => Math.floor(turnos / POR_SEGUNDO); // el segundo justo, en el de arriba
  for (const [presa, medida] of Object.entries({ perfecta, pelicula }))
    assert.deepEqual(
      medida.tramos.map(({ desde, de, pegado, exacto, ingenuo }) => [
        desde,
        de,
        pegado,
        exacto,
        ingenuo,
      ]),
      tramosDe(presa, suyo).map((l, desde) => [
        desde,
        l.length,
        cuantos(l, acierta),
        cuantos(l, (x) => x.anillo >= 0 && x.dista === 0),
        cuantos(l, (x) => x.lejos <= 1),
      ]),
      presa,
    );
  const nota = texto(`${DIR}/LEEME.md`);
  const nombre = (desde) =>
    ({ 0: 'Menos de 1', [ULTIMO]: `Más de ${ULTIMO}` })[desde] ?? `De ${desde} a ${desde + 1}`;
  for (const x of perfecta.tramos) {
    const aciertan = [x.pegado, x.exacto, x.ingenuo].map((a) => `${cien(a, x.de)} %`);
    const tiempo = [x.anillo_tiempo_mediana, x.anillo_tiempo_90].map(es);
    const turnos = x.de.toLocaleString('es-ES', { useGrouping: 'always' });
    const fila = `| ${[nombre(x.desde), turnos, ...aciertan, ...tiempo].join(' | ')} |`;
    assert.ok(nota.includes(fila), `falta: ${fila}`);
  }
  // con el segundo justo en el tramo de abajo, hasta tres puntos menos
  const conElDeAbajo = tramosDe('perfecta', (turnos) => Math.ceil(turnos / POR_SEGUNDO) - 1);
  for (const [i, l] of conElDeAbajo.entries()) {
    const { pegado, de } = perfecta.tramos[i];
    const baja = 100 * (pegado / de - cuantos(l, acierta) / l.length);
    assert.ok(baja > 0 && baja < 3, `${nombre(i)}: ${baja}`);
  }
  // «donde está ahora» solo gana en las dos últimas jugadas de la presa
  const contraLaPerfecta = partidas.filter((x) => x.presa === 'perfecta');
  for (let turnos = 1; turnos <= ULTIMO * POR_SEGUNDO; turnos++) {
    const l = contraLaPerfecta.filter((x) => x.caza - x.k === turnos);
    const [anillo, ahora] = [cuantos(l, acierta), cuantos(l, (x) => x.lejos <= 1)];
    assert.equal(ahora > anillo, turnos <= 2, `a ${turnos * TURNO} segundos: ${ahora} y ${anillo}`);
    if (turnos === 1) assert.equal(ahora, l.length);
  }
});

test(
  'el anillo: la misma salida, jugada otra vez, sale igual turno a turno',
  { skip: !hay('clang++', '--version') && 'hace falta clang' },
  () => {
    // una copia, para no dejar el programa compilado en la carpeta
    const copia = carpeta();
    for (const d of ['web', 'decide/entrenamiento'])
      fs.cpSync(ruta(d), path.join(copia, d), {
        recursive: true,
        filter: (f) => !/registros|medidas|grande\//.test(f),
      });
    const cwd = path.join(copia, DIR);
    lanza('bash', ['compila.sh'], { cwd });
    const [semilla, mundo, partida] = [424201, 3, 0]; // la más corta de las primeras
    const sale = lanza('node', ['anillo.mjs', semilla, mundo, partida + 1], { cwd });
    const guardadas = zlib
      .gunzipSync(fs.readFileSync(ruta(DIR, 'partidas.csv.gz')))
      .toString()
      .split('\n')
      .filter((fila) => fila.startsWith([semilla, mundo, partida, ''].join()));
    assert.deepEqual(sale.trim().split('\n'), guardadas);
  },
);
