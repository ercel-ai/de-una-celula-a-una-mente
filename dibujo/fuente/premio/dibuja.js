// Termina al primer intento los comienzos de comienzos_de_valorar.py, para que se valoren.
//
//   node dibuja.js pesos.js nombre salida.json comienzos.json [semilla=9000] [temp=.62] [hasta]
//
// nombre: cómo se llama la red en las valoraciones. Si los comienzos dicen quién los termina (los
// de la quinta tanda), hace los suyos, tantas veces como salga su nombre; si no, uno de cada uno, y
// solo de los `hasta` primeros. Los que no añaden nada no se guardan.
//
// De cada final: a, qué comienzo; k, qué intento; q, el nombre; c, la clase; b, los puntos del
// comienzo; p, los que añade, y n, la nota que se pone la red.
const fs = require('fs');
const C = require('../datos/respaldo/comun.js');

const PARTE_DEL_MINIMO = 0.2; // de C.umbral. La página pide 0,3: aquí se dejan pasar más cortos

const [pesos, nombre, salida, entrada] = process.argv.slice(2);
const [semilla = 9000, temperatura = C.TEMPERATURA, hasta = Infinity] = process.argv
  .slice(6)
  .map(Number);
const { m: motor, Motor } = C.abre(pesos, 64);

function termina(comienzo, intento) {
  const busca = C.busca(motor, Motor, {
    clase: comienzo.c,
    semilla: C.semilla(comienzo.a * 64 + semilla + intento),
    temp: temperatura,
    n: 1,
    desde: comienzo.b.at(-1),
    minimo: C.umbral(comienzo.b) * PARTE_DEL_MINIMO,
  });
  return busca.mejor();
}

const finales = [];
for (const comienzo of JSON.parse(fs.readFileSync(entrada, 'utf8'))) {
  if (comienzo.a >= hasta) break;
  const veces = comienzo.quien ? comienzo.quien.filter((quien) => quien === nombre).length : 1;
  if (!veces) continue;
  C.lee(motor, comienzo.b);
  for (let k = 0; k < veces; k++) {
    const { pts, nota } = termina(comienzo, k);
    if (!pts.length) continue;
    const { a, c, b } = comienzo;
    finales.push({ t: 'red', a, k, q: nombre, c, b, p: C.redondea(pts), n: nota });
  }
}
fs.writeFileSync(salida, JSON.stringify(finales));
console.log(nombre, finales.length);
