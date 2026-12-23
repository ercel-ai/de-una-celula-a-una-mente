// Exámenes en pequeño. La que anda y la que dibuja, con el motor de la página; la que caza y la que
// escribe, con su programa en C++ y los mismos pesos. No sustituyen a los grandes
// (docs/RESULTADOS.md): avisan si un cambio estropea lo que las redes saben hacer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { avx512, b64, carpeta, compila, lanza, lee, LETRAS, ruta, texto } from './comun.mjs';

test('la que anda: 48 cuerpos de cinco patas, con mensajes y sin ellos', () => {
  const d = carpeta();
  const wasm = texto('cuerpo/fuentes/motor.js').match(/MOTOR_CUERPO\s*=\s*["'`]([^"'`]+)/)[1];
  fs.writeFileSync(path.join(d, 'cuerpo.wasm'), b64(wasm));
  const e = 'cuerpo/entrenamiento/';
  const sal = lanza('node', [ruta(e, 'medidas.mjs'), ruta(e, 'k_fase2.bin'), ruta(e, 's3_ult.bin'), '5'], { cwd: d });
  const [normal, mudas, , sinAprender, , aprendido] = [...sal.matchAll(/(-?[\d.]+) \(med/g)].map((m) => +m[1]);
  assert.ok(normal > 0.85, `anda a ${normal} m/s`);
  assert.ok(mudas < 0.2, `sin mensajes, ${mudas} m/s`);
  assert.ok(sinAprender < 0.2 && aprendido > 0.8, `rodillas cruzadas: de ${sinAprender} a ${aprendido} m/s`);
});

test('la que caza: 32 partidas contra una presa perfecta, imaginando 200 futuros y sin imaginar', { skip: avx512 ? false : 'hace falta AVX-512' }, () => {
  const p = compila('decide/entrenamiento', 'examen.cpp', ['-fopenmp', '-std=c++20']);
  const gana = (futuros) =>
    +lanza(p, [ruta('decide/entrenamiento/pesos.bin'), futuros, '2', '16', '2026']).match(/PERFECTA: caza ([\d.]+)%/)[1];
  const imaginando = gana('200');
  const instinto = gana('1');
  assert.ok(imaginando >= 80, `imaginando caza el ${imaginando} %`);
  assert.ok(instinto <= 40, `sin imaginar caza el ${instinto} %`);
});

test('la que dibuja: 512 dibujos que no ha visto, con el motor y los pesos de la página', () => {
  const motor = texto('dibujo/fuente/motor/trabajador.js').split('if(typeof postMessage')[0].split('if (typeof postMessage')[0];
  const { m } = new Function(
    `${motor}\n${texto('dibujo/fuente/motor/wasm.js')}\n${texto('dibujo/pesos.js')}\nreturn{m:new Motor(RED_DIBUJO.datos,WASM_DIBUJO,1)}`,
  )();
  const B = lee('dibujo/registros/examen/25600/examen25600.bin');
  const cortes = [0.25, 0.5, 1];
  const bien = [0, 0, 0];
  let n = 0;
  for (let i = 0, k = 0; i < B.length; k++) {
    const clase = B[i];
    const l = B[i + 1];
    const [X, P] = [B.subarray(i + 2, i + 2 + 2 * l), B.subarray(i + 2 + 2 * l, i + 2 + 3 * l)];
    i += 2 + 3 * l;
    if (k % 100 > 1) continue; // dos de cada cosa
    n++;
    // centrado y a 170 de lado, como en el examen grande
    const xs = X.filter((_, j) => j % 2 === 0);
    const ys = X.filter((_, j) => j % 2 === 1);
    const [a, b, c, d] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    const e = 170 / Math.max(c - a, d - b, 1);
    const f = [...P].map((q, j) => [(xs[j] - a) * e + 6 + 0.5 * (244 - (c - a) * e), (ys[j] - b) * e + 6 + 0.5 * (244 - (d - b) * e), q === 1 ? 1 : 0]).slice(0, 159);
    m.prefijo(Float32Array.from(f.flat()));
    let t = 0;
    const largo = f.map((p, j) => (j && !p[2] ? (t += Math.hypot(p[0] - f[j - 1][0], p[1] - f[j - 1][1])) : t));
    cortes.forEach((x, q) => {
      const probs = m.probs(largo.findIndex((v) => v >= x * t - 1e-6) + 1);
      if (probs.indexOf(Math.max(...probs)) === clase) bien[q]++;
    });
  }
  assert.equal(n, 512);
  const pct = bien.map((x) => (100 * x) / n);
  // el examen de 25.600 da 30,6, 54,5 y 80,8 %; con 512 el azar mueve unos 6 puntos
  [22, 46, 73].forEach((min, q) => assert.ok(pct[q] >= min, `con el ${cortes[q] * 100} % del dibujo acierta el ${pct[q].toFixed(1)} %`));
});

test('la que escribe: cada forma crece desde una célula y se recompone al borrarle un trozo', { skip: avx512 ? false : 'hace falta AVX-512' }, () => {
  const p = compila('entrenamiento', 'examen.cpp', ['-fopenmp', '-std=c++20']);
  const sal = lanza(p, [LETRAS, '1', '1', '296'], { cwd: ruta('entrenamiento') });
  const pasos = Object.fromEntries(
    [...sal.matchAll(/^ *(\d+) +([\d.]+) .* (\d+) de (\d+)/gm)].map((m) => [m[1], { parecido: +m[2], bien: +m[3], de: +m[4] }]),
  );
  assert.ok(pasos[96].parecido > 0.85, `crecida se parece un ${pasos[96].parecido}`);
  assert.ok(pasos[96].bien >= 0.95 * pasos[96].de, `crecida acierta ${pasos[96].bien} de ${pasos[96].de}`);
  assert.ok(pasos[296].parecido > pasos[201].parecido + 0.1, `borrada ${pasos[201].parecido}, recompuesta ${pasos[296].parecido}`);
});
