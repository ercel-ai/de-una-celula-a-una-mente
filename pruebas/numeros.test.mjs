// Los números de cada red: cuántos son, y que los de la página son los del entrenamiento.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { b64, constante, desempaca, flotantes, lee } from './comun.mjs';

/** Mayor diferencia entre los pesos de la página y los del entrenamiento, en escalones de redondeo. */
function escalones(pagina, original, bloques) {
  let peor = 0;
  let o = 0;
  for (const [n, e] of bloques)
    for (const fin = o + n; o < fin; o++) peor = Math.max(peor, Math.abs(pagina[o] - original[o]) / e);
  return peor;
}

test('la que anda: 8.690 números, los mismos que salieron del entrenamiento', () => {
  const red = constante('cuerpo/fuentes/red.js', 'RED_CUERPO');
  assert.equal(red.n, 8690);
  const compara = (edad, fichero) => {
    const w = desempaca(b64(edad.b), edad.k);
    assert.equal(w.length, 8690);
    assert.ok(escalones(w, flotantes(lee(fichero)), edad.k) <= 0.7, fichero);
  };
  compara(red.edades.at(-1), 'cuerpo/entrenamiento/k_fase2.bin');
  compara(red.cruz.at(-1), 'cuerpo/entrenamiento/s3_ult.bin');
});

test('la que caza: 48.800 números, los mismos que salieron del entrenamiento', () => {
  const foto = constante('decide/decide-pesos.js', 'RED_DECIDE').fotos.at(-1);
  const w = desempaca(b64(foto.b64), foto.bloques, foto.bits);
  assert.equal(w.length, 48800);
  assert.ok(escalones(w, flotantes(lee('decide/entrenamiento/pesos.bin'), 48800), foto.bloques) <= 0.7);
});

test('la que escribe: 8.320 números comunes y 128 por cada forma', () => {
  const red = constante('web/red.js', 'RED');
  const tam = red.bloques.map(([n]) => n);
  assert.equal(tam[0] + tam[1] + tam[2], 48 * 128 + 128 + 128 * 16);
  assert.equal(tam[0] + tam[1] + tam[2], 8320);
  assert.equal(tam[3], 128 * [...red.letras].length);
  assert.equal(desempaca(b64(red.b64), red.bloques).length, 8320 + tam[3]);
});

test('la que dibuja: 2.570.827 números, a 6 bits', () => {
  const red = constante('dibujo/pesos.js', 'RED_DIBUJO');
  assert.equal(red.info.numeros, 2570827);
  const n = Object.values(red.pesos()).reduce((s, t) => s + t.length, 0);
  assert.equal(n, 2570827);
});
