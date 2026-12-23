// tabla de medidas: node medidas.mjs pesosBase pesosCruzados → una línea por número de patas y caso
import fs from 'fs';
const env = { sinf: Math.sin, cosf: Math.cos, expf: Math.exp, logf: Math.log, atan2f: Math.atan2 };
const [, , fb, fc] = process.argv;
const NB = 19,
  R = 12,
  lee = (f) => {
    const b = fs.readFileSync(f);
    return new Float32Array(b.buffer, b.byteOffset, 8690);
  };
async function mide(f, L, { nervio = 1, rod = 1, ruido = 0, mu = 0.9, seg = 16 }) {
  const {
    instance: { exports: X },
  } = await WebAssembly.instantiate(fs.readFileSync('cuerpo.wasm'), { env });
  new Float32Array(X.memory.buffer, X.pesos(0), X.npesos()).set(lee(f));
  for (let r = 0; r < R; r++) {
    X.crea(r, L, 0, 1 + r * 7, 0);
    X.ponRuido(r, ruido);
    X.ponNervio(r, nervio);
    for (let k = 0; k < 4; k++) {
      X.mundo(r, k, mu, 9.81);
      X.forma(r, k, 1, 0.24, 0.3, 0.3, 0.28, 1);
      for (let i = 0; i < L; i++) X.angulo(r, k, i, (i * 6.2832) / L + 0.3 + r * 0.2 + k * 0.35);
      X.coloca(r, k, 0, 0, 0.6, 0, 0);
      X.olvida(r, k);
    }
  }
  X.rodillas(rod);
  const pos = () => {
    const a = new Float32Array(X.memory.buffer, X.salida(), NB * 32 * R),
      p = [];
    for (let r = 0; r < R; r++) for (let k = 0; k < 4; k++) p.push(a[r * NB * 32 + k * NB * 8]);
    return p;
  };
  let p0;
  for (let t = 0; t < seg * 30; t++) {
    if (t === 180) p0 = pos();
    for (let r = 0; r < R; r++) {
      for (let k = 0; k < 4; k++) for (let m = 0; m < 7; m++) X.meta(r, k, m, 1, 0, m ? 0.45 : 1);
      X.tic(r, r + 1);
    }
  }
  const p1 = pos(),
    v = p1.map((x, i) => (x - p0[i]) / (seg - 6)).sort((a, b) => a - b);
  return (
    (v.reduce((a, b) => a + b) / v.length).toFixed(2) +
    ' (med ' +
    v[24].toFixed(2) +
    ' min ' +
    v[2].toFixed(2) +
    ')'
  );
}
for (const L of (process.argv[4] || '6,5,4,3,2,1').split(',').map(Number))
  console.log(
    L,
    'normal',
    await mide(fb, L, {}),
    '| sin mensajes',
    await mide(fb, L, { nervio: 0 }),
    '| hielo',
    await mide(fb, L, { mu: 0.16 }),
    '| cruzado sin aprender',
    await mide(fb, L, { rod: -1 }),
    '| cruzado y aprendido',
    await mide(fc, L, { rod: -1 }),
    'con ruido',
    await mide(fc, L, { rod: -1, ruido: 0.165 }),
  );
