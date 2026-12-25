// La prueba que decidió cambiar la tercera red de «La que dibuja» por la cuarta, la que no repite
// el mismo dibujo: los comienzos y las redes son los que se cerraron, las cuentas publicadas salen
// de lo guardado caso a caso, y las tres redes vuelven a dibujar lo mismo.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { carpeta, hay, lanza, lee, ruta, texto } from './comun.mjs';

const DE = 'resultados/variedad';
const PRIMER_INTENTO = 'resultados/primer-intento';
const PROGRAMAS = `${DE}/programas`;
// cómo se llaman las tres en estos ficheros
const RED = {
  nueva: 'dibujo/pesos.js',
  ahora: 'dibujo/registros/tercera-red/pesos.js',
  antes: 'dibujo/registros/segunda-red/pesos.js',
};
const LAS_256 = 'las 256 cosas';
const LAS_94 = 'las 94 comunes';
const CONTRA_GOOGLE = 'contra Google';
const DESARROLLO = 'desarrollo';
const FLOJAS = ['bicicleta', 'coche', 'dragón'];
const PARTES = [15, 25, 50, 75, 100];

const de = (f) => JSON.parse(texto(`${DE}/${f}.json`));
const abierto = (f) => zlib.gunzipSync(lee(`${DE}/${f}.json.gz`));
const comprimido = (f) => JSON.parse(abierto(f));
const huella = (b) => createHash('sha256').update(b).digest('hex');
const suma = (l) => l.reduce((a, b) => a + b, 0);
const media = (l) => suma(l) / l.length;
const decimal = (x) => Math.round(10 * x) / 10;
/** Cuántos hay de cada voto: a favor, en contra e iguales. */
const reparte = (votos) => [1, -1, 0].map((v) => votos.filter((x) => x === v).length);
/** Las cosas de una lista de comienzos: el número de cada uno empieza por el de su cosa. */
const cosaDe = (i) => Math.floor(i / 1000);

const sinNumpy = hay('python3', '-c', 'import numpy') ? false : 'hace falta numpy';
const sinJuez = sinNumpy || (hay('cc', '--version') ? false : 'hace falta un compilador de C');

const comienzos = comprimido('comienzos');
const terminados = comprimido('terminados');

test('variedad: los comienzos y las redes son los de las reglas y el cierre', () => {
  const [reglas, cierre, cierreAnterior] = [
    `${DE}/PROTOCOLO.md`,
    `${DE}/CIERRE.md`,
    `${PRIMER_INTENTO}/CIERRE.md`,
  ].map(texto);
  assert.ok(reglas.includes(huella(abierto('comienzos'))), 'los comienzos');
  const pesos = (donde) => huella(lee(`dibujo/${donde}/pesos-completos.bin`));
  assert.ok(cierre.includes(pesos('fuente')), 'la red cerrada, que es la de la página');
  // la huella que da este cierre para la tercera red no es la de ningún fichero: está en el LEEME
  const deLaTercera = pesos('registros/tercera-red');
  assert.ok(cierreAnterior.includes(deLaTercera), 'la tercera red');
  assert.ok(!cierre.includes(deLaTercera));
  assert.ok(texto(`${DE}/LEEME.md`).includes(`\`${deLaTercera.slice(0, 8)}…\``));

  const cuantos = Object.fromEntries(Object.entries(comienzos).map(([g, l]) => [g, l.length]));
  assert.deepEqual(cuantos, { desarrollo: 1024, prueba: 1400, flojas: 120 });
  const numeros = Object.values(comienzos).flatMap((l) => l.map((x) => x.i));
  assert.equal(new Set(numeros).size, numeros.length, 'hay comienzos repetidos');
  for (const grupo of ['prueba', 'flojas'])
    assert.deepEqual(
      terminados[grupo].map((x) => x.i),
      comienzos[grupo].map((x) => x.i),
      grupo,
    );
  // y no son los de la prueba anterior
  const deAntes = JSON.parse(zlib.gunzipSync(lee(`${PRIMER_INTENTO}/comienzos.json.gz`)));
  const dibujos = new Set(
    Object.values(deAntes).flatMap((l) => l.map((x) => JSON.stringify([x.c, x.d]))),
  );
  for (const x of Object.values(comienzos).flat())
    assert.ok(!dibujos.has(JSON.stringify([x.c, x.d])), `${x.i} ya se había usado`);
});

test('variedad: lo que reconoce el juez, contado caso a caso', () => {
  const [juez, aciertos] = [de('juez'), de('aciertos')];
  for (const grupo of [LAS_256, LAS_94]) {
    const { i, ...suyos } = aciertos[grupo];
    const { casos, reconoce, diferencias } = juez[grupo];
    assert.equal(i.length, casos, grupo);
    assert.deepEqual(Object.keys(suyos).sort(), Object.keys(reconoce).sort(), grupo);
    for (const [quien, lista] of Object.entries(suyos))
      assert.deepEqual(reconoce[quien], [suma(lista), decimal(100 * media(lista))], quien);
    for (const [nombre, [diferencia, desde, hasta]] of Object.entries(diferencias)) {
      const [una, otra] = nombre.split(' menos ').map((q) => suma(suyos[q]));
      assert.equal(decimal((100 * (una - otra)) / casos), diferencia, nombre);
      assert.ok(desde <= diferencia && diferencia <= hasta, nombre);
    }
  }
  for (const cosa of FLOJAS)
    for (const [quien, n] of Object.entries(juez[cosa].reconoce))
      assert.equal(suma(aciertos[cosa][quien]), n, `${cosa}, ${quien}`);
});

/** Lo que dijeron ver en una tanda: por cada quien, de cada comienzo, si acertaron. */
function vistosEn(tanda) {
  const [claves, respuestas] = ['claves', 'respuestas'].map(
    (d) => de(`a-ciegas/${d}/nombres`)[tanda],
  );
  const cosas = new Map(terminados.prueba.map((x) => [x.i, x.es]));
  // en desarrollo, el número de un comienzo es su puesto en la lista
  const seLlama = (i) => (tanda === DESARROLLO ? comienzos.desarrollo[i].es : cosas.get(i));
  const vistos = {};
  assert.equal(claves.length, respuestas.length);
  for (const [r, suyas] of claves.entries()) {
    assert.equal(suyas.length, respuestas[r].length);
    assert.equal(new Set(suyas.map(([i]) => i)).size, suyas.length, 'vio dos veces un comienzo');
    for (const [k, [i, quien]] of suyas.entries()) {
      vistos[quien] ??= new Map();
      assert.ok(!vistos[quien].has(i), `${tanda}: el ${i} de ${quien} se vio dos veces`);
      vistos[quien].set(i, +(respuestas[r][k][0] === seLlama(i)));
    }
  }
  return { revisores: claves.length, vistos };
}

test('variedad: lo que reconocen los revisores sale de lo que dijeron', () => {
  const nombres = de('nombres');
  for (const [tanda, cuenta] of Object.entries(nombres)) {
    const { revisores, vistos } = vistosEn(tanda);
    assert.equal(revisores, cuenta.revisores);
    assert.deepEqual(Object.keys(vistos).sort(), Object.keys(cuenta.quienes).sort());
    for (const [quien, suyos] of Object.entries(vistos)) {
      const { aciertos, dibujos, reconocen } = cuenta.quienes[quien];
      const bien = [...suyos.values()];
      assert.deepEqual([suma(bien), bien.length], [aciertos, dibujos], `${tanda}, ${quien}`);
      assert.equal(reconocen, decimal(100 * media(bien)));
    }
    for (const [nombre, { dibujos, aciertos, diferencia }] of Object.entries(cuenta.diferencias)) {
      const [una, otra] = nombre.split(' menos ').map((quien) => vistos[quien]);
      const comunes = [...una.keys()].filter((i) => otra.has(i));
      const bien = [una, otra].map((x) => suma(comunes.map((i) => x.get(i))));
      assert.deepEqual([comunes.length, ...bien], [dibujos, ...aciertos], `${tanda}, ${nombre}`);
      assert.equal(diferencia[0], decimal((100 * (bien[0] - bien[1])) / comunes.length), nombre);
    }
  }
  // cosa a cosa, a la primera
  const { vistos } = vistosEn(LAS_256);
  const cambio = Array(256).fill(0);
  for (const [i, bien] of vistos.nueva1) cambio[cosaDe(i)] += bien - vistos.ahora1.get(i);
  const { suben, igual, bajan } = nombres[LAS_256]['cosa a cosa'];
  assert.deepEqual(reparte(cambio.map(Math.sign)), [suben, bajan, igual]);
});

test('variedad: los votos a ciegas, contados uno a uno', () => {
  // cuál está mejor terminado, contra las otras dos redes nuestras: 18 parejas por hoja
  const [clave, respuestas, { cuenta }] = ['claves', 'respuestas', 'votos'].map((d) =>
    de(`a-ciegas/${d}/parejas`),
  );
  const votos = clave.map(() => []);
  const vota = (casilla, letra, izquierda) =>
    votos[casilla].push(letra === 'E' ? 0 : (letra === 'I') === (izquierda === 'A') ? 1 : -1);
  for (const { h: hojas } of respuestas)
    for (const { h: hoja, filas } of hojas)
      [...filas.join('')].forEach((letra, k) => {
        const casilla = +hoja.slice(1) * 18 + k;
        if (clave[casilla] && letra !== '-') vota(casilla, letra, clave[casilla].izq);
      });
  for (const grupo of new Set(clave.map((p) => p.q))) {
    const suyos = votos.filter((_, k) => clave[k].q === grupo);
    assert.ok(suyos.every((x) => x.length === 2));
    const { parejas, A, B, igual } = cuenta[grupo];
    assert.deepEqual([suyos.length, ...reparte(suyos.flat())], [parejas, A, B, igual], grupo);
  }

  // en cuál de los dos grupos de doce hay dibujos más distintos
  const [grupos, revisores, contados] = ['claves', 'respuestas', 'votos'].map((d) =>
    de(`a-ciegas/${d}/variedad`),
  );
  votos.splice(0, Infinity, ...grupos.map(() => []));
  for (const { desde, votos: suyos } of revisores)
    [...suyos].forEach((letra, k) => vota(desde - 1 + k, letra, grupos[desde - 1 + k].izq));
  const { nueva, ahora, igual, por_cosa: porCosa } = contados.cuenta;
  assert.ok(votos.every((x) => x.length === 2));
  assert.deepEqual(reparte(votos.flat()), [nueva, ahora, igual]);
  assert.deepEqual(reparte(votos.map((x) => Math.sign(suma(x)))), porCosa);

  // y contra la de Google
  const [guardados, deGoogle] = ['votos', 'revisores'].map((f) => de(`contra-google/${f}`));
  for (const grupo of ['1', '48', '48 contra 1']) {
    const parejas = guardados.parejas.filter((p) => p.q === grupo);
    const { parejas: cuantas, nuestra, suya, igual: iguales } = deGoogle[`parejas ${grupo}`];
    const suyos = parejas.flatMap((p) => p.votos);
    assert.deepEqual([parejas.length, ...reparte(suyos)], [cuantas, nuestra, suya, iguales], grupo);
  }
});

test(
  'variedad: todas las cuentas, con sus márgenes, salen iguales de lo guardado',
  { skip: sinNumpy },
  () => {
    const d = carpeta();
    const cuenta = (programa, ...a) =>
      lanza('python3', ['-B', ruta(programa), ...a], {
        cwd: d,
        env: { ...process.env, DATOS: ruta(DE) }, // para los de primer-intento
      });
    const igual = (sale, guardado = sale) =>
      assert.ok(fs.readFileSync(path.join(d, sale)).equals(lee(`${DE}/${guardado}`)), guardado);
    cuenta(`${PROGRAMAS}/juzga.py`);
    igual('juez.json');
    cuenta(`${PROGRAMAS}/cuenta_nombres.py`);
    igual('nombres.json');
    cuenta(`${PROGRAMAS}/grupos.py`, 'cuenta');
    igual('grupos-votos.json', 'a-ciegas/votos/variedad.json');
    cuenta(
      `${PRIMER_INTENTO}/programas/cuenta.py`,
      ...['claves', 'respuestas'].map((x) => ruta(DE, 'a-ciegas', x, 'parejas.json')),
      'parejas.json',
    );
    igual('parejas.json', 'a-ciegas/votos/parejas.json');
    cuenta(`${PRIMER_INTENTO}/programas/contra_google.py`, 'cuenta');
    for (const f of ['contra-google/votos.json', 'contra-google/revisores.json']) igual(f);
    cuenta(`${PRIMER_INTENTO}/programas/examen.py`, ruta(PRIMER_INTENTO, 'examen'));
    igual('condicion-5.json', 'examen/condicion-5.json');
    // y lo que enseña la página
    cuenta(`${PROGRAMAS}/pantallas.py`);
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

test('variedad: la distancia entre los dibujos, medida otra vez', { skip: sinJuez }, () => {
  const d = carpeta();
  const env = { ...process.env, DATOS: ruta(DE) };
  for (const [programa, sale] of [
    [`${PROGRAMAS}/distancias.py`, 'variedad'],
    [`${PRIMER_INTENTO}/programas/variedad_distintos.py`, 'variedad-distintos'],
  ]) {
    lanza('python3', ['-B', ruta(programa)], { cwd: d, env });
    assert.deepEqual(
      JSON.parse(fs.readFileSync(path.join(d, `${sale}.json`), 'utf8')),
      de(sale),
      sale,
    );
  }
});

test('variedad: el examen, contado desde las respuestas guardadas', () => {
  const respuestas = (donde, f) =>
    [0, 1, 2, 3]
      .flatMap((k) => JSON.parse(texto(`${donde}/examen/${f}${k}.json`)))
      .sort((a, b) => a[0] - b[0]);
  const [nueva, ahora] = [DE, PRIMER_INTENTO].map((donde) => respuestas(donde, 'ex'));
  assert.deepEqual([nueva.length, ahora.length], [25600, 25600]);
  // De cada dibujo: número, cosa y tres cifras por parte; la primera, el puesto de la buena
  const acierta = (r, k, puestos = 1) =>
    decimal((100 * r.filter((x) => x[2 + 3 * k] < puestos).length) / r.length);
  const condicion = de('examen/condicion-5');
  PARTES.forEach((parte, k) => {
    const cuenta = condicion[`con el ${parte} %`]['a la primera'];
    assert.deepEqual([cuenta.nueva, cuenta.ahora], [acierta(nueva, k), acierta(ahora, k)]);
    assert.ok(cuenta.diferencia[0] >= -1, 'ha bajado más de un punto');
  });
  // y lo que cuenta la página de los dibujos que el juego no reconoció y de buscar el más parecido
  const descartados = respuestas(DE, 'descartados-');
  const mismos = nueva.filter((x) => x[0] % 100 < 20); // los 5.120 que pasaron por la búsqueda
  assert.deepEqual(
    de('examen/descartados').filas.map((f) => [f.valor, f.tres]),
    PARTES.map((_, k) => [acierta(descartados, k), acierta(descartados, k, 3)]),
  );
  assert.deepEqual(
    de('examen/rival').filas.map((f) => f.red),
    PARTES.map((_, k) => acierta(mismos, k)),
  );
});

// ---------- lo que dice el LEEME ----------

const es = (x, decimales = 1) => x.toFixed(decimales).replace('.', ',').replace('-', '−');
const conSigno = (x, decimales) => (x > 0 ? '+' : '') + es(x, decimales);
const conMargen = ([x, desde, hasta], decimales = 1) =>
  `${conSigno(x, decimales)} (${es(desde, decimales)} a ${es(hasta, decimales)})`;
const sinSigno = (cuenta) => conMargen(cuenta).replace(/^\+/, '');
const parteConMargen = (parte, [desde, hasta]) => `${es(parte)} % (${es(desde)} a ${es(hasta)})`;
const quienGana = ([, desde, hasta], una, otra, medio = 0) =>
  desde > medio ? `gana ${una}` : hasta < medio ? `gana ${otra}` : 'empate';

const leeme = texto(`${DE}/LEEME.md`);
const dice = (...celdas) => {
  const fila = `| ${celdas.join(' | ')} |`;
  assert.ok(leeme.includes(fila), `falta: ${fila}`);
};
const cita = (trozo) => assert.ok(leeme.includes(trozo), `falta: ${trozo}`);

test('variedad: las cinco condiciones y la variedad del LEEME son las de los datos', () => {
  const variedad = de('variedad');
  const [aUno, a48] = [variedad['un intento'], variedad['entre 48']];
  const {
    nueva,
    ahora,
    igual,
    parte_nueva: parte,
    margen,
    por_cosa,
  } = de('a-ciegas/votos/variedad').cuenta;
  const [juez, nombres] = [de('juez')[LAS_256], de('nombres')[LAS_256]];

  // la mitad de lo que se había perdido
  const limite = aUno.media.ahora + (aUno.media.antes - aUno.media.ahora) / 2;
  assert.equal(es(limite, 3), '0,416');
  assert.ok(aUno.media.nueva >= limite && margen[0] > 60);
  dice(
    '1. Variedad, 16 intentos en cada una de las 256 cosas',
    ...['antes', 'ahora', 'nueva'].map((q) => es(aUno.media[q], 3)),
    '0,416 o más',
    'pasa',
  );
  cita(
    `| 2. Cuál de los dos grupos de doce varía más, ${nueva + ahora} votos a ciegas | | ${ahora} | ${nueva}, el ${parteConMargen(parte, margen)} | más del 60 % | pasa |`,
  );
  assert.equal(igual, 1);
  cita('hubo además un voto igual');
  const aLaPrimera = nombres.diferencias['nueva1 menos ahora1'].diferencia;
  assert.ok(aLaPrimera[1] > -5);
  dice(
    '3. A la primera, revisores que dicen qué ven, 1.024 dibujos',
    ...['antes1', 'ahora1'].map((q) => es(nombres.quienes[q].reconocen)),
    `${es(nombres.quienes.nueva1.reconocen)}, ${conMargen(aLaPrimera)}`,
    'más de −5',
    'pasa',
  );
  const con48 = juez.diferencias['nueva48 menos ahora48'];
  assert.ok(con48[1] > -3);
  cita(
    `| 4. Con 48, juez de fotos, 1.024 dibujos | | ${es(juez.reconoce.ahora48[1])} | ${es(juez.reconoce.nueva48[1])}, ${conMargen(con48)} | más de −3 | pasa |`,
  );
  for (const parteVista of PARTES) {
    const cuenta = de('examen/condicion-5')[`con el ${parteVista} %`]['a la primera'];
    const que = parteVista === 100 ? 'El dibujo entero' : `El ${parteVista} %`;
    dice(que, es(cuenta.ahora), es(cuenta.nueva), conMargen(cuenta.diferencia));
  }

  for (const [nombre, x] of [
    ['Un intento, 16 finales', aUno],
    ['Entre 48, 8 finales', a48],
  ]) {
    const [cien, desde, hasta] = x.recupera;
    dice(
      nombre,
      ...['antes', 'ahora', 'nueva'].map((q) => es(x.media[q], 3)),
      conMargen(x.diferencia, 3),
      `${cien} % (${desde} a ${hasta})`,
      x.cosas_que.suben,
      x.cosas_que.bajan,
    );
    // las medias salen de las distancias de cada cosa
    const deCadaCosa = Object.values(x.cosas);
    ['antes', 'ahora', 'nueva'].forEach((q, k) =>
      assert.ok(
        Math.abs(media(deCadaCosa.map((c) => c[k])) - x.media[q]) < 0.0006,
        `${nombre}, ${q}`,
      ),
    );
    assert.equal(deCadaCosa.filter((c) => c[2] > c[0]).length, x.mas_que_antes);
  }
  cita(`**${aUno.mas_que_antes} de las 256 cosas varían más que con la segunda red**`);
  cita(`Con 48, ${a48.mas_que_antes}.`);
  for (const cosa of ['bicicleta', 'coche', 'dragón', 'casa', 'cara'])
    dice(
      cosa[0].toUpperCase() + cosa.slice(1),
      ...[aUno, a48].flatMap((x) => x.cosas[cosa].map((distancia) => es(distancia, 2))),
    );
  const porOrden = (puntua) =>
    Object.entries(aUno.cosas).toSorted(([, a], [, b]) => puntua(a) - puntua(b));
  const menos = porOrden((x) => x[2]).slice(0, 4);
  cita(
    `${menos
      .slice(0, 3)
      .map(([cosa, x]) => `${cosa}, ${es(x[2], 2)}`)
      .join('; ')}, y`,
  );
  cita(`y ${menos[3][0]}, ${es(menos[3][1][2], 2)}.`);
  const pierden = porOrden((x) => x[2] - x[1])
    .slice(0, 3)
    .map(([cosa, x]) => `${cosa}, de ${es(x[1], 2)} a ${es(x[2], 2)}`);
  cita(`${pierden.slice(0, 2).join('; ')}, y ${pierden[2]}.`);
  cita(`están a ${es(variedad.personas[0], 3)}.`);
  const distintos = de('variedad-distintos');
  cita(
    `son ${es(distintos.persona[0], 3)} las personas, ${es(distintos.ahora1[0], 3)} la tercera y ${es(distintos.nueva1[0], 3)} la cuarta`,
  );
  cita(
    `Eligen la cuarta en ${por_cosa[0]} cosas, la tercera en ${por_cosa[1]}, y en ${por_cosa[2]} no se deciden.`,
  );
});

test('variedad: lo que se entiende y lo que cuesta, en el LEEME, son los de los datos', () => {
  const [{ [LAS_256]: juez, ...deFlojas }, { [LAS_256]: nombres, [DESARROLLO]: desarrollo }] = [
    de('juez'),
    de('nombres'),
  ];
  const visto = (q) => {
    const { reconocen, aciertos, dibujos } = nombres.quienes[q];
    return `${es(reconocen)} (${aciertos} de ${dibujos.toLocaleString('es', { useGrouping: 'always' })})`;
  };
  dice('La segunda', visto('antes1'), 'sin medir');
  dice('La tercera', visto('ahora1'), visto('ahora48'));
  dice('La cuarta', visto('nueva1'), visto('nueva48'));
  for (const [nombre, cual, una, otra] of [
    ['La cuarta menos la tercera, a la primera', 'nueva1 menos ahora1', 'la cuarta', 'la tercera'],
    ['La cuarta menos la tercera, entre 48', 'nueva48 menos ahora48', 'la cuarta', 'la tercera'],
    ['La cuarta menos la segunda, a la primera', 'nueva1 menos antes1', 'la cuarta', 'la segunda'],
    ['La cuarta, entre 48 menos a la primera', 'nueva48 menos nueva1', 'elegir', 'no elegir'],
    ['La tercera, entre 48 menos a la primera', 'ahora48 menos ahora1', 'elegir', 'no elegir'],
  ]) {
    const { diferencia } = nombres.diferencias[cual];
    dice(nombre, conMargen(diferencia), quienGana(diferencia, una, otra));
  }
  const { reconoce } = juez;
  const cien = (quien) => es(reconoce[quien][1]);
  cita(
    `${cien('antes1')}, ${cien('ahora1')} y ${cien('nueva1')} a la primera, y ${cien('ahora48')} y ${cien('nueva48')} con 48`,
  );
  cita(`${conMargen(juez.diferencias['nueva1 menos ahora1'])} a la primera sobre la tercera`);
  const { suben, igual, bajan, pierden, ganan } = nombres['cosa a cosa'];
  cita(`${suben} suben, ${igual} quedan igual y ${bajan} bajan`);
  assert.deepEqual(Object.entries(pierden)[0], ['batería', -4]);
  const nombra = (l) => `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`;
  cita(`batería, de 4 a 0, y ${nombra(Object.keys(pierden).slice(1))}.`);
  const deTres = Object.keys(ganan).filter((cosa) => ganan[cosa] === 3);
  cita(`Los ganan ${deTres.join(' y ')}, de 0 a 3, y ${nombra(Object.keys(ganan).slice(2))}.`);
  const enFlojas = (quien) => nombra(FLOJAS.map((cosa) => deFlojas[cosa].reconoce[quien]));
  cita(`el juez de fotos reconoce ${enFlojas('nueva1')}. De la tercera, ${enFlojas('ahora1')},`);
  cita(`y de la segunda, ${enFlojas('antes1')}.`);

  const intentos = de('intentos');
  for (const [n, parte] of Object.values(intentos)) assert.equal(parte, decimal((100 * n) / 1024));
  assert.deepEqual([intentos[1], intentos[48]], [reconoce.nueva1, reconoce.nueva48]);
  const maneras = ['1', '4', '16', '32', '48', '64', 'sola'];
  cita(`| Entre cuántos elige | ${maneras.slice(0, -1).join(' | ')} | 48, solo por la nota |`);
  dice('De cada 100', ...maneras.map((manera) => es(intentos[manera][1])));

  const { cuenta } = de('a-ciegas/votos/parejas');
  for (const [nombre, cual, otra] of [
    ['A la primera, contra la tercera', 'nueva1-ahora1', 'la tercera'],
    ['Entre 48, contra la tercera', 'nueva48-ahora48', 'la tercera'],
    ['A la primera, contra la segunda', 'nueva1-antes1', 'la segunda'],
    ['Entre 48, contra la segunda', 'nueva48-antes48', 'la segunda'],
  ]) {
    const { A, B, parte_A: parte, margen } = cuenta[cual];
    const gana = quienGana([parte, ...margen], 'la cuarta', otra, 50);
    dice(nombre, A, B, parteConMargen(parte, margen), gana);
  }
  cita(
    `los revisores prefieren la tercera, ${cuenta['nueva1-ahora1'].B} votos a ${cuenta['nueva1-ahora1'].A}`,
  );
  const { coinciden } = de('contra-google/revisores');
  cita(
    `coinciden el ${es(cuenta.coinciden)} % de las veces contra nuestras otras redes, y el ${es(coinciden)} %`,
  );
  const { nueva, ahora } = desarrollo.quienes;
  cita(
    `${es(nueva.reconocen)} y ${es(ahora.reconocen)} de la tercera, ${conMargen(desarrollo.diferencias['nueva menos ahora'].diferencia)}`,
  );
});

test('variedad: lo de sketch-rnn, en el LEEME, es lo de los datos', () => {
  const nombres = de('nombres')[CONTRA_GOOGLE];
  const [LA_NUESTRA, LA_SUYA] = ['la nuestra', 'la suya'];
  for (const [nombre, cual] of [
    ['Un intento cada una', 'nueva1 menos google1'],
    ['Entre 48, cada una con su nota', 'nueva48 menos google48'],
    ['Entre 48, la nuestra elige en las dos', 'nuestros48 menos suyos48'],
    ['La nuestra entre 48, la suya con un intento, su mejor modo', 'nueva48 menos google1'],
    ['La segunda red, un intento cada una', 'antes1 menos google1'],
  ]) {
    const { dibujos, reconocen, diferencia } = nombres.diferencias[cual];
    dice(
      nombre,
      dibujos,
      ...reconocen.map((x) => es(x)),
      conMargen(diferencia),
      quienGana(diferencia, LA_NUESTRA, LA_SUYA),
    );
  }
  // «Gana por elegir mejor»: con un intento empatan, y con el mismo elector también
  for (const cual of ['nueva1 menos google1', 'nuestros48 menos suyos48'])
    assert.equal(quienGana(nombres.diferencias[cual].diferencia), 'empate', cual);
  const { persona } = nombres.quienes;
  cita(`se reconocen ${es(persona.reconocen)} (${persona.aciertos} de ${persona.dibujos})`);
  const { reconoce, diferencias } = de('juez')[LAS_94];
  for (const [nombre, una, otra] of [
    ['Un intento cada una', 'nueva1', 'google1'],
    ['Entre 48, cada una con su nota', 'nueva48', 'google48'],
    ['Entre 48, la nuestra elige en las dos', 'nuestros48', 'suyos48'],
  ])
    dice(
      nombre,
      ...[una, otra].map((q) => es(reconoce[q][1])),
      conMargen(diferencias[`${una} menos ${otra}`]),
    );
  const revisores = de('contra-google/revisores');
  for (const [nombre, cual] of [
    ['Un intento cada una', '1'],
    ['Entre 48, cada una con su nota', '48'],
    ['La nuestra entre 48, la suya con un intento', '48 contra 1'],
  ]) {
    const { parejas, nuestra, suya, parte, margen } = revisores[`parejas ${cual}`];
    dice(`${nombre}, ${parejas} parejas`, nuestra, suya, parteConMargen(parte, margen));
  }
  for (const [nombre, quien] of [
    ['La nuestra, un intento', 'nuestra1'],
    ['La nuestra, eligiendo entre 48', 'nuestra48'],
    ['sketch-rnn, un intento', 'suya1'],
    ['sketch-rnn, eligiendo entre 48', 'suya48'],
    ['La persona que lo empezó', 'persona'],
  ]) {
    const { media: nota, flojos } = revisores.notas[quien];
    dice(nombre, es(nota, 2), `${es(flojos)} %`);
  }
  // lo que elige cada una, y lo que pone de más el juez
  const { 'suyos48 menos google48': porLaNuestra, 'google48 menos google1': porElla } =
    nombres.diferencias;
  const [conLaNuestra, conLaSuya] = porLaNuestra.reconocen.map((x) => es(x));
  cita(
    `${conLaNuestra} en vez de ${conLaSuya}, que son ${sinSigno(porLaNuestra.diferencia)}`.replace(
      ' (',
      ' más (',
    ),
  );
  cita(
    `${es(porElla.reconocen[0])} entre 48 y ${es(porElla.reconocen[1])} con un intento, ${conMargen(porElla.diferencia)}, un empate`,
  );
  const deMas = (quien) => es(nombres.quienes[quien]['el juez pone de más'][0]);
  assert.equal(deMas('google1'), deMas('google48'));
  cita(
    `le pone ${deMas('nueva1')} puntos más que ellos con un intento y ${deMas('nueva48')} con 48, y a la de Google, ${deMas('google1')} las dos veces`,
  );
  const favor = nombres['a favor de la nuestra, el juez']['nuestros48 menos suyos48'];
  cita(
    `${deMas('nuestros48')} y ${deMas('suyos48')}: son ${es(favor[0])} a favor (${es(favor[1])} a ${es(favor[2])}), y la ventaja que ve es de ${es(diferencias['nuestros48 menos suyos48'][0])}`,
  );
  const { 'los que había visto': vistos, 'los demás': demas } = nombres['sketch-rnn, un intento'];
  cita(`Al menos ${vistos[1]} de los ${vistos[1] + demas[1]} dibujos`);
  cita(`le reconocen ${es(vistos[2])} de cada 100 de esos y ${es(demas[2])} de los demás`);
  const enLasDos = comienzos.prueba.filter((x) => x.f && x.n < 4).length;
  cita(`${enLasDos} de los 752 contra Google están también entre los 1.024`);
});

// ---------- volver a hacerlo, en una muestra ----------

const guardados = new Map(terminados.prueba.map((x) => [x.i, x]));

for (const [nombre, pesos] of Object.entries(RED))
  test(`variedad: la red «${nombre}» vuelve a dibujar lo mismo, punto por punto`, () => {
    const d = carpeta();
    const dibuja = (programa, ...a) => {
      lanza(process.execPath, [ruta(PRIMER_INTENTO, 'programas', programa), ruta(pesos), ...a], {
        cwd: d,
        env: { ...process.env, DATOS: ruta(DE) },
      });
      return JSON.parse(fs.readFileSync(path.join(d, 'sale.json'), 'utf8'));
    };
    const igual = (hecho, campo, puntos) =>
      assert.deepEqual(puntos, guardados.get(hecho.i)[campo], `${campo}, comienzo ${hecho.i}`);
    // setenta con un solo intento, tres eligiendo entre 48, que tarda mucho más, y uno dieciséis
    // veces
    for (const hecho of dibuja('termina.js', 'prueba', '0', '20', 'sale.json', 'solo')) {
      igual(hecho, 'b', hecho.b);
      igual(hecho, 'persona', hecho.persona);
      igual(hecho, `${nombre}1`, hecho.n1.p);
    }
    for (const hecho of dibuja('termina.js', 'prueba', '0', '467', 'sale.json'))
      if (guardados.get(hecho.i)[`${nombre}48`]) igual(hecho, `${nombre}48`, hecho.n48.p);
    const intentos = comprimido('dieciseis-intentos')[nombre];
    for (const hecho of dibuja('variedad.js', '0', '256', 'sale.json'))
      assert.deepEqual(
        hecho,
        intentos.find((x) => x.i === hecho.i),
        `comienzo ${hecho.i}`,
      );
  });

test('variedad: la cuarta red vuelve a contestar lo mismo en el examen', () => {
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
  'variedad: el juez de fotos, en otro programa, reconoce los mismos dibujos',
  { skip: sinJuez },
  () => {
    const aciertos = de('aciertos');
    const programa = `
import json, sys
sys.path.insert(0, ${JSON.stringify(ruta('dibujo/fuente/datos/respaldo'))})
import juez_np, numpy
print(json.dumps([[int(x) for x in juez_np.reconoce(d, numpy.array(c))] for d, c in json.load(sys.stdin)]))`;
    // uno de cada dieciséis: con todos tarda más de lo que merece
    const muestras = [LAS_256, LAS_94].flatMap((grupo) => {
      const { i, ...suyos } = aciertos[grupo];
      const elegidos = i
        .map((numero, k) => [guardados.get(numero), k])
        .filter(([, k]) => k % 16 === 0);
      const quienes = Object.keys(suyos).filter((q) => grupo === LAS_256 || /google|s48/.test(q));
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
