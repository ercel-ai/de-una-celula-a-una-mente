// Lo lanza cuenta.sh, desde entrenamiento/, con el motor que lleva el contador (web.wasm) y la red
// final de RED.json. En cuerpos de 3 a 6 patas, la decisión mediana de trescientas: cuántas
// multiplicaciones hace por criatura, cuántas son de la red y cuántas de lo demás (la física, los
// sentidos y la memoria). Deja cuentas/cuenta.json.
import fs from 'fs';

const PESOS = 8690; // números de la red
const CRIATURAS = 4; // por lote: el motor las mueve de cuatro en cuatro
const DECISIONES = 300;

const env = { sinf: Math.sin, cosf: Math.cos, expf: Math.exp, logf: Math.log, atan2f: Math.atan2 };
const { instance } = await WebAssembly.instantiate(fs.readFileSync('cuentas/web.wasm'), { env });
const motor = instance.exports;
const red = fs.readFileSync(JSON.parse(fs.readFileSync('RED.json')).final);
new Float32Array(motor.memory.buffer, motor.pesos(0), PESOS).set(
  new Float32Array(red.buffer, red.byteOffset, PESOS),
);

const cifras = {};
for (const patas of [3, 4, 5, 6]) {
  motor.crea(0, patas, 0, 1, 0);
  for (let k = 0; k < CRIATURAS; k++) {
    motor.forma(0, k, 1, 0.24, 0.3, 0.3, 0.28, 1); // el cuerpo de la página
    for (let i = 0; i < patas; i++) motor.angulo(0, k, i, (i * 6.2832) / patas + 0.3);
    motor.coloca(0, k, 0, 0, 0.6, 0, 0);
    motor.olvida(0, k);
  }

  // cuentas() las cuenta todas y cuenta(), las de la red; las dos, desde la última vez
  motor.cuentas();
  motor.cuenta();
  const todas = [];
  for (let decision = 0; decision < DECISIONES; decision++) {
    for (let k = 0; k < CRIATURAS; k++)
      for (let parte = 0; parte < 7; parte++) motor.meta(0, k, parte, 1, 0, 1);
    motor.cuentas();
    motor.tic(0, 1);
    todas.push(motor.cuentas() / CRIATURAS);
  }
  const deLaRed = motor.cuenta() / DECISIONES / CRIATURAS;
  todas.sort((a, b) => a - b);
  const mediana = todas[DECISIONES / 2];
  cifras[patas] = {
    porCriatura: mediana,
    minimo: todas[0],
    maximo: todas[DECISIONES - 1],
    red: deLaRed,
    resto: Math.round(mediana - deLaRed),
  };
  console.log(patas, 'patas', JSON.stringify(cifras[patas]));
}
fs.writeFileSync('cuentas/cuenta.json', JSON.stringify(cifras));
