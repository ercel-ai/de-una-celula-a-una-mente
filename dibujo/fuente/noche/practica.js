// La red practica: termina K veces cada arranque, y otra vez buscando como en la página (NB dibujos
// a la vez), y lo guarda todo en binario para ponerle nota
// node practica.js arranques.json salida.bin pesos.js K parte de [temp=.62]. Registro: clase u8,
// arranque u32, intento u8, n_arranque u8, n u8, propia f32, puntos (x u8,y u8,pluma u8)
const NB = +process.env.NB || 0,
  C = require('../datosweb2/comun.js'),
  fs = require('fs'),
  [fe, fs_, pes] = process.argv.slice(2, 5),
  [K, pa, de, TE = 0.62] = process.argv.slice(5).map(Number),
  { m } = C.abre(pes, 48);
let g = 7919 * (pa + 1) + K;
const az = () => {
  g = (Math.imul(g, 1664525) + 1013904223) >>> 0;
  return g / 4294967296;
};
const A = JSON.parse(fs.readFileSync(fe, 'utf8')),
  f = fs.openSync(fs_, 'w');
let B0 = Buffer.alloc(1 << 22),
  o = 0,
  n = 0;
const t0 = Date.now();
const sem = ((Date.now() / 1000) | 0) * 31;
for (let ia = pa; ia < A.length; ia += de) {
  const a = A[ia];
  if (a.b.length > 70) continue;
  m.prefijo(Float32Array.from(a.b.flat()));
  const pr = m.probs().slice(),
    l = [...pr.keys()]
      .sort((x, y) => pr[y] - pr[x])
      .slice(0, 8)
      .filter((c, k, l) => pr[c] > pr[l[0]] * 0.3);
  let s = 0;
  for (const c of l) s += pr[c];
  let u = az() * s,
    c = l[0];
  for (const x of l) {
    u -= pr[x];
    if (u <= 0) {
      c = x;
      break;
    }
  }
  if (a.c >= 0 && az() < 0.5) c = a.c;
  const h = {},
    r = [...Array(K)].map(() => ({ p: [], q: NaN }));
  let q = 0;
  for (;;) {
    while (q < K) {
      const s = m.nace({
        clase: c,
        semilla: ((ia * 977 + q * 40503 + sem) * 2654435761) >>> 0,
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
      else v.p.push([S[x + 1], S[x + 2], S[x + 3]]);
    }
  }
  if (NB) {
    const ul = a.b[a.b.length - 1];
    let al = 0;
    for (let i = 1; i < a.b.length; i++)
      if (!a.b[i][2]) al += Math.hypot(a.b[i][0] - a.b[i - 1][0], a.b[i][1] - a.b[i - 1][1]);
    const bu = new m.constructor.Busca(m, {
      clase: c,
      semilla: ((ia * 977 + sem + 5) * 2654435761) >>> 0,
      temp: TE,
      n: NB,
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
    for (const h of bu.hechos) if (h.nota > -9) r.push({ p: h.pts, q: h.nota });
  }
  r.forEach((v, k) => {
    const t = a.b.concat(v.p);
    if (!v.p.length || t.length > 100 || v.q !== v.q) return;
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9;
    for (const p of t) {
      x0 = Math.min(x0, p[0]);
      y0 = Math.min(y0, p[1]);
      x1 = Math.max(x1, p[0]);
      y1 = Math.max(y1, p[1]);
    }
    const e = 255 / Math.max(x1 - x0, y1 - y0, 1);
    if (o + 16 + 3 * t.length > B0.length) {
      fs.writeSync(f, B0, 0, o);
      o = 0;
    }
    B0[o] = c;
    B0.writeUInt32LE(ia, o + 1);
    B0[o + 5] = k;
    B0[o + 6] = a.b.length;
    B0[o + 7] = t.length;
    B0.writeFloatLE(v.q, o + 8);
    o += 12;
    for (const p of t) {
      B0[o++] = Math.round((p[0] - x0) * e);
      B0[o++] = Math.round((p[1] - y0) * e);
      B0[o++] = p[2] ? 1 : 0;
    }
    n++;
  });
}
fs.writeSync(f, B0, 0, o);
console.log(pa, n, 'intentos', ((n / (Date.now() - t0)) * 1000).toFixed(0) + '/s');
