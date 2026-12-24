// velocidad (de 1 m/s pedido) antes y después de arrancar patas en marcha: node rotas.mjs pesos L
// cuántas
import fs from 'fs';
const env = { sinf: Math.sin, cosf: Math.cos, expf: Math.exp, logf: Math.log, atan2f: Math.atan2 };
const [, , f, L_, q_] = process.argv,
  L = +L_,
  Q = +q_;
const NB = 19,
  R = 12;
const b = fs.readFileSync(f);
const {
  instance: { exports: X },
} = await WebAssembly.instantiate(fs.readFileSync('cuerpo.wasm'), { env });
new Float32Array(X.memory.buffer, X.pesos(0), X.npesos()).set(
  new Float32Array(b.buffer, b.byteOffset, 8690),
);
for (let r = 0; r < R; r++) {
  X.crea(r, L, 0, 1 + r * 7, 0);
  X.ponRuido(r, 0);
  for (let k = 0; k < 4; k++) {
    X.forma(r, k, 1, 0.24, 0.3, 0.3, 0.28, 1);
    for (let i = 0; i < L; i++) X.angulo(r, k, i, (i * 6.2832) / L + 0.3 + r * 0.5 + k * 0.35);
    X.coloca(r, k, 0, 0, 0.6, 0, 0);
    X.olvida(r, k);
  }
}
const pos = () => {
  const a = new Float32Array(X.memory.buffer, X.salida(), NB * 32 * R),
    p = [];
  for (let r = 0; r < R; r++)
    for (let k = 0; k < 4; k++)
      p.push([a[r * NB * 32 + k * NB * 8], a[r * NB * 32 + k * NB * 8 + 2]]);
  return p;
};
const anda = (s) => {
  for (let t = 0; t < s * 30; t++)
    for (let r = 0; r < R; r++) {
      for (let k = 0; k < 4; k++)
        for (let m = 0; m < 7; m++) X.meta(r, k, m, m ? -1 : 1, 0, m ? 0.2 : 1);
      X.tic(r, r + 1);
    }
};
const vel = (s) => {
  const a = pos();
  anda(s);
  const c = pos();
  const v = c.map((x, i) => (x[0] - a[i][0]) / s).sort((x, y) => x - y);
  return (
    (v.reduce((x, y) => x + y) / v.length).toFixed(2) +
    ' med ' +
    v[24].toFixed(2) +
    ' parados ' +
    v.filter((x) => x < 0.2).length +
    '/48'
  );
};
anda(5);
console.log(L, 'antes', vel(5));
for (let r = 0; r < R; r++)
  for (let k = 0; k < 4; k++)
    for (let i = 0; i < Q; i++) X.suelta(r, k, 1 + ((r + k + i * (k & 1 ? 2 : 1)) % L) * 3);
console.log(L, '-', Q, '0 a 2 s', vel(2), '| 2 a 10 s', vel(8));
