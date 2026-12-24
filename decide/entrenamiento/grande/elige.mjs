// Busca las dos salidas de la película: mundos dibujados por la propia página en los que la red
// caza a la presa en lo que dura la escena y la mejor regla, en dos minutos, no. La página enseña
// primero la partida de la regla, que va grabada aquí, y luego juega la de la red desde la misma
// salida.
//   node elige.mjs decide.js decide-grande.js [salida.json] [v] [h] [desde] [hasta]
// decide.js: el de la página; de ahí sale el generador de mundos. salida.json: si no se dice,
// peli.json. v y h: la semilla por la que se empieza a buscar con la pantalla de pie y con la
// tumbada (1). desde y hasta: lo que tiene que durar la caza, en pasos de la presa, cinco por
// segundo (85 y 125).
// Guarda { v: [...], h: [...] }: las casillas del mundo (c), la semilla de la salida (s), lo que
// tarda la red (t) y la partida de la regla (r): enteros de 16 bits en base64, primero los n sitios
// de la presa y luego los de las seis en cada momento.
import fs from 'fs';
const [
  ficheroPagina,
  ficheroRed,
  ficheroSalida = 'peli.json',
  primeraV = '1',
  primeraH = '1',
  desde = '85',
  hasta = '125',
] = process.argv.slice(2);
const CAZADORAS = 6;
const VELOCIDAD = 3; // pasos de la presa por cada uno de ellas
const FUTUROS_CAZADORAS = 1200;
const FUTUROS_PRESA = 400;
const REGLA = [0.6, 256]; // el peso y las jugadas que mira: regla:.6:8:256
const DOS_MINUTOS = 600; // pasos de la presa

// ---------- el generador de mundos de la página ----------
// Se recorta de decide.js, y el tamaño y la semilla pasan a ser parámetros
function generadorDeLaPagina() {
  const lineas = fs.readFileSync(ficheroPagina, 'utf8').split('\n');
  const empieza = (texto) => lineas.findIndex((linea) => linea.trim().startsWith(texto));
  const [primera, ultima] = [empieza('const VX = '), empieza('// ---------- tejido')];
  const codigo = lineas
    .slice(primera, ultima)
    .join('\n')
    .replace(/let W = 18,\s*A = 11,[^;]*;/, '')
    .replace(/const usa = [\s\S]*?(?=const azar = )/, '')
    .replace(/let s = Q\.get[^;]*;/, 'let s = SEM;');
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

// Dónde están las seis y la presa, y si les toca a ellas
function lee() {
  const sal = new Int32Array(motor.memory.buffer, motor.sal(), CAZADORAS + 2);
  return {
    ellas: [...sal.subarray(0, CAZADORAS)],
    presa: sal[CAZADORAS],
    lesToca: sal[CAZADORAS + 1] === 1,
  };
}

// Juega una partida desde la salida de esa semilla, con la red o con la regla. Devuelve si la
// cazan, los pasos que ha dado la presa y por dónde han ido; se corta a los 'tope' pasos
function juegaPartida(mundo, ancho, alto, semilla, conRegla, tope) {
  new Uint8Array(motor.memory.buffer, motor.libre(), ancho * alto).set(mundo.l);
  motor.mundo(ancho, alto, CAZADORAS, VELOCIDAD);
  motor.salida(semilla);
  motor.pon(0);
  const salida = lee();
  const [presa, ellas] = [[salida.presa], [salida.ellas]];
  let cazada = 0;
  while (presa.length <= tope && !cazada) {
    const { lesToca } = lee();
    if (lesToca && conRegla) cazada = motor.regla(...REGLA);
    else {
      motor.empieza();
      motor.piensa(lesToca ? FUTUROS_CAZADORAS : FUTUROS_PRESA);
      cazada = lesToca ? motor.mueveellas() : motor.muevepresa(-1);
    }
    const ahora = lee();
    if (lesToca) ellas.push(ahora.ellas);
    else presa.push(ahora.presa);
  }
  return { cazada, turnos: presa.length - 1, presa, ellas };
}

// ---------- buscar ----------
cargaPesos();
const elegidas = {};
for (const [forma, ancho, alto, primera] of [
  ['v', 18, 30, +primeraV],
  ['h', 30, 18, +primeraH],
]) {
  for (let semilla = primera; !elegidas[forma]; semilla++) {
    const mundo = generaMundo(ancho, alto, semilla * 7919);
    if (!mundo) continue;
    const juega = (...como) => juegaPartida(mundo, ancho, alto, semilla, ...como);
    const red = juega(false, +hasta);
    if (!red.cazada || red.turnos < +desde) continue;
    const regla = juega(true, DOS_MINUTOS);
    console.log(
      `${forma} ${semilla}: ${mundo.n} sitios; la red, en ${red.turnos} pasos;`,
      regla.cazada ? `la regla, en ${regla.turnos}` : 'la regla no la caza',
    );
    if (regla.cazada) continue;
    const enteros = Uint16Array.from([...regla.presa, ...regla.ellas.flat()]);
    elegidas[forma] = [
      {
        c: Array.from(mundo.l).join(''),
        s: semilla,
        t: red.turnos,
        n: regla.presa.length,
        r: Buffer.from(enteros.buffer).toString('base64'),
      },
    ];
  }
}
fs.writeFileSync(ficheroSalida, JSON.stringify(elegidas));
