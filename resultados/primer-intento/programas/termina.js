// Termina los comienzos de un grupo con el motor, la búsqueda y la temperatura de la página: con un
// solo intento y eligiendo entre 48.
//
//   node termina.js pesos.js grupo parte de salida.json [solo]
//
// pesos.js: la red. grupo: desarrollo, prueba o flojas, de comienzos.json. Hace un comienzo de cada
// `de`, desde el número `parte`, para repartirlos entre varios procesos: lo hace termina.sh. Con
// `solo` no busca entre 48.
//
// De cada comienzo deja: i, su número; c, la cosa; b, los puntos del comienzo al tamaño de la
// página; n1 y n48, lo que termina la red; persona, lo que puso quien lo empezó. En n1 y n48: p,
// los puntos que añade; ya, 1 si da por acabado el comienzo, y nota, la que se pone.
//
// Los comienzos se leen de la carpeta donde se lanza o, si no están, de los guardados.
const fs = require('fs');
const { abre, busca, comienzo, leeComienzos, redondea } = require('./comun.js');

const INTENTOS = 48;
const BUSQUEDA_DE_1 = 1; // el número de cada búsqueda entra en su semilla
const BUSQUEDA_DE_48 = 37;

const [pesos, grupo, parte, de, salida, solo] = process.argv.slice(2);
if (!salida) throw Error('uso: node termina.js pesos.js grupo parte de salida.json [solo]');
const red = abre(pesos);

function unFinal(caso, empezado, intentos, busqueda) {
  const mejor = busca(red, caso, empezado, intentos, busqueda).mejor();
  return {
    p: redondea(mejor.pts),
    ya: mejor.acabado ? 1 : 0,
    nota: +mejor.nota.toFixed(4),
  };
}

const terminados = leeComienzos(grupo)
  .filter((_, orden) => orden % +de === +parte)
  .map((caso) => {
    const { empezado, resto } = comienzo(red, caso);
    return {
      i: caso.i,
      c: caso.c,
      b: empezado,
      n1: unFinal(caso, empezado, 1, BUSQUEDA_DE_1),
      n48: solo ? null : unFinal(caso, empezado, INTENTOS, BUSQUEDA_DE_48),
      persona: resto,
    };
  });
fs.writeFileSync(salida, JSON.stringify(terminados));
