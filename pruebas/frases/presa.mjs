// Las frases de la presa entrenada aparte: la pantalla «Entrenamos a una presa solo para escapar de
// la red» y lo que se dice de ella en la de al lado. Se cuentan desde las partidas, una a una.
import fs from 'node:fs';
import { GRANDE, ruta, texto } from '../comun.mjs';
import { AHORA, AJENO, CASO, DATOS, DISENO, filas, redondea, signos } from './medidas.mjs';

const DIR = 'decide/entrenamiento/grande';
export const TURNOS = { minuto: 300, limite: 600 }; // cinco por segundo
/** Las partidas de los ficheros que empiezan así: de cada pareja, los turnos de cada salida. */
function partidasDe(carpeta, empieza) {
  const parejas = new Map();
  for (const f of fs
    .readdirSync(ruta(carpeta))
    .filter((f) => f.startsWith(empieza) && f.endsWith('.csv')))
    for (const { semilla, mundo, partida, cazadoras, presa, turnos } of filas(`${carpeta}/${f}`)) {
      const pareja = `${cazadoras} ${presa}`;
      if (!parejas.has(pareja)) parejas.set(pareja, new Map());
      parejas.get(pareja).set(`${semilla} ${mundo} ${partida}`, turnos);
    }
  return parejas;
}
// la red y la regla, contra la presa de siempre, la que practicó contra la red y la que practicó
// contra la regla
const examen = new Map([
  ...partidasDe(`${DIR}/medidas`, 'x-'),
  ...partidasDe(`${DIR}/presa/medidas`, 'p-'),
]);
const [LA_RED, LA_REGLA] = [
  ['g:final-pagina.bin:1200', GRANDE.red],
  ['regla:.6:8:256', GRANDE.regla],
];
/** Los turnos de cada salida, con la presa de siempre y con las otras dos. */
const contra = (partidas, cazadoras, siempre) => ({
  siempre: partidas.get(siempre),
  deLaRed: partidas.get(`${cazadoras} g:presa-red.bin:400`),
  deLaRegla: partidas.get(`${cazadoras} g:presa-regla.bin:400`),
});
export const [red, regla] = [LA_RED, LA_REGLA].map(([cazadoras, enElDeSiempre]) =>
  contra(examen, cazadoras, `${enElDeSiempre} g:r/qg.bin:400`),
);
// lo mismo en las salidas de después. Allí la red de siempre ya tiene el nombre de ahora
const lasDeDespues = partidasDe(`${DIR}/presa/medidas/otras-salidas`, '');
const [redDespues, reglaDespues] = [LA_RED, LA_REGLA].map(([cazadoras]) =>
  contra(lasDeDespues, cazadoras, `${cazadoras} g:final-pagina.bin:400`),
);
export const salidas = [...red.siempre.keys()]; // por el orden del examen
export const SALIDAS = salidas.length;
export const cazada = (turnos, limite = TURNOS.limite) => turnos > 0 && turnos <= limite;
export const caza = (m, limite) => [...m.values()].filter((t) => cazada(t, limite)).length;
export const [caen, caenRegla] = [red, regla].map((quien) => ({
  siempre: caza(quien.siempre),
  deLaRed: caza(quien.deLaRed),
  deLaRegla: caza(quien.deLaRegla),
}));
/** En las mismas salidas: cuántas caza solo una, cuántas solo la otra, y si puede ser azar. */
const compara = (una, otra) => {
  const solo = (a, b) => [...a.keys()].filter((s) => cazada(a.get(s)) && !cazada(b.get(s))).length;
  const [a, b] = [solo(una, otra), solo(otra, una)];
  return { una: a, otra: b, azar: signos(a, b) > 0.01 }; // el tope que se escribió antes
};
const yaNo = compara(red.siempre, red.deLaRed);
const suyas = compara(red.deLaRed, regla.deLaRegla);
/** Lo que contesta un examen a las cuatro comparaciones que cuenta la página. */
const respuestas = (red, regla) =>
  [
    [red.siempre, red.deLaRed],
    [regla.siempre, regla.deLaRegla],
    [red.deLaRed, regla.deLaRegla],
    [red.deLaRed, regla.deLaRed],
  ].map(([a, b]) => {
    const { una, otra, azar } = compara(a, b);
    return `caza más la ${una > otra ? 'primera' : 'segunda'}${azar ? ', y puede ser azar' : ''}`;
  });
const saleLoMismo = `${respuestas(red, regla)}` === `${respuestas(redDespues, reglaDespues)}`;
/** Las cifras de una frase que dice que algo puede ser azar, o que no, si es verdad. */
const si = (cierto, cifras) => (cierto ? cifras : cifras.map(() => NaN));

// ---------- cómo es el examen ----------
const [, ANCHO, ALTO, K, VEL] = texto(`${DIR}/presa/registros/examen.txt`)
  .match(/^(\d+)x(\d+) sitios \d+ K (\d) vel (\d)/m)
  .map(Number);
const mundos = new Set(salidas.map((s) => s.replace(/ \d+$/, ''))).size;
const MINUTOS = TURNOS.limite / TURNOS.minuto;
const futuros = +LA_RED[0].split(':')[2];
const jugadas = +LA_REGLA[0].split(':')[3];
const deLaPresa = 400; // los de g:presa-red.bin:400

// ---------- la práctica ----------
const criterio = texto(`${DIR}/presa/criterio.txt`);
const [enPartidas, conFuturos, conJugadas] = criterio
  .match(/el (\d+) % de las partidas .* \((\d+) futuros en vez de [\d.]+; (\d+) jugadas en vez/)
  .slice(1)
  .map(Number);
const parte = conFuturos / futuros === conJugadas / jugadas ? conFuturos / futuros : NaN;
/** Lo último que apunta un registro: el minuto, las partidas y los miles de jugadas. */
const acaba = (f) =>
  texto(`${DIR}/presa/registros/${f}.log`)
    .trim()
    .split('\n')
    .at(-1)
    .match(/^([\d.]+)m paso \d+ part (\d+) jug (\d+)k/)
    .slice(1)
    .map(Number);
/** En cuántas partidas de cada diez pensaban menos las cazadoras, y cuánto. */
export const RECETA = [enPartidas / 10, 10, parte];
const [[minutosN, partidasN, milesN], [minutosR, partidasR, milesR]] = ['N', 'R'].map(acaba);
const enDecenas = [minutosN, minutosR].map((m) => redondea(m, 10));
const primeros = ['N', 'R'].map((f) => acaba(`primera/${f}`)[0]);

export default [
  // la pantalla de al lado
  [
    'En # minutos se le escapan # de #; # si la presa se entrena aparte, solo contra la red.',
    [MINUTOS, SALIDAS - caen.siempre, SALIDAS, SALIDAS - caen.deLaRed],
  ],

  // el título y el pie
  [
    'A la presa de siempre la mueve la misma red que la persigue: de # partidas, la caza en #. A la nueva, en #.',
    [SALIDAS, caen.siempre, caen.deLaRed],
  ],
  [
    'Otra se entrenó contra nuestra mejor regla escrita a mano, que baja de # a #.',
    [caenRegla.siempre, caenRegla.deLaRegla],
  ],
  ['La red cazaba # de #; a esta presa, #.', [caen.siempre, SALIDAS, caen.deLaRed]],
  [
    'Otra practicó contra nuestra mejor regla, que baja de # a #. Toca una luz.',
    [caenRegla.siempre, caenRegla.deLaRegla],
  ],
  ['En azul, cazada antes de # minutos. Toca una y la verás.', [MINUTOS]],

  // las cifras de encima de cada montón
  ['Caza # de #', [caenRegla.siempre, SALIDAS]],
  ['Caza # de #; antes, #', [caen.deLaRed, SALIDAS, caen.siempre]],
  ['Caza # de #; antes, #', [caenRegla.deLaRegla, SALIDAS, caenRegla.siempre]],

  // «Todos los números»
  [
    'Las mismas # salidas que en la pantalla anterior: # mundos de # por # casillas, # cazadoras y # minutos. Solo cambia la presa.',
    [SALIDAS, mundos, ANCHO, ALTO, K, MINUTOS],
  ],
  ['Para ellas, el criterio se escribió antes de medir y el examen se pasó # sola vez.', [1], CASO],
  ['Cazadas, de #', [SALIDAS]],
  ['La red, en # minuto', [1], CASO],
  ['La regla, en # minuto', [1], CASO],
  [
    'Las # presas aprendieron: la red caza a la suya en # partidas menos y la regla, en # menos.',
    si(!yaNo.azar && !compara(regla.siempre, regla.deLaRegla).azar, [
      2,
      caen.siempre - caen.deLaRed,
      caenRegla.siempre - caenRegla.deLaRegla,
    ]),
  ],
  [
    'Cada una contra la presa que la estudió, la red sigue por delante: en # partidas solo caza la red y en #, solo la regla.',
    si(!suyas.azar, [suyas.una, suyas.otra]),
  ],
  // la regla que se había escrito: menos de una vez de cada cien por casualidad
  [
    'Contra una misma presa, depende de cuál: con la que practicó contra la regla gana la red, # a #; con la que practicó contra la red, # a #, por delante, pero empatan por la regla que habíamos escrito.',
    si(!compara(red.deLaRegla, regla.deLaRegla).azar && compara(red.deLaRed, regla.deLaRed).azar, [
      caen.deLaRegla,
      caenRegla.deLaRegla,
      caen.deLaRed,
      caenRegla.deLaRed,
    ]),
  ],
  [
    'Se repitió después con # salidas nuevas y salió lo mismo: # a #.',
    si(saleLoMismo, [
      redDespues.deLaRed.size,
      caza(redDespues.deLaRed),
      caza(reglaDespues.deLaRed),
    ]),
  ],
  ['Allí la red cazó # a la de siempre.', [caza(redDespues.siempre)]],
  [
    'La que practicó contra la regla no se le escapa a la red más que la de siempre: # y #.',
    si(compara(red.siempre, red.deLaRegla).azar, [caen.deLaRegla, caen.siempre]),
  ],
  [
    'La que practicó contra la red quizá se le escape más a la regla, # en vez de #, pero también puede ser azar.',
    si(compara(regla.siempre, regla.deLaRed).azar, [caenRegla.deLaRed, caenRegla.siempre]),
  ],
  [
    'Las # empezaron siendo la presa de siempre y practicaron con la misma receta: # de jugadas cada una, contando las de las cazadoras; # de cada # son de la presa.',
    // la presa da VEL pasos por cada uno de ellas
    [2, milesN === milesR ? 1000 * milesN : NaN, VEL, VEL + 1],
  ],
  [
    'Son unas # partidas contra la red y unas # contra la regla, en mundos al azar.',
    [partidasN, partidasR],
  ],
  [
    'En # de cada # partidas pensaban #, para que diera tiempo a jugar más; en el resto, lo mismo que en el examen.',
    RECETA,
  ],
  [
    'Una tardó hora y #; la otra, # minutos más.',
    [enDecenas[0] / 60 - 1, enDecenas[1] - enDecenas[0]],
    'en decenas de minutos: fueron 90,9 y 100,1',
  ],
  ['Fueron a la vez, en # núcleos.', [4], 'las lanza el mismo guion, con cuatro hilos cada una'],
  ['En el examen, las presas imaginan # futuros por paso, como la de siempre.', [deLaPresa]],
  [
    'Un primer intento de las # se paró a los # minutos: no se escapaban más que la de siempre.',
    [primeros.length, primeros.every((m) => Math.round(m) === 20) ? 20 : NaN],
  ],
  ['Se cambió la forma de practicar, igual para las #, y se empezó de nuevo.', [2], CASO],
  [
    'No son presas perfectas: hay # solo entrenamiento de cada una y puede que con más práctica se escapen más.',
    [1],
    CASO,
  ],
  [
    'Las # están aquí enteras, tal como se jugaron en el examen: tocando una luz se ve la suya.',
    [red.siempre.size + red.deLaRed.size + regla.siempre.size + regla.deLaRegla.size],
  ],
  [
    'El botón enseña, por orden, las # que la red cazaba con la presa de siempre y con la nueva ya no.',
    [yaNo.una],
  ],
  [
    'Entrenar a un rival solo contra una red que no cambia, para buscarle el punto flaco: Gleave y otros, «Adversarial Policies: Attacking Deep Reinforcement Learning» (ICLR, #).',
    [2020],
    AJENO,
  ],
  [
    'Contra programas de go: Wang, Gleave y otros, «Adversarial Policies Beat Superhuman Go AIs» (ICML, #).',
    [2023],
    AJENO,
  ],

  // lo que sale al tocar una luz: frases.test.mjs compara las 960 con el examen
  ['cazada en ${Math.floor(t / 5)} s', [], DATOS],
  ['Con la ${q}, cazada en ${j.s} s.', [], DATOS],
  ['A la ${q} se le escapa.', [], DATOS],
  ['Partida ${st.V.p + 1} de ${N}', [], AHORA],
  ['${p}: la misma salida con las # presas. ${…}', [2], AHORA],
  ['Cuando acaba con #, empieza con la otra.', [1], DISENO],
  ['${p}, # de las ${LS.length} que la red cazaba y ya no. ${…}', [1], DATOS],
  ['Se ve con las # presas y se pasa a la siguiente.', [2], DISENO],
  ['Ver #', [1], DISENO],
  ['# de las ${LS.length} que cazaba y ya no', [1], DATOS],
  [
    'Partida ${p + 1}, con la ${QS[k]} La presa de siempre, ${seg(d.siempre[p])} La que practicó contra la ${QS[k]}, ${seg(d.suya[p])} Toca para verla',
    [],
    DATOS,
  ],
];
