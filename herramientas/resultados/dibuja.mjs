// docs/resultados/la-que-dibuja.md
import { datos, texto } from '../../pruebas/comun.mjs';
import { corta, decisiones, dos, es, fallos, json, lista, tabla } from './comun.mjs';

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

// Las dos que comparan redes enteras, y así se llaman
const loQueSeQuita = dibujo.decisiones.map((x) => {
  if (/entera, contra la primera, entera/.test(x.que))
    return { ...x, nombre: 'La segunda red, entera, contra la primera.' };
  if (/^Practicar con premio/.test(x.decision)) return { ...x, nombre: 'Practicar con premio.' };
  return x;
});
const cortes = [
  ['Medido con la segunda red'],
  [
    'Son comienzos nuevos',
    'Con cuatro intentos',
    'Los mismos dibujos, terminados',
    'El juez no ha entrenado',
    'Con la red anterior',
    'La página empieza',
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
    'Lo que empeora',
    'Son revisores',
  ],
  ['A PyTorch le dimos', 'El primer entrenador', 'Las derivadas de'],
];

const PRUEBA = 'resultados/primer-intento';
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

// ---------- contra las dos redes de antes ----------
const saca = (t, patron) => t.match(patron).slice(1).map(Number);
const juez = json(`${PRUEBA}/juez.json`);
const { reconoce, diferencias } = juez['las 256 cosas'];
const deLosRevisores = json(`${PRUEBA}/a-ciegas/votos/final.json`).cuenta;
const margen = ([d, desde, hasta]) => `${d > 0 ? '+' : ''}${es(d)} (${es(desde)} a ${es(hasta)})`;
const parte = (v) => `${es(v.parte)} % (${es(v.margen[0])} a ${es(v.margen[1])})`;
/** La de ahora contra la anterior: lo que reconoce el juez y lo que eligen los revisores. */
export const contraLaDeAntes = Object.fromEntries(
  [1, 48].map((n) => {
    const {
      A,
      B,
      igual,
      parte_A: suParte,
      margen: suMargen,
    } = deLosRevisores[`nueva${n}-ahora${n}`];
    return [
      n,
      {
        ahora: reconoce[`nueva${n}`][1],
        antes: reconoce[`ahora${n}`][1],
        dif: diferencias[`nueva${n} menos ahora${n}`],
        votos: { ahora: A, antes: B, de: A + B + igual, parte: suParte, margen: suMargen },
      },
    ];
  }),
);
const variedad = json(`${PRUEBA}/variedad.json`);
const distintos = json(`${PRUEBA}/variedad-distintos.json`);
const contraLaSegunda = [
  '### La de ahora contra la segunda',
  'Es la misma red antes y después de practicar con premio, con 1.024 comienzos que ninguna había visto. Los revisores votaron en 256 de ellos, uno por cosa, dos veces en cada caso. Entre paréntesis, el margen del 95 %:',
  tabla(
    ['', 'La segunda', 'La de ahora', 'Diferencia'],
    [1, 48].flatMap((n) => {
      const x = contraLaDeAntes[n];
      const como = n === 1 ? 'Con un intento' : 'Eligiendo entre 48';
      return [
        [`${como}, se reconocen de cada 100`, x.antes, x.ahora, margen(x.dif)],
        [
          `${como}, votos de los revisores`,
          x.votos.antes,
          x.votos.ahora,
          `${parte(x.votos)} para la de ahora`,
        ],
      ];
    }),
    { mezcla: true },
  ),
  lista([
    `Dibuja menos variado: la distancia media entre 16 finales del mismo comienzo baja de ${dos(variedad.ahora[0])} a ${dos(variedad.nueva[0])}. Partiendo de comienzos distintos de la misma cosa, sus dibujos se distinguen ${dos(distintos.nueva1[0])}; los de la anterior, ${dos(distintos.ahora1[0])}, y los de personas, ${dos(distintos.persona[0])}.`,
    `Con un intento, ${juez['las 256 cosas']['cosas a 1'].suben} de las 256 cosas suben y ${juez['las 256 cosas']['cosas a 1'].bajan} bajan.`,
    'Las cinco condiciones para cambiar de red, escritas antes, los votos y los dibujos, en [`resultados/primer-intento/`](../../resultados/primer-intento/LEEME.md).',
  ]),
];

const jurado = texto('resultados/a-ciegas/resultado/resultado.txt');
const propia = texto('dibujo/registros/noche/a-ciegas/cuenta.txt');
const [segunda, primera] = saca(jurado, /todos: parejas \{'nueva': (\d+), 'vieja': (\d+)\}/);
const segundaContraPrimera = (() => {
  const [notaVieja, notaNueva, flojosVieja, flojosNueva] = saca(
    jurado,
    /== todos:.* nota ([\d.]+) -> ([\d.]+) \| flojos (\d+)% -> (\d+)%/,
  );
  const votos = saca(propia, /^todos: votos nueva (\d+) vieja (\d+) empate (\d+)/);
  const [[malos0, media0], [malos1, media1]] = ['vieja', 'nueva'].map((q) =>
    saca(propia, new RegExp(`${q}: flojos \\d+ de 256, ([\\d.]+) %\\n +${q}: media ([\\d.]+)`)),
  );
  const r = (x) => es(Math.round(x));
  return [
    '### La segunda contra la primera',
    'La segunda es la que aprendió de las notas de los revisores y practicó sin premio. Son dos pruebas a ciegas con comienzos distintos.',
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
          'Eligen la segunda, lado a lado',
          `${es(segunda)} de ${es(segunda + primera)}`,
          `${es(votos[0])} de ${es(votos.reduce((a, b) => a + b))}`,
        ],
        [
          'Dibujos flojos (nota media por debajo de 1,5)',
          `del ${r(flojosVieja)} al ${r(flojosNueva)} %`,
          `del ${r(malos0)} al ${r(malos1)} %`,
        ],
        [
          'Nota media, de 0 a 3',
          `de ${es(notaVieja)} a ${es(notaNueva)}`,
          `de ${es(media0)} a ${es(media1)}`,
        ],
      ],
    ),
    'Las condiciones, los votos y lo que esta prueba no demuestra, en [`resultados/a-ciegas/`](../../resultados/a-ciegas/RESULTADO.md).',
  ];
})();
const contraLasDeAntes = [
  '## ¿Dibuja mejor que las dos de antes?',
  'Mejor que la segunda, sí, según el juez de fotos y según revisores de IA. Con la primera no se ha comparado. A la segunda sí se la midió con ella: los revisores la prefieren, pero el juez de fotos las reconoce casi igual, un empate. Los revisores son del mismo tipo que los que la guiaron: ninguna persona ha votado.',
  ...contraLaSegunda,
  ...segundaContraPrimera,
];

// ---------- contra la red de Google ----------
const comunes = juez['las 94 comunes'];
const votos = json(`${PRUEBA}/contra-google/revisores.json`);
const nombran = json(`${PRUEBA}/nombres-a-ciegas/cuenta.json`);
const redes = Object.values(json('resultados/sketch-rnn/elegidas.json'));
/** Cuánto acierta el juez de fotos con dibujos de personas. */
export const { acierta: juezAcierta } = revisa.juez;
const quien = ([, desde, hasta], medio = 0) =>
  desde > medio ? 'la nuestra' : hasta < medio ? 'sketch-rnn' : 'empate';
/** Cuántos de cada 100 dibujos reconoce el juez, de la nuestra y de la de Google, y quién gana. */
export const contra = (nuestra, suya) => {
  const dif = comunes.diferencias[`${nuestra} menos ${suya}`];
  const [n, s] = [nuestra, suya].map((q) => comunes.reconoce[q][1]);
  return { n, s, dif, gana: quien(dif), casos: comunes.casos };
};
/** Lo mismo, según revisores que dicen qué ven: «un intento» o «entre 48». */
export const segunLosQueNombran = (cual) => {
  const { nueva, google } = nombran[cual].quienes;
  const dif = nombran[cual].diferencias['nueva menos google'];
  return { n: nueva.reconocen, s: google.reconocen, dif, gana: quien(dif), casos: nueva.dibujos };
};
const antes = json('resultados/sketch-rnn/juez.json');
const cruzado = json('resultados/sketch-rnn/quien_elige.json').reconoce;
const [aUno, a48] = [segunLosQueNombran('un intento'), segunLosQueNombran('entre 48')];
const contraGoogle = (() => {
  const suma = redes.reduce((n, r) => n + r.numeros, 0);
  const grandes = redes.filter((r) => r.numeros > 2e6).length;
  const nota = (q) => votos.notas[q].media.toFixed(2).replace('.', ',');
  const fila = (que, { n, s, dif, gana }) => [que, n, s, margen(dif), gana];
  const pareja = (que, q) => {
    const v = votos[`parejas ${q}`];
    return [que, v.nuestra, v.suya, parte(v), quien([v.parte, ...v.margen], 50)];
  };
  const pone = (q) => margen(nombran['otro azar'].quienes[q]['el juez pone de más']);
  const como = 'la nota y si lo reconoce, como la página';
  return [
    '## Contra sketch-rnn, la red de Google',
    lista([
      'Es la red pública de referencia para terminar dibujos (Ha y Eck, 2017).',
      `Google publicó una por cosa: las ${redes.length} que hay en común suman ${es(suma)} números. ${grandes} son grandes, de 4,3 millones, y ${redes.length - grandes}, pequeñas, de 1,1. La nuestra es una sola para 256 cosas, con 4.427.020.`,
      `A las dos se les dan los mismos ${es(comunes.casos)} comienzos de personas, la primera cuarta parte del trazo, y se les dice qué cosa es. El juez de fotos los mira todos. Los revisores que dicen qué ven, los ${es(aUno.casos)} con un intento y ${es(a48.casos)} entre 48.`,
    ]),
    '**Eligiendo entre 48 gana la nuestra, se mida como se mida. Con un intento, empatan:** el juez de fotos y los votos la dan por mejor, pero cuando los revisores tienen que decir qué ven, las reconocen casi igual.',
    '### Que se reconozca lo que terminan',
    'De cada 100, con el margen del 95 % de la diferencia:',
    tabla(
      ['', 'La nuestra', 'sketch-rnn', 'Diferencia', 'Gana'],
      [
        fila('Un intento, según revisores que dicen qué ven', segunLosQueNombran('un intento')),
        fila('Un intento, según el juez de fotos', contra('nueva1', 'google1')),
        fila('Entre 48 las dos, según revisores que dicen qué ven', segunLosQueNombran('entre 48')),
        fila('Entre 48 las dos, según el juez de fotos', contra('nueva48', 'google48')),
        fila(
          'Entre 48 la nuestra, la suya en su mejor modo, según el juez',
          contra('nueva48', 'google1'),
        ),
      ],
    ),
    `El juez de fotos aprendió de la misma colección de dibujos que el que daba parte del premio. A la nuestra le reconoce más dibujos que los revisores: ${margen(nombran['un intento'].quienes.nueva['el juez pone de más'])} de cada 100. Pero también a la anterior, que no practicó con él, ${pone('anterior')}, y a las personas, ${pone('persona')}. Por eso, con un intento, vale lo que dicen los revisores. Los encargos y las respuestas, en [\`nombres-a-ciegas/\`](../../resultados/primer-intento/nombres-a-ciegas/LEEME.md).`,
    '### Cuál prefieren',
    `Tres revisores de IA, a ciegas, con los dos finales lado a lado. Son ${votos['parejas 1'].parejas} parejas con un intento, ${votos['parejas 48'].parejas} entre 48 y ${votos['parejas 48 contra 1'].parejas} en el mejor modo de la suya:`,
    tabla(
      ['', 'Votos a la nuestra', 'A sketch-rnn', 'Parte de la nuestra', 'Gana'],
      [
        pareja('Un intento', '1'),
        pareja('Eligiendo entre 48, las dos', '48'),
        pareja('La nuestra entre 48, la suya en su mejor modo', '48 contra 1'),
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
    '### Con la red anterior',
    lista([
      `Con un intento ganaba la de Google, ${es(antes.reconoce.suya1[1])} a ${es(antes.reconoce.nuestra1[1])}. Con 48 ganaba la nuestra, ${es(antes.reconoce.nuestra48[1])} a ${es(antes.reconoce.suya48[1])}, por saber elegir.`,
      `Si nuestra red elegía entre los 48 dibujos de Google, se reconocían ${es(cruzado[como].suya[1])} de cada 100. Con la de ahora no se ha medido.`,
      'Son otros 752 comienzos. Todo, en [`resultados/sketch-rnn/`](../../resultados/sketch-rnn/LEEME.md).',
    ]),
  ];
})();

export default {
  titulo: 'La que dibuja, medida entera',
  resumen: `A medio dibujo adivina qué es el ${es(aMedias.red)} % de las veces; buscando el más parecido entre un millón, el ${es(aMedias.rival)} %. Terminando dibujos gana a sketch-rnn, la red de Google, si las dos hacen 48 y eligen uno: unos revisores que solo dicen qué ven aciertan ${es(a48.n)} de cada 100 de la nuestra y ${es(a48.s)} de la suya. Con un solo intento empatan, ${es(aUno.n)} y ${es(aUno.s)}. Quien dice que dibuja mejor que nuestras redes de antes son otras IA, no personas.`,
  cuerpo: [
    '![Aciertos según lo visto](../figuras/adivina.svg)',
    ...examen,
    ...decisiones(loQueSeQuita, cortes),
    ...intentos,
    ...contraLasDeAntes,
    ...contraGoogle,
    ...fallos(dibujo),
  ],
};
