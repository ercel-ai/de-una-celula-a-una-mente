// cuántas veces vuelve la pata y cuánto tarda: node vuelta.mjs pesos.bin [intentos] [ruido] [auto
// 0/1: el cuerpo sale a su encuentro]
import fs from 'fs';
const D = './';
const [, , f, N = 16, ru = 0.12, au = 1, seg = 40, off = '', lejos = ''] = process.argv;
(0, eval)(fs.readFileSync(D + 'cuerpo/obrero.js', 'utf8') + ';globalThis.OB=OBRERO');
const b = fs.readFileSync(f),
  w = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + 8690 * 4));
let u,
  av = [];
globalThis.postMessage = (m) => {
  if (m.q === 'cuadro') {
    u = m;
    av.push(...m.av);
  }
};
const wasm = fs.readFileSync(D + 'motor/cuerpo.wasm');
const t = [];
let fallos = 0;
const dv = [];
for (let i = 0; i < N; i++) {
  (0, eval)('(' + OB + ')()');
  const di = (d) => globalThis.onmessage({ data: d });
  await di({
    q: 'crea',
    wasm,
    edades: [w],
    edad: 0,
    ruido: +ru,
    cfg: {
      prota: true,
      numero: 0,
      obreros: 1,
      manada: 0,
      semilla: 11 + i * 37,
      L: 4 + (i % 3),
      area: 2.6,
      radio: 9,
      claro: 3.1,
      caidas: 0.5,
      tregua: 5,
      vuelve: 4.4,
      espera: 0.95,
      iman: 0.24,
      tiron: 0.42,
      cx: 0,
      cy: 0,
    },
  });
  await new Promise((r) => setTimeout(r, 20));
  const a = i * 2.4;
  di({ q: 'luz', p: [30 * Math.cos(a), 30 * Math.sin(a)], auto: !!+au && !+lejos });
  di({ q: 'pasos', n: 120 });
  const x0 = [u.b[0], u.b[1]];
  di({ q: 'pasos', n: 60 });
  const v0 = Math.hypot(u.b[0] - x0[0], u.b[1] - x0[1]) / 2;
  av = [];
  di({ q: 'arranca', i: i % (4 + (i % 3)) });
  if (process.argv[10]) di({ q: 'nervio', v: 0 });
  if (+off) di({ q: 'apaga', i: i % (4 + (i % 3)), v: 1 });
  if (!+au) di({ q: 'quietas', v: true });
  let k = 0,
    ok = 0;
  const j = 1 + (i % (4 + (i % 3))) * 3;
  di({ q: 'pasos', n: 15 });
  const p0 = [u.b[j * 8], u.b[j * 8 + 1]];
  let d0 = 0,
    dmin = 9;
  for (; k < seg * 2; k++) {
    di({ q: 'pasos', n: 15 });
    const d = Math.hypot(u.b[j * 8] - u.b[0], u.b[j * 8 + 1] - u.b[1]);
    if (k < 8) d0 = d;
    dmin = Math.min(dmin, d);
    if (av.some((e) => e.q === 'union')) {
      ok = 1;
      break;
    }
  }
  if (ok) t.push((k + 1) / 2 + 0.5);
  else fallos++;
  dv.push(
    v0.toFixed(2) +
      (ok
        ? ' ok ' + ((k + 1) / 2 + 0.5)
        : ' no d' +
          d0.toFixed(1) +
          '>' +
          dmin.toFixed(1) +
          ' ult ' +
          Math.hypot(u.b[j * 8] - u.b[0], u.b[j * 8 + 1] - u.b[1]).toFixed(1) +
          ' mov ' +
          Math.hypot(u.b[j * 8] - p0[0], u.b[j * 8 + 1] - p0[1]).toFixed(1)),
  );
}
t.sort((a, b) => a - b);
console.log('tiempos ' + JSON.stringify(t));
console.log('vuelven', t.length, 'de', N, 'mediana', t[t.length >> 1], '\n' + dv.join(' | '));
process.exit(0);
