// El programa que entrenó a la que anda, vuelto a lanzar desde cero con la misma semilla, pasa por
// los
// mismos pesos que se guardaron aquel día. Solo el principio: con varios hilos, como se hizo,
// cambia el
// orden de las sumas y la diferencia crece poco a poco.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { avx512, carpeta, flotantes, hay, lanza, lee, ruta } from './comun.mjs';

const falta = !avx512
  ? 'hace falta AVX-512'
  : !hay('clang++', '--version')
    ? 'hace falta clang'
    : false;

test(
  'la que anda: las primeras 110.592 decisiones repiten el entrenamiento original',
  { skip: falta },
  () => {
    const d = carpeta();
    // las mismas opciones que la primera fase de entrena_todo.sh, con un hilo
    const op = ['-DSUELTAS=.33f', '-DTOPE_SUELTA=.35f', '-Wno-everything'];
    lanza(
      'clang++',
      [
        '-O3',
        '-march=native',
        '-ffast-math',
        '-std=c++20',
        '-pthread',
        ...op,
        'entrena.cpp',
        '-o',
        path.join(d, 'entrena'),
      ],
      { cwd: ruta('cuerpo/entrenamiento') },
    );
    const fase =
      '-h 1 -lotes 96 -mb 16 -ep 2 -cur 6e7 -cur0 5e6 -rumbo 1 -nervio 0 -ent .004 -lsm -1.2 -suave .02 -kl .016 -lrmax .005 -lr .003 -ps 1.6 -tics 110592 -o a1';
    lanza('./entrena', fase.split(' '), { cwd: d });
    for (const [nuevo, original, tope] of [
      ['a1_00000036864.bin', 'sin_00000036864.bin', 0.001],
      ['a1_fin.bin', 'sin_00000110592.bin', 0.01],
    ]) {
      const a = flotantes(fs.readFileSync(path.join(d, nuevo)), 8690);
      const b = flotantes(lee(`cuerpo/entrenamiento/ensayos/run/${original}`), 8690);
      let [dif, norma] = [0, 0];
      for (let i = 0; i < 8690; i++) ((dif += (a[i] - b[i]) ** 2), (norma += b[i] ** 2));
      assert.ok(Math.sqrt(dif / norma) < tope, `${original}: se separa ${Math.sqrt(dif / norma)}`);
    }
  },
);
