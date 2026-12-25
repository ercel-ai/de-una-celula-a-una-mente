// Le pregunta al motor de la página, con los pesos redondeados que lleva, lo probable que ve cada
// decisión de unos dibujos que terminó el entrenador. Lo lanza comprobar_genera.py:
//   node comprobar_genera.js pesos.js finales.json
const fs = require('fs');
const { abre, lee, TEMPERATURA } = require('../datos/respaldo/comun.js');
const [, , pesos, ruta] = process.argv;
const PIXELES = 256;
const LEE = 4 + 2 * PIXELES; // lo que deja logits(): 4 de la pluma, 256 de la x y 256 de la y
const FIN = 2;

const { m: motor } = abre(pesos, 1);
const { d: ancho, e } = motor;
const pixel = (v) => Math.max(0, Math.min(PIXELES - 1, Math.floor(v)));
// Lo probable que es una opción a esa temperatura, en logaritmo
function logProb(logits, opcion) {
  const maximo = Math.max(...logits);
  const suma = logits.reduce((s, z) => s + Math.exp((z - maximo) / TEMPERATURA), 0);
  return (logits[opcion] - maximo) / TEMPERATURA - Math.log(suma);
}

const total = [0, 0, 0]; // pluma, x, y
const cuantas = [0, 0, 0];
const apunta = (cosa, uno, otro) => ((total[cosa] += Math.abs(uno - otro)), cuantas[cosa]++);
for (const { clase, ajenos, puntos, logProb: suyas } of JSON.parse(fs.readFileSync(ruta))) {
  lee(motor, puntos.slice(0, ajenos));
  const rama = motor.nace({ clase, semilla: 0, temp: TEMPERATURA });
  suyas.forEach((suya, i) => {
    const k = ajenos + i; // el punto que se decide
    const acaba = k === puntos.length;
    const [x, y, salto] = acaba ? [0, 0, FIN] : puntos[k];
    const [xAntes, yAntes] = puntos[k - 1];
    e.paso(); // lee el punto k - 1 y sigue por su cuenta, pero aquí solo importa el estado
    const estado = e.buf(6) + rama * ancho * 4;
    e.logits(estado, Math.min(salto, 1), pixel(x), pixel(xAntes), pixel(yAntes), e.buf(4));
    const logits = Array.from(motor.f(4, LEE));
    apunta(0, suya[0], logProb(logits.slice(0, 3), salto));
    if (acaba) return;
    apunta(1, suya[1], logProb(logits.slice(4, 4 + PIXELES), pixel(x)));
    apunta(2, suya[2], logProb(logits.slice(4 + PIXELES), pixel(y)));
    let abre = k;
    while (abre > 0 && !puntos[abre][2]) abre--;
    e.fuerza(rama, x, y, xAntes, yAntes, puntos[abre][0], puntos[abre][1], salto);
  });
  e.mata(rama);
}
const [pluma, x, y] = total.map((t, i) => t / cuantas[i]);
console.log(
  `contra el motor de la página, que lleva los pesos en 6 bits, la log-probabilidad de cada ` +
    `decisión se separa ${pluma.toFixed(3)} de media en la pluma, ${x.toFixed(3)} en la x ` +
    `y ${y.toFixed(3)} en la y`,
);
// con los pesos de otra red, la segunda en vez de la tercera, sale 0,44
if (Math.max(pluma, x, y) > 0.2) {
  console.log('demasiado: ¿son de la misma red pesos-completos.bin y pesos.js?');
  process.exitCode = 1;
}
