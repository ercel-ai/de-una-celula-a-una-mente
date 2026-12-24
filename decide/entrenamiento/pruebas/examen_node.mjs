// el examen del navegador, en node, comparado con medidas/: node examen_node.mjs semilla mundo
// partidas
import fs from 'fs';
const [, , sem = '424201', q = '0', np = '3'] = process.argv;
const src =
  fs.readFileSync('web/decide-pesos.js', 'utf8') + fs.readFileSync('web/decide-motor.js', 'utf8');
const F = new Function(src + ';return RED_DECIDE')();
const {
  instance: { exports: m },
} = await WebAssembly.instantiate(fs.readFileSync('web/examen.wasm'));
const f = (F.fotos || F).at(-1),
  b = Buffer.from(f.b64, 'base64'),
  e =
    f.bits === 8
      ? new Int8Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length))
      : new Int16Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
{
  const d = new Float32Array(m.memory.buffer, m.pesos(), m.npesos());
  let o = 0;
  for (const [n, s] of f.bloques) {
    for (let j = 0; j < n; j++) d[o + j] = e[o + j] * s;
    o += n;
  }
}
let t = performance.now();
const N = m.mundo(+sem, +q);
if (!m.empieza()) throw 'no cabe';
while (m.paso());
console.log(
  'casillas',
  N,
  'resuelto en',
  ((performance.now() - t) / 1000).toFixed(2),
  's, memoria',
  (m.memory.buffer.byteLength / 1e6).toFixed(0),
  'MB',
);
const csv = fs
  .readFileSync(`medidas/examen/${sem}-partidas.csv`, 'utf8')
  .split('\n')
  .map((l) => l.split(','));
for (let g = 0; g < +np; g++)
  for (const s of [1200, 0]) {
    t = performance.now();
    const min = m.partida(g, s);
    let r = 0;
    while (!r) r = m.juega();
    const n = new Int32Array(m.memory.buffer, m.sal(), 5)[4];
    const c = csv.find((l) => l[1] === q && l[2] === String(g) && l[3] === 's2.bin:' + s);
    console.log(
      g,
      s,
      r === 1 ? 'cazada en ' + n : 'se escapa',
      'mínimo',
      min,
      '| medir.cpp:',
      c?.[4],
      c?.[5],
      '|',
      ((performance.now() - t) / 1000).toFixed(2) + ' s',
    );
  }
