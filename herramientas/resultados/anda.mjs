// docs/resultados/la-que-anda.md
import { datos } from '../../pruebas/comun.mjs';
import { corta, decisiones, dos, es, fallos, json, lista, tabla } from './comun.mjs';
import { porSueloRoto, sueloRoto } from './suelo-roto.mjs';

const cuerpo = datos('cuerpo');
const CONTROLES = 'cuerpo/entrenamiento/controles';

const partido = (condiciones) => {
  const [sorteo, ...mas] = corta(
    condiciones.replace('; el peso', '. El peso'),
    'El peso',
    'Están dentro',
    'Suelo llano',
    'Con el mismo azar',
    'Se les deja',
    '«Casi parados»',
  );
  // «practicar: tamaño (de 0,85 a 1,15 veces), largo de cada tramo...», uno debajo de otro
  const [que, cuales] = sorteo.replace(/\.$/, '').split(/(?<=:) /);
  return lista([
    [que, ...cuales.split(/, | y (?=roce)/)],
    ...mas,
    '«Rodillas cruzadas»: todas doblan al revés de lo que se les pide.',
  ]);
};
const examen = [
  '## El examen',
  `**${cuerpo.examen.pregunta}**`,
  partido(cuerpo.examen.condiciones),
  tabla(
    ['Caso', 'Media (m/s)', 'Mediana', 'Percentil 10', 'Percentil 90', 'Casi parados'],
    [...cuerpo.examen.filas]
      .sort((a, b) => /^Las mismas/.test(a.que) - /^Las mismas/.test(b.que))
      .map((f) => [f.que, f.valor, f.mediana, f.p10, f.p90, `${f.parados} de ${f.casos}`]),
  ),
];

const habla = cuerpo.decisiones.find((d) => d.primeraVersion);
const mensajes = [
  '### Bajando el volumen de los mensajes, con el cuerpo ya andando',
  habla.notaGrados,
  tabla(
    ['Volumen', 'Velocidad (m/s)', 'Casi parados'],
    habla.grados.map((g) => [`${es(g.oye * 100)} %`, g.v, `${g.parados} de ${g.casos}`]),
  ),
  '### Entrenadas sin poder hablarse',
  habla.desdeCero.nota,
  '### La primera versión',
  lista(corta(habla.primeraVersion.nota, 'Para comprobar', 'La que nunca', 'Por eso')),
  tabla(
    ['Primera versión, dos redes desde cero (m/s)', 'Con mensajes', 'Sin mensajes', 'Cuerpos'],
    habla.primeraVersion.pruebas.map((p) => [p.que, p.con, p.sin, p.casos]),
  ),
];

/** El examen de la red de la página, cuerpo a cuerpo. */
export const red = Object.assign(
  ...['examen', 'suelos'].map((x) =>
    json(`cuerpo/entrenamiento/registros/medidas_nuevas/d_${x}.json`),
  ),
);
const marcha = (n) => json(`${CONTROLES}/marcha-18/medidas/${n}.json`);
const [erguida, completa, volcada, levantada, relevo] = [
  'erguida',
  'completa',
  'volcada',
  'levanta',
  'relevo',
].map(marcha);
export const relevoConAzar = marcha('relevo-con-azar');
/** «0,9 (0)»: a qué velocidad va y, entre paréntesis, cuántos casi se paran. */
export const va = (x) => `${dos(x.media)} (${x.parados})`;
export const casos = [
  ['5', '5 patas'],
  ['quita1', 'Recién perdida una'],
  ['quita2', 'Recién perdidas dos'],
  ['4', '4 patas de nacimiento'],
  ['3', '3 patas de nacimiento'],
  ['suelo_colinas', 'Colinas'],
  ['suelo_escalones', 'Escalones'],
  ['hielo', 'Hielo'],
  ['luna', 'Gravedad de la Luna'],
  ['cruz', 'Rodillas cruzadas, sin practicar'],
  ['volcada', 'Empieza volcada'],
];
const rivales = [red, erguida, relevo, levantada, completa, volcada];
const suelo = (caso) => rivales.map((x) => `${es(100 * x[caso].caida)} %`);
const levanta = json(`${CONTROLES}/volcada/medidas.json`);
// mide.mjs los gira 1,2 radianes y 0,6 más cada vez, en series de siete: los primeros de cada
// serie, 69 grados, ya cuentan como de pie
const soloInclinado = (i) => i % 7 === 0;
const siNo = (n, vale) =>
  levanta[n].velocidad.map((v, i) =>
    vale(v >= 0.5, levanta[n].de_pie[i] >= 0.9, !soloInclinado(i)),
  );
const cuenta = (n, vale) => siNo(n, vale).filter(Boolean).length;
const andaDePie = (anda, dePie) => anda && dePie;
/** Cuántos de los 192 que empiezan volcados acaban de pie y andando. */
export const seLevantan = (n) => cuenta(n, andaDePie);
/** Y cuáles, uno a uno. */
export const cualesSeLevantan = (n) => siNo(n, andaDePie);

const contraLaMarcha = [
  '## Contra una marcha escrita a mano',
  'Una onda por pata y 18 números buscados en la misma física, sin red ni memoria.',
  lista([
    '«Dos que se turnan» son la erguida y otra que practicó levantarse, y manda esta mientras el cuerpo esté vencido más de 60 grados.',
    '«Practicó de todo» es una sola que practicó llano, cuestas, perder una pata y empezar volcada.',
    'La última usa solo 13 números y también practicó volcada.',
  ]),
  'Pasan el mismo examen, con los mismos cuerpos, pero sin azar en los gestos, que a la red le ayuda y a ellas les estorba. En metros por segundo y, entre paréntesis, cuántos de 192 casi se paran.',
  tabla(
    [
      'Caso',
      'La red',
      'Marcha erguida',
      'Dos que se turnan',
      'Practicó de todo',
      'No se le pide ir erguida',
      'De 13 números',
    ],
    [
      ...casos.map(([k, q]) => [q, ...rivales.map((x) => va(x[k] ?? x[`sorteados_${k}`]))]),
      ['Rato que pasa por el suelo, con 5 patas', ...suelo('sorteados_5')],
      ['Rato que pasa por el suelo, si empieza volcada', ...suelo('sorteados_volcada')],
    ],
  ),
  `Con el mismo azar en los gestos que la red, las dos que se turnan van a ${dos(relevoConAzar.sorteados_5.media)} metros por segundo con 5 patas, a ${dos(relevoConAzar.sorteados_quita1.media)} recién perdida una, a ${dos(relevoConAzar.suelo_colinas.media)} en colinas y a ${dos(relevoConAzar.suelo_escalones.media)} en escalones.`,
  lista([
    `Para andar no hace falta una red, y para levantarse, tampoco: las dos marchas que se turnan van más deprisa que ella en llano y sin una pata, y se levantan casi las mismas veces: ${seLevantan('marcha_relevo')} de ${levanta.red.velocidad.length}, o ${seLevantan('marcha_relevo_con_azar')} con el mismo azar que ella, y la red, ${seLevantan('red')}. En cuestas, con ese azar, empatan.`,
    `Con ese mismo azar, van peor que la red en hielo (a ${dos(relevoConAzar.sorteados_hielo.media)}), con las rodillas cruzadas (a ${dos(relevoConAzar.sorteados_cruz.media)}, y casi se paran ${relevoConAzar.sorteados_cruz.parados}) y en la Luna (a ${dos(relevoConAzar.sorteados_luna.media)}, y casi se paran ${relevoConAzar.sorteados_luna.parados}). Sin él, alguna de las marchas la gana en las rodillas y en la Luna.`,
    'Con 18 números y una sola marcha no llega: la que practicó de todo se levanta, pero se atasca en las cuestas.',
    'Eso sí, a las marchas se les da un reloj común, el rumbo en todas las patas y la lista de las que faltan. A la red, el rumbo solo se le da al centro, y con él, cuántas patas le quedan.',
  ]),
  'Los programas y los 192 cuerpos de cada caso, en [`cuerpo/entrenamiento/controles/marcha-18/`](../../cuerpo/entrenamiento/controles/marcha-18/LEEME.md).',
];

const deLado = levanta.red.velocidad.filter((_, i) => !soloInclinado(i)).length;
const quienSeLevanta = [
  '## Quién se levanta si empieza volcada',
  'Los mismos 192 cuerpos, de lado o boca abajo. Hay 6 segundos para levantarse y arrancar, y se miden los 10 siguientes.',
  lista([
    'Andar es ir a medio metro por segundo o más hacia donde se le pide.',
    'Estar de pie es tener el centro a 25 centímetros o más del suelo y la espalda hacia arriba, nueve de cada diez instantes.',
    `${levanta.red.velocidad.length - deLado} de los cuerpos empiezan inclinados solo 69 grados, y eso ya cuenta como estar de pie. Los otros ${deLado} no: a esos hay que levantarlos, y van también aparte.`,
    'Las repetidas 1 a 3 son las de [Entrenadas otra vez desde cero](repetido.md#entrenadas-otra-vez-desde-cero).',
  ]),
  tabla(
    [
      'Quién manda',
      'De pie y andando, de 192',
      `De los ${deLado} que hay que levantar`,
      'Solo mirando la velocidad, de 192',
    ],
    [
      ['La red', 'red'],
      ['La red, sin mensajes', 'red_sin'],
      ...Object.keys(levanta)
        .filter((n) => /^repetida/.test(n))
        .map((n) => [`La red, repetida ${n.at(-1)}`, n]),
      ['Dos marchas que se turnan', 'marcha_relevo'],
      ['Las dos, con el mismo azar en los gestos que la red', 'marcha_relevo_con_azar'],
      ['Una marcha que practicó de todo', 'marcha_levanta'],
      ['Marcha erguida, que no practicó volcada', 'marcha_erguida'],
      ['Marcha de 13 números, que sí', 'marcha_volcada'],
      ['Marcha que solo practicó en llano', 'marcha_sana'],
      ['Marcha a la que no se le pide ir erguida', 'marcha_completa'],
    ].map(([q, n]) => [
      q,
      seLevantan(n),
      cuenta(n, (anda, dePie, volcado) => anda && dePie && volcado),
      cuenta(n, (anda) => anda),
    ]),
  ),
  'La última columna engaña: la marcha de 13 números llega a esa velocidad casi tantas veces como la red, pero va de espaldas. Las dos que se turnan no: van de pie. El programa y los 192 cuerpos, en [`cuerpo/entrenamiento/controles/volcada/`](../../cuerpo/entrenamiento/controles/volcada/LEEME.md).',
];

export const montarse = (n) => json(`${CONTROLES}/montarse/medidas/${n}.json`);
const volverAMontarse = [
  '## Volver a montarse',
  tabla(
    ['Prueba', 'Lo consigue', 'Mediana (s)', 'Peor (s)', 'Nota'],
    cuerpo.examen.montaje.map((m) => [
      m.que,
      `${m.bien} de ${m.total}`,
      m.mediana ?? '',
      m.max ?? '',
      m.nota,
    ]),
  ),
  'Y sin red, con las dos marchas que se turnan y una fórmula de 14 números para cada pata suelta. El mismo examen y sin ayudas:',
  tabla(
    ['Con la fórmula', 'Lo consigue', 'Mediana (s)', 'Peor (s)'],
    [
      ['Desmontada entera, se vuelve a montar', 'desmontada'],
      ['Le arrancan una pata y la pata vuelve', 'arrancada'],
    ].map(([q, n]) => {
      const m = montarse(`pata-${n}`);
      return [q, `${m.bien} de ${m.total}`, m.mediana, m.max];
    }),
  ),
  `A la red y a la fórmula se les suma el azar en los gestos que lleva la página, y la fórmula no practicó con él. Sin ese azar, desmontada entera, la fórmula tarda ${es(montarse('pata-sin-azar-desmontada').mediana)} segundos de mediana, y la red, ${es(montarse('red-sin-azar-desmontada').mediana)}.`,
  'Así que para volver a montarse tampoco hace falta una red. La nuestra tarda menos, y no usa el reloj común que la fórmula necesita. La idea de probarlo es de un juez de IA. El programa y las medidas, en [`cuerpo/entrenamiento/controles/montarse/`](../../cuerpo/entrenamiento/controles/montarse/LEEME.md).',
];

const LIBRE = 'cuerpo/entrenamiento/libre';
const libre = (f) => json(`${LIBRE}/${f}.json`);
const { raros } = cuerpo;
const { ficha, con, conPie, mano, manoPie } = raros.azar;
const anda = (v, pie) => (i) => v[i] >= raros.umbral && pie[i] >= raros.pie;
const control = (que) => raros.controles.filas.find(([q]) => q === que)[1][0];
const conSuAzar = libre('cadena/medidas/final').azar['mano, se repite, con azar'];
/** Los 192 cuerpos sorteados: en cuántos anda la red, en cuántos la fórmula y en cuántos la fórmula con azar. */
export const sorteados = {
  de: ficha.length,
  // uno a uno, la red y la fórmula con azar
  cuales: [
    ficha.map((_, i) => anda(con, conPie)(i)),
    ficha.map((_, i) => anda(conSuAzar.valores, conSuAzar.pie)(i)),
  ],
  red: ficha.filter((_, i) => anda(con, conPie)(i)).length,
  formula: ficha.filter((_, i) => anda(mano, manoPie)(i)).length,
  formulaConAzar: control('La fórmula, con ese azar'),
};
// ficha de cada cuerpo sorteado: centros, patas, si son de tamaños distintos, cuántas del revés,
// cuántas colgadas de otra y si va en fila
const grupos = [
  ['Solo cambia cuántas patas y centros tiene', (f) => !f[2] && !f[3] && !f[4]],
  ['Además, cada pata de un tamaño', (f) => f[2] && !f[3] && !f[4]],
  ['Con una pata del revés, colgada de otra o las dos cosas', (f) => f[3] || f[4]],
].map(([q, es]) => {
  const l = ficha.map((f, i) => (es(f) ? i : -1)).filter((i) => i >= 0);
  return [q, l.length, l.filter(anda(con, conPie)).length, l.filter(anda(mano, manoPie)).length];
});

const otroSorteo = libre('cadena/medidas/otro-sorteo').azar;
const conAzar = libre('controles')['la fórmula, con el mismo azar en los gestos'];
const pocas = libre('pocas-patas');
const deLasQue = (r) => `${r.bien} de ${r.valores.length}`;
/** Con tres patas, que sí practicó, en cuántos cuerpos anda. */
export const conTresPatas = deLasQue(pocas.tresPatas.con);
const sinRed = libre('montaje/ciempies-con-formula');
const conSuRuido = libre('montaje/ciempies-con-formula-y-azar');
const { practicados, montaje } = raros;
const otrosCuerpos = [
  '## En otros cuerpos',
  `Practicó ${raros.practico}. Aquí se le ponen otros.`,
  '### Cómo se mide',
  lista([
    ...corta(
      raros.condiciones,
      '192 cuerpos por fila',
      'Se les pide',
      'En la fila «Todo al azar»',
      'Con varios centros, a uno solo',
      'La fórmula es la misma',
      'Juega con ventaja',
    ),
    'Donde hay varios centros, van unidos en una sola criatura. Una pata del revés está girada media vuelta, con la rodilla hacia abajo.',
  ]),
  '### Cuántos andan',
  tabla(
    ['Cuerpo', 'La red anda', 'A (m/s)', 'Sin mensajes', 'La fórmula anda', 'A (m/s)'],
    raros.clases.map((c) => [
      c.que,
      `${c.con.bien} de ${c.casos}`,
      c.con.media,
      `${c.sin.bien} de ${c.casos}`,
      `${c.mano.bien} de ${c.casos}`,
      c.mano.media,
    ]),
  ),
  `De los ${practicados.casos} sorteados que se parecen a los que practicó andan ${practicados.bien}; de los otros ${sorteados.de - practicados.casos}, ${sorteados.red - practicados.bien}. Según lo raros que son:`,
  tabla(['Sorteados al azar', 'Cuerpos', 'La red anda', 'La fórmula anda'], grupos),
  lista([
    `Con otro sorteo, la red anda en ${otroSorteo.con.bien} de 192, y la fórmula, en ${otroSorteo['mano, se repite'].bien}.`,
    `La fórmula va de media más deprisa en todas las clases. Es sin azar en los gestos: con el mismo que la red va más despacio y anda en ${sorteados.formulaConAzar} de los sorteados, casi igual, pero solo en ${conAzar.reves.bien} con una pata del revés y en ${conAzar.lado.bien} con todas al mismo lado.`,
    `La red, en cambio, lo necesita: sin nada de azar anda en ${control('Sin azar en los gestos')}, y con doce patas en un solo centro, en ninguno.`,
    'Donde más falla la red es con patas del revés o colgadas de otra. Y con todas al mismo lado del cuerpo no anda casi ninguno.',
  ]),
  `### ${raros.uno.que}, con varios centros`,
  'Cuántos andan, de 192:',
  tabla(
    ['', ...raros.uno.cols],
    raros.uno.filas.map(([q, l]) => [q, ...l]),
  ),
  lista([
    ...corta(raros.uno.nota, 'Practicó 28', 'Con cuerpos de hasta', 'A una fórmula'),
    'La red de varios centros va aparte y no sustituye a la de la página: volcada se levanta 342 veces de 384, y la de siempre, 361. Antes de entrenarla habíamos escrito que para cambiarla tenía que llegar a 350.',
  ]),
  '### Con un centro y patas iguales',
  'El mismo examen, con un centro y patas iguales. De tres a seis es lo que sí practicó, y aun así con tres falla mucho:',
  tabla(
    ['Cuerpo', 'La red anda', 'A (m/s)', 'La fórmula anda', 'A (m/s)'],
    [
      ['Dos patas', 'dosPatas'],
      ['Tres patas', 'tresPatas'],
      ['Cuatro patas', 'cuatroPatas'],
      ['Cinco patas', 'cinco'],
      ['Seis patas', 'seis'],
    ].map(([q, k]) => [
      q,
      deLasQue(pocas[k].con),
      pocas[k].con.media,
      deLasQue(pocas[k].mano),
      pocas[k].mano.media,
    ]),
  ),
  `### ${montaje.que}`,
  lista([
    ...corta(
      `Se vuelve a montar ${montaje.bien} de ${montaje.total} veces, en ${es(montaje.mediana)} segundos de mediana (la peor, ${es(montaje.max)}). ${montaje.nota}`,
      'Solo un centro',
      'Eso sí',
      'Con los mensajes cortados',
      'Una fórmula',
    ),
    `La fórmula es la de antes, sin volver a ajustarla, con el mismo azar en los gestos, y la peor vez tarda ${es(conSuRuido.max)}. Sin ese azar, ${es(sinRed.mediana)} de mediana y ${es(sinRed.max)} la peor.`,
  ]),
  `Los programas y cada cuerpo, en [\`${LIBRE}/\`](../../${LIBRE}/LEEME.md).`,
];

const [andaDe5] = cuerpo.examen.filas;
const [desmontada] = cuerpo.examen.montaje;
/** Lo que el resumen toma de aquí. */
export const anda5 = { velocidad: andaDe5.valor, casos: andaDe5.casos, desmontada };
export default {
  titulo: 'La que anda, medida entera',
  resumen: `Anda, se levanta y se vuelve a montar; si se le cortan los mensajes entre piezas, se para. Pero para eso no hace falta una red: dos marchas escritas a mano que se turnan, con el mismo azar en los gestos, van a ${dos(relevoConAzar.sorteados_5.media)} metros por segundo, y ella, a ${dos(andaDe5.valor)}. Ellas tienen un reloj común y más pistas. De ${sorteados.de} cuerpos sorteados, la red anda en ${sorteados.red}, y ellas, en ${sorteados.formulaConAzar}. Donde sí se nota es en suelo roto con tres patas: en la carrera de la película llega ${sueloRoto.carrera.red} de ${sueloRoto.carrera.casos} veces, y una fórmula con reflejos, ${sueloRoto.carrera.formula}.`,
  cuerpo: [
    '![Un punto por cuerpo](../figuras/anda.svg)',
    ...examen,
    ...decisiones(cuerpo.decisiones),
    ...mensajes,
    ...contraLaMarcha,
    ...quienSeLevanta,
    ...volverAMontarse,
    ...otrosCuerpos,
    ...porSueloRoto,
    ...fallos(cuerpo),
  ],
};
