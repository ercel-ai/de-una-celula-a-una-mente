// Lo que vería un visitante: carga motor.js y pesos.js de una carpeta de la pieza y repite, con
// varias semillas, lo que hace la página para terminar un dibujo (dibujo.js: trabajos, intenta,
// releido, elige y «gana»). Vale para las tres redes. La primera trae su motor, porque es de otro
// tamaño; si en la carpeta no hay ninguno, se usa el de la pieza.
//
//   node visitante.js <carpeta de la pieza> <comienzos.json> <salida.json> [semillas=8] [parte/de]
//                     [regla.js]
//   INTENTOS=32       con cuántos dibujos empieza a buscar la idea favorita: 48 (si no se dice) en
//                     un ordenador, 32 en móvil. Sin búsqueda son siempre 32
//   REGLA=vieja       elige como la quinta versión, aunque el motor sepa buscar
//   SEM0=100          mueve las semillas
//   FAVORITOS=no      no multiplica a mano lo que más se dibuja
//
// Desde la sexta versión el motor trae la clase Busca, y entonces se hace la búsqueda de la página:
// varios dibujos a la vez, abandona a medias los que prometen poco y vuelve a mirar los ocho
// mejores antes de elegir. Si no la trae, hace los intentos enteros y elige releyéndolos.
//
// regla.js (opcional, solo sin búsqueda): module.exports=({b,p,c,probs,motor,largo,um})=>nota.
// b: lo empezado; p: lo añadido; c: la clase; probs: lo que ve la red al releerlo sin saber qué
// quería dibujar; motor: el que lo ha releído; largo(punto,puntos): lo que pintan unos puntos; um:
// lo que hay que pintar para que cuente. Sin ella, la nota es la de la quinta versión.
//
// Los comienzos son como los de arranques_ab.py. Deja, por comienzo y semilla: a, el comienzo; s,
// la semilla; c, la cosa que enseña; seguro, su probabilidad; nota; b, los puntos del comienzo; p,
// los que añade; primero, los del primer intento, y cree, las tres cosas que más ve.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const [carpeta, entrada, salida, semillas = '8', reparto = '0/1', ficheroRegla = ''] =
  process.argv.slice(2);
const [parte, de] = reparto.split('/').map(Number);

const TEMPERATURA = 0.62;
const IDEAS = 8;
const MAX_PUNTOS = 150;

// ---------- cargar la pieza ----------

function abrePieza() {
  const lee = (nombre) => fs.readFileSync(path.join(carpeta, nombre), 'utf8');
  const suMotor = path.join(carpeta, 'motor.js');
  const elDeLaPieza = path.join(__dirname, '..', '..', 'motor.js');
  const codigo = fs.readFileSync(fs.existsSync(suMotor) ? suMotor : elDeLaPieza, 'utf8');
  vm.runInThisContext(lee('pesos.js').replace('const RED_DIBUJO=', 'globalThis.RED_DIBUJO='));
  vm.runInThisContext(codigo.match(/^const WASM_DIBUJO=.*$/m)[0].replace('const ', 'globalThis.'));
  const clases = codigo.slice(
    codigo.indexOf('class Motor{'),
    codigo.indexOf('if(typeof postMessage==="function"'),
  );
  return vm.runInThisContext('(()=>{' + clases + ';return Motor})()');
}

const Motor = abrePieza();
const NOMBRES = RED_DIBUJO.ES;
const conBusqueda = !!Motor.Busca && process.env.REGLA !== 'vieja';
const INTENTOS = +process.env.INTENTOS || (conBusqueda ? 48 : 32);
const motor = new Motor(RED_DIBUJO.datos, WASM_DIBUJO, conBusqueda ? INTENTOS : 32);
const relee = new Motor(RED_DIBUJO.datos, WASM_DIBUJO, 1);
const leePuntos = (m, puntos) => m.prefijo(Float32Array.from(puntos.flat()));

// ---------- medir lo pintado ----------

// Lo que pintan unos puntos añadidos detrás de `ultimo`, sin contar los saltos
function largo(ultimo, puntos) {
  let total = 0;
  let anterior = ultimo;
  for (const punto of puntos) {
    if (!punto[2]) total += Math.hypot(punto[0] - anterior[0], punto[1] - anterior[1]);
    anterior = punto;
  }
  return total;
}

// Lo que hay que pintar para que cuente como terminar: menos cuanto más pintado esté ya
const umbral = (puntos) =>
  Math.min(150, Math.max(30, 190 - 0.4 * largo(puntos[0], puntos.slice(1))));

const redondea = (puntos) =>
  puntos.map(([x, y, empieza]) => [+x.toFixed(1), +y.toFixed(1), empieza]);

// ---------- dibujar ----------

// Un paso del motor: un punto más en cada dibujo a medias. fin es 1 si ha acabado, y entonces no
// hay punto: en x viene la nota que se pone la red
function paso() {
  const cuantos = motor.e.paso();
  if (!cuantos) return [];
  const resultado = motor.f(3, 6 * cuantos); // la zona 3 del motor: seis números por rama
  return Array.from({ length: cuantos }, (_, i) => {
    const [rama, x, y, empieza, , fin] = resultado.subarray(6 * i, 6 * i + 6);
    return { rama, x, y, empieza, fin };
  });
}

// Dibujos enteros, uno por semilla
function dibuja(clase, semillas) {
  const dibujos = semillas.map(() => []);
  const enRama = new Map();
  let empezados = 0;
  for (;;) {
    while (empezados < semillas.length) {
      const rama = motor.nace({ clase, semilla: semillas[empezados], temp: TEMPERATURA });
      if (rama < 0) break; // no hay sitio hasta que acabe alguno
      enRama.set(rama, dibujos[empezados++]);
    }
    const pasos = paso();
    if (!pasos.length) return dibujos.map(redondea);
    for (const { rama, x, y, empieza, fin } of pasos)
      if (fin !== 1) enRama.get(rama).push([x, y, empieza]);
  }
}

// Una idea, con la búsqueda de la página
function busca(clase, semilla, n, desde, minimo) {
  const busqueda = new Motor.Busca(motor, { clase, semilla, temp: TEMPERATURA, n, desde, minimo });
  while (busqueda.vivos.size) {
    const pasos = paso();
    if (!pasos.length) break;
    for (const { rama, x, y, empieza, fin } of pasos) busqueda.recibe(rama, x, y, empieza, fin);
    busqueda.criba();
  }
  const mejor = busqueda.mejor();
  return { puntos: redondea(mejor.pts), nota: mejor.nota, acabado: !!mejor.acabado };
}

// ---------- la regla de la página ----------

// Lo que más se dibuja pesa más. La lista la lee también resultados/a-ciegas/despues.py: el primer
// texto entre comillas simples detrás de este Set
const FRECUENTES = new Set(
  'casa cara gato perro pez sol flor árbol coche estrella bicicleta manzana nube luna pájaro avión velero mariposa conejo caballo montaña mano'.split(
    ' ',
  ),
);
function pesaFavoritos(probs) {
  const pesadas = probs.map((v, c) => {
    if (NOMBRES[c] === 'granero') return v * 0.15;
    return FRECUENTES.has(NOMBRES[c]) ? v * 2.5 : v;
  });
  const suma = pesadas.reduce((a, b) => a + b, 0);
  return pesadas.map((v) => v / suma);
}

// La nota de la quinta versión: cuánto se reconoce, y menos si ha pintado poco
const notaDeAntes = ({ b, p, c, probs, um }) =>
  probs[c] * (0.2 + 0.8 * Math.min(1, largo(b[b.length - 1], p) / um));
const regla = ficheroRegla ? require(path.resolve(ficheroRegla)) : notaDeAntes;

// Una idea como desde la sexta versión
function ideaBuscando({ puesto, clase, probable, semilla, ultimo, um }) {
  const n = Math.ceil(INTENTOS * (puesto < 1 ? 1 : puesto < 3 ? 0.5 : 0.25));
  const { puntos, nota, acabado } = busca(clase, semilla, n, ultimo, um * 0.3);
  const rebaja = acabado ? 0.6 : largo(ultimo, puntos) > um * 0.45 ? 1 : 0.3;
  return {
    clase,
    puntos,
    nota,
    primero: dibuja(clase, [semilla])[0],
    gana: Math.pow(probable, 0.75) * Math.exp(0.8 * Math.max(-3, nota)) * rebaja,
  };
}

// Una idea como hasta la quinta: intentos enteros, y se queda el que mejor nota saca al releerlo
function ideaReleyendo({ puesto, clase, probable, semilla, comienzo, ultimo, um }) {
  const n = puesto < 1 ? 32 : puesto < 3 ? 16 : 8;
  const intentos = dibuja(
    clase,
    Array.from({ length: n }, (_, i) => (semilla + i * 40503) >>> 0),
  );
  let mejor = null;
  for (const puntos of intentos) {
    const entero = comienzo.concat(puntos);
    let nota = 0;
    if (puntos.length && entero.length <= MAX_PUNTOS) {
      leePuntos(relee, entero);
      const probs = relee.probs();
      nota = regla({ b: comienzo, p: puntos, c: clase, probs, motor: relee, largo, um });
    }
    if (!mejor || nota > mejor.nota) mejor = { puntos, nota };
  }
  // si apenas ha pintado, lo intenta hasta tres veces más
  let { puntos } = mejor;
  for (let vez = 1; vez <= 3 && largo(ultimo, puntos) < um * 0.3; vez++)
    puntos = dibuja(clase, [(semilla + vez * 7717) >>> 0])[0];
  const rebaja = largo(ultimo, puntos) > um * 0.45 ? 1 : 0.3;
  return {
    clase,
    puntos,
    nota: mejor.nota,
    primero: intentos[0],
    gana: Math.pow(probable, 0.75) * (0.12 + mejor.nota) * rebaja,
  };
}

// ---------- cada comienzo, con cada semilla ----------

const finales = [];
JSON.parse(fs.readFileSync(entrada, 'utf8')).forEach((caso, i) => {
  if (i % de !== parte) return;
  const comienzo = caso.red;
  const ultimo = comienzo[comienzo.length - 1];
  const um = umbral(comienzo);
  leePuntos(motor, comienzo);
  let probs = Array.from(motor.probs());
  if (conBusqueda && process.env.FAVORITOS !== 'no') probs = pesaFavoritos(probs);
  const orden = [...probs.keys()].sort((a, b) => probs[b] - probs[a]);

  for (let s = 0; s < +semillas; s++) {
    const vez = s + 1 + (+process.env.SEM0 || 0);
    const base = (1 + ((vez * 7919 * 104729) % 1e6)) | 0;
    const ideas = [];
    for (let puesto = 0; puesto < IDEAS; puesto++) {
      const clase = orden[puesto];
      const probable = probs[clase];
      if (!(probable > probs[orden[0]] * 0.3)) continue;
      const semilla = (Math.imul(base, 2654435761) + clase * 131) >>> 0;
      const idea = conBusqueda ? ideaBuscando : ideaReleyendo;
      ideas.push(idea({ puesto, clase, probable, semilla, comienzo, ultimo, um }));
    }
    const [gana] = ideas.sort((x, y) => y.gana - x.gana);
    finales.push({
      a: caso.n,
      s,
      c: NOMBRES[gana.clase],
      seguro: +probs[gana.clase].toFixed(3),
      nota: +gana.nota.toFixed(3),
      b: comienzo,
      p: gana.puntos,
      primero: gana.primero,
      cree: orden.slice(0, 3).map((c) => NOMBRES[c] + ' ' + (100 * probs[c]).toFixed(0)),
    });
  }
});
fs.writeFileSync(salida, JSON.stringify(finales));
console.log(reparto, finales.length);
