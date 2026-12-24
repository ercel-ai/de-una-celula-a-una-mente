// ¿Cuántas de las 48 ramas acaban sin añadir nada? En los comienzos de prueba y en dibujos enteros
const fs = require('fs'),
  vm = require('vm'),
  path = require('path');
const dir = 'trabajo/pieza2';
const src = fs.readFileSync(path.join(dir, 'motor.js'), 'utf8'),
  pes = fs.readFileSync(path.join(dir, 'pesos.js'), 'utf8');
const cls = src.slice(
  src.indexOf('class Motor{'),
  src.indexOf('if(typeof postMessage==="function"'),
);
vm.runInThisContext(pes.replace('const RED_DIBUJO=', 'globalThis.RED_DIBUJO='));
vm.runInThisContext(src.match(/^const WASM_DIBUJO=.*$/m)[0].replace('const ', 'globalThis.'));
const Motor = vm.runInThisContext('(()=>{' + cls + ';return Motor})()'),
  ES = RED_DIBUJO.ES,
  m = new Motor(RED_DIBUJO.datos, WASM_DIBUJO, 48);
const A = JSON.parse(fs.readFileSync(process.argv[2]));
const out = [];
for (const a of A) {
  const b = a.red;
  m.prefijo(Float32Array.from(b.flat()));
  const p = Array.from(m.probs()),
    c = p.indexOf(Math.max(...p));
  for (let i = 0; i < 48; i++) m.nace({ clase: c, semilla: 77 + i * 40503, temp: 0.62 });
  const B = m.e.paso(),
    S = m.f(3, 6 * B);
  let v = 0,
    n = 0;
  for (let x = 0; x < 6 * B; x += 6)
    if (S[x + 5] === 1) {
      v++;
      n = S[x + 1];
    }
  for (let i = 0; i < 48; i++) m.e.mata(i);
  out.push([a.n, a.tipo, ES[c], +p[c].toFixed(2), v / 48, +n.toFixed(2)]);
}
fs.writeFileSync(process.argv[3], JSON.stringify(out));
const h = {};
for (const o of out) {
  (h[o[1]] ??= []).push(o[4]);
}
for (const k in h) {
  const v = h[k];
  console.log(
    k,
    v.length,
    'acaba ya >=.5:',
    v.filter((x) => x >= 0.5).length,
    '>=.25:',
    v.filter((x) => x >= 0.25).length,
  );
}
console.log(
  out
    .filter((o) => o[4] >= 0.25)
    .slice(0, 60)
    .map((o) => o.join(' '))
    .join('\n'),
);
