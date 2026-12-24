// Termina cada arranque K veces con la clase que elegiría la página (o la de verdad), como la obra:
// node termina.js entra.json sale.json pesos.js K parte de [temp]
const C = require('../datosweb/comun.js'),
  fs = require('fs'),
  [fe, fs_, pes] = process.argv.slice(2, 5),
  [K, pa, de, TE = 0.62] = process.argv.slice(5).map(Number),
  { m } = C.abre(pes, 32),
  { m: j } = C.abre(pes, 1);
let g = 7919 * (pa + 1) + K;
const az = () => {
  g = (Math.imul(g, 1664525) + 1013904223) >>> 0;
  return g / 4294967296;
};
const A = JSON.parse(fs.readFileSync(fe, 'utf8')),
  sal = [];
A.forEach((a, ia) => {
  if (ia % de !== pa || a.t !== 'red') return;
  m.prefijo(Float32Array.from(a.b.flat()));
  const pr = m.probs().slice(),
    o = [...pr.keys()]
      .sort((x, y) => pr[y] - pr[x])
      .slice(0, 8)
      .filter((c, k, l) => pr[c] > pr[l[0]] * 0.3);
  let s = 0;
  for (const c of o) s += pr[c];
  let u = az() * s,
    c = o[0];
  for (const x of o) {
    u -= pr[x];
    if (u <= 0) {
      c = x;
      break;
    }
  }
  if (a.c >= 0 && az() < 0.4) c = a.c;
  const h = {},
    r = [...Array(K)].map(() => []);
  let q = 0;
  for (;;) {
    while (q < K) {
      const s = m.nace({
        clase: c,
        semilla: ((ia * 977 + q * 40503 + 1) * 2654435761) >>> 0,
        temp: TE,
      });
      if (s < 0) break;
      h[s] = q++;
    }
    const B = m.e.paso();
    if (!B) break;
    const S = m.f(3, 6 * B);
    for (let x = 0; x < 6 * B; x += 6)
      if (S[x + 5] !== 1) r[h[S[x]]].push([+S[x + 1].toFixed(1), +S[x + 2].toFixed(1), S[x + 3]]);
  }
  r.forEach((p, k) => {
    if (!p.length || a.b.length + p.length > 155) return;
    j.prefijo(Float32Array.from(a.b.concat(p).flat()));
    sal.push({ t: 'red', a: ia, k, c, b: a.b, p, n: +j.probs()[c].toFixed(4) });
  });
});
fs.writeFileSync(fs_, JSON.stringify(sal));
console.log(pa, sal.length);
