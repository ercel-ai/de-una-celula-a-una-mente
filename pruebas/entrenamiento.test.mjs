// El programa que entrenó a la que anda, vuelto a lanzar desde cero con la misma semilla, pasa por los
// mismos pesos que se guardaron aquel día. Solo el principio: con varios hilos, como se hizo, cambia el
// orden de las sumas y la diferencia crece poco a poco.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { avx512, carpeta, flotantes, hay, lanza, lee, ruta } from './comun.mjs';

const falta = !avx512 ? 'hace falta AVX-512' : !hay('clang++', '--version') ? 'hace falta clang' : false;

test('la que anda: las primeras 110.592 decisiones repiten el entrenamiento original', { skip: falta }, () => {
  const d = carpeta();
  const e = ruta('cuerpo/entrenamiento');
  for (const f of ['cuerpo.h', 'red.h', 'vec.h']) fs.copyFileSync(path.join(e, f), path.join(d, f));
  fs.cpSync(path.join(e, 'registros/fuentes_por_binario/entrena2'), d, { recursive: true });
  lanza('clang++', ['-O3', '-march=native', '-ffast-math', '-std=c++20', '-pthread', '-Wno-everything', 'entrena.cpp', '-o', 'entrena2'], { cwd: d });
  // las mismas opciones que la fase f de desde-cero.sh, con un hilo
  const op = '-h 1 -lotes 96 -tics 110592 -mb 16 -ep 2 -ent .004 -lsm -1.4 -suave .03 -kl .016 -lrmax .006 -cur 6e7 -cur0 5e6 -o f';
  lanza('./entrena2', op.split(' '), { cwd: d });
  for (const [nuevo, original, tope] of [['f_00000036864.bin', 'k_00000036864.bin', 0.001], ['f_fin.bin', 'k_00000110592.bin', 0.01]]) {
    const a = flotantes(fs.readFileSync(path.join(d, nuevo)), 8690);
    const b = flotantes(lee(`cuerpo/entrenamiento/hitos/${original}`), 8690);
    let [dif, norma] = [0, 0];
    for (let i = 0; i < 8690; i++) (dif += (a[i] - b[i]) ** 2), (norma += b[i] ** 2);
    assert.ok(Math.sqrt(dif / norma) < tope, `${original}: se separa ${Math.sqrt(dif / norma)}`);
  }
});
