// Las frases del cuaderno: lo que se dice de cada entrenamiento, contra su curva. Aquí las curvas
// se dan por buenas: las compara con los registros documentos.test.mjs. De los 218 entrenamientos
// rehace enteros 211; de tres no quedaron los minutos, de otros tres, cuándo acabaron, y a la curva
// de otro le falta una medida. La hora a la que empezó cada uno no se comprueba en ningún sitio.
import fs from 'node:fs';
import { datos, ruta, texto } from '../comun.mjs';
import { cadena, CASOS, enRaros, otras, red as anda } from './anda.mjs';
import { con, corta, red as caza, sin } from './caza.mjs';
import { aMano, coleccion, partes, propio, ritmoAntes } from './dibuja.mjs';
import {
  averiasPrimero,
  DESDE_AVERIAS,
  ensayo,
  FORMAS,
  FORMAS_DE_ANTES,
  GENES,
  PLACAS,
  repetidas,
} from './escribe.mjs';
import { CASO, DISENO, json, media, mediana, REGISTROS, suma } from './medidas.mjs';
import { caen, caenRegla, RECETA, SALIDAS } from './presa.mjs';

const { entrenamientos } = datos('cuaderno', 'web/datos-cuaderno.js');
/** Lo que dice la curva de un entrenamiento, y los minutos que duró. */
const de = (cual) => {
  const { dura, x, y, extracto } = entrenamientos.find((e) => `${e.ia}.${e.id}` === cual);
  return {
    dura,
    entero: Math.floor(Math.round(2 * dura) / 2),
    medio: (Math.round(2 * dura) / 2) % 1,
    x,
    y,
    primero: y[0],
    fin: y.at(-1),
    peor: Math.min(...y),
    mejor: Math.max(...y),
    ultima: extracto.at(-1),
  };
};
/** Los minutos que duró, en horas y redondeados a la media. */
const mediaHora = (cual) => Math.round(de(cual).dura / 30) / 2;
const conCinco = (cual) => 100 * de(cual).ultima.match(/ 5:([\d.]+)/)[1];
// el error de las formas recién sembradas, en las mil últimas vueltas de un registro
const alFinal = (f) =>
  media(
    [...texto(`entrenamiento/registros/${f}.log`).matchAll(/ semilla ([\d.]+)/g)]
      .slice(-10)
      .map((m) => +m[1]),
  );
// se apaga la que se queda con menos de cinco células, de media, en el paso 60
const seApagan = [...Map.groupBy(averiasPrimero(60, 'D').son, (x) => x.forma).values()].filter(
  (l) => media(l.map((x) => x.visibles)) < 5,
).length;

const CADENA = 'cuerpo/entrenamiento/libre/cadena';
const [soloImitando, sinCuatro] = ['b1', 'c3'].map((f) =>
  enRaros(json(`${CADENA}/medidas/${f}_filas.json`).largo),
);
// las que se pararon solo se midieron con los cuerpos de desarrollo
const apunta = (que) =>
  texto(`${CADENA}/registros/ORDENES.md`)
    .match(new RegExp(`^\\| \\**${que}\\** \\|.* (\\d+) de (\\d+)`, 'm'))
    .slice(1)
    .map(Number);

// dibujos valorados en cada tanda
const TANDAS = texto('dibujo/registros/ORDENES.md')
  .match(/Cuatro tandas: ([\d., y]+), en total/)[1]
  .match(/[\d.]+\d/g)
  .map((x) => +x.replace('.', ''));
// de cuántos dibujos dice su registro que aprendió; detrás van los apartados y los del jurado
const delMaestro5 = +texto('dibujo/registros/premio/entrenamiento/16-maestro-5.log').match(
  /^(\d+) \d+ \d+$/m,
)[1];
/** Los de la práctica con premio: la quinta tanda, que se parte en dos, y las dos de bicicletas. */
const [, ...deBicicletas] = ['lab5', 'lab-b1', 'lab-b2'].map(
  (f) => json(`dibujo/registros/premio/valoraciones/${f}.json.gz`).length,
);
// las órdenes de la práctica: los intentos por comienzo y el peso de la última en la media
const ordenes = texto('dibujo/fuente/premio/LEEME.md');
const INTENTOS_CON_PREMIO = +ordenes.match(/--grupos 4000 --veces (\d+)/)[1];
const DE_LA_ULTIMA = +ordenes.match(/media\.py corre\/g4\.bin corre\/g7\.bin ([\d.]+)/)[1];
const lotesSuyos = [
  / y (\d+) con sus propios finales/,
  /con (\d+) de cada 100 lotes de los suyos/,
].map((r) => +texto('dibujo/registros/ORDENES.md').match(r)[1]);
const valorados = (tandas) => suma(TANDAS.slice(0, tandas));

const DECIDE = 'decide/entrenamiento/registros';
// a qué hora se cambió la red de la que anda. En los registros va en hora universal
const [hora, minuto] = texto('cuerpo/entrenamiento/registros/ORDENES.md')
  .match(/desde las (\d+):(\d+), hora universal/)
  .slice(1);
const enEspana = `${+hora + 1}:${minuto}`;
const CONTRA_SI = 'contra si misma';
const CONTRA_PERFECTA = 'contra presa PERFECTA:';
/** Cuántas partidas caza de unas cuantas. El programa solo dice qué parte. */
const cuantas = (f, quien, de, vez = 0) => {
  const partes = [
    ...texto(`${DECIDE}/${f}.txt`).matchAll(new RegExp(`${quien} +caza +([\\d.]+)%`, 'g')),
  ];
  return Math.round((partes[vez][1] * de) / 100);
};
// los intentos de seguir, por orden: de la «d» a la «j»
const INTENTOS = fs
  .readdirSync(ruta(`${DECIDE}/lo-que-salio-mal`))
  .filter((f) => /^[a-z]\.log$/.test(f))
  .sort();
const laVez = (repeticion) => con.indexOf(repeticion) + 2; // la primera es la de la obra
const SESION = 'lo-que-salio-mal/medidas-de-la-sesion';

/** El minuto de una curva en que pasa algo por primera vez. */
const cuando = ({ x, y }, pasa) => x[y.findIndex(pasa)];
const vuelve = cuando(de('crece.a7'), (v) => v <= de('crece.a6').fin);
const [cazaba, hundida] = ['decide.a', 'decide.h'].map(de);
const loMejor = Math.max(...cazaba.y.slice(1)); // la primera medida es de muy pocas partidas
const seLeOlvida = cazaba.x.at(-1) - cuando(cazaba, (v) => v === loMejor);
const seHunde = cuando(hundida, (v) => v === hundida.peor);

// ---------- el suelo roto y la presa ----------
const orden = (f) => texto(`cuerpo/entrenamiento/terreno/ordenes/lanza_${f}.sh`);
/** Lo que se le pide a un entrenamiento, o lo que se le pide si nadie dice otra cosa. */
const opcion = (f, cual) => +orden(f).match(new RegExp(` -${cual} (?:\\$\\{\\w+:-)?([\\d.]+)`))[1];
/** A cuántas copia: cada una va en una opción que empieza igual. */
const maestras = (f) => orden(f).match(/ -maestro\w? /g).length;
// los mundos con cuerpos de varios centros: si no hay ninguno, todos tienen uno solo
const centros = (f) => (opcion(f, 'varios') === 0 ? 1 : NaN);
const EN_LAS_REGLAS = 'está contado en cuerpo/entrenamiento/terreno/ANTES_DE_MEDIR.md';
const EN_LA_ORDEN = 'lo dice su orden, en cuerpo/entrenamiento/terreno/ordenes/';

export default [
  // la que escribe
  ['Primera prueba, con # letras por vuelta.', [16], REGISTROS],
  ['Se paró a los # minutos, a medio aprender.', [de('crece.a').dura]],
  ['Con # letras por vuelta en vez de #.', [8, 16], REGISTROS],
  [
    'En # minutos el error baja de # a #.',
    [de('crece.a2').dura, de('crece.a').fin, de('crece.a2').fin],
  ],
  [
    'Con pasos más cortos, el error baja de # a # en # minutos.',
    [de('crece.a2').fin, de('crece.a3').fin, de('crece.a3').dura],
  ],
  [
    '# minutos más con los mismos ajustes. Casi no mejora: de # a #.',
    [de('crece.a4').dura, de('crece.a4').primero, de('crece.a4').fin],
  ],
  ['# minutos con el programa retocado.', [de('crece.a5').dura]],
  ['El error se queda clavado entre # y #.', [de('crece.a5').peor, de('crece.a5').mejor]],
  [
    'Pasos # veces más cortos que al empezar: el error baja a #.',
    [10, de('crece.a6').fin],
    REGISTROS,
  ],
  [
    'Cambiamos el acento y la tilde: el error se # de golpe y tarda # minutos en volver.',
    [de('crece.a7').primero / de('crece.a6').fin, vuelve],
  ],
  [
    'La que se enseñó hasta las #: # formas.',
    ['19:45', FORMAS_DE_ANTES],
    'cuándo se cambió no está en ningún registro',
  ],
  ['Se tiró con su pareja para que las # empezaran igual.', [2], DISENO],
  [
    'Rompiéndola desde la vuelta #, # de sus # formas se apagan. Sin romperla, #.',
    [400, seApagan, FORMAS, 0],
    'la vuelta la pone prepara, en entrenamiento/nca.cpp; la otra no apaga ninguna',
  ],
  ['Las # primeras vueltas, sin romperla.', [DESDE_AVERIAS]],
  [
    'La de la obra: en cada vuelta se le arranca un trozo a # de cada # letras.',
    [1, 4],
    'lo hace prepara, en entrenamiento/nca.cpp: tres de cada diez hojas, menos las que renacen',
  ],
  ['Desde cero dibuja con menos error: # contra #.', [alFinal('s'), alFinal('c')]],
  ['Lo mismo, el # de tiempo.', [de('crece.sueno-2').dura / de('crece.sueno-1').dura]],
  ['Solo cambian los # números de cada una.', [GENES]],
  ['Las mismas # letras, sin romperlas nunca, para comparar.', [4], DISENO],
  ['Las # formas juntas otra vez, rompiéndolas y durmiéndose al acabar.', [FORMAS]],
  ['Las # placas del símbolo, otra vez, con la red nueva.', [PLACAS]],
  ['Las # placas sin romperlas, para comparar.', [PLACAS]],
  ['Afinar solo sus # números no cambia nada.', [GENES]],
  ['El logotipo en # placas, cada una como una letra más: ya sale limpio.', [PLACAS]],
  ['Las # placas sin romperlas nunca, para comparar: salen limpias, pero no se curan.', [PLACAS]],
  [
    'La receta entera otra vez, con otra semilla: al final conserva un # % de la letra.',
    [100 * repetidas[0](2000).parecido],
  ],
  ['La de la obra, un # %.', [100 * ensayo(2000).parecido]],
  ['Y otra más: un # %.', [100 * repetidas[1](2000).parecido]],
  ['Las # se curan casi igual.', [1 + repetidas.length]],
  ['Practicar con letras mucho más viejas, de hasta # pasos, para que duren.', [2600], REGISTROS],
  ['Seguir la primera # minutos más.', [de('crece.vieja-3').dura]],
  ['Mover solo los # números de cada letra. Tampoco: se para.', [GENES]],

  // la que anda
  ['Primer arranque, minuto y #.', [de('cuerpo.p0').medio]],
  ['No pasa del # % de la velocidad que se le pide.', [de('cuerpo.p0').mejor]],
  ['Primeros ajustes, con # cuerpos a la vez.', [1024], REGISTROS],
  ['A los # minutos va al # %.', [de('cuerpo.a').dura, de('cuerpo.a').fin]],
  [
    'Castigando mucho los gestos bruscos: sube al # % y vuelve a caer al # %.',
    [de('cuerpo.b').mejor, de('cuerpo.b').fin],
  ],
  ['Llega al # %: la mejor de las # primeras.', [de('cuerpo.c').fin, 4], REGISTROS],
  ['# pasadas por tanda en vez de #.', [3, 2], REGISTROS],
  [
    'Dejándola cambiar más en cada paso llega al # %. Se repite con # cuerpos.',
    [de('cuerpo.e').fin, 1536],
    REGISTROS,
  ],
  [
    'Primera versión, desde cero: # cuerpos practicando a la vez. En # minutos va al # %.',
    [1536, de('cuerpo.f').dura, de('cuerpo.f').fin],
    REGISTROS,
  ],
  [
    'Más premio por ir derecha y castigo por andar de rodillas: del # al # %.',
    [de('cuerpo.f').fin, de('cuerpo.g').fin],
  ],
  ['Anda al # %, pero la pata suelta sigue sin aprender nada.', [de('cuerpo.h').fin]],
  [
    '# minuto practicando solo con patas sueltas y se le olvida andar: del # al # %.',
    [de('cuerpo.x').dura, de('cuerpo.x').primero, de('cuerpo.x').fin],
  ],
  [
    'Sigue la anterior con un # % de patas sueltas: la pata aprende, pero anda solo al # %.',
    [40, conCinco('cuerpo.i')],
    REGISTROS,
  ],
  [
    'Con # de patas sueltas anda al # %, pero la pata suelta no aprende.',
    [0.3333333333333333, conCinco('cuerpo.j')],
    REGISTROS,
  ],
  [
    'Puntuamos aparte a las patas sueltas: de # a # metros por segundo, y aún anda.',
    [de('cuerpo.k').primero, de('cuerpo.k').fin],
  ],
  ['# minutos más: # %.', [de('cuerpo.k2').dura, de('cuerpo.k2').fin]],
  ['Anduvo en la obra hasta las #, y la cambiamos entera.', [enEspana]],
  [
    '¿Puede reaprender en # segundos con las rodillas al revés? Del # al # %. No basta.',
    [40, de('cuerpo.ra').primero, de('cuerpo.ra').fin],
    REGISTROS,
  ],
  [
    'Lo mismo con más azar en los gestos. Peor: del # al # %.',
    [de('cuerpo.rb').primero, de('cuerpo.rb').fin],
  ],
  [
    'Cruzarle cables al azar mientras practica le estropea andar: del # al # %.',
    [de('cuerpo.m').primero, de('cuerpo.m').fin],
  ],
  [
    'Rodillas al revés, con la dificultad al máximo desde el principio: se queda en el # %.',
    [de('cuerpo.r-1').fin],
  ],
  [
    'Rodillas al revés, subiendo la dificultad poco a poco: # % en menos de # minutos.',
    [de('cuerpo.r').fin, de('cuerpo.r').dura],
  ],
  [
    'Le quitamos el azar de golpe y pierde lo aprendido: del # al # %.',
    [de('cuerpo.r2').primero, de('cuerpo.r2').fin],
  ],
  [
    'Dejamos quieta la dificultad: con las rodillas al revés sube del # al # %.',
    [de('cuerpo.r').fin, de('cuerpo.s1').fin],
  ],
  ['Le quitamos solo un poco de azar, y esta vez no pierde nada: # %.', [de('cuerpo.s2').fin]],
  ['Otro poco menos: # %.', [de('cuerpo.s3').fin]],
  ['Cortada a los # segundos, sin resultado.', [60 * de('cuerpo.s4').dura]],
  [
    'En # minutos y # va al # %.',
    [de('cuerpo.con').entero, de('cuerpo.con').medio, de('cuerpo.con').fin],
  ],
  [
    'Sin mensajes entre piezas desde el primer día: # %. No anda peor. No lo esperábamos.',
    [de('cuerpo.sin').fin],
  ],
  [
    'La de con todo, repetida con otro azar para ver cuánto pesa la suerte: # %.',
    [de('cuerpo.con2').fin],
  ],
  ['Sigue la de con todo, # minutos más: # %.', [de('cuerpo.conL').dura, de('cuerpo.conL').fin]],
  [
    'Sigue la de sin mensajes, # minutos más: # %.',
    [de('cuerpo.sinL').dura, de('cuerpo.sinL').fin],
  ],
  ['La de con todo, con la misma práctica que la primera versión: # %.', [de('cuerpo.conM').fin]],
  ['La de sin mensajes, con la misma práctica: # %.', [de('cuerpo.sinM').fin]],
  [
    'A los # de decisiones ni se mueve.',
    [1e6 * de('cuerpo.centro-desde_cero_con').ultima.match(/([\d.]+)M/)[1]],
  ],
  ['Lo mismo sin mensajes, para comparar. Tampoco se mueve. Se paran las #.', [2], CASO],
  [
    'A la que ya andaba le quitamos el rumbo de golpe: del # al # % en # minutos.',
    [de('cuerpo.centro-con').primero, de('cuerpo.centro-con').fin, de('cuerpo.centro-con').dura],
  ],
  [
    'Que imite a la que era antes: en # minuto sube al # %. Funciona. Se repite en serio.',
    [de('cuerpo.centro-prueba').dura, de('cuerpo.centro-prueba').fin],
  ],
  [
    'Imitando anda al # %, pero un fallo nuestro dejó sin rumbo a las patas sueltas.',
    [de('cuerpo.centro-hab').fin],
  ],
  ['Imita y aprende a contárselo: # %.', [de('cuerpo.centro-hab2').mejor]],
  ['Al dejar de imitar olvida, y baja al # %.', [de('cuerpo.centro-hab2').fin]],
  [
    'Volvemos al mejor punto, con pasos más cortos. Ya no olvida: # %.',
    [de('cuerpo.centro-pru').fin],
  ],
  ['Con menos azar en los gestos: # %.', [de('cuerpo.centro-fin').fin]],
  [
    'Hablándose, pero sin imitar a nadie: en # minutos no llega a moverse.',
    [de('cuerpo.centro-sola').dura],
  ],
  ['Rodillas cruzadas sin subirle el azar: se queda en el # %.', [de('cuerpo.centro-cs').fin]],
  [
    'Rodillas cruzadas, con más azar en los gestos. Primero empeora: del # al # %.',
    [de('cuerpo.centro-cz').primero, de('cuerpo.centro-cz').fin],
  ],
  [
    '# minutos más con las rodillas cruzadas: del # al # %.',
    [de('cuerpo.centro-cz1').dura, de('cuerpo.centro-cz1').primero, de('cuerpo.centro-cz1').fin],
  ],
  [
    'Con algo menos de azar: del # al # %.',
    [de('cuerpo.centro-cz2').primero, de('cuerpo.centro-cz2').fin],
  ],
  [
    'Menos azar todavía, y baja: del # al # %. No la paramos.',
    [de('cuerpo.centro-cz3').primero, de('cuerpo.centro-cz3').fin],
  ],
  ['# minutos más y sube al # %.', [de('cuerpo.centro-cz4').dura, de('cuerpo.centro-cz4').fin]],
  ['Cuerpos de hasta # centros, y solo uno ve la luz.', [3], REGISTROS],
  ['Con # centros, que no practica, andan # de #: no basta.', [6, soloImitando, CASOS]],
  [
    '# minutos más de lo mismo y empeora: con # centros andan # de # cuerpos de ajuste. Se para y se tira.',
    [de('cuerpo.cadena-b2').dura, 6, ...apunta('b2')],
  ],
  ['Entran los de # centros.', [4], REGISTROS],
  ['Con #, que sigue sin practicar, en el examen andan # de #.', [6, enRaros(cadena.largo), CASOS]],
  [
    '# minutos más, a pasos cortos: con # centros baja de # a # de #, con los cuerpos de ajuste. Se queda la anterior.',
    [de('cuerpo.cadena-b4').dura, 6, apunta('b3')[0], ...apunta('b4')],
  ],
  [
    'La misma receta sin los cuerpos de # centros: con # andan # de #, no #.',
    [4, 6, sinCuatro, CASOS, enRaros(cadena.largo)],
  ],
  [
    'Toda la receta otra vez, desde cero: anda a # de #. La de la obra, a #.',
    [otras[0][5].media, 1, anda[5].media],
  ],
  [
    'Y con las rodillas cruzadas, también otra vez: #. La de la obra, #.',
    [otras[0].cruz2.media, anda.cruz2.media],
  ],
  ['Otra vez entera, con otra semilla: #.', [otras[1][5].media]],
  ['Otra vez entera, con otra semilla: #.', [otras[2][5].media]],
  ['La de la obra es la mejor de las #.', [1 + otras.length]],

  // la que dibuja
  ['A los # minutos acertaba el # % y lo dejamos.', [de('dibujo.0').dura, de('dibujo.0').fin]],
  ['En el minuto # se apagó la máquina.', [de('dibujo.1').dura]],
  [
    'PyTorch, tal como lo usamos al principio: # dibujos por segundo. Iba sin afinar.',
    [ritmoAntes[1]],
  ],
  ['Nuestro programa: #.', [ritmoAntes[0]]],
  ['Contra PyTorch ya afinado, # veces más deprisa.', [mediana(propio) / mediana(aMano)]],
  ['A los # minutos se para: hacía falta la máquina.', [de('dibujo.prueba-192').dura]],
  ['Aprende de # que valoraron revisores de IA. La sustituye la siguiente.', [valorados(1)]],
  // dos dicen lo mismo con otra cifra: van por el orden del cuaderno
  ...entrenamientos
    .filter((e) => ['maestro-2', 'maestro-5'].includes(e.id))
    .map((e) => [
      'La que pone nota, con # valorados.',
      [e.id === 'maestro-2' ? valorados(2) : delMaestro5],
    ]),
  ['Puntuó los # de dibujos con los que aprende la de la obra.', [coleccion]],
  [
    'La red mayor, desde cero, sabiendo qué dibujos son buenos. Valen sus primeros # minutos.',
    [partes[0][0]],
  ],
  [
    'La que pone nota, desde la red mayor y con # valorados. Puntuó la primera práctica.',
    [valorados(3)],
  ],
  ['La red mayor practica con finales suyos, ya puntuados: # de cada 100 lotes.', [lotesSuyos[0]]],
  ['La que pone nota, con # valorados. Puntuó la segunda práctica.', [valorados(4)]],
  ['Segunda vuelta de práctica, con # de cada 100 lotes suyos.', [lotesSuyos[1]]],
  [
    'Practicar con premio: termina # veces cada comienzo y aprende de lo que sale mejor y peor.',
    [INTENTOS_CON_PREMIO],
  ],
  [
    'Un fallo del programa la rompió en # minutos; no quedó apuntado cuál.',
    [de('dibujo.premio-1').dura],
  ],
  [
    'En # minutos, sus primeros intentos ya se entienden mucho más.',
    [de('dibujo.premio-2').entero],
  ],
  ['# hora de práctica con pasos más pequeños.', [de('dibujo.premio-4').dura / 60]],
  [
    'Otra hora igual, parada a los # minutos: la red que pone nota no distinguía una bicicleta buena de una mala.',
    [de('dibujo.premio-5').dura],
  ],
  [
    'La misma, repasando # veces las bicicletas.',
    [6],
    'lo apuntó quien la entrenó; de ese entrenamiento solo quedan dos líneas de registro',
  ],
  ['Promediada con la #, pone nota en la última práctica.', [TANDAS.length], REGISTROS],
  [
    'Encontró un truco: una caja vacía en medio de la bicicleta le daba buena nota. Se paró a los # minutos.',
    [de('dibujo.premio-6').dura],
  ],
  [
    'Una red que solo pone nota a bicicletas, con # más valoradas, la caja vacía entre ellas.',
    [deBicicletas[0]],
  ],
  ['# minutos practicando solo bicicletas.', [de('dibujo.solo-bicis-1').dura]],
  ['Aprende a poner manillar y sillín; a veces pone #.', [3], REGISTROS],
  [
    'La que pone nota a las bicicletas, con otras # valoradas: las de # manillares, también.',
    [deBicicletas[1], 3],
    REGISTROS,
  ],
  ['Otros # minutos de bicicletas.', [de('dibujo.solo-bicis-2').dura]],
  ['Ya salen con # ruedas, cuadro, manillar y sillín.', [2], REGISTROS],
  ['Practica con las # cosas a la vez.', [256], CASO],
  [
    '# de esta y uno de la # fueron la de la obra hasta que se le pidió no repetirse.',
    [DE_LA_ULTIMA, 4],
  ],
  [
    'Empieza en la media de # redes: la que entonces estaba en la obra y la que se repetía menos.',
    [2],
    CASO,
  ],
  ['# hora con premio por no repetirse.', [mediaHora('dibujo.variedad-2')]],
  [
    'Casi # hora más, mezclada otra vez con la que se repetía menos.',
    [de('dibujo.variedad-3').dura / 60],
  ],
  ['En las bicicletas, el premio por variar cuenta el #.', [2], CASO],
  ['La última: # hora con más premio por no repetirse.', [mediaHora('dibujo.variedad-4')]],

  // la que caza
  ['# intento de seguir.', [INTENTOS.indexOf('j.log') + 1]],
  [
    'Jugando contra sí misma caza en # de cada # partidas y no sube de ahí.',
    [1, 100 / de('decide.0b').fin],
  ],
  [
    '# minutos con más partidas cortas: sigue cazando menos de # de cada #.',
    [de('decide.v1').dura, de('decide.v1').fin / 10, 10],
  ],
  [
    'Cambiamos cómo valora el futuro: caza # de cada #. Mejor, pero poco.',
    [1, 100 / de('decide.v2').fin],
  ],
  [
    'Le enseñamos la solución exacta, solo para ver si le cabe: acierta el # % de las jugadas.',
    [de('decide.capacidad-1').fin],
  ],
  [
    'Lo mismo, dándole además hasta dónde puede huir la presa: # %. Se lo dejamos puesto.',
    [de('decide.capacidad-2').fin],
  ],
  ['Por fin aprende: caza el # %.', [loMejor]],
  ['# minutos después se le ha olvidado todo: # %.', [seLeOlvida, de('decide.a').fin]],
  [
    'Volvemos al minuto #, antes de estropearse, con pasos más cortos: caza el # %.',
    [6, de('decide.b').fin],
    REGISTROS,
  ],
  [
    'Le ponemos un tope a cuánto puede corregirse de una vez: # % en # minutos y #.',
    [de('decide.c').fin, de('decide.c').entero, de('decide.c').medio],
  ],
  [
    'Seguir desde ahí la estropea: en # minutos y # ya solo caza el # %. Se tira.',
    [de('decide.d').entero, de('decide.d').medio, de('decide.d').fin],
  ],
  [
    'Frenando una parte de la red: en # minuto, su error al calcular el tiempo sube a más del #.',
    [de('decide.e').dura, de('decide.e').fin / de('decide.e').primero],
  ],
  [
    'Caza # de #; la de partida, #.',
    [cuantas(SESION, CONTRA_SI, 24, 1), 24, cuantas(SESION, CONTRA_SI, 24)],
  ],
  [
    'Sigue la anterior y se hunde: en # minutos caza solo el # %.',
    [de('decide.g').dura, de('decide.g').fin],
  ],
  [
    'Aun así se hunde: a los # minutos caza el # % y al final, el #.',
    [seHunde, hundida.peor, hundida.fin],
  ],
  [
    'Con pasos # veces más cortos se estropea más despacio, pero se estropea: # %.',
    [6, de('decide.i').fin],
    REGISTROS,
  ],
  [
    'En el examen caza # de #; la de partida, #.',
    [
      cuantas('lo-que-salio-mal/examen-j-semilla20261', CONTRA_PERFECTA, 16),
      16,
      cuantas('lo-que-salio-mal/examen-r6-semilla20261', CONTRA_PERFECTA, 16),
    ],
  ],
  [
    'Congelamos la red y afinamos solo cómo elige jugada: caza # de #; antes, #.',
    [cuantas('medir/duelo-s1', CONTRA_SI, 64), 64, cuantas('medir/duelo-r6', CONTRA_SI, 64)],
  ],
  [
    'Afinamos un poco más de la red: sigue en # de # y tarda menos.',
    [cuantas('medir/duelo-s2', CONTRA_SI, 64), 64],
  ],
  ['# minutos desde cero, para ver si aprendía algo.', [de('decide.grande-0').dura]],
  [
    'Lo aprendido y # medidas más del terreno: qué alcanza antes la presa y por dónde se le escapa. Mejora mucho más deprisa.',
    [32],
    REGISTROS,
  ],
  ['# minutos más.', [de('decide.grande-3').dura]],
  ['Con # cuerpos ya caza como la regla que teníamos.', [6], REGISTROS],
  ['Hora y # más, siempre con # cuerpos.', [de('decide.grande-4').dura / 60 - 1, 6], REGISTROS],
  ['# hora más, solo en mundos del tamaño del examen.', [de('decide.grande-5').dura / 60]],
  [
    'La receta entera otra vez, desde cero: gana # de #. La de la obra, #.',
    [con[0].con.gana, caza.de, caza.gana],
  ],
  ['Sin darle el dato del terreno: #.', [corta.gana]],
  ['Sin el terreno, contando pasos y no minutos: gana # de #.', [sin[0].con.gana, caza.de]],
  ['Sin el terreno, otra vez desde cero: # de #.', [sin[1].con.gana, caza.de]],
  ['Con el terreno, por # vez: gana las # de #.', [laVez(con[1]), con[1].con.gana, caza.de]],
  ['Sin el terreno, por # vez: # de #.', [sin.length, sin[2].con.gana, caza.de]],
  ['Practicó más que las otras # y ganó menos.', [2], REGISTROS],
  [
    'Con el terreno, por # vez: otra vez las #, y más deprisa que la de la obra.',
    [laVez(con[2]), con[2].con.gana],
  ],

  // el suelo roto
  ['Solo terreno roto y # solo centro, para ver hasta dónde llega.', [centros('e1')]],
  [
    '# sola pasada por lo vivido y más mundos nuevos: el cambio que la desatasca.',
    [opcion('e5', 'ep')],
  ],
  ['# sola red para todo, copiando a la fórmula en terreno roto. Se queda corta.', [1], CASO],
  ['Sola, con más premio por levantar el pie, hasta # centímetros.', [100 * opcion('f2', 'alto')]],
  [
    'Con ojos: cada trozo ve # alturas del suelo.',
    [null],
    'el programa de ese ensayo no se guardó, y en su registro no está',
  ],
  ['Cada pata ve los # sitios donde puede pisar.', [12], EN_LAS_REGLAS],
  ['# miradas por pata.', [12], EN_LAS_REGLAS],
  ['# sola red copia a #. Aprende a medias.', [1, maestras('h1')]],
  [
    'Con el premio corregido y perdiendo patas la # de las veces.',
    [Math.round(10 * opcion('s4', 'pierde') * (7 / 8)) / 10],
    'la orden pide 55 de cada 100, pero uno de cada ocho cuerpos nace con tres patas y no pierde ninguna: son 48',
  ],
  [
    '# solo centro y todo a la vez: terreno roto, llano, colinas y volcada. Peor en todo.',
    [centros('s5')],
  ],
  [
    '# sola red copia a # en # minutos. Era la prueba.',
    [1, maestras('h2'), de('cuerpo.terreno-h2').dura],
  ],
  ['Practica perder #, # o más patas. A saltos.', [1, 2], CASO],
  ['# de cada # veces que pierde patas, se queda en #.', [2, 3, 3], EN_LAS_REGLAS],
  [
    'La especialista en # patas: # de cada # veces, las que le quedan son vecinas.',
    [3, 1, 1 / opcion('s10', 'juntas')],
    EN_LA_ORDEN,
  ],
  ['# sola red copia a las # que hay.', [1, maestras('h3')]],
  ['Copia otra vez a las # y ya no deja de mirarlas del todo.', [maestras('h5')]],
  [
    'Arrastrar el pie cuesta el #.',
    [Math.round(opcion('h7', 'arrastra') / opcion('h6', 'arrastra'))],
    'en su orden pasa de 0,15 a 0,35',
  ],
  ['Volver a copiar a las # la empeora.', [maestras('h8')]],
  [
    'Lleva # cuerpos, pero cruza peor.',
    [6],
    'hasta de seis centros. Las medidas de h9, hechas mientras se desarrollaba, no se guardaron',
  ],
  ['No llega: # sola red para todo no ha salido.', [1], CASO],
  ['# maestras, según el suelo.', [2], EN_LAS_REGLAS],
  [
    '# maestras, según sus patas: entera, la que cruzaba grietas; si le falta alguna, la especialista.',
    [maestras('s11')],
  ],

  // la presa entrenada aparte
  [
    'A los # minutos no se escapaba más que la de siempre: se tira y se cambia cómo practica.',
    [de('decide.presa-1').dura],
  ],
  ['Otra vez, con otra receta: # de cada # partidas, contra la misma red pensando #.', RECETA],
  [
    'Aprende: la red la caza en # de #; a la de siempre, en #.',
    [caen.deLaRed, SALIDAS, caen.siempre],
  ],
  [
    'La misma receta contra nuestra mejor regla, que la caza en # de #; a la de siempre, en #.',
    [caenRegla.deLaRegla, SALIDAS, caenRegla.siempre],
  ],
];
