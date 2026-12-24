// Cuánto tarda en rehacerse, con el mismo obrero que corre en la página y el motor libre. Va andando tras una luz que pasea.
// node montaje.mjs prueba=arma|vuelta [clase=largo] [casos=100] [mudo=1] [apaga=1] [ayuda=0] [lejos=1] [brio=.95]
import { obrero } from './obr.mjs';
const O = { casos: 100, brio: 0.95, ayuda: 1 };
for (const a of process.argv.slice(2)) {
  const [k, v] = a.split('=');
  O[k] = isNaN(+v) ? v : +v;
}
const arma = O.prueba === 'arma',
  LIM = O.limite || (arma ? 30 : 40),
  T = [],
  V = [],
  P = [];
for (let i = 0; i < O.casos; i++) {
  globalThis.cola = [];
  const di = await obrero({ manada: 4, semilla: i });
  let u,
    t = 0,
    un = 0,
    ult = 0;
  const toma = () => {
    for (const m of cola)
      if (m.q === 'cuadro') {
        u = m;
        t += 1 / 30;
        for (const a of m.av)
          if (a.q === 'union') {
            un++;
            ult = t;
          }
      } else if (m.q === 'fallo') throw m.m;
    cola.length = 0;
  };
  toma();
  await di({ q: 'ayuda', v: !!O.ayuda });
  let L = 5;
  if (!arma) {
    L = 4 + (i % 3);
    if (L !== 5) await di({ q: 'cuerpo', que: 'patas', v: L - 5 });
  }
  if (O.clase) await di({ q: 'cuerpo', que: 'clase', v: O.clase, semilla: i * 77 });
  let a0 = i * 2.4,
    at = i * 1.7;
  const luz = [2, 0];
  const anda = async (n) => {
    for (let k = 0; k < n; k += 3) {
      at += 0.1;
      a0 += 0.016;
      const X = u ? u.ella[0] : 0,
        Y = u ? u.ella[1] : 0,
        a = a0 + Math.sin(at * 0.21) * 0.8;
      if (O.lejos) {
        luz[0] = 500 * Math.cos(i * 2.4);
        luz[1] = 500 * Math.sin(i * 2.4);
      } else {
        luz[0] += (X + 3.4 * Math.cos(a) - luz[0]) * 0.12;
        luz[1] += (Y + 3.4 * Math.sin(a) - luz[1]) * 0.12;
      }
      await di({ q: 'luz', p: luz.slice(), auto: !O.lejos });
      await di({ q: 'pasos', n: 3 });
      toma();
    }
  };
  await anda(150 + ((i * 7) % 60));
  L = u.suelta.length;
  const x0 = [u.ella[0], u.ella[1]];
  await anda(30);
  V.push(Math.hypot(u.ella[0] - x0[0], u.ella[1] - x0[1]));
  t = un = ult = 0;
  if (arma) await di({ q: 'desmonta', brio: O.brio });
  else await di({ q: 'arranca', i: i % L });
  if (O.mudo) await di({ q: 'nervio', v: 0 });
  if (O.apaga)
    for (let p = 0; p < L; p++) if (arma || p === i % L) await di({ q: 'apaga', i: p, v: 1 });
  const falta = arma ? L : 1;
  while (t < LIM - 0.01 && un < falta) await anda(3);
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
    patas: P[0],
    andaba: +(V.reduce((a, b) => a + b) / V.length).toFixed(2),
  }),
);
process.exit(0);
