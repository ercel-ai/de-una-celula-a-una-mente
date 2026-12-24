import fs from 'fs';
const C = new Function(fs.readFileSync('cuerpos.js', 'utf8') + ';return CUERPOS()')();
const X = (
  await WebAssembly.instantiate(fs.readFileSync('cuentas/web.wasm'), {
    env: { sinf: Math.sin, cosf: Math.cos, expf: Math.exp, logf: Math.log, atan2f: Math.atan2 },
  })
).instance.exports;
const P = new Float32Array(new Uint8Array(fs.readFileSync('pub.bin')).buffer);
new Float32Array(X.memory.buffer, X.pesos(0), X.npesos()).set(P.subarray(0, X.npesos()));
const r = {};
for (const [c, n] of [
  [1, 3],
  [1, 5],
  [1, 8],
  [1, 12],
  [2, 8],
  [3, 9],
  [4, 8],
  [4, 12],
  [6, 12],
]) {
  const u = C.azar(5),
    d = C.forma({ c, n }, u),
    A = C.arbol(X, 1, d, 1);
  for (let k = 0; k < 4; k++) {
    const e = C.sortea(d, u);
    C.medidas(X, 1, k, e);
    X.coloca(1, k, 0, 0, 0.6, 0, 0);
    for (let m = 0; m <= A.np; m++) X.meta(1, k, m, 1, 0, 1);
  }
  X.ponNervio(1);
  X.ponRuido(1, 0);
  X.cuentas();
  X.cuenta();
  const v = [];
  let red = 0;
  for (let t = 0; t < 300; t++) {
    X.cuentas();
    X.cuenta();
    X.tic(1, 2);
    v.push(X.cuentas() / 4);
    red = X.cuenta() / 4;
  }
  v.sort((a, b) => a - b);
  r[c + 'x' + n] = Math.round(v[150] - red);
  console.log(
    c,
    'centros',
    n,
    'patas',
    r[c + 'x' + n],
    'red',
    red,
    'fórmula con una sola: ',
    2617 + 22458 * n,
  );
}
fs.writeFileSync('cuentas/cuenta.json', JSON.stringify(r));
