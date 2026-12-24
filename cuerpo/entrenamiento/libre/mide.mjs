// node mide.mjs [clases|todas] [cuantos] [semilla]: la red, la red con los mensajes cortados y la marcha a mano, en cuerpos que nunca practicó
import fs from 'fs';
import path from 'path';
const D = path.dirname(new URL(import.meta.url).pathname);
const C = new Function(fs.readFileSync(D + '/cuerpos.js', 'utf8') + ';return CUERPOS()')();
const w = await WebAssembly.instantiate(fs.readFileSync(D + '/libre.wasm'), {
    env: { sinf: Math.sin, cosf: Math.cos, expf: Math.exp, logf: Math.log, atan2f: Math.atan2 },
  }),
  X = w.instance.exports,
  B = X.memory.buffer;
const red = process.env.RED || D + '/pub.bin';
const P = new Float32Array(new Uint8Array(fs.readFileSync(red)).buffer);
new Float32Array(B, X.pesos(0), X.npesos()).set(P.subarray(0, X.npesos()));
const [que = 'todas', n = '192', sem = '5000000', sal] = process.argv.slice(2),
  cl = que === 'todas' ? [...Object.keys(C.CLASES), 'azar'] : que.split(',');
const R = {};
for (const c of cl) {
  R[c] = {};
  let t = c.padEnd(10);
  for (const [q, o] of [
    ['con', { azar: 0.15 }],
    ['sin', { azar: 0.15, nervio: 0 }],
    ['mano', { mano: 1 }],
  ]) {
    const v = [],
      una = c === 'azar';
    /* al azar: cada caso, una forma distinta; en las demás clases, cuatro cuerpos por sorteo */ for (
      let g = 0;
      g * (una ? 1 : 4) < n;
      g++
    ) {
      const x = C.examina(X, c, +sem + g * 7919, o);
      v.push(...(una ? [x[0]] : x));
    }
    if (una)
      ((R[c].formas = v.map((x) => C.silueta(x.d))),
        (R[c].ficha = v.map((x) => [
          x.d.c.length,
          x.d.p.length,
          x.d.cl.dist ? 1 : 0,
          x.d.cl.rev || 0,
          x.d.cl.en || 0,
          x.d.cl.fila && x.d.c.length > 2 ? 1 : 0,
        ])));
    const m = v.map((x) => x.v),
      me = m.reduce((a, b) => a + b, 0) / m.length;
    R[c][q] = {
      media: +me.toFixed(2),
      parados: m.filter((x) => x < 0.2).length,
      bien: v.filter((x) => x.v >= 0.5 && x.pie >= 0.9).length,
      valores: m.map((x) => +x.toFixed(2)),
      pie: v.map((x) => +x.pie.toFixed(2)),
    };
    t += ` | ${q} ${me.toFixed(2).padStart(5)} parados ${String(R[c][q].parados).padStart(3)} bien ${String(R[c][q].bien).padStart(3)}`;
  }
  console.log(t);
}
if (sal) fs.writeFileSync(sal, JSON.stringify(R));
