import { obrero } from './obr.mjs';
const [, , sem = 1, N = 250] = process.argv;
let s = +sem * 7919;
const az = () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
Math.random = az;
const manda = await obrero({ manada: 4 });
let R = null,
  arb = null,
  u = cola.filter((m) => m.q === 'cuadro').at(-1),
  nerv = 1,
  hie = false,
  cab = 1,
  malo = 0,
  sinmontar = 0,
  montajes = 0,
  max = 0,
  vmax = 0;
const cu = {};
const toma = () => {
  for (const m of cola)
    if (m.q === 'cuadro') {
      if (m.arbol) {
        arb = m.arbol;
        R = m.resumen;
      }
      u = m;
    } else if (m.q === 'fallo') {
      console.log('FALLO', m.m);
      malo++;
    }
  cola.length = 0;
};
toma();
const mira = (o) => {
  const e = u.ella;
  let mal = '';
  for (let i = 0; i < e.length; i++)
    if (!isFinite(e[i])) {
      mal = 'NaN';
      break;
    }
  if (!mal && arb) {
    if (e.length !== arb.n * 8) mal = 'largo ' + e.length / 8 + ' ' + arb.n;
    if (u.suelta.length !== arb.np) mal = 'sueltas';
    for (let j = 0; j < arb.n && !mal; j++) {
      const z = e[j * 8 + 2];
      if (z < -3 || z > 7) mal = 'z ' + j + ' ' + z.toFixed(2);
      const p = arb.pad[j];
      if (p >= 0 && !(arb.niv[j] === 1 && u.suelta[arb.pata[j]] >= 0) && p < arb.n) {
        const d = Math.hypot(
          e[j * 8] - e[p * 8],
          e[j * 8 + 1] - e[p * 8 + 1],
          e[j * 8 + 2] - e[p * 8 + 2],
        );
        max = Math.max(max, d);
        if (d > 1.4) mal = 'descosida ' + j + ' ' + d.toFixed(2);
      }
    }
  }
  if (mal) {
    malo++;
    if (malo < 8) console.log('MAL', mal, 'tras', JSON.stringify(o), JSON.stringify(R));
  }
  return !mal;
};
const paso = async (seg, o) => {
  for (let i = 0; i < seg * 30; i += 2) {
    await manda({ q: 'pasos', n: 2 });
    toma();
    if (!mira(o)) return false;
    const e = u.ella;
    if (i % 30 === 0)
      manda({
        q: 'luz',
        p: [e[0] + 4 * Math.cos(i * 0.01), e[1] + 4 * Math.sin(i * 0.01)],
        auto: az() < 0.5,
        ojo: [e[0], e[1] - 5],
        lejos: 4,
      });
  }
  return true;
};
const cl = [
  'cinco',
  'seis',
  'ocho',
  'diez',
  'doce',
  'distintas',
  'reves',
  'dosreves',
  'colgada',
  'lado',
  'dos',
  'tres',
  'ciempies',
  'largo',
];
for (let k = 0; k < +N; k++) {
  const x = az();
  let o;
  if (x < 0.16) o = { q: 'cuerpo', que: 'patas', v: az() < 0.55 ? 1 : -1 };
  else if (x < 0.3) o = { q: 'cuerpo', que: 'centros', v: az() < 0.6 ? 1 : -1 };
  else if (x < 0.36) o = { q: 'cuerpo', que: 'reves' };
  else if (x < 0.42) o = { q: 'cuerpo', que: 'distintas' };
  else if (x < 0.55) o = { q: 'cuerpo', que: 'azar' };
  else if (x < 0.62)
    o = {
      q: 'cuerpo',
      que: 'clase',
      v: cl[Math.floor(az() * cl.length)],
      semilla: Math.floor(az() * 1e6),
    };
  else if (x < 0.7) o = { q: 'desmonta', brio: 0.95 };
  else if (x < 0.74) o = { q: 'arranca', i: Math.floor(az() * (arb ? arb.np : 5)), s: 0 };
  else if (x < 0.86) o = { q: 'coge' };
  else if (x < 0.88) o = { q: 'suelo', v: ['liso', 'colinas', 'escalones'][Math.floor(az() * 3)] };
  else if (x < 0.9) {
    hie = !hie;
    o = { q: 'hielo', v: hie };
  } else if (x < 0.92) o = { q: 'gravedad', v: az() < 0.4 ? 1.62 : 9.81 };
  else if (x < 0.94) {
    cab = -cab;
    o = { q: 'cables', v: cab };
  } else if (x < 0.96) {
    nerv = 1 - nerv;
    o = { q: 'nervio', v: nerv };
  } else if (x < 0.98) o = { q: 'onda', p: [u.ella[0], u.ella[1]], f: 4.2, R: 30 };
  else o = { q: 'nace' };
  cu[o.que || o.q] = (cu[o.que || o.q] || 0) + 1;
  try {
    if (o.q === 'coge') {
      const n = u.ella.length / 8,
        b = Math.floor(az() * n),
        e = u.ella,
        t = [e[b * 8], e[b * 8 + 1], e[b * 8 + 2]];
      await manda({ q: 'coge', b, l: [0, 0, 0], t });
      for (let i = 0; i < 8; i++) {
        t[0] += (az() - 0.5) * 0.5;
        t[1] += (az() - 0.5) * 0.5;
        t[2] = Math.max(0.1, t[2] + (az() - 0.4) * 0.4);
        await manda({ q: 'mueve', t: t.slice() });
        if (!(await paso(0.12, o))) break;
        if (az() < 0.05) await manda({ q: 'cuerpo', que: 'azar' });
      }
      await manda({ q: 'deja' });
    } else await manda(o);
  } catch (e) {
    malo++;
    console.log('EXC', e.message, JSON.stringify(o), JSON.stringify(R), e.stack.split('\n')[1]);
    if (malo > 6) break;
  }
  if (!(await paso(az() < 0.5 ? 0.3 : 1.6, o))) {
    await manda({ q: 'nace' });
    await paso(0.3, 'nace');
  }
  // de vez en cuando se la deja en paz: tiene que volver a estar entera
  if (k % 12 === 11 && nerv && !malo) {
    await manda({ q: 'gravedad', v: 9.81 });
    if (cab < 0) {
      cab = 1;
      await manda({ q: 'cables', v: 1 });
    }
    await manda({ q: 'suelo', v: 'liso' });
    hie = false;
    await manda({ q: 'hielo', v: false });
    let t = 0;
    while (u.suelta.some((q) => q !== -1) && t < 45) {
      await paso(1, 'espera');
      t++;
    }
    montajes++;
    if (t >= 45) {
      sinmontar++;
      console.log('no se monta', JSON.stringify(R), JSON.stringify(u.suelta));
    }
  }
}
console.log(
  'semilla',
  sem,
  'malos',
  malo,
  'montajes',
  montajes,
  'sin montar',
  sinmontar,
  'mayor distancia entre unidas',
  max.toFixed(2),
  JSON.stringify(cu),
);
