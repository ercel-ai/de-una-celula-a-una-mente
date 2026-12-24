// Lo que pasa cuando se le pide algo por su nombre: 160 comienzos de personas, a cada uno se le
// pide una de 19 cosas, por turno, con la búsqueda de la página y la nota que se pone.
//
//   node pide.js [comienzos.json]
//
// Los comienzos llevan los puntos en red, en b o en f; sin decirlo, arr2.json de los registros,
// visto desde donde se lance. PESOS (variable de entorno): sin decirlo, los de la página. Escribe
// las notas repartidas y deja pide.json: ES, los nombres, y L, de cada comienzo: red, sus puntos;
// c, la clase pedida; nota; ya, si lo acabó, y pts, lo que añade.
const fs = require('fs');
const C = require('./comun.js');

const { m, R, Motor } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js', 64);
const ES = R.ES;
const COMIENZOS = JSON.parse(
  fs.readFileSync(process.argv[2] || '../../../registros/noche/a-ciegas/arr2.json'),
);
const NOMBRES =
  'jirafa,gato,coche,bicicleta,casa,perro,árbol,dragón,pulpo,velero,guitarra,flor,pez,elefante,' +
  'avión,castillo,sol,caballo,barco,tetera';
// las que conoce la red: «barco» no es una de ellas
const PEDIDAS = NOMBRES.split(',')
  .map((nombre) => ES.indexOf(nombre))
  .filter((clase) => clase >= 0);

function pide(clase, comienzo, semilla) {
  C.lee(m, comienzo);
  const mejor = C.busca(m, Motor, {
    clase,
    semilla,
    temp: C.TEMPERATURA,
    n: 48,
    desde: comienzo[comienzo.length - 1],
    minimo: C.umbral(comienzo) * 0.3,
  }).mejor();
  return { red: comienzo, c: clase, nota: mejor.nota, ya: !!mejor.acabado, pts: mejor.pts };
}

const sale = [];
for (let i = 0; i < 160; i++) {
  const { red, b, f } = COMIENZOS[(i * 37 + 5) % COMIENZOS.length];
  sale.push(pide(PEDIDAS[i % PEDIDAS.length], red || b || f, C.semilla(i * 977 + 11)));
}
fs.writeFileSync('pide.json', JSON.stringify({ ES, L: sale }));

const notas = sale.map((final) => final.nota).sort((a, b) => a - b);
const REPARTO = [0.05, 0.1, 0.25, 0.5, 0.75];
console.log(
  REPARTO.map((parte) => notas[Math.floor(parte * notas.length)].toFixed(2)).join(' '),
  'menos de 0:',
  notas.filter((nota) => nota < 0).length,
  'menos de 0,8:',
  notas.filter((nota) => nota < 0.8).length,
  'de',
  notas.length,
);
