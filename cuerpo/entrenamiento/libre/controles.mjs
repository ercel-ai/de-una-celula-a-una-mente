// Qué le hace falta a la red de la página para andar en cuerpos nuevos, y a la fórmula. Los
// mismos 192 cuerpos de cada clase que mide.mjs.
//   node controles.mjs [semilla] [salida.json]
import fs from 'node:fs';
import { abreMotor, anda, examinaVarios, ruta } from './comun.mjs';

const [semilla = '20261224', salida] = process.argv.slice(2);
const CUANTOS = 192;
const VARIOS_CENTROS = ['dos', 'tres', 'ciempies', 'largo', 'azar'];
const UN_CENTRO = ['cinco', 'ocho', 'diez', 'doce', 'distintas'];
const CON_ALGO_RARO = ['dosreves', 'colgada', 'reves', 'lado'];
const TODAS = [...UN_CENTRO, ...VARIOS_CENTROS, ...CON_ALGO_RARO];

const red = ruta('pub.bin');
const motor = await abreMotor(ruta('antes.wasm'), red);
const conAzar = await abreMotor(ruta('formula-con-azar.wasm'), red);
// El examen dice al motor quién ve la luz con ponVe. Este hace que sea siempre el primer centro
const ponVe = (lote, criatura) => motor.ponVe(lote, criatura, 0);
const veElPrimero = { ...motor, ponVe };

const CONTROLES = [
  ['sin nada de azar en los gestos', motor, { azar: 0 }, TODAS],
  ['solo el primer centro ve la luz', veElPrimero, { azar: 0.15, uno: 1 }, VARIOS_CENTROS],
  ['la fórmula, con el mismo azar en los gestos', conAzar, { mano: 1 }, TODAS],
];
const todo = {};
for (const [que, conMotor, opciones, clases] of CONTROLES) {
  todo[que] = {};
  for (const clase of clases) {
    const casos = examinaVarios(conMotor, clase, CUANTOS, +semilla, opciones);
    const medida = (todo[que][clase] = {
      bien: casos.filter(anda).length,
      media: +(casos.reduce((a, x) => a + x.v, 0) / casos.length).toFixed(2),
    });
    if (clase === 'azar' && conMotor === veElPrimero) {
      const varios = casos.filter((x) => x.d.c.length > 1);
      medida.variosCentros = [varios.filter(anda).length, varios.length];
    }
    console.log(que.padEnd(46), clase.padEnd(10), JSON.stringify(medida));
  }
}
if (salida) fs.writeFileSync(salida, JSON.stringify(todo));
