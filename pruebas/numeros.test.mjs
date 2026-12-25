// Los números de cada red: cuántos son, y que los de la página son los del entrenamiento.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { b64, constante, desempaca, flotantes, lee, LETRAS, texto } from './comun.mjs';

/** Mayor diferencia entre los pesos de la página y los del entrenamiento, en escalones de redondeo. */
function escalones(pagina, original, bloques) {
  let peor = 0;
  let o = 0;
  for (const [n, e] of bloques)
    for (const fin = o + n; o < fin; o++)
      peor = Math.max(peor, Math.abs(pagina[o] - original[o]) / e);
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
  const { final, cruz } = JSON.parse(texto('cuerpo/entrenamiento/RED.json'));
  compara(red.edades.at(-1), `cuerpo/entrenamiento/${final}`);
  compara(red.cruz.at(-1), `cuerpo/entrenamiento/${cruz}`);
});

test('la que caza: 48.800 números, los mismos que salieron del entrenamiento', () => {
  const foto = constante('decide/decide-pesos.js', 'RED_DECIDE').fotos.at(-1);
  const w = desempaca(b64(foto.b64), foto.bloques, foto.bits);
  assert.equal(w.length, 48800);
  assert.ok(
    escalones(w, flotantes(lee('decide/entrenamiento/pesos.bin'), 48800), foto.bloques) <= 0.7,
  );
});

test('la que escribe: 8.320 números comunes y 128 por cada forma, los mismos que salieron del entrenamiento', () => {
  const red = constante('web/red.js', 'RED');
  const tam = red.bloques.map(([n]) => n);
  assert.equal(tam[0] + tam[1] + tam[2], 48 * 128 + 128 + 128 * 16);
  assert.equal(tam[0] + tam[1] + tam[2], 8320);
  assert.equal(tam[3], 128 * [...red.letras].length);
  const w = desempaca(b64(red.b64), red.bloques);
  assert.equal(w.length, 8320 + tam[3]);
  assert.ok(escalones(w, flotantes(lee(`entrenamiento/${LETRAS}`), w.length), red.bloques) <= 0.7);
});

/** Las matrices que guarda el entrenador de La que dibuja, con la marca de «bueno» ya sumada. */
function delEntrenador(fichero) {
  // «DIBP», cuatro cuentas, cuántas matrices y, de cada una, su nombre y sus números
  const b = lee(fichero);
  assert.equal(b.toString('latin1', 0, 4), 'DIBP');
  const matrices = {};
  let o = 40;
  for (let k = b.readInt32LE(36); k > 0; k--) {
    const [largo, filas, columnas] = [0, 4, 8].map((x) => b.readInt32LE(o + x));
    const nombre = b.toString('latin1', o + 12, o + 12 + largo);
    o += 12 + largo;
    matrices[nombre] = flotantes(b.subarray(o), filas * columnas);
    o += 4 * filas * columnas;
  }
  assert.equal(o, b.length);
  // Al entrenar, cada dibujo lleva una marca: ninguna, bueno, regular o flojo. La página siempre
  // pide uno bueno, así que la marca va ya sumada a la de cada cosa.
  const marcas = matrices['eq.weight'];
  assert.equal(marcas.length, 4 * 256);
  delete matrices['eq.weight'];
  matrices['ec.weight'] = matrices['ec.weight'].map((x, i) => x + marcas[256 + (i % 256)]);
  return matrices;
}

for (const [cual, pesos, completos] of [
  ['la de ahora', 'dibujo/pesos.js', 'dibujo/fuente/pesos-completos.bin'],
  ...['tercera', 'segunda'].map((antes) => {
    const carpeta = `dibujo/registros/${antes}-red`;
    return [`la ${antes} red`, `${carpeta}/pesos.js`, `${carpeta}/pesos-completos.bin`];
  }),
])
  test(`la que dibuja, ${cual}: 4.427.020 números, los del entrenamiento redondeados a 6 bits`, () => {
    const red = constante(pesos, 'RED_DIBUJO');
    const pagina = red.pesos();
    const redondeadas = new Set(red.datos.qm.map(([nombre]) => nombre));
    let numeros = 0;
    for (const [nombre, v] of Object.entries(delEntrenador(completos))) {
      const w = pagina[nombre];
      assert.equal(w.length, v.length, nombre);
      numeros += v.length;
      // Los sesgos y las matrices diminutas van sin redondear: tienen que ser los mismos números.
      if (!redondeadas.has(nombre)) {
        assert.ok(
          v.every((x, i) => x === w[i]),
          nombre,
        );
        continue;
      }
      // Al redondear se corrigen unos números con otros, así que se compara la matriz entera: su
      // coseno.
      let [vw, vv, ww] = [0, 0, 0];
      for (let i = 0; i < v.length; i++)
        ((vw += v[i] * w[i]), (vv += v[i] ** 2), (ww += w[i] ** 2));
      const coseno = vw / Math.sqrt(vv * ww);
      // La que sale peor es ry, entre 0,989 y 0,991 según la red; todas las demás pasan de 0,997.
      assert.ok(coseno > (nombre === 'ry.weight' ? 0.985 : 0.997), `${nombre}: coseno ${coseno}`);
    }
    assert.equal(numeros, 4427020);
  });
