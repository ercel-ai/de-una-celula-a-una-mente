// Carga el motor de la página en Node con los pesos que se le digan. MOTOR puede ser la carpeta del
// motor o un motor.js
// ya montado, como el de la primera red, que es de otro tamaño y solo funciona con el suyo
const fs = require('fs'),
  vm = require('vm'),
  MO = process.env.MOTOR || __dirname + '/../../motor/';
const ctx = {
  console,
  performance,
  WebAssembly,
  atob,
  Float32Array,
  Int8Array,
  Uint8Array,
  Int32Array,
  Math,
};
const antes = (t) => t.split('if(typeof postMessage')[0] + '\n';
const motor = () => {
  if (!MO.endsWith('.js'))
    return (
      antes(fs.readFileSync(MO + 'trabajador.js', 'utf8')) + fs.readFileSync(MO + 'wasm.js', 'utf8')
    );
  const t = fs.readFileSync(MO, 'utf8');
  return antes(t.slice(t.indexOf('class Motor{'))) + t.match(/^const WASM_DIBUJO=.*$/m)[0];
};
exports.abre = (pes, ramas = 1) =>
  new Function(
    motor() +
      '\n' +
      fs.readFileSync(pes, 'utf8') +
      `\n;return{m:new Motor(RED_DIBUJO.datos,WASM_DIBUJO,${ramas}),R:RED_DIBUJO,Motor}`,
  )();
// dibujo en bytes -> fichas de la red: centrado y a 170 de lado, como en el examen
exports.coloca = (X, Pl) => {
  let a = 1e9,
    b = 1e9,
    c = -1e9,
    d = -1e9;
  const n = Pl.length;
  for (let i = 0; i < n; i++) {
    a = Math.min(a, X[2 * i]);
    b = Math.min(b, X[2 * i + 1]);
    c = Math.max(c, X[2 * i]);
    d = Math.max(d, X[2 * i + 1]);
  }
  const e = 170 / Math.max(c - a, d - b, 1),
    ox = 6 + 0.5 * (244 - (c - a) * e),
    oy = 6 + 0.5 * (244 - (d - b) * e);
  const f = [];
  for (let i = 0; i < n; i++)
    f.push([(X[2 * i] - a) * e + ox, (X[2 * i + 1] - b) * e + oy, Pl[i] === 1 ? 1 : 0]);
  return f;
};
exports.examen = (f = __dirname + '/../../../registros/examen/25600/examen25600.bin') => {
  const B = fs.readFileSync(f),
    o = [];
  for (let i = 0; i < B.length; ) {
    const c = B[i],
      l = B[i + 1];
    o.push({ c, X: B.subarray(i + 2, i + 2 + 2 * l), P: B.subarray(i + 2 + 2 * l, i + 2 + 3 * l) });
    i += 2 + 3 * l;
  }
  return o;
};
exports.largos = (f) => {
  let t = 0;
  return f.map((p, i) =>
    i && !p[2] ? (t += Math.hypot(p[0] - f[i - 1][0], p[1] - f[i - 1][1])) : t,
  );
};
