// La que caza en un mundo que no podemos resolver: la otra red, la de decide/entrenamiento/grande/.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import {
  avx512,
  b64,
  carpeta,
  cazaGrande,
  compila,
  constante,
  datos,
  desempaca,
  flotantes,
  GRANDE,
  lanza,
  lee,
  ruta,
  texto,
} from './comun.mjs';
import { filas, media, mediana } from './frases/medidas.mjs';

const DIR = 'decide/entrenamiento/grande';
const PROGRAMA = ['-fopenmp', '-std=c++20'];
// Sin AVX-512 salen las mismas partidas, pero tardan unas seis veces más
const skip = avx512 ? false : 'sin AVX-512 tarda demasiado';

test('caza grande: lo que dicen los textos sale de las partidas y de los registros', () => {
  const examen = cazaGrande('x');
  const [red, regla] = [examen[GRANDE.red], examen[GRANDE.regla]];
  assert.deepEqual([red.gana, regla.gana, red.de, red.mundos.size], [211, 173, 240, 60]);
  assert.equal(regla.de, red.de);
  assert.equal(examen[GRANDE.sinAfinar].gana, 143);
  assert.deepEqual(JSON.parse(texto(`${DIR}/medido.json`)), {
    gana: red.gana,
    regla: regla.gana,
    de: red.de,
  });
  // cinco entrenamientos seguidos: las partidas se siguen sumando desde el segundo
  const ultima = (tanda) =>
    texto(`${DIR}/registros/${tanda}.log`)
      .trim()
      .split('\n')
      .at(-1)
      .match(/^([\d.]+)m .* part (\d+)/)
      .slice(1)
      .map(Number);
  const partidas = ultima('b')[1] + ultima('g')[1];
  assert.equal(Math.round(partidas / 1000), 83);
  const horas = ['b', 'c', 'd', 'f', 'g'].reduce((s, t) => s + ultima(t)[0] / 60, 0);
  assert.equal(Math.round(horas), 4);
});

test('caza grande: 79.378 números, y los del examen son los del entrenamiento redondeados', () => {
  const [entrenada, examinada] = ['final', 'final-pagina'].map((f) => lee(`${DIR}/${f}.bin`));
  // y catorce de relleno, que la red no usa, más 32 bytes con los pasos y las partidas
  assert.equal(entrenada.length, 4 * (79378 + 14) + 32);
  assert.equal(examinada.length, entrenada.length);
  const [a, b] = [entrenada, examinada].map((x) => flotantes(x, 79378 + 14));
  const mayor = a.reduce((m, x) => Math.max(m, Math.abs(x)), 0);
  assert.ok(a.every((x, i) => Math.abs(x - b[i]) <= mayor / 65534));
  // y los de la página son los del examen
  const pagina = constante('web/decide-grande.js', 'DECIDE_GRANDE');
  assert.equal(pagina.numeros, 79378);
  const c = desempaca(b64(pagina.b64), pagina.bloques);
  assert.equal(c.length, b.length);
  assert.ok(c.every((x, i) => Math.abs(x - b[i]) <= 1e-6 * mayor));
  // y las salidas de la película, con la partida grabada de la regla, las de elige.mjs
  assert.equal(JSON.stringify(pagina.peli), JSON.stringify(JSON.parse(texto(`${DIR}/peli.json`))));
});

test('caza grande: la pantalla de la página dice lo que hay en las partidas', () => {
  const { grande } = JSON.parse(JSON.stringify(datos('decide')));
  const examen = cazaGrande('x');
  const { red, regla, sinAfinar } = GRANDE;
  const claves = [
    red,
    regla,
    sinAfinar,
    'regla:.6',
    'mano:1200:1:.6',
    'g:r/qg.bin:1',
    'g:r/qg.bin:0',
  ];
  assert.deepEqual(
    grande.tabla.map((f) => [f[1], +f[2], +f[3]]),
    claves.map((k) => {
      const { gana, de, enUno, segundos } = examen[k];
      return [`${gana} de ${de}`, enUno, Math.round(segundos)];
    }),
  );
  assert.deepEqual(
    grande.filas.map((f) => f.gana),
    [examen[GRANDE.red].gana, examen[GRANDE.regla].gana],
  );
  // Las posiciones: seis cazadoras que no se distinguen, la presa y sus tres pasos
  const n = [...grande.partida.casillas].filter((c) => c === '1').length;
  let posiciones = 3 * n;
  for (let i = 1; i <= grande.cuerpos; i++) posiciones *= (n - 1 + i) / i;
  assert.equal(grande.sitios, n);
  assert.equal(grande.posiciones, `${(Math.round(posiciones / 1e14) / 10).toFixed(3)} billones`);
  assert.equal(grande.veces, Math.round(posiciones / 427650028316940));
});

test('caza grande: los programas con los que se entrenaron b y c se pueden compilar', () => {
  // desde-cero.sh los necesita, y llevan su propio cerebro.h
  for (const tanda of ['b', 'c'])
    lanza('g++', [...PROGRAMA, '-fsyntax-only', `registros/versiones/${tanda}/entrenag.cpp`], {
      cwd: ruta(DIR),
    });
});

test('caza grande: las derivadas escritas a mano son las que se miden', () => {
  const p = compila(DIR, 'gradg.cpp', ['-std=c++20']);
  // En la dirección en que más cambia el error se mide con un paso más corto: si no, cruza alguno
  // de los picos de la red
  const mide = (paso) =>
    [...lanza(p, [paso]).matchAll(/a mano (\S+), medido (\S+)/g)].map((m) => [+m[1], +m[2]]);
  const [corto, largo] = ['2e-4', '3e-3'].map(mide);
  assert.equal(corto.length, 12);
  corto.forEach(([mano, medido], i) => {
    if (i % 3) [mano, medido] = largo[i];
    assert.ok(Math.abs(medido / mano - 1) < (i % 3 ? 0.03 : 0.005), `${mano} y ${medido}`);
  });
});

test('caza grande: una partida del examen, otra vez, dura los mismos turnos', { skip }, () => {
  const p = compila(DIR, 'medirg.cpp', PROGRAMA);
  const aqui = path.dirname(p);
  fs.mkdirSync(path.join(aqui, 'r'));
  fs.copyFileSync(ruta(DIR, 'final-pagina.bin'), path.join(aqui, 'r/qg.bin'));
  const orden = `sale.csv 1 1 424301 30 18 6 600 ${GRANDE.red},${GRANDE.regla} g:r/qg.bin:400`;
  lanza(p, orden.split(' '), { cwd: aqui, env: { ...process.env, VEL: '3' } });
  const guardadas = ['x', 'x-afinada'].flatMap((f) =>
    texto(`${DIR}/medidas/${f}-424301.csv`).split('\n'),
  );
  const filas = fs.readFileSync(path.join(aqui, 'sale.csv'), 'utf8').trim().split('\n').slice(1);
  assert.equal(filas.length, 2);
  for (const f of filas) assert.ok(guardadas.includes(f), f);
});

test('caza grande: el examen repetido en otra máquina da las mismas partidas', () => {
  let cuantas = 0;
  for (const semilla of [424301, 424302, 424303]) {
    for (const cual of ['', 'afinada-']) {
      const [antes, luego] = ['x', 'repetido'].map((f) =>
        texto(`${DIR}/medidas/${f}-${cual}${semilla}.csv`).trim().split('\n'),
      );
      const guardadas = new Set(antes);
      for (const fila of luego.slice(1)) assert.ok(guardadas.has(fila), fila);
      cuantas += luego.length - 1;
    }
  }
  assert.equal(cuantas, 720);
});

test('caza grande: los dos sorteos con los que se afinó la regla eligen el mismo ajuste', () => {
  for (const [tanda, de] of [
    ['afina-801', 32],
    ['afina-660001', 64],
  ]) {
    const ajustes = Object.entries(cazaGrande(tanda));
    assert.equal(ajustes.length, 14, tanda);
    assert.ok(ajustes.every(([, x]) => x.de === de));
    const [[mejor, suya], [, segunda]] = ajustes.sort(([, a], [, b]) => b.gana - a.gana);
    assert.equal(mejor, GRANDE.regla, tanda);
    assert.ok(suya.gana > segunda.gana);
  }
  // y comparar más jugadas no la mejora
  const suma = (tanda, ajuste) =>
    ['801', '660001'].reduce((s, sorteo) => s + cazaGrande(`${tanda}-${sorteo}`)[ajuste].gana, 0);
  for (const mas of ['regla:.6:8:512', 'regla:.6:8:1024'])
    assert.ok(suma('tope', mas) < suma('afina', GRANDE.regla), mas);
});

// ---------- hasta dónde llega lo que imagina ----------
const jugadas = filas(`${DIR}/medidas/hasta-donde.csv.gz`);
const PARTES = {
  'Llegan a mover a la presa': 'llegan_a_la_presa',
  'Llegan a la jugada siguiente de las seis': 'llegan_a_la_siguiente',
};
/** El margen del 95 % de una media de jugadas, sorteando partidas enteras. */
function margen(partidas) {
  let estado = 20261225;
  const azar = (n) => {
    estado = (Math.imul(estado, 1103515245) + 12345) >>> 0;
    return Math.floor((estado / 2 ** 32) * n);
  };
  const medias = Array.from({ length: 4000 }, () =>
    media(partidas.flatMap(() => partidas[azar(partidas.length)])),
  ).sort((a, b) => a - b);
  return [medias[100], medias[3899]];
}

test('caza grande: hasta dónde llega lo que imagina, contado desde sus 2.011 jugadas', () => {
  const nota = texto(`${DIR}/LEEME.md`);
  const dice = (frase) => assert.ok(nota.includes(frase), `falta en el LEEME: ${frase}`);
  const partidas = [...Map.groupBy(jugadas, (j) => j.semilla).values()];
  assert.deepEqual([jugadas.length, partidas.length], [2011, 24]);
  assert.deepEqual([jugadas[0].semilla, jugadas.at(-1).semilla], [7001, 7024]);
  // se le escapa en la que llega a los dos minutos, que son 600 pasos de la presa
  assert.equal(partidas.filter((suyas) => suyas.at(-1).paso < 597).length, 23);
  dice('La red caza en 23. En cada una de sus 2.011 jugadas');

  const es = (x) => (100 * x).toFixed(1).replace('.', ',');
  for (const [que, columna] of Object.entries(PARTES)) {
    const porPartidas = partidas.map((suyas) => suyas.map((j) => j[columna]));
    const todas = porPartidas.flat();
    const [, , cifra, entre, laMediana, dePartidas] = nota
      .match(new RegExp(`^\\| ${que} \\|.*$`, 'm'))[0]
      .split('|')
      .map((x, i) => (i < 2 ? '' : x.trim()));
    assert.deepEqual(
      [cifra, laMediana, dePartidas],
      [media(todas), mediana(todas), media(porPartidas.map(media))].map(es),
      que,
    );
    // el margen se sortea aquí con otro azar: no tiene por qué salir clavado
    const escrito = entre.match(/[\d,]+/g).map((x) => +x.replace(',', '.'));
    margen(porPartidas).forEach((x, i) =>
      assert.ok(Math.abs(100 * x - escrito[i]) < 1, `${que}: ${es(x)} y ${escrito[i]}`),
    );
  }
  const cortas = jugadas.filter((j) => j.llegan_a_la_siguiente < 0.05).length;
  dice(`En ${Math.round((100 * cortas) / jugadas.length)} de cada 100 jugadas, menos de 5`);
  const lejos = jugadas.map((j) => j.mas_lejos);
  assert.deepEqual([mediana(lejos), Math.max(...lejos)], [4, 21]);
});

test('caza grande: una partida de las 24, imaginada otra vez, llega igual de lejos', () => {
  const sale = path.join(carpeta(), 'una.csv');
  const laMasCorta = 7012;
  lanza('node', [
    ruta(DIR, 'hasta_donde.mjs'),
    ruta('web/decide-grande.js'),
    sale,
    '1',
    `${laMasCorta}`,
  ]);
  const [, ...otraVez] = fs.readFileSync(sale, 'utf8').trim().split('\n');
  assert.deepEqual(
    otraVez.map((fila) => fila.split(',').map(Number)),
    jugadas.filter((j) => j.semilla === laMasCorta).map((j) => Object.values(j)),
  );
});
