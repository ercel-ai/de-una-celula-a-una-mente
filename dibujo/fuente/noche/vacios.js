// De 48 intentos, cuántos levantan el lápiz sin añadir nada, porque el dibujo ya está acabado. Para
// comparar comienzos con dibujos enteros.
//
//   node vacios.js arr.json salida.json
//
// Lee dibujos como los de arranques_ab.py. Deja, de cada uno: su nombre, su tipo, la cosa que ve la
// red, con qué seguridad, qué parte de los 48 no añade nada y la nota que se pone entonces. Imprime
// cuántos hay de cada tipo en los que no añaden nada al menos la mitad o la cuarta parte, y los
// primeros 60 de estos.
const fs = require('fs');
const PIEZA = 'trabajo/pieza2';
process.env.MOTOR = PIEZA + '/motor.js';
const C = require('../datosweb2/comun.js');

const INTENTOS = 48;
const [entrada, salida] = process.argv.slice(2);
const { m: motor, R } = C.abre(PIEZA + '/pesos.js', INTENTOS);

const SITIO_DE_LA_PARTE = 4; // en cada resultado, donde va la parte que no añade nada
const resultados = JSON.parse(fs.readFileSync(entrada)).map((dibujo) => {
  C.lee(motor, dibujo.red);
  const probs = Array.from(motor.probs());
  const clase = probs.indexOf(Math.max(...probs));
  for (let i = 0; i < INTENTOS; i++)
    motor.nace({ clase, semilla: 77 + i * 40503, temp: C.TEMPERATURA });
  const acaban = C.paso(motor).filter(({ fin }) => fin === 1);
  const nota = acaban.length ? acaban.at(-1).x : 0;
  for (let i = 0; i < INTENTOS; i++) motor.e.mata(i);
  return [
    dibujo.n,
    dibujo.tipo,
    R.ES[clase],
    +probs[clase].toFixed(2),
    acaban.length / INTENTOS,
    +nota.toFixed(2),
  ];
});
fs.writeFileSync(salida, JSON.stringify(resultados));

const porTipo = {};
for (const r of resultados) (porTipo[r[1]] ??= []).push(r[SITIO_DE_LA_PARTE]);
for (const [tipo, partes] of Object.entries(porTipo)) {
  const cuantos = (minimo) => partes.filter((parte) => parte >= minimo).length;
  console.log(tipo, partes.length, 'acaba ya >=.5:', cuantos(0.5), '>=.25:', cuantos(0.25));
}
console.log(
  resultados
    .filter((r) => r[SITIO_DE_LA_PARTE] >= 0.25)
    .slice(0, 60)
    .map((r) => r.join(' '))
    .join('\n'),
);
