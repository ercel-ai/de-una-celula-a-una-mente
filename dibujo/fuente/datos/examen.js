// Cuánto acierta la red (con los mismos pesos y motor de la página) según la parte del dibujo que
// ha visto
const fs = require('fs'),
  vm = require('vm'),
  P = __dirname + '/../';
vm.runInThisContext(
  fs.readFileSync(P + 'motor/trabajador.js', 'utf8').split('if(typeof postMessage')[0] +
    '\n' +
    fs.readFileSync(P + 'motor/wasm.js', 'utf8') +
    '\n' +
    fs.readFileSync(P + '../pesos.js', 'utf8') +
    '\n;globalThis.X={Motor,W:WASM_DIBUJO,R:RED_DIBUJO}',
);
const { Motor, W, R } = X,
  m = new Motor(R.datos, W, 1),
  [pa = 0, de = 1] = process.argv.slice(2).map(Number),
  E = JSON.parse(fs.readFileSync(P + '../registros/examen/examen.json')).filter(
    (_, i) => i % de === pa,
  ),
  F = [0.15, 0.25, 0.5, 0.75, 1],
  a = F.map(() => [0, 0, 0]);
for (const [c, f] of E) {
  if (f.length > 159) f.length = 159;
  m.prefijo(Float32Array.from(f.flat()));
  let t = 0;
  const ac = f.map((p, i) =>
    i && !p[2] ? (t += Math.hypot(p[0] - f[i - 1][0], p[1] - f[i - 1][1])) : t,
  );
  F.forEach((x, k) => {
    let i = ac.findIndex((v) => v >= x * t - 1e-6);
    const q = [...m.probs(i + 1)],
      s = q[c];
    let r = 0;
    for (const v of q) if (v > s) r++;
    if (r < 1) a[k][0]++;
    if (r < 3) a[k][1]++;
    if (r < 10) a[k][2]++;
  });
}
console.log(JSON.stringify({ n: E.length, F, a }));
