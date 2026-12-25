// Cuánto acierta el anillo de «La que caza» (decide/entrenamiento/anillo/): que las cifras salen de
// las partidas guardadas y que, jugada otra vez, una partida sale igual turno a turno.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { carpeta, hay, lanza, ruta, texto } from './comun.mjs';
import { json } from './frases/medidas.mjs';

const DIR = 'decide/entrenamiento/anillo';
const enDir = { cwd: ruta(DIR) };
const plano = (x) => JSON.parse(JSON.stringify(x));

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
  const cien = (a, de) => Math.round((100 * a) / de);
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
  const otras = deCerca(pelicula).map((x) => cien(x.pegado, x.de));
  assert.ok(nota.includes(`${otras.slice(0, -1).join(', ')} y ${otras.at(-1)} %`));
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
