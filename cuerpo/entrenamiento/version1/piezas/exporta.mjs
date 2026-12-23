// node exporta.mjs carpeta/prefijo salida.js : junta los puntos del entrenamiento en red.js
import fs from 'fs';
import path from 'path';
const [, , pre, out, cuantas = 14, extra, preC] = process.argv;
const NACT = 8690,
  ENT = 104,
  H1 = 48,
  H2 = 48,
  SAL = 26,
  NP = 10805;
const saca = (pre, cuantas, extra) => {
  const d = path.dirname(pre),
    b = path.basename(pre);
  let f = fs
    .readdirSync(d)
    .filter((x) => x.startsWith(b + '_') && /_\d+\.bin$/.test(x))
    .sort();
  const ult = path.join(d, extra || b + '_ult.bin');
  const n = +cuantas - 1;
  let el = [];
  for (let i = 0; i < n; i++) el.push(f[Math.round((i * (f.length - 1)) / (n - 1))]);
  el = [...new Set(el)].map((x) => path.join(d, x));
  el.push(ult);
  return lee(el);
};
const bl = [ENT * H1, H1, H1 * H2, H2, H2 * SAL, SAL, 24];
function lee(el) {
  return el.map((x) => {
    const r = fs.readFileSync(x),
      w = new Float32Array(r.buffer, r.byteOffset, NP),
      t = r.readDoubleLE(NP * 4),
      q = new Int16Array(NACT),
      k = [];
    let o = 0;
    for (const m of bl) {
      let mx = 1e-9;
      for (let i = 0; i < m; i++) mx = Math.max(mx, Math.abs(w[o + i]));
      const e = mx / 32767;
      for (let i = 0; i < m; i++) q[o + i] = Math.round(w[o + i] / e);
      k.push([m, +e.toPrecision(6)]);
      o += m;
    }
    return {
      t: Math.round(t),
      r: +((Math.exp(w[NACT]) + Math.exp(w[NACT + 1])) / 2).toFixed(3),
      k,
      b: Buffer.from(q.buffer).toString('base64'),
    };
  });
}
const edades = saca(pre, cuantas, extra),
  cruz = preC ? lee(preC.split(',').map((x) => path.join(path.dirname(pre), x + '.bin'))) : [];
const tab = fs.existsSync('tabla.json') ? JSON.parse(fs.readFileSync('tabla.json')) : {};
fs.writeFileSync(
  out,
  '// Los números entrenados, en catorce momentos de su vida. t: decisiones vividas; r: cuánto probaba al azar.\nconst RED_CUERPO=' +
    JSON.stringify({ n: NACT, ...tab, edades, cruz }) +
    ';\n',
);
console.log(
  edades.map((e) => e.t).join(' '),
  '|',
  cruz.map((e) => e.t).join(' '),
  fs.statSync(out).size,
);
