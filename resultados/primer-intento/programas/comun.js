// Lo que comparten los programas que dibujan: abrir una red, leer un comienzo y buscarle un final
// como la página. Se usa con require; no se lanza. El motor y la búsqueda son los de
// dibujo/fuente, sin tocar nada.
//
// DATOS (variable de entorno): la carpeta de resultados de otra prueba con los mismos ficheros.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const DATOS = process.env.DATOS ?? path.join(__dirname, '..'); // resultados/primer-intento
const REPOSITORIO = path.join(__dirname, '..', '..', '..');
const RESPALDO = path.join(REPOSITORIO, 'dibujo', 'fuente', 'datos', 'respaldo');
const C = require(path.join(RESPALDO, 'comun.js'));

const RAMAS = 64; // dibujos que el motor puede llevar a la vez
const PARTE_DEL_MINIMO = 0.3; // de C.umbral, la que pide la búsqueda de la página

// La red de un pesos.js: m, el motor, y Motor, su clase
exports.abre = (pesos) => C.abre(pesos, RAMAS);

// Un grupo de comienzos.json: de la carpeta donde se lanza o, si no está, de los guardados
exports.leeComienzos = (grupo) => {
  const aqui = 'comienzos.json';
  const texto = fs.existsSync(aqui)
    ? fs.readFileSync(aqui)
    : zlib.gunzipSync(fs.readFileSync(path.join(DATOS, 'comienzos.json.gz')));
  const comienzos = JSON.parse(texto)[grupo];
  if (!comienzos) throw Error(`no hay ningún grupo que se llame ${grupo}`);
  return comienzos;
};

// Pone el dibujo de la persona al tamaño de la página, lo parte y da a leer el comienzo a la red.
// empezado: los puntos del comienzo; resto: los que puso después la persona
exports.comienzo = (red, caso) => {
  const xy = caso.d.flatMap(([x, y]) => [x, y]);
  const pluma = caso.d.map(([, , empieza]) => empieza);
  const dibujo = C.coloca(xy, pluma);
  const empezado = dibujo.slice(0, caso.k);
  C.lee(red.m, empezado);
  return { empezado, resto: dibujo.slice(caso.k) };
};

// La búsqueda de la página, acabada. `busqueda` es su número: con otro, sale otro azar
exports.busca = (red, caso, empezado, intentos, busqueda) =>
  C.busca(red.m, red.Motor, {
    clase: caso.c,
    semilla: C.semilla(caso.i * 64 + busqueda),
    temp: C.TEMPERATURA,
    n: intentos,
    desde: empezado[empezado.length - 1],
    minimo: C.umbral(empezado) * PARTE_DEL_MINIMO,
  });

// Con dos decimales
exports.redondea = (puntos) =>
  puntos.map(([x, y, empieza]) => [+x.toFixed(2), +y.toFixed(2), empieza ? 1 : 0]);
