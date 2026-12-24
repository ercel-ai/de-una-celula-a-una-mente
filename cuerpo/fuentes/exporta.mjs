// Junta en red.js los momentos del entrenamiento que enseña la pieza. Se lanza desde motor/:
// node ../cuerpo/exporta.mjs salida.js primera=a,b,c segunda=d,e cruz=f,g
// primera: a cada pieza se le decía hacia dónde ir y no se hablaban. segunda: solo lo sabe el
// centro y se hablan. cruz: rodillas cruzadas.
import fs from 'fs';
const [, , out, ...r] = process.argv,
  L = Object.fromEntries(r.map((x) => x.split('='))),
  ENT = 104,
  H1 = 48,
  H2 = 48,
  SAL = 26,
  NP = 10805,
  NACT = 8690,
  bl = [ENT * H1, H1, H1 * H2, H2, H2 * SAL, SAL, 24];
const lee = (l, g) =>
  (l || '')
    .split(',')
    .filter(Boolean)
    .map((x) => {
      const r = fs.readFileSync(x + '.bin'),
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
        ...(g ? { g: 1 } : {}),
        k,
        b: Buffer.from(q.buffer).toString('base64'),
      };
    });
const edades = [...lee(L.primera, 1), ...lee(L.segunda)],
  cruz = lee(L.cruz),
  tab = fs.existsSync('tabla.json') ? JSON.parse(fs.readFileSync('tabla.json')) : {};
fs.writeFileSync(
  out,
  '// Los números entrenados, en varios momentos de su vida. t: decisiones vividas; r: cuánto probaba al azar; g: aún se le decía a cada pieza hacia dónde ir.\nconst RED_CUERPO=' +
    JSON.stringify({ n: NACT, ...tab, edades, cruz }) +
    ';\n',
);
console.log(
  edades.map((e) => e.t + (e.g ? 'g' : '') + ' ' + e.r).join(' | '),
  '||',
  cruz.map((e) => e.t + ' ' + e.r).join(' | '),
  fs.statSync(out).size,
);
