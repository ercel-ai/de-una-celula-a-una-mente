// Lo lanza cuenta.sh, con el motor que lleva el contador. En cada cuerpo, la decisión mediana de
// trescientas; lo que hace la red se descuenta.
import fs from 'node:fs';
import { abreMotor, cuerpos, ruta } from '../comun.mjs';

const LOTE = 1;
// centros y patas
const CUERPOS = [
  [1, 3],
  [1, 5],
  [1, 8],
  [1, 12],
  [2, 8],
  [3, 9],
  [4, 8],
  [4, 12],
  [6, 12],
];
const motor = await abreMotor(process.argv[2], ruta('pub.bin'));
const cifras = {};
for (const [c, n] of CUERPOS) {
  const sortea1 = cuerpos.azar(5);
  const forma = cuerpos.forma({ c, n }, sortea1);
  const { np } = cuerpos.arbol(motor, LOTE, forma, 1);
  for (let k = 0; k < 4; k++) {
    cuerpos.medidas(motor, LOTE, k, cuerpos.sortea(forma, sortea1));
    motor.coloca(LOTE, k, 0, 0, 0.6, 0, 0);
    for (let parte = 0; parte <= np; parte++) motor.meta(LOTE, k, parte, 1, 0, 1);
  }
  motor.ponNervio(1);
  motor.ponRuido(LOTE, 0);

  // cuentas() las cuenta todas y cuenta(), las de la red; las dos, desde la última vez
  const todas = [];
  let red = 0;
  for (let t = 0; t < 300; t++) {
    motor.cuentas();
    motor.cuenta();
    motor.tic(LOTE, LOTE + 1);
    todas.push(motor.cuentas() / 4); // las cuatro criaturas del lote
    red = motor.cuenta() / 4;
  }
  todas.sort((a, b) => a - b);
  const fisica = Math.round(todas[150] - red);
  cifras[`${c}x${n}`] = fisica;
  const deUnaSola = 2617 + 22458 * n; // lo que hace el otro motor, el de la manada
  console.log(
    `${c} centros, ${n} patas: ${fisica}; la red, ${red}; en el otro motor, ${deUnaSola}`,
  );
}
fs.writeFileSync(ruta('cuentas/cuenta.json'), JSON.stringify(cifras));
