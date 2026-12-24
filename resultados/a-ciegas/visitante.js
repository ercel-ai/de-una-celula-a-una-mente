// Lo que vería un visitante: carga motor.js y pesos.js de una carpeta de la pieza y repite la regla
// de la página
// (dibujo.js: trabajos, intenta, releido, elige y «gana») con varias semillas.
// uso: node visitante.js <carpeta de la pieza> <arranques.json> <salida.json> [semillas=8]
// [parte/de] [regla.js]
// regla.js (opcional): module.exports=({b,p,c,probs,motor,largo,um})=>nota. b: lo empezado; p: lo
// añadido; c: la idea; probs: la relectura a ciegas;
// motor: el juez, con el dibujo entero ya leído. Si no se da, la nota es la de la quinta versión.
const fs = require('fs'),
  vm = require('vm'),
  path = require('path');
const [dir, fa, fs_, NS = '8', pt = '0/1', fr = ''] = process.argv.slice(2),
  [pa, de] = pt.split('/').map(Number);
const src = fs.readFileSync(path.join(dir, 'motor.js'), 'utf8'),
  pes = fs.readFileSync(path.join(dir, 'pesos.js'), 'utf8');
const cls = src.slice(
  src.indexOf('class Motor{'),
  src.indexOf('if(typeof postMessage==="function"'),
);
vm.runInThisContext(pes.replace('const RED_DIBUJO=', 'globalThis.RED_DIBUJO='));
vm.runInThisContext(src.match(/^const WASM_DIBUJO=.*$/m)[0].replace('const ', 'globalThis.'));
const Motor = vm.runInThisContext('(()=>{' + cls + ';return Motor})()'),
  ES = RED_DIBUJO.ES;
const m = new Motor(RED_DIBUJO.datos, WASM_DIBUJO, 32),
  j = new Motor(RED_DIBUJO.datos, WASM_DIBUJO, 1);
const lim = (x, a, b) => (x < a ? a : x > b ? b : x),
  TEMP = 0.62;
const umbral = (f) => {
  let l = 0;
  for (let i = 1; i < f.length; i++)
    if (!f[i][2]) l += Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]);
  return lim(190 - 0.4 * l, 30, 150);
};
const largo = (u, p) => {
  let l = 0,
    a = u;
  for (const q of p) {
    if (!q[2]) l += Math.hypot(q[0] - a[0], q[1] - a[1]);
    a = q;
  }
  return l;
};
const dibuja = (lista) => {
  const h = {},
    o = lista.map(() => []);
  let q = 0;
  for (;;) {
    while (q < lista.length) {
      const s = m.nace(lista[q]);
      if (s < 0) break;
      h[s] = q++;
    }
    const B = m.e.paso();
    if (!B) break;
    const S = m.f(3, 6 * B);
    for (let x = 0; x < 6 * B; x += 6)
      if (S[x + 5] !== 1) o[h[S[x]]].push([+S[x + 1].toFixed(1), +S[x + 2].toFixed(1), S[x + 3]]);
  }
  return o;
};
const REGLA = fr
  ? require(path.resolve(fr))
  : ({ b, p, c, probs, um }) =>
      probs[c] * (0.2 + 0.8 * Math.min(1, largo(b[b.length - 1], p) / um));
const A = JSON.parse(fs.readFileSync(fa, 'utf8')),
  sal = [];
A.forEach((a, ia) => {
  if (ia % de !== pa) return;
  const b = a.red,
    u = b[b.length - 1],
    um = umbral(b);
  m.prefijo(Float32Array.from(b.flat()));
  const p = Array.from(m.probs()),
    o = [...p.keys()].sort((x, y) => p[y] - p[x]);
  for (let s = 0; s < +NS; s++) {
    const base = (1 + (((s + 1 + (+process.env.SEM0 || 0)) * 7919 * 104729) % 1e6)) | 0,
      ideas = [];
    for (let k = 0; k < 8; k++) {
      const c = o[k];
      if (!(p[c] > p[o[0]] * 0.3)) continue;
      const sem = (Math.imul(base, 2654435761) + c * 131) >>> 0,
        n = k < 1 ? 32 : k < 3 ? 16 : 8;
      const l = dibuja(
        [...Array(n)].map((_, i) => ({ clase: c, semilla: (sem + i * 40503) >>> 0, temp: TEMP })),
      );
      let mejor = null;
      l.forEach((q, i) => {
        const g = b.concat(q);
        let nota = 0,
          r = 0;
        if (q.length && g.length <= 150) {
          j.prefijo(Float32Array.from(g.flat()));
          const pr = j.probs();
          r = pr[c];
          nota = REGLA({ b, p: q, c, probs: pr, motor: j, largo, um });
        }
        if (!mejor || nota > mejor.nota) mejor = { p: q, nota, r };
      });
      let ju = mejor.nota,
        f = mejor.p;
      for (let re = 1; re <= 3 && largo(u, f) < um * 0.3; re++)
        f = dibuja([{ clase: c, semilla: (sem + re * 7717) >>> 0, temp: TEMP }])[0];
      ideas.push({
        c,
        p: f,
        ju,
        primero: l[0],
        gana: Math.pow(p[c], 0.75) * (0.12 + ju) * (largo(u, f) > um * 0.45 ? 1 : 0.3),
      });
    }
    ideas.sort((x, y) => y.gana - x.gana);
    const g = ideas[0];
    sal.push({
      a: a.n,
      s,
      c: ES[g.c],
      seguro: +p[g.c].toFixed(3),
      nota: +g.ju.toFixed(3),
      b,
      p: g.p,
      primero: g.primero,
      cree: o.slice(0, 3).map((c) => ES[c] + ' ' + (100 * p[c]).toFixed(0)),
    });
  }
});
fs.writeFileSync(fs_, JSON.stringify(sal));
console.log(pt, sal.length);
