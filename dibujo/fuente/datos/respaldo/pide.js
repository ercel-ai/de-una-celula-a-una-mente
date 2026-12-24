// Lo que pasa cuando se le pide algo por su nombre: 160 comienzos de personas, a cada uno se le
// pide una de 19 cosas, por turno, con la búsqueda de la página y la nota que se pone. uso: node
// pide.js [comienzos.json]
const C = require('./comun.js'),
  fs = require('fs'),
  { m, R, Motor } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js', 64),
  ES = R.ES;
const umbral = (f) => {
  let l = 0;
  for (let i = 1; i < f.length; i++)
    if (!f[i][2]) l += Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]);
  return Math.max(30, Math.min(150, 190 - 0.4 * l));
};
const PIDE =
  'jirafa,gato,coche,bicicleta,casa,perro,árbol,dragón,pulpo,velero,guitarra,flor,pez,elefante,avión,castillo,sol,caballo,barco,tetera'
    .split(',')
    .map((n) => ES.indexOf(n))
    .filter((c) => c >= 0);
const A = JSON.parse(
  fs.readFileSync(process.argv[2] || '../../../registros/noche/a-ciegas/arr2.json'),
);
let k = 0;
const sal = [];
for (let i = 0; i < 160; i++) {
  const a = A[(i * 37 + 5) % A.length],
    b = a.red || a.b || a.f;
  const c = PIDE[i % PIDE.length],
    u = b[b.length - 1],
    um = umbral(b);
  m.prefijo(Float32Array.from(b.flat()));
  const q = new Motor.Busca(m, {
    clase: c,
    semilla: ((i * 977 + 11) * 2654435761) >>> 0,
    temp: 0.62,
    n: 48,
    desde: u,
    minimo: um * 0.3,
  });
  while (q.vivos.size) {
    const B = m.e.paso();
    if (!B) break;
    const S = m.f(3, 6 * B);
    for (let x = 0; x < 6 * B; x += 6) q.recibe(S[x], S[x + 1], S[x + 2], S[x + 3], S[x + 5]);
    q.criba();
  }
  const j = q.mejor();
  sal.push({ red: b, c, nota: j.nota, ya: !!j.acabado, pts: j.pts });
}
fs.writeFileSync('pide.json', JSON.stringify({ ES, L: sal }));
const n = sal.map((x) => x.nota).sort((a, b) => a - b);
console.log(
  [0.05, 0.1, 0.25, 0.5, 0.75].map((q) => n[Math.floor(q * n.length)].toFixed(2)).join(' '),
  'menos de 0:',
  n.filter((x) => x < 0).length,
  'menos de 0,8:',
  n.filter((x) => x < 0.8).length,
  'de',
  n.length,
);
