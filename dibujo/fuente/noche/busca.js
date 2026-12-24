// Con el mismo trabajo (puntos calculados), qué da mejores finales: muchos intentos y quedarse con
// el mejor, o ir podando los que prometen menos
// MOTOR=../motor2/ node busca.js arranques.json salida.json pesos.js n_arranques
// presupuesto(puntos)
const C = require('../datosweb/comun.js'),
  fs = require('fs'),
  [fe, fo, pes] = process.argv.slice(2, 5),
  [NA = 40, PR = 960, TE = 0.62] = process.argv.slice(5).map(Number),
  { m } = C.abre(pes, 128),
  e = m.e;
const A = JSON.parse(fs.readFileSync(fe, 'utf8')).filter((a) => a.b.length < 70);
const lee = (B, r) => {
  const S = m.f(3, 6 * B),
    f = [];
  for (let x = 0; x < 6 * B; x += 6) {
    const q = r.get(S[x]);
    if (S[x + 5] === 1) {
      q.fin = 1;
      q.q = S[x + 1];
      f.push(q);
      r.delete(S[x]);
    } else {
      q.p.push([+S[x + 1].toFixed(1), +S[x + 2].toFixed(1), S[x + 3]]);
      if (S[x + 5] === 2) {
        q.q = -9;
        f.push(q);
        r.delete(S[x]);
      }
    }
  }
  return f;
};
// etapas: [[a qué punto, cuántas quedan]...]; rebrota: rellena copiando las mejores en vez de solo
// quitar
function busca(c, sem, n, etapas, rebrota) {
  const r = new Map(),
    fin = [];
  let g = 0,
    t = 0,
    k = 0;
  for (let i = 0; i < n; i++)
    r.set(m.nace({ clase: c, semilla: (sem + i * 40503) >>> 0, temp: TE }), { p: [] });
  let cop = 0;
  for (;;) {
    const B = e.paso();
    if (!B) break;
    g += B;
    t++;
    fin.push(...lee(B, r));
    const et = etapas[k];
    if (et && t === et[0]) {
      k++;
      const v = [...r].map(([i, q]) => [i, e.promete(i), q]).sort((a, b) => b[1] - a[1]);
      if (v.length) {
        const q = v.slice(0, et[1]);
        for (const x of v.slice(et[1])) {
          e.mata(x[0]);
          r.delete(x[0]);
        }
        if (rebrota)
          for (let j = 0; j < rebrota[k - 1] - q.length; j++) {
            const o = q[j % q.length];
            const h = e.bifurca(o[0], (sem + 7919 * ++cop) >>> 0);
            if (h >= 0) r.set(h, { p: o[2].p.slice() });
          }
      }
    }
  }
  fin.sort((a, b) => b.q - a.q);
  return { g, n: fin.length, p: fin[0]?.p || [], q: fin[0]?.q ?? -9 };
}
const M = {
  uno: (c) => [1, []],
  mejor8: () => [8, []],
  mejor16: () => [16, []],
  mejor32: () => [32, []],
  mejor64: () => [64, []],
  poda32: () => [
    32,
    [
      [6, 16],
      [14, 8],
    ],
  ],
  poda64: () => [
    64,
    [
      [6, 32],
      [14, 16],
    ],
  ],
  poda128: () => [
    128,
    [
      [5, 48],
      [12, 20],
    ],
  ],
  rama32: () => [
    32,
    [
      [6, 8],
      [14, 8],
      [24, 8],
    ],
    [24, 20, 12],
  ],
  rama64: () => [
    64,
    [
      [6, 16],
      [14, 12],
      [24, 8],
    ],
    [40, 32, 20],
  ],
};
if (process.env.SOLO) for (const k in M) if (!process.env.SOLO.split(',').includes(k)) delete M[k];
const o = [],
  st = {};
for (let i = 0; i < Math.min(NA, A.length); i++) {
  const a = A[(i * (A.length / Math.min(NA, A.length))) | 0];
  m.prefijo(Float32Array.from(a.b.flat()));
  const pr = m.probs();
  let c = 0;
  for (let k = 1; k < 256; k++) if (pr[k] > pr[c]) c = k;
  for (const k in M)
    for (let s = 0; s < 2; s++) {
      const [n, et, re] = M[k](),
        t = performance.now(),
        x = busca(c, ((i * 977 + s * 131071) * 2654435761) >>> 0, n, et, re);
      st[k] = st[k] || [0, 0, 0];
      st[k][0] += x.g;
      st[k][1] += performance.now() - t;
      st[k][2]++;
      o.push({ k, a: i, s, c, b: a.b, p: x.p, q: x.q });
    }
}
for (const k in st)
  console.log(
    k.padEnd(8),
    'puntos',
    (st[k][0] / st[k][2]).toFixed(0),
    'ms',
    (st[k][1] / st[k][2]).toFixed(1),
  );
fs.writeFileSync(fo, JSON.stringify(o));
