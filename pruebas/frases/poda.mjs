// Las frases del final de la obra y de sus dos pantallas: qué números de «La que escribe» se pueden
// apagar, y qué pasa al mover el 6.204. Salen de entrenamiento/poda/.
import { texto } from '../comun.mjs';
import { FORMAS, GENES } from './escribe.mjs';
import { AHORA, AJENO, CASO, DATOS, filas, json, media, noCuadra, suma } from './medidas.mjs';

const DIR = 'entrenamiento/poda';
const examen = json(`${DIR}/examen.json`);
export const [entera, sinSobrantes, sinUno] = ['entera', 'sin_sobrantes', 'sin_uno'].map(
  (red) => examen[`${red}_ercl`],
);
const azar = examen.al_azar;
const SIGUE_ESCRIBIENDO = +texto(`${DIR}/comun.py`).match(/SIGUE_ESCRIBIENDO = ([\d.]+)/)[1];
const LETRAS = 4;
const VECES = entera.de / LETRAS;

/** El parecido que queda al apagar cada número. La primera fila, la -1, es la red entera. */
const [, ...unoAUno] = filas(`${DIR}/uno-a-uno.csv.gz`).map(({ i, e, r, c, l }) => ({
  numero: i + 1,
  parecido: media([e, r, c, l]),
}));
export const peor = unoAUno.reduce((a, b) => (b.parecido < a.parecido ? b : a));
export const duelen = unoAUno.filter((x) => x.parecido < SIGUE_ESCRIBIENDO).length;
export const deErcel = unoAUno.length;
// los que se buscaron, y con ellos los genes de las demás formas y de las placas
export const buscados = texto(`${DIR}/sobran.txt`).trim().split('\n').length;
const DE_LA_PAGINA = 14080;
const CANALES = 16;
// los que la estropean solos y están también entre los que se pueden quitar a la vez
const lista = new Set(
  texto(`${DIR}/sobran.txt`)
    .trim()
    .split('\n')
    .map((n) => +n + 1),
);
const enLasDos = unoAUno
  .filter((x) => x.parecido < SIGUE_ESCRIBIENDO && lista.has(x.numero))
  .map((x) => x.numero);
export const deOtras = DE_LA_PAGINA - deErcel;

/** El umbral que más duele, en cada red. */
const frenos = json(`${DIR}/frenos.json`);
const enLaVuelta = (vuelta) => frenos.find((f) => f.que.endsWith(`en la vuelta ${vuelta}`));
const otrasDesdeCero = frenos.filter((f) => f.que.endsWith('desde cero') && f.blanco > f.de / 2);
const NACE = 8000;
const nace = enLaVuelta(NACE);
if (nace.neurona !== frenos[0].neurona) throw new Error('el freno de la vuelta 8.000 es otro');
const ANTES = 3000;
const antes = enLaVuelta(ANTES);
// los dibujos de cada letra con los que se apagaron los números de uno en uno
const sorteosUnoAUno = +texto(`${DIR}/LEEME.md`).match(/--veces (\d+) --semilla 7 --uno-a-uno/)[1];

// la de la página, con las letras de «ercel», y las repetidas, que no aprendieron las minúsculas
const neuronas = json(`${DIR}/neurona.json`);
const sinLaNeurona = neuronas.find((red) => red.letras === 'ercl').sin.entera;
const sinLaSuya = neuronas
  .filter((red) => red.que.endsWith('desde cero'))
  .map((red) => red.sin.entera);

// ---------- el 6.204, movido con el dedo: lo que midió la obra ----------
const { cuatro, todas } = json(`${DIR}/freno/obra.json`);
/** Con cada valor del número: las células encendidas, lo que la página llama grosor, y lo demás. */
const conCadaValor = ({ valores, letras }) => {
  const suyas = Object.values(letras);
  return valores.map((valor, k) => ({
    valor,
    celulas: media(suyas.map((letra) => letra.celulas[k])),
    grosor: media(suyas.map((letra) => letra.celulas[k] / letra.molde)),
    parecido: media(suyas.map((letra) => letra.parecido?.[k])),
    enBlanco: suma(suyas.map((letra) => letra.en_blanco[k])),
  }));
};
const deErcl = conCadaValor(cuatro);
const deTodas = conCadaValor(todas);
const EL_SUYO = -0.889;
const cuantas = ({ letras, veces }) => veces * Object.keys(letras).length;
// la luz media dentro de la forma, esté encendida o no, con los mismos 20 valores y otras siembras
const deLuz = json(`${DIR}/freno/luz.json`);
if (`${deLuz.valores}` !== `${cuatro.valores}`) throw new Error('la luz es de otros valores');
const luces = deLuz.valores.map((_, k) => media(Object.values(deLuz.letras).map((l) => l[k])));
// en cuántas formas quedan menos células cada vez que se sube el número, hasta que no queda ninguna
const adelgazan = Object.values(todas.letras).filter(({ celulas }) =>
  celulas.every((quedan, k) => !k || quedan < celulas[k - 1] || !celulas[k - 1]),
).length;
// entre los dos valores de los que dice la página que casi ninguna pasa de media luz
const [DESDE, HASTA] = [-0.4, -0.3];
const enCon = (cuanto) => deErcl.find(({ valor }) => valor === cuanto);
const masSeParecen = deErcl.reduce((a, b) => (b.parecido > a.parecido ? b : a));
const enMedio = deErcl.find(({ valor }) => valor > DESDE && valor < HASTA);

// ---------- los 128 umbrales, uno a uno ----------
const PARECERSE = 0.6; // por debajo, la letra deja de parecerse: el corte con el que se contó
const [ENGORDA, ADELGAZA] = [1.25, 0.9];
/** De cada umbral y cada cantidad que se le suma, la media de las cuatro letras. */
const movidos = [
  ...Map.groupBy(
    filas(`${DIR}/freno/umbrales.csv.gz`),
    (x) => `${x.tanda} ${x.numero} ${x.sumado}`,
  ),
].map(([, letras]) => ({
  tanda: letras[0].tanda,
  numero: letras[0].numero,
  grosor: media(letras.map((x) => x.grosor)),
  parecido: media(letras.map((x) => x.parecido)),
}));
const cuales = (si) => [...new Set(movidos.filter(si).map((x) => x.numero))].sort((a, b) => a - b);
const UMBRALES = cuales(() => true).length;
const barrido = ({ tanda, numero, parecido }) =>
  tanda === 'barrido' && numero !== peor.numero && parecido >= PARECERSE;
const engordan = cuales((x) => barrido(x) && x.grosor >= ENGORDA);
const tambienAdelgazan = cuales((x) => barrido(x) && x.grosor <= ADELGAZA).filter((n) =>
  engordan.includes(n),
);
const [seApaga, ...otrosQueSeApagan] = cuales((x) => x.tanda === 'un punto' && x.grosor === 0);
const soloEste = seApaga === peor.numero && !otrosQueSeApagan.length;

export default [
  // el 6.204, movido con el dedo
  ['# solo número engorda o adelgaza su letra.', [1], CASO],
  [
    'El # es el umbral de un freno: una neurona que le pone tope a la luz de su propia célula. Arrástralo.',
    [peor.numero],
  ],
  ['De sus # umbrales, subidos un punto, solo este la apaga entera.', [soloEste ? UMBRALES : NaN]],
  ['El # le pone tope a la luz de cada célula.', [peor.numero]],
  ['vale ${v2(v)}', [], AHORA],
  ['vale ${v2(-0.89)}', [], 'es lo que vale en la red, y así empieza el mando'],
  ['Su luz, ${v2(l)}${…}', [], AHORA],
  ['Cuando le toca, el freno le quita ${v2(E.h[q] * -E.peso)}', [], AHORA],
  ['Si vale ${v2(Q.u[k])} ${…}', [], DATOS],
  ['# pasa de media luz', [0], AHORA],
  ['# pasa de media luz', [0], CASO],
  ['sale con ${num(100 * GR[k])} de cada 100 células de su forma', [], DATOS],
  [
    'Cada luz de la curva es la media de # letras: donde más se parecen a su forma es donde lo dejó el entrenamiento.',
    [masSeParecen.valor === EL_SUYO ? cuantas(cuatro) : NaN],
  ],
  ['Solo se cambia el número #.', [peor.numero]],
  [
    'Cada letra nace de una célula, # veces por valor, y se mide a los # pasos.',
    [cuatro.veces, +texto(`${DIR}/freno/letra.mjs`).match(/PASOS = (\d+)/)[1]],
  ],
  ['Encendida es la célula que pasa de media luz, #.', [0.5], CASO],
  ['La luz es la media dentro de la forma, con # siembras más de cada letra.', [deLuz.veces]],
  ['El # vale | Grosor | Luz | Parecido | # encendida, de #', [peor.numero, 0, cuantas(cuatro)]],
  // el último valor es el cero, que no lleva signo
  ...deErcl
    .filter(({ valor }) => valor < 0)
    .map(({ valor, grosor, parecido, enBlanco }, k) => [
      `−#${valor === EL_SUYO ? ' el suyo' : ''} | # | # | # | #`,
      [-valor, grosor, luces[k], parecido, enBlanco],
    ]),
  ['# veces cada una.', [todas.veces]],
  ['En las # pasa lo mismo: al subir el número, la forma adelgaza.', [adelgazan]],
  ['El # vale | Grosor | Sin encenderse, de #', [peor.numero, cuantas(todas)]],
  ...deTodas
    .filter(({ valor }) => valor < 0)
    .map(({ valor, grosor, enBlanco }) => ['−# | # | #', [-valor, grosor, enBlanco]]),
  [
    'Cuando salta, se la resta, # por cada unidad que aprieta, y le cambia además los otros # números.',
    [-frenos[0].quita, CANALES - 1],
  ],
  [
    'Entre −# y −# el tope baja de la #: la silueta sigue ahí, tenue, pero casi # célula pasa de media luz.',
    [-DESDE, -HASTA, 0.5, noCuadra(0, 100 * enMedio.grosor)],
    `con el 6.204 a −0,35 pasan de media luz esas células, por cada 100 de la forma. A −0,40 son ${Math.round(100 * enCon(DESDE).grosor)} y a −0,30, ${Math.round(100 * enCon(HASTA).grosor)}: «casi ninguna» solo vale al final`,
  ],
  ['Movimos los # umbrales, uno a uno.', [UMBRALES]],
  // la cuenta sale, pero con la media de las cuatro letras: en casi todos, alguna es una mancha. Lo
  // cuenta freno/LEEME.md
  [
    'Otros # también engordan la letra un # % o más sin que deje de parecerse, y el # y el # también la adelgazan.',
    [engordan.length, 100 * (ENGORDA - 1), ...tambienAdelgazan],
  ],
  ['Subiéndolos un punto, solo el # la apaga entera.', [soloEste ? seApaga : NaN]],
  [
    'Que # solo número tumbe una red: «The Super Weight in Large Language Models», Apple, #.',
    [1, 2024],
    AJENO,
  ],
  [
    'Que # solo número tumbe una red entera se había contado en modelos de lenguaje: «The Super Weight in Large Language Models» (Apple, #, arXiv #).',
    [1, 2024, '2411.07191'],
    AJENO,
  ],
  [
    'Lo que añadimos es el porqué en este caso: qué neurona es, qué frena, en qué momento del entrenamiento apareció y que otras # redes, desde cero, inventaron la suya.',
    [otrasDesdeCero.length],
  ],

  // lo que puede perder y lo que no
  [
    'Quitando la neurona entera, con su freno, # se queda en blanco, pero escribe mal: el parecido es # y se reconocen # de #.',
    [sinLaNeurona.en_blanco, sinLaNeurona.parecido, sinLaNeurona.se_leen, sinLaNeurona.de],
  ],
  [
    'Las otras # redes, sin la suya, siguen escribiendo: # y #.',
    [sinLaSuya.length, ...sinLaSuya.map((x) => x.parecido)],
  ],
  [
    'Cuando se enciende le resta luz y le cambia los otros # números.',
    [CANALES - 1],
    'los canales de una célula, menos el de su luz',
  ],
  ['Sin # solo, este, no sale «ercel».', [1], CASO],
  ['Ahora # solo: el ${num(UNO + 1)}.', [1], DATOS],
  ['Ahora apágale # solo: el ${num(UNO + 1)}.', [1], DATOS],
  ['Sin # de los que usa, aún sale «ercel». Sin # solo, no.', [buscados, 1]],
  ['Sin él no sale # de las # letras', [sinUno.se_leen, LETRAS]],
  ['Apagamos, uno a uno, los # que usa para «ercel».', [deErcel]],
  ['Casi todos dan igual; # la estropean.', [duelen]],
  [
    'El # es el que le mantiene suelto el freno de la luz, y ese freno lo inventó ella.',
    [peor.numero],
  ],
  ['Otras # redes, entrenadas desde cero, inventaron el suyo.', [otrasDesdeCero.length]],
  ['Número ${num(nu(i))}${…} ${…}', [], DATOS],
  ['. Vale ${num(v, 3)}', [], DATOS],
  ['Sin él, el parecido baja de ${v2(Q.base)} a ${v2(q)}', [], DATOS],
  [
    'Sin esos #, sus # letras se reconocen # de # veces.',
    [buscados, LETRAS, sinSobrantes.se_leen, sinSobrantes.de],
  ],
  [
    'Apagando # al azar de los que usa, no escribe en # de # pruebas.',
    [suma(azar.por_partes), azar.escriben, azar.sorteos],
  ],
  ['Apagar un número es ponerlo a #.', [0], CASO],
  [
    'Cada letra nace de una célula y se mide a los # pasos, # veces, con sorteos distintos de los que sirvieron para elegir.',
    [100, VECES],
  ],
  [
    '«e», «r», «c» y «l» | Parecido medio | La peor letra | Se reconocen, de # | En blanco',
    [entera.de],
  ],
  ['Con todos | # | # | # | #', [entera.parecido, entera.peor, entera.se_leen, entera.en_blanco]],
  [
    'Sin # | # | # | # | #',
    [
      buscados,
      sinSobrantes.parecido,
      sinSobrantes.peor,
      sinSobrantes.se_leen,
      sinSobrantes.en_blanco,
    ],
  ],
  [
    'Sin el # | # | # | # | #',
    [peor.numero, sinUno.parecido, sinUno.peor, sinUno.se_leen, sinUno.en_blanco],
  ],
  [
    'Para «ercel» usa # de sus # números; los otros # son de otras letras, de signos y del símbolo.',
    [deErcel, DE_LA_PAGINA, deOtras],
  ],
  [
    'Los # los buscamos quitándolos por tandas y quedándonos con la tanda si las # letras seguían saliendo.',
    [buscados, LETRAS],
  ],
  [
    'Apagando la misma cantidad al azar, # sorteos, el parecido se queda en #: # escribe.',
    [azar.sorteos, azar.parecido, azar.escriben],
  ],
  ['Con las # formas', [FORMAS]],
  ['Con todos, se reconocen # de #.', [examen.entera_36.se_leen, examen.entera_36.de]],
  [
    'Sin el #, # se quedan en blanco y en las otras # queda alguna célula suelta.',
    [peor.numero, examen.sin_uno_36.en_blanco, examen.sin_uno_36.de - examen.sin_uno_36.en_blanco],
  ],
  [
    'Antes de medir escribimos que solo diríamos «sin este número no escribe nada» si pasaba en # de cada 100.',
    [+texto(`${DIR}/ANTES_DE_MEDIR.md`).match(/en (\d+) de cada 100 no queda/)[1]],
  ],
  [
    'Pasó en #, así que no lo decimos.',
    [(100 * examen.sin_uno_36.en_blanco) / examen.sin_uno_36.de],
  ],
  [
    'Decimos que sin él no sale «ercel», que son # de #; eso lo acotamos después de ver el resultado.',
    [sinUno.en_blanco, sinUno.de],
  ],
  ['Ese número es el umbral de una de sus # neuronas.', [GENES]],
  [
    'Se fue haciendo poco a poco: en la vuelta #, cuando aún escribía mal (#), quitarlo casi no cambiaba nada (#); en la # ya salían en blanco # de #.',
    [ANTES, antes.entera, antes.sin_el_de_la_pagina, NACE, nace.blanco, nace.de],
  ],
  ['Esto y las otras # redes se midieron con E, R, C y L mayúsculas.', [otrasDesdeCero.length]],
  [
    '«Estropear» es dejar el parecido por debajo de #; ahí se apagaron uno a uno, con # sorteos por letra.',
    [SIGUE_ESCRIBIENDO, sorteosUnoAUno],
  ],
  [
    '# de esos #, el # y el #, están también entre los #.',
    [enLasDos.length, duelen, ...enLasDos, buscados],
  ],
  [
    'Son de una misma neurona: quitar # solo la estropea; con los # fuera a la vez, y los demás, sigue escribiendo.',
    [1, enLasDos.length],
  ],
  ['parecido #', [entera.parecido]],
  ['parecido #', [sinSobrantes.parecido]],
];
