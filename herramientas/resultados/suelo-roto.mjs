// El suelo roto de la que anda, contra una fórmula: un apartado de docs/resultados/la-que-anda.md
import zlib from 'node:zlib';
import { lee } from '../../pruebas/comun.mjs';
import { json, lista, signos, tabla } from './comun.mjs';

const DIR = 'cuerpo/entrenamiento/terreno';
// examen[quién][patas que pierde][suelo][dureza]: los 192 cuerpos, uno a uno
const examen = JSON.parse(zlib.gunzipSync(lee(`${DIR}/examen/final.json.gz`)));
const RED = 'red:ex_red.bin:.05:1.9';
const FORMULA = 'regla:ex_regla.txt';
const OTRA = 'red:ex_s10.bin:.05:1.9'; // la candidata que no se eligió
const SIEMPRE = 'red:pub.bin:.15:1';
const MUDA = 'muda:ex_red.bin:.05:1.9';
const SUELOS = {
  bloques: 'Bloques',
  grietas: 'Grietas',
  piedras: 'Piedras',
  roto: 'Todo a la vez',
};
const DUREZAS = ['0.2', '0.4', '0.6', '0.8', '1'];
const PATAS = ['Con todas', 'Pierde una', 'Pierde dos', 'Se queda en tres'];

const cuerpos = (quien, patas, suelos, dureza) =>
  suelos.flatMap((suelo) => examen[quien][patas][suelo][dureza]);
const cruza = (l) => l.map((c) => c.cruza);
const cuantos = (l) => l.reduce((a, b) => a + b, 0);
const llega = (l) => l.filter((c) => c.x >= 6).length;
/** Lo que hacen la red y la fórmula con los mismos cuerpos, en los mismos suelos. */
const duelo = (patas, suelos, dureza, vale = () => true) => {
  const [red, formula] = [RED, FORMULA].map((quien) =>
    cuerpos(quien, patas, suelos, dureza).filter(vale),
  );
  const cual = [cruza(red), cruza(formula)];
  return {
    cual,
    casos: red.length,
    red: cuantos(cual[0]),
    formula: cuantos(cual[1]),
    arrastras: [llega(red), llega(formula)],
    ...signos(...cual),
  };
};
// las dos preguntas que se escribieron antes de medir. A las tres patas que quedan las separa un
// hueco de media vuelta o más cuando están todas al mismo lado del cuerpo
const todoALaVez = duelo('0', ['roto'], '0.6');
const enTres = duelo('3', ['bloques', 'piedras'], '0.6');
const rodean = duelo('3', ['bloques', 'piedras'], '0.6', (c) => c.hueco < 180);
const aUnLado = duelo('3', ['bloques', 'piedras'], '0.6', (c) => c.hueco >= 180);

/** Unas carreras de la película: cuántas veces llega cada una. */
function lasCarreras(fichero) {
  const { carreras } = json(`${DIR}/examen/${fichero}`);
  const cual = [carreras.map((c) => +(c.ella > 0)), carreras.map((c) => +(c.otra > 0))];
  return {
    cual,
    casos: carreras.length,
    red: cuantos(cual[0]),
    formula: cuantos(cual[1]),
    ...signos(...cual),
  };
}
const carrera = lasCarreras('carrera.json');
const deAntes = lasCarreras('carrera-antes.json');
/** Cuántas veces llegan, en esas mismas carreras, dos fórmulas buscadas solo para ese suelo. */
export const buscadasParaEsto = Object.values(
  json(`${DIR}/examen/carrera-otras-formulas.json`).formulas,
).map(({ llega }) => llega.filter(Boolean).length);
/** De cada 100, cuántos cruzan bloques y piedras en cada dureza: para la figura. */
export const porDureza = (patas) =>
  DUREZAS.map((dureza) => {
    const { casos, red, formula } = duelo(patas, ['bloques', 'piedras'], dureza);
    return { dureza: +dureza, casos, red: (100 * red) / casos, formula: (100 * formula) / casos };
  });
/** Lo que el resumen toma de aquí. */
export const sueloRoto = { carrera, todoALaVez, enTres };

// las 80 casillas: gana quien cruza 20 más, si además no puede ser azar
const casillas = Object.keys(SUELOS).flatMap((suelo) =>
  PATAS.flatMap((_, patas) =>
    DUREZAS.map((dureza) => ({ suelo, patas, dureza, ...duelo(`${patas}`, [suelo], dureza) })),
  ),
);
const ganan = (c) => Math.abs(c.red - c.formula) >= 20 && c.p < 0.05;
const deLaRed = casillas.filter((c) => ganan(c) && c.red > c.formula).length;
const deLaFormula = casillas.filter((c) => ganan(c) && c.formula > c.red);
if (deLaFormula.length !== 1) throw new Error('la fórmula ya no gana en una sola casilla');
const [suya] = deLaFormula;

const enLaPregunta = (quien, patas, suelos) => cuantos(cruza(cuerpos(quien, patas, suelos, '0.6')));
const conOtra = [
  enLaPregunta(OTRA, '0', ['roto']),
  enLaPregunta(OTRA, '3', ['bloques', 'piedras']),
];
if (todoALaVez.formula - conOtra[0] < 20)
  throw new Error('con la otra candidata, la fórmula ya no ganaría la primera pregunta');
const grietas = (quien) => cuantos(cruza(cuerpos(quien, '0', ['grietas'], '0.4')));
const llano = (quien) => cuantos(cruza(cuerpos(quien, '0', ['llano'], '0')));
const fila = (que, d, gana) => [que, d.casos, d.red, d.formula, d.solaUna, d.solaOtra, gana];

export const porSueloRoto = [
  '## Por suelo roto',
  'Bloques, grietas y piedras, y las patas que se le van soltando por el camino. Aquí la mueve otra versión de la misma red, que siguió practicando en estos suelos: primero sola, después copió a una fórmula y luego siguió sola otra vez. La rival es esa fórmula, con los números buscados otra vez.',
  '### Cómo se mide',
  lista([
    'Cruza quien avanza 6 metros en 15 segundos, de pie cuatro de cada cinco instantes. Si pierde patas, los metros y los segundos se cuentan desde que se suelta la última.',
    'Son 192 cuerpos por casilla, de cuatro, cinco y seis patas, cada uno en un terreno que nadie ha pisado. Los mismos cuerpos, terrenos y patas para las dos.',
    'Ninguna ve lo que tiene delante. Las dos notan a qué altura está el suelo bajo cada extremo y si lo tocan.',
    'La fórmula lleva un reloj común, el rumbo en cada pata y reflejos: levanta más si tropieza, tantea si no encuentra suelo y espera a que el pie apoye. Son tres juegos de 45 números, según las patas que le queden, los mejores de cinco búsquedas en estos mismos suelos.',
    'Los suelos y lo que cuenta como ganar se escribieron antes, y se fueron precisando sin haber medido con la semilla del examen. La segunda pregunta se añadió tras mirar otros terrenos. Todo, con su hora, en [`ANTES_DE_MEDIR.md`](../../cuerpo/entrenamiento/terreno/ANTES_DE_MEDIR.md). El examen se pasó una vez.',
  ]),
  '### Qué sale',
  '![Cuántos cruzan según lo rotos que estén los suelos](../figuras/suelo-roto.svg)',
  tabla(
    ['Qué se mide', 'Casos', 'La red', 'La fórmula', 'Solo la red', 'Solo la fórmula', 'Gana'],
    [
      fila(
        'La carrera de la película: las dos en tres patas que rodean el cuerpo, por bloques de hasta 34 cm',
        carrera,
        'la red',
      ),
      fila(
        'Primera pregunta: todo a la vez, dureza 0,6, con todas las patas',
        todoALaVez,
        'empate',
      ),
      fila(
        'Segunda: bloques y piedras, dureza 0,6, hasta quedarse en tres patas',
        enTres,
        'la red',
      ),
      fila('De esos, si las tres rodean el cuerpo', rodean, 'la red'),
      fila('De esos, si quedan todas a un lado', aUnLado, 'empate'),
    ],
  ),
  lista([
    'La carrera no es un promedio: es en el suelo donde más se separan y en tres patas que rodean el cuerpo. La fórmula corre con las patas donde la red las ha vuelto a poner, y así llega menos veces que recién montada: 10 de 60 y 23 de 60, con otras semillas y antes del examen. De esa prueba solo queda el apunte.',
    `Las dos salen quietas, una al lado de la otra y ya con tres patas. Hasta la versión 35 de la página echaban a andar mientras las perdían, y la fórmula salía de más atrás: llegaban ${deAntes.red} y ${deAntes.formula} de ${deAntes.casos}.`,
    `Dos fórmulas buscadas solo para esa carrera llegan poco más que la de siempre: ${buscadasParaEsto.join(' y ')} de ${carrera.casos}, y la de siempre, ${carrera.formula}. Las buscó quien juzga el proyecto, no quien entrenó la red.`,
    `En la primera pregunta, la regla escrita pedía cruzar 20 más. Son ${todoALaVez.formula - todoALaVez.red}, y a favor de la fórmula: por esa regla es un empate, y con la prueba de los signos sola ganaría la fórmula.`,
    `En la segunda, contando también a quien llega a los 6 metros a rastras, ${enTres.arrastras[0]} y ${enTres.arrastras[1]}.`,
    `De las ${casillas.length} casillas de abajo gana la red en ${deLaRed} y la fórmula en ${deLaFormula.length}: ${SUELOS[suya.suelo].toLowerCase()}, dureza ${suya.dureza.replace('.', ',')}, perdiendo una pata, ${suya.formula} contra ${suya.red}. En las otras ${casillas.length - deLaRed - 1} empatan. Ganar ahí es cruzar 20 más y que no pueda ser azar.`,
  ]),
  'Cuántos cruzan de 192, la red y la fórmula, según la dureza del suelo:',
  tabla(
    ['Suelo', 'Patas', ...DUREZAS.map((d) => d.replace('.', ','))],
    Object.entries(SUELOS).flatMap(([suelo, nombre]) =>
      PATAS.map((patas, i) => [
        nombre,
        patas,
        ...DUREZAS.map((dureza) => {
          const c = casillas.find((x) => x.suelo === suelo && x.patas === i && x.dureza === dureza);
          return `${c.red} y ${c.formula}`;
        }),
      ]),
    ),
  ),
  '### Lo que no demuestra',
  lista([
    'Que una fórmula no pueda con el suelo roto. Con todas las patas van casi iguales, y con grietas de 37 centímetros o más no puede ninguna de las dos. La ventaja de la red está en bloques y piedras, y crece cuantas menos patas quedan.',
    `Que una sola red lo haga todo. En doce entrenamientos que lo intentaron, ninguna llegó: la que mejor cruzaba andaba peor con varios centros y se levantaba menos. Por eso «La que anda» lleva varias versiones de la misma red. La de siempre, en estos suelos, con todas las patas y dureza 0,6, cruza ${enLaPregunta(SIEMPRE, '0', ['bloques'])} de 192 en bloques y ${enLaPregunta(SIEMPRE, '0', ['piedras'])} en piedras; la nueva, ${enLaPregunta(RED, '0', ['bloques'])} y ${enLaPregunta(RED, '0', ['piedras'])}.`,
    `Que se eligiera siguiendo las reglas al pie de la letra. Había dos candidatas, y la que va en la página incumple una de las tres condiciones que se habían escrito para quedársela: en otros terrenos cruzaba 17 cuerpos menos que la otra en la segunda pregunta, y el tope era 10. Se eligió porque la otra se perdía en las grietas: con dureza 0,4 cruza ${grietas(OTRA)}, y la fórmula, ${grietas(FORMULA)}. El examen midió a las dos. Con la otra, la segunda pregunta saldría igual, ${conOtra[1]}. La primera, no: la habría ganado la fórmula, ${todoALaVez.formula} a ${conOtra[0]}, y con la elegida es un empate.`,
  ]),
  `En llano cruzan ${llano(RED)} de 192 la red y ${llano(FORMULA)} la fórmula. Con los mensajes entre piezas cortados, la red cruza en llano ${llano(MUDA)}. Los programas, cada cuerpo y los entrenamientos, en [\`${DIR}/\`](../../${DIR}/LEEME.md).`,
];
