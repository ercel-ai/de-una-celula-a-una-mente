// Lo que enseña la página si se le pide ocho veces lo mismo: el primer comienzo de cada cosa,
// terminado ocho veces, y cada una de ellas eligiendo entre 48. Lo mide distancias.py.
//
//   node variedad48.js pesos.js parte de salida.json
//
// Hace un comienzo de cada `de`, desde el número `parte`. De cada uno deja lo mismo que
// variedad.js, el de resultados/primer-intento/programas/, que hace dieciséis intentos sin elegir:
// i, su número;
// c, la cosa; b, los puntos del comienzo, y r, los que se añaden cada vez.
const fs = require('fs');
const path = require('path');

const PRIMER_INTENTO = path.join(__dirname, '..', '..', 'primer-intento', 'programas');
const { abre, busca, comienzo, leeComienzos, redondea } = require(
  path.join(PRIMER_INTENTO, 'comun.js'),
);

const VECES = 8;
const INTENTOS = 48;
const PRIMERA_BUSQUEDA = 5000; // lejos de las de los demás programas, para que el azar sea otro
const DE_UNA_A_OTRA = 7;

const [pesos, parte, de, salida] = process.argv.slice(2);
if (!salida) throw Error('uso: node variedad48.js pesos.js parte de salida.json');
const red = abre(pesos);

const terminados = leeComienzos('prueba')
  .filter((caso) => caso.n === 0)
  .filter((_, orden) => orden % +de === +parte)
  .map((caso) => {
    const { empezado } = comienzo(red, caso);
    const elegidos = Array.from({ length: VECES }, (_, vez) => {
      const numero = PRIMERA_BUSQUEDA + vez * DE_UNA_A_OTRA;
      return redondea(busca(red, caso, empezado, INTENTOS, numero).mejor().pts);
    });
    return { i: caso.i, c: caso.c, b: empezado, r: elegidos };
  });
fs.writeFileSync(salida, JSON.stringify(terminados));
