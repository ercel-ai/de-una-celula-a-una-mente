// De lo que da el examen a lo que lee la página: terreno.json, que sale de final.json.gz (el
// examen, examen.mjs), carrera.json y carrera-antes.json (las carreras de la película, repite.mjs)
// y textos.json.
//   node datos_terreno.mjs [salida.json]      si no se dice, terreno.json, aquí
// Antes de escribir nada comprueba que la red y la fórmula del examen, las de la carrera y las de
// la página son las mismas, número a número, y que las medidas son las que estaban escritas.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import zlib from 'node:zlib';
import { CLASES, abre, busca, leeNumeros, leeQuien } from './examen.mjs';
import { desempaca, formula, huella, redes } from './pagina.mjs';

const aqui = (archivo) => fileURLToPath(new URL(archivo, import.meta.url));
const lee = (archivo) => JSON.parse(fs.readFileSync(aqui(archivo), 'utf8'));

const PESOS = 8690; // los que usa el motor: los demás de un .bin son del crítico
const MINUTOS = 184; // lo que practicó de más esta red, en cuatro núcleos: ver ../LEEME.md
const SEMILLA = 20261224; // del examen: ver ORDEN.txt
const CARRERAS = { cuantas: 384, desde: 300000 }; // ver ORDEN-carrera.txt
const LAS_DE_ANTES = { cuantas: 192, desde: 5000 }; // con la salida que hubo hasta la versión 35
const PRISA = 1.9; // los metros por segundo que se le piden a la red en el suelo roto
const META = 6; // metros
const PRINCIPAL = 0.6; // la dureza de las dos preguntas

const examen = JSON.parse(zlib.gunzipSync(fs.readFileSync(aqui('final.json.gz'))));
const medida = lee('carrera.json');
const medidaDeAntes = lee('carrera-antes.json');
const textos = lee('textos.json');

// Cómo se llama en el examen cada uno de los cinco que salen en la página
const EXAMINADOS = {
  red: 'red:ex_red.bin:.05:1.9',
  regla: 'regla:ex_regla.txt',
  ayer: 'red:pub.bin:.15:1',
  muda: 'muda:ex_red.bin:.05:1.9',
  vieja: 'antes',
};
const NOMBRES = {
  bloques: 'Bloques',
  grietas: 'Grietas',
  piedras: 'Piedras',
  roto: 'Todo a la vez',
};
const clases = Object.keys(NOMBRES);
const PATAS = ['0', '1', '2', '3']; // las que se les sueltan. Con 3, hasta quedarse en tres
const durezas = Object.keys(examen[EXAMINADOS.red]['0'].roto)
  .map(Number)
  .sort((a, b) => a - b);

/** Los casos de una casilla. */
function casilla(quien, patas, clase, dureza) {
  const casos = examen[EXAMINADOS[quien]]?.[patas]?.[clase]?.[dureza];
  if (!casos?.length) throw new Error(`falta ${[quien, patas, clase, dureza].join(' ')}`);
  return casos;
}
const cruzan = (casos) => casos.reduce((suma, { cruza }) => suma + cruza, 0);
const llegan = (casos) => casos.filter(({ x }) => x >= META).length;

// ---------- quién gana ----------
/** La prueba de los signos, a dos colas: solo cuentan los cuerpos en los que cruza una sola. */
function signos(unos, otros) {
  let [sola, solaOtra] = [0, 0];
  unos.forEach((caso, i) => {
    if (caso.sem !== otros[i].sem) throw new Error('no son los mismos cuerpos');
    if (caso.cruza && !otros[i].cruza) sola++;
    if (otros[i].cruza && !caso.cruza) solaOtra++;
  });
  const n = sola + solaOtra;
  let [combinaciones, suma] = [1, 1];
  for (let i = 0; i < Math.min(sola, solaOtra); i++) {
    combinaciones *= (n - i) / (i + 1);
    suma += combinaciones;
  }
  return { sola, solaOtra, p: n ? Math.min(1, suma * Math.pow(0.5, n - 1)) : 1 };
}

/**
 * La red contra la fórmula en unas casillas, cuerpo a cuerpo. Gana quien cruce al menos 'por' veces
 * más, si además la casualidad da esa diferencia menos de cinco veces de cada cien. si: con qué
 * cuerpos se cuenta.
 */
function duelo(patas, enClases, dureza, por, si = () => true) {
  const junta = (quien) =>
    enClases.flatMap((clase) => casilla(quien, patas, clase, dureza)).filter(si);
  const [red, regla] = [junta('red'), junta('regla')];
  const prueba = signos(red, regla);
  const [cruzaRed, cruzaRegla] = [cruzan(red), cruzan(regla)];
  const gana = Math.abs(cruzaRed - cruzaRegla) >= por && prueba.p < 0.05;
  return {
    de: red.length,
    red: cruzaRed,
    regla: cruzaRegla,
    llegaRed: llegan(red),
    llegaRegla: llegan(regla),
    ...prueba,
    quien: !gana ? 'empate' : cruzaRed > cruzaRegla ? 'red' : 'regla',
  };
}

// las dos preguntas que se escribieron antes de medir: ver ../ANTES_DE_MEDIR.md
const uno = duelo('0', ['roto'], PRINCIPAL, 20);
const DE_LA_SEGUNDA = ['3', ['bloques', 'piedras'], PRINCIPAL];
const dos = duelo(...DE_LA_SEGUNDA, 40);
// la segunda, según si las tres patas que quedan rodean el cuerpo o están todas a un lado
const rodean = duelo(...DE_LA_SEGUNDA, 0, ({ hueco }) => hueco < 180);
const lado = duelo(...DE_LA_SEGUNDA, 0, ({ hueco }) => hueco >= 180);
// y las ochenta casillas, una a una
const casillas = { red: 0, regla: 0, empate: 0 };
for (const clase of clases)
  for (const dureza of durezas)
    for (const patas of PATAS) casillas[duelo(patas, [clase], dureza, 20).quien]++;
const llano = PATAS.map((patas) =>
  ['red', 'regla', 'ayer'].map((quien) => cruzan(casilla(quien, patas, 'llano', 0))),
);

// ---------- la carrera de la película ----------
/** Cuántas llega cada una. Si ella no se pone de pie a tiempo no hay carrera: no llega ninguna. */
function recuento({ carreras, desde, red, regla }) {
  const cuantas = (si) => carreras.filter(si).length;
  return {
    n: carreras.length,
    ella: cuantas(({ ella }) => ella),
    otra: cuantas(({ otra }) => otra),
    solaElla: cuantas(({ ella, otra }) => ella && !otra),
    solaOtra: cuantas(({ ella, otra }) => otra && !ella),
    sin: cuantas(({ no }) => no),
    desde,
    huellas: { red, regla },
  };
}
const carrera = recuento(medida);
const antes = recuento(medidaDeAntes);

// ---------- ¿son las de la página? ----------
{
  const { rota } = redes();
  const enLaPagina = { red: huella(desempaca(rota)), regla: huella(new Float32Array(formula())) };
  const { red, azar, prisa } = leeQuien(EXAMINADOS.red);
  const pesos = new Float32Array(new Uint8Array(fs.readFileSync(red)).buffer, 0, PESOS);
  const numeros = new Float32Array(leeNumeros(busca('ex_regla.txt')));
  const primeros = casilla('red', '0', 'bloques', PRINCIPAL);
  const primera = Math.min(...primeros.map(({ sem }) => sem));
  const comprueba = [
    ['la red del examen no es la de la página', huella(pesos.slice()) === enLaPagina.red],
    ['la fórmula del examen no es la de la página', huella(numeros) === enLaPagina.regla],
    ['el azar no es el de la página', azar === rota.r],
    ['la prisa no es la de la página', prisa === PRISA],
    ...[
      [medida, CARRERAS],
      [medidaDeAntes, LAS_DE_ANTES],
    ].flatMap(([una, { cuantas, desde }]) => [
      ['la red de la carrera no es la de la página', una.red === enLaPagina.red],
      ['la fórmula de la carrera no es la de la página', una.regla === enLaPagina.regla],
      ['el azar de la carrera no es el de la página', una.azar === rota.r],
      ['la prisa de la carrera no es la de la página', una.prisa === PRISA],
      [
        `la carrera no es la escrita: ${cuantas} desde la ${desde}`,
        una.desde === desde && una.carreras.length === cuantas,
      ],
    ]),
    [
      'el examen no es el escrito: 192 con la semilla 20261224',
      primeros.length === 192 && primera === (SEMILLA + 1000 + 600000) * 4,
    ],
  ];
  const mal = comprueba.filter(([, bien]) => !bien);
  if (mal.length) {
    console.error(mal.map(([que]) => que).join('\n'));
    process.exit(1);
  }
}

// ---------- los textos, con sus cifras puestas ----------
const casos = casilla('red', '0', 'roto', durezas[0]).length;
const CIFRAS = {
  ...{ uno, dos, rodean, lado, casos, casillas, carrera, antes },
  total: clases.length * durezas.length * PATAS.length,
};
/** Cambia cada {carrera.ella} por su cifra. */
function llena(texto) {
  if (Array.isArray(texto)) return texto.map(llena);
  if (typeof texto !== 'string') return texto;
  return texto.replace(/\{([\w.]+)\}/g, (_, camino) => {
    const cifra = camino.split('.').reduce((donde, parte) => donde?.[parte], CIFRAS);
    if (cifra == null) throw new Error(`texto sin dato: ${camino}`);
    return cifra;
  });
}
textos.coste = { minutos: MINUTOS, nucleos: 4, numeros: PESOS, kb: 17, nota: textos.costenota };
delete textos.costenota;
for (const cual in textos) if (cual !== 'coste') textos[cual] = llena(textos[cual]);

// ---------- los cuerpos, uno a uno, y los perfiles del suelo ----------
const dosSignos = (valor) =>
  Math.max(0, Math.min(1295, Math.round(valor)))
    .toString(36)
    .padStart(2, '0');
/**
 * Cada cuerpo en dos signos: lo que avanza, de cinco en cinco centímetros y hacia abajo. Si no cruza
 * o no se tuvo de pie, por debajo de 648. Si cruza o no, lo dice el examen: los que llegan nunca se
 * quedan por debajo de los seis metros al redondear.
 */
const enSignos = (casosDeUna) =>
  casosDeUna
    .map(({ x, pie, cruza }) => {
      const pasos = Math.min(647, Math.floor(x / 0.05 + 1e-9));
      const bien = x >= META ? cruza : pie >= 0.8;
      return dosSignos(Math.max(pasos, x >= META ? META / 0.05 : 0) + (bien ? 648 : 0));
    })
    .join('');

const motor = await abre();
const lados = motor.lados();
/** El corte de un suelo por el centro: un centímetro es uno; el llano, 648. */
function perfil(clase, dureza) {
  motor.pinta(CLASES.indexOf(clase), dureza, 7);
  motor.alisa(0, 0, 0.7, 1.2);
  const alturas = new Float32Array(motor.memory.buffer, motor.lienzo(), lados * lados);
  const fila = alturas.subarray((lados / 2) * lados, (lados / 2 + 1) * lados);
  return [...fila.keys()].map((i) => dosSignos(648 + 100 * fila[(i + lados / 2) % lados])).join('');
}

const datos = {
  ...textos,
  cien: [carrera.ella, carrera.otra].map((llega) => Math.round((100 * llega) / carrera.n)),
  ...{ carrera, uno, dos, rodean, lado, llano, casillas, casos },
  ...{ meta: META, principal: PRINCIPAL, durezas },
  clases: clases.map((clase) => ({
    id: clase,
    nombre: NOMBRES[clase],
    u: durezas.map((dureza) =>
      PATAS.map((patas) => ({
        red: enSignos(casilla('red', patas, clase, dureza)),
        regla: enSignos(casilla('regla', patas, clase, dureza)),
        ayer: enSignos(casilla('ayer', patas, clase, dureza)),
        n: {
          vieja: cruzan(casilla('vieja', patas, clase, dureza)),
          muda: cruzan(casilla('muda', patas, clase, dureza)),
        },
      })),
    ),
    perfil: durezas.map((dureza) => perfil(clase, dureza)),
  })),
};
const salida = process.argv[2] ?? aqui('terreno.json');
fs.writeFileSync(salida, JSON.stringify(datos));
console.log(JSON.stringify({ uno, dos, rodean, lado, carrera, llano, casillas }, null, 1));
