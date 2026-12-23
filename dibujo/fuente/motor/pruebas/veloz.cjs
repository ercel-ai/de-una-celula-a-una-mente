// Fichas por segundo de un solo trabajador: ramas en lote continuo con prefijo de 20 fichas
const { Motor, Denso, red, wasm } = require('./nodo.cjs');
const [, , pes, vers = 'relajado,madd,dot16,mul16,float', N = 32, seg = 2] = process.argv;
const r = red(pes);
for (const v of vers.split(',')) {
  let m;
  if (v === 'float') {
    const w = r.pesos();
    m = new Denso(
      { cfg: r.datos.cfg, denso: Object.entries(w).map(([n, x]) => [n, x, r.formas[n][0]]) },
      [wasm(v)],
      +N,
    );
  } else m = new Motor(r.datos, [wasm(v)], +N);
  const p = [];
  for (let i = 0; i < 19; i++)
    p.push(128 + 70 * Math.cos((i / 18) * 6.283), 128 + 70 * Math.sin((i / 18) * 6.283), i ? 0 : 1);
  m.prefijo(Float32Array.from(p));
  let s = 0,
    f = 0,
    fin = 0,
    t0 = 0,
    pas = 0,
    mx = 0,
    T = [];
  const go = (ms) => {
    f = fin = pas = mx = 0;
    T = [];
    t0 = performance.now();
    let t = t0;
    while (t - t0 < ms) {
      while (m.nace({ clase: s % 256, semilla: s, temp: 1, minp: 0.02 }) >= 0) s++;
      const B = m.e.paso();
      f += B;
      pas++;
      const S = m.f(3, 6 * B);
      for (let b = 5; b < 6 * B; b += 6) if (S[b]) fin++;
      const u = performance.now();
      mx = Math.max(mx, u - t);
      T.push(u - t);
      t = u;
    }
    return performance.now() - t0;
  };
  go(700);
  const ms = go(seg * 1000);
  T.sort((a, b) => a - b);
  let q = performance.now();
  let k = 0;
  for (; k < 200; k++) {
    m.e.trunca(1);
    m.e.prefijo(1, 21, -1, 1);
  }
  q = (performance.now() - q) / k;
  let u = performance.now();
  for (k = 0; k < 200; k++) {
    m.e.trunca(20);
    m.e.prefijo(20, 21, -1, 1);
  }
  u = (performance.now() - u) / k;
  m.f(8, 1);
  let w = performance.now();
  m.e.mapaclases(4);
  m.e.mapacero();
  for (k = 0; k < 20; k++) m.e.mapasuma(k & 3, 0.25);
  w = (performance.now() - w) / 20;
  console.log(
    v.padEnd(9),
    `N=${N}`,
    (((f / ms) * 1000) | 0) + ` fichas/s (${((N / T[(T.length / 10) | 0]) * 1000) | 0} sin ruido)`,
    (((fin / ms) * 1000) | 0) + ' dibujos/s',
    `paso ${(ms / pas).toFixed(2)} ms (máx ${mx.toFixed(1)})`,
    `prefijo de 20: ${q.toFixed(2)} ms, 1 más: ${u.toFixed(2)} ms, mapa ${w.toFixed(2)} ms/clase`,
    `memoria ${(m.e.memory.buffer.byteLength / 1048576).toFixed(1)} MB`,
  );
}
