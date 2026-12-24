// La documentación no puede decir otra cifra que la de los datos.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { avx512, carpeta, datos, hay, lanza, partidas, RAIZ, ruta, texto } from './comun.mjs';

for (const f of ['resultados.mjs', 'figuras.mjs', 'portada.mjs', 'ingles.mjs'])
  test(`docs/ está al día con los datos (${f})`, () => {
    const r = spawnSync('node', [ruta('herramientas', f), '--mira'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  });

test('los enlaces de los documentos llevan a algún sitio', () => {
  const docs = fs.globSync('{*.md,docs/*.md,docs/en/*.md,{entrenamiento,cuerpo,dibujo,decide}/*.md,entrenamiento/examen/*.md,resultados/*/*.md,cuerpo/entrenamiento/{controles/*,libre}/*.md}', { cwd: RAIZ });
  assert.ok(docs.length > 8);
  for (const d of docs)
    for (const [, a] of texto(d).matchAll(/\]\((?!https?:|#|mailto:)([^)#\s]+)/g))
      assert.ok(fs.existsSync(ruta(path.dirname(d), a)), `${d}: ${a} no existe`);
});

const PAREJAS = [
  ['README.md', 'README.en.md'],
  ['docs/QUE-DEMUESTRA.md', 'docs/en/WHAT-IT-SHOWS.md'],
  ['docs/INGENIERIA.md', 'docs/en/ENGINEERING.md'],
  ['docs/LIMITES.md', 'docs/en/LIMITS.md'],
  ['AVISOS.md', 'docs/en/CREDITS.md'],
  ['docs/LO-QUE-SALIO-MAL.md', 'docs/en/WHAT-WENT-WRONG.md'],
  ['docs/REPRODUCIR.md', 'docs/en/REPRODUCE.md'],
  ['docs/COMO-SE-HIZO.md', 'docs/en/HOW-IT-WAS-MADE.md'],
  [['entrenamiento', 'cuerpo', 'dibujo', 'decide'].map((d) => `${d}/FICHA.md`), 'docs/en/MODEL-CARDS.md'],
];
// Las cifras de un texto, sin las de enlaces, código ni nombres de programas, como números y en orden de tamaño
const cifras = (t, ingles) =>
  [...t.replace(/```[\s\S]*?```|`[^`]*`|\]\([^)]*\)|<[^>]*>|^\d+\. |top-1/gm, ' ').matchAll(/\d+(?:[.,]\d+)*/g)]
    .map(([n]) => +(ingles ? n.replace(/,(?=\d{3})/g, '') : n.replace(/\.(?=\d{3})/g, '').replace(',', '.')))
    .sort((a, b) => a - b);
for (const [es, en] of PAREJAS)
  test(`${en} dice las mismas cifras que el texto en español`, () => {
    const t = [es].flat().map((f) => texto(f)).join('\n');
    assert.deepEqual(cifras(texto(en), true), cifras(t));
  });

test('las tablas de los rivales y de la fórmula dicen lo que hay en sus partidas y en sus medidas', () => {
  const es = (x) => x.toFixed(1).replace('.', ',');
  const r = { ...partidas('decide/entrenamiento/medidas/examen'), ...partidas('decide/entrenamiento/medidas/mano'), ...partidas('decide/entrenamiento/medidas/mano06'), ...partidas('resultados/rivales') };
  const caza = ['mano:1200:1:1', 'mano:1200:1:.6', 'valora:pesos.bin:1200', 'mano:1200:1:1:5', 'mano:1200:1:.6:5', 'prefiere:pesos.bin:1200:1:1', 'prefiere:pesos.bin:1200:1:.6', 'valora:pesos.bin:1200:1:1:5', 'valora:pesos.bin:1200:1:.6:5', 's2.bin:1200', 'mano:0:1:.6', 'uno:pesos.bin', 'mano2:1:.6'];
  const filas = [...texto('resultados/rivales/LEEME.md').matchAll(/\| \**(\d+)\** \| ([\d,]+) \|$/gm)].map((m) => `${m[1]} ${m[2]}`);
  assert.deepEqual(filas, caza.map((c) => `${r[c].gana} ${es(r[c].segundos)}`));
  const leeme = texto('cuerpo/entrenamiento/controles/montarse/LEEME.md').replaceAll('*', '');
  for (const [quien, f] of [['La fórmula', 'pata'], ['La red', 'red']]) {
    const m = ['desmontada', 'arrancada'].map((q) => JSON.parse(texto(`cuerpo/entrenamiento/controles/montarse/medidas/${f}-${q}.json`)));
    assert.ok(leeme.includes(`| ${quien} | ${m.map((x) => `${x.bien} de ${x.total} | ${es(x.mediana)} | ${es(x.max)}`).join(' | ')} |`), quien);
  }
});

test('la tabla de cuerpos nuevos de libre/LEEME.md dice lo que hay en sus medidas', () => {
  const [raros, otro, pocas, conAzar, unCentro, tercio] = ['raros', 'otro-sorteo', 'pocas-patas', 'variantes/formula-con-azar', 'variantes/un-centro-la-ve', 'variantes/centros-a-un-tercio'].map((f) => JSON.parse(texto(`cuerpo/entrenamiento/libre/${f}.json`)));
  const t = texto('cuerpo/entrenamiento/libre/LEEME.md');
  const filas = [...t.matchAll(/^\| [^|]+ \| (\d+) \| (\d+) \|$/gm)].map((m) => [+m[1], +m[2]]);
  const deben = [raros.azar, otro.azar, raros.doce, raros.largo, raros.reves, raros.lado, pocas.seis, pocas.cinco, pocas.cuatroPatas, pocas.tresPatas, pocas.dosPatas];
  assert.deepEqual(filas, deben.map((x) => [x.con.bien, x.mano.bien]));
  for (const frase of [
    `en ${conAzar.azar.manoConAzar.bien} de los sorteados, pero solo en ${conAzar.reves.manoConAzar.bien} con una pata del revés y en ${conAzar.lado.manoConAzar.bien} con todas al mismo lado`,
    `con dos centros anda en ${unCentro.dos.con.bien} de 192, y con más, en ${Math.max(...['tres', 'ciempies', 'largo'].map((c) => unCentro[c].con.bien))} como mucho`,
    `de los sorteados andan ${tercio.azar.con.bien} en vez de ${raros.azar.con.bien}`,
    `con cuatro centros, ${tercio.ciempies.con.bien} en vez de ${raros.ciempies.con.bien}, y con seis, ${tercio.largo.con.bien} en vez de ${raros.largo.con.bien}`,
    `llegan a esa velocidad ${pocas.tresPatas.con.rapidos}, pero solo ${pocas.tresPatas.con.dePie} van de pie`,
  ])
    assert.ok(t.includes(frase), frase);

  // Desmontar y volver a montar
  const m = (f) => JSON.parse(texto(`cuerpo/entrenamiento/libre/montaje/${f}.json`));
  const es = (x) => String(x).replace('.', ',');
  const cuadros = [['Ciempiés de doce patas', 'ciempies'], ['El de cinco patas', 'cinco-patas'], ['Una pata arrancada', 'cinco-patas-arrancada']];
  for (const [que, f] of cuadros) {
    const l = [m(f), m(`${f}-con-formula-y-azar`), m(`${f}-con-formula`)];
    assert.ok(l.every((x) => x.bien === 100 && x.total === 100), que);
    const fila = t.split('\n').find((x) => x.startsWith(`| ${que} |`)).replaceAll('**', '');
    assert.equal(fila, `| ${que} | ${l.flatMap((x) => [es(x.mediana), es(x.max)]).join(' | ')} |`);
  }
  const controles = [['Desmontada, con los mensajes cortados', 'cinco-patas-sin-mensajes'], ['Desmontada, con la red de las patas apagada', 'cinco-patas-patas-apagadas'], ['Una pata arrancada, con los mensajes cortados', 'cinco-patas-arrancada-sin-mensajes'], ['Una pata arrancada, con su red apagada', 'cinco-patas-arrancada-pata-apagada'], ['Una pata arrancada, y el cuerpo se va', 'cinco-patas-arrancada-se-va']];
  for (const [que, f] of controles) {
    const fila = t.split('\n').find((x) => x.startsWith(`| ${que} |`));
    assert.deepEqual([...fila.matchAll(/\| (\d+)/g)].map((x) => +x[1]), [m(f).bien, m(`${f}-con-ayuda`).bien], que);
  }
});

test('la que caza: su datos.js sale otra vez, igual, de las partidas guardadas', () => {
  const d = carpeta();
  for (const f of ['datos.py', 'medidas']) fs.cpSync(ruta('decide/entrenamiento', f), path.join(d, f), { recursive: true });
  lanza('python3', ['datos.py'], { cwd: d });
  assert.equal(fs.readFileSync(path.join(d, 'datos.js'), 'utf8'), texto('decide/datos.js'));
});

test('la que anda: su datos.js sale otra vez, igual, de las medidas guardadas', () => {
  const sale = path.join(carpeta(), 'datos.js');
  lanza('python3', ['-B', 'genera_datos.py', sale], { cwd: ruta('cuerpo/entrenamiento') });
  assert.equal(fs.readFileSync(sale, 'utf8'), texto('cuerpo/datos.js'));
});

const sinPython = !avx512 ? 'hace falta AVX-512' : !hay('python3', '-c', 'import numpy, PIL') ? 'hacen falta numpy y Pillow' : false;
test('la que escribe: sus cifras salen otra vez, iguales, de los registros y de los 2.304 casos', { skip: sinPython }, () => {
  const t = path.join(carpeta(), 'e');
  fs.cpSync(ruta('entrenamiento'), t, { recursive: true });
  fs.cpSync(ruta('marca'), path.join(t, '../marca'), { recursive: true });
  for (const x of ['escribe-1', 'escribe-2']) fs.cpSync(ruta('resultados/desde-cero', x, 'examen.json'), path.join(t, '../resultados/desde-cero', x, 'examen.json'));
  const d = path.join(t, 'examen');
  lanza('python3', ['targets.py'], { cwd: t });
  lanza('g++', ['-O3', '-march=native', '-ffast-math', '-fno-finite-math-only', '-fopenmp', '-w', 'examen.cpp', '-o', 'examen'], { cwd: d });
  lanza('python3', ['resume.py', 'casos_con.csv', 'casos_sin.csv', 'otro.json', 'casos_memoria.csv'], { cwd: d });
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(d, 'otro.json'), 'utf8')), JSON.parse(texto('entrenamiento/examen/examen.json')));
  lanza('python3', ['datos_crece.py'], { cwd: d });
  // Se comparan las cifras y los dibujos, no las explicaciones. Los dibujos del paso 2.000 dependen de cómo redondee cada procesador.
  const cifras = (x) => JSON.parse(JSON.stringify(x, (k, v) => (typeof v === 'string' && (k === 'final' || (k !== 'v' && v.length < 2000)) ? undefined : v)));
  const { tercera, ...pagina } = datos('entrenamiento', 'web/datos-crece.js');
  assert.deepEqual(cifras(datos('entrenamiento', path.relative(RAIZ, path.join(d, 'datos.js')))), cifras(pagina));
  const casos = JSON.parse(texto('entrenamiento/examen/examen.json'));
  for (const [red, k] of [['nada', 'sin'], ['memoria', 'memoria'], ['todo', 'con']])
    assert.equal(tercera.filas.find((f) => f.red === red).seReconoce, casos[k].herida_en_100.paso_2000.se_lee_pct);
});

test('el cuaderno de entrenamientos de la obra sale otra vez de los registros', () => {
  const salida = path.join(carpeta(), 'datos.js');
  const r = spawnSync('node', [ruta('herramientas/cuaderno.mjs'), salida], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const sale = (f) => JSON.stringify(datos('cuaderno', f));
  assert.equal(sale(path.relative(RAIZ, salida)), sale('web/datos-cuaderno.js'));
});
