// Examen grande: 25.600 dibujos no vistos, 100 por clase, con los pesos de 6 bits y el motor de la
// página
const C = require('./comun.js'),
  fs = require('fs'),
  [pa, de] = process.argv.slice(2).map(Number),
  { m } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js'),
  F = [0.15, 0.25, 0.5, 0.75, 1],
  o = [];
C.examen(process.argv[4]).forEach((d, i) => {
  if (i % de !== pa) return;
  const f = C.coloca(d.X, d.P).slice(0, 159);
  m.prefijo(Float32Array.from(f.flat()));
  const ac = C.largos(f),
    t = ac[ac.length - 1],
    r = [i, d.c];
  for (const x of F) {
    const k = ac.findIndex((v) => v >= x * t - 1e-6),
      q = m.probs(k + 1);
    let s = q[d.c],
      n = 0,
      b = 0;
    for (let j = 0; j < 256; j++) {
      if (q[j] > s) n++;
      if (q[j] > q[b]) b = j;
    }
    r.push(n, b, +q[b].toFixed(3));
  }
  o.push(r);
});
fs.writeFileSync(process.argv[5], JSON.stringify(o));
