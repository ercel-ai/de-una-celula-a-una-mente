// Los comienzos de un grupo, colocados como en la página, en un fichero que lee el entrenador.
//
//   node lista.js desarrollo des.bin [uno]      con `uno`, solo el primero de cada cosa
//
// Salen de comienzos.json, de donde se lance o, si no está, de resultados/variedad. De cada
// comienzo: la cosa y cuántos puntos tiene, enteros de 32 bits, y de cada punto x, y y si empieza
// trazo, en coma flotante de 32. Lo usa tanda.sh, con --lista.
const fs = require('fs');
const path = require('path');

const RESULTADOS = path.join(__dirname, '../../../resultados');
process.env.DATOS ??= path.join(RESULTADOS, 'variedad');
const { leeComienzos } = require(path.join(RESULTADOS, 'primer-intento/programas/comun.js'));
const { coloca } = require('../datos/respaldo/comun.js');

const [grupo, salida, uno] = process.argv.slice(2);
const comienzos = leeComienzos(grupo).filter((caso) => !uno || caso.n === 0);
const trozos = comienzos.flatMap((caso) => {
  const xy = caso.d.flatMap(([x, y]) => [x, y]);
  const pluma = caso.d.map(([, , empieza]) => empieza);
  const empezado = coloca(xy, pluma).slice(0, caso.k);
  return [
    Buffer.from(Int32Array.of(caso.c, empezado.length).buffer),
    Buffer.from(Float32Array.from(empezado.flat()).buffer),
  ];
});
fs.writeFileSync(salida, Buffer.concat(trozos));
console.log(comienzos.length);
