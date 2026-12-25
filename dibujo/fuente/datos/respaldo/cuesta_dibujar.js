// Cuánto cuesta un dibujo de cada red, sin mirar el reloj: cuántos puntos pone y cuántas
// multiplicaciones hace, con la memoria y sin ella. Sale lo mismo en todas las máquinas y aunque
// estén ocupadas. mide_memoria.js dice a cuántos por segundo van, y eso sí cambia.
//
//   node cuesta_dibujar.js pesos.js [otros.js...]
//
// Cada red termina el mismo comienzo una vez con cada una de las 256 cosas, con el mismo azar.
const C = require('./comun.js');

const COSAS = 256;
const RAMAS = 24; // dibujos a la vez, los de mide_memoria.js
const COMIENZO = [
  [44, 158, 1],
  [82, 100, 0],
  [146, 102, 0],
  [186, 138, 0],
  [214, 112, 0],
  [84, 99, 1],
  [80, 62, 0],
  [104, 93, 0],
];
const encargos = Array.from({ length: COSAS }, (_, clase) => ({
  clase,
  semilla: clase + 1,
  temp: C.TEMPERATURA,
}));

for (const fichero of process.argv.slice(2)) {
  const { m } = C.abre(fichero, RAMAS);
  C.lee(m, COMIENZO);
  const mide = (conMemoria) => {
    m.e.recuerda(conMemoria ? 1 : 0);
    m.e.multiplicaciones(); // pone la cuenta a cero
    const dibujos = C.dibuja(m, encargos);
    const puntos = dibujos.reduce((suma, dibujo) => suma + dibujo.puntos.length, 0);
    return {
      puntos: puntos / COSAS,
      millones: m.e.multiplicaciones() / COSAS / 1e6,
      dibujos: JSON.stringify(dibujos.map((dibujo) => dibujo.puntos)),
    };
  };
  const con = mide(true);
  const sin = mide(false);
  console.log(fichero);
  console.log(
    `  puntos por dibujo ${con.puntos.toFixed(1)} | millones de multiplicaciones por dibujo: ` +
      `con memoria ${con.millones.toFixed(0)}, sin ella ${sin.millones.toFixed(0)}, ` +
      `${(sin.millones / con.millones).toFixed(1)} veces | ` +
      `los mismos dibujos: ${con.dibujos === sin.dibujos ? 'sí' : 'no'}`,
  );
}
