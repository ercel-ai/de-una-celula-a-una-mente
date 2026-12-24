// Como termina.js, con la red que se pone nota. De cada comienzo guarda cinco finales: el que
// enseñaría la página, con su búsqueda, y cuatro de K intentos sueltos: el de mejor nota, uno de
// los siete siguientes y dos al azar.
//
//   node termina2.js ar3.json tg0.json pesos.js parte de [temp=.62] [K=48]
//   SOLOB=1: solo el de la búsqueda. SEM=1: sortea de otra manera la clase y cuáles guarda; las
//   semillas de los dibujos no cambian
//
// De cada final: a, qué comienzo; k, de 0 a 3, o 9 el de la búsqueda; c, la clase; b, los puntos
// del comienzo; p, los que añade; n, la nota que se pone la red, y puesto, el que ocupa por nota
// entre los intentos, desde el 0, o -1 el de la búsqueda.
const C = require('../datosweb2/comun.js');
const fs = require('fs');

const [entrada, salida, pesos] = process.argv.slice(2, 5);
const [parte, de, temperatura = C.TEMPERATURA, K = 48] = process.argv.slice(5).map(Number);
const soloBusqueda = !!process.env.SOLOB;
const PARTE_DE_VERDAD = 0.4; // de las veces, la clase es la que dibujaba la persona
const MAX_PUNTOS = 150;
const MIN_INTENTOS = 12; // con menos intentos que valgan, el comienzo se salta

const { m: motor, Motor } = C.abre(pesos, 48);
const azar = C.azar(7919 * (parte + 1) + K + (+process.env.SEM || 0));
const cabe = (comienzo, puntos) => comienzo.b.length + puntos.length <= MAX_PUNTOS;

// Los intentos que han acabado y caben, de mejor a peor nota
function intentos(comienzo, i, clase) {
  const encargos = Array.from({ length: K }, (_, k) => ({
    clase,
    semilla: C.semilla(i * 977 + k * 40503 + 1),
    temp: temperatura,
  }));
  return C.dibuja(motor, encargos)
    .filter(({ puntos, nota }) => puntos.length && cabe(comienzo, puntos) && nota > -9)
    .sort((x, y) => y.nota - x.nota);
}

// Qué puestos se guardan. Gasta azar aunque no haya intentos: de eso dependen los siguientes
function sorteaPuestos(cuantos) {
  const puestos = [0, 1 + ((azar() * 7) | 0)];
  while (cuantos && puestos.length < 4) {
    const puesto = (azar() * cuantos) | 0;
    if (!puestos.includes(puesto)) puestos.push(puesto);
  }
  return puestos;
}

const finales = [];
JSON.parse(fs.readFileSync(entrada, 'utf8')).forEach((comienzo, i) => {
  if (i % de !== parte || comienzo.t !== 'red') return;
  C.lee(motor, comienzo.b);
  let clase = C.sorteaClase(motor.probs().slice(), azar);
  if (comienzo.c >= 0 && azar() < PARTE_DE_VERDAD) clase = comienzo.c;
  const guarda = (k, puntos, nota, puesto) =>
    finales.push({
      t: 'red',
      a: i,
      k,
      c: clase,
      b: comienzo.b,
      p: C.redondea(puntos),
      n: +nota.toFixed(4),
      puesto,
    });

  const sueltos = soloBusqueda ? [] : intentos(comienzo, i, clase);
  if (!soloBusqueda && sueltos.length < MIN_INTENTOS) return;
  const puestos = sorteaPuestos(sueltos.length);

  const busca = C.busca(motor, Motor, {
    clase,
    semilla: i * 977 + 5,
    temp: temperatura,
    n: 32,
    desde: comienzo.b.at(-1),
    minimo: C.umbral(comienzo.b) * 0.2,
  });
  const mejor = busca.mejor();
  if (mejor.nota > -9 && cabe(comienzo, mejor.pts)) guarda(9, mejor.pts, mejor.nota, -1);
  if (sueltos.length)
    puestos.forEach((puesto, k) => guarda(k, sueltos[puesto].puntos, sueltos[puesto].nota, puesto));
});
fs.writeFileSync(salida, JSON.stringify(finales));
console.log(parte, finales.length);
