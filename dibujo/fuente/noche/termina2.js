// Como termina.js con la red que se pone nota: de 48 intentos por arranque guarda cuatro (el que
// elegiría, uno de los ocho mejores y dos al azar)
const C = require('../datosweb2/comun.js'),
  fs = require('fs'),
  [fe, fs_, pes] = process.argv.slice(2, 5),
  [pa, de, TE = 0.62, K = 48] = process.argv.slice(5).map(Number),
  { m } = C.abre(pes, 48);
let g = 7919 * (pa + 1) + K + (+process.env.SEM || 0);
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
    r = [...Array(K)].map(() => ({ p: [], q: -9 }));
  let q = 0;
  for (;;) {
    while (!process.env.SOLOB && q < K) {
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
    for (let x = 0; x < 6 * B; x += 6) {
      const v = r[h[S[x]]];
      if (S[x + 5] === 1) v.q = S[x + 1];
      else v.p.push([+S[x + 1].toFixed(1), +S[x + 2].toFixed(1), S[x + 3]]);
    }
  }
  const l = r
    .filter((v) => v.p.length && a.b.length + v.p.length <= 150 && v.q > -9)
    .sort((x, y) => y.q - x.q);
  if (process.env.SOLOB) l.length = 0;
  else if (l.length < 12) return;
  const e = [0, 1 + ((az() * 7) | 0)];
  while (l.length && e.length < 4) {
    const j = (az() * l.length) | 0;
    if (!e.includes(j)) e.push(j);
  }
  // y el que saldría en la página, con la búsqueda
  const ul = a.b[a.b.length - 1],
    M = m.constructor;
  let al = 0;
  for (let i = 1; i < a.b.length; i++)
    if (!a.b[i][2]) al += Math.hypot(a.b[i][0] - a.b[i - 1][0], a.b[i][1] - a.b[i - 1][1]);
  const bu = new M.Busca(m, {
    clase: c,
    semilla: ia * 977 + 5,
    temp: TE,
    n: 32,
    desde: ul,
    minimo: Math.min(150, Math.max(30, 190 - 0.4 * al)) * 0.2,
  });
  while (bu.vivos.size) {
    const B = m.e.paso();
    if (!B) break;
    const S = m.f(3, 6 * B);
    for (let x = 0; x < 6 * B; x += 6) bu.recibe(S[x], S[x + 1], S[x + 2], S[x + 3], S[x + 5]);
    bu.criba();
  }
  const w = bu.mejor();
  if (w.nota > -9 && a.b.length + w.pts.length <= 150)
    sal.push({
      t: 'red',
      a: ia,
      k: 9,
      c,
      b: a.b,
      p: w.pts.map((p) => [+p[0].toFixed(1), +p[1].toFixed(1), p[2]]),
      n: +w.nota.toFixed(4),
      puesto: -1,
    });
  if (l.length)
    e.forEach((j, k) =>
      sal.push({ t: 'red', a: ia, k, c, b: a.b, p: l[j].p, n: +l[j].q.toFixed(4), puesto: j }),
    );
});
fs.writeFileSync(fs_, JSON.stringify(sal));
console.log(pa, sal.length);
