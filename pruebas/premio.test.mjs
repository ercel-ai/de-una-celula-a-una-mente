// Las cifras de la práctica con premio de «La que dibuja», contadas otra vez desde los registros de
// cada tanda y las valoraciones guardadas (dibujo/registros/premio/). Tienen que ser las que dicen
// dibujo/fuente/premio/LEEME.md, con su tabla, y dibujo/registros/premio/LEEME.md: los minutos de
// cada tanda y de quién es cada dibujo valorado.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import zlib from 'node:zlib';
import { lee, texto } from './comun.mjs';

const REGISTROS = 'dibujo/registros';
const PROGRAMAS = texto('dibujo/fuente/premio/LEEME.md');
const LEEME = texto(`${REGISTROS}/premio/LEEME.md`);
const FINALES = 16; // de cada comienzo

const conPuntos = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const conComa = (n, decimales) => n.toFixed(decimales).replace('.', ',');
const suma = (lista) => lista.reduce((a, b) => a + b, 0);
const numeros = (t, expresion) => [...t.matchAll(expresion)].map((m) => +m[1]);
const abre = (f) => JSON.parse(zlib.gunzipSync(lee(`${REGISTROS}/${f}`)));

/** Los minutos: los que escribe al acabar o, si se paró antes, los de la última línea. */
const minutos = (t) =>
  numeros(t, /fichas en ([\d.]+) s/g)[0] / 60 || numeros(t, /^([\d.]+)m paso/gm).at(-1);

/** Lo que hizo una tanda. Los comienzos de cada vuelta no salen en el registro: son los de su orden. */
function tanda(fichero) {
  const t = texto(`${REGISTROS}/premio/entrenamiento/${fichero}.log`);
  const pasos = numeros(t, /^vuelta \d+ paso (\d+)/gm); // en qué paso se hizo cada vuelta
  const dePersonas = numeros(t, /de la persona: (\d+) finales/g); // uno por vuelta, si los hay
  const cuenta = (vueltas) => {
    const comienzos = vueltas * (fichero.includes('solo-bicis') ? 500 : 4000);
    return { comienzos, finales: comienzos * FINALES - suma(dePersonas.slice(0, vueltas)) };
  };
  // si después de la última vuelta el programa acabó sin dar un paso más, no enseñó nada
  const enBalde = numeros(t, /^FIN .* (\d+) \d+$/gm)[0] === pasos.at(-1);
  const extremos = (que) => {
    const todas = numeros(t, new RegExp(`^vuelta .* ${que} ([\\d.]+)`, 'gm'));
    return `${conComa(todas[0], 3)} a ${conComa(todas.at(-1), 3)}`;
  };
  return {
    minutos: minutos(t),
    ...cuenta(pasos.length),
    enBalde,
    deVerdad: cuenta(pasos.length - enBalde),
    nota: extremos('nota'),
    foto: extremos('foto'),
  };
}

const TIRADAS = ['11-premio-1', '13-premio-3', '15-premio-5', '18-premio-6'];
const EN_LA_OBRA = [
  '12-premio-2',
  '14-premio-4',
  '20-solo-bicis-1',
  '22-solo-bicis-2',
  '23-premio-7',
];

test('la práctica con premio: cada tanda de la tabla sale de su registro', () => {
  const columnas =
    '| tanda | desde | minutos | comienzos | finales suyos | nota | foto | qué pasó |';
  assert.ok(PROGRAMAS.includes(`\n${columnas}\n`));
  for (const fichero of [...TIRADAS, ...EN_LA_OBRA]) {
    const nombre = fichero.slice(3);
    const { minutos, comienzos, finales, nota, foto } = tanda(fichero);
    const fila = [conComa(minutos, 1), conPuntos(comienzos), conPuntos(finales), nota, foto];
    const escrita = PROGRAMAS.match(
      new RegExp(`^\\| ${nombre} \\|[^|]*\\| (.*) \\|[^|]*\\|$`, 'm'),
    );
    assert.equal(escrita[1], fila.join(' | '), nombre);
    // y los minutos, también en la tabla de los registros
    const [, dura] = LEEME.match(
      new RegExp(`^\\| \`${fichero}\\.log\` \\|[^|]*\\| ([^|]*) \\|`, 'm'),
    );
    assert.equal(dura, conComa(minutos, 1), fichero);
  }
});

test('la práctica con premio: minutos, comienzos y finales de la red de ahora', () => {
  const [obra, tiradas] = [EN_LA_OBRA, TIRADAS].map((cuales) => cuales.map(tanda));
  const total = (tandas, que) => suma(tandas.map((x) => x[que]));
  const cuanto = total(obra, 'minutos');
  assert.equal(conComa(cuanto, 1), '148,8');
  assert.equal(total(obra, 'comienzos'), 192500);
  assert.equal(total(obra, 'finales'), 3034761);
  assert.equal(conComa(cuanto + total(tiradas, 'minutos'), 1), '187,5');

  // de cuatro de las cinco sobró la última vuelta
  assert.equal(obra.filter((x) => x.enBalde).length, 4);
  const [comienzos, finales] = ['comienzos', 'finales'].map((que) =>
    conPuntos(suma(obra.map((x) => x.deVerdad[que]))),
  );
  assert.deepEqual([comienzos, finales], ['180.000', '2.837.762']);
  for (const trozo of [
    'En cuatro de ellas la última vuelta',
    `practicó de verdad con ${comienzos} comienzos y ${finales} finales`,
  ])
    assert.ok(PROGRAMAS.includes(trozo), trozo);

  // la segunda red: 80 minutos desde cero y las dos prácticas de la noche
  const noche = ['6-practica-1', '8-practica-2'].map((f) =>
    minutos(texto(`${REGISTROS}/noche/entrenamiento/${f}.log`)),
  );
  const horas = (m) => `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`;
  assert.equal(horas(80 + suma(noche)), '3 h 27 min');
  assert.equal(horas(80 + suma(noche) + cuanto), '5 h 56 min');
  for (const cifra of ['148,8', '192.500', '3.034.761', '187,5', '3 h 27 min', '5 h 56 min'])
    assert.ok(PROGRAMAS.includes(cifra), cifra);
});

test('la práctica con premio: las valoraciones guardadas', () => {
  const tandas = ['lab5', 'lab-b1', 'lab-b2'].map((f) => abre(`premio/valoraciones/${f}.json.gz`));
  const cuantas = tandas.map((dibujos) => dibujos.length);
  assert.deepEqual(cuantas, [4672, 512, 512]);
  assert.ok(tandas.flat().every((dibujo) => dibujo.v === 2)); // dos revisores cada uno
  assert.ok(
    tandas
      .slice(1)
      .flat()
      .every((dibujo) => dibujo.c === 11),
  ); // solo bicicletas

  const antes = abre('noche/valoraciones.json.gz').length;
  for (const n of [suma(cuantas), antes, suma(cuantas) + antes].map(conPuntos))
    assert.ok(LEEME.includes(n), n);
  assert.equal(suma(cuantas) + antes, 45248);

  // y la tabla: de quién es cada dibujo
  const [quinta, primera, segunda] = tandas;
  const son = (dibujos, ...quienes) =>
    conPuntos(dibujos.filter((x) => quienes.includes(x.q)).length);
  const [cosas, bicicletas] = [
    new Set(quinta.map((x) => x.c)).size,
    quinta.filter((x) => x.c === 11),
  ];
  for (const fila of [
    `| \`lab5.json.gz\` | ${conPuntos(quinta.length)}, de ${cosas} cosas; ${bicicletas.length} son bicicletas | ${son(quinta, 'g4')} de premio-4, ${son(quinta, 'g2')} de premio-2, ${son(quinta, 'n3')} de la segunda red y ${son(quinta, 'persona')} de personas |`,
    `| \`lab-b1.json.gz\` | ${primera.length} bicicletas | ${son(primera, 'g6', 'g6c')} de premio-6, ${son(primera, 'g4c')} de premio-4, ${son(primera, 'n3')} de la segunda red y ${son(primera, 'persona')} de personas |`,
    `| \`lab-b2.json.gz\` | ${segunda.length} bicicletas | ${son(segunda, 'b1', 'b1c')} de solo-bicis-1, ${son(segunda, 'g4c')} de premio-4 y ${son(segunda, 'persona')} de personas |`,
  ])
    assert.ok(LEEME.includes(fila), `falta: ${fila}`);

  const hojas = texto(`${REGISTROS}/premio/encargo/valora-dibujos-5.js`).match(/\bN ?= ?(\d+)/)[1];
  assert.equal(hojas * 64, cuantas[0]);
});
