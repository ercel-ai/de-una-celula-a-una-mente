// Exámenes en pequeño. La que anda y la que dibuja, con el motor de la página; la que caza y la que
// escribe, con su programa en C++ y los mismos pesos. No sustituyen a los grandes
// (docs/resultados/): avisan si un cambio estropea lo que las redes saben hacer.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import {
  avx512,
  b64,
  carpeta,
  compila,
  flotantes,
  lanza,
  lee,
  LETRAS,
  ruta,
  texto,
} from './comun.mjs';

/** Metros por segundo a los que 48 cuerpos de cinco patas van hacia donde se les pide, si se les pide 1. */
async function anda(pesos, { nervio = 1, rodillas = 1, azar = 0.15 } = {}) {
  // en cada mundo van cuatro cuerpos, calculados a la vez
  const [MUNDOS, PIEZAS, PATAS] = [12, 19, 5];
  const wasm = b64(texto('cuerpo/fuentes/motor.js').match(/MOTOR_CUERPO\s*=\s*["'`]([^"'`]+)/)[1]);
  const env = {
    sinf: Math.sin,
    cosf: Math.cos,
    expf: Math.exp,
    logf: Math.log,
    atan2f: Math.atan2,
  };
  const X = (await WebAssembly.instantiate(wasm, { env })).instance.exports;
  new Float32Array(X.memory.buffer, X.pesos(0), 8690).set(
    flotantes(lee(`cuerpo/entrenamiento/${pesos}`), 8690),
  );
  X.ponRumbo(0); // hacia dónde hay que ir solo lo sabe el centro
  const cadaUno = (f) => {
    for (let r = 0; r < MUNDOS; r++) for (let k = 0; k < 4; k++) f(r, k);
  };
  for (let r = 0; r < MUNDOS; r++)
    (X.crea(r, PATAS, 0, 1 + r * 7, 0), X.ponRuido(r, azar), X.ponNervio(r, nervio));
  cadaUno((r, k) => {
    X.mundo(r, k, 0.9, 9.81);
    X.forma(r, k, 1, 0.24, 0.3, 0.3, 0.28, 1);
    for (let i = 0; i < PATAS; i++)
      X.angulo(r, k, i, (i * 2 * Math.PI) / PATAS + 0.3 + r * 0.2 + k * 0.35);
    X.coloca(r, k, 0, 0, 0.6, 0, 0);
    X.olvida(r, k);
  });
  X.rodillas(rodillas);
  const avanza = (segundos) => {
    for (let t = 0; t < segundos * 30; t++) {
      cadaUno((r, k) => {
        for (let m = 0; m < 7; m++) X.meta(r, k, m, 1, 0, m ? 0.45 : 1);
      });
      X.tic(0, MUNDOS);
    }
    const s = new Float32Array(X.memory.buffer, X.salida(), PIEZAS * 32 * MUNDOS);
    let x = 0;
    cadaUno((r, k) => (x += s[(r * 4 + k) * PIEZAS * 8] / (4 * MUNDOS)));
    return x;
  };
  const antes = avanza(6);
  return (avanza(10) - antes) / 10;
}

test('la que anda: 48 cuerpos de cinco patas, con mensajes y sin ellos, y con las rodillas cruzadas', async () => {
  const { final, cruz } = JSON.parse(texto('cuerpo/entrenamiento/RED.json'));
  const normal = await anda(final);
  const mudas = await anda(final, { nervio: 0 });
  const antes = await anda(final, { rodillas: -1 });
  const despues = await anda(cruz, { rodillas: -1, azar: 0.165 });
  if (process.env.DETALLE) console.log({ normal, mudas, antes, despues });
  assert.ok(normal > 0.8, `anda a ${normal} m/s`);
  assert.ok(Math.abs(mudas) < 0.1, `sin mensajes, ${mudas} m/s`);
  assert.ok(despues > 0.7 && despues > antes, `rodillas cruzadas: de ${antes} a ${despues} m/s`);
});

test(
  'la que caza: 32 partidas contra una presa perfecta, imaginando 200 futuros y sin imaginar',
  { skip: avx512 ? false : 'hace falta AVX-512' },
  () => {
    const p = compila('decide/entrenamiento', 'examen.cpp', ['-fopenmp', '-std=c++20']);
    const gana = (futuros) =>
      +lanza(p, [ruta('decide/entrenamiento/pesos.bin'), futuros, '2', '16', '2026']).match(
        /PERFECTA: caza ([\d.]+)%/,
      )[1];
    const imaginando = gana('200');
    const instinto = gana('1');
    assert.ok(imaginando >= 80, `imaginando caza el ${imaginando} %`);
    assert.ok(instinto <= 40, `sin imaginar caza el ${instinto} %`);
  },
);

test('la que caza: los programas del examen que comparte con otros se pueden compilar', () => {
  // dice.cpp y zonas.cpp incluyen medir.cpp, y este usa la regla de grande/
  for (const programa of ['medir.cpp', 'dice.cpp', 'zonas.cpp'])
    lanza('g++', ['-march=native', '-fopenmp', '-std=c++20', '-w', '-fsyntax-only', programa], {
      cwd: ruta('decide/entrenamiento'),
    });
});

test('la que dibuja: 512 dibujos que no ha visto, con el motor y los pesos de la página', () => {
  const motor = texto('dibujo/fuente/motor/trabajador.js')
    .split('if(typeof postMessage')[0]
    .split('if (typeof postMessage')[0];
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
    const f = [...P]
      .map((q, j) => [
        (xs[j] - a) * e + 6 + 0.5 * (244 - (c - a) * e),
        (ys[j] - b) * e + 6 + 0.5 * (244 - (d - b) * e),
        q === 1 ? 1 : 0,
      ])
      .slice(0, 159);
    m.prefijo(Float32Array.from(f.flat()));
    let t = 0;
    const largo = f.map((p, j) =>
      j && !p[2] ? (t += Math.hypot(p[0] - f[j - 1][0], p[1] - f[j - 1][1])) : t,
    );
    cortes.forEach((x, q) => {
      const probs = m.probs(largo.findIndex((v) => v >= x * t - 1e-6) + 1);
      if (probs.indexOf(Math.max(...probs)) === clase) bien[q]++;
    });
  }
  assert.equal(n, 512);
  const pct = bien.map((x) => (100 * x) / n);
  // el examen de 25.600 da 31,2, 55,7 y 82,2 %; con 512 el azar mueve unos 6 puntos
  [22, 46, 73].forEach((min, q) =>
    assert.ok(
      pct[q] >= min,
      `con el ${cortes[q] * 100} % del dibujo acierta el ${pct[q].toFixed(1)} %`,
    ),
  );
});

test('la que anda: los primeros 24 cuerpos que nunca practicó dan lo mismo que en el examen grande', () => {
  const sale = path.join(carpeta(), 'r.json');
  lanza('node', [ruta('cuerpo/entrenamiento/libre/mide.mjs'), 'azar', '24', '20261224', sale]);
  const [r, grande] = [
    JSON.parse(fs.readFileSync(sale, 'utf8')),
    JSON.parse(texto('cuerpo/entrenamiento/libre/raros.json')),
  ];
  assert.deepEqual(r.azar.formas, grande.azar.formas.slice(0, 24));
  for (const q of ['con', 'sin', 'mano'])
    assert.deepEqual(r.azar[q].valores, grande.azar[q].valores.slice(0, 24), q);
});

test('la que anda, con un solo centro que ve la luz: los primeros 12 cuerpos dan lo mismo que en el examen grande', () => {
  const sale = path.join(carpeta(), 'r.json');
  const env = {
    ...process.env,
    N: '12',
    CLASES: 'azar,largo',
    COLS: 'con|sin|antes, uno|mano, se repite',
  };
  lanza('node', [ruta('cuerpo/entrenamiento/libre/cadena/final.mjs'), '20261224', sale], { env });
  const r = JSON.parse(fs.readFileSync(sale, 'utf8'));
  const grande = JSON.parse(texto('cuerpo/entrenamiento/libre/cadena/medidas/final.json'));
  for (const clase of env.CLASES.split(','))
    for (const columna of env.COLS.split('|'))
      for (const q of ['valores', 'pie', 've'])
        assert.deepEqual(
          r[clase][columna][q],
          grande[clase][columna][q].slice(0, 12),
          `${clase}, ${columna}: ${q}`,
        );
});

test(
  'la que escribe: cada forma crece desde una célula y se recompone al borrarle un trozo',
  { skip: avx512 ? false : 'hace falta AVX-512' },
  () => {
    const p = compila('entrenamiento', 'comprueba.cpp', ['-fopenmp', '-std=c++20']);
    const sal = lanza(p, [LETRAS, '1', '1', '296', 'nuevared', 'duerme'], {
      cwd: ruta('entrenamiento'),
    });
    const pasos = Object.fromEntries(
      [...sal.matchAll(/^ *(\d+) +([\d.]+) .* (\d+) de (\d+)/gm)].map((m) => [
        m[1],
        { parecido: +m[2], bien: +m[3], de: +m[4] },
      ]),
    );
    assert.ok(pasos[96].parecido > 0.85, `crecida se parece un ${pasos[96].parecido}`);
    assert.ok(
      pasos[96].bien >= 0.95 * pasos[96].de,
      `crecida acierta ${pasos[96].bien} de ${pasos[96].de}`,
    );
    assert.ok(
      pasos[296].parecido > pasos[201].parecido + 0.1,
      `borrada ${pasos[201].parecido}, recompuesta ${pasos[296].parecido}`,
    );
  },
);
