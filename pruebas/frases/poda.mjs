// Las frases del final de la obra y de su pantalla: qué números de «La que escribe» se pueden
// apagar. Salen de entrenamiento/poda/.
import { texto } from '../comun.mjs';
import { FORMAS, GENES } from './escribe.mjs';
import { CASO, DATOS, filas, json, media, suma } from './medidas.mjs';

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

const [sinLaNeurona, ...sinLaSuya] = json(`${DIR}/neurona.json`).map((red) => red.sin.entera);

export default [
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
