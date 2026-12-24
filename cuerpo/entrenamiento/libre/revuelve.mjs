// Le da a la criatura órdenes al azar, seguidas, y mira que no se rompa nada.
//   node revuelve.mjs [semilla] [cuántas órdenes]
import { cuerpos } from './comun.mjs';
import { obrero } from './obr.mjs';

const [semilla = 1, cuantas = 250] = process.argv.slice(2);
const azar = cuerpos.azar(+semilla * 7919);
const unaDe = (lista) => lista[Math.floor(azar() * lista.length)];
const CLASES = Object.keys(cuerpos.CLASES);
const POR_PIEZA = 8;

const manda = await obrero({ manada: 4 });
// lo último que ha contestado el obrero, y el último árbol y resumen que ha mandado
let cuadro = cola.filter((m) => m.q === 'cuadro').at(-1);
let arbol = null;
let resumen = null;
// lo que se cuenta al final
let malos = 0;
let montajes = 0;
let sinMontar = 0;
let mayorDistancia = 0; // entre dos piezas unidas, en metros
const veces = {}; // cuántas de cada orden

// cómo están los mandos que cambian las órdenes
let nervio = 1;
let hielo = false;
let cables = 1;

function escucha() {
  for (const m of cola) {
    if (m.q === 'fallo') {
      console.log('FALLO', m.m);
      malos++;
    }
    if (m.q !== 'cuadro') continue;
    if (m.arbol) {
      arbol = m.arbol;
      resumen = m.resumen;
    }
    cuadro = m;
  }
  cola.length = 0;
}
escucha();

const posicion = (pieza) => Array.from(cuadro.ella.slice(pieza * POR_PIEZA, pieza * POR_PIEZA + 3));

// Qué tiene de malo el último cuadro; '', nada
function loMalo() {
  const { ella, suelta } = cuadro;
  if (!ella.every(isFinite)) return 'NaN';
  if (!arbol) return '';
  if (ella.length !== arbol.n * POR_PIEZA) return `largo ${ella.length / POR_PIEZA} ${arbol.n}`;
  if (suelta.length !== arbol.np) return 'sueltas';
  for (let pieza = 0; pieza < arbol.n; pieza++) {
    const [x, y, z] = posicion(pieza);
    if (z < -3 || z > 7) return `z ${pieza} ${z.toFixed(2)}`;
    const padre = arbol.pad[pieza];
    const vaSuelta = arbol.niv[pieza] === 1 && suelta[arbol.pata[pieza]] >= 0;
    if (padre < 0 || vaSuelta) continue;
    const [px, py, pz] = posicion(padre);
    const distancia = Math.hypot(x - px, y - py, z - pz);
    mayorDistancia = Math.max(mayorDistancia, distancia);
    if (distancia > 1.4) return `descosida ${pieza} ${distancia.toFixed(2)}`;
  }
  return '';
}

// Deja pasar unos segundos después de una orden. Dice si todo ha ido bien
async function espera(segundos, orden) {
  for (let i = 0; i < segundos * 30; i += 2) {
    await manda({ q: 'pasos', n: 2 });
    escucha();
    const malo = loMalo();
    if (malo) {
      malos++;
      if (malos < 8)
        console.log('MAL', malo, 'tras', JSON.stringify(orden), JSON.stringify(resumen));
      return false;
    }
    if (i % 30 === 0) {
      const [x, y] = posicion(0);
      manda({
        q: 'luz',
        p: [x + 4 * Math.cos(i * 0.01), y + 4 * Math.sin(i * 0.01)],
        auto: azar() < 0.5,
        ojo: [x, y - 5],
        lejos: 4,
      });
    }
  }
  return true;
}

// Cada orden, hasta qué número del sorteo le toca
const ORDENES = [
  [0.16, () => ({ q: 'cuerpo', que: 'patas', v: azar() < 0.55 ? 1 : -1 })],
  [0.3, () => ({ q: 'cuerpo', que: 'centros', v: azar() < 0.6 ? 1 : -1 })],
  [0.36, () => ({ q: 'cuerpo', que: 'reves' })],
  [0.42, () => ({ q: 'cuerpo', que: 'distintas' })],
  [0.55, () => ({ q: 'cuerpo', que: 'azar' })],
  [
    0.62,
    () => ({ q: 'cuerpo', que: 'clase', v: unaDe(CLASES), semilla: Math.floor(azar() * 1e6) }),
  ],
  [0.7, () => ({ q: 'desmonta', brio: 0.95 })],
  [0.74, () => ({ q: 'arranca', i: Math.floor(azar() * (arbol ? arbol.np : 5)), s: 0 })],
  [0.86, () => ({ q: 'coge' })],
  [0.88, () => ({ q: 'suelo', v: unaDe(['liso', 'colinas', 'escalones']) })],
  [0.9, () => ({ q: 'hielo', v: (hielo = !hielo) })],
  [0.92, () => ({ q: 'gravedad', v: azar() < 0.4 ? 1.62 : 9.81 })],
  [0.94, () => ({ q: 'cables', v: (cables = -cables) })],
  [0.96, () => ({ q: 'nervio', v: (nervio = 1 - nervio) })],
  [0.98, () => ({ q: 'onda', p: posicion(0).slice(0, 2), f: 4.2, R: 30 })],
  [1, () => ({ q: 'nace' })],
];
function unaOrden() {
  const sale = azar();
  return ORDENES.find(([hasta]) => sale < hasta)[1]();
}

// Coge una pieza con el dedo y la zarandea; a veces, mientras tanto, cambia de cuerpo
async function zarandea(orden) {
  const pieza = Math.floor(azar() * (cuadro.ella.length / POR_PIEZA));
  const dedo = posicion(pieza);
  await manda({ q: 'coge', b: pieza, l: [0, 0, 0], t: dedo });
  for (let i = 0; i < 8; i++) {
    dedo[0] += (azar() - 0.5) * 0.5;
    dedo[1] += (azar() - 0.5) * 0.5;
    dedo[2] = Math.max(0.1, dedo[2] + (azar() - 0.4) * 0.4);
    await manda({ q: 'mueve', t: dedo.slice() });
    if (!(await espera(0.12, orden))) break;
    if (azar() < 0.05) await manda({ q: 'cuerpo', que: 'azar' });
  }
  await manda({ q: 'deja' });
}

// La deja en paz, en un suelo liso: en 45 segundos tiene que volver a estar entera
async function dejaEnPaz() {
  await manda({ q: 'gravedad', v: 9.81 });
  if (cables < 0) {
    cables = 1;
    await manda({ q: 'cables', v: 1 });
  }
  await manda({ q: 'suelo', v: 'liso' });
  hielo = false;
  await manda({ q: 'hielo', v: false });
  let segundos = 0;
  while (cuadro.suelta.some((desde) => desde !== -1) && segundos < 45) {
    await espera(1, 'espera');
    segundos++;
  }
  montajes++;
  if (segundos >= 45) {
    sinMontar++;
    console.log('no se monta', JSON.stringify(resumen), JSON.stringify(cuadro.suelta));
  }
}

for (let k = 0; k < +cuantas; k++) {
  const orden = unaOrden();
  const nombre = orden.que || orden.q;
  veces[nombre] = (veces[nombre] || 0) + 1;
  try {
    if (orden.q === 'coge') await zarandea(orden);
    else await manda(orden);
  } catch (error) {
    malos++;
    const donde = error.stack.split('\n')[1];
    console.log('EXC', error.message, JSON.stringify(orden), JSON.stringify(resumen), donde);
    if (malos > 6) break;
  }
  if (!(await espera(azar() < 0.5 ? 0.3 : 1.6, orden))) {
    await manda({ q: 'nace' });
    await espera(0.3, 'nace');
  }
  if (k % 12 === 11 && nervio && !malos) await dejaEnPaz();
}
console.log(
  `semilla ${semilla} malos ${malos} montajes ${montajes} sin montar ${sinMontar}`,
  `mayor distancia entre unidas ${mayorDistancia.toFixed(2)}`,
  JSON.stringify(veces),
);
