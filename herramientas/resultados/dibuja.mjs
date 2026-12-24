// docs/resultados/la-que-dibuja.md
import { datos, texto } from '../../pruebas/comun.mjs';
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

// La de las notas compara dos redes enteras, y así se llama
const loQueSeQuita = dibujo.decisiones.map((x) =>
  /, entera, contra la primera, entera/.test(x.que)
    ? { ...x, nombre: 'La red de ahora, entera, contra la primera.' }
    : x,
);
const cortes = [
  ['Medido en un núcleo'],
  [
    'Lo que sube es',
    'Lo que mejora',
    'Los 1.024 dibujos, terminados',
    'El juez no ha entrenado',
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
  ['A PyTorch le dimos', 'El primer entrenador', 'Las derivadas de'],
];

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
const intentos = [
  '## Cuántos hace y con cuál se queda',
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
  lista([
    `El juez es otra red, de ${es(revisa.juez.numeros)} números, entrenada aparte. Solo ve la foto del dibujo acabado, y acierta el ${es(revisa.juez.acierta)} % de ${es(revisa.juez.casos)} dibujos de personas.`,
    revisa.descubrio.t,
    'Con un solo intento no hay nada que elegir: ahí las dos columnas solo se diferencian en el azar.',
  ]),
];

const jurado = texto('resultados/a-ciegas/resultado/resultado.txt');
const propia = texto('dibujo/registros/noche/a-ciegas/cuenta.txt');
const saca = (t, patron) => t.match(patron).slice(1).map(Number);
const [nueva, vieja] = saca(jurado, /todos: parejas \{'nueva': (\d+), 'vieja': (\d+)\}/);
/** Cuántas veces la prefieren a la primera, a ciegas. */
export const aCiegas = { nueva, de: nueva + vieja };
const comienzos = (() => {
  const [notaVieja, notaNueva, flojosVieja, flojosNueva] = saca(
    jurado,
    /== todos:.* nota ([\d.]+) -> ([\d.]+) \| flojos (\d+)% -> (\d+)%/,
  );
  const votos = saca(propia, /^todos: votos nueva (\d+) vieja (\d+) empate (\d+)/);
  const [[malos0, media0], [malos1, media1]] = ['vieja', 'nueva'].map((q) =>
    saca(propia, new RegExp(`${q}: flojos \\d+ de 256, ([\\d.]+) %\\n +${q}: media ([\\d.]+)`)),
  );
  const r = (x) => es(Math.round(x));
  return tabla(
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
        `${es(nueva)} de ${es(aCiegas.de)}`,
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
  );
})();
const contraLaPrimera = [
  '## ¿Dibuja mejor que la primera?',
  'Según revisores de IA, sí. Son dos pruebas a ciegas con comienzos distintos.',
  comienzos,
  'Los revisores son IA, como los que la guiaron. Las condiciones, los votos y lo que esta prueba no demuestra, en [`resultados/a-ciegas/`](../../resultados/a-ciegas/RESULTADO.md).',
];

// las reglas se escribieron antes: resultados/sketch-rnn/PROTOCOLO.md
const [juez, votos, elegidas] = ['juez', 'revisores', 'elegidas'].map((f) =>
  json(`resultados/sketch-rnn/${f}.json`),
);
const redes = Object.values(elegidas);
/** Cuántas redes de Google hay, cuántas son de las grandes, como la nuestra, y cuánto acierta quien juzga. */
export const susRedes = {
  todas: redes.length,
  grandes: redes.filter((r) => r.numeros > 2e6).length,
  juez: es(revisa.juez.acierta),
};
const quien = ([d, desde, hasta], medio = 0) =>
  desde > medio ? 'la nuestra' : hasta < medio ? 'sketch-rnn' : 'empate';
/** Cuántos de cada 100 dibujos reconoce el juez, de la nuestra y de la de Google, y quién gana. */
export const contra = (nuestra, suya) => {
  const dif = juez.diferencias[`${nuestra} menos ${suya}`];
  const [n, s] = [nuestra, suya].map((q) => juez.reconoce[q][1]);
  return { n, s, dif, gana: quien(dif), casos: juez.casos };
};
const elegida = contra('nuestra48', 'suya48');
// el control de quién dibuja y quién elige
const quienElige = json('resultados/sketch-rnn/quien_elige.json');
const cruzado = quienElige.reconoce;
/** Los 48 de Google, elegidos por la nuestra como en la página: cuántos se reconocen de cada 100. */
export const suyosElegidos = cruzado['la nota y si lo reconoce, como la página'].suya[1];
const cruce = (manera) => [cruzado[manera].nuestra[1], cruzado[manera].suya[1]];
const masQuePagina = quienElige.diferencias['sus 48 elegidos por la nuestra menos la de la página'];
const contraGoogle = (() => {
  const suma = redes.reduce((n, r) => n + r.numeros, 0);
  const { grandes } = susRedes;
  const ahi = juez['donde la suya es de 4,3 millones'];
  const difAhi = juez['y ahí, la diferencia']['nuestra48 menos suya48'];
  const nota = (q) => votos.notas[q].media.toFixed(2).replace('.', ',');
  const fila = (que, nuestra, suya) => {
    const { n, s, dif, gana } = contra(nuestra, suya);
    return [que, n, s, `${es(dif[0])} (${es(dif[1])} a ${es(dif[2])})`, gana];
  };
  const pareja = (que, q) => {
    const v = votos[`parejas ${q}`];
    const parte = `${es(v.parte)} % (${es(v.margen[0])} a ${es(v.margen[1])})`;
    return [que, v.nuestra, v.suya, parte, quien([v.parte, ...v.margen], 50)];
  };
  return [
    '## Contra sketch-rnn, la red de Google',
    lista([
      'Es la red pública de referencia para terminar dibujos (Ha y Eck, 2017).',
      `Google publicó una por cosa: las ${redes.length} que hay en común suman ${es(suma)} números. La nuestra es una sola para 256 cosas, con 4.427.020.`,
      `A las dos se les dan los mismos ${es(juez.casos)} comienzos de personas, la primera cuarta parte del trazo, y se les dice qué cosa es.`,
    ]),
    'Cuántos dibujos acabados reconoce el juez de fotos, de cada 100, con el margen del 95 % de la diferencia:',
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
    'Con nota de 0 a 3, a ciegas:',
    tabla(
      ['', 'Con un intento', 'Eligiendo entre 48'],
      [
        ['La nuestra', nota('nuestra1'), nota('nuestra48')],
        ['La suya', nota('suya1'), nota('suya48')],
        ['La persona que lo empezó', nota('persona'), ''],
      ],
    ),
    `Un ${Math.round(votos.notas.nuestra48.flojos)} % de las notas de los que enseña la nuestra son flojas, un 0 o un 1.`,
    lista([
      `De las ${redes.length} redes suyas, ${grandes} son grandes, de 4,3 millones de números, y ${redes.length - grandes} pequeñas, de 1,1.`,
      `Donde es de las grandes, eligiendo las dos entre 48 se reconocen ${es(ahi.nuestra48)} de la nuestra y ${es(ahi.suya48)} de la suya: ${es(difAhi[0])} más, de ${es(difAhi[1])} a ${es(difAhi[2])}, que ya es un empate.`,
      'Las reglas se escribieron antes de medir, y los ajustes de sketch-rnn se buscaron a su favor, con el mismo juez que decide.',
    ]),
    '### Quién dibuja y quién elige',
    `Medido después, porque lo pidió quien revisó la prueba. Los 48 finales de cada red, elegidos de varias maneras; cuántos se reconocen, de cada 100:`,
    tabla(
      ['Quién elige, entre 48', 'Dibuja la nuestra', 'Dibuja sketch-rnn'],
      [
        ['Nadie: uno cualquiera', ...cruce('nadie: uno cualquiera')],
        [
          'La probabilidad que daba a cada punto, como sketch-rnn',
          cruzado['el más probable: suma'].nuestra[1],
          cruzado['el más probable: media por punto'].suya[1],
        ],
        ['La nota que pone la nuestra', ...cruce('el de mejor nota')],
        [
          'La nota de la nuestra y si lo reconoce, como la página',
          ...cruce('la nota y si lo reconoce, como la página'),
        ],
        ['La nuestra, solo por si lo reconoce', ...cruce('el que mejor reconoce')],
      ],
    ),
    lista([
      `Trazo a trazo dibujan mejor las suyas: cada una aprendió una sola cosa. La nuestra gana al elegir. Solo con la nota no le bastaría: ${es(cruce('el de mejor nota')[0])}, y la de Google, ${es(cruzado['el más probable: media por punto'].suya[1])}. Lo que la pone por delante es volver a mirar los dibujos y ver si los reconoce.`,
      `Aquí la nuestra acaba sus 48 dibujos; en la página abandona a medias los que prometen menos, y por eso son ${es(cruce('la nota y si lo reconoce, como la página')[0])} y no ${es(elegida.n)}. Y sketch-rnn dibuja los 48 con más azar que su intento suelto: por eso uno cualquiera da ${es(cruce('nadie: uno cualquiera')[1])} y no ${es(contra('nuestra1', 'suya1').s)}.`,
      `Con los dibujos de Google elegidos por la nuestra se reconocen ${es(masQuePagina[0])} más de cada 100 (de ${es(masQuePagina[1])} a ${es(masQuePagina[2])}) que en la página, donde son ${es(elegida.n)}.`,
      'La cuenta de probabilidad es, en cada red, la que mejor le va de las tres que se probaron.',
      'Lo dice solo el juez de fotos. Estos dibujos no los han visto los revisores.',
    ]),
    'Todo lo que puede inclinar la balanza a un lado o a otro, y los dibujos, en [`resultados/sketch-rnn/`](../../resultados/sketch-rnn/LEEME.md).',
  ];
})();

export default {
  titulo: 'La que dibuja, medida entera',
  resumen: `A medio dibujo adivina qué es el ${es(aMedias.red)} % de las veces; buscando el más parecido entre un millón, el ${es(aMedias.rival)} %. Terminando dibujos gana a sketch-rnn, la red de Google, si las dos hacen 48 y eligen uno: se reconocen ${es(elegida.n)} de cada 100, y de la otra, ${es(elegida.s)}. Con un solo intento gana la de Google, que dibuja mejor; la nuestra gana por saber elegir. Quien dice que dibuja mejor que nuestra primera red son otras IA, no personas.`,
  cuerpo: [
    '![Aciertos según lo visto](../figuras/adivina.svg)',
    ...examen,
    ...decisiones(loQueSeQuita, cortes),
    ...intentos,
    ...contraLaPrimera,
    ...contraGoogle,
    ...fallos(dibujo),
  ],
};
