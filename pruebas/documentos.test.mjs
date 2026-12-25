// La documentación no puede decir otra cifra que la de los datos.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { ancla, carpeta, datos, hay, lanza, lee, partidas, RAIZ, ruta, texto } from './comun.mjs';

const AJENO = ['node_modules/**', '.venv/**']; // programas instalados, que no son de aquí

for (const f of ['resultados.mjs', 'figuras.mjs', 'portada.mjs', 'ingles.mjs'])
  test(`docs/ está al día con los datos (${f})`, () => {
    const r = spawnSync('node', [ruta('herramientas', f), '--mira'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  });

test('los enlaces de los documentos llevan a algún sitio', () => {
  const docs = fs.globSync('**/*.md', { cwd: RAIZ, exclude: AJENO });
  assert.ok(docs.length > 40);
  for (const d of docs)
    for (const [, a, sitio] of texto(d).matchAll(
      /\]\((?!https?:|mailto:)([^)#\s]*)#?([^)\s]*)\)/g,
    )) {
      const que = a ? path.join(path.dirname(d), a) : d;
      assert.ok(fs.existsSync(ruta(que)), `${d}: ${a} no existe`);
      if (!sitio || !que.endsWith('.md')) continue;
      const titulos = [...texto(que).matchAll(/^#+ (.*)$/gm)].map(([, t]) => ancla(t));
      assert.ok(titulos.includes(sitio), `${d}: en ${a} no hay ningún título «${sitio}»`);
    }
});

test('los documentos hablan de carpetas que existen', () => {
  const docs = fs.globSync(
    '{*.md,docs/**/*.md,cuerpo/entrenamiento/**/LEEME.md,resultados/**/LEEME.md}',
    { cwd: RAIZ },
  );
  const raices =
    /^(?:web|docs|cuerpo|dibujo|decide|entrenamiento|resultados|herramientas|pruebas)\//;
  for (const d of docs)
    for (const [, p] of texto(d).matchAll(/`([\w./-]+\/)`/g))
      if (raices.test(p)) assert.ok(fs.existsSync(ruta(p)), `${d}: ${p} no existe`);
});

test('los resultados: el resumen es corto y a las tablas no les falta ninguna cifra', () => {
  for (const f of ['docs/RESULTADOS.md', 'docs/en/RESULTS.md']) {
    // las barras de las tablas no son palabras
    const palabras = texto(f).match(/(?<!\S)\S*[\p{L}\p{N}]\S*/gu).length;
    assert.ok(palabras < 900, `${f}: ${palabras} palabras`);
  }
  const hojas = fs.globSync('docs/{,en/}{resultados,results}/*.md', { cwd: RAIZ });
  assert.equal(hojas.length, 10);
  // «| de 2.304 |»: cuántos de cuántos, sin el cuántos
  for (const f of hojas) assert.doesNotMatch(texto(f), /\|\s*(de|of) [\d.,]+ \||undefined|NaN/, f);
});

test('los ficheros y los nombres que cita INGENIERIA están en el código', () => {
  const todos = fs
    .globSync('**/*', { cwd: RAIZ, exclude: AJENO })
    .map((p) => `/${p.split(path.sep).join('/')}`);
  const codigo = todos
    .filter((p) => /\/(entrenamiento|fuente)\/.*\.(cpp|h|c|js|mjs|cjs|py|sh)$/.test(p))
    .map((p) => texto(p.slice(1)))
    .join('\n');
  for (const d of ['docs/INGENIERIA.md', 'docs/en/ENGINEERING.md'])
    for (const [, cita] of texto(d).matchAll(/`([^`\n]+)`/g)) {
      const nombre = cita.replace(/\/$/, '');
      const esta = /[/.]/.test(cita)
        ? todos.some((p) => p.endsWith(`/${nombre}`))
        : cita.split(/::|=/).every((x) => new RegExp(`(?<![\\w-])${x}(?!\\w)`).test(codigo));
      assert.ok(esta, `${d}: no encuentro «${cita}»`);
    }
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
  [
    ['entrenamiento', 'cuerpo', 'dibujo', 'decide'].map((d) => `${d}/FICHA.md`),
    'docs/en/MODEL-CARDS.md',
  ],
];
// Las cifras de un texto, sin las de enlaces, código ni nombres de programas, como números y en
// orden de tamaño
const cifras = (t, ingles) =>
  [
    ...t
      .replace(/```[\s\S]*?```|`[^`]*`|\]\([^)]*\)|<[^>]*>|^\d+\. |top-1/gm, ' ')
      .matchAll(/\d+(?:[.,]\d+)*/g),
  ]
    .map(
      ([n]) =>
        +(ingles ? n.replace(/,(?=\d{3})/g, '') : n.replace(/\.(?=\d{3})/g, '').replace(',', '.')),
    )
    .sort((a, b) => a - b);
for (const [es, en] of PAREJAS)
  test(`${en} dice las mismas cifras que el texto en español`, () => {
    const t = [es]
      .flat()
      .map((f) => texto(f))
      .join('\n');
    assert.deepEqual(cifras(texto(en), true), cifras(t));
  });

test('las tablas de los rivales y de la fórmula dicen lo que hay en sus partidas y en sus medidas', () => {
  const es = (x) => x.toFixed(1).replace('.', ',');
  const conMilDoscientos = (carpeta) =>
    Object.entries(partidas(carpeta)).find(([k]) => k.endsWith(':1200'))[1];
  const r = {
    ...partidas('decide/entrenamiento/medidas/examen'),
    ...partidas('decide/entrenamiento/medidas/mano'),
    ...partidas('decide/entrenamiento/medidas/mano06'),
    ...partidas('resultados/rivales'),
  };
  const caza = [
    'mano:1200:1:1',
    'mano:1200:1:.6',
    'valora:pesos.bin:1200',
    'mano:1200:1:1:5',
    'mano:1200:1:.6:5',
    'prefiere:pesos.bin:1200:1:1',
    'prefiere:pesos.bin:1200:1:.6',
    'valora:pesos.bin:1200:1:1:5',
    'valora:pesos.bin:1200:1:.6:5',
    's2.bin:1200',
    'mano:0:1:.6',
    'uno:pesos.bin',
    'mano2:1:.6',
  ];
  const filas = [
    ...texto('resultados/rivales/LEEME.md').matchAll(/\| \**(\d+)\** \| ([\d,]+) \|$/gm),
  ].map((m) => `${m[1]} ${m[2]}`);
  assert.deepEqual(
    filas,
    caza.map((c) => `${r[c].gana} ${es(r[c].segundos)}`),
  );
  // La que mira qué contestará la presa, en el examen y en otros 30 mundos
  const [examen, otros] = [
    ['decide/entrenamiento/medidas/examen', 'resultados/rivales/mira'],
    ['decide/entrenamiento/medidas/otrosmundos', 'resultados/rivales/otros-mundos'],
  ].map(([red, regla]) => ({ ...partidas(regla), 'la red': conMilDoscientos(red) }));
  assert.deepEqual(
    [
      ...texto('resultados/rivales/LEEME.md').matchAll(/\| \**(\d+)\** \| ([\d,]+) \| (\d+) \|$/gm),
    ].map((m) => m.slice(1).join(' ')),
    ['mano:0:1:.6', 'mira:.3:8:16', 'mira:.6:8:16', 'mira:1:8:16', 'mira:.1:8:256', 'la red'].map(
      (c) => `${examen[c].gana} ${es(examen[c].segundos)} ${otros[c].gana}`,
    ),
  );
  const leeme = texto('cuerpo/entrenamiento/controles/montarse/LEEME.md').replaceAll('*', '');
  for (const [quien, f] of [
    ['La fórmula', 'pata'],
    ['La red', 'red'],
  ]) {
    const m = ['desmontada', 'arrancada'].map((q) =>
      JSON.parse(texto(`cuerpo/entrenamiento/controles/montarse/medidas/${f}-${q}.json`)),
    );
    assert.ok(
      leeme.includes(
        `| ${quien} | ${m.map((x) => `${x.bien} de ${x.total} | ${es(x.mediana)} | ${es(x.max)}`).join(' | ')} |`,
      ),
      quien,
    );
  }
});

test('la tabla de cuerpos nuevos de libre/LEEME.md dice lo que hay en sus medidas', () => {
  const [raros, otro, pocas, control, tercio] = [
    'raros',
    'otro-sorteo',
    'pocas-patas',
    'controles',
    'variantes/centros-a-un-tercio',
  ].map((f) => JSON.parse(texto(`cuerpo/entrenamiento/libre/${f}.json`)));
  const [sinAzar, unCentro, conAzar] = [
    'sin nada de azar en los gestos',
    'solo el primer centro ve la luz',
    'la fórmula, con el mismo azar en los gestos',
  ].map((q) => control[q]);
  assert.ok(sinAzar.diez.bien === 0 && sinAzar.doce.bien === 0);
  const t = texto('cuerpo/entrenamiento/libre/LEEME.md');
  const filas = [...t.matchAll(/^\| [^|]+ \| (\d+) \| (\d+) \|$/gm)].map((m) => [+m[1], +m[2]]);
  const deben = [
    raros.azar,
    otro.azar,
    raros.doce,
    raros.largo,
    raros.reves,
    raros.lado,
    pocas.seis,
    pocas.cinco,
    pocas.cuatroPatas,
    pocas.tresPatas,
    pocas.dosPatas,
  ];
  assert.deepEqual(
    filas,
    deben.map((x) => [x.con.bien, x.mano.bien]),
  );
  for (const frase of [
    `en ${conAzar.azar.bien} de los sorteados, pero solo en ${conAzar.reves.bien} con una pata del revés y en ${conAzar.lado.bien} con todas al mismo lado`,
    `Sin nada de azar anda en ${sinAzar.azar.bien} de los sorteados`,
    `De los ${unCentro.azar.variosCentros[1]} sorteados con más de un centro andan ${unCentro.azar.variosCentros[0]}`,
    `cuerpo a cuerpo, en ${raros.azar.mano.valores.filter((v, i) => v > raros.azar.con.valores[i]).length} de los 192 sorteados`,
    `con dos centros anda en ${unCentro.dos.bien} de 192, y con más, en ${Math.max(...['tres', 'ciempies', 'largo'].map((c) => unCentro[c].bien))} como mucho`,
    `de los sorteados andan ${tercio.azar.con.bien} en vez de ${raros.azar.con.bien}`,
    `con cuatro centros, ${tercio.ciempies.con.bien} en vez de ${raros.ciempies.con.bien}, y con seis, ${tercio.largo.con.bien} en vez de ${raros.largo.con.bien}`,
    `llegan a esa velocidad ${pocas.tresPatas.con.rapidos}, pero solo ${pocas.tresPatas.con.dePie} van de pie`,
  ])
    assert.ok(t.includes(frase), frase);

  // Desmontar y volver a montar
  const m = (f) => JSON.parse(texto(`cuerpo/entrenamiento/libre/montaje/${f}.json`));
  const es = (x) => String(x).replace('.', ',');
  const cuadros = [
    ['Ciempiés de doce patas', 'ciempies'],
    ['El de cinco patas', 'cinco-patas'],
    ['Una pata arrancada', 'cinco-patas-arrancada'],
  ];
  for (const [que, f] of cuadros) {
    const l = [m(f), m(`${f}-con-formula-y-azar`), m(`${f}-con-formula`)];
    assert.ok(
      l.every((x) => x.bien === 100 && x.total === 100),
      que,
    );
    const fila = t
      .split('\n')
      .find((x) => x.startsWith(`| ${que} |`))
      .replaceAll('**', '');
    assert.equal(fila, `| ${que} | ${l.flatMap((x) => [es(x.mediana), es(x.max)]).join(' | ')} |`);
  }
  const r = m('ciempies');
  assert.equal(r.mismoReparto, 100);
  assert.ok(
    t.includes(`en ${r.panzaArriba} de las 100 acaba panza arriba`) &&
      t.includes(`siguen así ${r.panzaMedioMinuto}, y al minuto, ${r.panzaMinuto}.`),
  );
  const controles = [
    ['Desmontada, con los mensajes cortados', 'cinco-patas-sin-mensajes'],
    ['Desmontada, con la red de las patas apagada', 'cinco-patas-patas-apagadas'],
    ['Una pata arrancada, con los mensajes cortados', 'cinco-patas-arrancada-sin-mensajes'],
    ['Una pata arrancada, con su red apagada', 'cinco-patas-arrancada-pata-apagada'],
    ['Una pata arrancada, y el cuerpo se va', 'cinco-patas-arrancada-se-va'],
  ];
  for (const [que, f] of controles) {
    const fila = t.split('\n').find((x) => x.startsWith(`| ${que} |`));
    assert.deepEqual(
      [...fila.matchAll(/\| (\d+)/g)].map((x) => +x[1]),
      [m(f).bien, m(`${f}-con-ayuda`).bien],
      que,
    );
  }
});

test('la que caza: su datos.js sale otra vez de las partidas guardadas', () => {
  const d = carpeta();
  for (const f of ['datos.py', 'medidas'])
    fs.cpSync(ruta('decide/entrenamiento', f), path.join(d, f), { recursive: true });
  lanza('python3', ['datos.py'], { cwd: d });
  const w = {};
  vm.runInNewContext(fs.readFileSync(path.join(d, 'datos.js'), 'utf8'), { window: w });
  // El mundo grande lo añade grande/datosg.py, con su aviso; de eso se ocupa caza-grande.test.mjs
  const { grande, ...resto } = datos('decide');
  resto.limites = resto.limites.filter((l) => !l.startsWith('En el mundo grande'));
  assert.ok(grande);
  assert.deepEqual(JSON.parse(JSON.stringify(w.DATOS.decide)), JSON.parse(JSON.stringify(resto)));
});

test('la que anda: su datos.js sale otra vez, igual, de las medidas guardadas', () => {
  const sale = path.join(carpeta(), 'datos.js');
  lanza('python3', ['-B', 'genera_datos.py', sale], { cwd: ruta('cuerpo/entrenamiento') });
  assert.ok(fs.readFileSync(sale, 'utf8') === texto('cuerpo/datos.js'));
});

/** Si esa cifra es esta con tres decimales. El examen redondea antes a cuatro: de ahí el poco de más. */
const cerca = (dice, x) => Math.abs(dice - x) <= 0.00055;
const sinPython = hay('python3', '-c', 'import numpy') ? false : 'hace falta Python 3 con numpy';
const media = (l) => l.reduce((a, b) => a + b, 0) / l.length;
/** Las filas de un .csv.gz que empieza con un comentario, como objetos. */
const tabla = (f) => {
  const [, cabeza, ...resto] = zlib.gunzipSync(lee(f)).toString().trim().split('\n');
  const campos = cabeza.split(',');
  return resto.map((l) => Object.fromEntries(l.split(',').map((v, i) => [campos[i], v])));
};

test('la que escribe: sus cifras salen otra vez, iguales, de los 2.304 casos guardados', () => {
  const D = datos('entrenamiento', 'web/datos-crece.js');
  // en el orden de D.cuatro
  const redes = ['con_duerme', 'con_despierta', 'sin_duerme', 'sin_despierta'].map((red) => {
    const filas = tabla(`entrenamiento/sueno/oficial/${red}.csv.gz`);
    // brazo A, con una herida en el paso 100; brazo B, sin tocarla
    const en = (brazo, paso) => filas.filter((f) => f.brazo === brazo && +f.paso === paso);
    const recien = tabla(`entrenamiento/sueno/oficial/recien_${red}.csv.gz`);
    return { en, recien };
  });
  const parecido = (filas) => filas.map((f) => +f.parecido);
  const bien = (filas) => parecido(filas).filter((v) => v >= D.examen.umbral).length;
  const seLee = (filas) => filas.filter((f) => f.se_lee_como === f.forma).length;
  // si la herida no se llevó nada de la letra, no hay nada que reponer: lleva un -1
  const repuesto = (filas) => media(filas.map((f) => +f.repuesto).filter((v) => v >= 0));
  redes.forEach(({ en, recien }, i) => {
    const [curada, final] = [en('A', 200), en('A', 2000)];
    // la página da para las cuatro el parecido recién herida de la primera: las otras van de 0,590
    // a 0,598
    const { que, recienHerida, ...dice } = D.cuatro[i];
    const quedo = media(recien.map((f) => +f.base_parecido));
    assert.ok(Math.abs(recienHerida - quedo) < (i ? 0.01 : 0.00055), `${que}: herida, ${quedo}`);
    const medias = {
      parecido200: media(parecido(curada)),
      parecido2000: media(parecido(final)),
      repuesto: repuesto(curada),
      repuesto2000: repuesto(final),
      sinTocar: media(parecido(en('B', 2000))),
      crecida: media(parecido(en('A', 100))),
    };
    for (const [k, v] of Object.entries(medias)) assert.ok(cerca(dice[k], v), `${que}: ${k}, ${v}`);
    const cuantos = { bien2000: bien(final), seLee: seLee(final), casos: final.length };
    assert.deepEqual({ ...dice, ...cuantos }, dice, que);
    assert.deepEqual(Object.keys(dice).sort(), Object.keys({ ...medias, ...cuantos }).sort());
  });
  // cuánto se recupera, con la fórmula de sueno/recupera.py: la ficha y la tabla de sueno/LEEME.md
  const recupera = redes.map(({ en }) => {
    const [antes, herida] = ['parecido', 'base_parecido'].map((k) =>
      media(en('A', 100).map((f) => +f[k])),
    );
    return [200, 2000].map((paso) => {
      const x = (100 * (media(parecido(en('A', paso))) - herida)) / (antes - herida);
      return x.toFixed(1).replace('.', ',').replace('-', '−');
    });
  });
  const tablaSueno = texto('entrenamiento/sueno/LEEME.md');
  for (const [a100, a1900] of recupera)
    assert.ok(tablaSueno.includes(` | ${a100} % | ${a1900} % |`), `${a100} y ${a1900}`);
  const [con, , sin] = recupera;
  for (const frase of [
    `${con[0]} % a los 100 pasos y ${con[1]} % a los 1.900`,
    `va a peor: ${sin[0]} y ${sin[1]} %`,
  ])
    assert.ok(texto('entrenamiento/FICHA.md').includes(frase), frase);
  // caso a caso, forma por forma: la de la página y la que solo practicó crecer, despierta
  for (const [quien, { en }] of [
    ['con', redes[0]],
    ['sin', redes[3]],
  ])
    for (const [cuando, paso] of [
      ['curada', 200],
      ['final', 2000],
    ]) {
      const filas = en('A', paso).sort((a, b) => a.forma - b.forma || a.rep - b.rep);
      const dice = D.casos[quien][cuando];
      const distintos = filas.filter((f, k) => Math.abs(100 * f.parecido - dice[k]) > 0.501).length;
      assert.equal(distintos, 0, `${quien}, ${cuando}`);
    }
  ['con', 'despierta', 'sinDuerme', 'sin'].forEach((nombre, i) => {
    for (const [paso, m, , , llegan] of D.trayectoria[nombre]) {
      const filas = redes[i].en('A', paso);
      assert.ok(cerca(m, media(parecido(filas))) && llegan === bien(filas), `${nombre}, ${paso}`);
    }
  });
  // las tres redes del ensayo, en la vuelta 30.000
  const E = JSON.parse(texto('entrenamiento/examen/examen.json'));
  for (const f of D.tercera.filas) {
    const e = E[{ nada: 'sin', memoria: 'memoria', todo: 'con' }[f.red]];
    assert.deepEqual(
      [f.parecido100, f.parecido2000, f.seReconoce, f.sinTocar2000],
      [
        e.herida_en_100.paso_200.media,
        e.herida_en_100.paso_2000.media,
        e.herida_en_100.paso_2000.se_lee_pct,
        e.sin_herida.paso_2000.media,
      ],
    );
  }
});

test(
  'la que escribe: el examen de la página sale otra vez, igual, de su plantilla y su motor',
  { skip: sinPython },
  () => {
    const d = carpeta();
    lanza('python3', ['-B', ruta('entrenamiento/examen/monta_examen.py'), d]);
    const f = 'escribe-examen.js';
    assert.ok(fs.readFileSync(path.join(d, f), 'utf8') === texto(`web/${f}`));
  },
);

const { nuevos: NUEVOS } = JSON.parse(texto('herramientas/cuaderno.json'));

test('el cuaderno: los 31 entrenamientos que añade el repositorio, y las sumas, salen otra vez', () => {
  // los demás pasan por este programa tal como están: se comprueban en la prueba siguiente
  assert.equal(NUEVOS.length, 31);
  const salida = path.join(carpeta(), 'datos.js');
  const r = spawnSync('node', [ruta('herramientas/cuaderno.mjs'), salida], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const sale = (f) => JSON.stringify(datos('cuaderno', f));
  assert.ok(sale(path.relative(RAIZ, salida)) === sale('web/datos-cuaderno.js'));
});

// Cómo se lee en un registro cada cosa que mide el cuaderno: el valor `y` y el minuto `m`, o el
// segundo `s`. Donde hay un número detrás, el cuaderno lo da de cada 100 y con esos decimales
const CURVAS = [
  [/error al dibujar/, /^\d+ perdida .*(?:semilla|creciendo) (?<y>\S+) .*? (?<m>[\d.]+)m/gm],
  [/velocidad pedida/, / 5:(?<y>\S+) .* min (?<m>[\d.]+)/g, 0],
  [/una pata suelta/, / suelta (?<y>\S+) .* min (?<m>[\d.]+)/g],
  [/aciertos .* mientras practica/, /^(?<m>[\d.]+)m paso .* (?<y>[\d.]+)$/gm, 1],
  [/dibujos aprendidos por segundo/, /^(?<m>[\d.]+)m paso .* (?<y>\d+)\/s fich/gm],
  [/error al decir qué es/, /^(?<m>[\d.]+) min paso .* pérdida (?<y>[\d.]+)/gm],
  // el minuto es el de la siguiente línea que lo lleve; una vuelta sin ella no está en la curva
  [/la red que mira fotos/, /^vuelta .* foto (?<y>[\d.]+)[^]*?\n(?<m>[\d.]+)m paso/gm, 1],
  [/se parecen sus notas/, /^.*propias: corr (?<y>[\d.]+)(?:.* (?<s>\d+)s$)?/gm],
  [/jugadas perfectas/, /^(?<s>\d+)s paso .* NUEVOS .* ellas (?<y>\d+)%/gm],
  [/cuánto falta para la caza/, /^(?<m>[\d.]+)m paso .* v (?<y>[\d.]+)/gm],
  [/mundos grandes/, /^(?<m>[\d.]+)m paso .* 6G (?<y>[\d.]+)/gm, 0],
  [/acaban en caza/, /^(?<m>[\d.]+)m paso .* caza (?<y>[\d.]+)/gm, 1],
];

/** El registro de un entrenamiento: se llama igual y lleva las líneas que cita el cuaderno. */
function registroDe({ ia, id, registro, extracto }) {
  assert.ok(extracto.length && extracto.every(Boolean), `${ia}, ${id}: no cita nada`);
  const carpetas = `${ia === 'crece' ? 'entrenamiento' : ia}/**`;
  const citas = extracto.flatMap((l) => l.split(/ +(?=propias)/)); // a maestro-5 le quita un trozo
  const suyos = fs
    .globSync(`${carpetas}/${path.basename(registro)}`, { cwd: RAIZ })
    .map(texto)
    .filter((t) => citas.every((l) => t.includes(l)));
  assert.equal(suyos.length, 1, `${ia}, ${id}: ${suyos.length} registros llevan lo que cita`);
  const [t] = suyos;
  // en los .txt hay varias cosas, y los que siguen a otro llevan delante el registro de aquel
  return registro.endsWith('.txt')
    ? t.slice(t.indexOf(citas[0]), t.lastIndexOf(citas.at(-1)) + citas.at(-1).length)
    : t.slice(Math.max(0, t.lastIndexOf('sigo desde')));
}

// Los del suelo roto, los de la presa entrenada aparte y los de no repetirse se leen de otra
// manera.
// Cada función devuelve la curva, `x` e `y`, lo que duró y las líneas que cita el cuaderno.

/** Las líneas que cita: la primera, la última y dos de en medio. Si son tres o menos, todas. */
const citadas = (l) =>
  l.length > 3
    ? [l[0], l[Math.floor(l.length / 3)], l[Math.floor((2 * l.length) / 3)], l.at(-1)]
    : l;

/**
 * Del suelo roto: el minuto va en una línea y, más abajo, la dureza de los bloques que cruza. Los que
 * se lanzaron en dos veces tienen dos registros, y el cuaderno nombra el segundo. Cuánto tardó en
 * empezar el segundo no está en ellos: se saca de las horas que da el cuaderno.
 */
function delSueloRoto({ ini, fin, registro, extracto }) {
  const dir = 'cuerpo/entrenamiento/terreno/registros';
  const suyos = fs
    .readdirSync(ruta(dir))
    .map((f) => [f, texto(`${dir}/${f}`)])
    .filter(([f, t]) => f === registro || extracto.some((l) => t.includes(l)))
    .sort(([f]) => (f === registro ? 1 : -1))
    .map(([, t]) => ({
      lineas: [...t.matchAll(/^ *\d+ +[\d.]+M.* min +([\d.]+)$/gm)],
      durezas: [...t.matchAll(/dureza a la que llega: bloques ([\d.]+)/g)],
    }));
  assert.ok(suyos.length === 1 || suyos.length === 2, `${registro}: ${suyos.length} registros`);
  const x = [];
  const y = [];
  let dura = 0;
  for (const [i, { lineas, durezas }] of suyos.entries()) {
    const minutos = lineas.map((l) => +l[1]);
    const empieza = i ? fin - ini - minutos.at(-1) : 0;
    for (const [k, [, dureza]] of durezas.entries()) {
      x.push(empieza + minutos[k]);
      y.push(Math.round(100 * dureza));
    }
    dura += minutos.at(-1);
  }
  return { x, y, dura, extracto: citadas(suyos.flatMap(({ lineas }) => lineas.map(([l]) => l))) };
}

/**
 * De la presa: en cuántas partidas de cada 100 se escapa. Las líneas van de tres en tres, o en los
 * grupos que hagan falta para que no pasen de 38, y no cuentan las primeras 204.800 jugadas: hasta
 * ahí solo pueden haber acabado las partidas en las que la cazan.
 */
function deLaPresa({ registro }) {
  const lineas = [
    ...texto(
      `decide/entrenamiento/grande/presa/registros/${registro.replace('presa/', '')}`,
    ).matchAll(/^([\d.]+)m paso .* jug (\d+)k .*la cazan (\d+)\/(\d+).*$/gm),
  ];
  const filas = lineas.map((l) => l.slice(1).map(Number));
  const cuentan = filas.filter((f, i) => i && filas[i - 1][1] >= 204.8 && f[3]);
  const junta = Math.floor(cuentan.length / 38) + 1;
  const x = [];
  const y = [];
  for (let i = 0; i < cuentan.length; i += junta) {
    const grupo = cuentan.slice(i, i + junta);
    const suma = (k) => grupo.reduce((s, f) => s + f[k], 0);
    x.push(grupo.at(-1)[0]);
    y.push(+(100 - (100 * suma(2)) / suma(3)).toFixed(1));
  }
  return { x, y, dura: filas.at(-1)[0], extracto: citadas(lineas.map(([l]) => l)) };
}

/**
 * De la práctica con premio por no repetirse: cuánto se distinguen los finales de cada vuelta, en el
 * minuto que dice la línea anterior. La primera se hace antes de aprender nada: es el minuto cero.
 */
function deLaVariedad({ registro }) {
  const t = texto(`dibujo/registros/variedad/entrenamiento/${registro}`);
  const lineas = [...t.matchAll(/^(?:([\d.]+)m paso|vuelta .* distintos ([\d.]+)).*$/gm)];
  const x = [];
  const y = [];
  let minuto = 0;
  for (const [, m, distintos] of lineas)
    if (m) minuto = +m;
    else {
      x.push(minuto);
      y.push(+(100 * distintos).toFixed(1));
    }
  const vueltas = lineas.filter(([, m]) => !m).map(([l]) => l);
  const extracto = citadas([...vueltas, t.match(/^FIN VAL.*$/m)[0]]);
  return { x, y, dura: t.match(/fichas en ([\d.]+) s/)[1] / 60, extracto };
}
const APARTE = [
  [/dureza de los bloques/, delSueloRoto, 58],
  [/en cuántas se escapa/, deLaPresa, 4],
  [/cuánto se diferencian entre sí/, deLaVariedad, 4],
];

// De los otros 187, 180 se rehacen enteros. A maestro-5 le falta en el cuaderno la tercera de sus
// cinco medidas. De maestro-6, bicis-1 y bicis-2 no se guardaron los minutos: se comparan solo los
// valores. De ritmo-torch, fotos-2 y grande-0 no se guardó cuándo acabaron: su duración solo se
// acota. La hora a la que empezó cada uno no está en los registros y no se comprueba.
test('el cuaderno: las curvas de los otros 187 entrenamientos son las de sus registros', () => {
  const { entrenamientos } = datos('cuaderno', 'web/datos-cuaderno.js');
  const otros = entrenamientos.filter((e) => !NUEVOS.some((n) => n.ia === e.ia && n.id === e.id));
  assert.equal(otros.length, 187);
  const sinMinutos = [];
  const cuantos = APARTE.map(() => 0);
  for (const e of otros) {
    const cual = `${e.ia}, ${e.id}`;
    const aparte = APARTE.findIndex(([mide]) => mide.test(e.mide));
    if (aparte >= 0) {
      cuantos[aparte]++;
      const { x, y, dura, extracto } = APARTE[aparte][1](e);
      assert.deepEqual([...e.y], y, cual);
      assert.equal(e.x.length, x.length, cual);
      x.forEach((m, i) => assert.ok(Math.abs(m - e.x[i]) < 0.06, `${cual}: ${e.x[i]} y ${m}`));
      assert.ok(Math.abs(e.dura - dura) < 0.06, `${cual}: ${e.dura} y ${dura}`);
      assert.deepEqual([...e.extracto], extracto, cual);
      continue;
    }
    const t = registroDe(e);
    const [, linea, decimales] = CURVAS.find(([mide]) => mide.test(e.mide));
    // las hay repetidas
    const leidas = new Map([...t.matchAll(linea)].map((m) => [m[0], m.groups]));
    const puntos = [...leidas.values()];
    if (e.id === 'maestro-5') puntos.splice(2, 1);
    // si hay más de 40, el cuaderno guarda 40 repartidos
    const salto = Math.max(1, (puntos.length - 1) / 39);
    const curva = puntos.slice(0, 40).map((_, i) => puntos[Math.round(i * salto)]);
    const valor = ({ y }) => (decimales === undefined ? +y : +(100 * y).toFixed(decimales));
    assert.deepEqual([...e.y], curva.map(valor), cual);

    const minutos = curva.map(({ m, s }) => +(m ?? s / 60));
    if (Number.isNaN(minutos[0])) {
      sinMinutos.push(e.id);
      continue;
    }
    assert.equal(e.x.length, minutos.length, cual);
    minutos.forEach((m, i) => assert.ok(Math.abs(m - e.x[i]) < 0.08, `${cual}: ${e.x[i]} y ${m}`));
    const ultima = [...t.matchAll(/^([\d.]+)m paso/gm)].at(-1)?.[1] ?? minutos.at(-1);
    const deMas = e.dura - (t.match(/fichas en ([\d.]+) s/)?.[1] / 60 || ultima);
    // de estos tres no quedó escrito el final: solo que fue después de la última línea
    const sinFinal = ['ritmo-torch', 'fotos-2', 'grande-0'].includes(e.id);
    assert.ok(sinFinal ? deMas > 0 && deMas < 1 : Math.abs(deMas) < 0.06, `${cual}: ${e.dura}`);
  }
  assert.deepEqual(sinMinutos, ['maestro-6', 'bicis-1', 'bicis-2']);
  assert.deepEqual(
    cuantos,
    APARTE.map(([, , n]) => n),
  );
});

test('la que dibuja: lo que LIMITES dice de las seis derivadas sale de las medidas', () => {
  const mide = (red) => {
    const { filas } = JSON.parse(texto(`dibujo/registros/entrenamiento/escalares-${red}.json`));
    const relativo = (quien) => (f) => Math.abs(f[quien] / f.exacta - 1);
    const mediana = (quien) => {
      const v = filas.map(relativo(quien)).sort((a, b) => a - b);
      return (v[v.length / 2 - 1] + v[v.length / 2]) / 2;
    };
    const peor = (quien) =>
      Math.max(...filas.map((f) => Math.abs(f[quien] - f.exacta) / f.empujan));
    const mal = (quien) => filas.filter((f) => relativo(quien)(f) > 0.5);
    return { casos: filas.length, mediana, peor, mal };
  };
  const pone = (x) => String(+x.toFixed(1)).replace('.', ',');
  const comoMucho = (x) => pone(Math.ceil(x * 1000) / 10);
  const [antes, ahora] = [mide('primera'), mide('segunda')];
  const queda = Math.max(...antes.mal('nuestra').map((f) => Math.abs(f.exacta) / f.empujan));
  const t = texto('docs/LIMITES.md');
  for (const frase of [
    `${antes.casos / 6} lotes con la primera red`,
    `mediano es de un ${pone(antes.mediana('nuestra') * 100)} %`,
    `16 bits, de un ${pone(antes.mediana('torch16') * 100)} %`,
    `en ${antes.mal('nuestra').length} de ${antes.casos} casos, y en PyTorch en ${antes.mal('torch16').length};`,
    `queda un ${comoMucho(queda)} % de lo empujado o menos`,
    `más de un ${comoMucho(antes.peor('nuestra'))} %, y PyTorch con 16 bits, un ${comoMucho(antes.peor('torch16'))} %`,
    `en ${ahora.casos / 6} lotes, un ${comoMucho(ahora.peor('nuestra'))} y un ${comoMucho(ahora.peor('torch16'))} %`,
  ])
    assert.ok(t.includes(frase), frase);
});
