// la protagonista, en las mismas condiciones que en la película: se le cortan los mensajes 2,7 s y
// se le devuelven. ¿Cuánto tarda en andar otra vez?
import fs from 'fs';
const D = './';
const [, , N = 40, sinS = 2.7] = process.argv;
(0, eval)(fs.readFileSync(D + 'cuerpo/obrero.js', 'utf8') + ';globalThis.OB=OBRERO');
(0, eval)(
  fs.readFileSync(D + 'cuerpo/red.js', 'utf8').replace('const RED_CUERPO', 'globalThis.RED'),
);
const e = RED.edades.at(-1),
  q = new Int16Array(Uint8Array.from(Buffer.from(e.b, 'base64')).buffer),
  w = new Float32Array(q.length);
let o = 0;
for (const [n, k] of e.k) {
  for (let i = 0; i < n; i++) w[o + i] = q[o + i] * k;
  o += n;
}
let u;
globalThis.postMessage = (m) => {
  if (m.q === 'cuadro') u = m;
};
const wasm = fs.readFileSync(D + 'motor/cuerpo.wasm');
const caen = [],
  vuelven = [],
  cayo = [];
for (let i = 0; i < +N; i++) {
  (0, eval)('(' + OB + ')()');
  const di = (d) => globalThis.onmessage({ data: d });
  await di({
    q: 'crea',
    wasm,
    edades: [w],
    edad: 0,
    ruido: 0,
    cfg: {
      prota: true,
      numero: 0,
      obreros: 1,
      manada: 0,
      semilla: 11 + i * 37,
      L: 5,
      area: 2.6,
      radio: 9,
      claro: 3.1,
      caidas: 0.5,
      tregua: 5,
      vuelve: 4.4,
      espera: 0.95,
      iman: 0.24,
      tiron: 0.3,
      cx: 0,
      cy: 0,
    },
  });
  const a = i * 0.7;
  const luz = () =>
    di({ q: 'luz', p: [u.b[0] + 3.4 * Math.cos(a), u.b[1] + 3.4 * Math.sin(a)], auto: true });
  di({ q: 'pasos', n: 200 + ((i * 7) % 30) });
  const v = (n) => {
    luz();
    const x = u.b[0],
      y = u.b[1];
    di({ q: 'pasos', n });
    return (((u.b[0] - x) * Math.cos(a) + (u.b[1] - y) * Math.sin(a)) / n) * 30;
  };
  for (let k = 0; k < 4; k++) v(15);
  di({ q: 'nervio', v: 0 });
  let t = 0,
    cae = -1;
  while (t < +sinS - 0.01) {
    const s = v(9);
    t += 0.3;
    if (cae < 0 && s < 0.35) cae = t;
  }
  caen.push(cae);
  const r = (x) => 1 - 2 * (u.b[3] ** 2 + u.b[4] ** 2);
  cayo.push(r() < 0.4 ? 1 : 0);
  di({ q: 'nervio', v: 1 });
  t = 0;
  let vu = 99,
    seg = 0;
  while (t < 9) {
    const s = v(9);
    t += 0.3;
    seg = s > 0.5 && r() > 0.6 ? seg + 1 : 0;
    if (seg >= 2) {
      vu = t - 0.3;
      break;
    }
  }
  vuelven.push(+vu.toFixed(1));
}
const s = [...vuelven].sort((a, b) => a - b);
console.log(
  'se paran antes de',
  sinS,
  's:',
  caen.filter((x) => x > 0).length,
  'de',
  N,
  '| volcadas',
  cayo.filter((x) => x).length,
  '| vuelven en 2,7 s',
  s.filter((x) => x <= 2.7).length,
  'mediana',
  s[s.length >> 1],
  'p90',
  s[Math.floor(s.length * 0.9)],
  '\n',
  vuelven.join(' '),
);
process.exit(0);
