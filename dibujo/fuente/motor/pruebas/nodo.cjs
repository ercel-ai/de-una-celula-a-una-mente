// Carga el motor en node a partir de los mismos ficheros que usará la página
const fs = require('fs'),
  vm = require('vm'),
  path = require('path'),
  R = path.join(__dirname, '..');
const Motor = vm.runInThisContext(
  '(()=>{const postMessage=0;' +
    fs.readFileSync(R + '/trabajador.js', 'utf8') +
    ';return Motor})()',
);
const red = (f) =>
  vm.runInThisContext('(()=>{' + fs.readFileSync(f, 'utf8') + ';return RED_DIBUJO})()');
const wasm = (n) => fs.readFileSync(R + '/sal/' + n + '.wasm');
// motor en float32 con pesos densos (los originales o los cuantizados ya multiplicados por su
// escala)
class Denso extends Motor {
  pesos(D) {
    if (!D.denso) return super.pesos({ ...D, ...{ denso: 0 } });
    const e = this.e;
    for (const [n, w, f] of D.denso) {
      const s = Motor.sitio(n);
      if (n === 'ec.weight') this.f(9, w.length).set(w);
      else if (s && n.endsWith('weight')) {
        this.en(e.buf(4), w.length).set(w);
        this.en(e.buf(4) + 3 * (process.env.ANCHO || 256) ** 2 * 4, f).fill(1);
        e.carga(s[0], s[1], f);
      } else this.vector(n, w);
    }
  }
}
module.exports = { Motor, Denso, red, wasm, R };
