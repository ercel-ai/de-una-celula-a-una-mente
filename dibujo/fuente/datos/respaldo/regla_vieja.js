// Comprobación posterior (24 dic 2026, 05:44 UTC): 32 intentos enteros, sin podas, y tres maneras de elegir entre los mismos: la que ella mejor reconoce al releer, nota + 0,8·ln(reconoce + 0,05), y la nota sola
// Termina dibujos no vistos a partir de su primera cuarta parte como lo hace la página: con su búsqueda, empezando 1, 4, 16, 32, 48 y 64 dibujos. Guarda el que enseña y la nota que se puso
// uso: node intentos.js parte de [por clase=4] [fracción=.25]
const C = require('./comun.js'),
  fs = require('fs'),
  [pa, de, PORC = 4, FR = 0.25] = process.argv.slice(2).map(Number),
  { m, Motor } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js', 64),
  NS = [1, 4, 16, 32, 48, 64];
const lim = (x, a, b) => (x < a ? a : x > b ? b : x),
  umbral = (f) => {
    let l = 0;
    for (let i = 1; i < f.length; i++)
      if (!f[i][2]) l += Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]);
    return lim(190 - 0.4 * l, 30, 150);
  };
const busca = (c, sem, b) => {
  const q = new Motor.Busca(m, {
    clase: c,
    semilla: sem,
    temp: 0.62,
    n: 32,
    desde: b[b.length - 1],
    minimo: umbral(b) * 0.3,
  });
  while (q.vivos.size) {
    const B = m.e.paso();
    if (!B) break;
    const S = m.f(3, 6 * B);
    for (let x = 0; x < 6 * B; x += 6) q.recibe(S[x], S[x + 1], S[x + 2], S[x + 3], S[x + 5]);
  }
  const l = q.hechos.filter((d) => d.pts.length).map((d) => ({ ...d, r: m.reconoce(d.pts, c) })),
    f = (k) => {
      const j = l.length ? l.reduce((x, y) => (k(y) > k(x) ? y : x)) : { pts: [] };
      return j.pts.map((p) => [+p[0].toFixed(1), +p[1].toFixed(1), p[2]]);
    };
  return [
    f((d) => d.r),
    f((d) => (d.nota > -8 ? d.nota + 0.8 * Math.log(d.r + 0.05) : -99)),
    f((d) => d.nota),
  ];
};
const E = C.examen(),
  sal = [];
E.forEach((d, i) => {
  const n = (i % 100) - 20;
  if (n < 0 || n >= PORC) return;
  const caso = d.c * PORC + n;
  if (caso % de !== pa) return;
  const f = C.coloca(d.X, d.P).slice(0, 159),
    ac = C.largos(f),
    t = ac[ac.length - 1],
    k = ac.findIndex((v) => v >= FR * t - 1e-6),
    b = f.slice(0, k + 1);
  if (b.length < 2) b.push([b[0][0] + 1.5, b[0][1] + 1, 0]);
  m.prefijo(Float32Array.from(b.flat()));
  sal.push({ i, c: d.c, b, o: busca(d.c, ((caso * 64 + 500) * 2654435761) >>> 0, b) });
});
fs.writeFileSync(`rv${pa}.json`, JSON.stringify(sal));
