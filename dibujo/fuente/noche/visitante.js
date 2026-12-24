// Lo que vería un visitante: carga motor.js y pesos.js de una carpeta de la pieza y repite la regla
// de la página
// (dibujo.js: trabajos, intenta, releido, elige y «gana») con varias semillas.
// Desde la sexta versión, si el motor trae Busca, repite la búsqueda de la página: n dibujos a la
// vez, abandona a medias los que prometen poco
// y vuelve a mirar los ocho mejores antes de elegir. Variables: INTENTOS (48 en ordenador, 32 en
// móvil), REGLA=vieja para usar la regla de la quinta versión, SEM0 para mover las semillas,
// FAVORITOS=no para no multiplicar nada a mano.
// uso: node visitante2.js <carpeta de la pieza> <arranques.json> <salida.json> [semillas=8]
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
const NUEVA = !!Motor.Busca && process.env.REGLA !== 'vieja',
  NI = +process.env.INTENTOS || (NUEVA ? 48 : 32),
  m = new Motor(RED_DIBUJO.datos, WASM_DIBUJO, NUEVA ? NI : 32),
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
// una idea, con la búsqueda de la página
const busca = (c, sem, n, u, um) => {
  const b = new Motor.Busca(m, {
    clase: c,
    semilla: sem,
    temp: TEMP,
    n,
    desde: u,
    minimo: um * 0.3,
  });
  while (b.vivos.size) {
    const B = m.e.paso();
    if (!B) break;
    const S = m.f(3, 6 * B);
    for (let x = 0; x < 6 * B; x += 6) b.recibe(S[x], S[x + 1], S[x + 2], S[x + 3], S[x + 5]);
    b.criba();
  }
  const j = b.mejor();
  return {
    p: j.pts.map((p) => [+p[0].toFixed(1), +p[1].toFixed(1), p[2]]),
    nota: j.nota,
    acabado: !!j.acabado,
    intentos: b.hechos.length,
    puntos: b.puntos,
  };
};
// lo que más se dibuja pesa más, como en la página
const FRECUENTE = new Set(
  'casa cara gato perro pez sol flor árbol coche estrella bicicleta manzana nube luna pájaro avión velero mariposa conejo caballo montaña mano'.split(
    ' ',
  ),
);
const intuye = (p) => {
  let s = 0;
  const q = p.map((v, c) => {
    v *= ES[c] === 'granero' ? 0.15 : FRECUENTE.has(ES[c]) ? 2.5 : 1;
    s += v;
    return v;
  });
  return q.map((v) => v / s);
};
const valor = (n) => Math.exp(0.8 * Math.max(-3, n));
const A = JSON.parse(fs.readFileSync(fa, 'utf8')),
  sal = [];
A.forEach((a, ia) => {
  if (ia % de !== pa) return;
  const b = a.red,
    u = b[b.length - 1],
    um = umbral(b);
  m.prefijo(Float32Array.from(b.flat()));
  const p =
      NUEVA && process.env.FAVORITOS !== 'no'
        ? intuye(Array.from(m.probs()))
        : Array.from(m.probs()),
    o = [...p.keys()].sort((x, y) => p[y] - p[x]);
  for (let s = 0; s < +NS; s++) {
    const base = (1 + (((s + 1 + (+process.env.SEM0 || 0)) * 7919 * 104729) % 1e6)) | 0,
      ideas = [];
    if (NUEVA) {
      for (let k = 0; k < 8; k++) {
        const c = o[k];
        if (!(p[c] > p[o[0]] * 0.3)) continue;
        const sem = (Math.imul(base, 2654435761) + c * 131) >>> 0,
          x = busca(c, sem, Math.ceil(NI * (k < 1 ? 1 : k < 3 ? 0.5 : 0.25)), u, um);
        ideas.push({
          c,
          p: x.p,
          ju: x.nota,
          primero: dibuja([{ clase: c, semilla: sem, temp: TEMP }])[0],
          gana:
            Math.pow(p[c], 0.75) *
            valor(x.nota) *
            (x.acabado ? 0.6 : largo(u, x.p) > um * 0.45 ? 1 : 0.3),
        });
      }
    } else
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
