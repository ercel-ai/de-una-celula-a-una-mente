// El mismo encargo a la red en ocho momentos de su entrenamiento: primer intento, misma semilla, hoja en blanco
process.env.MOTOR ??= __dirname + '/../motor.js';
const C = require('../../../fuente/datos/respaldo/comun.js'),
  fs = require('fs'),
  T = process.env.T ? +process.env.T : 0.62,
  F = [
    ['r-392', 392],
    ['r-5121', 5121],
    ['r-20006', 20006],
    ['r-80231', 80231],
    ['r-320064', 320064],
    ['r-1280243', 1280243],
    ['v2-65min', 4679285],
    [null, 6214014],
  ],
  Q = (process.argv[2] || 'gato,bicicleta,casa,pez,cara,jirafa').split(','),
  SE = (process.argv[3] || '1').split(',').map(Number),
  o = [];
for (const [f, n] of F) {
  const { m, R } = C.abre(f ? `trabajo/fotos/p-${f}.js` : __dirname + '/../pesos.js', 1);
  m.prefijo(new Float32Array(0));
  const l = [];
  for (const q of Q)
    for (const s of SE) {
      m.e.trunca(1);
      m.nace({ clase: R.ES.indexOf(q), semilla: s, temp: T });
      const t = [];
      let u = null;
      for (;;) {
        if (!m.e.paso()) break;
        const S = m.f(3, 6);
        if (S[5] === 1) break;
        if (S[3] === 1 || !u) t.push((u = []));
        u.push(Math.round(S[1]), Math.round(S[2]));
        if (S[5]) break;
      }
      l.push(t);
    }
  o.push({ dibujos: n, t: l });
}
fs.writeFileSync(process.argv[4] || 'aprende_crudo.json', JSON.stringify({ Q, SE, o }));
console.log(o.map((x) => x.dibujos + ': ' + x.t.map((t) => t.length).join(' ')).join('\n'));
