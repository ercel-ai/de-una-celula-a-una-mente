// Todos los finales acabados de una búsqueda de 48, con la nota propia, cuánto lo reconoce ella
// misma a ciegas y cuánto lo reconoce la red de antes (otra red, con otros pesos)
const fs = require('fs'),
  C = require('../datosweb2/comun.js'),
  { m, Motor } = C.abre('trabajo/pieza2/pesos.js', 48);
process.env.MOTOR = 'trabajo/motor_ok/';
const vm = require('vm');
const j = new Function(
  fs.readFileSync('trabajo/motor_ok/trabajador.js', 'utf8').split('if(typeof postMessage')[0] +
    '\n' +
    fs.readFileSync('trabajo/motor_ok/wasm.js', 'utf8') +
    '\n' +
    fs.readFileSync('trabajo/pieza/pesos.js', 'utf8') +
    ';return new Motor(RED_DIBUJO.datos,WASM_DIBUJO,1)',
)();
const [fe, fo, pa, de] = [process.argv[2], process.argv[3], +process.argv[4], +process.argv[5]],
  lim = (x, a, b) => (x < a ? a : x > b ? b : x),
  umbral = (f) => {
    let l = 0;
    for (let i = 1; i < f.length; i++)
      if (!f[i][2]) l += Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]);
    return lim(190 - 0.4 * l, 30, 150);
  };
const o = [];
JSON.parse(fs.readFileSync(fe)).forEach((a, i) => {
  if (i % de !== pa) return;
  const b = a.red;
  m.prefijo(Float32Array.from(b.flat()));
  const p = Array.from(m.probs()),
    c = a.c >= 0 && process.env.PEDIDA ? a.c : p.indexOf(Math.max(...p));
  for (let s = 0; s < 2; s++) {
    const q = new Motor.Busca(m, {
      clase: c,
      semilla: ((i * 977 + s * 131071) * 2654435761) >>> 0,
      temp: 0.62,
      n: 48,
      desde: b[b.length - 1],
      minimo: umbral(b) * 0.3,
    });
    while (q.vivos.size) {
      const B = m.e.paso();
      if (!B) break;
      const S = m.f(3, 6 * B);
      for (let x = 0; x < 6 * B; x += 6) q.recibe(S[x], S[x + 1], S[x + 2], S[x + 3], S[x + 5]);
      q.criba();
    }
    if (q.acabado()) continue;
    const l = q.hechos.filter((d) => d.nota > -8);
    if (!l.length) continue;
    o.push({
      a: a.n,
      t: a.tipo,
      s,
      c,
      b,
      l: l.map((d) => {
        const f = b.concat(d.pts);
        let r = 0;
        if (f.length < 150) {
          j.prefijo(Float32Array.from(f.flat()));
          const pr = j.probs();
          r = pr[c];
          let k = 0;
          for (let z = 1; z < 256; z++) if (pr[z] > pr[k]) k = z;
          r = [+pr[c].toFixed(4), k === c ? 1 : 0];
        }
        return {
          n: +d.nota.toFixed(3),
          r: +m.reconoce(d.pts, c).toFixed(4),
          v: r,
          p: d.pts.map((x) => [+x[0].toFixed(1), +x[1].toFixed(1), x[2]]),
        };
      }),
    });
  }
});
fs.writeFileSync(fo, JSON.stringify(o));
