// docs/resultados/la-que-dibuja.md
import { datos } from '../../pruebas/comun.mjs';
import { corta, decisiones, es, fallos, json, lista, tabla } from './comun.mjs';

const dibujo = datos('dibujo');
const { rival, descartados } = dibujo.examen;
/** Adivinar a medio dibujo, contra buscar el más parecido. */
export const aMedias = {
  ...rival.filas.find((f) => /50 %/.test(f.que)),
  casos: rival.casos,
  descartados: descartados.filas.find((f) => /50 %/.test(f.que)).valor,
};
const examen = [
  '## El examen',
  `**${dibujo.examen.pregunta}** ${dibujo.examen.condiciones}`,
  tabla(
    ['Lo que ha visto', 'Acierta a la primera (%)', 'Entre sus tres primeras (%)'],
    dibujo.examen.filas.map((f) => [f.que, f.valor, f.tres]),
  ),
  '## Contra buscar el dibujo más parecido',
  `El rival: ${rival.que[0].toLowerCase()}${rival.que.slice(1)}.`,
  lista(
    corta(
      `${es(rival.casos)} dibujos del examen por fila. ${rival.nota.replace(/«vecino» es[^.]*\./, 'La búsqueda se queda con lo mejor que sale votando entre los 20 o los 50 más parecidos; fiarse solo del más parecido da menos.')}`,
      'La búsqueda se queda',
      'La red no guarda',
    ),
  ),
  tabla(
    ['Lo que ha visto', 'La red (%)', 'Buscar el más parecido (%)'],
    rival.filas.map((f) => [f.que, f.red, f.rival]),
  ),
  '## Los dibujos que Google descartó',
  `${descartados.t} ${es(descartados.casos)} dibujos por fila.`,
  tabla(
    ['Lo que ha visto', 'Acierta a la primera (%)', 'Entre tres (%)'],
    descartados.filas.map((f) => [f.que, f.valor, f.tres]),
  ),
];

const cortes = [
  ['Medido con la red de ahora'],
  [
    'Son comienzos nuevos',
    'Con cuatro intentos',
    'Los mismos dibujos, terminados',
    'El juez no ha entrenado',
    'Con la red anterior',
    'La página empieza',
    'El juez le pone de más',
  ],
  [
    'Son 32 comienzos',
    'Las condiciones para',
    'Tres revisores',
    'En otra prueba',
    'Lo que no mejora',
    'Lo que peor',
    'Son revisores',
  ],
  [
    'El juez que examina',
    'A ciegas, revisores',
    'Ocho revisores',
    'Practicó 2 h',
    'Por el camino',
    'De 40 bicicletas',
    'Lo que empeoró',
    'Son revisores',
  ],
  [
    'Con un intento recupera',
    'Seis revisores',
    'Y se entiende igual',
    'Lo que cuesta',
    'Y lo que se ve aquí',
    'Practicó 119 minutos',
    'Otra tanda anterior',
    'Sigue variando',
  ],
  ['A PyTorch le dimos', 'El primer entrenador', 'Las derivadas de'],
];
// De las redes de antes, solo lo que explica de dónde viene la de ahora. Lo demás está en la página
// y en los LEEME de cada prueba. Lo de la cuarta que se quita aquí está en su apartado, con
// márgenes
const SOBRA = [
  'Las condiciones para darla',
  'Lo que peor le salía',
  'Las cinco condiciones para cambiar de red se escribieron antes de entrenar, y los comienzos',
  'Ocho revisores',
  'Practicó 2 h',
  'De 40 bicicletas',
  'Seis revisores',
  'Y se entiende igual',
  'Lo que cuesta',
  'Y lo que se ve aquí',
];
const sobra = (trozo) => SOBRA.some((empieza) => trozo.startsWith(empieza));
const sinLoQueSobra = dibujo.decisiones.map((x, i) => {
  const nota = corta(x.nota, ...cortes[i]).filter((trozo) => !sobra(trozo));
  // la que compara dos redes enteras se llama así
  const esLaSegunda = /entera, contra la primera, entera/.test(x.que);
  const nombre = esLaSegunda && 'La segunda red, entera, contra la primera.';
  return {
    decision: { ...x, nota: nota.join(' '), ...(nombre && { nombre }) },
    cortes: cortes[i].filter((frase) => nota.slice(1).some((trozo) => trozo.startsWith(frase))),
  };
});
const loQueSeQuita = decisiones(
  sinLoQueSobra.map((x) => x.decision),
  sinLoQueSobra.map((x) => x.cortes),
);

const revisa = dibujo.decisiones.find((d) => d.juez);
const intentos = [
  '## Cuántos hace y con cuál se queda',
  tabla(
    ['Intentos', 'Se reconocen, de cada 100'],
    [
      ...revisa.filas.map((f) => [f.intentos, f.valor]),
      ['48, eligiendo solo por la nota', revisa.descubrio.antes],
      ['los de las personas', revisa.personas],
    ],
  ),
  lista([
    `El juez es otra red, de ${es(revisa.juez.numeros)} números, entrenada aparte. Solo ve la foto del dibujo acabado, y acierta el ${es(revisa.juez.acierta)} % de ${es(revisa.juez.casos)} dibujos de personas.`,
    'De cuatro intentos en adelante, este juez ya no ve ninguna mejora. La página sigue haciendo 32 o 48.',
    revisa.descubrio.t,
  ]),
];

// ---------- la prueba que decidió cambiar a la cuarta red ----------
// En sus ficheros, «antes» es la segunda red; «ahora», la tercera, y «nueva», la cuarta
const PRUEBA = 'resultados/variedad';
const LA_ANTERIOR = 'resultados/primer-intento';
const juez = json(`${PRUEBA}/juez.json`);
const nombres = json(`${PRUEBA}/nombres.json`);
const variedades = json(`${PRUEBA}/variedad.json`);

const decimal = (x) => es(x, 1);
/** Las distancias, con tres decimales: es() se queda en dos. */
const tres = (x) => x.toFixed(3).replace('.', ',');
const conMargen = ([x, desde, hasta], pone = decimal) =>
  `${x > 0 ? '+' : ''}${pone(x)} (${pone(desde)} a ${pone(hasta)})`;
const parte = (cuanto, [desde, hasta]) => `${es(cuanto, 1)} % (${es(desde, 1)} a ${es(hasta, 1)})`;
const quien = ([, desde, hasta], nuestra, otra, medio = 0) =>
  desde > medio ? nuestra : hasta < medio ? otra : 'empate';

/** De lo que perdió en variedad la tercera red, qué parte recupera la cuarta con un intento. */
export const recupera = variedades['un intento'].recupera;

const contraLasDeAntes = (() => {
  const todas = 'las 256 cosas';
  const varia = (que, cual) => {
    const { media, diferencia } = variedades[cual];
    const [antes, ahora, nueva] = ['antes', 'ahora', 'nueva'].map((red) => tres(media[red]));
    return [que, antes, ahora, nueva, conMargen(diferencia, tres)];
  };
  const { quienes, diferencias } = nombres[todas];
  const nombran = (que, n) => [
    que,
    ...['antes', 'ahora', 'nueva'].map((red) => es(quienes[red + n]?.reconocen, 1)),
    conMargen(diferencias[`nueva${n} menos ahora${n}`].diferencia),
  ];
  const segunElJuez = (que, n) => [
    que,
    ...['antes', 'ahora', 'nueva'].map((red) => es(juez[todas].reconoce[red + n]?.[1], 1)),
    conMargen(juez[todas].diferencias[`nueva${n} menos ahora${n}`]),
  ];
  const { cuenta } = json(`${PRUEBA}/a-ciegas/votos/parejas.json`);
  const votan = (que, cual, otra) => {
    const { A, B, parte_A: suya, margen } = cuenta[cual];
    const gana = quien([suya, ...margen], 'la cuarta', otra, 50);
    return [que, A, B, parte(suya, margen), gana];
  };
  const grupos = json(`${PRUEBA}/a-ciegas/votos/variedad.json`).cuenta;
  const entero = json(`${PRUEBA}/examen/condicion-5.json`)['con el 100 %']['a la primera'];
  const [recuperado, con48] = ['un intento', 'entre 48'].map((n) => variedades[n].recupera[0]);
  // la prueba de antes, con otros comienzos
  const { reconoce } = json(`${LA_ANTERIOR}/juez.json`)[todas];
  const votosDeAntes = json(`${LA_ANTERIOR}/a-ciegas/votos/final.json`).cuenta['nueva1-ahora1'];
  return [
    '## Contra nuestras redes de antes',
    'La de la página es la cuarta red. La primera solo imitaba a las personas. La segunda aprendió además de las notas de los revisores. La tercera practicó con premio, y se entendía mucho mejor, pero dibujaba siempre casi lo mismo. La cuarta practicó otra vez, con premio también por no repetirse.',
    '### Las tres últimas, en la misma prueba',
    'Son 1.024 comienzos que ninguna había visto, cuatro de cada cosa, y cinco condiciones escritas antes para cambiar la tercera por la cuarta. Las pasa. Entre paréntesis, el margen del 95 %:',
    tabla(
      ['', 'La segunda', 'La tercera', 'La cuarta', 'La cuarta menos la tercera'],
      [
        varia('Variedad de 16 finales, sin elegir', 'un intento'),
        varia('Variedad de 8 finales, cada uno elegido entre 48', 'entre 48'),
        nombran('Con un intento, se reconocen de cada 100, según revisores que dicen qué ven', 1),
        nombran('Eligiendo entre 48, según los mismos', 48),
        segunElJuez('Con un intento, según el juez de fotos', 1),
        segunElJuez('Eligiendo entre 48, según el juez de fotos', 48),
      ],
      { mezcla: true },
    ),
    'La variedad va de 0, el mismo dibujo, a 1, nada en común. Y a ciegas, según otros revisores:',
    tabla(
      ['', 'Votos a la cuarta', 'A la otra', 'Parte de la cuarta', 'Gana'],
      [
        [
          'Dónde hay dibujos más distintos, contra la tercera',
          grupos.nueva,
          grupos.ahora,
          parte(grupos.parte_nueva, grupos.margen),
          quien([grupos.parte_nueva, ...grupos.margen], 'la cuarta', 'la tercera', 50),
        ],
        votan('Cuál está mejor, con un intento, contra la tercera', 'nueva1-ahora1', 'la tercera'),
        votan('Lo mismo, eligiendo entre 48', 'nueva48-ahora48', 'la tercera'),
        votan('Cuál está mejor, con un intento, contra la segunda', 'nueva1-antes1', 'la segunda'),
        votan('Lo mismo, eligiendo entre 48', 'nueva48-antes48', 'la segunda'),
      ],
    ),
    lista([
      `**Lo que gana.** Con un intento recupera el ${recuperado} % de la variedad que se había perdido, y se entiende igual. Eligiendo entre 48, que es lo que se ve en la página, el ${con48} %: al quedarse con uno, elige lo más típico.`,
      'Sigue variando menos que las personas y, en la mayoría de las cosas, menos que la segunda red.',
      `**Lo que cuesta.** Con un intento, los revisores prefieren cómo termina la tercera. Eligiendo entre 48, empatan. Y con el dibujo entero, adivina ${es(-entero.diferencia[0], 1)} puntos menos que ella.`,
      'Los revisores son IA, del mismo tipo que los que la guiaron. Ninguna persona ha votado. Con la primera red no se ha comparado.',
      `Las condiciones, los votos y los dibujos, en [\`${PRUEBA}/\`](../../${PRUEBA}/LEEME.md).`,
    ]),
    '### De dónde viene',
    lista([
      `**De la segunda a la tercera.** Con otros 1.024 comienzos y un intento, el juez de fotos pasó de reconocer ${es(reconoce.ahora1[1])} de cada 100 a ${es(reconoce.nueva1[1])}, y los revisores votaron a la tercera ${es(votosDeAntes.A)} veces de ${es(votosDeAntes.A + votosDeAntes.B)}. Está en [\`${LA_ANTERIOR}/\`](../../${LA_ANTERIOR}/LEEME.md).`,
      '**De la primera a la segunda.** Los revisores la prefieren, pero el juez de fotos las reconoce casi igual, un empate. Está en [`resultados/a-ciegas/`](../../resultados/a-ciegas/RESULTADO.md).',
    ]),
  ];
})();

// ---------- contra la red de Google ----------
const redes = Object.values(json('resultados/sketch-rnn/elegidas.json'));
/** Las cosas que saben dibujar la nuestra y la de Google. */
export const cosasComunes = redes.length;
const contraGoogle = nombres['contra Google'];
const comunes = juez['las 94 comunes'];
/** Las maneras de compararlas: quién termina los dibujos de cada una, como se llama en los datos. */
const MANERAS = {
  'un intento': ['nueva1', 'google1'],
  'entre 48': ['nueva48', 'google48'],
  'contra su mejor modo': ['nueva48', 'google1'],
  'elige la nuestra': ['nuestros48', 'suyos48'],
};
const LA_NUESTRA = 'la nuestra';
/** De cada 100, los que reconocen los revisores que solo dicen qué ven, y quién gana. */
export const segunLosQueNombran = (manera) => {
  const [una, otra] = MANERAS[manera];
  const { dibujos, reconocen, diferencia } = contraGoogle.diferencias[`${una} menos ${otra}`];
  const [n, s] = reconocen;
  return {
    n,
    s,
    dif: diferencia,
    gana: quien(diferencia, LA_NUESTRA, 'sketch-rnn'),
    casos: dibujos,
  };
};
/** Lo mismo, según el juez de fotos. */
const segunElJuez = (manera) => {
  const [una, otra] = MANERAS[manera];
  const diferencia = comunes.diferencias[`${una} menos ${otra}`];
  const [n, s] = [una, otra].map((q) => comunes.reconoce[q][1]);
  return { n, s, dif: diferencia, gana: quien(diferencia, LA_NUESTRA, 'sketch-rnn') };
};
const [aUno, a48, suMejorModo, eligeLaNuestra] = Object.keys(MANERAS).map(segunLosQueNombran);
if ([aUno, eligeLaNuestra].some((x) => x.gana !== 'empate'))
  throw new Error('ya no empatan con un intento, o con el mismo elector');
if ([a48, suMejorModo].some((x) => x.gana !== LA_NUESTRA))
  throw new Error('eligiendo entre 48 ya no gana la nuestra');

const contraLaDeGoogle = (() => {
  const suma = redes.reduce((n, r) => n + r.numeros, 0);
  const grandes = redes.filter((r) => r.numeros > 2e6).length;
  const fila = (que, { n, s, dif, gana }) => [que, n, s, conMargen(dif), gana];
  const votos = json(`${PRUEBA}/contra-google/revisores.json`);
  const cuantos = json(`${PRUEBA}/contra-google/respuestas.json`).filter((x) => x.t === 'p').length;
  const pareja = (que, cual) => {
    const { parejas, nuestra, suya, parte: laNuestra, margen } = votos[`parejas ${cual}`];
    const gana = quien([laNuestra, ...margen], LA_NUESTRA, 'sketch-rnn', 50);
    return [que, parejas, nuestra, suya, parte(laNuestra, margen), gana];
  };
  const nota = (q) => es(votos.notas[q].media, 2);
  const deMas = (q) => es(contraGoogle.quienes[q]['el juez pone de más'][0], 1);
  const [favor, ...margenDelFavor] =
    contraGoogle['a favor de la nuestra, el juez']['nuestros48 menos suyos48'];
  const sola = contraGoogle.diferencias['google48 menos google1'];

  // con las redes de antes, en otras pruebas
  const conLaSegunda = json('resultados/sketch-rnn/juez.json').reconoce;
  const conLaTercera = json(`${LA_ANTERIOR}/nombres-a-ciegas/cuenta.json`);
  const reconocen = (tanda) => {
    const { nueva, google } = conLaTercera[tanda].quienes;
    return `${es(nueva.reconocen, 1)} a ${es(google.reconocen, 1)}`;
  };
  const elegiaLaTercera = json(`${LA_ANTERIOR}/mismo-elector/cuenta.json`).revisores.reconocen;
  const suya = json('resultados/sketch-rnn/con-la-tercera-red/cuenta.json')['752'].reconoce;
  return [
    '## Contra sketch-rnn, la red de Google',
    lista([
      'Es la red pública de referencia para terminar dibujos (Ha y Eck, 2017).',
      `Google publicó una por cosa: las ${redes.length} que hay en común suman ${es(suma)} números. ${grandes} son grandes, de 4,3 millones, y ${redes.length - grandes}, pequeñas, de 1,1. La nuestra es una sola para 256 cosas, con 4.427.020.`,
      `A las dos se les dan los mismos ${es(comunes.casos)} comienzos de personas, la primera cuarta parte del trazo, y se les dice qué cosa es. El juez de fotos los mira todos. Los revisores que dicen qué ven, ${es(aUno.casos)} con un intento y ${es(a48.casos)} entre 48.`,
    ]),
    `**Si las dos eligen entre 48, gana la nuestra, se mida como se mida.** También contra un solo intento de la suya, que es su mejor modo: a la suya no le sirve elegir por su cuenta, ${es(sola.reconocen[0], 1)} de cada 100 entre 48 y ${es(sola.reconocen[1], 1)} con uno.`,
    '**Con un intento cada una, empatan** según los revisores que dicen qué ven.',
    `**Gana por elegir mejor.** En cuánto se reconoce lo que dibujan, según los revisores que dicen qué ven, no se ve diferencia. Si la nuestra elige también entre los 48 de Google, con la misma regla, reconocen ${es(eligeLaNuestra.n, 1)} de cada 100 de los nuestros y ${es(eligeLaNuestra.s, 1)} de los suyos.`,
    'El juez de fotos y los revisores que votan entre dos sí ven ventaja dibujando, a favor de la nuestra. Hay razones para no fiarse, y están debajo de cada tabla.',
    '### Que se reconozca lo que terminan',
    'De cada 100, con el margen del 95 % de la diferencia:',
    tabla(
      ['', 'La nuestra', 'sketch-rnn', 'Diferencia', 'Gana'],
      [
        fila('Un intento, según revisores que dicen qué ven', aUno),
        fila('Un intento, según el juez de fotos', segunElJuez('un intento')),
        fila('Entre 48 las dos, según los revisores', a48),
        fila('Entre 48 las dos, según el juez', segunElJuez('entre 48')),
        fila('Entre 48 la nuestra, la suya con un intento, según los revisores', suMejorModo),
        fila('Lo mismo, según el juez', segunElJuez('contra su mejor modo')),
        fila('Entre 48 las dos, y elige siempre la nuestra, según los revisores', eligeLaNuestra),
        fila('Lo mismo, según el juez', segunElJuez('elige la nuestra')),
      ],
    ),
    `El juez de fotos aprendió de la misma colección de dibujos que el que daba parte del premio. A la nuestra le reconoce ${deMas('nueva1')} de cada 100 más que los revisores con un intento, y a la de Google, ${deMas('google1')}. En las dos últimas filas, ${deMas('nuestros48')} y ${deMas('suyos48')}: son ${es(favor, 1)} a favor de la nuestra (${es(margenDelFavor[0], 1)} a ${es(margenDelFavor[1], 1)}), y la ventaja que ve es de ${es(segunElJuez('elige la nuestra').dif[0], 1)}.`,
    '### Cuál prefieren',
    `A ciegas, con los dos finales lado a lado: ${cuantos} revisores de IA y ${votos['votos por pareja'][0]} votos por pareja.`,
    tabla(
      ['', 'Parejas', 'Votos a la nuestra', 'A sketch-rnn', 'Parte de la nuestra', 'Gana'],
      [
        pareja('Un intento', '1'),
        pareja('Eligiendo entre 48, las dos', '48'),
        pareja('La nuestra entre 48, la suya con un intento', '48 contra 1'),
      ],
    ),
    'Con nota de 0 a 3, a ciegas:',
    tabla(
      ['', 'Con un intento', 'Eligiendo entre 48'],
      [
        ['La nuestra', nota('nuestra1'), nota('nuestra48')],
        ['La suya', nota('suya1'), nota('suya48')],
        ['La persona que lo empezó', nota('persona'), ''],
      ],
    ),
    'Estos revisores son del mismo tipo que los que pusieron las notas con las que practicó: puede que premien lo que ella aprendió a hacer.',
    '### Con nuestras redes de antes',
    lista([
      `La tercera ya empataba con un intento, ${reconocen('un intento')}, y ganaba entre 48, ${reconocen('entre 48')}. Está en [\`nombres-a-ciegas/\`](../../${LA_ANTERIOR}/nombres-a-ciegas/LEEME.md). Si elegía ella en las dos, también empataban, ${es(elegiaLaTercera.nuestra[1], 1)} a ${es(elegiaLaTercera.google[1], 1)}: [\`mismo-elector/\`](../../${LA_ANTERIOR}/mismo-elector/LEEME.md).`,
      `La segunda perdía con un intento, ${es(conLaSegunda.nuestra1[1])} a ${es(conLaSegunda.suya1[1])} según el juez de fotos. Entre 48 ganaba, ${es(conLaSegunda.nuestra48[1])} a ${es(conLaSegunda.suya48[1])}, por saber elegir. Son otros 752 comienzos, y están en [\`resultados/sketch-rnn/\`](../../resultados/sketch-rnn/LEEME.md).`,
      `En esos mismos, la tercera eligiendo entre los 48 de Google llegaba a ${es(suya['los de Google elegidos por la nuestra'][1])}, y la página entera con ella, a ${es(suya['la página entera'][1])}: un empate. Está en [\`con-la-tercera-red/\`](../../resultados/sketch-rnn/con-la-tercera-red/LEEME.md).`,
    ]),
  ];
})();

export default {
  titulo: 'La que dibuja, medida entera',
  resumen: `A medio dibujo adivina qué es el ${es(aMedias.red)} % de las veces; buscando el más parecido entre un millón, el ${es(aMedias.rival)} %. Terminando dibujos gana a sketch-rnn, la red de Google, si las dos hacen 48 y eligen uno: unos revisores que solo dicen qué ven aciertan ${es(a48.n)} de cada 100 de la nuestra y ${es(a48.s)} de la suya. Con un solo intento empatan, ${es(aUno.n)} y ${es(aUno.s)}. Gana por elegir mejor. Los revisores son otras IA, no personas.`,
  cuerpo: [
    '![Aciertos según lo visto](../figuras/adivina.svg)',
    ...examen,
    ...contraLasDeAntes,
    ...contraLaDeGoogle,
    ...intentos,
    ...loQueSeQuita,
    ...fallos(dibujo),
  ],
};
