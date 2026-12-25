// Apagarle números a «La que anda» (cuerpo/entrenamiento/apaga-anda/): que los textos dicen lo
// medido, y que al apagarlos pasa otra vez lo mismo.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { RED, abre, sin } from '../cuerpo/entrenamiento/apaga-anda/mide.mjs';
import { texto } from './comun.mjs';

const DIR = 'cuerpo/entrenamiento/apaga-anda';
const unoAUno = JSON.parse(texto(`${DIR}/uno-a-uno.json`));
const confirma = JSON.parse(texto(`${DIR}/confirma.json`));
const alAzar = texto(`${DIR}/azar.jsonl`)
  .trim()
  .split('\n')
  .map((l) => JSON.parse(l));
const nota = texto(`${DIR}/LEEME.md`);
const miles = (x) => x.toLocaleString('es-ES', { useGrouping: 'always' });
const paran = confirma.filter(({ bien }) => bien === 0);
const SEMILLA = 31000000; // la de confirma.json

test('la que anda, sin números: los textos dicen lo que hay en las medidas', () => {
  assert.equal(unoAUno.length, RED.length);
  assert.ok(unoAUno.every(([i], k) => i === k));
  const andanTodos = miles(unoAUno.filter(([, bien]) => bien === 8).length);
  for (const t of [nota, texto('docs/QUE-DEMUESTRA.md')]) assert.ok(t.includes(andanTodos));

  // los 40 que se repitieron son los 40 peores
  const peores = unoAUno.toSorted((a, b) => a[1] - b[1] || a[2] - b[2]).slice(0, 40);
  assert.deepEqual(
    confirma.map(({ i, antes }) => [i, ...antes]),
    peores,
  );
  assert.equal(paran.length, 6);
  const fila = nota.split('\n').find((l) => l.endsWith('| 0 de 96 |'));
  assert.deepEqual(
    [...fila.matchAll(/\d\.\d{3}/g)].map(([n]) => n),
    paran.map(({ n }) => miles(n)),
  );

  const filas = [...nota.matchAll(/^\| Con (\d+).*\| (\d+) de 192 \|$/gm)];
  assert.deepEqual(
    filas.map(([, apagados, bien]) => [+apagados, +bien]),
    alAzar.map(({ apagados, bien }) => [apagados, bien]),
  );
  for (const { bien, sorteos } of alAzar)
    assert.equal(
      sorteos.reduce((a, b) => a + b),
      bien,
    );
});

test('la que anda, sin números: con todos andan 96 de 96 y sin cada uno de esos seis, ninguno', async () => {
  const { prueba, caida } = await abre();
  const entera = prueba(RED, SEMILLA, 24);
  assert.deepEqual([entera.bien, entera.de, entera.v.toFixed(2)], [96, 96, '0.90']);
  for (const { i, bien, v } of paran) {
    const otra = prueba(sin(i), SEMILLA, 24);
    assert.equal(otra.bien, bien);
    assert.ok(Math.abs(otra.v - v) < 0.01, `sin el ${i + 1}: ${otra.v} m/s y no ${v}`);
  }
  // y el cuerpo de la página, sin el 8.119, se cae siempre y en menos de medio segundo de mediana
  const tarda = Array.from({ length: 100 }, (_, vez) => caida(sin(8118), vez));
  assert.ok(tarda.every((s) => s !== null));
  assert.ok(tarda.sort((a, b) => a - b)[50] < 0.5);
});
