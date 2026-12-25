// Los 1.024 comienzos de la prueba, terminados con la búsqueda de la página empezando 4, 16, 32, 48
// y 64 dibujos, y con 48 eligiendo solo por la nota, sin volver a mirarlos. Para saber cuánto
// aporta elegir: lo cuenta intentos.py.
//
//   node intentos.js pesos.js parte de salida.json
//
// Hace un comienzo de cada `de`, desde el número `parte`. De cada uno deja: i, su número; c, la
// cosa; b, los puntos del comienzo; los que se añaden con cada número de intentos, y en `sola`, los
// que se añaden eligiendo solo por la nota. Un solo intento, y los mismos 48, los da termina.js.
const fs = require('fs');
const { abre, busca, comienzo, leeComienzos, redondea } = require('./comun.js');

const POR_COSA = 4; // los comienzos de las 256 cosas; los demás son de la comparación con Google
const BUSQUEDAS = { 4: 9, 16: 18, 32: 27, 48: 37, 64: 45 }; // por intentos, el número de búsqueda

const [pesos, parte, de, salida] = process.argv.slice(2);
if (!salida) throw Error('uso: node intentos.js pesos.js parte de salida.json');
const red = abre(pesos);

const mejorNota = (acabados) => acabados.reduce((a, b) => (b.nota > a.nota ? b : a));

function termina(caso) {
  const { empezado } = comienzo(red, caso);
  const terminado = { i: caso.i, c: caso.c, b: empezado };
  for (const [intentos, numero] of Object.entries(BUSQUEDAS)) {
    const busqueda = busca(red, caso, empezado, +intentos, numero);
    // mejor() suma a la nota lo que reconoce al releer: esto hay que mirarlo antes
    const porLaNota = !busqueda.acabado() && redondea(mejorNota(busqueda.hechos).pts);
    terminado[intentos] = redondea(busqueda.mejor().pts);
    if (intentos === '48') terminado.sola = porLaNota || terminado[48];
  }
  return terminado;
}

const terminados = leeComienzos('prueba')
  .filter((caso) => caso.n < POR_COSA)
  .filter((_, orden) => orden % +de === +parte)
  .map(termina);
fs.writeFileSync(salida, JSON.stringify(terminados));
