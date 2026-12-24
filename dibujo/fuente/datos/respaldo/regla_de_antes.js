// Los mismos casos que intentos.js, pero eligiendo como la primera red: 64 dibujos sin nota propia,
// se releen a ciegas
// y gana el que mejor se reconoce. Con MOTOR=…/registros/primera-red/motor.js y
// PESOS=…/registros/primera-red/pesos.js hace lo mismo con aquella; sin su motor sale mal y no
// avisa.
// uso: node regla_de_antes.js parte de [por clase=4] [fracción=.25] deja antes-<parte>.json donde
// se lance
const C = require('./comun.js'),
  fs = require('fs'),
  [pa, de, PORC = 4, FR = 0.25] = process.argv.slice(2).map(Number),
  PESOS = process.env.PESOS || __dirname + '/../../../pesos.js',
  { m } = C.abre(PESOS, 32),
  { m: j } = C.abre(PESOS, 1);
const lim = (x, a, b) => (x < a ? a : x > b ? b : x),
  umbral = (f) => {
    let l = 0;
    for (let i = 1; i < f.length; i++)
      if (!f[i][2]) l += Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]);
    return lim(190 - 0.4 * l, 30, 150);
  },
  largoDe = (u, pts) => {
    let l = 0,
      a = u;
    for (const p of pts) {
      if (!p[2]) l += Math.hypot(p[0] - a[0], p[1] - a[1]);
      a = p;
    }
    return l;
  };
const E = C.examen(),
  sal = [];
E.forEach((d, i) => {
  const n = (i % 100) - 20;
  if (n < 0 || n >= PORC) return;
  const caso = d.c * PORC + n;
  if (caso % de !== pa) return;
  const f = C.coloca(d.X, d.P).slice(0, 159),
    ac = C.largos(f),
    t = ac[ac.length - 1],
    k = ac.findIndex((v) => v >= FR * t - 1e-6),
    b = f.slice(0, k + 1);
  if (b.length < 2) b.push([b[0][0] + 1.5, b[0][1] + 1, 0]);
  m.prefijo(Float32Array.from(b.flat()));
  const o = [],
    h = {};
  let q = 0;
  for (;;) {
    while (q < 64) {
      const s = m.nace({ clase: d.c, semilla: ((caso * 64 + q) * 2654435761) >>> 0, temp: 0.62 });
      if (s < 0) break;
      h[s] = q;
      o[q] = { p: [], lp: 0, n: 0 };
      q++;
    }
    const B = m.e.paso();
    if (!B) break;
    const S = m.f(3, 6 * B);
    for (let x = 0; x < 6 * B; x += 6) {
      const r = o[h[S[x]]];
      r.lp += S[x + 4];
      r.n++;
      if (S[x + 5] !== 1) r.p.push([+S[x + 1].toFixed(1), +S[x + 2].toFixed(1), S[x + 3]]);
    }
  }
  for (const r of o) {
    r.lp /= r.n;
    const g = b.concat(r.p);
    if (!r.p.length || g.length > 150) {
      r.s = 0;
      continue;
    }
    j.prefijo(Float32Array.from(g.flat()));
    const pr = j.probs();
    r.r = +pr[d.c].toFixed(4);
    r.s = pr[d.c] * (0.2 + 0.8 * Math.min(1, largoDe(b[b.length - 1], r.p) / umbral(b)));
  }
  sal.push({ i, c: d.c, b, o: o.map((r) => [r.s, r.lp, r.p]) });
});
fs.writeFileSync(`antes-${pa}.json`, JSON.stringify(sal));
