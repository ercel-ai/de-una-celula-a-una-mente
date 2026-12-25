// Los veinte revisores que solo dijeron qué veían, contados otra vez desde sus respuestas. Es lo
// que dice si la tercera red de «La que dibuja» le ganaba o no a sketch-rnn: con un intento,
// empatan. La misma pregunta con la de ahora está en variedad.test.mjs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { carpeta, hay, lanza, lee, ruta, texto } from './comun.mjs';

const DE = 'resultados/primer-intento/nombres-a-ciegas';
const json = (f) => JSON.parse(texto(`${DE}/${f}`));
const [claves, respuestas, cuenta] = ['claves', 'respuestas', 'cuenta'].map((f) =>
  json(`${f}.json`),
);
const nota = texto(`${DE}/LEEME.md`);
const comienzos = JSON.parse(
  zlib.gunzipSync(lee('resultados/primer-intento/terminados.json.gz')),
).prueba.filter((x) => x.f);
const cosaDe = new Map(comienzos.map((x) => [x.i, x.es]));
const es = (x, signo = '') => `${x < 0 ? '−' : signo}${Math.abs(x).toFixed(1).replace('.', ',')}`;
// cómo se llaman en la nota
const TANDA = {
  'otro azar': 'Un intento, con otro azar',
  'un intento': 'Un intento, los dibujos de la prueba',
  'entre 48': 'Entre 48, los dibujos de la prueba',
};
const QUIEN = {
  nueva: 'la nueva',
  anterior: 'la anterior',
  google: 'sketch-rnn',
  persona: 'la persona',
};
// los de sketch-rnn son los mismos en las dos tandas de un intento
const LOS_DE_LA_PRUEBA = 'sketch-rnn, los de la prueba';
const CONTRA_UN_INTENTO = 'contra sketch-rnn a un intento, en los mismos comienzos';
const mayuscula = (t) => t.replace(/^l/, 'L');
/** Qué comienzos terminados por alguien se enseñaron en una tanda. */
const comienzosDe = (tanda, quien) =>
  claves[tanda].flat().flatMap(([i, suyo]) => (suyo === quien ? [i] : []));
/** De esos comienzos, cuántos reconocieron a sketch-rnn a un intento y cuántos son. */
const deUnIntento = (cuales) => {
  const vistos = claves['un intento'].flatMap((suyos, r) =>
    suyos.map(([i, quien], k) => ({ i, quien, dice: respuestas['un intento'][r][k][0] })),
  );
  const suyos = vistos.filter((x) => x.quien === 'google' && cuales.has(x.i));
  return [suyos.filter((x) => x.dice === cosaDe.get(x.i)).length, suyos.length];
};

test('nombres a ciegas: cada revisor vio dos dibujos de cada cosa y ningún comienzo dos veces', () => {
  assert.deepEqual([comienzos.length, new Set(cosaDe.values()).size], [752, 94]);
  for (const [tanda, revisores] of Object.entries(claves)) {
    const vistos = revisores.flat().map(([i, quien]) => `${i} ${quien}`);
    assert.equal(new Set(vistos).size, vistos.length, `${tanda}: un dibujo se vio dos veces`);
    for (const suyos of revisores) {
      assert.equal(new Set(suyos.map(([i]) => i)).size, 188);
      for (const cosa of new Set(cosaDe.values())) {
        const deLaCosa = suyos.filter(([i]) => cosaDe.get(i) === cosa);
        assert.equal(new Set(deLaCosa.map(([, quien]) => quien)).size, 2, `${tanda}: ${cosa}`);
      }
    }
  }
});

test('nombres a ciegas: lo que reconocen sale de lo que dijeron, y la nota lo lleva', () => {
  // cada línea de la lista: el nombre en inglés, en español y su artículo
  const [, lista] = texto('dibujo/fuente/datos/clases.py').match(/CLASES = """([^"]+)"""/);
  const nombres = new Set(
    lista
      .trim()
      .split('\n')
      .map((linea) => linea.split(':')[1]),
  );
  assert.equal(nombres.size, 256);
  // las tres tablas enteras, con su cabecera y sus filas en orden
  const quienes = [
    '| Tanda | De quién | Revisores | Margen | El juez de fotos | Lo que pone de más el juez |',
  ];
  const comparaciones = ['| Tanda | Comparación | Diferencia | Margen |'];
  const enLosMismos = [
    '| La nueva | Se reconocen | sketch-rnn, a un intento | Diferencia | Margen |',
  ];
  for (const tabla of [quienes, comparaciones, enLosMismos])
    tabla.push(tabla[0].replace(/ [^|]+ /g, '---'));
  let revisores = 0;
  for (const [tanda, contada] of Object.entries(cuenta)) {
    revisores += claves[tanda].length;
    assert.equal(contada.revisores, claves[tanda].length);
    const suma = {};
    for (const [r, suyos] of claves[tanda].entries())
      for (const [k, [i, quien]] of suyos.entries()) {
        const [dice] = respuestas[tanda][r][k];
        assert.ok(nombres.has(dice), `«${dice}» no está en la lista`);
        suma[quien] ??= [0, 0];
        suma[quien][0] += dice === cosaDe.get(i);
        suma[quien][1]++;
      }
    // la primera fila de cada tanda lleva su nombre
    const empieza = (n) => `| ${n ? '' : `${TANDA[tanda]} `}| `;
    for (const [n, [quien, x]] of Object.entries(contada.quienes).entries()) {
      assert.deepEqual(suma[quien], [x.aciertos, x.dibujos], `${tanda}: ${quien}`);
      assert.equal(x.reconocen, Math.round((1000 * x.aciertos) / x.dibujos) / 10);
      const [deMas, desde, hasta] = x['el juez pone de más'];
      const fila = [
        tanda === 'otro azar' && quien === 'google' ? LOS_DE_LA_PRUEBA : mayuscula(QUIEN[quien]),
        `${es(x.reconocen)} (${x.aciertos} de ${x.dibujos})`,
        `${es(x.margen[0])} a ${es(x.margen[1])}`,
        es(x.juez),
        `${es(deMas)} (${es(desde)} a ${es(hasta)})`,
      ].join(' | ');
      quienes.push(`${empieza(n)}${fila} |`);
    }
    const diferencias = Object.entries(contada.diferencias);
    for (const [n, [cual, [media, desde, hasta]]] of diferencias.entries()) {
      const [una, otra] = cual.split(' menos ').map((quien) => QUIEN[quien]);
      const fila = `${mayuscula(una)} menos ${otra} | ${es(media, '+')} | ${es(desde)} a ${es(hasta)}`;
      comparaciones.push(`${empieza(n)}${fila} |`);
    }
    const suyos = contada[CONTRA_UN_INTENTO];
    if (suyos) {
      const reconocidos = deUnIntento(new Set(comienzosDe(tanda, 'nueva')));
      assert.deepEqual([suyos.aciertos, suyos.dibujos], reconocidos, tanda);
      const [media, desde, hasta] = suyos.diferencia;
      const fila = [
        TANDA[tanda],
        es(contada.quienes.nueva.reconocen),
        `${es(suyos.reconocen)} (${suyos.aciertos} de ${suyos.dibujos})`,
        es(media, '+'),
        `${es(desde)} a ${es(hasta)}`,
      ];
      enLosMismos.push(`| ${fila.join(' | ')} |`);
    }
  }
  const tablas = nota.match(/(?:^\|.*\n)+/gm).map((t) => t.trim());
  assert.deepEqual(
    tablas.slice(0, 3),
    [quienes, comparaciones, enLosMismos].map((t) => t.join('\n')),
  );
  assert.equal(revisores, 20);
});

test('nombres a ciegas: con un intento empatan, y si las dos eligen entre 48 gana la nuestra', () => {
  const contraGoogle = (tanda) => cuenta[tanda].diferencias['nueva menos google'];
  for (const tanda of ['otro azar', 'un intento']) {
    const [, desde, hasta] = contraGoogle(tanda);
    assert.ok(desde < 0 && hasta > 0, `${tanda} ya no es un empate`);
  }
  // y contra la suya a un intento, en los mismos comienzos, empatan de las dos maneras
  for (const tanda of ['otro azar', 'entre 48']) {
    const [, desde, hasta] = cuenta[tanda][CONTRA_UN_INTENTO].diferencia;
    assert.ok(desde < 0 && hasta > 0, `${tanda} ya no es un empate`);
  }
  // en la de otro azar no terminan los mismos, como dice la nota
  const deLaNueva = new Set(comienzosDe('otro azar', 'nueva'));
  const deGoogle = comienzosDe('otro azar', 'google');
  assert.ok(deGoogle.every((i) => !deLaNueva.has(i)));
  assert.equal(deLaNueva.size + deGoogle.length, comienzos.length);
  assert.ok(contraGoogle('entre 48')[1] > 0);
  // elegir le sirve a la nuestra y a la suya no, en los mismos comienzos
  const { nueva, google } = cuenta['entre 48']['menos con un intento, en los mismos comienzos'];
  assert.deepEqual(
    [google.aciertos, google.dibujos],
    deUnIntento(new Set(comienzosDe('entre 48', 'nueva'))),
  );
  for (const [quien, { diferencia, reconocen }] of [
    ['google', google],
    ['nueva', nueva],
  ]) {
    const [media, ...margen] = diferencia;
    const sube = cuenta['entre 48'].quienes[quien].reconocen;
    const dice = `${es(sube)}: ${es(media, '+')} (${margen.map((x) => es(x)).join(' a ')})`;
    assert.ok(nota.replaceAll(' entre 48:', ':').includes(dice), dice);
    assert.ok(nota.includes(es(reconocen)));
  }
  assert.ok(cuenta['otro azar'].diferencias['nueva menos anterior'][1] > 0);
});

test(
  'nombres a ciegas: los márgenes y lo que dice el juez de fotos salen iguales al contarlos otra vez',
  {
    skip:
      !(hay('python3', '-c', 'import numpy') && hay('cc', '--version')) &&
      'hacen falta numpy y un compilador de C',
  },
  () => {
    const aqui = carpeta();
    // con --juez, el juez vuelve a mirar los de «otro azar»; sin él se copiaría lo que hay guardado
    lanza('python3', ['-B', ruta(`${DE}/programas/cuenta.py`), '--juez'], { cwd: aqui });
    assert.deepEqual(JSON.parse(fs.readFileSync(path.join(aqui, 'cuenta.json'))), cuenta);
    fs.rmSync(aqui, { recursive: true });
  },
);
