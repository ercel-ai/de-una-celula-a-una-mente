// Los 16 primeros intentos de una red en un comienzo de cada cosa, sin elegir ninguno. Para ver si
// dibuja siempre lo mismo: lo cuenta variedad.py.
//
//   node variedad.js pesos.js parte de salida.json
//
// Hace un comienzo de cada `de`, desde el número `parte`, del primero de cada cosa de la prueba.
// De cada uno deja: i, su número; c, la cosa; b, los puntos del comienzo, y r, los que añade cada
// uno de los 16 intentos.
const fs = require('fs');
const { abre, busca, comienzo, leeComienzos, redondea } = require('./comun.js');

const INTENTOS = 16;
const PRIMERA_BUSQUEDA = 1000; // lejos de las de termina.js, para que el azar sea otro

const [pesos, parte, de, salida] = process.argv.slice(2);
if (!salida) throw Error('uso: node variedad.js pesos.js parte de salida.json');
const red = abre(pesos);

const terminados = leeComienzos('prueba')
  .filter((caso) => caso.n === 0)
  .filter((_, orden) => orden % +de === +parte)
  .map((caso) => {
    const { empezado } = comienzo(red, caso);
    const intentos = Array.from({ length: INTENTOS }, (_, j) =>
      redondea(busca(red, caso, empezado, 1, PRIMERA_BUSQUEDA + j).mejor().pts),
    );
    return { i: caso.i, c: caso.c, b: empezado, r: intentos };
  });
fs.writeFileSync(salida, JSON.stringify(terminados));
