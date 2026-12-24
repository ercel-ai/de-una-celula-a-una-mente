// La red, la red con los mensajes cortados y la marcha a mano, en cuerpos que nunca practicó.
//   node mide.mjs [clases|todas|pocas] [cuántos] [semilla] [salida.json]
//   pocas: un solo centro y de dos a seis patas. De tres a seis es lo que sí practicó.
//   ALTO=0.25: otra vara para estar de pie, en metros. La de siempre son 20 centímetros por el tamaño del cuerpo.
//   RED=otros.bin y MOTOR=otro.wasm: otra red u otro motor. QUIEN=con,mano: solo esos
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
const ruta = (f) => fileURLToPath(new URL(f, import.meta.url));

const POCAS = { dosPatas: { n: 2 }, tresPatas: { n: 3 }, cuatroPatas: { n: 4 }, cinco: { n: 5 }, seis: { n: 6 } };
// A la red se le pone algo de azar en los gestos, como en la página. A la fórmula no: le estorba.
const TODOS = {
  con: { azar: 0.15 },
  sin: { azar: 0.15, nervio: 0 },
  mano: { mano: 1 },
  manoConAzar: { mano: 1, azar: 0.15 }, // solo vale con el motor que hace variantes.sh
};
const QUIEN = process.env.QUIEN?.split(',') ?? ['con', 'sin', 'mano'];
for (const q of QUIEN) if (!TODOS[q]) throw new Error(`QUIEN: no sé quién es «${q}»`);
const JUEGAN = Object.fromEntries(QUIEN.map((q) => [q, TODOS[q]]));

let fuente = fs.readFileSync(ruta('cuerpos.js'), 'utf8');
if (process.env.ALTO) {
  const vara = /0?\.2 \* ds\[k\]\.e/;
  if (!vara.test(fuente)) throw new Error('no encuentro la altura en cuerpos.js');
  fuente = fuente.replace(vara, String(+process.env.ALTO));
}
const cuerpos = new Function(`${fuente};return CUERPOS()`)();
const env = { sinf: Math.sin, cosf: Math.cos, expf: Math.exp, logf: Math.log, atan2f: Math.atan2 };
const motor = (await WebAssembly.instantiate(fs.readFileSync(process.env.MOTOR ?? ruta('libre.wasm')), { env })).instance.exports;
const red = new Float32Array(new Uint8Array(fs.readFileSync(process.env.RED ?? ruta('pub.bin'))).buffer);
new Float32Array(motor.memory.buffer, motor.pesos(0), motor.npesos()).set(red.subarray(0, motor.npesos()));

const [que = 'todas', cuantos = '192', semilla = '5000000', salida] = process.argv.slice(2);
const clases = { todas: [...Object.keys(cuerpos.CLASES), 'azar'], pocas: Object.keys(POCAS) }[que] ?? que.split(',');
const redondo = (x) => +x.toFixed(2);

const todo = {};
for (const clase of clases) {
  const alAzar = clase === 'azar';
  const r = (todo[clase] = {});
  let linea = clase.padEnd(11);
  for (const [quien, opciones] of Object.entries(JUEGAN)) {
    // Al azar, cada caso es una forma distinta. En las demás clases, cuatro cuerpos por sorteo
    const casos = [];
    for (let g = 0; casos.length < +cuantos; g++) {
      const cuatro = cuerpos.examina(motor, POCAS[clase] ?? clase, +semilla + g * 7919, opciones);
      casos.push(...(alAzar ? cuatro.slice(0, 1) : cuatro));
    }
    if (alAzar) {
      r.formas = casos.map(({ d }) => cuerpos.silueta(d));
      // centros, patas, si son de tamaños distintos, cuántas del revés, cuántas cuelgan de otra y si va en fila
      r.ficha = casos.map(({ d }) => [d.c.length, d.p.length, d.cl.dist ? 1 : 0, d.cl.rev || 0, d.cl.en || 0, d.cl.fila && d.c.length > 2 ? 1 : 0]);
    }
    const media = casos.reduce((a, x) => a + x.v, 0) / casos.length;
    r[quien] = {
      media: redondo(media),
      parados: casos.filter((x) => x.v < 0.2).length,
      bien: casos.filter((x) => x.v >= 0.5 && x.pie >= 0.9).length,
      // Se cuenta antes de redondear: con los números guardados salen algunos más
      ...(que === 'pocas' && { rapidos: casos.filter((x) => x.v >= 0.5).length, dePie: casos.filter((x) => x.pie >= 0.9).length }),
      valores: casos.map((x) => redondo(x.v)),
      pie: casos.map((x) => redondo(x.pie)),
    };
    linea += ` | ${quien} ${media.toFixed(2).padStart(5)} parados ${String(r[quien].parados).padStart(3)} bien ${String(r[quien].bien).padStart(3)}`;
  }
  console.log(linea);
}
if (salida) fs.writeFileSync(salida, JSON.stringify(todo));
