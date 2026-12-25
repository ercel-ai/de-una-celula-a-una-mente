// Los 16 primeros intentos de cada comienzo de desarrollo de una cosa, para mirarlos juntos.
//
//   node uno16.js pesos.js clase salida.json       la clase por su número: 11, la bicicleta
//
// Los comienzos son los de resultados/primer-intento. De cada intento: i, el número del comienzo
// por cien, más el del intento; c, la clase; b, los puntos del comienzo; x.p, los que añade, y
// nota, la que se pone la red. Los lee nota_bicis.py.
const fs = require('fs');
const P = require('../../../resultados/primer-intento/programas/comun.js');

const INTENTOS = 16;
const PRIMERA = 3000; // el número de cada búsqueda entra en su semilla

const [pesos, clase, salida] = process.argv.slice(2);
const red = P.abre(pesos);
const intentos = P.leeComienzos('desarrollo')
  .filter((caso) => caso.c === +clase)
  .flatMap((caso) => {
    const { empezado } = P.comienzo(red, caso);
    return Array.from({ length: INTENTOS }, (_, j) => {
      const { pts, nota } = P.busca(red, caso, empezado, 1, PRIMERA + j).mejor();
      return { i: caso.i * 100 + j, c: caso.c, b: empezado, x: { p: P.redondea(pts), nota }, nota };
    });
  });
fs.writeFileSync(salida, JSON.stringify(intentos));
