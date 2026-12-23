// Qué versión se elige según lo que admita la máquina, y que todas dan el mismo dibujo
const fs = require('fs'),
  vm = require('vm'),
  { Motor, red, wasm, R } = require('./nodo.cjs');
const W = vm.runInThisContext(fs.readFileSync(R + '/wasm.js', 'utf8') + ';WASM_DIBUJO'),
  r = red(R + '/pesos.js');
const val = WebAssembly.validate;
const dib = (m) => {
  m.prefijo(Float32Array.from([60, 60, 1, 120, 70, 0, 130, 130, 0]));
  for (let i = 0; i < 20; i++) m.nace({ clase: i * 9, semilla: i, temp: 0.9 });
  const o = [];
  let B;
  while ((B = m.e.paso())) o.push(...m.f(3, 6 * B));
  return o.join();
};
const a = new Motor(r.datos, W, 24),
  da = dib(a);
WebAssembly.validate = (w) => w.length !== fs.statSync(R + '/sal/relajado.wasm').size && val(w);
const b = new Motor(r.datos, W, 24),
  db = dib(b);
WebAssembly.validate = val;
console.log(
  'con relajado:',
  a.version,
  '| sin relajado:',
  b.version,
  '| ventanas cortas en madd:',
  a.version === 'madd' ? a.e.ventanas() : '-',
);
for (const v of ['relajado', 'madd', 'dot16', 'mul16'])
  console.log(v, 'idéntico:', dib(new Motor(r.datos, [wasm(v)], 24)) === da);
console.log('sin relajado idéntico:', db === da, 'números', da.split(',').length);
WebAssembly.validate = () => false;
try {
  new Motor(r.datos, W, 4);
} catch (e) {
  console.log('sin SIMD:', e.message);
}
