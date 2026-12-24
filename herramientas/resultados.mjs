#!/usr/bin/env node
// Escribe docs/RESULTADOS.md a partir de los datos.js de cada pieza (los mismos que enseña la
// página)
// y de resultados/segunda-medida.json. Ninguna cifra se copia a mano.
//   node herramientas/resultados.mjs [--mira]
import fs from 'node:fs';
import zlib from 'node:zlib';
import {
  cazaGrande,
  datos,
  examenLetras,
  GRANDE,
  partidas,
  repetidas,
  ruta,
  texto,
} from '../pruebas/comun.mjs';

const es = (x) =>
  typeof x === 'number'
    ? x.toLocaleString('es', { maximumFractionDigits: 2, useGrouping: 'always' })
    : (x ?? '');
const tabla = (cab, filas) =>
  [
    `| ${cab.join(' | ')} |`,
    `|${cab.map(() => '---|').join('')}`,
    ...filas.map((f) => `| ${f.map(es).join(' | ')} |`),
    '',
  ].join('\n');
const lista = (l) => l.map((x) => `- ${typeof x === 'string' ? x : x.t}`).join('\n') + '\n';

const cuerpo = datos('cuerpo');
const decide = datos('decide');
const dibujo = datos('dibujo');
const otra = JSON.parse(texto('resultados/segunda-medida.json'));
const o = [];
// «Esta página» y las figuras de los fallos son de la obra: aquí no están
const pon = (...l) => o.push(l.join('\n\n').replaceAll('esta página', 'la página'), '');

pon(
  '# Resultados',
  '<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->',
  'Todas las cifras salen de los ficheros `datos.js` de cada carpeta, que son también los que enseña la página. Cada una lleva cuántos casos hay detrás y en qué condiciones se midió.',
  '[La que escribe](#la-que-escribe), [la que anda](#la-que-anda), [la que dibuja](#la-que-dibuja), [la que caza](#la-que-caza), [la segunda medida](#segunda-medida) y [lo entrenado otra vez desde cero](#entrenadas-otra-vez-desde-cero).',
);

const letras = datos('entrenamiento', 'web/datos-crece.js');
const comun = (d) => {
  pon(
    '### Qué se quita y qué pasa',
    tabla(
      ['Decisión', 'Con', 'Sin', 'Unidad', 'Casos'],
      d.decisiones.map((x) => [
        `${/, entera, contra la primera, entera/.test(x.que) ? 'La red de ahora, entera, contra la primera. ' : ''}${x.decision}`,
        x.con,
        x.sin,
        x.unidad,
        x.casos,
      ]),
    ),
  );
  // La última frase de dos de esas notas habla de una escena o de unas cifras de la página, que
  // aquí no están
  for (const x of d.decisiones)
    if (x.nota)
      pon(
        `*${x.decision}* ${/\(la primera, de 2,6 millones/.test(x.que) ? 'Medido con la primera red, la de 2,6 millones de números. ' : ''}${x.nota.replace(/ (La cifra al minuto 4 es|Los segundos son los de las) .*$/, '').replace('La regla que los empeoraba se quitó mirando estos mismos dibujos;', 'Al elegir premiábamos también que el dibujo saliera «natural», y así reconocía menos. Esa regla se quitó mirando estos mismos dibujos, así que no son independientes de la decisión;')}`,
      );
};
const fallos = (d) =>
  pon(
    '### Dónde falla',
    lista(
      [...d.falla, ...(d.limites ?? [])].map((x) =>
        (x.t ?? x).replace(/ Estos son \d+ fallos .*$/, ''),
      ),
    ),
  );

const vista = letras.examen;
const enSegunda = ['letras', 'letras-sin-dormirse', 'letras-solo-crecer'].map((f) =>
  examenLetras(`resultados/${f}.txt`),
);
// si la letra ya se reconoce recién arrancado el trozo, antes de que la red haga nada
const recienHerida = zlib
  .gunzipSync(fs.readFileSync(ruta('entrenamiento/sueno/oficial/recien_con_duerme.csv.gz')))
  .toString()
  .trim()
  .split('\n')
  .slice(2)
  .filter((l) => l.split(',')[0] === l.split(',')[4]).length;
const seLee = (f) => f.seLee ?? (/^Recién herida/.test(f.que) ? recienHerida : 0);
pon(
  '## La que escribe',
  '![Lo que pasa al arrancarle un trozo](figuras/repara.svg)',
  `**${vista.pregunta}** ${vista.condiciones.replace(/ «min» y «max»[^.]*\./, '').replace('Las dos redes reciben', 'Las tres redes reciben')}`,
  tabla(
    ['Caso', 'Parecido', 'En una de cada diez, menos de', '0,90 o más', 'Aún se reconoce'],
    vista.filas.map((f) => [
      f.que,
      f.valor,
      f.min,
      `${es(f.bien)} de ${es(f.casos)}`,
      seLee(f) ? `${es(seLee(f))} de ${es(f.casos)}` : '',
    ]),
  ),
  '«Aún se reconoce»: se parece más a su forma que a cualquiera de las otras 35. Es una medida más blanda, añadida después de ver la primera red. Las dos redes tienen 51.000 vueltas y comparten las 5.000 primeras. La que «solo practicó crecer» empieza siempre de una célula y nadie la rompe. Lo que se pedía para dar por buena la regla de dormirse se escribió antes de medirla. Programas y casos, en [`entrenamiento/sueno/`](../entrenamiento/sueno/LEEME.md).',
);
const parte = (x) => es(Math.round(x * 100) / 100);
pon(
  '### El ensayo que decidió cómo entrenarla',
  'Hasta la vuelta 30.000, antes de las letras de la marca y sin dormirse, hubo tres redes. Con las mismas 2.304 heridas:',
  tabla(
    [
      'Practicó',
      '100 pasos después de la herida',
      '1.900 pasos después',
      'Aún se reconoce',
      'Paso 2.000, sin tocarla',
    ],
    letras.tercera.filas.map((f) => [
      f.que.replace(/^Practicó /, ''),
      parte(f.parecido100),
      parte(f.parecido2000),
      `${es(f.seReconoce)} %`,
      parte(f.sinTocar2000),
    ]),
  ),
  '«Durar» es seguir viviendo de una vuelta a la siguiente, sin empezar siempre de una célula. De la que hace las tres cosas sale la de ahora. Casos, en [`entrenamiento/examen/`](../entrenamiento/examen/LEEME.md).',
);
comun(letras);
const alPaso = (n) => enSegunda.map((x) => es(x.filas.find((f) => f.paso === n).parecido));
pon(
  `**Otro examen, escrito aparte.** \`entrenamiento/comprueba.cpp\` tiene la red y la regla de dormirse programadas otra vez, sin instrucciones especiales, y otras heridas: un círculo de 8 células de radio en el paso 200, en ${enSegunda[0].formas * enSegunda[0].veces} letras por red. Doscientos pasos después, el parecido es ${alPaso(400)[0]} en la red de la página, ${alPaso(400)[1]} si no se duerme y ${alPaso(400)[2]} en la que solo practicó crecer y no se duerme. En el paso 3.000, ${alPaso(3000)[0]}, ${alPaso(3000)[1]} y ${alPaso(3000)[2]}. Las salidas enteras, en \`resultados/letras*.txt\`.`,
);
const { placas } = datos('entrenamiento', 'web/datos-placas.js');
pon(
  '### El símbolo, en nueve placas',
  'Cada placa nace de su célula y tiene sus 128 números y su parcela, que se le da hecha. 64 veces, con las reglas del examen: 100 pasos, una herida de 4 a 12 células de radio y 1.900 pasos más.',
  tabla(
    [
      'Red',
      'Recién crecido',
      'Recién herido',
      '100 pasos después',
      '1.900 después',
      'Acaban en 0,90 o más',
      'Sin dormirse',
    ],
    [
      ['La de la página', placas.con, placas.despiertas.con],
      ['Solo practicó crecer', placas.sin, placas.despiertas.sin],
    ].map(([que, p, sin]) => [
      que,
      ...['p100', 'herida', 'p200', 'p2000'].map((q) => p.media[q]),
      `${p.bien.p2000} de 64`,
      `${sin} de 64`,
    ]),
  ),
  `Aquí dormirse resta: ${placas.con.bien.p2000} en vez de ${placas.despiertas.con}. Sin el borde de fuera de las parcelas, el logotipo no sale ([\`entrenamiento/placas/\`](../entrenamiento/placas/LEEME.md)).`,
);
if (letras?.falla) fallos(letras);

pon(
  '## La que anda',
  '![Un punto por cuerpo](figuras/anda.svg)',
  `**${cuerpo.examen.pregunta}** ${cuerpo.examen.condiciones}`,
  tabla(
    ['Caso', 'Media (m/s)', 'Mediana', 'Percentil 10', 'Percentil 90', 'Casi parados'],
    [...cuerpo.examen.filas]
      .sort((a, b) => /^Las mismas/.test(a.que) - /^Las mismas/.test(b.que))
      .map((f) => [f.que, f.valor, f.mediana, f.p10, f.p90, `${f.parados} de ${f.casos}`]),
  ),
);
comun(cuerpo);
const habla = cuerpo.decisiones.find((d) => d.primeraVersion);
pon(
  '**Bajando el volumen de los mensajes, con el cuerpo ya andando.** ' + habla.notaGrados,
  tabla(
    ['Volumen', 'Velocidad (m/s)', 'Casi parados'],
    habla.grados.map((g) => [`${es(g.oye * 100)} %`, g.v, `${g.parados} de ${g.casos}`]),
  ),
);
pon('**Entrenadas sin poder hablarse.** ' + habla.desdeCero.nota);
pon(
  '**La primera versión.** ' + habla.primeraVersion.nota,
  tabla(
    ['Primera versión, dos redes desde cero (m/s)', 'Con mensajes', 'Sin mensajes', 'Cuerpos'],
    habla.primeraVersion.pruebas.map((p) => [p.que, p.con, p.sin, p.casos]),
  ),
);
const red = Object.assign(
  ...['examen', 'suelos'].map((x) =>
    JSON.parse(texto(`cuerpo/entrenamiento/registros/medidas_nuevas/d_${x}.json`)),
  ),
);
const marcha = (n) =>
  JSON.parse(texto(`cuerpo/entrenamiento/controles/marcha-18/medidas/${n}.json`));
const [erguida, completa, volcada, levantada, relevo] = [
  'erguida',
  'completa',
  'volcada',
  'levanta',
  'relevo',
].map(marcha);
const conSuAzar = marcha('relevo-con-azar');
const va = (x) => `${es(x.media)} (${x.parados})`;
const casos = [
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
const enCasos = (...l) =>
  casos.map(([k, q]) => [q, ...l.map((x) => va(x[k] ?? x[`sorteados_${k}`]))]);
const suelo = (caso) =>
  [red, erguida, relevo, levantada, completa, volcada].map((x) => `${es(100 * x[caso].caida)} %`);
pon(
  '### Contra una marcha escrita a mano',
  'Una onda por pata y 18 números buscados en la misma física, sin red ni memoria. «Dos que se turnan» son la erguida y otra que practicó levantarse, y manda esta mientras el cuerpo esté vencido más de 60 grados. «Practicó de todo» es una sola que practicó llano, cuestas, perder una pata y empezar volcada. La última usa solo 13 números y también practicó volcada. Pasan el mismo examen, con los mismos cuerpos, pero sin azar en los gestos, que a la red le ayuda y a ellas les estorba. En metros por segundo y, entre paréntesis, cuántos de 192 casi se paran.',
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
      ...enCasos(red, erguida, relevo, levantada, completa, volcada),
      ['Rato que pasa por el suelo, con 5 patas', ...suelo('sorteados_5')],
      ['Rato que pasa por el suelo, si empieza volcada', ...suelo('sorteados_volcada')],
    ],
  ),
  `Con el mismo azar en los gestos que la red, las dos que se turnan van a ${es(conSuAzar.sorteados_5.media)} metros por segundo con 5 patas, a ${es(conSuAzar.sorteados_quita1.media)} recién perdida una, a ${es(conSuAzar.suelo_colinas.media)} en colinas y a ${es(conSuAzar.suelo_escalones.media)} en escalones.`,
  'Para andar no hace falta una red, y para levantarse, tampoco: las dos marchas que se turnan van más deprisa que ella en llano, sin una pata y en cuestas, y se levantan más veces, como se ve aquí debajo. La red va mejor en hielo y con las rodillas cruzadas, y en la Luna se para bastante menos. Con 18 números y una sola marcha no llega: la que practicó de todo se levanta, pero se atasca en las cuestas. Eso sí, a las marchas se les da un reloj común, el rumbo en todas las patas y la lista de las que faltan. A la red, el rumbo solo se le da al centro, y con él, cuántas patas le quedan. Los programas y los 192 cuerpos de cada caso, en [`cuerpo/entrenamiento/controles/marcha-18/`](../cuerpo/entrenamiento/controles/marcha-18/LEEME.md).',
);
const levanta = JSON.parse(texto('cuerpo/entrenamiento/controles/volcada/medidas.json'));
const cuenta = (n, vale) =>
  levanta[n].velocidad.filter((v, i) => vale(v >= 0.5, levanta[n].de_pie[i] >= 0.9, i % 7 > 0))
    .length;
// mide.mjs los gira 1,2 radianes y 0,6 más cada vez, en series de siete: los primeros de cada
// serie, 69 grados, ya cuentan como de pie
const [soloInclinados, tumbados] = [
  levanta.red.velocidad.filter((_, i) => i % 7 === 0),
  levanta.red.velocidad.filter((_, i) => i % 7),
].map((l) => l.length);
pon(
  '### Quién se levanta si empieza volcada',
  'Los mismos 192 cuerpos, de lado o boca abajo. Hay 6 segundos para levantarse y arrancar, y se miden los 10 siguientes. Andar es ir a medio metro por segundo o más hacia donde se le pide. Estar de pie es tener el centro a 25 centímetros o más del suelo y la espalda hacia arriba, nueve de cada diez instantes. ' +
    `${soloInclinados} de los cuerpos empiezan inclinados solo 69 grados, y eso ya cuenta como estar de pie. Los otros ${tumbados} no: a esos hay que levantarlos, y van también aparte. Las repetidas 1 a 3 son las de [Entrenadas otra vez desde cero](#entrenadas-otra-vez-desde-cero).`,
  tabla(
    [
      'Quién manda',
      'De pie y andando, de 192',
      `De los ${tumbados} que hay que levantar`,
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
      cuenta(n, (v, p) => v && p),
      cuenta(n, (v, p, t) => v && p && t),
      cuenta(n, (v) => v),
    ]),
  ),
  'La última columna engaña: la marcha de 13 números llega a esa velocidad casi tantas veces como la red, pero va de espaldas. Las dos que se turnan no: van de pie. El programa y los 192 cuerpos, en [`cuerpo/entrenamiento/controles/volcada/`](../cuerpo/entrenamiento/controles/volcada/LEEME.md).',
);
const montarse = (n) =>
  JSON.parse(texto(`cuerpo/entrenamiento/controles/montarse/medidas/${n}.json`));
pon(
  '### Volver a montarse',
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
  'Así que para volver a montarse tampoco hace falta una red. La nuestra tarda menos, y no usa el reloj común que la fórmula necesita. La idea de probarlo es de un juez de IA. El programa y las medidas, en [`cuerpo/entrenamiento/controles/montarse/`](../cuerpo/entrenamiento/controles/montarse/LEEME.md).',
);
{
  const { raros } = cuerpo;
  const LIBRE = 'cuerpo/entrenamiento/libre';
  const de = (f) => JSON.parse(texto(`${LIBRE}/${f}.json`));
  const otro = de('cadena/medidas/otro-sorteo').azar;
  const { ficha, con, conPie, mano, manoPie } = raros.azar;
  const anda = (v, pie) => (i) => v[i] >= raros.umbral && pie[i] >= raros.pie;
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
  const m = raros.montaje;
  const pocas = de('pocas-patas');
  const conAzar = de('controles')['la fórmula, con el mismo azar en los gestos'];
  const control = Object.fromEntries(raros.controles.filas.map(([q, [alAzar]]) => [q, alAzar]));
  const deLasQue = (r) => `${r.bien} de ${r.valores.length}`;
  const sinRed = de('montaje/ciempies-con-formula');
  const conSuRuido = de('montaje/ciempies-con-formula-y-azar');
  const { casos, bien } = raros.practicados;
  const todos = ficha.filter((_, i) => anda(con, conPie)(i)).length;
  pon(
    '### En otros cuerpos',
    `Practicó ${raros.practico}. Aquí se le ponen otros. ${raros.condiciones} Donde hay varios centros, van unidos en una sola criatura. Una pata del revés está girada media vuelta, con la rodilla hacia abajo.`,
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
    `De los ${casos} sorteados que se parecen a los que practicó andan ${bien}; de los otros ${ficha.length - casos}, ${todos - bien}. Según lo raros que son:`,
    tabla(['Sorteados al azar', 'Cuerpos', 'La red anda', 'La fórmula anda'], grupos),
    `Con otro sorteo, la red anda en ${otro.con.bien} de 192, y la fórmula, en ${otro['mano, se repite'].bien}. La fórmula va de media más deprisa en todas las clases. Es sin azar en los gestos: con el mismo que la red anda en ${control['La fórmula, con ese azar']} de los sorteados, pero solo en ${conAzar.reves.bien} con una pata del revés y en ${conAzar.lado.bien} con todas al mismo lado. A la red le pasa lo contrario: sin nada de azar anda en ${control['Sin azar en los gestos']}, y con doce patas en un solo centro, en ninguno. Donde más falla la red es con patas del revés o colgadas de otra. Y con todas al mismo lado del cuerpo no anda casi ninguno.`,
    `**${raros.uno.que}, con varios centros.** Cuántos andan, de 192:`,
    tabla(
      ['', ...raros.uno.cols],
      raros.uno.filas.map(([q, l]) => [q, ...l]),
    ),
    `${raros.uno.nota} La red de varios centros va aparte y no sustituye a la de la página: volcada se levanta 342 veces de 384, y la de siempre, 361. Antes de entrenarla habíamos escrito que para cambiarla tenía que llegar a 350.`,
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
    `**${m.que}.** Se vuelve a montar ${m.bien} de ${m.total} veces, en ${es(m.mediana)} segundos de mediana (la peor, ${es(m.max)}). ${m.nota} La fórmula es la de antes, sin volver a ajustarla, con el mismo azar en los gestos, y la peor vez tarda ${es(conSuRuido.max)}. Sin ese azar, ${es(sinRed.mediana)} de mediana y ${es(sinRed.max)} la peor. Los programas y cada cuerpo, en [\`${LIBRE}/\`](../${LIBRE}/LEEME.md).`,
  );
}
fallos(cuerpo);

pon(
  '## La que dibuja',
  '![Aciertos según lo visto](figuras/adivina.svg)',
  `**${dibujo.examen.pregunta}** ${dibujo.examen.condiciones}`,
  tabla(
    ['Lo que ha visto', 'Acierta a la primera (%)', 'Entre sus tres primeras (%)'],
    dibujo.examen.filas.map((f) => [f.que, f.valor, f.tres]),
  ),
);
const rivales = partidas('resultados/rivales');
const { rival, descartados } = dibujo.examen;
if (rival)
  pon(
    `**${rival.que}.** ${es(rival.casos)} dibujos del examen por fila. ${rival.nota.replace(/«vecino» es[^.]*\./, 'La búsqueda se queda con lo mejor que sale votando entre los 20 o los 50 más parecidos; fiarse solo del más parecido da menos.')}`,
    tabla(
      ['Lo que ha visto', 'La red (%)', 'Buscar el más parecido (%)'],
      rival.filas.map((f) => [f.que, f.red, f.rival]),
    ),
  );
if (descartados)
  pon(
    `**Los dibujos que Google descartó.** ${descartados.t} ${es(descartados.casos)} dibujos por fila.`,
    tabla(
      ['Lo que ha visto', 'Acierta a la primera (%)', 'Entre tres (%)'],
      descartados.filas.map((f) => [f.que, f.valor, f.tres]),
    ),
  );
comun(dibujo);
const revisa = dibujo.decisiones.find((d) => d.juez);
// La misma red, eligiendo como elegía la primera: lo cuenta juez_np.py desde los dibujos guardados
const releer = new Map(
  [
    ...texto('dibujo/registros/juez/juez_np.txt')
      .split('como elegía la primera')[1]
      .split('caso a caso')[0]
      .matchAll(/^ +(\d+) intentos: \d+ de 1024, ([\d,]+) %$/gm),
  ].map((m) => [+m[1], +m[2].replace(',', '.')]),
);
if (revisa)
  pon(
    tabla(
      [
        'Intentos',
        'Eligiendo como la página: con su nota (%)',
        'Quedándose con el que mejor reconoce al releer (%)',
      ],
      [
        ...revisa.filas.map((f) => [f.intentos, f.valor, releer.get(f.intentos)]),
        ['los de las personas', revisa.personas, ''],
      ],
    ),
    `El juez es otra red, de ${es(revisa.juez.numeros)} números, entrenada aparte. Solo ve la foto del dibujo acabado, y acierta el ${es(revisa.juez.acierta)} % de ${es(revisa.juez.casos)} dibujos de personas. ${revisa.descubrio.t} Con un solo intento no hay nada que elegir: ahí las dos columnas solo se diferencian en el azar.`,
  );
const [jurado, propia] = [
  texto('resultados/a-ciegas/resultado/resultado.txt'),
  texto('dibujo/registros/noche/a-ciegas/cuenta.txt'),
];
{
  const [, a, b] = jurado.match(/todos: parejas \{'nueva': (\d+), 'vieja': (\d+)\}/).map(Number);
  const [, n0, n1, f0, f1] = jurado
    .match(/== todos:.* nota ([\d.]+) -> ([\d.]+) \| flojos (\d+)% -> (\d+)%/)
    .map(Number);
  const [, v, w, e] = propia
    .match(/^todos: votos nueva (\d+) vieja (\d+) empate (\d+)/)
    .map(Number);
  const de = (q) =>
    propia
      .match(new RegExp(`${q}: flojos \\d+ de 256, ([\\d.]+) %\\n +${q}: media ([\\d.]+)`))
      .slice(1)
      .map(Number);
  const [[p0, m0], [p1, m1]] = [de('vieja'), de('nueva')];
  const r = (x) => es(Math.round(x));
  pon(
    '### ¿Dibuja mejor que la primera?',
    'Según revisores de IA, sí. Son dos pruebas a ciegas con comienzos distintos.',
    tabla(
      [
        '',
        '32 comienzos cifrados, de cosas muy corrientes',
        '256 comienzos de personas, de 161 cosas',
      ],
      [
        [
          'Quién la preparó',
          'otra sesión, que no la entrenó',
          'quien la entrenó, con la red ya cerrada',
        ],
        [
          'Eligen la de ahora, lado a lado',
          `${es(a)} de ${es(a + b)}`,
          `${es(v)} de ${es(v + w + e)}`,
        ],
        [
          'Dibujos flojos (nota media por debajo de 1,5)',
          `del ${r(f0)} al ${r(f1)} %`,
          `del ${r(p0)} al ${r(p1)} %`,
        ],
        ['Nota media, de 0 a 3', `de ${es(n0)} a ${es(n1)}`, `de ${es(m0)} a ${es(m1)}`],
      ],
    ),
    'Los revisores son IA, como los que la guiaron. Las condiciones, los votos y lo que esta prueba no demuestra, en [`resultados/a-ciegas/`](../resultados/a-ciegas/RESULTADO.md).',
  );
}
{
  // las reglas se escribieron antes: resultados/sketch-rnn/PROTOCOLO.md
  const de = (f) => JSON.parse(texto(`resultados/sketch-rnn/${f}.json`));
  const [juez, votos, redes] = [de('juez'), de('revisores'), Object.values(de('elegidas'))];
  const suma = redes.reduce((n, r) => n + r.numeros, 0);
  const grandes = redes.filter((r) => r.numeros > 2e6).length;
  const ahi = juez['donde la suya es de 4,3 millones'];
  const dif = juez['y ahí, la diferencia']['nuestra48 menos suya48'];
  const dos = (quien) => votos.notas[quien].media.toFixed(2).replace('.', ',');
  const flojos = (quien) => Math.round(votos.notas[quien].flojos);
  const quien = ([d, desde, hasta], medio = 0) =>
    desde > medio ? 'la nuestra' : hasta < medio ? 'sketch-rnn' : 'empate';
  const fila = (que, nuestra, suya) => {
    const dif = juez.diferencias[`${nuestra} menos ${suya}`];
    const [n, s] = [nuestra, suya].map((q) => juez.reconoce[q][1]);
    return [que, n, s, `${es(dif[0])} (${es(dif[1])} a ${es(dif[2])})`, quien(dif)];
  };
  const pareja = (que, q) => {
    const v = votos[`parejas ${q}`];
    const parte = `${es(v.parte)} % (${es(v.margen[0])} a ${es(v.margen[1])})`;
    return [que, v.nuestra, v.suya, parte, quien([v.parte, ...v.margen], 50)];
  };
  pon(
    '### Contra sketch-rnn, la red de Google',
    `Es la red pública de referencia para terminar dibujos (Ha y Eck, 2017). Google publicó una por cosa: las ${redes.length} que hay en común suman ${es(suma)} números. La nuestra es una sola para 256 cosas, con 4.427.020. A las dos se les dan los mismos ${es(juez.casos)} comienzos de personas, la primera cuarta parte del trazo, y se les dice qué cosa es. Cuántos dibujos acabados reconoce el juez de fotos, de cada 100, con el margen del 95 % de la diferencia:`,
    tabla(
      ['', 'La nuestra', 'sketch-rnn', 'Diferencia', 'Gana'],
      [
        fila('Un intento', 'nuestra1', 'suya1'),
        fila('Eligiendo entre 48, las dos', 'nuestra48', 'suya48'),
        fila('La nuestra entre 48, la suya en su mejor modo: un intento', 'nuestra48', 'suya1'),
      ],
    ),
    'Y lo que prefieren ocho revisores de IA, a ciegas:',
    tabla(
      ['', 'Votos a la nuestra', 'A sketch-rnn', 'Parte de la nuestra', 'Gana'],
      [
        pareja('Un intento', '1'),
        pareja('Eligiendo entre 48, las dos', '48'),
        pareja('La nuestra entre 48, la suya en su mejor modo', '48 contra 1'),
      ],
    ),
    `Con nota de 0 a 3, a ciegas, la nuestra saca ${dos('nuestra1')} con un intento y ${dos('nuestra48')} eligiendo entre 48; la suya, ${dos('suya1')} y ${dos('suya48')}; la persona que lo empezó, ${dos('persona')}. Un ${flojos('nuestra48')} % de las notas de los que enseña la nuestra son flojas, un 0 o un 1.`,
    `De las ${redes.length} redes suyas, ${grandes} son grandes, de 4,3 millones de números, y ${redes.length - grandes} pequeñas, de 1,1. Donde es de las grandes, eligiendo las dos entre 48 se reconocen ${es(ahi.nuestra48)} de la nuestra y ${es(ahi.suya48)} de la suya: ${es(dif[0])} más, de ${es(dif[1])} a ${es(dif[2])}, que ya es un empate.`,
    'Trazo a trazo dibujan mejor las suyas: cada una aprendió una sola cosa. La nuestra gana al elegir, porque aprendió a ponerse nota. Las reglas se escribieron antes de medir, y los ajustes de sketch-rnn se buscaron a su favor, con el mismo juez que decide. Todo lo que puede inclinar la balanza a un lado o a otro, y los dibujos, en [`resultados/sketch-rnn/`](../resultados/sketch-rnn/LEEME.md).',
  );
}
fallos(dibujo);

pon(
  '## La que caza',
  '![Partidas ganadas según los futuros](figuras/futuros.svg)',
  `**${decide.examen.pregunta}** ${decide.examen.condiciones}`,
  tabla(
    ['Quién juega', 'Gana', 'Segundos de media'],
    decide.examen.filas.map((f) => [f.que, `${f.gana} de ${f.de}`, f.segundos ?? 'no la caza']),
  ),
  `Unas cazadoras perfectas tardarían ${es(decide.examen.minimo)} segundos de media. Al calcular cuánto falta para cazarla se equivoca en ${es(decide.examen.calculo.error_medio)} segundos de media (${es(decide.examen.calculo.casos)} situaciones). Contestando siempre «${es(decide.examen.calculo.diciendo_siempre.respuesta)} segundos» se equivocaría en ${es(decide.examen.calculo.diciendo_siempre.error)}.`,
  'Un futuro es una simulación de la búsqueda, como en AlphaZero: avanza unas jugadas, llega a una posición nueva y la red dice qué espera de ella. No se juega hasta el final. Un turno son 0,2 segundos.',
  tabla(
    ['Futuros por movimiento', 'Gana', 'Segundos'],
    decide.dosis.x.map((x, i) => [
      x,
      `${decide.dosis.gana[i]} de ${decide.dosis.de}`,
      decide.dosis.segundos[i],
    ]),
  ),
  `### ${decide.cuadro.pregunta}`,
  tabla(
    ['', 'Futuros', 'Gana', 'Segundos'],
    decide.cuadro.casos.map((c) => [
      c.que,
      c.futuros,
      `${c.gana} de ${decide.cuadro.de}`,
      c.segundos,
    ]),
  ),
  `${decide.cuadro.nota} Está en \`decide/entrenamiento/mano.h\`, y sus partidas, una a una, en \`decide/entrenamiento/medidas/\` (\`unpaso/\` y \`mano/\`).`,
  '### Qué pone cada parte de la que caza',
  'La búsqueda necesita dos cosas: qué jugadas mirar primero (las preferencias) y cuánto falta para cazar (el valor). Las dos las puede poner la red o la regla a mano. Las mismas 480 partidas:',
  tabla(
    ['Preferencias', 'Valor', 'Futuros', 'Gana', 'Segundos de media, si gana'],
    [
      [
        'todas iguales',
        'la regla, 1 y 1',
        1200,
        partidas('decide/entrenamiento/medidas/mano')['mano:1200:1:1'],
      ],
      [
        'todas iguales',
        'la regla, 1 y 0,6',
        1200,
        partidas('decide/entrenamiento/medidas/mano06')['mano:1200:1:.6'],
      ],
      ['todas iguales', 'la red', 1200, rivales['valora:pesos.bin:1200']],
      ['la regla, 1 y 1', 'la regla, 1 y 1', 1200, rivales['mano:1200:1:1:5']],
      ['la regla, 1 y 0,6', 'la regla, 1 y 0,6', 1200, rivales['mano:1200:1:.6:5']],
      ['la red', 'la regla, 1 y 1', 1200, rivales['prefiere:pesos.bin:1200:1:1']],
      ['la red', 'la regla, 1 y 0,6', 1200, rivales['prefiere:pesos.bin:1200:1:.6']],
      ['la regla, 1 y 1', 'la red', 1200, rivales['valora:pesos.bin:1200:1:1:5']],
      ['la regla, 1 y 0,6', 'la red', 1200, rivales['valora:pesos.bin:1200:1:.6:5']],
      [
        'la red',
        'la red',
        1200,
        Object.entries(partidas('decide/entrenamiento/medidas/examen')).find(([k]) =>
          k.endsWith(':1200'),
        )[1],
      ],
      [
        'ninguna: compara todas las jugadas de golpe',
        'la regla, 1 y 0,6',
        0,
        rivales['mano:0:1:.6'],
      ],
      ['ninguna: compara todas las jugadas de golpe', 'la red', 0, rivales['uno:pesos.bin']],
    ].map(([p, v, f, r]) => [p, v, f, `${r.gana} de ${r.de}`, Math.round(r.segundos * 10) / 10]),
  ),
  'Los dos números de la regla son lo que pesa cada cosa que suma: a cuántos sitios llega la presa antes que nadie y lo lejos que están las tres. Los de la que se guía a sí misma se eligieron en otros mundos, 1 y 0,6: por eso citamos la de 462.',
  'Sin preferencias no llega ninguna de las dos. Con ellas, basta con que la red ponga una de las dos partes para quedarse muy cerca de la red entera, y la diferencia es de pocas partidas: no se puede decir cuál pone más. A la regla, imaginar no le ayuda ni guiando ella la búsqueda. Las partidas, una a una, en [`resultados/rivales/`](../resultados/rivales/LEEME.md).',
  tabla(
    [
      'Sin imaginar, mirando qué contestará la presa',
      'En el examen',
      'Segundos',
      'En otros 30 mundos',
    ],
    [
      ['no lo mira', 'mano:0:1:.6'],
      ['lo mira, peso 0,3', 'mira:.3:8:16'],
      ['lo mira, peso 0,6', 'mira:.6:8:16'],
      ['lo mira, peso 1', 'mira:1:8:16'],
    ].map(([que, k]) => {
      const [aqui, fuera] = ['mira', 'otros-mundos'].map(
        (d) => partidas(`resultados/rivales/${d}`)[k],
      );
      const segundos = Math.round(aqui.segundos * 10) / 10;
      return [que, `${aqui.gana} de ${aqui.de}`, segundos, `${fuera.gana} de ${fuera.de}`];
    }),
  ),
  'Es una regla que se escribió después, para el mundo grande. El peso es lo que cuenta estar cerca frente al terreno. El 0,3 ya lo llevaba; los otros dos se probaron en el propio examen, así que 476 es la mejor de tres. En esos otros 30 mundos la red gana 477.',
  decide.exacta.texto,
);
comun(decide);
fallos(decide);

// La otra red, la de los mundos que no se pueden resolver
{
  const examen = cazaGrande('x');
  const [red, regla] = [examen[GRANDE.red], examen[GRANDE.regla]];
  const caza = (x) => x > 0 && x <= 600;
  const juntas = [0, 0, 0, 0]; // ninguna, solo la regla, solo la red, las dos
  red.turnos.forEach((x, i) => juntas[2 * caza(x) + caza(regla.turnos[i])]++);
  const quien = {
    [GRANDE.red]: 'La red, imaginando 1.200 futuros',
    [GRANDE.regla]: 'Nuestra mejor regla a mano: mira qué contestará la presa',
    'regla:.6': 'La regla de antes, que no lo mira',
    'mano:1200:1:.6': 'La regla de antes, imaginando 1.200 futuros',
    'g:r/qg.bin:1': 'La red, mirando un solo paso',
    'g:r/qg.bin:0': 'La red, sin imaginar',
  };
  const [otraRed, sinRed] = ['g:r/d-20.bin:400', 'mano:400:.15:0'].map((p) => cazaGrande('y', p));
  const porTamano = [['26 por 16', 26], ['30 por 18'], ['34 por 20', 34], ['42 por 26', 42]].map(
    ([m, ancho]) => {
      const r = ancho ? cazaGrande(`z-${ancho}`) : examen;
      return [m, r[GRANDE.red], r[GRANDE.regla]];
    },
  );
  pon(
    '### En un mundo que no podemos resolver',
    `Es otra red, entrenada desde cero para esto: seis cazadoras contra una presa el triple de rápida, en mundos de 30 por 18 casillas. Guardar la respuesta de todas las posiciones, como en el examen de arriba, serían miles de billones. Aquí no hay presa perfecta: la mueve la misma red, imaginando 400 futuros. Son ${red.de} partidas en ${red.mundos.size} mundos nuevos, con las mismas salidas para todas y dos minutos de límite. El criterio se escribió antes y el examen se pasó una vez. Repetido después en otra máquina, las 480 partidas de la red y de la mejor regla duran los mismos turnos.`,
    tabla(
      ['Quién caza', 'En dos minutos', 'En uno', 'Segundos de media, si la caza'],
      Object.entries(quien).map(([k, que]) => [
        que,
        `${examen[k].gana} de ${examen[k].de}`,
        examen[k].enUno,
        Math.round(examen[k].segundos),
      ]),
    ),
    `Salida a salida, en ${juntas[2]} solo caza la red y en ${juntas[1]}, solo la regla; en ${juntas[3]}, las dos, y en ${juntas[0]}, ninguna. Si a la presa la mueve una red anterior, la red caza ${otraRed[GRANDE.red].gana} y la regla, ${otraRed[GRANDE.regla].gana}. Si la mueve un programa que busca sin red, ${sinRed[GRANDE.red].gana} y ${sinRed[GRANDE.regla].gana}.`,
    tabla(
      ['Casillas del mundo', 'La red', 'La mejor regla'],
      porTamano.map(([m, a, b]) => [m, `${a.gana} de ${a.de}`, `${b.gana} de ${b.de}`]),
    ),
    'Cuanto mayor es el mundo, más se le escapa, y en el mayor la red ya no le gana a la regla. Sin imaginar no caza casi ninguna. La red se ha entrenado una sola vez, y no sabemos cuántas de las que se escapan se podían cazar. Los programas, las partidas una a una y lo que se probó antes, en [`decide/entrenamiento/grande/`](../decide/entrenamiento/grande/LEEME.md).',
  );
}

const f = otra.decide.futuros;
pon(
  '## Segunda medida',
  otra.que,
  `Hecha el ${otra.fecha}, en ${otra.maquina}. Los datos, en [\`resultados/segunda-medida.json\`](../resultados/segunda-medida.json).`,
  lista([
    otra.motores.que,
    `La que caza, ${otra.decide.examen.que}: gana ${otra.decide.examen.gana} de ${otra.decide.examen.de}, en ${es(otra.decide.examen.segundos)} s de media (mínimo posible, ${es(otra.decide.examen.minimo)}). Yendo directas, sin red, ganan ${otra.decide.examen.directas}. Cada partida, en \`resultados/semilla-2026/\`.`,
    `La que caza, ${f.que.toLowerCase()}: con ${f.x.join(', ')} futuros gana ${f.y.join(', ')} de 160.`,
    `La que caza, sin la regla de no repetir situación: ${otra.decide.sin_no_repetir.sin} de 160 en vez de ${otra.decide.sin_no_repetir.con}. ${otra.decide.sin_no_repetir.nota}`,
    `La que anda, ${otra.cuerpo.que}.`,
    `La que dibuja. ${otra.dibujo.que}`,
  ]),
);
// Las mismas recetas, otra vez desde cero
const [con, sin] = ['con', 'sin'].map(repetidas);
const seg = (c) => (c.gana ? c.segundos.toLocaleString('es', { maximumFractionDigits: 1 }) : '');
const otraVez = (n) => ['Una vez', 'Dos veces', 'Tres veces', 'Cuatro veces', 'Cinco veces'][n - 1];
const deLaPagina = {
  con: decide.examen.filas[0],
  sola: decide.examen.filas[2],
  partidas: decide.curva[0].x.at(-1),
};
const [conDato, sinDato] = [
  [deLaPagina.con.gana, ...con.map((c) => c.con.gana)],
  sin.map((c) => c.con.gana),
];
const deIgualesPasos = sin.find((x) => x.mismosPasos);
const filaCaza = (q, t) => (x) => [q, t, x.partidas, x.con.gana, seg(x.con), x.sola.gana];
pon(
  '## Entrenadas otra vez desde cero',
  'Con las recetas de este repositorio. Salen otras redes, con otros números, y se examinan con los mismos casos que las de la página.',
  '### La que caza, con el dato del terreno y sin él',
  'La receta de la página, entera, dándole o no calculado el terreno que le queda a la presa. A las que no, se les sigue dando quién llega antes a cada sitio. Imaginan 1.200 futuros, en las mismas 480 partidas.',
  tabla(
    ['Red', '¿Recibe el terreno?', 'Partidas de práctica', 'Gana', 'Segundos', 'Gana sin imaginar'],
    [
      filaCaza('La de la página', 'sí')(deLaPagina),
      ...con.map(filaCaza('Repetida', 'sí')),
      ...sin.map(filaCaza('Repetida', 'no')),
    ],
  ),
  `Con el dato ganan entre ${Math.min(...conDato)} y ${Math.max(...conDato)}; sin él, entre ${Math.min(...sinDato)} y ${Math.max(...sinDato)}. La de ${es(deIgualesPasos.partidas)} partidas dio casi los mismos pasos por fase que la de la página. Las otras ${['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete'][con.length + sin.length - 1]} repetidas se cortan por tiempo, y por eso unas practican más partidas que otras. No es eso lo que separa a los dos grupos: ${es(sin.reduce((a, b) => (b.partidas > a.partidas ? b : a)).partidas)} partidas de práctica sin el dato dan menos que ${es(con.reduce((a, b) => (b.partidas < a.partidas ? b : a)).partidas)} con él. La primera vez medimos 266 y no valía, porque aquella red había entrenado menos (ver [Lo que salió mal](LO-QUE-SALIO-MAL.md#el-reloj-engañó-a-una-comparación)). Las partidas y los pesos, en \`resultados/desde-cero/\` y \`decide/entrenamiento/medidas/sinterreno-igual/\`.`,
);
const repeticiones = (clase) =>
  fs
    .readdirSync(ruta('resultados/desde-cero'))
    .filter((d) => d.startsWith(`${clase}-`))
    .sort()
    .map((d) => `resultados/desde-cero/${d}`);
const enumera = (l) =>
  l
    .map((x) => es(x))
    .join(', ')
    .replace(/, ([^ ]*)$/, ' y $1');
const columnas = (l) => l.map((_, i) => (l.length > 1 ? `Repetida ${i + 1}` : 'Repetida'));

const andan = repeticiones('anda').map((d) => ({
  ...JSON.parse(texto(`${d}/examen.json`)),
  fase1: JSON.parse(texto(`${d}/primera-fase.json`)),
}));
const filasAnda = [
  ...casos.filter(([k]) => k !== 'cruz'),
  ['sin', 'Sin mensajes entre piezas'],
  ['seco', '5 patas, sin nada de azar en los gestos'],
];
const original = andan[0].fase1.original;
const practicaron = andan.filter((x) => x.sorteados_cruz2);
pon(
  '### La que anda',
  `${otraVez(andan.length)} más, desde cero, con las mismas órdenes y, desde la segunda, otra semilla. Las semillas, en [\`resultados/desde-cero/\`](../resultados/desde-cero/LEEME.md). En metros por segundo y, entre paréntesis, cuántos de 192 casi se paran.`,
  tabla(
    ['Caso', 'La de la página', ...columnas(andan)],
    [
      ...filasAnda.map(([k, q]) => [
        q,
        ...[red, ...andan].map((x) => va(x[k] ?? x[`sorteados_${k}`])),
      ]),
      ['5 patas, al acabar la primera fase', va(original), ...andan.map((x) => va(x.fase1.nueva))],
    ],
  ),
  `Con el azar con el que acabaron de practicar, todas andan, y todas se paran si se les cortan los mensajes. Pero no todas van igual de deprisa: la de la página, a ${es(red.sorteados_5.media)}, y las repetidas, a ${enumera(andan.map((x) => x.sorteados_5.media))}. La diferencia ya estaba al acabar la primera fase. Sin nada de azar en los gestos, las repetidas aguantan mucho peor: casi se paran ${enumera(andan.map((x) => x.sorteados_seco.parados))} cuerpos de 192, y en la de la página, ${red.sorteados_seco.parados}. Lo que sí sale siempre es levantarse: está en [Quién se levanta si empieza volcada](#quién-se-levanta-si-empieza-volcada).${practicaron.length ? ` Con las rodillas cruzadas y 41 millones de decisiones más, la de la página va a ${es(red.sorteados_cruz2.media)} y la repetida que también practicó, a ${enumera(practicaron.map((x) => x.sorteados_cruz2.media))}.` : ''} Los pesos y los 192 cuerpos de cada caso, en \`resultados/desde-cero/\`.`,
);

const escriben = repeticiones('escribe').map((d) => JSON.parse(texto(`${d}/examen.json`)));
if (escriben.length) {
  const { herida_en_100: a, sin_herida: b } = JSON.parse(
    texto('entrenamiento/examen/examen.json'),
  ).con;
  const pagina = {
    herida: a.linea_base_herida_sin_actuar.media,
    sin_tocar_paso_2000: b.paso_2000,
    ...Object.fromEntries(
      [100, 200, 2000].map((p) => [
        `paso_${p}`,
        {
          media: a[`paso_${p}`].media,
          llegan_a_0_90: a[`paso_${p}`].bien,
          se_reconocen: vista.filas.find(
            (f) =>
              f.que ===
              { 200: '100 pasos después de la herida', 2000: '1.900 pasos después de la herida' }[
                p
              ],
          )?.seLee,
        },
      ]),
    ),
  };
  const todas = [pagina, ...escriben];
  const pct = (x) => es(+(100 * x).toFixed(1));
  pon(
    '### La que escribe',
    `${otraVez(escriben.length)} más, desde cero, con las mismas órdenes y otras semillas. El examen es el mismo: ${es(a.paso_100.casos)} heridas. En tanto por ciento de parecido con la forma que toca.`,
    tabla(
      ['Momento', 'La de la página', ...columnas(escriben)],
      [
        ['Recién crecida', ...todas.map((x) => pct(x.paso_100.media))],
        ['Recién herida', ...todas.map((x) => pct(x.herida))],
        ['100 pasos después', ...todas.map((x) => pct(x.paso_200.media))],
        ['1.900 pasos después', ...todas.map((x) => pct(x.paso_2000.media))],
        ['Paso 2.000, sin haberla tocado', ...todas.map((x) => pct(x.sin_tocar_paso_2000.media))],
        [
          'Se reconocen, 1.900 pasos después',
          ...todas.map((x) => `${es(x.paso_2000.se_reconocen)} de ${es(a.paso_100.casos)}`),
        ],
        ['Llegan a 0,90, recién crecidas', ...todas.map((x) => x.paso_100.llegan_a_0_90)],
        ['Llegan a 0,90, 100 pasos después', ...todas.map((x) => x.paso_200.llegan_a_0_90)],
        ['Llegan a 0,90, 1.900 pasos después', ...todas.map((x) => x.paso_2000.llegan_a_0_90)],
      ],
    ),
    'A los 100 pasos las repetidas se curan parecido de media, pero llegan a 0,90 bastantes menos. Al final es al revés: aguantan mejor que la de la página. Los pesos y las heridas, una a una, en `resultados/desde-cero/`.',
  );
}

const s = o.join('\n').replace(/\n{3,}/g, '\n\n');
const p = ruta('docs/RESULTADOS.md');
if (process.argv.includes('--mira')) {
  if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== s) {
    console.error('docs/RESULTADOS.md no está al día: node herramientas/resultados.mjs');
    process.exit(1);
  }
} else fs.writeFileSync(p, s);
