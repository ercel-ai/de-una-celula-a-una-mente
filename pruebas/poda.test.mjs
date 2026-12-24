// Qué números sostienen a «La que escribe» (entrenamiento/poda/): que la página y su nota dicen lo
// medido, y que al apagarlos pasa otra vez lo mismo.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import vm from 'node:vm';
import { b64, compila, datos, ruta, texto } from './comun.mjs';
import { filas, json, media } from './frases/medidas.mjs';

const DIR = 'entrenamiento/poda';
const [COMUNES, GENES] = [8320, 128]; // los de todas las formas y los de cada una
const DE_LA_PAGINA = COMUNES + (36 + 9) * GENES; // 36 formas y nueve placas
const ERCL = [42, 43, 44, 45]; // el sitio de cada letra en la red
const SIGUE_ESCRIBIENDO = 0.74;

const examen = json(`${DIR}/examen.json`);
const frenos = json(`${DIR}/frenos.json`);
const sobran = texto(`${DIR}/sobran.txt`).trim().split('\n').map(Number);
const { uno } = datos('crece', 'web/datos-uno.js');
const [entera, ...unoAUno] = filas(`${DIR}/uno-a-uno.csv.gz`).map(({ i, e, r, c, l }) => ({
  numero: i,
  parecido: media([e, r, c, l]),
}));
const bits = (t, n) => {
  const b = b64(t);
  return Array.from({ length: n }, (_, i) => (b[i >> 3] >> (7 - (i & 7))) & 1);
};

test('poda: cada uno de los 8.832 números de «ercel» se apagó una vez, y duele lo que dice la página', () => {
  const deErcel = [
    ...Array(COMUNES).keys(),
    ...ERCL.flatMap((f) => Array.from({ length: GENES }, (_, i) => COMUNES + f * GENES + i)),
  ];
  assert.deepEqual(
    unoAUno.map((x) => x.numero),
    deErcel,
  );
  assert.equal(uno.cuantos, deErcel.length);
  assert.equal(uno.base, +entera.parecido.toFixed(2));
  assert.equal(uno.duelen, unoAUno.filter((x) => x.parecido < SIGUE_ESCRIBIENDO).length);
  const dano = unoAUno.map((x) =>
    Math.max(0, Math.round((1 - x.parecido / entera.parecido) * 255)),
  );
  b64(uno.dano).forEach((v, i) => assert.ok(Math.abs(v - dano[i]) <= 1, `el ${deErcel[i]}`));
  // el que más duele deja las cuatro letras en blanco, y es el único
  assert.deepEqual(
    unoAUno.filter((x) => !x.parecido).map((x) => x.numero),
    [uno.uno],
  );
});

test('poda: los que se apagan a la vez en la obra son los de la lista y los de otras formas', () => {
  const ventana = {};
  vm.runInNewContext(texto('web/uno.js'), { window: ventana });
  assert.equal(ventana.UNO.uno, uno.uno);
  const enLista = new Set(sobran);
  assert.equal(enLista.size, sobran.length);
  const enLaPagina = bits(uno.sobra, unoAUno.length);
  assert.deepEqual(
    unoAUno.filter((_, i) => enLaPagina[i]).map((x) => x.numero),
    [...sobran].sort((a, b) => a - b),
  );
  const seApagan = bits(ventana.UNO.sobran, DE_LA_PAGINA);
  assert.deepEqual(
    seApagan.slice(0, COMUNES),
    Array.from({ length: COMUNES }, (_, i) => +enLista.has(i)),
  );
  assert.equal(
    seApagan.reduce((a, b) => a + b),
    uno.sobran,
  );
  assert.equal(uno.deOtras, DE_LA_PAGINA - unoAUno.length);
  assert.equal(uno.sobran, sobran.length + uno.deOtras);
});

test('poda: la página y la nota llevan el examen y los frenos medidos', () => {
  const plano = (x) => JSON.parse(JSON.stringify(x)); // lo de la página viene de otro contexto
  assert.deepEqual(plano(uno.oficial), examen);
  for (const [i, freno] of plano(uno.otras).entries())
    for (const [dato, valor] of Object.entries(freno))
      assert.equal(valor, frenos[i][dato], `${freno.que}: ${dato}`);
  const nota = texto(`${DIR}/LEEME.md`);
  const es = (x, n = 2) => x.toFixed(n).replace('.', ',').replace('-', '−');
  for (const x of [examen.entera_ercl, examen.sin_sobrantes_ercl, examen.sin_uno_ercl])
    assert.match(
      nota,
      new RegExp(`\\| ${es(x.parecido)} \\| ${es(x.peor)} \\| ${x.se_leen} \\| ${x.en_blanco} \\|`),
    );
  for (const x of frenos) {
    const fila = [
      x.que,
      x.neurona,
      es(x.luz),
      es(x.quita),
      es(x.umbral),
      `${x.blanco} de ${x.de}`,
      es(x.entera),
      es(x.sin_el),
      es(x.sin_el_segundo),
    ];
    assert.ok(nota.includes(`| ${fila.join(' | ')} |`), `falta en la nota: ${fila.join(' | ')}`);
  }
});

test('poda: apagándolos otra vez, sin uno no sale ninguna letra y sin 3.095 salen todas', () => {
  const programa = compila(DIR, 'apaga.cpp', ['-fno-finite-math-only', '-fopenmp']);
  const red = ruta('entrenamiento/nuevared/junta/con.bin');
  const VECES = 16;
  const { stdout, status } = spawnSync(
    programa,
    [red, '--datos', ruta('entrenamiento/nuevared'), '--veces', VECES],
    {
      input: [[], sobran, [uno.uno]].map((l) => [l.length, ...l].join(' ')).join('\n') + '\n',
      encoding: 'utf8',
    },
  );
  assert.equal(status, 0);
  const salen = stdout
    .trim()
    .split('\n')
    .map((l) =>
      l
        .trim()
        .split(' ')
        .map((letra) => letra.split(':').map(Number)),
    );
  const [todos, sinSobrantes, sinUno] = salen.map((letras) => ({
    parecido: media(letras.map((x) => x[0])),
    seLeen: letras.reduce((a, x) => a + x[1], 0),
    enBlanco: letras.reduce((a, x) => a + x[2], 0),
  }));
  const son = ERCL.length * VECES;
  assert.ok(Math.abs(todos.parecido - examen.entera_ercl.parecido) < 0.02, todos.parecido);
  assert.ok(
    Math.abs(sinSobrantes.parecido - examen.sin_sobrantes_ercl.parecido) < 0.03,
    sinSobrantes.parecido,
  );
  assert.ok(sinSobrantes.seLeen >= son - 1, `se leen ${sinSobrantes.seLeen} de ${son}`);
  assert.deepEqual([sinUno.seLeen, sinUno.enBlanco], [0, son]);
});
