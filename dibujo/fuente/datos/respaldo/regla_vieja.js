// Comprobación posterior (24 dic 2026, 05:44 UTC): 32 intentos enteros, sin podas, y tres maneras
// de elegir entre los mismos: el que la red mejor reconoce al releer; nota + 0,8·ln(reconoce +
// 0,05), y la nota sola.
//
//   node regla_vieja.js parte de [por clase=4] [fracción=.25]
//
// Los casos y PESOS, como en intentos.js. Deja rv<parte>.json donde se lance: una lista de { i, su
// número en el examen; c, la clase; b, el comienzo; o, los puntos del elegido de cada manera }. Los
// juzga regla_vieja.py.
const fs = require('fs');
const C = require('./comun.js');

const [parte, de, porClase = 4, fraccion = 0.25] = process.argv.slice(2).map(Number);
const { m, Motor } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js', 64);

const REGLAS = [
  (dibujo) => dibujo.reconoce,
  // -8 es la nota de los que no caben enteros
  ({ nota, reconoce }) => (nota > -8 ? nota + 0.8 * Math.log(reconoce + 0.05) : -99),
  (dibujo) => dibujo.nota,
];

// El primero de los que más valen según la regla
const elMejor = (dibujos, regla) =>
  dibujos.reduce((mejor, dibujo) => (regla(dibujo) > regla(mejor) ? dibujo : mejor));

function termina(clase, comienzo, semilla) {
  const opciones = {
    clase,
    semilla,
    temp: C.TEMPERATURA,
    n: 32,
    desde: comienzo[comienzo.length - 1],
    minimo: C.umbral(comienzo) * 0.3,
  };
  const dibujos = C.busca(m, Motor, opciones, false)
    .hechos.filter((dibujo) => dibujo.pts.length)
    .map(({ pts, nota }) => ({ pts, nota, reconoce: m.reconoce(pts, clase) }));
  return REGLAS.map((regla) => (dibujos.length ? C.redondea(elMejor(dibujos, regla).pts) : []));
}

const sale = C.comienzos(parte, de, porClase, fraccion).map(({ i, caso, c, comienzo }) => {
  C.lee(m, comienzo);
  return { i, c, b: comienzo, o: termina(c, comienzo, C.semilla(caso * 64 + 500)) };
});
fs.writeFileSync(`rv${parte}.json`, JSON.stringify(sale));
