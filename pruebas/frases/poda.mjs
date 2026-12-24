// Las frases del final de la obra y de su pantalla: qué números de «La que escribe» se pueden
// apagar. Salen de entrenamiento/poda/.
import { texto } from '../comun.mjs';
import { FORMAS, GENES } from './escribe.mjs';
import { CASO, DATOS, filas, json, media } from './medidas.mjs';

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
export const deOtras = DE_LA_PAGINA - deErcel;
export const sobran = buscados + deOtras;

/** El umbral que más duele, en cada red. */
const frenos = json(`${DIR}/frenos.json`);
const enLaVuelta = (vuelta) => frenos.find((f) => f.que.endsWith(`en la vuelta ${vuelta}`));
const otrasDesdeCero = frenos.filter((f) => f.que.endsWith('desde cero') && f.blanco > f.de / 2);
const NACE = 8000;
const nace = enLaVuelta(NACE);
if (nace.neurona !== frenos[0].neurona) throw new Error('el freno de la vuelta 8.000 es otro');
const ANTES = 3000;
const antes = enLaVuelta(ANTES);
if (antes.blanco || antes.sin_el < 0.85 * antes.entera)
  throw new Error('en la vuelta 3.000 ya le hace falta alguno');

const { entera: sinLaNeurona } = json(`${DIR}/neurona.json`)[0].sin;

export default [
  [
    'Quitando la neurona entera, con su freno, vuelve a escribir, aunque peor: se reconocen # de #.',
    [sinLaNeurona.se_leen, sinLaNeurona.de],
  ],
  ['Sin # solo, este, no escribe nada.', [1], CASO],
  ['${…} # solo: el ${num(UNO + 1)}.', [1], DATOS],
  ['Sin # de sus números aún escribe. Sin # solo, nada.', [sobran, 1]],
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
    'Sin los #, sus # letras se reconocen # de # veces.',
    [sobran, LETRAS, sinSobrantes.se_leen, sinSobrantes.de],
  ],
  ['# son de otras letras y del símbolo.', [deOtras]],
  ['Apagando otros tantos al azar, no escribe en # de # pruebas.', [azar.escriben, azar.sorteos]],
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
      sobran,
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
  ['De los #, # son de otras letras y del símbolo, y no los usa.', [sobran, deOtras]],
  [
    'Los otros # los buscamos quitándolos por tandas y quedándonos con la tanda si las # letras seguían saliendo.',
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
    'Antes de medir escribimos que diríamos «nada» de las # si pasaba en # de cada 100.',
    [FORMAS, +texto(`${DIR}/ANTES_DE_MEDIR.md`).match(/en (\d+) de cada 100 no queda/)[1]],
  ],
  [
    'Pasó en #, así que solo lo decimos de «ercel».',
    [(100 * examen.sin_uno_36.en_blanco) / examen.sin_uno_36.de],
  ],
  ['Ese número es el umbral de una de sus # neuronas.', [GENES]],
  [
    'No estaba al empezar: en la vuelta # podía perder cualquiera de sus umbrales; en la #, sin este ya salían en blanco # de #.',
    [ANTES, NACE, nace.blanco, nace.de],
  ],
  ['parecido #', [entera.parecido]],
  ['parecido #', [sinSobrantes.parecido]],
];
