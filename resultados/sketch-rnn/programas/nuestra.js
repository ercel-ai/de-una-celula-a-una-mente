// La parte de «La que dibuja»: termina los comienzos con el motor y la búsqueda de la página, y los
// pesos de la segunda red, que es la que había entonces.
//
// node nuestra.js parte de salida.json
//   los comienzos de la prueba, con un intento y con una búsqueda de 48, a la temperatura de la
//   página. De cada uno: i; b, el comienzo al tamaño de la página; n1 y n48, lo que termina
//   ella; persona, lo que puso quien lo empezó. En n1 y n48: p, los puntos que añade; ya, 1 si da
//   por acabado el comienzo; nota, la que se pone
// node nuestra.js parte de salida.json 0.1,0.2,0.3,0.4,0.5,0.62,0.8
//   los comienzos de ajuste, a esas temperaturas. De cada uno: i; c, la cosa; temperaturas; b; y,
//   por cada temperatura, uno, cuatro intentos sueltos, y n48, una búsqueda de 48
//
// Hace un comienzo de cada `de`, desde el número `parte`, para repartirlos entre varios procesos.
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const DATOS = path.join(__dirname, '..'); // resultados/sketch-rnn
const DIBUJO = path.join(DATOS, '..', '..', 'dibujo');
const comun = require(path.join(DIBUJO, 'fuente', 'datos', 'respaldo', 'comun.js'));

const TEMPERATURA_PAGINA = 0.62;
const INTENTOS = 48;
const RAMAS = 64; // dibujos que el motor puede llevar a la vez
const SUELTOS = 4; // intentos de uno en uno a cada temperatura

const { m: motor, Motor } = comun.abre(
  path.join(DIBUJO, 'registros', 'segunda-red', 'pesos.js'),
  RAMAS,
);

// Un fichero de datos, comprimido o no: de aquí o, si no está, de los guardados
function leeJson(nombre) {
  const rutas = ['.', DATOS].flatMap((d) => [path.join(d, nombre), path.join(d, `${nombre}.gz`)]);
  const ruta = rutas.find((r) => fs.existsSync(r));
  if (!ruta) throw Error(`no está ${nombre}, ni aquí ni en ${DATOS}`);
  const bytes = fs.readFileSync(ruta);
  return JSON.parse(ruta.endsWith('.gz') ? zlib.gunzipSync(bytes) : bytes);
}

// Lo mínimo que hay que pintar para que cuente como añadir algo, en puntos de la página: menos
// cuanto más pintado esté ya. Es la cuenta de la página
function minimoQueAnadir(puntos) {
  let pintado = 0;
  for (let i = 1; i < puntos.length; i++) {
    const [x, y, empieza] = puntos[i];
    if (!empieza) pintado += Math.hypot(x - puntos[i - 1][0], y - puntos[i - 1][1]);
  }
  return Math.min(150, Math.max(30, 190 - 0.4 * pintado)) * 0.3;
}

// Una semilla distinta para cada búsqueda. `i`, el comienzo; `busqueda`, su número, menor que 64
const semillaDe = (i, busqueda) => ((i * 64 + busqueda) * 2654435761) >>> 0;

// El mejor final entre `intentos`, con la búsqueda de la página. El motor ya tiene que haber
// leído `comienzo`
function termina(cosa, comienzo, intentos, temperatura, semilla) {
  const busca = new Motor.Busca(motor, {
    clase: cosa,
    semilla,
    temp: temperatura,
    n: intentos,
    desde: comienzo[comienzo.length - 1],
    minimo: minimoQueAnadir(comienzo),
  });
  while (busca.vivos.size) {
    const avanzan = motor.e.paso(); // da un punto a cada dibujo empezado; dice a cuántos
    if (!avanzan) break;
    // de cada uno: rama, x, y, si llega levantado, logaritmo de su probabilidad y si acaba
    const pasos = motor.f(3, 6 * avanzan);
    for (let k = 0; k < 6 * avanzan; k += 6)
      busca.recibe(pasos[k], pasos[k + 1], pasos[k + 2], pasos[k + 3], pasos[k + 5]);
    busca.criba();
  }
  return busca.mejor();
}

const redondea = (puntos, decimales) =>
  puntos.map(([x, y, empieza]) => [+x.toFixed(decimales), +y.toFixed(decimales), empieza ? 1 : 0]);

// Un comienzo de la prueba: un intento y una búsqueda de 48, a la temperatura de la página
function prueba(caso, comienzo, dibujo) {
  const unFinal = (intentos, busqueda) => {
    const mejor = termina(
      caso.c,
      comienzo,
      intentos,
      TEMPERATURA_PAGINA,
      semillaDe(caso.i, busqueda),
    );
    return {
      p: redondea(mejor.pts, 2),
      ya: mejor.acabado ? 1 : 0,
      nota: +mejor.nota.toFixed(4),
    };
  };
  return {
    i: caso.i,
    b: comienzo,
    n1: unFinal(1, 1),
    n48: unFinal(INTENTOS, 37),
    persona: dibujo.slice(caso.k),
  };
}

// Un comienzo de ajuste: a cada temperatura, cuatro intentos sueltos y una búsqueda de 48
function aTemperaturas(caso, comienzo, temperaturas) {
  const unFinal = (intentos, temperatura, busqueda) =>
    redondea(termina(caso.c, comienzo, intentos, temperatura, semillaDe(caso.i, busqueda)).pts, 1);
  return {
    i: caso.i,
    c: caso.c,
    temperaturas,
    b: comienzo,
    uno: temperaturas.map((temperatura, k) =>
      Array.from({ length: SUELTOS }, (_, s) => unFinal(1, temperatura, k * SUELTOS + s)),
    ),
    n48: temperaturas.map((temperatura, k) => unFinal(INTENTOS, temperatura, k + 40)),
  };
}

const [parte, de] = process.argv.slice(2, 4).map(Number);
const [salida, lista] = process.argv.slice(4);
if (!salida) throw Error('uso: node nuestra.js parte de salida.json [temperaturas]');
const temperaturas = lista && lista.split(',').map(Number);
const casos = leeJson('comienzos.json')[temperaturas ? 'ajuste' : 'prueba'];
const terminados = casos
  .filter((_, orden) => orden % de === parte)
  .map((caso) => {
    const xy = caso.d.flatMap(([x, y]) => [x, y]);
    const dibujo = comun.coloca(
      xy,
      caso.d.map((punto) => punto[2]),
    );
    const comienzo = dibujo.slice(0, caso.k);
    motor.prefijo(Float32Array.from(comienzo.flat()));
    return temperaturas
      ? aTemperaturas(caso, comienzo, temperaturas)
      : prueba(caso, comienzo, dibujo);
  });
fs.writeFileSync(salida, JSON.stringify(terminados));
