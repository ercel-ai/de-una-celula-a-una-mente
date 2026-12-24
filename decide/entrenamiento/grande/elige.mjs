// Busca salidas para la película: mundos dibujados por la propia página en los que la caza dura
// lo que dura la escena.
//   node elige.mjs decide.js decide-grande.js [cuantas] [salida.json] [desde] [hasta]
// decide.js: el de la página; de ahí sale el generador de mundos. cuantas: salidas de cada forma
// (3). salida.json: si no se dice, peli.json. desde y hasta: lo que tiene que durar la caza, en
// pasos de la presa, cinco por segundo (85 y 125).
// Guarda { v: [...], h: [...] }: las de la pantalla de pie y las de la tumbada, cada una con las
// casillas del mundo (c), la semilla de la salida (s) y lo que dura (t).
import fs from 'fs';
const [ficheroPagina, ficheroRed, cuantas = '3', ficheroSalida = 'peli.json', ...duracion] =
  process.argv.slice(2);
const [desde = '85', hasta = '125'] = duracion;
const CAZADORAS = 6;
const VELOCIDAD = 3; // pasos de la presa por cada uno de ellas
const FUTUROS_CAZADORAS = 1200;
const FUTUROS_PRESA = 400;
const MAX_PRUEBAS = 400; // mundos que se prueban, como mucho, de cada forma

// ---------- el generador de mundos de la página ----------
// Se recorta de decide.js, y el tamaño y la semilla pasan a ser parámetros
function generadorDeLaPagina() {
  const lineas = fs.readFileSync(ficheroPagina, 'utf8').split('\n');
  const primera = lineas.findIndex((linea) => linea.startsWith('const VX='));
  const ultima = lineas.findIndex((linea) => linea.startsWith('// ---------- tejido'));
  const codigo = lineas
    .slice(primera, ultima)
    .filter((linea) => !linea.startsWith('const usa='))
    .join('\n')
    .replace(/let W=18,A=11,[^;]*;/, '')
    .replace(/const azar=\(\(\)=>\{let s=.*?;return/, 'const azar=(()=>{let s=SEM;return');
  return new Function('W', 'A', 'SEM', `${codigo};return genera(true)`);
}
const generaMundo = generadorDeLaPagina();

// ---------- el motor ----------
const grande = new Function(`${fs.readFileSync(ficheroRed, 'utf8')};return DECIDE_GRANDE`)();
const {
  instance: { exports: motor },
} = await WebAssembly.instantiate(Buffer.from(grande.wasm, 'base64'));
motor.__wasm_call_ctors();

// Escribe en la memoria del motor los pesos de la red: cada bloque, enteros por su escala
function cargaPesos() {
  const enteros = new Int16Array(new Uint8Array(Buffer.from(grande.b64, 'base64')).buffer);
  const pesos = new Float32Array(motor.memory.buffer, motor.pesos(), motor.npesos());
  let desde = 0;
  for (const [n, escala] of grande.bloques) {
    for (let j = 0; j < n; j++) pesos[desde + j] = enteros[desde + j] * escala;
    desde += n;
  }
}

// ¿Les toca a ellas? Va en sal(), detrás de los sitios de todos
const lesTocaAEllas = () =>
  new Int32Array(motor.memory.buffer, motor.sal(), CAZADORAS + 2)[CAZADORAS + 1] === 1;

// Juega una partida desde la salida de esa semilla. Devuelve si la cazan y los pasos que ha dado la
// presa; se corta en cuanto pasa de 'hasta'
function juegaPartida(mundo, ancho, alto, semilla) {
  new Uint8Array(motor.memory.buffer, motor.libre(), ancho * alto).set(mundo.l);
  motor.mundo(ancho, alto, CAZADORAS, VELOCIDAD);
  motor.salida(semilla);
  motor.pon(0);
  let turnos = 0;
  let cazada = 0;
  while (turnos < +hasta + 1 && !cazada) {
    const ellas = lesTocaAEllas();
    motor.empieza();
    motor.piensa(ellas ? FUTUROS_CAZADORAS : FUTUROS_PRESA);
    cazada = ellas ? motor.mueveellas() : motor.muevepresa(-1);
    if (!ellas) turnos++;
  }
  return { cazada, turnos };
}

// ---------- buscar ----------
cargaPesos();
const elegidas = {};
for (const [forma, ancho, alto] of [
  ['v', 18, 30],
  ['h', 30, 18],
]) {
  const salidas = [];
  let probadas = 0;
  let cazadas = 0;
  for (let semilla = 1; salidas.length < +cuantas && semilla < MAX_PRUEBAS; semilla++) {
    const mundo = generaMundo(ancho, alto, semilla * 7919);
    const { cazada, turnos } = juegaPartida(mundo, ancho, alto, semilla);
    probadas++;
    if (!cazada) continue;
    cazadas++;
    if (turnos < +desde) continue;
    salidas.push({ c: Array.from(mundo.l).join(''), s: semilla, t: turnos });
    console.log(forma, semilla, 'sitios', mundo.n, 'turnos', turnos);
  }
  elegidas[forma] = salidas;
  console.log(forma, 'probadas', probadas, 'cazadas antes de', hasta, 'turnos:', cazadas);
}
fs.writeFileSync(ficheroSalida, JSON.stringify(elegidas));
