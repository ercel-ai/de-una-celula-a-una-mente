// Con y sin memoria, cinco veces alternadas, un hilo y la máquina sola. Se queda con la mediana.
const C = require('./comun.js'),
  { m } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js', 24),
  S = [
    [44, 158, 1],
    [82, 100, 0],
    [146, 102, 0],
    [186, 138, 0],
    [214, 112, 0],
    [84, 99, 1],
    [80, 62, 0],
    [104, 93, 0],
  ];
m.prefijo(Float32Array.from(S.flat()));
const corre = (n) => {
  let k = 0,
    fin = 0;
  const t0 = performance.now();
  m.e.multiplicaciones();
  for (;;) {
    while (k < n && m.nace({ clase: (k * 37) % 256, semilla: k + 1, temp: 0.62 }) >= 0) k++;
    const B = m.e.paso();
    if (!B) break;
    const q = m.f(3, 6 * B);
    for (let b = 5; b < 6 * B; b += 6) if (q[b]) fin++;
  }
  const s = (performance.now() - t0) / 1000;
  return { dib: fin / s, ops: m.e.multiplicaciones() / s / 1e9, por: 0 };
};
const R = { con: [], sin: [] };
corre(500);
for (let i = 0; i < 5; i++) {
  m.e.recuerda(1);
  R.con.push(corre(3000));
  m.e.recuerda(0);
  R.sin.push(corre(96));
  m.e.recuerda(1);
}
const med = (l, k) => l.map((x) => x[k]).sort((a, b) => a - b)[2];
for (const k of ['con', 'sin'])
  console.log(
    k,
    'dibujos/s',
    R[k].map((x) => x.dib.toFixed(1)).join(' '),
    'mediana',
    med(R[k], 'dib').toFixed(1),
    '| miles de millones de multiplicaciones/s, mediana',
    med(R[k], 'ops').toFixed(1),
    '|',
    m.version,
  );
