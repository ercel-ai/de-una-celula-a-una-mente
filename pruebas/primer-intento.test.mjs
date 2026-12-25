// La prueba que decidió cambiar la red de «La que dibuja»: los comienzos y las redes son los que se
// cerraron, las cuentas publicadas salen de lo guardado caso a caso, y las dos redes vuelven a
// dibujar lo mismo.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { carpeta, hay, lanza, lee, ruta, texto } from './comun.mjs';

const DE = 'resultados/primer-intento';
const PROGRAMAS = `${DE}/programas`;
const RED = { nueva: 'dibujo/pesos.js', ahora: 'dibujo/registros/segunda-red/pesos.js' };
const LAS_256 = 'las 256 cosas';
const LAS_94 = 'las 94 comunes';

const de = (f) => JSON.parse(texto(`${DE}/${f}.json`));
const abierto = (f) => zlib.gunzipSync(lee(`${DE}/${f}.json.gz`));
const comprimido = (f) => JSON.parse(abierto(f));
const huella = (b) => createHash('sha256').update(b).digest('hex');
const suma = (l) => l.reduce((a, b) => a + b, 0);
const media = (l) => suma(l) / l.length;
const decimal = (x) => Math.round(10 * x) / 10;

const sinNumpy = hay('python3', '-c', 'import numpy') ? false : 'hace falta numpy';
const sinJuez = sinNumpy || (hay('cc', '--version') ? false : 'hace falta un compilador de C');

/** Las cosas de una lista de comienzos: el número de cada uno empieza por el de su cosa. */
const cosaDe = (i) => Math.floor(i / 1000);

test('primer intento: los comienzos y las dos redes son los de las reglas y el cierre', () => {
  const [reglas, cierre] = ['PROTOCOLO', 'CIERRE'].map((f) => texto(`${DE}/${f}.md`));
  assert.ok(reglas.includes(huella(abierto('comienzos'))), 'los comienzos');
  const pesos = (carpeta) => huella(lee(`dibujo/${carpeta}/pesos-completos.bin`));
  assert.ok(reglas.includes(pesos('registros/segunda-red')), 'la red de antes');
  assert.ok(cierre.includes(pesos('fuente')), 'la red cerrada, que es la de la página');

  const comienzos = comprimido('comienzos');
  const cuantos = Object.fromEntries(Object.entries(comienzos).map(([g, l]) => [g, l.length]));
  assert.deepEqual(cuantos, { desarrollo: 1024, prueba: 1400, flojas: 120 });
  const numeros = Object.values(comienzos).flatMap((l) => l.map((x) => x.i));
  assert.equal(new Set(numeros).size, numeros.length, 'hay comienzos repetidos');
  const terminados = comprimido('terminados');
  for (const grupo of ['prueba', 'flojas'])
    assert.deepEqual(
      terminados[grupo].map((x) => x.i),
      comienzos[grupo].map((x) => x.i),
      grupo,
    );
});

test('primer intento: lo que reconoce el juez, contado caso a caso', () => {
  const [juez, aciertos] = [de('juez'), de('aciertos')];
  for (const [grupo, cuentas] of Object.entries(juez)) {
    const { i, ...suyos } = aciertos[grupo];
    assert.equal(i.length, cuentas.casos, grupo);
    assert.deepEqual(Object.keys(suyos).sort(), Object.keys(cuentas.reconoce).sort(), grupo);
    for (const [quien, casos] of Object.entries(suyos)) {
      const n = suma(casos);
      const guardado = cuentas.reconoce[quien];
      if (cuentas.diferencias) assert.deepEqual(guardado, [n, decimal(100 * media(casos))], quien);
      else assert.equal(guardado, n, `${grupo}, ${quien}`);
    }
    for (const [nombre, [diferencia, desde, hasta]] of Object.entries(cuentas.diferencias ?? {})) {
      const [una, otra] = nombre.split(' menos ').map((q) => suma(suyos[q]));
      assert.equal(decimal((100 * (una - otra)) / cuentas.casos), diferencia, nombre);
      assert.ok(desde < diferencia && diferencia < hasta, nombre);
    }
  }
  for (const intentos of [1, 48]) {
    const { i, [`nueva${intentos}`]: nueva, [`ahora${intentos}`]: antes } = aciertos[LAS_256];
    const cambio = Array(256).fill(0);
    i.forEach((numero, k) => (cambio[cosaDe(numero)] += nueva[k] - antes[k]));
    const { suben, igual, bajan } = juez[LAS_256][`cosas a ${intentos}`];
    assert.deepEqual(
      [1, 0, -1].map((signo) => cambio.filter((x) => Math.sign(x) === signo).length),
      [suben, igual, bajan],
    );
  }
});

/** Los votos de cada casilla, desde lo que devolvió cada revisor: 1, a la A; -1, a la B. */
function votosDe(clave, respuestas) {
  const votos = clave.map(() => []);
  for (const { h: hojas } of respuestas)
    for (const { h: hoja, filas } of hojas)
      [...filas.join('')].forEach((letra, k) => {
        const casilla = +hoja.slice(1) * 18 + k;
        if (!clave[casilla] || letra === '-') return;
        const aLaA = (letra === 'I') === (clave[casilla].izq === 'A');
        votos[casilla].push(letra === 'E' ? 0 : aLaA ? 1 : -1);
      });
  return votos;
}

test('primer intento: los votos a ciegas, contados uno a uno', () => {
  for (const prueba of ['final', 'flojas', 'desarrollo']) {
    const [clave, respuestas, { cuenta, parejas }] = ['claves', 'respuestas', 'votos'].map((d) =>
      de(`a-ciegas/${d}/${prueba}`),
    );
    const votos = votosDe(clave, respuestas);
    assert.deepEqual(
      parejas.map((p) => p.votos),
      votos,
      prueba,
    );
    for (const grupo of new Set(clave.map((p) => p.q))) {
      const suyos = votos.filter((_, k) => clave[k].q === grupo).flat();
      assert.deepEqual(
        [1, -1, 0].map((v) => suyos.filter((x) => x === v).length),
        [cuenta[grupo].A, cuenta[grupo].B, cuenta[grupo].igual],
        `${prueba}, ${grupo}`,
      );
    }
  }
  const [votos, revisores] = ['votos', 'revisores'].map((f) => de(`contra-google/${f}`));
  for (const grupo of ['1', '48', '48 contra 1']) {
    const parejas = votos.parejas.filter((p) => p.q === grupo);
    const suyos = parejas.flatMap((p) => p.votos);
    const contado = revisores[`parejas ${grupo}`];
    assert.deepEqual(
      [parejas.length, ...[1, -1, 0].map((v) => suyos.filter((x) => x === v).length)],
      [contado.parejas, contado.nuestra, contado.suya, contado.igual],
      grupo,
    );
  }
});

test(
  'primer intento: todas las cuentas, con sus márgenes, salen iguales de lo guardado',
  { skip: sinNumpy },
  () => {
    const d = carpeta();
    const cuenta = (programa, ...a) =>
      lanza('python3', ['-B', ruta(PROGRAMAS, programa), ...a], { cwd: d });
    const igual = (sale, guardado) =>
      assert.ok(fs.readFileSync(path.join(d, sale)).equals(lee(`${DE}/${guardado}`)), guardado);
    cuenta('prueba.py');
    igual('juez.json', 'juez.json');
    cuenta('detalles.py');
    igual('detalles.json', 'detalles.json');
    cuenta('examen.py');
    igual('condicion-5.json', 'examen/condicion-5.json');
    // del resumen de aquel día, solo los aciertos: entre dos cosas que empatan, cuál va delante
    // depende del procesador
    for (const f of ['ex0.json', 'ex1.json', 'ex2.json', 'ex3.json'])
      fs.copyFileSync(ruta(DE, 'examen', f), path.join(d, f));
    const [resumen, guardado] = [
      cuenta('../../../dibujo/fuente/datos/respaldo/junta.py'),
      texto(`${DE}/examen/junta.txt`),
    ].map((salida) => salida.match(/\d+\.\d+/g));
    assert.deepEqual(resumen, guardado, 'examen/junta.txt');
    for (const prueba of ['final', 'flojas', 'desarrollo']) {
      const [clave, respuestas] = ['claves', 'respuestas'].map((c) =>
        ruta(DE, 'a-ciegas', c, `${prueba}.json`),
      );
      cuenta('cuenta.py', clave, respuestas, 'votos.json');
      igual('votos.json', `a-ciegas/votos/${prueba}.json`);
    }
    cuenta('contra_google.py', 'cuenta');
    for (const f of ['contra-google/votos.json', 'contra-google/revisores.json']) igual(f, f);
    // y lo que enseña la página
    cuenta('pantallas.py');
    const datos = (fichero) => {
      const pagina = { window: {} };
      vm.runInNewContext(fichero, pagina);
      return JSON.parse(JSON.stringify(pagina.window.DATOS));
    };
    for (const fichero of ['datos-google.js', 'datos-mejora.js'])
      assert.deepEqual(
        datos(fs.readFileSync(path.join(d, fichero), 'utf8')),
        datos(texto(`web/${fichero}`)),
        fichero,
      );
  },
);

test(
  'primer intento: cuánto se distinguen los que parten de comienzos distintos',
  { skip: sinJuez },
  () => {
    const d = carpeta();
    lanza('python3', ['-B', ruta(PROGRAMAS, 'variedad_distintos.py')], { cwd: d });
    const sale = JSON.parse(fs.readFileSync(path.join(d, 'variedad-distintos.json'), 'utf8'));
    assert.deepEqual(sale, de('variedad-distintos'));
  },
);

test('primer intento: el examen, contado desde las respuestas guardadas', () => {
  const respuestas = (d, f) =>
    [0, 1, 2, 3]
      .flatMap((k) => JSON.parse(texto(`${d}/${f}${k}.json`)))
      .sort((a, b) => a[0] - b[0]);
  const nueva = respuestas(`${DE}/examen`, 'ex');
  const antes = respuestas('dibujo/registros/noche/examen', 'ex');
  assert.deepEqual([nueva.length, antes.length], [25600, 25600]);
  // De cada dibujo: número, cosa y tres cifras por parte; la primera, el puesto de la buena
  const acierta = (r, k, puestos = 1) =>
    decimal((100 * r.filter((x) => x[2 + 3 * k] < puestos).length) / r.length);
  const partes = [15, 25, 50, 75, 100];
  const condicion = de('examen/condicion-5');
  partes.forEach((parte, k) => {
    const { nueva: ahoraSi, ahora, diferencia } = condicion[`con el ${parte} %`]['a la primera'];
    assert.deepEqual([ahoraSi, ahora], [acierta(nueva, k), acierta(antes, k)], `${parte} %`);
    assert.ok(diferencia[1] > -1, 'ha bajado más de un punto');
  });
  // y lo que cuenta la página de los dibujos que el juego no reconoció y de buscar el más parecido
  const descartados = respuestas(`${DE}/examen`, 'descartados-');
  const mismos = nueva.filter((x) => x[0] % 100 < 20); // los 5.120 que pasaron por la búsqueda
  assert.deepEqual(
    de('examen/descartados').filas.map((f) => [f.valor, f.tres]),
    partes.map((_, k) => [acierta(descartados, k), acierta(descartados, k, 3)]),
  );
  assert.deepEqual(
    de('examen/rival').filas.map((f) => f.red),
    partes.map((_, k) => acierta(mismos, k)),
  );
});

// ---------- las tablas ----------

const es = (x, decimales = 1) => x.toFixed(decimales).replace('.', ',').replace('-', '−');
const conSigno = (x) => (x > 0 ? '+' : '') + es(x);
const conMargen = ([x, desde, hasta]) => `${conSigno(x)} (${es(desde)} a ${es(hasta)})`;
const parteConMargen = (parte, [desde, hasta]) => `${es(parte)} % (${es(desde)} a ${es(hasta)})`;

test('primer intento: las tablas del LEEME dicen lo que hay en los datos', () => {
  const leeme = texto(`${DE}/LEEME.md`);
  const dice = (...celdas) => {
    const fila = `| ${celdas.join(' | ')} |`;
    assert.ok(leeme.includes(fila), `falta: ${fila}`);
  };
  // qué es cada columna
  assert.deepEqual([...leeme.matchAll(/^(\|.*\|)\n\|--/gm)].map((m) => m[1]).slice(0, 11), [
    '| | La de antes | La nueva | Diferencia, con su margen | Hacía falta | |',
    '| Lo que ve | La de antes | La nueva | Diferencia, con su margen |',
    '| | A la primera | Eligiendo entre 48 |',
    '| La nueva menos sketch-rnn | Diferencia, con su margen | |',
    '| A ciegas, cuál está mejor terminado | Votos a la nueva | A la suya | Parte de la nueva, con su margen | |',
    '| | Nota media | Flojos, con un 0 o un 1 |',
    '| | A la primera, la de antes | La nueva | Con 48, la de antes | La nueva | Las personas |',
    '| | Distancia media |',
    '| | A la primera | Con 48 |',
    '| | Cosas que suben | Igual | Bajan | Dibujos que gana | Que pierde |',
    '| Entre cuántos elige | 1 | 4 | 16 | 32 | 48 | 64 | 48, solo por la nota |',
  ]);
  const juez = de('juez');
  const [todas, comunes] = [juez[LAS_256], juez[LAS_94]];
  const cien = (cuentas, quien) => es(cuentas.reconoce[quien][1]);

  // las cinco condiciones
  const final = de('a-ciegas/votos/final').cuenta;
  for (const [n, nombre, intentos, limite] of [
    [1, 'A la primera', 1, 5],
    [3, 'Con 48', 48, -3],
  ]) {
    const [una, otra] = [`nueva${intentos}`, `ahora${intentos}`];
    const diferencia = todas.diferencias[`${una} menos ${otra}`];
    assert.ok(diferencia[1] > limite);
    dice(
      `${n}. ${nombre}, juez de fotos, 1.024 dibujos`,
      cien(todas, otra),
      cien(todas, una),
      conMargen(diferencia),
      `más de ${limite > 0 ? '+' : '−'}${Math.abs(limite)}`,
      'pasa',
    );
  }
  for (const [n, nombre, intentos, limite] of [
    [2, 'A la primera', 1, 55],
    [4, 'Con 48', 48, 45],
  ]) {
    const { A, B, igual, parte_A: parte, margen } = final[`nueva${intentos}-ahora${intentos}`];
    assert.ok(margen[0] > limite);
    dice(
      `${n}. ${nombre}, revisores a ciegas, ${A + B + igual} votos`,
      B,
      A,
      parteConMargen(parte, margen),
      `más del ${limite} %`,
      'pasa',
    );
  }
  for (const [parte, cuentas] of Object.entries(de('examen/condicion-5'))) {
    if (parte === 'casos') continue;
    const { nueva, ahora, diferencia } = cuentas['a la primera'];
    const que = parte === 'con el 100 %' ? 'El dibujo entero' : `El ${parte.slice(7)}`;
    dice(que, es(ahora), es(nueva), conMargen(diferencia));
  }

  // contra Google
  for (const [nombre, quien] of [
    ['La nueva', 'nueva'],
    ['sketch-rnn', 'google'],
    ['La de antes', 'ahora'],
  ])
    dice(nombre, cien(comunes, `${quien}1`), cien(comunes, `${quien}48`));
  dice('La persona que lo empezó', `${cien(comunes, 'persona')} |`);
  for (const [nombre, cual] of [
    ['Las dos a la primera', 'nueva1 menos google1'],
    ['Las dos eligiendo entre 48', 'nueva48 menos google48'],
    ['La nueva entre 48, la suya en su mejor modo, a la primera', 'nueva48 menos google1'],
    ['La nueva a la primera, la suya entre 48', 'nueva1 menos google48'],
  ])
    dice(nombre, conMargen(comunes.diferencias[cual]), 'gana la nueva');
  const revisores = de('contra-google/revisores');
  for (const [nombre, cual] of [
    ['Las dos a la primera', '1'],
    ['Las dos eligiendo entre 48', '48'],
    ['La nueva entre 48, la suya a la primera', '48 contra 1'],
  ]) {
    const { parejas, nuestra, suya, parte, margen } = revisores[`parejas ${cual}`];
    dice(
      `${nombre}, ${parejas} parejas`,
      nuestra,
      suya,
      parteConMargen(parte, margen),
      'gana la nueva',
    );
  }
  for (const [nombre, quien] of [
    ['La nueva, a la primera', 'nuestra1'],
    ['La nueva, eligiendo entre 48', 'nuestra48'],
    ['sketch-rnn, a la primera', 'suya1'],
    ['sketch-rnn, eligiendo entre 48', 'suya48'],
    ['La persona que lo empezó', 'persona'],
  ]) {
    const { media: nota, flojos } = revisores.notas[quien];
    dice(nombre, es(nota, 2), `${es(flojos)} %`);
  }

  // las tres flojas, lo que empeora y entre cuántos elige
  for (const cosa of ['bicicleta', 'coche', 'dragón']) {
    const { ahora1, nueva1, ahora48, nueva48, persona } = juez[cosa].reconoce;
    dice(cosa[0].toUpperCase() + cosa.slice(1), ahora1, nueva1, ahora48, nueva48, persona);
  }
  const variedad = de('variedad');
  for (const [nombre, quien] of [
    ['La de antes', 'ahora'],
    ['La nueva', 'nueva'],
    ['16 dibujos de personas de la misma cosa', 'personas'],
  ])
    dice(nombre, es(variedad[quien][0], 3));
  const distintos = de('variedad-distintos');
  dice(
    'La de antes, comienzos distintos',
    ...['ahora1', 'ahora48'].map((q) => es(distintos[q][0], 3)),
  );
  dice(
    'La nueva, comienzos distintos',
    ...['nueva1', 'nueva48'].map((q) => es(distintos[q][0], 3)),
  );
  dice('Las personas que los empezaron', es(distintos.persona[0], 3));
  for (const [nombre, n] of [
    ['A la primera', 1],
    ['Eligiendo entre 48', 48],
  ]) {
    const { suben, igual, bajan } = todas[`cosas a ${n}`];
    const { gana, pierde } = todas[`dibujos a ${n}`];
    dice(nombre, suben, igual, bajan, gana, pierde);
  }
  const intentos = de('intentos');
  for (const [n, parte] of Object.values(intentos)) assert.equal(parte, decimal((100 * n) / 1024));
  assert.equal(intentos[1][0], todas.reconoce.nueva1[0]);
  assert.equal(intentos[48][0], todas.reconoce.nueva48[0]);
  const maneras = ['1', '4', '16', '32', '48', '64', 'sola'];
  dice('De cada 100', ...maneras.map((manera) => es(intentos[manera][1])));

  // lo que va en el texto y no en una tabla
  const cita = (trozo) => assert.ok(leeme.includes(trozo), `falta: ${trozo}`);
  const detalles = de('detalles');
  for (const [n, empieza] of [
    [1, 'A la primera pierden un dibujo de cuatro: '],
    [48, 'Con 48 pierde dos el violín, y uno, '],
  ]) {
    const pierdenUno = Object.entries(detalles['cosas que bajan'][n]).filter(([, x]) => x === -1);
    const nombres = pierdenUno.map(([cosa]) => cosa);
    cita(`${empieza}${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}.`);
  }
  assert.equal(detalles['cosas que bajan'][48].violín, -2);
  const [grandes, pequeñas] = ['grandes', 'pequeñas'].map((cuales) => {
    const { diferencias } = detalles['redes de Google'][cuales];
    return ['nueva1 menos google1', 'nueva48 menos google48'].map((c) => conMargen(diferencias[c]));
  });
  const [aUno, a48] = [' a la primera (', ' con 48 ('].map((cuando, n) =>
    grandes[n].replace(' (', cuando),
  );
  cita(`${aUno} y ${a48}`);
  cita(pequeñas.join(' y '));
  const { 'las 94': suyas, 'las otras 162': otras } = detalles['las 94 y las demás'];
  cita(`${es(suyas.nueva1)} de cada 100 en ellas y ${es(otras.nueva1)} en las otras 162`);
  cita(`${detalles['en las dos tablas']} están también entre los 1.024`);
  const { bicicleta, coche, dragón } = detalles['votos por cosa'];
  const aLaNueva = (cosa) => `${cosa[1][0]} y ${cosa[48][0]}`;
  cita(
    `bicicleta, ${aLaNueva(bicicleta)}; coche, ${aLaNueva(coche)}; dragón, ${aLaNueva(dragón)}.`,
  );

  // el resumen de arriba y lo que se dice al pie de las tablas
  const [conUno, con48] = [1, 48].map((n) => final[`nueva${n}-ahora${n}`]);
  const flojas = de('a-ciegas/votos/flojas').cuenta;
  const enBicis = juez.bicicleta.reconoce;
  for (const trozo of [
    `se le reconocen ${cien(todas, 'nueva1')} de cada 100, y a la de antes, ${cien(todas, 'ahora1')}.`,
    `En ${todas['cosas a 1'].bajan} cosas de las 256 se le reconoce algún dibujo menos a la primera, y en ${todas['cosas a 48'].bajan} con 48.`,
    `${conUno.igual} votos iguales en la segunda y ${con48.igual} en la cuarta`,
    `la persona que los empezó se reconocen ${cien(todas, 'persona')}.`,
    `eligiendo entre 48: ${conMargen(todas.diferencias['nueva1 menos ahora48'])}. Un empate.`,
    `que es la nuestra, se le reconocen ${cien(comunes, 'google62')}.`,
    `a sketch-rnn se le reconocen ${enBicis.google1} a la primera y ${enBicis.google48} con 48`,
    `la nueva ${flojas['flojas a 1'].A} veces a la primera y ${flojas['flojas a 48'].A} con 48`,
    `coinciden el ${es(de('a-ciegas/votos/final').cuenta.coinciden)} % de las veces`,
    `tres, que coinciden el ${es(revisores.coinciden)} %`,
    `| Entre cuántos elige | ${maneras.slice(0, -1).join(' | ')} | 48, solo por la nota |`,
  ])
    cita(trozo);

  // y de la prueba de los nombres
  const nombres = de('nombres-a-ciegas/cuenta');
  const [uno, entre48] = [nombres['un intento'], nombres['entre 48']];
  for (const trozo of [
    `${es(uno.quienes.nueva.reconocen)} de cada 100 de la nueva y ${es(uno.quienes.google.reconocen)} de sketch-rnn: ${conMargen(uno.diferencias['nueva menos google'])}`,
    `Eligiendo entre 48, ${es(entre48.quienes.nueva.reconocen)} y ${es(entre48.quienes.google.reconocen)}`,
  ])
    cita(trozo);
});

// ---------- volver a hacerlo, en una muestra ----------

for (const [nombre, pesos] of Object.entries(RED))
  test(`primer intento: la red ${nombre === 'nueva' ? 'nueva' : 'de antes'} vuelve a dibujar lo mismo, punto por punto`, () => {
    const d = carpeta();
    const guardados = new Map(comprimido('terminados').prueba.map((x) => [x.i, x]));
    const termina = (cadaCuantos, ...solo) => {
      const a = [
        ruta(PROGRAMAS, 'termina.js'),
        ruta(pesos),
        'prueba',
        '0',
        cadaCuantos,
        'sale.json',
      ];
      lanza(process.execPath, [...a, ...solo], { cwd: d });
      return JSON.parse(fs.readFileSync(path.join(d, 'sale.json'), 'utf8'));
    };
    const igual = (hecho, campo, puntos) =>
      assert.deepEqual(puntos, guardados.get(hecho.i)[campo], `${campo}, comienzo ${hecho.i}`);
    // cien con un solo intento y cinco eligiendo entre 48, que tarda mucho más
    for (const hecho of termina('14', 'solo')) {
      igual(hecho, 'b', hecho.b);
      igual(hecho, 'persona', hecho.persona);
      igual(hecho, `${nombre}1`, hecho.n1.p);
    }
    for (const hecho of termina('280')) igual(hecho, `${nombre}48`, hecho.n48.p);
  });

test('primer intento: la red nueva vuelve a contestar lo mismo en el examen', () => {
  const d = carpeta();
  const parte = '7';
  lanza(process.execPath, [ruta('dibujo/fuente/datos/respaldo/examen.js'), parte, '400'], {
    cwd: d,
    env: { ...process.env, PESOS: ruta(RED.nueva) },
  });
  const guardadas = new Map(de(`examen/ex${+parte % 4}`).map((x) => [x[0], x]));
  const ahora = JSON.parse(fs.readFileSync(path.join(d, `ex${parte}.json`), 'utf8'));
  assert.equal(ahora.length, 64);
  for (const x of ahora) assert.deepEqual(x, guardadas.get(x[0]), `dibujo ${x[0]}`);
});

test(
  'primer intento: el juez de fotos, en otro programa, reconoce los mismos dibujos',
  { skip: sinJuez },
  () => {
    const aciertos = de('aciertos');
    const { prueba, flojas } = comprimido('terminados');
    const dibujos = new Map([...prueba, ...flojas].map((x) => [x.i, x]));
    const programa = `
import json, sys
sys.path.insert(0, ${JSON.stringify(ruta('dibujo/fuente/datos/respaldo'))})
import juez_np, numpy
print(json.dumps([[int(x) for x in juez_np.reconoce(d, numpy.array(c))] for d, c in json.load(sys.stdin)]))`;
    // uno de cada ocho: con todos tarda más de lo que merece
    const muestras = [LAS_256, LAS_94].flatMap((grupo) => {
      const { i, ...suyos } = aciertos[grupo];
      const elegidos = i
        .map((numero, k) => [dibujos.get(numero), k])
        .filter(([, k]) => k % 8 === 0);
      const quienes = Object.keys(suyos).filter(
        (quien) => grupo === LAS_256 || quien.startsWith('google'),
      );
      return quienes.map((quien) => ({
        quien,
        antes: elegidos.map(([, k]) => suyos[quien][k]),
        dibujos: elegidos.map(([x]) => [...x.b, ...x[quien]]),
        cosas: elegidos.map(([x]) => x.c),
      }));
    });
    const ahora = JSON.parse(
      lanza('python3', ['-c', programa], {
        input: JSON.stringify(muestras.map((m) => [m.dibujos, m.cosas])),
        stdio: 'pipe',
      }),
    );
    muestras.forEach(({ quien, antes }, m) => {
      const distintos = ahora[m].filter((x, k) => x !== antes[k]).length;
      // de un procesador a otro, y con menos decimales, puede cambiar algún dibujo dudoso
      assert.ok(distintos <= 2, `${quien}: ${distintos} de ${antes.length} distintos`);
    });
  },
);
