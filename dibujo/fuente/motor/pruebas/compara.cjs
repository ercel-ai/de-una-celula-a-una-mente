// Logits del motor en los dibujos de examen: entrada.json -> salida.bin
const fs = require('fs'),
  { Motor, Denso, red, wasm } = require('./nodo.cjs');
const [, , dir, ver, pes] = process.argv;
const J = JSON.parse(fs.readFileSync(dir + '/entrada.json'));
const AN = +(process.env.ANCHO || 256),
  NL = +(process.env.CAPAS || 6);
let m;
if (pes.endsWith('.js')) {
  const r = red(pes);
  m = new Motor(r.datos, [wasm(ver)], 8);
} else {
  const b = fs.readFileSync(pes),
    F = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  let o = 0;
  m = new Denso(
    {
      cfg: { d: AN, nl: NL, nh: AN / 32, mlp: 3 * AN, nc: 256, ctx: 160 },
      denso: J.tensores.map(([n, k, f]) => [n, F.subarray(o, (o += k)), f]),
    },
    [wasm(ver)],
    8,
  );
}
const e = m.e,
  out = [],
  oct = (c) => (c < 0 ? 0 : c > 255 ? 255 : c | 0);
const lee = (h, t) => {
  e.logits(h, t.op > 1 ? 0 : t.op, t.ox < 0 ? 0 : t.ox, oct(t.x), oct(t.y), e.buf(4));
  out.push(m.f(4, 772).slice());
};
for (const d of J.dibujos) {
  const T = d.t,
    h = d.h,
    // fichas 0..h ciegas; la h se repite con clase y sigue una rama forzada entre otras que sueñan
    H = e.buf(7);
  m.prefijo(new Float32Array(0));
  const p = [];
  for (let i = 1; i <= h; i++) p.push(T[i].x, T[i].y, T[i].p === 1 ? 1 : 0);
  for (let k = 1; k <= h; k++) {
    if (k % 3 === 0 || k === h) m.prefijo(Float32Array.from(p.slice(0, 3 * k)));
  } // a trozos, como al dibujar
  for (let i = 0; i <= h; i++) lee(H + i * AN * 4, T[i]);
  const s = [];
  for (let k = 0; k < 6; k++)
    s.push(m.nace({ clase: (d.c + k * (k === 3 ? 0 : 7)) % 256, semilla: k, temp: 1, minp: 0 }));
  const mia = s[3];
  for (let i = h; i < T.length; i++) {
    if (i > h) {
      const t = T[i];
      e.fuerza(mia, t.x, t.y, T[i - 1].x, T[i - 1].y, t.ix, t.iy, t.p);
    }
    e.paso();
    lee(e.buf(6) + mia * AN * 4, T[i]);
  }
  // y el dibujo entero a ciegas, de una vez
  m.prefijo(Float32Array.from(T.slice(1).flatMap((t) => [t.x, t.y, t.p === 1 ? 1 : 0])));
  for (let i = 0; i < T.length; i++) lee(H + i * AN * 4, T[i]);
}
const o = new Float32Array(out.length * 772);
out.forEach((a, i) => o.set(a, i * 772));
fs.writeFileSync(dir + '/salida.bin', Buffer.from(o.buffer));
