// La última columna de «Así aprendió a dibujar»: los mismos seis encargos y la misma semilla que
// aprende.js, hoja en blanco,
// pero como en la página: empieza 48 dibujos, aparta los flojos por el camino, relee a los ocho
// mejores y se queda uno
// uso: node elige48.js [salida]
const C = require('./comun.js'),
  fs = require('fs'),
  A = JSON.parse(fs.readFileSync(__dirname + '/aprende_crudo.json')),
  { m, R, Motor } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js', 64),
  SE = A.SE[0],
  N = 48;
m.prefijo(new Float32Array(0));
const trazos = (p) => {
  const t = [];
  let u = null;
  for (const [x, y, pl] of p) {
    if (pl === 1 || !u) t.push((u = []));
    u.push(Math.round(x), Math.round(y));
  }
  return t;
};
const uno = (q, n) => {
  m.e.trunca(1);
  const b = new Motor.Busca(m, {
    clase: R.ES.indexOf(q),
    semilla: SE,
    temp: 0.62,
    n,
    desde: [128, 128],
    minimo: 45,
  });
  while (b.vivos.size) {
    const B = m.e.paso();
    if (!B) break;
    const S = m.f(3, 6 * B);
    for (let x = 0; x < 6 * B; x += 6) {
      if (b.vivos.has(S[x])) b.puntos++;
      b.recibe(S[x], S[x + 1], S[x + 2], S[x + 3], S[x + 5]);
    }
    b.criba();
  }
  const h = b.hechos.map((d) => d.nota),
    j = b.mejor();
  return {
    t: trazos(j.pts),
    nota: +j.nota.toFixed(3),
    hechos: b.hechos.length,
    acabados: h.filter((x) => x > -8).length,
    puntos: b.puntos,
    acabado: !!j.acabado,
  };
};
// de control: con un solo intento tiene que salir el dibujo que ya estaba guardado
const ult = A.o[A.o.length - 1].t.filter((_, i) => i % A.SE.length === 0),
  ig = A.Q.map((q, i) => JSON.stringify(uno(q, 1).t) === JSON.stringify(ult[i]));
console.log('con un intento, igual que lo guardado:', ig.filter(Boolean).length, 'de', ig.length);
const t0 = Date.now(),
  l = A.Q.map((q) => uno(q, N)),
  ms = Date.now() - t0;
l.forEach((d, i) =>
  console.log(
    A.Q[i],
    'nota',
    d.nota,
    'terminados',
    d.acabados,
    'de',
    d.hechos,
    'trazos',
    d.t.length,
  ),
);
console.log(ms, 'ms');
fs.writeFileSync(
  process.argv[2] || 'elige48.json',
  JSON.stringify({
    Q: A.Q,
    semilla: SE,
    intentos: N,
    t: l.map((d) => d.t),
    notas: l.map((d) => d.nota),
  }),
);
