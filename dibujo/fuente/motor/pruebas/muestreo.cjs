// Si el muestreo es fiel, a temperatura 1 y sin cortes la sorpresa media por ficha ronda la pérdida
// de validación «dicho»
const fs = require('fs'),
  vm = require('vm'),
  { Motor, red, R } = require('./nodo.cjs');
const r = red(process.argv[2]);
const m = new Motor(
  r.datos,
  vm.runInThisContext(fs.readFileSync(R + '/wasm.js', 'utf8') + ';WASM_DIBUJO'),
  64,
);
let s = 0,
  n = 0,
  lp = 0,
  fin = 0,
  largo = 0,
  q = 0;
const N = +process.argv[3] || 2000;
for (;;) {
  while (q < N && m.nace({ clase: q % 256, semilla: q + 1, temp: 1, minp: 0 }) >= 0) q++;
  const B = m.e.paso();
  if (!B) break;
  const S = m.f(3, 6 * B);
  for (let b = 0; b < 6 * B; b += 6) {
    lp += S[b + 4];
    n++;
    if (S[b + 5]) {
      fin++;
      if (S[b + 5] == 2) largo++;
    }
  }
}
console.log(
  `${fin} dibujos, ${(n / fin).toFixed(1)} fichas de media, ${((100 * largo) / fin).toFixed(1)}% llegan al tope; sorpresa media ${(-lp / n).toFixed(3)} nats por ficha`,
);
