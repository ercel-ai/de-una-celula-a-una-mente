// La red de la página sola, la misma con los mensajes cortados y la marcha a mano, en cuerpos que
// nunca practicó. Todos los centros ven la luz. Con uno solo que la ve y la red que siguió
// practicando, cadena/final.mjs.
//   node mide.mjs [clases|todas|pocas] [cuántos] [semilla] [salida.json]
//   pocas: un solo centro y de dos a seis patas. De tres a seis es lo que sí practicó.
//   ALTO=0.25: otra vara para estar de pie, en metros. La de siempre son 20 centímetros por el
//   tamaño del cuerpo.
//   RED=otros.bin y MOTOR=otro.wasm: otra red u otro motor. QUIEN=con,mano: solo esos
import fs from 'node:fs';
import { abreMotor, anda, cuerpos, examinaVarios, ficha, ruta } from './comun.mjs';

const POCAS = {
  dosPatas: { n: 2 },
  tresPatas: { n: 3 },
  cuatroPatas: { n: 4 },
  cinco: { n: 5 },
  seis: { n: 6 },
};
// A la red se le pone algo de azar en los gestos, como en la página. A la fórmula no: le estorba.
const TODOS = {
  con: { azar: 0.15 },
  sin: { azar: 0.15, nervio: 0 },
  mano: { mano: 1 },
};
const QUIEN = process.env.QUIEN?.split(',') ?? Object.keys(TODOS);
for (const quien of QUIEN) if (!TODOS[quien]) throw new Error(`QUIEN: no sé quién es «${quien}»`);
const alto = process.env.ALTO ? +process.env.ALTO : undefined;

const motor = await abreMotor(
  process.env.MOTOR ?? ruta('antes.wasm'),
  process.env.RED ?? ruta('pub.bin'),
);
const [que = 'todas', cuantos = '192', semilla = '5000000', salida] = process.argv.slice(2);
const clases =
  { todas: [...Object.keys(cuerpos.CLASES), 'azar'], pocas: Object.keys(POCAS) }[que] ??
  que.split(',');
const redondo = (x) => +x.toFixed(2);

const todo = {};
for (const clase of clases) {
  const medidas = (todo[clase] = {});
  let linea = clase.padEnd(11);
  for (const quien of QUIEN) {
    const opciones = { ...TODOS[quien], alto };
    const casos = examinaVarios(motor, POCAS[clase] ?? clase, +cuantos, +semilla, opciones);
    if (clase === 'azar') {
      medidas.formas = casos.map(({ d }) => cuerpos.silueta(d));
      medidas.ficha = casos.map(ficha);
    }
    const media = casos.reduce((a, x) => a + x.v, 0) / casos.length;
    const parados = casos.filter((x) => x.v < 0.2).length;
    const bien = casos.filter(anda).length;
    medidas[quien] = {
      media: redondo(media),
      parados,
      bien,
      // Se cuenta antes de redondear: con los números guardados salen algunos más
      ...(que === 'pocas' && {
        rapidos: casos.filter((x) => x.v >= 0.5).length,
        dePie: casos.filter((x) => x.pie >= 0.9).length,
      }),
      valores: casos.map((x) => redondo(x.v)),
      pie: casos.map((x) => redondo(x.pie)),
    };
    const tres = (n) => String(n).padStart(3);
    linea += ` | ${quien} ${media.toFixed(2).padStart(5)}`;
    linea += ` parados ${tres(parados)} bien ${tres(bien)}`;
  }
  console.log(linea);
}
if (salida) fs.writeFileSync(salida, JSON.stringify(todo));
