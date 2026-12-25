// Las frases de la que anda por suelo roto: la pantalla «Por suelo roto», la carrera de la película
// y el botón. Las cuentas se hacen desde el examen entero, cuerpo a cuerpo, y desde las carreras,
// una a una.
import { lee, texto } from '../comun.mjs';
import { AHORA, CASO, DATOS, DISENO, json, REGISTROS, signos, suma } from './medidas.mjs';

const DIR = 'cuerpo/entrenamiento/terreno';
/** Las cifras de una frase que además afirma algo, si lo que afirma es verdad. */
const si = (cierto, cifras) => (cierto ? cifras : cifras.map(() => NaN));

// ---------- el examen ----------
// de cada uno, cuatro casos de patas perdidas (ninguna, una, dos y hasta quedarse en tres), y en
// cada caso, cada suelo con sus durezas: una lista con los 192 cuerpos
const examen = json(`${DIR}/examen/final.json.gz`);
const [RED, MUDA, DE_ANTES] = [
  'red:ex_red.bin:.05:1.9',
  'muda:ex_red.bin:.05:1.9',
  'red:pub.bin:.15:1',
];
const [REGLA, REGLA_DE_ANTES] = ['regla:ex_regla.txt', 'antes'];
const COLUMNAS = [RED, REGLA, DE_ANTES, REGLA_DE_ANTES, MUDA]; // las de la tabla
const CLASES = ['bloques', 'grietas', 'piedras', 'roto'];
const DUREZAS = [0.2, 0.4, 0.6, 0.8, 1];
const PERDIENDO = [0, 1, 2, 3];
const EN_TRES = 3; // el caso de quedarse en tres
const cuerpos = (quien, patas, clase, dureza) => examen[quien][patas][clase][dureza];
const cruzan = (l) => l.filter((c) => c.cruza).length;
const casilla = (quien, patas, clase, dureza) => cruzan(cuerpos(quien, patas, clase, dureza));
export const CASOS = cuerpos(RED, 0, 'bloques', 0.6).length;

// qué es cruzar: lo que se escribió antes de medir, si lo cumplen los que cruzan y nadie más
const reglas = texto(`${DIR}/ANTES_DE_MEDIR.md`);
const [metros, segundos, dePie] = reglas
  .match(/cruzar: (\d+) metros en (\d+) segundos y de pie el (\d+) % del tiempo/)
  .slice(1)
  .map(Number);
const todos = Object.values(examen).flatMap((patas) =>
  Object.values(patas).flatMap((clases) =>
    Object.values(clases).flatMap((durezas) => Object.values(durezas).flat()),
  ),
);
const seCumple = todos.every((c) => !!c.cruza === (c.x >= metros && 100 * c.pie >= dePie));
const [META, LIMITE] = seCumple ? [metros, segundos] : [NaN, NaN];
const DE_CADA_CINCO = [dePie / 20, 5]; // instantes de pie
const NACE_CON = [...new Set(cuerpos(RED, 0, 'bloques', 0.6).map((c) => c.n))].sort();
const nacen = (n) => cuerpos(RED, 0, 'bloques', 0.6).filter((c) => c.n === n).length / CASOS;
// a los de cuatro patas les pasa lo mismo en los tres casos en los que se pierden
const deCuatro = (patas) =>
  JSON.stringify(cuerpos(RED, patas, 'bloques', 0.6).filter((c) => c.n === 4));
const esLoMismo = [2, 3].every((patas) => deCuatro(patas) === deCuatro(1));

// ---------- los duelos ----------
/** Dos listas con los mismos cuerpos, y cuántos más tiene que cruzar una para decir que gana. */
function duelo(deLaRed, deLaFormula, ventaja) {
  const solo = (a, b) => a.filter((c, i) => c.cruza && !b[i].cruza).length;
  const [red, regla] = [cruzan(deLaRed), cruzan(deLaFormula)];
  const [sola, solaOtra] = [solo(deLaRed, deLaFormula), solo(deLaFormula, deLaRed)];
  const gana = Math.abs(red - regla) >= ventaja && signos(sola, solaOtra) < 0.05;
  return {
    de: deLaRed.length,
    red,
    regla,
    sola,
    solaOtra,
    quien: !gana ? 'Empate' : red > regla ? 'Gana la red' : 'Gana la fórmula',
  };
}
const [masEnLaPrimera, masEnLaSegunda, casualidad] = [
  /cruza al menos (\d+) más que la fórmula/,
  /cruce al menos (\d+) más de 384/,
  /prueba de los signos \(p < 0,(\d+)\)/,
].map((r) => +reglas.match(r)[1]);
const entre = (patas, clase, dureza, ventaja) =>
  duelo(cuerpos(RED, patas, clase, dureza), cuerpos(REGLA, patas, clase, dureza), ventaja);
const primera = entre(0, 'roto', 0.6, masEnLaPrimera);
// bloques y piedras, en tres patas; y partida según cómo quedan las tres: con un hueco de media
// vuelta o más están todas a un lado
const escombros = (quien) =>
  ['bloques', 'piedras'].flatMap((clase) => cuerpos(quien, EN_TRES, clase, 0.6));
const [deLaRed, deLaFormula] = [RED, REGLA].map(escombros);
const segunda = duelo(deLaRed, deLaFormula, masEnLaSegunda);
const segun = (si) => duelo(...[deLaRed, deLaFormula].map((l) => l.filter(si)), Infinity);
const rodean = segun((c) => c.hueco < 180);
const aUnLado = segun((c) => c.hueco >= 180);
const llegan = (l) => l.filter((c) => c.x >= META).length;
// las 80 casillas, por el orden de la página. frases.test.mjs las recorre tocando los mandos
export const CASILLAS = CLASES.flatMap((clase, c) =>
  PERDIENDO.flatMap((patas) =>
    DUREZAS.map((dureza, u) => ({
      ...{ clase, c, patas, dureza, u },
      ...entre(patas, clase, dureza, masEnLaPrimera),
      luces: {
        red: cuerpos(RED, patas, clase, dureza),
        regla: cuerpos(REGLA, patas, clase, dureza),
        ayer: cuerpos(DE_ANTES, patas, clase, dureza),
      },
      soloCuantos: {
        vieja: casilla(REGLA_DE_ANTES, patas, clase, dureza),
        muda: casilla(MUDA, patas, clase, dureza),
      },
    })),
  ),
);
const cuantas = (quien) => CASILLAS.filter((x) => x.quien === quien).length;
// la casilla con la que se abre la pantalla: bloques, dureza 0,6 y en tres patas
const alAbrir = (quien) => casilla(quien, EN_TRES, 'bloques', 0.6);

// ---------- los suelos, en centímetros ----------
// de las cuentas de terreno.h: por cuánto se multiplica la dureza y, si lo hay, de dónde se parte
const pinta = texto(`${DIR}/terreno.h`);
const medidas = (r) =>
  pinta
    .match(r)
    .slice(1)
    .map((x) => 100 * x);
const [desnivelRoto, desnivel] = medidas(/desnivel = .*\? (\.\d+)f : (\.\d+)f\) \* dureza/);
const [grietaRoto, crecenRoto, grieta, crecen] = medidas(
  /\(todo \? (\.\d+)f \+ (\.\d+)f \* dureza : (\.\d+)f \+ (\.\d+)f \* dureza\)/,
);
const [piedraRoto, piedra] = medidas(/alto = .*\? (\.\d+)f : (\.\d+)f\) \* dureza/);
const [fondo] = medidas(/HONDO = (\.\d+)f/);
const [deEntrada, porDureza] = pinta
  .match(/HONDO \* fminf\(1, (\.\d+)f \+ ([\d.]+)f \* dureza\)/)
  .slice(1)
  .map(Number);
const hondo = (dureza) => fondo * Math.min(1, deEntrada + porDureza * dureza);
const escalon = (dureza) => desnivel * dureza;
// con todo a la vez hay bloques y piedras: la cifra que se da es la del más alto
const masAlto = Math.max(desnivelRoto, piedraRoto);
/** Cómo llama la tabla a un suelo en una pantalla ancha, y en un móvil. */
export const FILAS = {
  bloques: [['escalones de hasta # cm', (u) => [escalon(u)]]],
  grietas: [['grietas de # cm', (u) => [grieta + crecen * u]]],
  piedras: [
    ['piedras de hasta # cm, a veces unas sobre otras', (u) => [piedra * u]],
    ['piedras de hasta # cm, apiladas', (u) => [piedra * u]],
  ],
  roto: [
    [
      'grietas de hasta # cm, y bloques y piedras de hasta #',
      (u) => [grietaRoto + crecenRoto * u, masAlto * u],
    ],
    ['grietas de hasta # cm y bloques', (u) => [grietaRoto + crecenRoto * u]],
  ],
};
/** Las filas de la tabla, por el orden de la página. Dos iguales del todo solo salen una vez. */
const tabla = CLASES.flatMap((clase) =>
  FILAS[clase].flatMap(([nombre, centimetros]) => {
    const filas = PERDIENDO.flatMap((patas) =>
      DUREZAS.map((dureza) => [
        `${nombre} | # | # | # | # | #`,
        [...centimetros(dureza), ...COLUMNAS.map((quien) => casilla(quien, patas, clase, dureza))],
      ]),
    );
    return [...new Map(filas.map((f) => [JSON.stringify(f), f])).values()];
  }),
);
const enLlano = (patas) => [RED, REGLA, DE_ANTES].map((quien) => casilla(quien, patas, 'llano', 0));

// ---------- la carrera de la película ----------
// de cada una, a los cuántos segundos llega ella y a los cuántos la fórmula, y 0 si no llega. Las
// de antes son las de la salida que hubo hasta la versión 35 de la página
const [carreras, carrerasDeAntes] = ['carrera', 'carrera-antes'].map(
  (f) => json(`${DIR}/examen/${f}.json`).carreras,
);
const llega = (quien, l = carreras) => l.filter((c) => c[quien] > 0).length;
const [ella, laFormula] = ['ella', 'otra'].map((quien) => llega(quien));
const soloElla = carreras.filter((c) => c.ella > 0 && !(c.otra > 0)).length;
const soloLaFormula = carreras.filter((c) => c.otra > 0 && !(c.ella > 0)).length;
const cien = (n) => (100 * n) / carreras.length;
// la página no espera siempre a los 15 segundos: si ninguna ha llegado y ya no avanzan, corta. A
// qué segundo lo haría en cada carrera, y 0 si no lo hace, está en otro fichero
const { cortes } = json(`${DIR}/examen/carrera-cortes.json`);
const cortadas = (quien) => carreras.filter((c, i) => cortes[i] && cortes[i] < c[quien]).length;
const [LIMITE_DE_LA_PAGINA, desdeCuando, sinAvanzar] = texto('web/cuerpo.js')
  .match(/c\.t > (\d+) \|\| \(c\.t > (\d+) && c\.t - \(c\.tm \|\| 0\) > ([\d.]+)\)/)
  .slice(1)
  .map(Number);
const [NACE, PIERDE] = [5, 2]; // con cuántas patas sale el cuerpo y cuántas pierde
const LE_QUEDAN = NACE - PIERDE;
const sinCarrera = carreras.filter((c) => c.no); // ella no se puso de pie
// da y db: lo que se había adelantado cada una al salir. A la par es a menos de medio cuerpo, que
// mide 48 centímetros
const salenALaPar = carreras.every((c) => c.no || Math.abs(c.da - c.db) < 0.24);
const DUREZA = 0.8; // la de los bloques de la carrera
// dónde le saca más la red a la fórmula, de todas las casillas
const masSeparadas = CASILLAS.reduce((a, b) => (b.red - b.regla > a.red - a.regla ? b : a));
const esLaDeLaCarrera =
  masSeparadas.clase === 'bloques' &&
  masSeparadas.dureza === DUREZA &&
  masSeparadas.patas === EN_TRES;
// en qué versión se cambió la salida, y las carreras que se corrieron para ver si a la fórmula le
// cuesta que el cuerpo se haya vuelto a montar
const version = +texto(`${DIR}/examen/ORDEN-carrera.txt`).match(/cambia en la versión (\d+)/)[1];
const [trasMontarse, deMontadas, comoNacio, deNacidas] = reglas
  .match(/con otras semillas, (\d+) de (\d+) contra (\d+) de (\d+)/)
  .slice(1)
  .map(Number);

// ---------- la práctica ----------
// la red sale de estos entrenamientos, cada uno desde los pesos del anterior. Los pesos llevan al
// final cuántas decisiones han practicado y los registros las van apuntando, en millones: así se ve
// de qué punto del anterior sale cada uno. Si alguno no sale de ninguno, no hay cifra
const CADENA = 't1_b e1 e2 e3 e4 e5 e7 e8 e9 f2 g2 g3 g6 g7 abl_G s4 o1 s8 s9 s10 s11 s12'.split(
  ' ',
);
const vueltas = CADENA.map((f) =>
  [...texto(`${DIR}/registros/${f}.log`).matchAll(/^ *\d+ +([\d.]+)M .* min +([\d.]+)$/gm)].map(
    ([, millones, minuto]) => [+millones, +minuto],
  ),
);
// un registro apunta cada 20 vueltas, y la primera vez ya lleva 20
const saleDe = vueltas.map(([[primera], [segunda]]) => 2 * primera - segunda);
const deVariosCentros = lee('cuerpo/entrenamiento/libre/cadena/nueva.bin');
const yaSabia = deVariosCentros.readDoubleLE(deVariosCentros.length - 8) / 1e6;
const casi = (a, b) => Math.abs(a - b) < 0.03;
const quedan = vueltas.map((v, i) => {
  const [, minuto] =
    i === CADENA.length - 1 ? v.at(-1) : (v.find(([m]) => casi(m, saleDe[i + 1])) ?? [0, NaN]);
  return minuto;
});
/** Los minutos de más que practicó, sobre lo que ya sabía la de varios centros. */
export const minutosDeMas = casi(yaSabia, saleDe[0]) ? Math.round(suma(quedan)) : NaN;
const nucleos = +texto(`${DIR}/ordenes/lanza_s12.sh`).match(/ -h (\d+) /)[1];
const numeros = lee(`${DIR}/examen/ex_red.bin`).length / 4;
const kb = (2 * numeros) / 1000; // en la página, dos bytes cada uno
const deLaRegla = texto(`${DIR}/examen/ex_regla.txt`).trim().split(/\s+/).length;
const porJuego = +texto(`${DIR}/regla.h`).match(/NREG = (\d+)/)[1];

export default [
  // la película y el botón
  ['El suelo se rompe para las #.', [2], DISENO],
  ['Las #, en # patas.', [2, LE_QUEDAN], DISENO],
  ['A la fórmula le faltan ${.cuerpo-faltan} m.', [], AHORA],
  ['Esta vez llegan las # casi a la vez.', [2], AHORA],
  ['Esta vez se atascan las #.', [2], AHORA],
  ['Así llega # de cada 100 veces. La fórmula, #.', [cien(ella), cien(laFormula)]],
  ['Las # pierden la misma pata. Arráncales otra.', [2], DISENO],
  ['Las #, sin patas.', [2], DISENO],

  // qué se mide
  ['El mismo suelo, cuerpo y patas de menos para las #.', [2], CASO],
  ['# ve lo que tiene delante.', [0], CASO],
  ['# cuerpos en cada caso.', [CASOS]],
  ['Cruza quien avanza # metros en # segundos, casi siempre de pie.', [META, LIMITE]],
  ['Cruza quien avanza # metros en # segundos.', [META, LIMITE]],
  [
    '# cuerpos en cada casilla, # de # patas, # de # y # de #, con medidas sorteadas.',
    [CASOS, ...NACE_CON.flatMap((n) => [nacen(n), n])],
  ],
  [
    'Se midió # sola vez, con terrenos que nadie había pisado, y las reglas se escribieron antes.',
    [1],
    CASO,
  ],
  [
    'Cruza quien avanza # metros en # segundos y está de pie al menos # de cada # instantes.',
    [META, LIMITE, ...DE_CADA_CINCO],
  ],
  ['# m, cruza', [META]],

  // las dos preguntas
  // la primera no la gana nadie, y así se cuenta: cruza más la fórmula, pero por menos de lo
  // pedido.
  // Se abre en bloques, en tres patas y con dureza 0,6; donde más se separan es ahí mismo, con 0,8
  ...[', # a #.', ': # a #.'].map((acaba) => [
    `Con todas las patas y todo a la vez cruza más la fórmula${acaba}`,
    si(primera.quien === 'Empate' && primera.regla > primera.red, [primera.regla, primera.red]),
  ]),
  ['Pedíamos # de ventaja para dar un ganador.', [masEnLaPrimera]],
  ['Las # preguntas, escritas antes de medir', [2], CASO],
  [
    `Todo a la vez, dureza #, con todas las patas (# cuerpos) | # | # | ${primera.quien === 'Empate' ? 'Sin ganador, por la regla de abajo' : primera.quien}`,
    [0.6, primera.de, primera.red, primera.regla],
  ],
  [
    `Bloques y piedras, dureza #, en # patas (# cuerpos) | # | # | ${segunda.quien}`,
    [0.6, 3, segunda.de, segunda.red, segunda.regla],
  ],
  [
    'De esos, con las # rodeando el cuerpo (# cuerpos) | # | # | ',
    [3, rodean.de, rodean.red, rodean.regla],
  ],
  [
    'De esos, con las # a un lado (# cuerpos) | # | # | ',
    [3, aUnLado.de, aUnLado.red, aUnLado.regla],
  ],
  [
    'En # patas, # cuerpos los cruza solo la red, y #, solo la fórmula.',
    [3, segunda.sola, segunda.solaOtra],
  ],
  [
    'Llegan a los # metros, aunque sea a rastras, # y #.',
    [META, llegan(deLaRed), llegan(deLaFormula)],
  ],
  ['La regla de la primera: gana quien cruce al menos # más.', [masEnLaPrimera]],
  ['La de la segunda: al menos # más.', [masEnLaSegunda]],
  [
    'En las #, además, la diferencia tiene que ser de las que la casualidad da menos de # veces de cada 100 (prueba de los signos, cuerpo a cuerpo).',
    [2, casualidad],
    CASO,
  ],
  [
    'La segunda se añadió después de ver, con otros terrenos, dónde se separaban, y se cambió # veces antes de medir: de perder una pata a quedarse en #, y a contar desde que se pierde la última.',
    [2, 3],
    'está contado, con sus horas, en ANTES_DE_MEDIR.md: a las 21:38 y a las 22:29',
  ],
  ['Los # cambios las separan más.', [2], 'está contado en ANTES_DE_MEDIR.md'],
  [
    'En la pantalla se dice que una gana si cruza al menos # más y pasa esa misma prueba.',
    [masEnLaPrimera],
  ],
  [
    'Son # casillas: gana la red en #, la fórmula en # y empatan en #.',
    [CASILLAS.length, ...['Gana la red', 'Gana la fórmula', 'Empate'].map(cuantas)],
  ],

  // la carrera
  [
    'La carrera de la película es otra prueba, en el suelo donde más gana ella y con las # patas alrededor del cuerpo: de # veces, ella llega # y la fórmula #.',
    si(esLaDeLaCarrera, [LE_QUEDAN, carreras.length, ella, laFormula]),
  ],
  [
    'La carrera de la película es otra prueba, en el suelo donde más gana: # de # veces, y la fórmula, #.',
    si(esLaDeLaCarrera, [ella, carreras.length, laFormula]),
  ],
  // con ese corte también se quedan fuera cuatro de la fórmula, y eso la página no lo dice
  [
    'En la película, si pasados # segundos # avanza durante #, se da por atascada sin esperar a los #; # de cada # veces, ella habría llegado después.',
    [desdeCuando, 0, sinAvanzar, LIMITE_DE_LA_PAGINA, cien(cortadas('ella')), 100],
  ],
  [
    'Bloques de hasta # centímetros: el suelo donde más se separan.',
    si(esLaDeLaCarrera, [escalon(DUREZA)]),
  ],
  [
    'Eso le cuesta más a la fórmula: con otras semillas y otra salida, recién montada llegaba # de # veces, y así, # de #.',
    [comoNacio, deNacidas, trasMontarse, deMontadas],
    'esas carreras no se guardaron: es lo que se apuntó, antes de medir, en ANTES_DE_MEDIR.md',
  ],
  [
    'Al romperse el suelo se queda quieta mientras pierde # patas, y las # que quedan rodean el cuerpo.',
    [PIERDE, LE_QUEDAN],
    CASO,
  ],
  [
    'Entonces sale a su lado la fórmula, a la misma altura, con el mismo cuerpo y las mismas # patas.',
    si(salenALaPar, [LE_QUEDAN]),
  ],
  [
    'Repetida # veces sin dibujarla, con el mismo programa que mueve la página, ella llega # y la fórmula #.',
    [carreras.length, ella, laFormula],
  ],
  ['Llega solo ella # veces, y solo la fórmula #.', [soloElla, soloLaFormula]],
  ['Aquí llegar es avanzar # metros en # segundos, sin mirar si va de pie.', [META, LIMITE], CASO],
  [
    'Una vez ella no se puso de pie y no hubo carrera; cuenta como que no llega #.',
    si(sinCarrera.length === 1, [llega('ella', sinCarrera) + llega('otra', sinCarrera)]),
  ],
  [
    'La salida se cambió en la versión #, y las reglas se escribieron antes de medirla: con la de antes, en la que echaban a andar mientras perdían las patas, eran # y # de #.',
    [
      version,
      llega('ella', carrerasDeAntes),
      llega('otra', carrerasDeAntes),
      carrerasDeAntes.length,
    ],
  ],

  // el marcador: la casilla con la que se abre la pantalla, bloques y en tres patas. Los «casos»
  // son las casillas: veinte suelos, cada uno con cuatro maneras de perder patas
  ['Cruza bloques en # patas. Contra una fórmula', [EN_TRES], CASO],
  [
    'Anda. Cruza bloques en # patas | # # de # | # # de #, una fórmula con reflejos',
    [
      EN_TRES,
      ...[RED, REGLA].flatMap((quien) => [(100 * alAbrir(quien)) / CASOS, alAbrir(quien), CASOS]),
    ],
  ],
  [
    'En llano corre más la otra. En roto, # a # y # empates.',
    ['Gana la red', 'Gana la fórmula', 'Empate'].map(cuantas),
  ],
  [
    'De # casos en suelo roto, ella gana #, pierde # y empatan #.',
    [CASILLAS.length, ...['Gana la red', 'Gana la fórmula', 'Empate'].map(cuantas)],
  ],
  ['«Anda»: los bloques de su pantalla, de hasta # cm.', [escalon(0.6)]],
  [
    'En la carrera de la película, que es otra prueba y el suelo donde más gana, ella llega # y la fórmula, #.',
    si(esLaDeLaCarrera, [cien(ella), cien(laFormula)]),
  ],
  [
    'De los # casos en que empatan, en # no cruza nadie.',
    [cuantas('Empate'), CASILLAS.filter((x) => !x.red && !x.regla).length],
  ],

  // las tablas
  ['Sin perder patas | # | # | #', enLlano(0)],
  ['Pierde una pata | # | # | #', enLlano(1)],
  ['Pierde # patas | # | # | #', [2, ...enLlano(2)]],
  ['Se queda en # | # | # | #', [3, ...enLlano(EN_TRES)]],
  [
    'Cruzan, de # | La red | La fórmula | La red de antes | La fórmula de antes | La red, muda',
    [CASOS],
  ],
  ...['Bloques', 'Grietas', 'Piedras', 'Todo a la vez'].flatMap((clase) => [
    [`${clase}. Pierde # patas`, [2], CASO],
    [`${clase}. Se queda en #`, [3], CASO],
  ]),
  ...tabla,

  // las notas
  [
    'Son # juegos de # números, uno con todas las patas, otro si le falta alguna y otro para cuando solo le quedan #.',
    [deLaRegla / porJuego, porJuego, 3],
  ],
  [
    'Se buscaron en estas mismas # clases de suelo, con otros terrenos, y perdiendo patas igual que aquí.',
    [CLASES.length],
  ],
  [
    'Cuando las # patas que quedan están a un mismo lado, el cuerpo no se sostiene quieto.',
    [3],
    CASO,
  ],
  [
    'En esa parte de la segunda pregunta cruza la red # de # y la fórmula #.',
    [aUnLado.red, aUnLado.de, aUnLado.regla],
  ],
  [
    'A los cuerpos de # patas solo se les suelta #, porque nunca se quedan con menos de #.',
    [NACE_CON[0], NACE_CON[0] - 3, 3],
    CASO,
  ],
  [
    'Para ellos, perder #, perder # y quedarse en # es lo mismo.',
    esLoMismo ? [1, 2, 3] : [NaN, NaN, NaN],
  ],
  [
    'Las grietas tienen de # a # centímetros de hondo, según la dureza, y nadie las ve venir.',
    [hondo(DUREZAS[0]), hondo(DUREZAS.at(-1))],
  ],

  // la práctica
  [
    'Al aprender a andar con # patas se le olvidaron las grietas, y las recuperó imitando a la que ella misma era unas horas antes.',
    [3],
    REGISTROS,
  ],
  [
    '# horas y # minutos de entrenamiento con # núcleos de procesador y sin tarjeta gráfica. # números, # kB.',
    [Math.floor(minutosDeMas / 60), minutosDeMas % 60, nucleos, numeros, kb],
  ],

  // lo que cambia al tocar: frases.test.mjs lo recorre entero y lo compara con el examen
  ['Sin ganador claro: la fórmula cruza ${num(a)} de ${n}; la red, ${num(b)}.', [], DATOS],
  ['La red cruza ${num(b)} de ${n}. La fórmula, ${…}.', [], DATOS],
  ['Aquí gana la fórmula: ${num(a)} de ${n}. La red, ${num(b)}.', [], DATOS],
  // recién abierta
  ['cruza # de #', [alAbrir(REGLA), CASOS]],
  ['cruza # de #', [alAbrir(RED), CASOS]],
  ['cruza # de #', [alAbrir(DE_ANTES), CASOS]],
  ['La fórmula: # de #', [alAbrir(REGLA), CASOS]],
  ['La red: # de #', [alAbrir(RED), CASOS]],
  [
    '${TQ[b][1]}, cuerpo ${(i % TE.casos) + 1} ${num(v[0], 1)} m en # segundos${…}${…}',
    [LIMITE],
    DATOS,
  ],
];
