// El control de quién dibuja y quién elige: «La que dibuja» lee los 48 finales de sketch-rnn de
// cada comienzo, les pone su nota y mira si los reconoce, como hace con los suyos. Y hace 48 suyos
// sin abandonar ninguno a medias, para que se pueda elegir entre ellos con la regla de sketch-rnn.
//
// node quien_elige.js parte de salida.json [pesos.js]
//   lee comienzos.json y suyos.json, que deja `quien_elige.py prepara`. Hace un comienzo de cada
//   `de`, desde el número `parte`. De cada uno: i; suyos y nuestros, sus 48 finales. De cada final:
//   nota    la que se pone la red al levantar el lápiz. Es -8 si no lo da por acabado o no le cabe
//           entero, y -9 si apenas añade nada, como en la página
//   ve      lo que cree que es, la cosa que se pedía, al leerlo entero sin saber qué se pedía (de 0
//           a 1). Solo en los que tienen nota
//   y en los nuestros, además, p, los puntos que añade; logp, la suma de los logaritmos de la
//   probabilidad de cada paso, y fin, si levantó el lápiz
//
// node quien_elige.js comprueba [pesos.js]
//   que leer un final ya hecho da la misma nota que cuando lo dibujó
//
// pesos.js: la red. Si no se dice, la segunda, que es la que había entonces. Con la tercera se usa
// en
// ../con-la-tercera-red/ y en ../../primer-intento/mismo-elector/, y con la cuarta, en
// ../../variedad/
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const DATOS = path.join(__dirname, '..'); // resultados/sketch-rnn
const DIBUJO = path.join(DATOS, '..', '..', 'dibujo');
const comun = require(path.join(DIBUJO, 'fuente', 'datos', 'respaldo', 'comun.js'));

const INTENTOS = 48;
const CABEN = 159; // puntos que lee la red, contando el comienzo
const [SIN_ACABAR, SIN_ANADIR] = [-8, -9];
const ordenes = process.argv.slice(2);
const comprueba = ordenes[0] === 'comprueba';
const [parte, de, salida] = ordenes; // con `comprueba` no hacen falta
const pesos =
  ordenes[comprueba ? 1 : 3] ?? path.join(DIBUJO, 'registros', 'segunda-red', 'pesos.js');
const { m: motor } = comun.abre(pesos, INTENTOS);

function leeJson(nombre) {
  const rutas = ['.', DATOS].flatMap((d) => [path.join(d, nombre), path.join(d, `${nombre}.gz`)]);
  const ruta = rutas.find((r) => fs.existsSync(r));
  if (!ruta) throw Error(`no está ${nombre}, ni aquí ni en ${DATOS}`);
  const bytes = fs.readFileSync(ruta);
  return JSON.parse(ruta.endsWith('.gz') ? zlib.gunzipSync(bytes) : bytes);
}

// El largo de lo pintado, sin los saltos entre trazos
function pintado(puntos) {
  let largo = 0;
  for (let i = 1; i < puntos.length; i++) {
    const [x, y, empieza] = puntos[i];
    if (!empieza) largo += Math.hypot(x - puntos[i - 1][0], y - puntos[i - 1][1]);
  }
  return largo;
}
const anadeAlgo = (comienzo, puntos) =>
  pintado([comienzo.at(-1), ...puntos]) >
  Math.min(150, Math.max(30, 190 - 0.4 * pintado(comienzo))) * 0.3;

const nace = (clase, semilla) => motor.nace({ clase, semilla, temp: comun.TEMPERATURA });

// La nota que se pone la red al final de cada dibujo ya hecho. Se le obliga a dar esos puntos, uno
// a uno, y se le pregunta qué nota espera después del último
function ponNotas(clase, comienzo, finales) {
  const notas = finales.map(() => SIN_ACABAR);
  const dibuja = new Map(); // el hueco del motor: qué final va dando
  finales.forEach((final, cual) => {
    if (final.fin && comienzo.length + final.p.length < CABEN) dibuja.set(nace(clase, 0), cual);
  });
  for (let dados = 0; dibuja.size; dados++) {
    motor.e.paso();
    for (const [hueco, cual] of dibuja) {
      const puntos = finales[cual].p;
      if (dados === puntos.length) {
        notas[cual] = motor.e.promete(hueco);
        motor.e.mata(hueco);
        dibuja.delete(hueco);
        continue;
      }
      const [x, y, empieza] = puntos[dados];
      const enteros = [...comienzo, ...puntos.slice(0, dados + 1)];
      const anterior = enteros.at(-2);
      const inicio = enteros.findLast((punto) => punto[2]) ?? enteros[0];
      motor.e.fuerza(hueco, x, y, anterior[0], anterior[1], inicio[0], inicio[1], empieza);
    }
  }
  return notas;
}

// 48 finales de los nuestros, cada uno por su cuenta
function dibujaNuestros(clase, semilla) {
  const finales = new Map();
  for (let k = 0; k < INTENTOS; k++)
    finales.set(nace(clase, (semilla + k * 40503) >>> 0), { p: [], logp: 0, fin: false, nota: 0 });
  for (;;) {
    const pasos = comun.paso(motor);
    if (!pasos.length) return [...finales.values()];
    for (const { rama, x, y, empieza, logp, fin } of pasos) {
      const final = finales.get(rama);
      final.logp += logp;
      if (fin === 1) Object.assign(final, { fin: true, nota: x });
      else final.p.push([x, y, empieza]);
    }
  }
}

function valora(clase, comienzo, finales, notas) {
  return finales.map((final, k) => {
    if (notas[k] === SIN_ACABAR) return { nota: SIN_ACABAR };
    if (!anadeAlgo(comienzo, final.p)) return { nota: SIN_ANADIR };
    return { nota: notas[k], ve: motor.reconoce(final.p, clase) };
  });
}

const semillaDe = (i) => comun.semilla(i * 64 + 50); // la 50: no la usa nuestra.js

function unComienzo(caso, suyos) {
  const { c: clase, b: comienzo } = caso;
  comun.lee(motor, comienzo);
  const suyosValorados = valora(clase, comienzo, suyos, ponNotas(clase, comienzo, suyos));
  const nuestros = dibujaNuestros(clase, semillaDe(caso.i));
  const suNota = nuestros.map((final) => (final.fin ? final.nota : SIN_ACABAR));
  const nuestrosValorados = valora(clase, comienzo, nuestros, suNota);
  return {
    i: caso.i,
    suyos: suyosValorados,
    nuestros: nuestros.map(({ p, logp, fin }, k) => ({
      ...nuestrosValorados[k],
      p: p.map(([x, y, empieza]) => [+x.toFixed(2), +y.toFixed(2), empieza]),
      logp,
      fin,
    })),
  };
}

const casos = leeJson('terminados.json'); // aquí el comienzo ya va al tamaño de la página
if (comprueba) {
  let mayor = 0;
  for (const caso of casos.slice(0, 20)) {
    comun.lee(motor, caso.b);
    const finales = dibujaNuestros(caso.c, semillaDe(caso.i)).filter(
      (final) => final.fin && caso.b.length + final.p.length < CABEN,
    );
    const notas = ponNotas(caso.c, caso.b, finales);
    finales.forEach((final, k) => (mayor = Math.max(mayor, Math.abs(final.nota - notas[k]))));
  }
  console.log(`la mayor diferencia entre las dos notas: ${mayor}`);
  if (mayor) process.exit(1);
} else {
  if (!salida) throw Error('uso: node quien_elige.js parte de salida.json [pesos.js]');
  const suyos = leeJson('suyos.json');
  const mios = casos.filter((_, orden) => orden % de === +parte);
  fs.writeFileSync(salida, JSON.stringify(mios.map((caso) => unComienzo(caso, suyos[caso.i]))));
}
