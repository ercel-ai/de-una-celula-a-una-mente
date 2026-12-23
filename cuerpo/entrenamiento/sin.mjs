// qué pasa al cortar los mensajes en marcha y al devolverlos: node sin.mjs pesos segundosSin
import fs from 'fs';
const env = { sinf: Math.sin, cosf: Math.cos, expf: Math.exp, logf: Math.log, atan2f: Math.atan2 };
const [, , fb = 'run/k_fase2.bin', S = '3', val = '0'] = process.argv;
const NB = 19,
  R = 12,
  b = fs.readFileSync(fb),
  w = new Float32Array(b.buffer, b.byteOffset, 8690);
const {
  instance: { exports: X },
} = await WebAssembly.instantiate(fs.readFileSync('cuerpo.wasm'), { env });
new Float32Array(X.memory.buffer, X.pesos(0), X.npesos()).set(w);
const L = 5;
for (let r = 0; r < R; r++) {
  X.crea(r, L, 0, 1 + r * 7, 0);
  X.ponRuido(r, 0);
  for (let k = 0; k < 4; k++) {
    X.mundo(r, k, 0.9, 9.81);
    X.forma(r, k, 1, 0.24, 0.3, 0.3, 0.28, 1);
    for (let i = 0; i < L; i++) X.angulo(r, k, i, (i * 6.2832) / L + 0.3 + r * 0.2 + k * 0.35);
    X.coloca(r, k, 0, 0, 0.6, 0, 0);
    X.olvida(r, k);
  }
}
const pos = () => {
  const a = new Float32Array(X.memory.buffer, X.salida(), NB * 32 * R),
    p = [];
  for (let r = 0; r < R; r++)
    for (let k = 0; k < 4; k++) {
      const o = r * NB * 32 + k * NB * 8,
        x = a[o + 3],
        y = a[o + 4];
      p.push([a[o], a[o + 2], 1 - 2 * (x * x + y * y)]);
    }
  return p;
};
let p0 = pos();
const T0 = 6,
  T1 = T0 + +S;
for (let t = 0; t < (T1 + 7) * 30; t++) {
  if (t === T0 * 30) for (let r = 0; r < R; r++) X.ponNervio(r, +val);
  if (t === T1 * 30) for (let r = 0; r < R; r++) X.ponNervio(r, 1);
  for (let r = 0; r < R; r++)
    for (let k = 0; k < 4; k++) for (let m = 0; m < 7; m++) X.meta(r, k, m, 1, 0, 1);
  X.tic(0, R);
  if ((t + 1) % 15 === 0) {
    const p = pos(),
      v = p.map((q, i) => (q[0] - p0[i][0]) * 2);
    p0 = p;
    console.log(
      ((t + 1) / 30).toFixed(1),
      t < T0 * 30 ? '  ' : t < T1 * 30 ? 'SIN' : 'con',
      'vel',
      (v.reduce((a, c) => a + c) / 48).toFixed(2),
      'alto',
      (p.reduce((a, c) => a + c[1], 0) / 48).toFixed(2),
      'caidas',
      p.filter((q) => q[1] < 0.27).length,
      'volcadas',
      p.filter((q) => q[2] < 0.3).length,
    );
  }
}
