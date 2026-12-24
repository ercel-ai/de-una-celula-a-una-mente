// Los 1.024 finales del primer trazo de la película, como los hace la página: qué nota se pone la
// red en cada uno y cuál gana
// uso: node notas1024.js [semillas=8] [salida]
const C = require('./comun.js'),
  fs = require('fs'),
  { m, R, Motor } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js', 64),
  ES = R.ES,
  NC = 256,
  W = fs.readFileSync(process.env.PIEZA || __dirname + '/../../../dibujo.js', 'utf8');
const saca = (a, b) => {
  const i = W.indexOf(a);
  return W.slice(i, W.indexOf(b, i));
};
// piezas literales de la página: el trazo de la película, cómo lo redondea y cómo lo pasa a puntos
// de la red
const P = new Function(
  'ES',
  'lim',
  `let hoja={x:128,y:128,k:1},trazos=[];const aRed=p=>[(p[0]-hoja.x)*hoja.k+128,(p[1]-hoja.y)*hoja.k+128];${saca('const ajustaHoja', '// Curva que')}${saca('const curva=', '\n\n// ---------- la mente')}
${saca('const DEMOS=', 'function* traza')}${saca('const FRECUENTE', 'const OIDO')}${saca('const umbral', 'const orden')}
return{fichas:()=>fichas(),pon:n=>{trazos=DEMOS[0].slice(0,n).map(redonda)},intuye,umbral}`,
)(ES, (x, a, b) => (x < a ? a : x > b ? b : x));
const NT = +process.argv[4] || 1;
P.pon(NT);
const red = P.fichas(),
  u = red[red.length - 1],
  um = P.umbral(red);
m.prefijo(Float32Array.from(red.flat()));
const p0 = [...m.probs()],
  prob = P.intuye(p0),
  ord = [...prob.keys()].sort((a, b) => prob[b] - prob[a]);
console.log(
  'cree:',
  ord
    .slice(0, 9)
    .map((c) => ES[c] + ' ' + prob[c].toFixed(2))
    .join(', '),
);
const N = +process.argv[2] || 8,
  todo = [];
const arco = (l) => {
  let s = 0,
    a = u;
  for (const b of l) {
    if (!b[2]) s += Math.hypot(b[0] - a[0], b[1] - a[1]);
    a = b;
  }
  return s;
};
for (let q = 0; q < N; q++) {
  const base = 1 + q * 7919,
    L = [];
  ord.forEach((c, k) => {
    for (let v = 0; v < 4; v++)
      L.push({
        c,
        v,
        k: v ? 999 : k,
        re: 0,
        sem: (Math.imul(base, 2654435761) + c * 131 + v * 17) >>> 0,
      });
  });
  for (const e of L.filter((e) => e.k < 9)) {
    const n = Math.ceil(32 * (e.k < 1 ? 1 : e.k < 3 ? 0.5 : 0.25)),
      b = new Motor.Busca(m, {
        clase: e.c,
        semilla: e.sem,
        temp: 0.62,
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
    e.pts = j.pts;
    e.nota = j.nota;
    e.ya = !!j.acabado;
    e.busca = n;
  }
  let cola = L.filter((e) => !e.pts),
    vivos = new Map();
  while (cola.length || vivos.size) {
    while (cola.length && vivos.size < 64) {
      const e = cola[0],
        h = m.nace({ clase: e.c, semilla: e.sem, temp: 0.62 * (e.v ? 1.15 : 1) });
      if (h < 0) break;
      cola.shift();
      e.pts = [];
      vivos.set(h, e);
    }
    const B = m.e.paso();
    if (!B) break;
    const S = m.f(3, 6 * B);
    for (let x = 0; x < 6 * B; x += 6) {
      const e = vivos.get(S[x]);
      if (!e) continue;
      const f = S[x + 5];
      if (f !== 1) e.pts.push([S[x + 1], S[x + 2], S[x + 3]]);
      if (f) {
        vivos.delete(S[x]);
        e.nota = f === 1 ? S[x + 1] : -8;
        if (arco(e.pts) < um * 0.3 && e.re < 3) {
          e.re++;
          e.sem = (e.sem + e.re * 7717) >>> 0;
          cola.push(e);
        }
      }
    }
  }
  for (const e of L) {
    e.p = prob[e.c];
    e.arc = arco(e.pts);
    e.gana =
      Math.pow(e.p, 0.75) *
      Math.exp(0.8 * Math.max(-3, e.nota)) *
      (e.ya ? 0.6 : e.arc > um * 0.45 ? 1 : 0.3);
  }
  todo.push(L);
  const n = L.filter((e) => !e.busca)
      .map((e) => e.nota)
      .sort((a, b) => a - b),
    k = (x) => n[Math.floor(x * (n.length - 1))].toFixed(2),
    mejor = [...L].sort((a, b) => b.nota - a.nota),
    g = [...L].sort((a, b) => b.gana - a.gana);
  console.log(
    `azar ${q}: notas 5 % ${k(0.05)}, 25 % ${k(0.25)}, mitad ${k(0.5)}, 75 % ${k(0.75)}, 95 % ${k(0.95)}; de 0,8 o más ${n.filter((x) => x >= 0.8).length}; mejor nota: ${mejor
      .slice(0, 4)
      .map((e) => ES[e.c] + ' ' + e.nota.toFixed(1))
      .join(', ')}; gana en la página: ${g
      .slice(0, 3)
      .map((e) => ES[e.c] + ' ' + e.nota.toFixed(1))
      .join(', ')}`,
  );
}
fs.writeFileSync(
  process.argv[3] || 'notas1024.json',
  JSON.stringify({
    red,
    ES,
    L: todo[0].map((e) => ({
      c: e.c,
      v: e.v,
      k: e.k,
      busca: e.busca || 0,
      nota: +e.nota.toFixed(3),
      gana: e.gana,
      pts: e.pts.map((p) => [+p[0].toFixed(1), +p[1].toFixed(1), p[2]]),
    })),
  }),
);
