// La nuestra, que aquí es la tercera red, elige entre los 48 dibujos de cada una con la misma
// regla: a ciegas, empatan. Se cuenta otra vez desde lo que dijo cada revisor.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { carpeta, hay, lanza, lee, ruta, texto } from './comun.mjs';

const PRIMER_INTENTO = 'resultados/primer-intento';
const DE = `${PRIMER_INTENTO}/mismo-elector`;
const json = (f) => JSON.parse(texto(`${DE}/${f}.json`));
const [claves, respuestas, cuenta] = ['claves', 'respuestas', 'cuenta'].map(json);
const nota = texto(`${DE}/LEEME.md`);
const descomprime = (f) => JSON.parse(zlib.gunzipSync(lee(f)));
const cosaDe = new Map(
  descomprime(`${PRIMER_INTENTO}/terminados.json.gz`)
    .prueba.filter((x) => x.f)
    .map((x) => [x.i, x.es]),
);
const es = (x, signo = '') => `${x < 0 ? '−' : signo}${Math.abs(x).toFixed(1).replace('.', ',')}`;

test('mismo elector: cada comienzo se vio una vez de cada red, y nunca por el mismo revisor', () => {
  assert.equal(claves.length, 8);
  for (const suyas of claves) assert.equal(new Set(suyas.map(([i]) => i)).size, 188);
  for (const red of ['nuestra', 'google']) {
    const vistos = claves.flat().flatMap(([i, de]) => (de === red ? [i] : []));
    assert.deepEqual(vistos.toSorted(), [...cosaDe.keys()].toSorted(), red);
  }
});

test('mismo elector: lo que reconocen sale de lo que dijeron, es un empate y la nota lo lleva', () => {
  const bien = { nuestra: 0, google: 0 };
  for (const [r, suyas] of claves.entries())
    for (const [k, [i, red]] of suyas.entries()) bien[red] += respuestas[r][k][0] === cosaDe.get(i);
  const { revisores, juez } = cuenta;
  for (const [red, dibuja] of [
    ['nuestra', 'la nuestra'],
    ['google', 'la de Google'],
  ]) {
    const [n, cien] = revisores.reconocen[red];
    assert.equal(bien[red], n);
    const [delJuez, cienDelJuez] = juez.reconocen[red];
    const fila = `| Dibuja ${dibuja} | ${es(cien)} (${n} de 752) | ${es(cienDelJuez)} (${delJuez}) |`;
    assert.ok(nota.includes(fila), fila);
  }
  const [, desde, hasta] = revisores.diferencia;
  assert.ok(desde < 0 && hasta > 0, 'ya no es un empate');
  const margen = ([media, ...m]) => `${es(media, '+')} (${m.map((x) => es(x)).join(' a ')})`;
  const fila = `margen del 95 % | ${margen(revisores.diferencia)} | ${margen(juez.diferencia)} |`;
  assert.ok(nota.includes(fila), fila);
  // lo que pone de más el juez en estos dibujos
  const { nuestra, google, 'a favor de la nuestra': favor } = cuenta['el juez pone de más'];
  const deMas = `le pone ${es(nuestra[0])} puntos más que los revisores, y a los de Google, ${es(google[0])}. Son ${margen(favor).replace(/^\+/, '').replace(' (', ' de diferencia (')}`;
  assert.ok(nota.includes(deMas), deMas);
});

test('mismo elector: el juez de aquel día y el de aquí no se llevan más de un dibujo', () => {
  const { reconoce } = json('juez-de-aquel-dia');
  const como = 'la nota y si lo reconoce, como la página';
  for (const [red, suNombre] of [
    ['nuestra', 'nuestra'],
    ['google', 'suya'],
  ]) {
    const [antes] = reconoce[`${como} | dibuja ${suNombre}`];
    assert.ok(Math.abs(antes - cuenta.juez.reconocen[red][0]) <= 1, red);
  }
});

test(
  'mismo elector: los márgenes y lo que ve el juez salen iguales al contarlos otra vez',
  {
    skip:
      !(hay('python3', '-c', 'import numpy') && hay('cc', '--version')) &&
      'hacen falta numpy y un compilador de C',
  },
  () => {
    const aqui = carpeta();
    lanza('python3', ['-B', ruta(`${DE}/programas/cuenta.py`), '--juez'], { cwd: aqui });
    for (const f of ['aciertos', 'cuenta'])
      assert.deepEqual(JSON.parse(fs.readFileSync(path.join(aqui, `${f}.json`))), json(f), f);
    fs.rmSync(aqui, { recursive: true });
  },
);
