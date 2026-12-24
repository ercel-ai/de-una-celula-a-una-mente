// La medida final: cuerpos de varios centros en los que solo uno ve la luz, con los mismos cuerpos
// que mide.mjs. Se usa examina(), la misma función que la página: a los de un centro los mueve la
// red de siempre; a los de varios, la que siguió practicando.
//   node final.mjs [semilla] [salida.json]
//   N=8: cuántos cuerpos de cada clase, en vez de 192. CLASES=azar,largo y COLS='con|sin': solo
//   esas clases y esas columnas. RED=pesos/b1_fin.bin: otra red en vez de nueva.bin
import fs from 'node:fs';
import { abreMotor, anda, cuerpos, examinaVarios, ficha, ruta } from '../comun.mjs';

const [semilla = '20261224', salida] = process.argv.slice(2);
const cuantos = +(process.env.N || 192);
const TODAS = ['azar', 'dos', 'tres', 'ciempies', 'largo'];
const clases = process.env.CLASES?.split(',') ?? TODAS;
const columnas = process.env.COLS?.split('|');

const deSiempre = ruta('pub.bin');
const laNueva = process.env.RED || ruta('cadena/nueva.bin');
const comoLaPagina = await abreMotor(ruta('libre.wasm'), deSiempre, laNueva);
const soloLaNueva = await abreMotor(ruta('libre.wasm'), laNueva);
const deAntes = await abreMotor(ruta('antes.wasm'), deSiempre);
const formulaConAzar = await abreMotor(ruta('formula-con-azar.wasm'), deSiempre);

// Cada columna: cómo se llama, el motor con sus redes, las opciones de examina() y en qué clases
// se mide. uno: la luz la ve un solo centro; otra: los de varios centros, con la segunda red;
// mano: la fórmula, y con 2, cada centro repite el rumbo que oye del vecino
const AL_AZAR = ['azar'];
const COLUMNAS = [
  ['con', comoLaPagina, { azar: 0.15, uno: 1, otra: 1 }, TODAS],
  ['sin', comoLaPagina, { azar: 0.15, uno: 1, otra: 1, nervio: 0 }, TODAS],
  ['todos la ven', comoLaPagina, { azar: 0.15, otra: 1 }, TODAS],
  ['la nueva para todo', soloLaNueva, { azar: 0.15, uno: 1 }, AL_AZAR],
  ['sin azar en los gestos', comoLaPagina, { azar: 0, uno: 1, otra: 1 }, AL_AZAR],
  ['antes, todos', deAntes, { azar: 0.15 }, TODAS],
  ['antes, uno', deAntes, { azar: 0.15, uno: 1 }, TODAS],
  ['mano, se repite', deAntes, { mano: 2, uno: 1 }, TODAS],
  ['mano, nadie lo repite', deAntes, { mano: 1, uno: 1 }, TODAS],
  ['mano, todos', deAntes, { mano: 1 }, TODAS],
  ['mano, se repite, con azar', formulaConAzar, { mano: 2, uno: 1 }, AL_AZAR],
];

// Con dos decimales y hacia abajo, para que 0,497 no se lea como 0,5
const corta = (x) => +(Math.floor(x * 100 + 1e-6) / 100).toFixed(2);

const todo = {};
for (const clase of clases) {
  const medidas = (todo[clase] = {});
  for (const [columna, motor, opciones, enClases] of COLUMNAS) {
    if (!enClases.includes(clase) || (columnas && !columnas.includes(columna))) continue;
    const casos = examinaVarios(motor, clase, cuantos, +semilla, opciones);
    // si la física se rompe no hay velocidad: cuenta como cero
    const velocidades = casos.map(({ v }) => (isFinite(v) ? v : 0));
    const media = +(velocidades.reduce((a, b) => a + b, 0) / casos.length).toFixed(2);
    const deVarios = casos.filter(({ d }) => d.c.length > 1);
    const medida = (medidas[columna] = {
      bien: casos.filter(anda).length,
      media,
      parados: velocidades.filter((v) => v < 0.2).length,
      varios: [deVarios.filter(anda).length, deVarios.length],
      valores: velocidades.map(corta),
      pie: casos.map(({ pie }) => corta(pie)),
      ve: casos.map(({ d }) => d.ve),
    });
    if (clase === 'azar' && !medidas.ficha) {
      medidas.ficha = casos.map(ficha);
      medidas.formas = casos.map(({ d }) => cuerpos.silueta(d));
    }
    const bien = String(medida.bien).padStart(4);
    const varios = medida.varios.join(' de ');
    console.log(clase.padEnd(9), columna.padEnd(26), bien, media.toFixed(2), 'varios', varios);
  }
}
if (salida) fs.writeFileSync(salida, JSON.stringify(todo));
