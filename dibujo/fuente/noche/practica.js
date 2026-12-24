// La red practica: termina cada comienzo K veces y, con NB, otra vez buscando como la página. Lo
// guarda todo para que el maestro le ponga nota.
//
//   NB=16 node practica.js pr2.json r2-0.bin pesos.js K parte de [temp=.62]
//   NB (0): con cuántos dibujos empieza la búsqueda; de ella guarda los que acaban y valen
//
// Lee los comienzos de arranques.py: uno de cada `de`, desde `parte`. La semilla sale del reloj,
// así que repetirlo da otros dibujos. Lo que deja lo junta banca.py. De cada dibujo, 12 bytes y sus
// puntos:
//   clase u8, comienzo u32, intento u8, puntos del comienzo u8, puntos en total u8,
//   nota que se pone la red f32, y por cada punto x u8, y u8, empieza trazo u8
// El dibujo va agrandado, sin deformarlo, hasta que su lado mayor ocupa de 0 a 255.
const C = require('../datosweb2/comun.js');
const fs = require('fs');

const [entrada, salida, pesos] = process.argv.slice(2, 5);
const [K, parte, de, temperatura = C.TEMPERATURA] = process.argv.slice(5).map(Number);
const dibujosDeBusqueda = +process.env.NB || 0;
const PARTE_DE_VERDAD = 0.5; // de las veces, la clase es la que dibujaba la persona
const MAX_COMIENZO = 70; // puntos
const MAX_PUNTOS = 100;
const BYTES_JUNTOS = 1 << 22; // cada cuántos se escribe en el fichero

const { m: motor, Motor } = C.abre(pesos, 48);
const azar = C.azar(7919 * (parte + 1) + K);
const principio = Date.now();
const semillaDelReloj = ((Date.now() / 1000) | 0) * 31;

function intentos(i, clase) {
  const encargos = Array.from({ length: K }, (_, k) => ({
    clase,
    semilla: C.semilla(i * 977 + k * 40503 + semillaDelReloj),
    temp: temperatura,
  }));
  return C.dibuja(motor, encargos);
}

// Los finales de una búsqueda que han acabado y añaden bastante
function buscados(comienzo, i, clase) {
  const busca = C.busca(motor, Motor, {
    clase,
    semilla: C.semilla(i * 977 + semillaDelReloj + 5),
    temp: temperatura,
    n: dibujosDeBusqueda,
    desde: comienzo.at(-1),
    minimo: C.umbral(comienzo) * 0.2,
  });
  return busca.hechos
    .filter(({ nota }) => nota > -9)
    .map(({ pts, nota }) => ({ puntos: pts, nota }));
}

function enBytes(clase, i, intento, delComienzo, nota, puntos) {
  const x = puntos.map((punto) => punto[0]);
  const y = puntos.map((punto) => punto[1]);
  const [x0, y0] = [Math.min(...x), Math.min(...y)];
  const escala = 255 / Math.max(Math.max(...x) - x0, Math.max(...y) - y0, 1);
  const bytes = Buffer.alloc(12 + 3 * puntos.length);
  bytes[0] = clase;
  bytes.writeUInt32LE(i, 1);
  bytes[5] = intento;
  bytes[6] = delComienzo;
  bytes[7] = puntos.length;
  bytes.writeFloatLE(nota, 8);
  puntos.forEach((punto, k) => {
    bytes[12 + 3 * k] = Math.round((punto[0] - x0) * escala);
    bytes[13 + 3 * k] = Math.round((punto[1] - y0) * escala);
    bytes[14 + 3 * k] = punto[2] ? 1 : 0;
  });
  return bytes;
}

const comienzos = JSON.parse(fs.readFileSync(entrada, 'utf8'));
const fichero = fs.openSync(salida, 'w');
let pendientes = []; // de escribir
let bytesPendientes = 0;
function escribe(bytes) {
  pendientes.push(bytes);
  bytesPendientes += bytes.length;
}
function vacia() {
  fs.writeSync(fichero, Buffer.concat(pendientes));
  pendientes = [];
  bytesPendientes = 0;
}

let guardados = 0;
for (let i = parte; i < comienzos.length; i += de) {
  const { b: comienzo, c: deVerdad } = comienzos[i];
  if (comienzo.length > MAX_COMIENZO) continue;
  C.lee(motor, comienzo);
  let clase = C.sorteaClase(motor.probs().slice(), azar);
  if (deVerdad >= 0 && azar() < PARTE_DE_VERDAD) clase = deVerdad;
  const finales = intentos(i, clase);
  if (dibujosDeBusqueda) finales.push(...buscados(comienzo, i, clase));
  finales.forEach(({ puntos, nota }, k) => {
    const entero = comienzo.concat(puntos);
    // sin nota, el dibujo no llegó a acabar
    if (!puntos.length || entero.length > MAX_PUNTOS || nota === undefined) return;
    escribe(enBytes(clase, i, k, comienzo.length, nota, entero));
    guardados++;
  });
  if (bytesPendientes > BYTES_JUNTOS) vacia();
}
vacia();
const porSegundo = (guardados / (Date.now() - principio)) * 1000;
console.log(parte, guardados, 'intentos', porSegundo.toFixed(0) + '/s');
