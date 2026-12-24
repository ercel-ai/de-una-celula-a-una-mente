// ¿Juega el motor de la página igual que el del examen? Repite con el de la página las partidas
// que guardó medirg.cpp y las compara paso a paso.
//   node igualweb.mjs decide-grande.js examen.csv red.bin [cuantas]
// examen.csv: hecho con TRAZA=1; al lado tiene que estar examen.csv.mundos.json. red.bin: la red,
// tal como se escribió al examinar. cuantas: partidas que se repiten (6), de la red con 1.200
// futuros y de la mejor regla, regla:.6:8:256, contra la red con 400 futuros.
import fs from 'fs';
const [ficheroRed, ficheroExamen, red, cuantas = '6'] = process.argv.slice(2);
const REGLA = 'regla:.6:8:256'; // peso, cuántas cazadoras cuentan (hasta 6) y cuántas jugadas mira
const CAZADORAS = 6;
const VELOCIDAD = 3; // pasos de la presa por cada uno de ellas
const FUTUROS_CAZADORAS = 1200;
const FUTUROS_PRESA = 400;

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

// Lo que el motor deja a la vista. La memoria puede crecer: hay que pedirlo cada vez
const leeSuelo = (casillas) => new Uint8Array(motor.memory.buffer, motor.libre(), casillas);
// los sitios de las cazadoras, el de la presa y a quién le toca: 1, a ellas
const leeSituacion = () => new Int32Array(motor.memory.buffer, motor.sal(), CAZADORAS + 2);

// ¿Sale en la página el mismo primer mundo con la misma semilla?
function sorteaIgual(semilla, [ancho, alto, casillas]) {
  motor.inventa(semilla, ancho, alto, CAZADORAS, VELOCIDAD);
  const suelo = leeSuelo(ancho * alto);
  return [...casillas].every((casilla, i) => +casilla === suelo[i]);
}

function mueve(conRegla) {
  const ellas = leeSituacion()[CAZADORAS + 1] === 1;
  if (ellas && conRegla) {
    motor.regla(0.6, 256);
    return;
  }
  motor.empieza();
  motor.piensa(ellas ? FUTUROS_CAZADORAS : FUTUROS_PRESA);
  if (ellas) motor.mueveellas();
  else motor.muevepresa(-1);
}

// Repite una partida. pasos: [paso][cuerpo], las celdas de la traza. Devuelve el primer paso en que
// se separan, o -1 si es idéntica
function repite([ancho, alto, casillas], pasos, conRegla) {
  leeSuelo(ancho * alto).set([...casillas].map(Number));
  motor.mundo(ancho, alto, CAZADORAS, VELOCIDAD);
  const sitioDe = new Map(); // celda -> sitio, numerados como en el motor
  [...casillas].forEach((casilla, i) => {
    if (casilla === '1') sitioDe.set(i, sitioDe.size);
  });
  const guardada = pasos.map((celdas) => celdas.map((celda) => sitioDe.get(celda)));
  leeSituacion().set([...guardada[0], 0]);
  motor.pon(0);
  for (let i = 1; i < guardada.length; i++) {
    const antes = performance.now();
    mueve(conRegla);
    milisegundos += performance.now() - antes;
    jugadas++;
    const cuerpos = [...leeSituacion().slice(0, CAZADORAS + 1)];
    if (cuerpos.some((sitio, j) => sitio !== guardada[i][j])) return i;
  }
  return -1;
}

let milisegundos = 0;
let jugadas = 0;
let identicas = 0;
let distintas = 0;
let mundosIguales = 0;
cargaPesos();
const mundos = JSON.parse(fs.readFileSync(`${ficheroExamen}.mundos.json`, 'utf8'));
const filas = fs.readFileSync(ficheroExamen, 'utf8').trim().split('\n').slice(1);
for (const fila of filas) {
  const [semilla, mundo, , partida, cazadoras, presa, turnos, traza] = fila.split(',');
  const conRegla = cazadoras === REGLA;
  if (!conRegla && cazadoras !== `g:${red}:${FUTUROS_CAZADORAS}`) continue;
  if (presa !== `g:${red}:${FUTUROS_PRESA}`) continue;
  if (identicas + distintas >= +cuantas) break;
  if (mundo === '0') mundosIguales += sorteaIgual(+semilla, mundos[mundo]);
  const pasos = traza
    .trim()
    .split(' ')
    .map((paso) => paso.split('.').map(Number));
  const separadas = repite(mundos[mundo], pasos, conRegla);
  if (separadas < 0) identicas++;
  else distintas++;
  console.log(
    `${semilla} ${mundo} ${partida} ${conRegla ? 'regla' : 'red'} turnos ${turnos}`,
    separadas < 0
      ? `idéntica, ${pasos.length} pasos`
      : `se separan en el paso ${separadas} de ${pasos.length}`,
  );
}
console.log(
  `idénticas ${identicas} distintas ${distintas} | primer mundo sorteado igual: ${mundosIguales}`,
  `| ${(milisegundos / jugadas).toFixed(1)} ms por paso`,
);
