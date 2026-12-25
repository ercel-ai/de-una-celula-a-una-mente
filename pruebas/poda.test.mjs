// Qué números sostienen a «La que escribe» (entrenamiento/poda/): que la página y su nota dicen lo
// medido, y que al apagarlos pasa otra vez lo mismo.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { b64, carpeta, compila, constante, datos, hay, lanza, ruta, texto } from './comun.mjs';
import { filas, json, media } from './frases/medidas.mjs';

const DIR = 'entrenamiento/poda';
const [COMUNES, GENES] = [8320, 128]; // los de todas las formas y los de cada una
const DE_LA_PAGINA = COMUNES + (36 + 9) * GENES; // 36 formas y nueve placas
const ERCL = [42, 43, 44, 45]; // el sitio de cada letra en la red
const PRIMERA_PLACA = 46; // y el de las nueve del símbolo
const PRIMER_SESGO = 6144;
const SIGUE_ESCRIBIENDO = 0.74;
const SE_RECONOCEN = 0.95;

const examen = json(`${DIR}/examen.json`);
const frenos = json(`${DIR}/frenos.json`);
const neuronas = json(`${DIR}/neurona.json`);
const pocoAPoco = json(`${DIR}/poco-a-poco.json`);
const despues = json(`${DIR}/despues.json`);
const nota = texto(`${DIR}/LEEME.md`);
const es = (x, n = 2) => x.toFixed(n).replace('.', ',').replace('-', '−');
const miles = (x) => x.toLocaleString('es-ES', { useGrouping: 'always' });
const sobran = texto(`${DIR}/sobran.txt`).trim().split('\n').map(Number);
const plano = (x) => JSON.parse(JSON.stringify(x)); // lo de la página viene de otro contexto
const { uno } = datos('crece', 'web/datos-uno.js');
const [entera, ...unoAUno] = filas(`${DIR}/uno-a-uno.csv.gz`).map(({ i, e, r, c, l }) => ({
  numero: i,
  parecido: media([e, r, c, l]),
}));
const bits = (t, n) => {
  const b = b64(t);
  return Array.from({ length: n }, (_, i) => (b[i >> 3] >> (7 - (i & 7))) & 1);
};

test('poda: cada uno de los 8.832 números de «ercel» se apagó una vez, y baja lo que dice la página', () => {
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
  // el que más lo baja deja las cuatro letras en blanco, y es el único
  assert.deepEqual(
    unoAUno.filter((x) => !x.parecido).map((x) => x.numero),
    [uno.uno],
  );
  // en las otras dos redes también hay uno solo, y es el sesgo de su freno
  for (const i of [1, 2])
    assert.deepEqual(
      filas(`${DIR}/uno-a-uno-escribe-${i}.csv.gz`)
        .filter((x) => !x.media)
        .map((x) => x.i),
      [PRIMER_SESGO + frenos[i].neurona - 1],
    );
});

test('poda: los que se apagan a la vez en la obra son los de la lista, y ninguno de otras formas', () => {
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
  // en el orden de la página: los comunes, los propios de las formas en uso y los de las placas
  const formas = [
    ...constante('web/red.js', 'RED').usadas,
    ...Array.from({ length: 9 }, (_, i) => PRIMERA_PLACA + i),
  ];
  const seApagan = bits(ventana.UNO.sobran, DE_LA_PAGINA);
  assert.deepEqual(seApagan, [
    ...Array.from({ length: COMUNES }, (_, i) => +enLista.has(i)),
    ...formas.flatMap((f) =>
      Array.from(
        { length: GENES },
        (_, i) => +(ERCL.includes(f) && enLista.has(COMUNES + f * GENES + i)),
      ),
    ),
  ]);
  assert.equal(
    seApagan.reduce((a, b) => a + b),
    sobran.length,
  );
  assert.equal(uno.deOtras, DE_LA_PAGINA - unoAUno.length);
  assert.equal(uno.sobran, sobran.length + uno.deOtras);
});

test('poda: la página y la nota llevan el examen y los frenos medidos', () => {
  assert.deepEqual(plano(uno.oficial), examen);
  for (const [i, freno] of plano(uno.otras).entries())
    for (const [dato, valor] of Object.entries(freno))
      assert.equal(valor, frenos[i][dato], `${freno.que}: ${dato}`);
  assert.ok(
    nota.includes('\n| | Parecido medio | La peor letra | Se reconocen, de 256 | En blanco |\n'),
  );
  for (const [fila, x] of [
    ['Con todos', examen.entera_ercl],
    ['Sin los 3.095 de `sobran.txt`', examen.sin_sobrantes_ercl],
    ['Sin el 6.204', examen.sin_uno_ercl],
  ]) {
    const cifras = `${es(x.parecido)} | ${es(x.peor)} | ${x.se_leen} | ${x.en_blanco}`;
    assert.ok(nota.includes(`| ${fila} | ${cifras} |`), `falta en la nota: ${fila}`);
  }
  for (const x of [
    `${examen.al_azar.sorteos} listas distintas`,
    `${examen.al_azar.de / examen.al_azar.sorteos / ERCL.length} veces cada letra, el parecido se queda en ${es(examen.al_azar.parecido)}`,
    `${uno.duelen} bajan el parecido`,
    `${miles(examen.sin_uno_36.en_blanco)} de ${miles(examen.sin_uno_36.de)}`,
  ])
    assert.ok(nota.includes(x), `falta en la nota: ${x}`);
  // quitar solo el umbral es lo mismo en los dos exámenes, y quitar la neurona entera no la rompe
  assert.deepEqual(neuronas[0].sin.umbral, examen.sin_uno_ercl);
  for (const { que, letras, neurona, sin } of neuronas) {
    assert.equal(neurona, frenos.find((x) => x.que === que).neurona);
    const cuales = letras.replace(/(.)(.)(.)(.)/, '$1, $2, $3 y $4');
    const partes = Object.values(sin).map(
      (x) => `${es(x.parecido)}, se reconocen ${x.se_leen} de ${x.de}`,
    );
    const fila = `| ${[que, cuales, neurona, ...partes].join(' | ')} |`;
    assert.ok(nota.includes(fila), `falta en la nota: ${fila}`);
    assert.equal(sin.entera.en_blanco, 0);
    // con las minúsculas no llega a lo que se pidió, y con las mayúsculas llegan todas
    const { parecido, se_leen, de } = sin.entera;
    const aunEscribe = parecido >= SIGUE_ESCRIBIENDO && se_leen >= SE_RECONOCEN * de;
    assert.equal(aunEscribe, letras === 'ERCL', `${que}, ${letras}`);
  }
  assert.deepEqual(
    neuronas.map((x) => `${x.que}: ${x.letras}`),
    [
      'La de la página: ercl',
      'La de la página: ERCL',
      'Otra, desde cero: ERCL',
      'Otra más, desde cero: ERCL',
    ],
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

test('poda: ese número le empezó a hacer falta poco a poco, y la nota lleva cada momento', () => {
  for (const { vuelta, con, sin } of pocoAPoco) {
    const fila = `| ${miles(vuelta)} | ${es(con.parecido)} | ${es(sin.parecido)} | ${sin.en_blanco} de ${sin.de} |`;
    assert.ok(nota.includes(fila), `falta en la nota: ${fila}`);
    // con ocho veces cada letra, en frenos.json, sale lo mismo o casi
    const freno = frenos.find((f) => f.que.endsWith(`en la vuelta ${vuelta}`));
    assert.ok(Math.abs(freno.entera - con.parecido) < 0.02);
  }
  const pierde = pocoAPoco.map(({ con, sin }) => 1 - sin.parecido / con.parecido);
  const [en3000, en5000, en8000] = [3000, 5000, 8000].map(
    (vuelta) => pierde[pocoAPoco.findIndex((x) => x.vuelta === vuelta)],
  );
  assert.ok(en3000 < 0.05 && en5000 > 0.1 && en5000 < 0.25 && en8000 > 0.95);
});

test('poda: lo que se midió después dice lo que cuenta la nota', () => {
  const [a100, a200, ...luego] = despues.seguir;
  assert.deepEqual([a100.pasos, a200.pasos, luego.at(-1).pasos], [100, 200, 2000]);
  assert.deepEqual(
    [a100.entera, a100.sin_sobrantes],
    [examen.entera_ercl, examen.sin_sobrantes_ercl],
  );
  for (const { entera, sin_sobrantes } of [a200, ...luego]) {
    assert.equal(es(entera.parecido), es(examen.entera_ercl.parecido));
    assert.equal(sin_sobrantes.se_leen, sin_sobrantes.de);
    const { parecido, peor } = sin_sobrantes;
    assert.ok(nota.includes(`el parecido es ${es(parecido)} y la peor letra, la c, ${es(peor)}`));
  }
  const { parecido, se_leen, de } = despues.los_mas_pequenos;
  assert.ok(nota.includes(`el parecido en ${es(parecido)} y se reconocen ${se_leen} de ${de}`));
});

test(
  'poda: de lo medido salen los dos ficheros de la página',
  { skip: !hay('python3', '-c', 'import numpy, PIL') && 'hacen falta numpy y Pillow' },
  () => {
    const sale = carpeta();
    lanza('python3', ['-B', 'para_la_pagina.py', sale], { cwd: ruta(DIR) });
    const lee = (fichero) => {
      const ventana = {};
      vm.runInNewContext(fs.readFileSync(fichero, 'utf8'), { window: ventana });
      return plano(ventana);
    };
    for (const f of ['uno.js', 'datos-uno.js'])
      assert.deepEqual(lee(`${sale}/${f}`), lee(ruta('web', f)), f);
  },
);

test('poda: las letras se apagan con las reglas de la página: 100 pasos y su manera de dormirse', () => {
  const programa = texto(`${DIR}/apaga.cpp`);
  const vida = texto('web/vida.js');
  const [vigilia, salto] = [/VIGILIA = (\d+)/, /SALTO = 0?(\.\d+)/].map((r) => vida.match(r)[1]);
  assert.ok(programa.includes(`SUENO = {true, {${vigilia}, 0, 1, ${salto}f}}`));
  assert.ok(programa.includes('entero("--pasos", 100)'));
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
