// la desmontas entera: cuánto tarda en volver a estar completa. node arma.mjs semilla0 cuántas
import fs from 'fs';
const D = './';
const [, , s0 = 0, N = 4] = process.argv;
(0, eval)(fs.readFileSync(D + 'cuerpo/obrero.js', 'utf8') + ';globalThis.OB=OBRERO');
(0, eval)(
  fs.readFileSync(D + 'cuerpo/red.js', 'utf8').replace('const RED_CUERPO', 'globalThis.RED'),
);
const B = RED.edades.length - 1,
  ed = RED.edades.map((e) => {
    const q = new Int16Array(Uint8Array.from(Buffer.from(e.b, 'base64')).buffer),
      f = new Float32Array(q.length);
    let o = 0;
    for (const [n, k] of e.k) {
      for (let i = 0; i < n; i++) f[o + i] = q[o + i] * k;
      o += n;
    }
    return f;
  });
let u,
  t = 0;
const un = [];
globalThis.postMessage = (m) => {
  if (m.q === 'cuadro') {
    u = m;
    t += 1 / 30;
    for (const a of m.av) if (a.q === 'union') un.push(+t.toFixed(1));
  }
};
const wasm = fs.readFileSync(D + 'motor/cuerpo.wasm');
for (let i = +s0; i < +s0 + +N; i++) {
  (0, eval)('(' + OB + ')()');
  const di = (d) => globalThis.onmessage({ data: d });
  await di({
    q: 'crea',
    wasm,
    edades: ed,
    edad: B,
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
  di({ q: 'luz', p: [3, 1], auto: true });
  di({ q: 'pasos', n: 60 + i * 7 });
  un.length = 0;
  t = 0;
  di({ q: 'desmonta', brio: +process.argv[4] || 1.25 });
  if (process.argv[6]) di({ q: 'nervio', v: 0 });
  if (process.argv[5]) for (let p = 0; p < 5; p++) di({ q: 'apaga', i: p, v: 1 });
  const l = [];
  for (let k = 0; k < 30 && un.length < 5; k++) {
    di({ q: 'pasos', n: 30 });
    if ((k % 2 === 1 && k < 8) || (k > 12 && k % 4 === 0)) {
      const m = [];
      for (let j = 1; j < 16; j += 3)
        m.push(Math.hypot(u.b[j * 8] - u.b[0], u.b[j * 8 + 1] - u.b[1]).toFixed(1));
      l.push(m.join(','));
    }
  }
  globalThis.fin = globalThis.fin || [];
  fin.push(un.length > 4 ? un[4] : 99);
  if (i === +s0 + +N - 1) console.log('tiempos ' + JSON.stringify(fin));
  console.log(i, 'uniones', un.join(' '), '| distancias', l.join(' ; '));
}
process.exit(0);
