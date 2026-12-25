// La comparación con sketch-rnn: las cuentas publicadas salen de lo guardado caso a caso, y el juez
// de fotos, en otro programa, ve lo mismo en los dibujos.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { carpeta, hay, lanza, lee, ruta, texto } from './comun.mjs';

const DE = 'resultados/sketch-rnn';
const de = (f) => JSON.parse(texto(`${DE}/${f}.json`));
const suma = (l) => l.reduce((a, b) => a + b, 0);
const decimal = (x) => Math.round(10 * x) / 10;

test('sketch-rnn: lo que reconoce el juez, contado caso a caso', () => {
  const [juez, aciertos] = [de('juez'), de('aciertos')];
  assert.equal(juez.casos, 752);
  for (const [quien, casos] of Object.entries(aciertos)) {
    assert.equal(casos.length, juez.casos);
    const n = suma(casos);
    assert.deepEqual(juez.reconoce[quien], [n, decimal((100 * n) / casos.length)], quien);
  }
  for (const [nombre, [diferencia, desde, hasta]] of Object.entries(juez.diferencias)) {
    const [una, otra] = nombre.split(' menos ').map((q) => suma(aciertos[q]));
    assert.equal(decimal((100 * (una - otra)) / juez.casos), diferencia, nombre);
    assert.ok(desde < diferencia && diferencia < hasta);
  }
});

test('sketch-rnn: los votos a ciegas, contados uno a uno', () => {
  const [votos, revisores] = [de('votos'), de('revisores')];
  for (const grupo of ['1', '48', '48 contra 1']) {
    const parejas = votos.parejas.filter((p) => p.q === grupo);
    const todos = parejas.flatMap((p) => p.votos);
    const contado = revisores[`parejas ${grupo}`];
    assert.equal(parejas.length, contado.parejas);
    assert.deepEqual(
      [1, -1, 0].map((v) => todos.filter((x) => x === v).length),
      [contado.nuestra, contado.suya, contado.igual],
      grupo,
    );
  }
});

test(
  'sketch-rnn: todas las cuentas, con sus márgenes, salen iguales de lo guardado',
  { skip: hay('python3', '-c', 'import numpy') ? false : 'hace falta numpy' },
  () => {
    const d = carpeta();
    lanza('python3', ['-B', ruta(DE, 'programas/cuenta.py')], { cwd: d });
    lanza('python3', ['-B', ruta(DE, 'programas/quien_elige.py')], { cwd: d });
    for (const f of ['juez', 'aciertos', 'revisores', 'votos', 'quien_elige'])
      assert.ok(fs.readFileSync(path.join(d, `${f}.json`)).equals(lee(`${DE}/${f}.json`)), f);
  },
);

test('sketch-rnn: la tabla de quién dibuja y quién elige dice lo que hay caso a caso', () => {
  const { reconoce } = de('quien_elige');
  const casos = JSON.parse(zlib.gunzipSync(lee(`${DE}/quien_elige_casos.json.gz`)));
  const es = (x) => x.toFixed(1).replace('.', ',');
  const filas = texto(`${DE}/LEEME.md`)
    .split('## ¿Dibuja mejor o elige mejor?')[1]
    .match(/^\| (?!-).* \|$/gm)
    .map((f) => f.replaceAll('**', '').split('|'))
    .map((f) => f.map((c) => c.trim().toLowerCase()));
  for (const [manera, redes] of Object.entries(reconoce))
    for (const [red, [n, cien]] of Object.entries(redes)) {
      assert.equal(suma(casos[manera][red].aciertos), n, manera);
      assert.equal(decimal((100 * n) / casos[manera][red].aciertos.length), cien, manera);
      const fila = filas.find((f) => f[1].startsWith(manera));
      assert.equal(fila?.[red === 'nuestra' ? 2 : 3], es(cien), `${manera}, ${red}`);
    }
});

test('sketch-rnn: las redes de Google suman los números que se dicen', () => {
  const redes = Object.values(de('elegidas'));
  const total = suma(redes.map((r) => r.numeros)).toLocaleString('es');
  for (const f of [`${DE}/LEEME.md`, 'docs/resultados/la-que-dibuja.md'])
    assert.ok(texto(f).includes(total), f);
});

const sinJuez = !hay('python3', '-c', 'import numpy')
  ? 'hace falta numpy'
  : !hay('cc', '--version')
    ? 'hace falta un compilador de C'
    : false;
test(
  'sketch-rnn: el juez de fotos, en otro programa, reconoce los mismos dibujos',
  { skip: sinJuez },
  () => {
    const dibujos = JSON.parse(zlib.gunzipSync(lee(`${DE}/terminados.json.gz`)));
    const comprimido = (n) => JSON.parse(zlib.gunzipSync(lee(`${DE}/${n}.json.gz`)));
    const elegidos = comprimido('quien_elige_finales');
    const porLaNuestra =
      comprimido('quien_elige_casos')['la nota y si lo reconoce, como la página'];
    const aciertos = {
      ...de('aciertos'),
      'los suyos, elegidos por la nuestra': porLaNuestra.suya.aciertos,
      'los nuestros, sin abandonar ninguno': porLaNuestra.nuestra.aciertos,
    };
    dibujos.forEach((d, i) => {
      d['los suyos, elegidos por la nuestra'] = elegidos.suya[i];
      d['los nuestros, sin abandonar ninguno'] = elegidos.nuestra[i];
    });
    assert.equal(new Set(dibujos.map((d) => d.f)).size, 94);
    // uno de cada ocho: con todos tarda más de lo que merece
    const muestra = dibujos.map((d, i) => [d, i]).filter(([, i]) => i % 8 === 0);
    const programa = `
import json, sys
sys.path.insert(0, ${JSON.stringify(ruta('dibujo/fuente/datos/respaldo'))})
import juez_np, numpy
print(json.dumps([[int(x) for x in juez_np.reconoce(d, numpy.array(c))] for d, c in json.load(sys.stdin)]))`;
    const quienes = Object.keys(aciertos).filter((q) => dibujos[0][q]);
    const cosas = muestra.map(([d]) => d.c);
    const ahora = JSON.parse(
      lanza('python3', ['-c', programa], {
        input: JSON.stringify(quienes.map((q) => [muestra.map(([d]) => [...d.b, ...d[q]]), cosas])),
        stdio: 'pipe',
      }),
    );
    quienes.forEach((q, k) => {
      const distintos = ahora[k].filter((x, j) => x !== aciertos[q][muestra[j][1]]).length;
      // de un procesador a otro, y con menos decimales, puede cambiar algún dibujo dudoso
      assert.ok(distintos <= 2, `${q}: ${distintos} de ${muestra.length} distintos`);
    });
  },
);

// ---------- la misma pregunta, con la tercera red ----------

const TERCERA = `${DE}/con-la-tercera-red`;
const deLaTercera = (f) => JSON.parse(zlib.gunzipSync(lee(`${TERCERA}/${f}.json.gz`)));
const COMO_LA_PAGINA = 'la nota y si lo reconoce, como la página';

test(
  'sketch-rnn, con la tercera red: las cuentas y los márgenes salen iguales de lo guardado',
  { skip: hay('python3', '-c', 'import numpy') ? false : 'hace falta numpy' },
  () => {
    const d = carpeta();
    lanza('python3', ['-B', ruta(TERCERA, 'dibuja_o_elige.py')], { cwd: d });
    assert.ok(fs.readFileSync(path.join(d, 'cuenta.json')).equals(lee(`${TERCERA}/cuenta.json`)));
  },
);

test('sketch-rnn, con la tercera red: con las notas guardadas se eligen los mismos', () => {
  const [casos, notas] = [deLaTercera('casos'), deLaTercera('notas')];
  const total = ([nota, ve]) => (nota > -8 ? nota + 0.8 * Math.log(ve + 0.05) : nota);
  // cuántos puntos tiene cada uno de los 48 con cada manera. Los que no se miran, ninguno
  const maneras = {
    'el de mejor nota': (finales) => finales.map(([nota]) => nota),
    [COMO_LA_PAGINA]: (finales) => {
      const octava = finales.map(([nota]) => nota).toSorted((a, b) => b - a)[7];
      return finales.map((final) => (final[0] >= octava ? total(final) : -Infinity));
    },
    'el que mejor reconoce': (finales) => finales.map(([, ve]) => ve ?? -1),
  };
  for (const [grupo, { i, elige }] of Object.entries(casos)) {
    assert.equal(i.length, +grupo);
    for (const [manera, puntua] of Object.entries(maneras))
      for (const red of ['nuestra', 'suya'])
        for (const [n, finales] of notas[grupo][red].entries()) {
          // se guardan con cinco decimales: algunos quedan iguales, y vale cualquiera de ellos
          const puntos = puntua(finales);
          const elegido = elige[manera][red].elegidos[n];
          assert.equal(puntos[elegido], Math.max(...puntos), `${grupo}, ${manera}, ${red}: ${n}`);
        }
  }
});

test('sketch-rnn, con la tercera red: la nota dice lo que hay en la cuenta', () => {
  const cuenta = JSON.parse(texto(`${TERCERA}/cuenta.json`));
  const nota = texto(`${TERCERA}/LEEME.md`);
  const es = (x) => x.toFixed(1).replace('.', ',').replace('-', '−');
  const filas = nota
    .match(/^\| (?!-).* \|$/gm)
    .map((f) => f.replaceAll('**', '').split('|'))
    .map((f) => f.slice(1, -1).map((c) => c.trim()));
  const fila = (empieza) => filas.find((f) => f[0].toLowerCase().startsWith(empieza)).slice(1);
  const grupos = [cuenta['752'], cuenta['368']];
  for (const manera of [
    'nadie: uno cualquiera',
    'el más probable: media por punto',
    'el de mejor nota',
    COMO_LA_PAGINA,
    'el que mejor reconoce',
  ]) {
    const debe = grupos.flatMap(({ elige }) => [elige[manera].nuestra, elige[manera].suya]);
    assert.deepEqual(
      fila(manera),
      debe.map(([, cien]) => es(cien)),
      manera,
    );
  }
  assert.deepEqual(
    fila('la página entera'),
    grupos.flatMap(({ reconoce }) => [es(reconoce['la página entera'][1]), '']),
  );
  // la que mandaba: un empate
  const [media, desde, hasta] =
    cuenta['752'].diferencias['los de Google elegidos por la nuestra menos la página entera'];
  assert.ok(desde < 0 && hasta > 0);
  assert.ok(nota.includes(`${es(media)} (${es(desde)} a ${es(hasta)}), un empate`));
});
