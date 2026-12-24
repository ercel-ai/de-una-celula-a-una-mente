// 240 dibujos del examen sacados al azar (semilla fija) con las tres respuestas de la red en cada
// corte; y los fallos más seguros
const C = require('./comun.js'),
  fs = require('fs'),
  { m, R } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js'),
  E = C.examen(),
  F = [0.15, 0.25, 0.5, 0.75, 1];
let s = 2026;
const az = () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const lee = (i) => {
  const d = E[i],
    f = C.coloca(d.X, d.P).slice(0, 159);
  m.prefijo(Float32Array.from(f.flat()));
  const ac = C.largos(f),
    t = ac[ac.length - 1],
    n = [],
    r = [];
  for (const x of F) {
    const k = ac.findIndex((v) => v >= x * t - 1e-6);
    n.push(k + 1);
    const q = m.probs(k + 1),
      o = [...q.keys()].sort((a, b) => q[b] - q[a]).slice(0, 3);
    r.push(o.flatMap((j) => [j, Math.round(q[j] * 100)]));
  }
  const t2 = [];
  let u = null;
  for (let k = 0; k < f.length; k++) {
    if (d.P[k] === 1) t2.push((u = []));
    u.push(d.X[2 * k], d.X[2 * k + 1]);
  }
  return { i, c: d.c, n, r, t: t2 };
};
const v = new Set();
while (v.size < 240) v.add((az() * E.length) | 0);
const o = JSON.parse(fs.readFileSync('ex0.json')).concat(
    ...[1, 2, 3].map((i) => JSON.parse(fs.readFileSync(`ex${i}.json`))),
  ),
  mal = o.filter((r) => r[14] > 0).sort((a, b) => b[16] - a[16]),
  ya = new Set(),
  fa = [];
for (const r of mal) {
  if (ya.has(r[1]) || ya.has(1000 + r[15])) continue;
  ya.add(r[1]);
  ya.add(1000 + r[15]);
  fa.push(lee(r[0]));
  if (fa.length >= 24) break;
}
fs.writeFileSync('m240.json', JSON.stringify({ m: [...v].map(lee), fa }));
console.log(fa.map((x) => R.ES[x.c] + '->' + R.ES[x.r[4][0]] + ' ' + x.r[4][1]).join(' | '));
