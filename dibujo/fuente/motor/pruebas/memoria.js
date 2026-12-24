// Con y sin memoria: mismos dibujos punto por punto, cuántos por segundo y cuántas multiplicaciones
const fs = require('fs'),
  D = process.env.D || 'trabajo/';
const abre = (mo, ramas) =>
  new Function(
    fs.readFileSync(D + mo + '/trabajador.js', 'utf8').split(/if ?\(typeof postMessage/)[0] +
      '\n' +
      fs.readFileSync(D + mo + '/wasm.js', 'utf8') +
      '\n' +
      fs.readFileSync(D + 'pieza/pesos.js', 'utf8') +
      `\n;return{m:new Motor(RED_DIBUJO.datos,WASM_DIBUJO,${ramas}),R:RED_DIBUJO}`,
  )();
const S = [
  [44, 158, 1],
  [82, 100, 0],
  [146, 102, 0],
  [186, 138, 0],
  [214, 112, 0],
  [84, 99, 1],
  [80, 62, 0],
  [104, 93, 0],
];
const corre = (m, n, ramas, seg) => {
  const o = [];
  let k = 0,
    t0 = performance.now(),
    fin = 0,
    fichas = 0;
  const h = {};
  m.e.multiplicaciones?.();
  for (;;) {
    while (k < n) {
      const s = m.nace({ clase: (k * 37) % 256, semilla: k + 1, temp: 0.62 });
      if (s < 0) break;
      h[s] = k;
      o[k] = [];
      k++;
    }
    const B = m.e.paso();
    if (!B) break;
    fichas += B;
    const q = m.f(3, 6 * B);
    for (let b = 0; b < 6 * B; b += 6) {
      o[h[q[b]]].push(q[b + 1], q[b + 2], q[b + 3], q[b + 4]);
      if (q[b + 5]) fin++;
    }
    if (seg && performance.now() - t0 > seg * 1000) break;
  }
  const ms = performance.now() - t0;
  return { o, fin, fichas, ms, ops: m.e.multiplicaciones?.() || 0 };
};
const nu = abre('motor_ok', 24),
  vi = fs.existsSync(D + 'motor_v1') ? abre('motor_v1', 24) : null;
for (const x of [nu, vi]) x?.m.prefijo(Float32Array.from(S.flat()));
if (vi) {
  for (let i = 0; i < 3; i++) {
    const a = corre(nu.m, 300, 24),
      b = corre(vi.m, 300, 24);
    console.log(
      'nuevo = viejo:',
      JSON.stringify(a.o) === JSON.stringify(b.o),
      '| ms',
      a.ms.toFixed(0),
      b.ms.toFixed(0),
    );
  }
}
nu.m.e.recuerda(1);
const a = corre(nu.m, 2048, 24);
nu.m.e.recuerda(0);
const b = corre(nu.m, 96, 24);
nu.m.e.recuerda(1);
const a2 = corre(nu.m, 96, 24);
console.log(
  'mismos bits con y sin memoria:',
  JSON.stringify(b.o) === JSON.stringify(a2.o),
  nu.m.version,
);
for (const [n, x] of [
  ['con', a],
  ['sin', b],
])
  console.log(
    n,
    'dibujos/s',
    ((x.fin / x.ms) * 1000).toFixed(1),
    'puntos/s',
    ((x.fichas / x.ms) * 1000).toFixed(0),
    'mult/s',
    (((x.ops / x.ms) * 1000) / 1e9).toFixed(2) + ' G',
    'mult/dibujo',
    (x.ops / x.fin / 1e6).toFixed(1) + ' M',
  );
