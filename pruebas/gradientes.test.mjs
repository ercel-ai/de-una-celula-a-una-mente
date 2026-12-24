// Las derivadas de los entrenadores están escritas a mano. Aquí se comparan con las que salen de
// mover los números de verdad y mirar cuánto cambia el error.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { avx512, carpeta, compila, hay, lanza, LETRAS, ruta, texto } from './comun.mjs';

test('la que caza: 24 bloques, con números al azar y con los entrenados', () => {
  const d = carpeta();
  const doble = (s) => s.replace(/\bfloat\b/g, 'double');
  let c = texto('decide/entrenamiento/cerebro.h');
  // La misma red en 64 bits. Solo se sustituyen la exponencial y el logaritmo, que trabajan con los
  // bits de un número de 32, por los de la biblioteca.
  const quita = (t, desde, pon) => {
    const i = t.indexOf(desde);
    assert.ok(i > 0, desde);
    return `${t.slice(0, i)}${pon}\n${t.slice(t.indexOf('\n}\n', i) + 3)}`;
  };
  c = quita(
    c,
    'static float expo(float x)',
    'static double expo(double x) { return x < -60 ? 0 : __builtin_exp(x); }',
  );
  c = quita(
    c,
    'static float lnat(float x)',
    'static double lnat(double x) { return __builtin_log(x); }',
  );
  c = doble(c.replace('vector_size(64)', 'vector_size(128), aligned(8)'))
    .replace(/__builtin_(sqrt|log)f/g, '__builtin_$1')
    .replace(/(memset\([^;]*)\* 4\)/g, '$1* 8)')
    .replace('sizeof(Red) / 4', 'sizeof(Red) / 8')
    .replace(/\+ 1e-9f\)/g, '+ 1e-300)');
  fs.writeFileSync(path.join(d, 'cerebro.h'), c);
  fs.writeFileSync(path.join(d, 'mundos.h'), doble(texto('decide/entrenamiento/mundos.h')));
  fs.copyFileSync(ruta('pruebas/gradiente-decide.cpp'), path.join(d, 'g.cpp'));
  lanza('g++', ['-O2', '-march=native', '-w', '-std=c++20', 'g.cpp', '-o', 'g'], { cwd: d });
  for (const a of [[], [ruta('decide/entrenamiento/pesos.bin')]]) {
    const filas = lanza(path.join(d, 'g'), a)
      .trim()
      .split('\n')
      .map((l) => l.split(' '));
    assert.equal(filas.length, 24);
    for (const [bloque, coseno, razon] of filas) {
      assert.ok(+coseno > 0.99999, `${bloque}: coseno ${coseno}`);
      assert.ok(Math.abs(razon - 1) < 1e-3, `${bloque}: razón ${razon}`);
    }
  }
});

test(
  'la que anda: 400 números al azar, cuatro decisiones hacia atrás en el tiempo',
  { skip: hay('clang++', '--version') ? false : 'hace falta clang' },
  () => {
    const p = compila(
      'cuerpo/entrenamiento',
      'gradiente.cpp',
      ['-std=c++20', ...(avx512 ? [] : ['-DW=4'])],
      'clang++',
    );
    const peor = +lanza(p, []).match(/error max ([\d.]+)/)[1];
    assert.ok(peor < 0.02, `error relativo máximo ${peor}`);
  },
);

test(
  'la que escribe: los cuatro bloques en tres letras, 24 pasos hacia atrás',
  { skip: avx512 ? false : 'hace falta AVX-512' },
  () => {
    const e = ruta('entrenamiento');
    const p = path.join(carpeta(), 'g');
    const op = [
      '-O3',
      '-march=native',
      '-ffast-math',
      '-fno-finite-math-only',
      '-fopenmp',
      '-w',
      '-I',
      e,
    ];
    lanza('g++', [...op, ruta('pruebas/gradiente-letras.cpp'), '-o', p]);
    const filas = [
      ...lanza(p, [path.join(e, LETRAS)], { cwd: path.join(e, 'nuevared') }).matchAll(
        /^(.*): (\S+) medido, (\S+) calculado/gm,
      ),
    ];
    assert.equal(filas.length, 12);
    for (const [, que, medido, calculado] of filas)
      assert.ok(Math.abs(medido / calculado - 1) < 0.01, `${que}: ${medido} y ${calculado}`);
  },
);
