// docs/resultados/repetido.md: la segunda medida y lo entrenado otra vez desde cero
import fs from 'node:fs';
import zlib from 'node:zlib';
import { lee, repetidas, ruta } from '../../pruebas/comun.mjs';
import { casos, red, va } from './anda.mjs';
import { decide } from './caza.mjs';
import { corta, enumera, es, json, lista, porCien, tabla } from './comun.mjs';

const otraVez = (n) => ['Una vez', 'Dos veces', 'Tres veces', 'Cuatro veces', 'Cinco veces'][n - 1];
const columnas = (l) => l.map((_, i) => (l.length > 1 ? `Repetida ${i + 1}` : 'Repetida'));

export const otra = json('resultados/segunda-medida.json');
const { examen, futuros, sin_no_repetir: sinNoRepetir } = otra.decide;
const segundaMedida = [
  '## Segunda medida',
  otra.que,
  `Hecha el ${otra.fecha}, en ${otra.maquina}. Los datos, en [\`resultados/segunda-medida.json\`](../../resultados/segunda-medida.json).`,
  lista([
    otra.motores.que,
    [
      `La que caza, ${examen.que}.`,
      `Gana ${examen.gana} de ${examen.de}, en ${es(examen.segundos)} s de media (mínimo posible, ${es(examen.minimo)}).`,
      `Yendo directas, sin red, ganan ${examen.directas}.`,
      'Cada partida, en `resultados/semilla-2026/`.',
    ],
    `La que caza, sin la regla de no repetir situación: ${sinNoRepetir.sin} de 160 en vez de ${sinNoRepetir.con}. ${sinNoRepetir.nota}`,
    `La que anda, ${otra.cuerpo.que}.`,
    [
      'La que dibuja.',
      ...corta(
        otra.dibujo.que,
        'Con la tercera red',
        'Con la segunda red',
        'Con memoria',
        'De la primera red',
      ),
    ],
  ]),
  `La que caza, ${futuros.que.toLowerCase()}:`,
  tabla(
    ['Futuros', 'Gana'],
    futuros.x.map((x, i) => [x, `${futuros.y[i]} de 160`]),
  ),
];

const [con, sin] = ['con', 'sin'].map(repetidas);
/** Lo que ganan las tres que reciben el dato del terreno, y las tres que no. */
export const cazan = { con: con.map((c) => c.con.gana), sin: sin.map((c) => c.con.gana) };
const cazaDeNuevo = (() => {
  const pagina = {
    con: decide.examen.filas[0],
    sola: decide.examen.filas[2],
    partidas: decide.curva[0].x.at(-1),
  };
  const seg = (c) => (c.gana ? es(c.segundos, 1) : '');
  const fila = (que, terreno) => (x) => [
    que,
    terreno,
    x.partidas,
    x.con.gana,
    seg(x.con),
    x.sola.gana,
  ];
  const conDato = [pagina.con.gana, ...cazan.con];
  const deIgualesPasos = sin.find((x) => x.mismosPasos);
  const las = ['', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete'];
  const laQueMas = Math.max(...sin.map((x) => x.partidas));
  const laQueMenos = Math.min(...con.map((x) => x.partidas));
  return [
    '### La que caza, con el dato del terreno y sin él',
    'La receta de la página, entera, dándole o no calculado el terreno que le queda a la presa. A las que no, se les sigue dando quién llega antes a cada sitio. Imaginan 1.200 futuros, en las mismas 480 partidas.',
    tabla(
      [
        'Red',
        '¿Recibe el terreno?',
        'Partidas de práctica',
        'Gana',
        'Segundos',
        'Gana sin imaginar',
      ],
      [
        fila('La de la página', 'sí')(pagina),
        ...con.map(fila('Repetida', 'sí')),
        ...sin.map(fila('Repetida', 'no')),
      ],
    ),
    lista([
      `Con el dato ganan entre ${Math.min(...conDato)} y ${Math.max(...conDato)}; sin él, entre ${Math.min(...cazan.sin)} y ${Math.max(...cazan.sin)}.`,
      `La de ${es(deIgualesPasos.partidas)} partidas dio casi los mismos pasos por fase que la de la página. Las otras ${las[con.length + sin.length - 1]} repetidas se cortan por tiempo, y por eso unas practican más partidas que otras.`,
      `No es eso lo que separa a los dos grupos: ${es(laQueMas)} partidas de práctica sin el dato dan menos que ${es(laQueMenos)} con él.`,
      'La primera vez medimos 266 y no valía, porque aquella red había entrenado menos (ver [Lo que salió mal](../LO-QUE-SALIO-MAL.md#el-reloj-engañó-a-una-comparación)).',
    ]),
    'Las partidas y los pesos, en `resultados/desde-cero/` y `decide/entrenamiento/medidas/sinterreno-igual/`.',
  ];
})();

const repeticiones = (clase) =>
  fs
    .readdirSync(ruta('resultados/desde-cero'))
    .filter((d) => d.startsWith(`${clase}-`))
    .sort()
    .map((d) => `resultados/desde-cero/${d}`);
const andan = repeticiones('anda').map((d) => ({
  ...json(`${d}/examen.json`),
  fase1: json(`${d}/primera-fase.json`),
}));
/** A cuántos metros por segundo van las repetidas. */
export const van = andan.map((x) => x.sorteados_5.media);
const andaDeNuevo = (() => {
  const practicaron = andan.filter((x) => x.sorteados_cruz2);
  const filas = [
    ...casos.filter(([k]) => k !== 'cruz'),
    ['sin', 'Sin mensajes entre piezas'],
    ['seco', '5 patas, sin nada de azar en los gestos'],
  ];
  return [
    '### La que anda',
    `${otraVez(andan.length)} más, desde cero, con las mismas órdenes y, desde la segunda, otra semilla. Las semillas, en [\`resultados/desde-cero/\`](../../resultados/desde-cero/LEEME.md). En metros por segundo y, entre paréntesis, cuántos de 192 casi se paran.`,
    tabla(
      ['Caso', 'La de la página', ...columnas(andan)],
      [
        ...filas.map(([k, q]) => [
          q,
          ...[red, ...andan].map((x) => va(x[k] ?? x[`sorteados_${k}`])),
        ]),
        [
          '5 patas, al acabar la primera fase',
          va(andan[0].fase1.original),
          ...andan.map((x) => va(x.fase1.nueva)),
        ],
      ],
    ),
    lista([
      'Con el azar con el que acabaron de practicar, todas andan, y todas se paran si se les cortan los mensajes.',
      `Pero no todas van igual de deprisa: la de la página, a ${es(red.sorteados_5.media)}, y las repetidas, a ${enumera(van)}. La diferencia ya estaba al acabar la primera fase.`,
      `Sin nada de azar en los gestos, las repetidas aguantan mucho peor: casi se paran ${enumera(andan.map((x) => x.sorteados_seco.parados))} cuerpos de 192, y en la de la página, ${red.sorteados_seco.parados}.`,
      'Lo que sí sale siempre es levantarse: está en [Quién se levanta si empieza volcada](la-que-anda.md#quién-se-levanta-si-empieza-volcada).',
      ...(practicaron.length
        ? [
            `Con las rodillas cruzadas y 41 millones de decisiones más, la de la página va a ${es(red.sorteados_cruz2.media)} y la repetida que también practicó, a ${enumera(practicaron.map((x) => x.sorteados_cruz2.media))}.`,
          ]
        : []),
    ]),
    'Los pesos y los 192 cuerpos de cada caso, en `resultados/desde-cero/`.',
  ];
})();

// Las repetidas llegan a la vuelta 30.000 y no se duermen: se comparan con la nuestra en esa vuelta
const nuestra = (() => {
  const { herida_en_100: herida, sin_herida: sinHerida } = json(
    'entrenamiento/examen/examen.json',
  ).con;
  const [, campos, ...filas] = zlib
    .gunzipSync(lee('entrenamiento/examen/casos_con.csv.gz'))
    .toString()
    .trim()
    .split('\n')
    .map((l) => l.split(','));
  const [brazo, forma, paso, leida] = ['brazo', 'forma', 'paso', 'se_lee_como'].map((c) =>
    campos.indexOf(c),
  );
  const alPaso = (p) => ({
    media: herida[`paso_${p}`].media,
    llegan_a_0_90: herida[`paso_${p}`].bien,
    se_reconocen: filas.filter((f) => f[brazo] === 'A' && +f[paso] === p && f[forma] === f[leida])
      .length,
  });
  return {
    casos: herida.paso_100.casos,
    herida: herida.linea_base_herida_sin_actuar.media,
    paso_100: alPaso(100),
    paso_200: alPaso(200),
    paso_2000: alPaso(2000),
    sin_tocar_paso_2000: sinHerida.paso_2000,
  };
})();
const escriben = repeticiones('escribe').map((d) => json(`${d}/examen.json`));
/** Cuántas letras de las 2.304 llegan a 0,90, 100 pasos después de la herida. */
export const letrasDeNuevo = {
  nuestra: nuestra.paso_200.llegan_a_0_90,
  otras: escriben.map((x) => x.paso_200.llegan_a_0_90),
};
const escribeDeNuevo = (() => {
  const todas = [nuestra, ...escriben];
  const fila = (que, cual) => [que, ...todas.map(cual)];
  return [
    '### La que escribe',
    `${otraVez(escriben.length)} más, desde cero, con las mismas órdenes y otras semillas. El examen es el mismo: ${es(nuestra.casos)} heridas. En tanto por ciento de parecido con la forma que toca.`,
    'Las repetidas llegan hasta la vuelta 30.000 y no se duermen. Por eso se comparan con la nuestra en esa vuelta, y no con la de la página, que siguió hasta la 51.000 y se duerme.',
    tabla(
      ['Momento', 'La nuestra, en la vuelta 30.000', ...columnas(escriben)],
      [
        fila('Recién crecida', (x) => porCien(x.paso_100.media)),
        fila('Recién herida', (x) => porCien(x.herida)),
        fila('100 pasos después', (x) => porCien(x.paso_200.media)),
        fila('1.900 pasos después', (x) => porCien(x.paso_2000.media)),
        fila('Paso 2.000, sin haberla tocado', (x) => porCien(x.sin_tocar_paso_2000.media)),
        fila(
          'Se reconocen, 1.900 pasos después',
          (x) => `${es(x.paso_2000.se_reconocen)} de ${es(nuestra.casos)}`,
        ),
        fila('Llegan a 0,90, recién crecidas', (x) => x.paso_100.llegan_a_0_90),
        fila('Llegan a 0,90, 100 pasos después', (x) => x.paso_200.llegan_a_0_90),
        fila('Llegan a 0,90, 1.900 pasos después', (x) => x.paso_2000.llegan_a_0_90),
      ],
    ),
    'A los 100 pasos las repetidas se curan parecido de media, pero llegan a 0,90 bastantes menos. Al final es al revés: aguantan mejor que la nuestra. Los pesos y las heridas, una a una, en `resultados/desde-cero/`.',
  ];
})();

export default {
  titulo: 'Lo repetido: medido y entrenado otra vez',
  resumen: `Hay dos clases de repetición. La segunda medida vuelve a examinar en otra máquina a la que anda, la que dibuja y la que caza, y las cifras se sostienen; la que escribe se repitió aparte, con una de cada cuatro heridas y la red de la vuelta 30.000. Lo otro es entrenarlas otra vez desde cero: la que caza sale casi igual, la que escribe se cura parecido y la que anda sale peor las ${otraVez(andan.length).toLowerCase()}. La que dibuja y la red del mundo grande no se han vuelto a entrenar.`,
  cuerpo: [
    ...segundaMedida,
    '## Entrenadas otra vez desde cero',
    'Con las recetas de este repositorio. Salen otras redes, con otros números, y se examinan con los mismos casos que las de la página.',
    ...cazaDeNuevo,
    ...andaDeNuevo,
    ...escribeDeNuevo,
  ],
};
