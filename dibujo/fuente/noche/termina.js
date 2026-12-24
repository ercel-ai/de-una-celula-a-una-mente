// Termina cada comienzo K veces, sin elegir, para que los revisores pongan nota a los finales.
//
//   MOTOR=…/primera-red/motor.js node termina.js ar1.json te0.json pesos.js K parte de [temp=.62]
//
// Lee los comienzos de arranques.py y termina los de tipo "red": uno de cada `de`, desde `parte`,
// para repartirlos entre varios procesos. La cosa que dibuja la elige como la página, entre lo que
// ve la red; a veces, la que era de verdad.
// Deja una lista con un objeto por final: a, qué comienzo; k, qué intento; c, la clase; b, los
// puntos del comienzo; p, los que añade, y n, cuánto reconoce la red el dibujo entero al releerlo.
const C = require('../datosweb/comun.js');
const fs = require('fs');

const [entrada, salida, pesos] = process.argv.slice(2, 5);
const [K, parte, de, temperatura = C.TEMPERATURA] = process.argv.slice(5).map(Number);
const PARTE_DE_VERDAD = 0.4; // de las veces, la clase es la que dibujaba la persona
const MAX_PUNTOS = 155;

const { m: motor } = C.abre(pesos, 32);
const { m: relee } = C.abre(pesos, 1);
const azar = C.azar(7919 * (parte + 1) + K);

const finales = [];
JSON.parse(fs.readFileSync(entrada, 'utf8')).forEach((comienzo, i) => {
  if (i % de !== parte || comienzo.t !== 'red') return;
  C.lee(motor, comienzo.b);
  let clase = C.sorteaClase(motor.probs().slice(), azar);
  if (comienzo.c >= 0 && azar() < PARTE_DE_VERDAD) clase = comienzo.c;
  const encargos = Array.from({ length: K }, (_, k) => ({
    clase,
    semilla: C.semilla(i * 977 + k * 40503 + 1),
    temp: temperatura,
  }));
  C.dibuja(motor, encargos).forEach((dibujo, k) => {
    const p = C.redondea(dibujo.puntos);
    if (!p.length || comienzo.b.length + p.length > MAX_PUNTOS) return;
    C.lee(relee, comienzo.b.concat(p));
    const reconoce = +relee.probs()[clase].toFixed(4);
    finales.push({ t: 'red', a: i, k, c: clase, b: comienzo.b, p, n: reconoce });
  });
});
fs.writeFileSync(salida, JSON.stringify(finales));
console.log(parte, finales.length);
