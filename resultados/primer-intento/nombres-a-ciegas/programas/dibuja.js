// Otro primer intento de las dos redes nuestras en los 752 comienzos de la comparación con Google,
// con un azar que no se había usado: los dibujos de la tanda «otro azar».
//
//   node dibuja.js nueva.js anterior.js [otro-azar.json]
//
// nueva.js y anterior.js: los pesos.js de cada red. Con el motor, la búsqueda y la temperatura de
// la página. Deja { nueva, anterior }: por cada comienzo, en el orden de terminados.json, los
// puntos que añade.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PRIMER_INTENTO = path.join(__dirname, '..', '..');
const { abre, redondea } = require(path.join(PRIMER_INTENTO, 'programas', 'comun.js'));
const RESPALDO = path.join(PRIMER_INTENTO, '..', '..', 'dibujo', 'fuente', 'datos', 'respaldo');
const { busca, lee, TEMPERATURA, umbral } = require(path.join(RESPALDO, 'comun.js'));

const PARTE_DEL_MINIMO = 0.3; // de umbral(), la que pide la búsqueda de la página
const semilla = (orden) => (777001 + orden * 7919) >>> 0;

const [nueva, anterior, salida = 'otro-azar.json'] = process.argv.slice(2);
if (!anterior) throw Error('uso: node dibuja.js nueva.js anterior.js [otro-azar.json]');

const guardados = fs.readFileSync(path.join(PRIMER_INTENTO, 'terminados.json.gz'));
const comienzos = JSON.parse(zlib.gunzipSync(guardados)).prueba.filter((x) => x.f);

function unIntentoDe(pesos) {
  const red = abre(pesos);
  return comienzos.map(({ b: empezado, c: clase }, orden) => {
    lee(red.m, empezado);
    const mejor = busca(red.m, red.Motor, {
      clase,
      semilla: semilla(orden),
      temp: TEMPERATURA,
      n: 1,
      desde: empezado[empezado.length - 1],
      minimo: umbral(empezado) * PARTE_DEL_MINIMO,
    }).mejor();
    return redondea(mejor.pts);
  });
}

fs.writeFileSync(
  salida,
  JSON.stringify({ nueva: unIntentoDe(nueva), anterior: unIntentoDe(anterior) }),
);
