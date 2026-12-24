// Cuánto tarda en rehacerse, con el mismo obrero que corre en la página. Va andando tras una luz
// que pasea, como en la pieza.
//   node montaje.mjs prueba=arma|vuelta [opciones]
//     prueba=arma    se desmonta entera; prueba=vuelta le arranca una pata, a cuerpos de 4, 5 y 6
//     casos=100      cuántas veces
//     ayuda=0        sin empujones a la que se atasca y con el imán fijo a medio metro
//     mudo=1         se cortan los mensajes en ese momento
//     apaga=1        la red de las patas arrancadas deja de mover sus músculos
//     lejos=1        el cuerpo se va tras una luz a 500 metros y no espera a su pata
//     brio=.95       con cuánta fuerza salen las patas al desmontarla
//     azar=.15       el que se suma a cada gesto
//     red=x.bin      otros pesos, en la carpeta del motor. Si no, la red final de RED.json
//     siempremudo=1  sin mensajes desde el principio, para la red que nunca los tuvo
//     guiada=1       a cada pieza se le dice hacia dónde ir, como en la primera versión
// Lee cuerpo.wasm, RED.json, los pesos y el obrero.js de las fuentes de la página. No guarda nada:
// escribe en una línea, en JSON, las opciones, el resumen y lo que tarda cada caso.
import fs from 'fs';
import { fileURLToPath } from 'url';

// Vale en la carpeta donde se trabaja (motor/ y cuerpo/) y en la que se entrega
const AQUI = fileURLToPath(new URL('.', import.meta.url));
const hay = (carpeta) => fs.existsSync(AQUI + carpeta);
const MOTOR = AQUI + (hay('motor') ? 'motor/' : '');
const FUENTES = AQUI + (hay('cuerpo') ? 'cuerpo/' : '../fuentes/');

const opcion = { casos: 100, brio: 0.95, ayuda: 1 };
for (const dicho of process.argv.slice(2)) {
  const [nombre, valor] = dicho.split('=');
  opcion[nombre] = isNaN(+valor) ? valor : +valor;
}
const entera = opcion.prueba === 'arma';
const limite = entera ? 30 : 40; // segundos que tiene
const PESOS = 8690; // números de la red
const CUADROS = 30; // por segundo
const NO = 99; // no lo consiguió

// obrero.js declara la función OBRERO, que se queda con las globales onmessage y postMessage
const OBRERO = (0, eval)(fs.readFileSync(FUENTES + 'obrero.js', 'utf8') + ';OBRERO');
const wasm = fs.readFileSync(MOTOR + 'cuerpo.wasm');
const redFinal = () => JSON.parse(fs.readFileSync(MOTOR + 'RED.json')).final;
const fichero = fs.readFileSync(MOTOR + (opcion.red || redFinal()));
const red = new Float32Array(
  fichero.buffer.slice(fichero.byteOffset, fichero.byteOffset + PESOS * 4),
);

// Lo que cuenta el obrero: el último cuadro y, desde aCero(), los segundos que pasan, las patas
// que se han unido y cuándo lo hizo la última
let cuadro;
let tiempo, uniones, ultima;
const aCero = () => (tiempo = uniones = ultima = 0);
aCero();
globalThis.postMessage = (mensaje) => {
  if (mensaje.q === 'fallo') throw mensaje.m;
  if (mensaje.q !== 'cuadro') return;
  cuadro = mensaje;
  tiempo += 1 / CUADROS;
  for (const aviso of mensaje.av)
    if (aviso.q === 'union') {
      uniones++;
      ultima = tiempo;
    }
};
const manda = (orden) => globalThis.onmessage({ data: orden });

// Un caso: cuántas patas tiene, a qué velocidad andaba antes (m/s) y cuánto tarda en rehacerse (s)
async function prueba(caso) {
  OBRERO();
  const patas = entera ? 5 : 4 + (caso % 3);
  await manda({
    q: 'crea',
    wasm,
    edades: [red, red, red],
    guiadas: opcion.guiada ? [1, 1, 1] : [],
    edad: 2,
    ruido: opcion.azar ?? 0.15,
    // lo mismo que le manda la página, pero ella sola: qué es cada cosa, en obrero.js
    cfg: {
      prota: true,
      numero: 0,
      obreros: 1,
      manada: 0,
      semilla: 11 + caso * 37,
      L: patas,
      area: 2.6,
      radio: 9,
      claro: 3.1,
      caidas: 0.5,
      tregua: 5,
      vuelve: 4.4,
      espera: 0.95,
      iman: 0.24,
      tiron: 0.3,
      cx: 0,
      cy: 0,
    },
  });
  manda({ q: 'ayuda', v: !!opcion.ayuda });
  if (opcion.siempremudo) manda({ q: 'nervio', v: 0 });

  // La luz da vueltas a su alrededor, con curvas, y ella la sigue
  let giro = caso * 2.4;
  let vaiven = caso * 1.7;
  const luz = [2, 0];
  const anda = (cuadros) => {
    for (let k = 0; k < cuadros; k += 3) {
      vaiven += 0.1;
      giro += 0.016;
      const [x, y] = cuadro.b;
      const a = giro + Math.sin(vaiven * 0.21) * 0.8;
      if (opcion.lejos) {
        luz[0] = 500 * Math.cos(caso * 2.4);
        luz[1] = 500 * Math.sin(caso * 2.4);
      } else {
        luz[0] += (x + 3.4 * Math.cos(a) - luz[0]) * 0.12;
        luz[1] += (y + 3.4 * Math.sin(a) - luz[1]) * 0.12;
      }
      manda({ q: 'luz', p: luz, auto: !opcion.lejos });
      manda({ q: 'pasos', n: 3 });
    }
  };
  anda(150 + ((caso * 7) % 60));
  const [x, y] = cuadro.b;
  anda(CUADROS);
  const andaba = +Math.hypot(cuadro.b[0] - x, cuadro.b[1] - y).toFixed(2);

  aCero();
  const rota = caso % patas; // la que se le arranca, si es solo una
  if (entera) manda({ q: 'desmonta', brio: opcion.brio });
  else manda({ q: 'arranca', i: rota });
  if (opcion.mudo) manda({ q: 'nervio', v: 0 });
  if (opcion.apaga)
    for (let i = 0; i < patas; i++) if (entera || i === rota) manda({ q: 'apaga', i, v: 1 });
  const faltan = entera ? patas : 1;
  while (tiempo < limite - 0.01 && uniones < faltan) anda(3);
  const rehecha = uniones >= faltan && ultima <= limite;
  return { patas, andaba, tarda: rehecha ? +ultima.toFixed(1) : NO };
}

const todas = [];
for (let caso = 0; caso < opcion.casos; caso++) todas.push(await prueba(caso));
const rehechas = todas.filter((r) => r.tarda < NO);
const tiempos = rehechas.map((r) => r.tarda).sort((a, b) => a - b);
const n = tiempos.length;
const conPatas = (cuales, patas) => cuales.filter((r) => r.patas === patas).length;
console.log(
  JSON.stringify({
    ...opcion,
    limite,
    bien: n,
    total: opcion.casos,
    mediana: +(n ? (tiempos[(n - 1) >> 1] + tiempos[n >> 1]) / 2 : 0).toFixed(1),
    min: tiempos[0],
    max: tiempos[n - 1],
    en9: tiempos.filter((t) => t <= 9).length,
    porPatas: entera
      ? undefined
      : [4, 5, 6].map((patas) => conPatas(rehechas, patas) + '/' + conPatas(todas, patas)),
    andaba: +(todas.reduce((suma, r) => suma + r.andaba, 0) / todas.length).toFixed(2),
    tiempos: todas.map((r) => r.tarda),
  }),
);
process.exit(0);
