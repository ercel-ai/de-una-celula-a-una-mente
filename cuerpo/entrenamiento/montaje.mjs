// Cuánto tarda en rehacerse, con el mismo obrero que corre en la página. Va andando tras una luz que pasea, como en la pieza.
// node montaje.mjs prueba=arma|vuelta [casos=100] [mudo=1] [apaga=1] [ayuda=0] [lejos=1] [brio=.95]
// arma: se desmonta entera. vuelta: se le arranca una pata (cuerpos de 4, 5 y 6 patas).
// mudo: se cortan los mensajes en ese momento. apaga: la red de las patas arrancadas deja de mover sus músculos.
// red=fichero de pesos: otra red. siempremudo=1: sin mensajes desde el principio, para la red que nunca los tuvo.
// guiada=1: a cada pieza se le dice hacia dónde ir, como en la primera versión.
// ayuda=0: sin empujones a la que se atasca y con el imán fijo a medio metro. lejos: el cuerpo se va tras una luz a 500 metros y no espera a su pata.
import fs from 'fs';
import { fileURLToPath } from 'url';
const D = fileURLToPath(new URL('.', import.meta.url)),
  hay = (x) => fs.existsSync(D + x),
  MO = D + (hay('motor') ? 'motor/' : ''),
  CU = D + (hay('cuerpo') ? 'cuerpo/' : '../fuentes/');
const O = { casos: 100, brio: 0.95, ayuda: 1 };
for (const a of process.argv.slice(2)) {
  const [k, v] = a.split('=');
  O[k] = isNaN(+v) ? v : +v;
}
const arma = O.prueba === 'arma',
  LIM = arma ? 30 : 40;
(0, eval)(fs.readFileSync(CU + 'obrero.js', 'utf8') + ';globalThis.OB=OBRERO');
const wasm = fs.readFileSync(MO + 'cuerpo.wasm'),
  b = fs.readFileSync(MO + (O.red || JSON.parse(fs.readFileSync(MO + 'RED.json')).final)),
  w = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + 8690 * 4));
let u,
  t = 0,
  un = 0,
  ult = 0;
globalThis.postMessage = (m) => {
  if (m.q === 'fallo') throw m.m;
  if (m.q === 'cuadro') {
    u = m;
    t += 1 / 30;
    for (const a of m.av)
      if (a.q === 'union') {
        un++;
        ult = t;
      }
  }
};
const T = [],
  V = [],
  P = [];
for (let i = 0; i < O.casos; i++) {
  (0, eval)('(' + OB + ')()');
  const di = (d) => globalThis.onmessage({ data: d }),
    L = arma ? 5 : 4 + (i % 3);
  await di({
    q: 'crea',
    wasm,
    edades: [w, w, w],
    guiadas: O.guiada ? [1, 1, 1] : [],
    edad: 2,
    ruido: O.azar ?? 0.15,
    cfg: {
      prota: true,
      numero: 0,
      obreros: 1,
      manada: 0,
      semilla: 11 + i * 37,
      L,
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
  di({ q: 'ayuda', v: !!O.ayuda });
  if (O.siempremudo) di({ q: 'nervio', v: 0 });
  let a0 = i * 2.4,
    at = i * 1.7;
  const luz = [2, 0];
  const anda = (n) => {
    for (let k = 0; k < n; k += 3) {
      at += 0.1;
      a0 += 0.016;
      const X = u ? u.b[0] : 0,
        Y = u ? u.b[1] : 0,
        a = a0 + Math.sin(at * 0.21) * 0.8;
      if (O.lejos) {
        luz[0] = 500 * Math.cos(i * 2.4);
        luz[1] = 500 * Math.sin(i * 2.4);
      } else {
        luz[0] += (X + 3.4 * Math.cos(a) - luz[0]) * 0.12;
        luz[1] += (Y + 3.4 * Math.sin(a) - luz[1]) * 0.12;
      }
      di({ q: 'luz', p: luz, auto: !O.lejos });
      di({ q: 'pasos', n: 3 });
    }
  };
  anda(150 + ((i * 7) % 60));
  const x0 = [u.b[0], u.b[1]];
  anda(30);
  V.push(+Math.hypot(u.b[0] - x0[0], u.b[1] - x0[1]).toFixed(2));
  t = un = ult = 0;
  if (arma) di({ q: 'desmonta', brio: O.brio });
  else di({ q: 'arranca', i: i % L });
  if (O.mudo) di({ q: 'nervio', v: 0 });
  if (O.apaga) for (let p = 0; p < L; p++) if (arma || p === i % L) di({ q: 'apaga', i: p, v: 1 });
  const falta = arma ? L : 1;
  while (t < LIM - 0.01 && un < falta) anda(3);
  T.push(un >= falta && ult <= LIM ? +ult.toFixed(1) : 99);
  P.push(L);
}
const s = T.filter((x) => x < 99).sort((a, b) => a - b),
  n = s.length,
  med = n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : null;
console.log(
  JSON.stringify({
    ...O,
    limite: LIM,
    bien: n,
    total: O.casos,
    mediana: +(med || 0).toFixed(1),
    min: s[0],
    max: s[n - 1],
    en9: s.filter((x) => x <= 9).length,
    porPatas: arma
      ? undefined
      : [4, 5, 6].map(
          (L) =>
            P.filter((l, i) => l === L && T[i] < 99).length + '/' + P.filter((l) => l === L).length,
        ),
    andaba: +(V.reduce((a, b) => a + b) / V.length).toFixed(2),
    tiempos: T,
  }),
);
process.exit(0);
