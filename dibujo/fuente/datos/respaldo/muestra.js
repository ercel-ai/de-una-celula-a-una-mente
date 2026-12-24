// 240 dibujos del examen sacados al azar (semilla fija) con las tres respuestas de la red en cada
// corte, y 24 de los fallos más seguros, sin repetir ni lo que era ni lo que dijo.
//
//   node muestra.js
//
// Lee ex0.json a ex3.json, de examen.js, donde se lance. PESOS (variable de entorno): sin decirlo,
// los de la página. Deja m240.json: m, los 240, y fa, los fallos. De cada uno: i, su número en el
// examen; c, la clase; n, los puntos vistos en cada corte (15, 25, 50, 75 y 100 % de lo pintado);
// r, en cada corte, [clase, seguridad en %] de las tres primeras respuestas, seguidas, y t, los
// trazos.
const fs = require('fs');
const C = require('./comun.js');

const { m, R } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js');
const EXAMEN = C.examen();
// en qué sitio de cada resultado de examen.js está cada cosa, con el dibujo entero
const NUMERO = 0;
const CLASE = 1;
const DELANTE = 14;
const DICE = 15;
const SEGURIDAD = 16;

// Números al azar de 0 a 1, siempre los mismos
let estado = 2026;
function azar() {
  estado = (estado + 0x6d2b79f5) | 0;
  let t = Math.imul(estado ^ (estado >>> 15), 1 | estado);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// Un dibujo en trazos, cada uno x, y, x, y…, de 0 a 255 y sin colocar
function trazos({ X, P }, puntos) {
  const lista = [];
  for (let k = 0; k < puntos; k++) {
    if (P[k] === 1) lista.push([]);
    lista[lista.length - 1].push(X[2 * k], X[2 * k + 1]);
  }
  return lista;
}

// Las tres primeras respuestas con esos puntos vistos: [clase, seguridad en %…]
function respuestas(vistos) {
  const probs = m.probs(vistos);
  const primeras = [...probs.keys()].sort((a, b) => probs[b] - probs[a]).slice(0, 3);
  return primeras.flatMap((clase) => [clase, Math.round(probs[clase] * 100)]);
}

function examina(i) {
  const dibujo = EXAMEN[i];
  const puntos = C.puntos(dibujo);
  C.lee(m, puntos);
  const n = C.PARTES.map((parte) => C.hasta(puntos, parte));
  return { i, c: dibujo.c, n, r: n.map(respuestas), t: trazos(dibujo, puntos.length) };
}

function fallosMasSeguros(cuantos) {
  const resultados = [0, 1, 2, 3].flatMap((k) => JSON.parse(fs.readFileSync(`ex${k}.json`)));
  const fallos = resultados
    .filter((resultado) => resultado[DELANTE] > 0)
    .sort((a, b) => b[SEGURIDAD] - a[SEGURIDAD]);
  const eran = new Set();
  const dichas = new Set();
  const elegidos = [];
  for (const fallo of fallos) {
    if (eran.has(fallo[CLASE]) || dichas.has(fallo[DICE])) continue;
    eran.add(fallo[CLASE]);
    dichas.add(fallo[DICE]);
    elegidos.push(examina(fallo[NUMERO]));
    if (elegidos.length >= cuantos) break;
  }
  return elegidos;
}

const elegidos = new Set();
while (elegidos.size < 240) elegidos.add((azar() * EXAMEN.length) | 0);
const fa = fallosMasSeguros(24);
fs.writeFileSync('m240.json', JSON.stringify({ m: [...elegidos].map(examina), fa }));

const cuentaFallo = ({ c, r }) => {
  const [dice, seguridad] = r[4];
  return `${R.ES[c]}->${R.ES[dice]} ${seguridad}`;
};
console.log(fa.map(cuentaFallo).join(' | '));
