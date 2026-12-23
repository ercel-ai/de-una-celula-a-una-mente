// Imagina 64 dibujos sin prefijo y 64 que nacen del mismo círculo; los deja en dibujos.json
const fs = require('fs'),
  { Motor, red, R } = require('./nodo.cjs'),
  { fichasDeTrazos } = require('../trazo.js');
const [, , pes, sal, temp = 0.8] = process.argv;
const r = red(pes),
  vm = require('vm');
const W = vm.runInThisContext(fs.readFileSync(R + '/wasm.js', 'utf8') + ';WASM_DIBUJO');
const m = new Motor(r.datos, W, 32);
console.log('versión', m.version);
const c = [];
for (let i = 0; i <= 150; i++)
  c.push([128 + 62 * Math.cos((i / 150) * 6.283), 128 + 62 * Math.sin((i / 150) * 6.283)]);
const lam = [];
for (const p of [new Float32Array(0), fichasDeTrazos([c])]) {
  m.prefijo(p);
  const cola = [],
    o = [];
  for (let i = 0; i < 64; i++)
    cola.push({ clase: i * 4 + (i % 4), semilla: i + 1, temp: +temp, minp: 0.04, k: i });
  const h = {};
  let q = 0;
  for (;;) {
    while (q < cola.length) {
      const s = m.nace(cola[q]);
      if (s < 0) break;
      h[s] = cola[q];
      o[q] = { clase: r.ES[cola[q].clase], p: [...p], n: p.length / 3, lp: 0 };
      q++;
    }
    const B = m.e.paso();
    if (!B) break;
    const S = m.f(3, 6 * B);
    for (let b = 0; b < 6 * B; b += 6) {
      const t = o[h[S[b]].k];
      t.lp += S[b + 4];
      if (S[b + 3] !== 2) t.p.push(S[b + 1], S[b + 2], S[b + 3]);
    }
  }
  lam.push(o);
}
fs.writeFileSync(sal, JSON.stringify(lam));
console.log(
  lam.map(
    (l) => 'puntos de media ' + (l.reduce((a, d) => a + d.p.length / 3 - d.n, 0) / 64).toFixed(1),
  ),
);
