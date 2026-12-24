// Dónde dice el anillo que la va a cazar y dónde la caza. Juega con el motor de la página, a la
// velocidad de la película, desde las salidas del examen.
//   node anillo.mjs SEMILLA MUNDO [cuántas partidas, 16] > salida.csv
// Cada salida se juega dos veces: contra la presa perfecta y contra la de la película, que mueve la
// misma red. Escribe una fila por cada jugada de la presa, con lo que se veía justo antes. Las
// columnas están en COLUMNAS, en resume.py.
import fs from 'node:fs';
const [semilla, mundo, cuantas = 16] = process.argv.slice(2).map(Number);
const WEB = new URL('../../../web/', import.meta.url);

const texto = (fichero) => fs.readFileSync(new URL(fichero, WEB), 'utf8');
const leeConstante = (fichero, nombre) => new Function(`${texto(fichero)};return ${nombre}`)();
const { fotos } = leeConstante('decide-pesos.js', 'RED_DECIDE');
const wasm = leeConstante('decide-motor.js', 'DECIDE_MOTOR');
const [, delMotor] = texto('decide.js').split(/^ *\/\/ -+ motor.*\n/m);
const crearMotor = new Function(`${delMotor};return crearMotor`)();

// El ritmo de la película, en milisegundos: la presa mueve en cada turno y ellas, a mitad del suyo
const TURNO = 200;
const MITAD = 0.45;
const ANTES_DE_EMPEZAR = 1500; // lo que piensa con el mundo delante, antes de la primera jugada
const TOPE = 300; // turnos: un minuto
const A_LA_VEZ = 90; // futuros largos, como en un ordenador; en un móvil son 34

// El reloj es simulado. Cada cosa cuesta lo que se midió en un servidor, antes de empezar, con otra
// semilla: así sale igual cada vez que se repite, en cualquier máquina.
const CUESTA = { futuro: 0.07, futuroLargo: 9, campo: 2, nadaQueHacer: 30 };
let reloj = 0;
const ahora = () => reloj;

/** El motor de la página, con el reloj simulado puesto en las llamadas que cuestan. */
const instancia = WebAssembly.instantiate;
async function conReloj(bytes) {
  const { instance } = await instancia(bytes);
  const motor = instance.exports;
  const cuesta = (nombre, cuanto) => (a, b) => {
    const antes = motor.simulaciones();
    const sale = motor[nombre](a, b);
    reloj += cuanto(motor.simulaciones() - antes);
    return sale;
  };
  return {
    instance: {
      exports: {
        ...motor,
        piensa: cuesta('piensa', (futuros) => Math.max(futuros, 1) * CUESTA.futuro),
        suenya: cuesta('suenya', () => CUESTA.futuroLargo),
        calculacampo: cuesta('calculacampo', () => CUESTA.campo),
      },
    },
  };
}

// El mundo, sus salidas y la presa perfecta salen del examen. Aquí no juega su red.
const fichero = fs.readFileSync(new URL('anillo.wasm', import.meta.url));
const examen = (await instancia(fichero)).instance.exports;
const memoria = (Tipo, donde, n) => new Tipo(examen.memory.buffer, donde, n);
memoria(Float32Array, examen.pesos(), examen.npesos()).fill(0);
examen.mundo(semilla, mundo);
if (!examen.empieza()) throw new Error('el mundo no cabe');
while (examen.paso());
const [W, H] = [examen.ancho(), examen.alto()];
const libre = memoria(Uint8Array, examen.libre(), W * H).slice();

/** Juega una partida y devuelve sus filas. */
async function juega(partida, quienHuye) {
  let pensado, movido; // lo último que ha contado el motor
  const motor = crearMotor((d) => (d.t === 'pensado' ? (pensado = d) : (movido = d)));
  reloj = 1000;
  await motor.recibe({
    t: 'inicio',
    wasm,
    fotos,
    semilla: semilla * 100 + mundo * 20 + partida,
    edad: fotos.length - 1,
    largos: A_LA_VEZ,
  });
  const minimo = examen.partida(partida, 0);
  const sitios = [...memoria(Int32Array, examen.sal(), 4)].map((celda) => examen.sitio(celda));
  let cazadoras = sitios.slice(0, 3);
  let presa = sitios[3];
  await motor.recibe({
    t: 'mundo',
    W,
    H,
    libre,
    h: cazadoras,
    p: presa,
    k: 0,
    tipo: 0,
    vivo: true,
    fut: 1200,
    gemela: false,
  });
  const empieza = reloj + ANTES_DE_EMPEZAR;
  const piensaHasta = (turno) => {
    while (reloj < empieza + turno * TURNO) {
      const queda = motor.turno(7, ahora);
      if (!queda) reloj += CUESTA.nadaQueHacer;
    }
  };

  const vistas = [];
  let turno = 0;
  let tipo = 0; // 0, mueve la presa y luego ellas; 1, mueven ellas; 2, la presa y ellas descansan
  let cazada = 0;
  while (!cazada && turno < TOPE) {
    piensaHasta(turno);
    // el anillo está al final del futuro que se dibuja más grueso, si ese acaba en caza
    const futuro = pensado.principal;
    const hayAnillo = futuro && futuro.fin && pensado.k >= turno - 1;
    vistas.push({
      turno,
      anillo: hayAnillo ? futuro.c[futuro.n * 4 + 3] : -1,
      paraCuando: hayAnillo ? futuro.k + futuro.n : -1,
      presa,
      prevista: (pensado.k + pensado.valor + 1.45).toFixed(2),
    });
    const va = quienHuye === 'perfecta' ? examen.perfecta(...cazadoras, presa, tipo) : -1;
    await motor.recibe({ t: 'presa', p: va });
    presa = movido.p;
    turno++;
    tipo = tipo === 0 ? 1 : 0;
    cazada = movido.fin;
    if (cazada || tipo !== 1) continue;
    piensaHasta(turno - 1 + MITAD);
    await motor.recibe({ t: 'ellas' });
    cazadoras = movido.h;
    tipo = 2;
    cazada = movido.fin;
  }

  const aCuanto = (sitio) => (cazada && sitio >= 0 ? examen.lejos(sitio, presa) : -1);
  return vistas.map((v) => [
    semilla,
    mundo,
    partida,
    quienHuye,
    minimo,
    cazada ? turno : 0,
    v.turno,
    v.anillo,
    v.paraCuando,
    aCuanto(v.anillo),
    aCuanto(v.presa),
    v.prevista,
  ]);
}

WebAssembly.instantiate = conReloj;
for (let partida = 0; partida < cuantas; partida++)
  for (const quienHuye of ['perfecta', 'pelicula'])
    for (const fila of await juega(partida, quienHuye)) console.log(fila.join());
