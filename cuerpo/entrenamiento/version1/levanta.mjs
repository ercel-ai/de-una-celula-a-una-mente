// velocidad pedida=1 antes y después de cruzar los cables de TODAS las rodillas: node cable.mjs
// pesos ruido L
import fs from 'fs';
const env = { sinf: Math.sin, cosf: Math.cos, expf: Math.exp, logf: Math.log, atan2f: Math.atan2 };
const {
  instance: { exports: X },
} = await WebAssembly.instantiate(fs.readFileSync('cuerpo.wasm'), { env });
const [, , f, ru = 0, L = 5] = process.argv;
const b = fs.readFileSync(f);
new Float32Array(X.memory.buffer, X.pesos(0), X.npesos()).set(
  new Float32Array(b.buffer, b.byteOffset, X.npesos()),
);
const NB = 19,
  R = 12;
for (let r = 0; r < R; r++) {
  X.crea(r, +L, 0, 1, 0);
  X.ponRuido(r, +ru);
  for (let k = 0; k < 4; k++) {
    X.forma(r, k, 1, 0.24, 0.3, 0.3, 0.28, 1);
    for (let i = 0; i < L; i++) X.angulo(r, k, i, (i * 6.2832) / L + 0.3 + r * 0.2 + k * 0.35);
    X.coloca(r, k, 0, 0, 0.6, r, 1.2 + ((r * 4 + k) % 7) * 0.6);
    X.olvida(r, k);
  }
}
const P = [],
  lee = () => {
    const a = new Float32Array(X.memory.buffer, X.salida(), NB * 32 * R),
      p = [];
    for (let r = 0; r < R; r++) for (let k = 0; k < 4; k++) p.push(a[r * NB * 32 + k * NB * 8]);
    P.push(p);
  };
const solo = process.argv[5];
const T = solo ? [24] : [8, 14, 8];
let out = [];
const vuelta = solo ? [+solo] : [1, -1, 1];
for (let e = 0; e < T.length; e++) {
  X.rodillas(vuelta[e]);
  for (let s = 0; s < T[e] * 2; s++) {
    for (let q = 0; q < 15; q++) {
      for (let r = 0; r < R; r++) {
        for (let k = 0; k < 4; k++) for (let m = 0; m < 7; m++) X.meta(r, k, m, 1, 0, m ? 0.45 : 1);
        X.tic(r, r + 1);
      }
    }
    lee();
    const n = P.length;
    if (n > 1) {
      let d = P[n - 1].map((x, i) => (x - P[n - 2][i]) * 2);
      out.push(d.filter((v) => v > 0.4).length);
    }
  }
  out.push('|');
}
console.log(f, 'patas', L, 'ruido', ru, out.join(' '));
