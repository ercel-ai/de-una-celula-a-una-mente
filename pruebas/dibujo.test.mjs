// Las cifras de dibujo/datos.js, que son las que enseñan la página y los documentos, contadas otra
// vez desde los registros en bruto. Los programas que lo escriben necesitan ficheros que no caben
// aquí, así que se cuentan aparte.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { datos, hay, lanza, lee, ruta, texto } from './comun.mjs';

const D = datos('dibujo');
const DE = 'dibujo/registros/noche';
const json = (f) => JSON.parse(texto(f));
const pct = (n, de) => Math.round((1000 * n) / de) / 10;
const cortes = [0, 1, 2, 3, 4];
// De cada dibujo: número, clase y, en cada corte, el puesto de la respuesta buena, lo que dijo y
// con cuánta seguridad
const respuestas = (f) => [0, 1, 2, 3].flatMap((i) => json(`${DE}/examen/${f}${i}.json`));
const acierta = (r, k, puestos) => pct(r.filter((x) => x[2 + 3 * k] < puestos).length, r.length);
const igual = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);

test('la que dibuja: los aciertos del examen salen de las respuestas guardadas', () => {
  const r = respuestas('ex');
  assert.equal(r.length, 25600);
  igual(
    D.examen.filas.map((f) => [f.valor, f.tres]),
    cortes.map((k) => [acierta(r, k, 1), acierta(r, k, 3)]),
  );
  for (const [c, [nombre, medio, entero]] of D.examen.clases.entries()) {
    const suyos = r.filter((x) => x[1] === c);
    assert.deepEqual([medio, entero], [acierta(suyos, 2, 1), acierta(suyos, 4, 1)], nombre);
  }
  const d = respuestas('descartados-');
  assert.equal(d.length, D.examen.descartados.casos);
  igual(
    D.examen.descartados.filas.map((f) => [f.valor, f.tres]),
    cortes.map((k) => [acierta(d, k, 1), acierta(d, k, 3)]),
  );
  // los 5.120 que también pasaron por la búsqueda del más parecido
  const mismos = r.filter((x) => x[0] % 100 < 20);
  igual(
    D.examen.rival.filas.map((f) => f.red),
    cortes.map((k) => acierta(mismos, k, 1)),
  );
});

const sinJuez = !hay('python3', '-c', 'import numpy')
  ? 'hace falta numpy'
  : !hay('cc', '--version')
    ? 'hace falta un compilador de C'
    : false;
test(
  'la que dibuja: el juez de fotos reconoce lo que se dice, contado otra vez sin PyTorch',
  { skip: sinJuez },
  () => {
    const cuentas = (t) =>
      [...t.matchAll(/intentos: (\d+) de 1024|: ([\d,]+) %(?: \(|$)/gm)].map((m) =>
        m[1] ? +m[1] : +m[2].replace(',', '.'),
      );
    const guardado = texto('dibujo/registros/juez/juez_np.txt').replace(
      /^Los 25600 del examen.*\n/m,
      '',
    );
    const ahora = cuentas(lanza('python3', [ruta('dibujo/fuente/datos/respaldo/juez_np.py')]));
    assert.equal(ahora.length, cuentas(guardado).length);
    // de un procesador a otro puede cambiar algún dibujo dudoso
    cuentas(guardado).forEach((n, i) =>
      assert.ok(Math.abs(n - ahora[i]) <= 3, `${n} y ${ahora[i]}`),
    );
    for (const f of D.decisiones[1].filas)
      assert.match(guardado, new RegExp(`${f.intentos} intentos`));
    assert.match(guardado, /32 intentos: 918 de 1024, 89,6 %/);
    assert.ok(D.decisiones[1].nota.includes('89,6'));
  },
);

test('la que dibuja: la memoria, el juez de fotos y las notas salen de sus registros', () => {
  const [memoria, nota, bueno] = D.decisiones;
  const mediana = (que) =>
    +texto(`${DE}/motor/memoria5.txt`).match(new RegExp(`${que} dibujos/s.*?mediana ([\\d.]+)`))[1];
  assert.deepEqual([memoria.con, memoria.sin], [Math.round(mediana('con')), mediana('sin')]);
  const juez = json(`${DE}/juez/juez_crudo.json`);
  igual(
    nota.filas,
    juez.filas.map((f) => ({ intentos: f.intentos, valor: f.valor })),
  );
  assert.deepEqual(
    [nota.con, nota.sin, nota.personas],
    [juez.filas.find((f) => f.intentos === 48).valor, juez.filas[0].valor, juez.personas],
  );
  assert.equal(
    nota.descubrio.antes,
    json(`${DE}/juez/sin-mirar.json`).filas.find((f) => f.intentos === 48).valor,
  );
  const [, viejos, nuevos] = texto('resultados/a-ciegas/resultado/resultado.txt').match(
    /todos: .*flojos (\d+)% -> (\d+)%/,
  );
  assert.deepEqual([bueno.con, bueno.sin], [100 - nuevos, 100 - viejos]);
  const es = (n) => n.toLocaleString('es', { useGrouping: 'always' });
  const notas = JSON.parse(zlib.gunzipSync(lee(`${DE}/valoraciones.json.gz`)));
  const finales = [1, 2].map(
    (i) => +texto(`${DE}/entrenamiento/practica-${i}-dibujos.log`).match(/(\d+) dibujos en/)[1],
  );
  for (const n of [notas.length, finales[0] + finales[1]])
    assert.ok(bueno.decision.includes(es(n)), `la decisión no dice ${es(n)}`);
});

test(
  'la que dibuja: la red que pone nota acierta lo mismo que dejó escrito al entrenarse',
  { skip: !hay('python3', '-c', 'import numpy') && 'hace falta numpy' },
  () => {
    const fin = texto(`${DE}/entrenamiento/7-maestro-4.log`).match(/^FIN .*$/m)[0];
    const [, elige, azar, mejor, corr] = fin
      .match(/elige ([\d.]+) \(azar ([\d.]+), mejor ([\d.]+)\) corr ([\d.]+)/)
      .map(Number);
    const sale = lanza('python3', [ruta('dibujo/fuente/noche/puntua.py')]);
    const [cuantos, suya, , alElegir, alAzar, elMejor] = sale.match(/\d+(\.\d+)?/g).map(Number);
    assert.deepEqual([cuantos, alElegir, alAzar, elMejor], [384, elige, azar, mejor]);
    // al entrenar, la cuenta iba con números de 16 bits
    assert.ok(Math.abs(suya - corr) < 0.0025, `${suya} y ${corr}`);
  },
);

test('la que dibuja: los cuatro encargos a los revisores suman las 39.552 notas', () => {
  const de = `${DE}/encargo`;
  const notas = JSON.parse(zlib.gunzipSync(lee(`${DE}/valoraciones.json.gz`)));
  const filas = [...texto(`${de}/LEEME.md`).matchAll(/^\| \d \|.*\| (\d+)[^|]*\| ([\d.]+) \|$/gm)];
  const dibujos = filas.map((f) => +f[2].replace('.', ''));
  assert.equal(filas.length, 4);
  assert.equal(
    dibujos.reduce((a, b) => a + b),
    notas.length,
  );
  for (const [i, fila] of filas.entries()) {
    assert.equal(+fila[1] * 64, dibujos[i], `tanda ${i + 1}`);
    assert.match(texto(`${de}/tanda-${i + 1}.js`), new RegExp(`N=${fila[1]}\\b`));
  }
});
