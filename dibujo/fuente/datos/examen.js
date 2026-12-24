// Cuánto acierta la red, con los pesos y el motor de la página, según la parte del dibujo que ha
// visto.
//
//   node examen.js [parte=0] [de=1]       examen.sh lo reparte en tres y hace la cuenta
//
// Lee registros/examen/examen.json, de examen.py: uno de cada `de` dibujos, desde `parte`. Imprime
// n, cuántos; F, las partes que se le enseñan, de lo pintado; y a, por cada una, en cuántos la cosa
// buena está la primera, entre las tres primeras y entre las diez primeras.
const fs = require('fs');
const C = require('./respaldo/comun.js');

const DIBUJO = __dirname + '/../../';
const MAX_PUNTOS = 159; // los que lee la red
const PUESTOS = [1, 3, 10];

const [parte = 0, de = 1] = process.argv.slice(2).map(Number);
const { m: motor } = C.abre(DIBUJO + 'pesos.js');
const examen = JSON.parse(fs.readFileSync(DIBUJO + 'registros/examen/examen.json')).filter(
  (_, i) => i % de === parte,
);
const aciertos = C.PARTES.map(() => PUESTOS.map(() => 0));
for (const [clase, dibujo] of examen) {
  const puntos = dibujo.slice(0, MAX_PUNTOS);
  C.lee(motor, puntos);
  C.PARTES.forEach((visto, k) => {
    const probs = motor.probs(C.hasta(puntos, visto));
    const delante = probs.filter((p) => p > probs[clase]).length;
    PUESTOS.forEach((puesto, j) => (aciertos[k][j] += delante < puesto ? 1 : 0));
  });
}
console.log(JSON.stringify({ n: examen.length, F: C.PARTES, a: aciertos }));
