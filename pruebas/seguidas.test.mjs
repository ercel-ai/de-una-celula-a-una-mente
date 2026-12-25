// Varias heridas seguidas a «La que escribe» (entrenamiento/sueno/seguidas/): que la nota dice lo
// medido, que el pincel es el de la página y que al herirlas otra vez pasa lo mismo.
import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { carpeta, compila, lanza, LETRAS, RAIZ, ruta, texto } from './comun.mjs';
import { filas, media } from './frases/medidas.mjs';

const DIR = 'entrenamiento/sueno/seguidas';
const NOMBRES = ['siempre', 'pincel', 'sin-dormirse', 'mas-tiempo'];
const [FORMAS, VECES, HERIDAS] = [36, 64, 12];
const CASOS = FORMAS * VECES;
const DE_ERCEL = [42, 43, 44, 45]; // el sitio de e, r, c y l en la red
const PEQUENOS = [27, 28, 38]; // la tilde de la ñ, el acento y el punto
// lo que se pidió antes de medir para decir que aguanta
const PARECIDO_MINIMO = 0.6;
const RECONOCIDAS_MINIMO = 0.9;

const series = Object.fromEntries(
  NOMBRES.map((nombre) => [nombre, filas(`${DIR}/${nombre}.csv.gz`)]),
);
const nota = texto(`${DIR}/LEEME.md`);
const es = (x, n = 2) => x.toFixed(n).replace('.', ',');
const miles = (x) => x.toLocaleString('es-ES', { useGrouping: 'always' });

const tras = (casos, heridas) => casos.filter((x) => x.heridas === heridas);
const parecido = (casos) => media(casos.map((x) => x.parecido));
const seReconocen = (casos) => casos.filter((x) => x.se_lee_como === x.forma).length;
const enBlanco = (casos) => casos.filter((x) => x.se_lee_como < 0).length;
const vuelve = (casos) => media(casos.map((x) => x.repuesto).filter((x) => x >= 0));

test('heridas seguidas: están todos los casos, y la tabla de la nota sale de ellos', () => {
  for (const casos of Object.values(series)) {
    assert.equal(casos.length, CASOS * (HERIDAS + 1));
    assert.equal(new Set(casos.map((x) => `${x.forma},${x.rep},${x.heridas}`)).size, casos.length);
  }
  for (let heridas = 0; heridas <= HERIDAS; heridas++) {
    const cifras = NOMBRES.flatMap((nombre) => {
      const casos = tras(series[nombre], heridas);
      return [es(parecido(casos)), miles(seReconocen(casos))];
    });
    const fila = `| ${[heridas, ...cifras].join(' | ')} |`;
    assert.ok(nota.includes(fila), `falta en la nota: ${fila}`);
  }
});

test('heridas seguidas: aguanta una, no dos, y la nota dice de dónde viene', () => {
  const aguanta = (casos) =>
    parecido(casos) >= PARECIDO_MINIMO && seReconocen(casos) >= RECONOCIDAS_MINIMO * casos.length;
  const { siempre, pincel } = series;
  const primera = (casos) =>
    Array.from({ length: HERIDAS + 1 }, (_, i) => i).find((i) => !aguanta(tras(casos, i)));
  assert.equal(primera(siempre), 2);
  assert.ok(nota.includes(`Con un toque del pincel falla en la ${primera(pincel)}`));
  // sin la regla, o con más tiempo, no va mejor
  for (const nombre of ['sin-dormirse', 'mas-tiempo'])
    for (const heridas of [5, 12]) {
      const gana = parecido(tras(series[nombre], heridas)) - parecido(tras(siempre, heridas));
      assert.ok(gana < 0.02, `${nombre}, ${heridas} heridas: ${gana}`);
    }
  const [una, doce] = [1, 12].map((heridas) => tras(siempre, heridas));
  assert.ok(enBlanco(una) === enBlanco(una.filter((x) => PEQUENOS.includes(x.forma))));
  assert.equal(primera(siempre.filter((x) => !PEQUENOS.includes(x.forma))), 4);
  const deErcel = tras(siempre, 5).filter((x) => DE_ERCEL.includes(x.forma));
  for (const frase of [
    `vuelve un ${es(100 * vuelve(una), 0)} %`,
    `un ${es(100 * vuelve(doce), 0)} %`,
    `${miles(enBlanco(una))} se quedan en blanco`,
    `son ${miles(enBlanco(doce))}`,
    `tras cinco, ${es(parecido(deErcel))}`,
  ])
    assert.ok(nota.includes(frase), `falta en la nota: ${frase}`);
  // con una sola, lo mismo que en el examen, que la hace en el paso 100
  const examen = filas('entrenamiento/sueno/oficial/con_duerme.csv.gz').filter(
    (x) => x.brazo === 'A' && x.paso === 2000,
  );
  assert.ok(Math.abs(parecido(examen) - parecido(una)) < 0.01);
  assert.ok(Math.abs(seReconocen(examen) - seReconocen(una)) < 0.01 * CASOS);
});

test('heridas seguidas: el pincel borra lo mismo que un toque en la página', () => {
  const programa = texto(`${DIR}/seguidas.cpp`);
  const vida = texto('web/vida.js');
  const [, radio] = vida.match(/\(vertical \? [\d.]+ : ([\d.]+)\) \* Math\.max\(1, \(caja/);
  const [, mella] = vida.match(
    /float k = dentro\(vec2\(c\) \+ \.5\) \+ az\(vec2\(c\)\) \* ([\d.]+)/,
  );
  assert.ok(programa.includes(`RADIO_PINCEL = ${radio}f`));
  assert.ok(programa.includes(`MELLA = ${mella}f`));
  assert.ok(vida.includes('fract(sin(dot(p,vec2(12.9,78.2)))*43758.5)'));
  assert.ok(programa.includes('sin(columna * 12.9 + fila * 78.2) * 43758.5'));
});

test('heridas seguidas: hiriéndolas otra vez, las primeras tres salen igual o casi', () => {
  const programa = compila(DIR, 'seguidas.cpp', ['-fno-finite-math-only', '-fopenmp']);
  const datos = [
    '--datos',
    ruta('entrenamiento/nuevared'),
    '--usadas',
    ruta('entrenamiento/peso.bin'),
  ];
  for (const nombre of ['siempre', 'pincel']) {
    const salida = path.join(carpeta(), `${nombre}.csv`);
    const opciones = ['--herida', nombre, '--cuantas', '3', '--vigilia', '90', '--salto', '.3'];
    lanza(programa, [ruta('entrenamiento', LETRAS), '1', salida, ...opciones, ...datos]);
    const otra = filas(path.relative(RAIZ, salida));
    const aquella = series[nombre].filter((x) => x.rep === 0 && x.heridas <= 3);
    assert.equal(otra.length, aquella.length);
    // en otro procesador algún caso se separa, pero no la media
    for (let heridas = 0; heridas <= 3; heridas++) {
      const [a, b] = [otra, aquella].map((casos) => tras(casos, heridas));
      const dif = Math.abs(parecido(a) - parecido(b));
      assert.ok(dif < 0.04, `${nombre}, ${heridas} heridas: se separan ${dif}`);
      assert.ok(Math.abs(seReconocen(a) - seReconocen(b)) <= 3, `${nombre}, ${heridas} heridas`);
    }
  }
});
