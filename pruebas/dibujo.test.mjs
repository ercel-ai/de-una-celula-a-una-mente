// Las cifras de dibujo/datos.js, que son las que enseñan la página y los documentos, contadas otra
// vez desde los registros en bruto. Los programas que lo escriben necesitan ficheros que no caben
// aquí, así que se cuentan aparte.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { datos, hay, lanza, lee, ruta, texto } from './comun.mjs';

const D = datos('dibujo');
const DE = 'dibujo/registros/noche'; // la segunda red
const DE_LA_TERCERA = 'resultados/primer-intento';
const PRUEBA = 'resultados/variedad'; // la de ahora, la cuarta
const json = (f) => JSON.parse(texto(f));
const pct = (n, de) => Math.round((1000 * n) / de) / 10;
const cortes = [0, 1, 2, 3, 4];
// De cada dibujo: número, clase y, en cada corte, el puesto de la respuesta buena, lo que dijo y
// con cuánta seguridad
const respuestas = (f, de = PRUEBA) =>
  [0, 1, 2, 3].flatMap((i) => json(`${de}/examen/${f}${i}.json`));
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
  // y los dos resúmenes, enteros, son los de la página
  for (const resumen of ['descartados', 'rival'])
    igual(D.examen[resumen], json(`${PRUEBA}/examen/${resumen}.json`));
});

test('la que dibuja: lo que se dice del examen de cada red sale de sus respuestas', () => {
  const r = respuestas('ex').sort((a, b) => a[0] - b[0]);
  const tercera = respuestas('ex', DE_LA_TERCERA).sort((a, b) => a[0] - b[0]);
  assert.deepEqual(
    r.map((x) => x.slice(0, 2)),
    tercera.map((x) => x.slice(0, 2)),
  ); // los mismos dibujos
  const conComa = (n) => n.toFixed(1).replace('.', ',');
  const partes = [15, 25, 50, 75, 100];
  const [documento, primera] = ['LEEME.md', 'registros/primera-red/LEEME.md'].map((f) =>
    texto(`dibujo/${f}`),
  );
  const condicion = json(`${PRUEBA}/examen/condicion-5.json`);
  for (const [k, parte] of partes.entries()) {
    const [ahora, antes] = [r, tercera].map((x) => acierta(x, k, 1));
    const tres = acierta(r, k, 3);
    assert.ok(documento.includes(`| ${parte} % | ${conComa(ahora)} % | ${conComa(tres)} % |`));
    assert.ok(primera.includes(` | ${conComa(antes)} % | ${conComa(ahora)} % |\n`), `${parte} %`);
    const { nueva, ahora: laTercera, diferencia } = condicion[`con el ${parte} %`]['a la primera'];
    assert.deepEqual([nueva, laTercera], [ahora, antes]);
    // la condición que se escribió antes de entrenar: no bajar más de un punto en ninguno
    assert.ok(diferencia[0] > -1, `${parte} %: ${diferencia}`);
  }
  // con el dibujo entero, la cuarta acierta menos que la tercera: el margen queda a un lado
  const [baja, desde, hasta] = condicion['con el 100 %']['a la primera'].diferencia;
  assert.ok(desde < 0 && hasta < 0);
  const enPalabras = [-baja, -hasta, -desde].map(conComa);
  assert.ok(
    documento.includes(`${enPalabras[0]} puntos menos (de ${enPalabras[1]} a ${enPalabras[2]})`),
  );
});

const sinJuez = !hay('python3', '-c', 'import numpy')
  ? 'hace falta numpy'
  : !hay('cc', '--version')
    ? 'hace falta un compilador de C'
    : false;
test(
  'la que dibuja: el juez de fotos reconoce lo que se dice de la segunda red, contado otra vez sin PyTorch',
  { skip: sinJuez },
  () => {
    // cada cuenta y cada tanto por ciento, con lo que puede moverse: de un procesador a otro cambia
    // algún dibujo dudoso, y en las cuentas de 64 uno solo ya es punto y medio
    const cuentas = (t) =>
      [...t.matchAll(/(\d+) de 1024|(\d+,\d) %|solo (?:la|releer)[^,\n]*? (\d+)/g)].map((m) =>
        m[2] ? { n: +m[2].replace(',', '.'), tope: 2 } : { n: +(m[1] ?? m[3]), tope: 3 },
      );
    const guardado = texto('dibujo/registros/juez/juez_np.txt').replace(
      /^Los 25600 del examen.*\n/m,
      '',
    );
    const sale = lanza('python3', [ruta('dibujo/fuente/datos/respaldo/juez_np.py')]);
    const ahora = cuentas(sale);
    // y que cada cifra sea de quien dice: sin ellas, el texto es el mismo
    const sinCifras = (t) =>
      t.replace(/\d+ de 1024|\d+,\d %|(solo (?:la|releer)[^,\n]*?) \d+/g, '$1 #');
    assert.equal(sinCifras(sale), sinCifras(guardado));
    for (const [, n, parte] of guardado.matchAll(/(\d+) de 1024, (\d+,\d) %/g))
      assert.equal(parte, ((100 * n) / 1024).toFixed(1).replace('.', ','));
    assert.equal(ahora.length, cuentas(guardado).length);
    cuentas(guardado).forEach(({ n, tope }, i) =>
      assert.ok(Math.abs(n - ahora[i].n) <= tope, `${n} y ${ahora[i].n}`),
    );
    assert.match(guardado, /32 intentos: 918 de 1024, 89,6 %/);
    assert.match(texto('dibujo/registros/ORDENES.md'), /\*\*89,6 % con 32\*\*/);
  },
);

test('la que dibuja: la memoria, el juez de fotos y las notas salen de sus registros', () => {
  const [memoria, nota, bueno, premio, variedad] = D.decisiones;
  // de cada tanda, dibujos por segundo y miles de millones de multiplicaciones por segundo
  const medidas = (fichero) =>
    [
      ...texto(fichero).matchAll(/^(?:con|sin) dibujos\/s ([\d. ]+) mediana .* mediana ([\d.]+)/gm),
    ].map(([, tandas, multiplica]) => [
      tandas
        .split(' ')
        .map(Number)
        .sort((a, b) => a - b)[2],
      +multiplica,
    ]);
  // la tercera red y la segunda, por turnos y en la misma máquina. La página lleva la tercera: con
  // la de ahora no se ha medido el tiempo, solo lo que cuesta cada dibujo
  const [con, sin, segundaCon, segundaSin] = medidas('dibujo/registros/premio/memoria.txt');
  assert.deepEqual([memoria.con, memoria.sin], [Math.round(con[0]), sin[0]]);
  const { multiplicaciones, porDibujo } = memoria;
  assert.deepEqual([multiplicaciones.con, multiplicaciones.sin], [con[1], sin[1]]);
  const dosCifras = (x) => +x.toPrecision(2);
  assert.deepEqual(
    [porDibujo.con, porDibujo.sin],
    [con, sin].map(([dibujos, multiplica]) => dosCifras((1000 * multiplica) / dibujos)),
  );
  const medianas = [Math.round(con[0]), sin[0], Math.round(segundaCon[0]), segundaSin[0]];
  const aparte = json('resultados/segunda-medida.json').dibujo.memoria;
  assert.deepEqual([aparte.con, aparte.sin, aparte.segunda_con, aparte.segunda_sin], medianas);
  const coma = medianas.map((x) => String(x).replace('.', ','));
  const demuestra = texto('docs/QUE-DEMUESTRA.md');
  assert.ok(demuestra.includes(`hace ${coma[0]} dibujos por segundo en un solo núcleo`));
  assert.ok(demuestra.includes(`Sin guardar lo que ya ha leído, ${coma[1]}.`));
  assert.ok(
    demuestra.includes(
      `La segunda red, en la misma máquina, hacía ${coma[2]} y ${coma[3]}: sus dibujos eran más largos.`,
    ),
  );
  // la que se midió la noche de la segunda red, en la máquina de los entrenamientos
  const [nocheCon, nocheSin] = medidas(`${DE}/motor/memoria5.txt`).map(([dibujos]) => dibujos);
  const ordenes = texto('dibujo/registros/ORDENES.md');
  const deLaNoche = [Math.round(nocheCon), String(nocheSin).replace('.', ',')];
  assert.ok(
    ordenes.includes(
      `mediana de ${deLaNoche[0]} dibujos por segundo con ella y ${deLaNoche[1]} sin ella`,
    ),
  );
  assert.ok(
    ordenes.includes(`Los ${deLaNoche[0]} y ${deLaNoche[1]} de más arriba son de la segunda`),
  );
  const intentos = json(`${PRUEBA}/intentos.json`);
  igual(
    nota.filas,
    [1, 4, 16, 32, 48, 64].map((n) => ({ intentos: n, valor: intentos[n][1] })),
  );
  const { reconoce, diferencias } = json(`${PRUEBA}/juez.json`)['las 256 cosas'];
  const deCada100 = (quien) => reconoce[quien][1];
  assert.deepEqual(
    [nota.con, nota.sin, nota.personas],
    ['nueva48', 'nueva1', 'persona'].map(deCada100),
  );
  assert.equal(nota.descubrio.antes, intentos.sola[1]);
  // practicar con premio llevó de la segunda red a la tercera
  const alPracticar = json(`${DE_LA_TERCERA}/juez.json`)['las 256 cosas'];
  assert.deepEqual(
    [premio.con, premio.sin],
    ['nueva1', 'ahora1'].map((quien) => alPracticar.reconoce[quien][1]),
  );
  assert.ok(alPracticar.diferencias['nueva1 menos ahora1'][1] > 5); // la condición escrita antes
  // y hacerlo también por no repetirse, de la tercera a la de ahora
  const { media, recupera } = json(`${PRUEBA}/variedad.json`)['un intento'];
  assert.deepEqual([variedad.con, variedad.sin], [media.nueva, media.ahora]);
  assert.ok(recupera[0] > 50 && media.nueva >= (media.antes + media.ahora) / 2);
  assert.ok(diferencias['nueva48 menos ahora48'][1] > -3);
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
