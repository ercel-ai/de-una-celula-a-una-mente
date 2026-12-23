import fs from 'fs';
const env = { sinf: Math.sin, cosf: Math.cos, expf: Math.exp, logf: Math.log, atan2f: Math.atan2 };
const X = (await WebAssembly.instantiate(fs.readFileSync('cuentas/web.wasm'), { env })).instance
  .exports;
const b = fs.readFileSync(JSON.parse(fs.readFileSync('RED.json')).final);
new Float32Array(X.memory.buffer, X.pesos(0), 8690).set(
  new Float32Array(b.buffer, b.byteOffset, 8690),
);
const r = {};
for (const L of [3, 4, 5, 6]) {
  X.crea(0, L, 0, 1, 0);
  for (let k = 0; k < 4; k++) {
    X.forma(0, k, 1, 0.24, 0.3, 0.3, 0.28, 1);
    for (let i = 0; i < L; i++) X.angulo(0, k, i, (i * 6.2832) / L + 0.3);
    X.coloca(0, k, 0, 0, 0.6, 0, 0);
    X.olvida(0, k);
  }
  X.cuentas();
  X.cuenta();
  const v = [];
  for (let t = 0; t < 300; t++) {
    for (let k = 0; k < 4; k++) for (let m = 0; m < 7; m++) X.meta(0, k, m, 1, 0, 1);
    X.cuentas();
    X.tic(0, 1);
    v.push(X.cuentas() / 4);
  }
  const red = X.cuenta() / 300 / 4;
  v.sort((a, b) => a - b);
  r[L] = {
    porCriatura: v[150],
    minimo: v[0],
    maximo: v[299],
    red,
    resto: Math.round(v[150] - red),
  };
  console.log(L, 'patas', JSON.stringify(r[L]));
}
fs.writeFileSync('cuentas/cuenta.json', JSON.stringify(r));
