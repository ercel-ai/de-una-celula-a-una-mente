// Examen grande: 25.600 dibujos no vistos, 100 por clase, con los pesos de 6 bits y el motor de la
// página.
//
//   node examen.js parte de
//
// Hace uno de cada `de` dibujos, desde `parte`: así se reparte entre varios procesos. PESOS
// (variable de entorno): sin decirlo, los de la página. Deja ex<parte>.json donde se lance: por
// dibujo, su número, su clase y, con el 15, 25, 50, 75 y 100 % de lo pintado, tres cifras: cuántas
// clases ve más probables que la buena, cuál dice y con qué seguridad. Las juntan junta.py y
// muestra.js.
const fs = require('fs');
const C = require('./comun.js');

const [parte, de] = process.argv.slice(2).map(Number);
const { m } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js');

const sale = [];
C.examen().forEach((dibujo, i) => {
  if (i % de === parte) sale.push([i, dibujo.c, ...C.examina(m, dibujo)]);
});
fs.writeFileSync(`ex${parte}.json`, JSON.stringify(sale));
