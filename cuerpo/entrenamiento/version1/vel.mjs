// mide velocidad media por nº de patas con y sin ruido: node vel.mjs pesos [ruido] [seg]
import fs from 'fs';
const env = { sinf: Math.sin, cosf: Math.cos, expf: Math.exp, logf: Math.log, atan2f: Math.atan2 };
const {
  instance: { exports: X },
} = await WebAssembly.instantiate(fs.readFileSync('cuerpo.wasm'), { env });
const [, , f, ru = 0, seg = 12] = process.argv;
const b = fs.readFileSync(f);
new Float32Array(X.memory.buffer, X.pesos(0), X.npesos()).set(
  new Float32Array(b.buffer, b.byteOffset, X.npesos()),
);
const NB = 19;
let l = 0;
const res = [];
for (const L of [1, 2, 3, 4, 5, 6]) {
  for (let r = 0; r < 4; r++) {
    X.crea(l + r, L, 0, 1, 0);
    X.ponRuido(l + r, +ru);
    for (let k = 0; k < 4; k++) {
      X.forma(l + r, k, 1, 0.24, 0.3, 0.3, 0.28, 1);
      for (let i = 0; i < L; i++)
        X.angulo(l + r, k, i, (i * 6.2832) / L + 0.3 + r * 0.2 + k * 0.35);
      X.coloca(l + r, k, 0, 0, 0.6, 0, 0);
      X.olvida(l + r, k);
    }
  }
  const T = seg * 30;
  const s = (q) =>
    new Float32Array(X.memory.buffer, X.salida(), NB * 8 * 4 * (l + 4)).slice(
      l * NB * 32 + 0,
      (l + 4) * NB * 32,
    );
  const P = [];
  for (let t = 0; t < T; t++) {
    for (let r = 0; r < 4; r++) {
      for (let q = 0; q < 4; q++)
        for (let m = 0; m < 7; m++) X.meta(l + r, q, m, 1, 0, m ? 0.45 : 1);
      X.tic(l + r, l + r + 1);
    }
    if (t % 30 == 29 || t == 0) {
      const a = new Float32Array(X.memory.buffer, X.salida(), NB * 32 * (l + 4));
      const p = [];
      for (let r = 0; r < 4; r++)
        for (let k = 0; k < 4; k++) {
          p.push([a[(l + r) * NB * 32 + k * NB * 8], a[(l + r) * NB * 32 + k * NB * 8 + 2]]);
        }
      P.push(p);
    }
  }
  const v = (a, b) => {
    let m = 0;
    for (let i = 0; i < 16; i++) m += P[b][i][0] - P[a][i][0];
    return (m / 16 / (b - a)).toFixed(2);
  };
  const n = P.length;
  let z = 0;
  for (const p of P.slice(2)) for (const q of p) z += q[1];
  console.log(
    'patas',
    L,
    'vel',
    v(1, n >> 1),
    v(n >> 1, n - 1),
    'alt',
    (z / (P.length - 2) / 16).toFixed(2),
  );
  l += 4;
}
