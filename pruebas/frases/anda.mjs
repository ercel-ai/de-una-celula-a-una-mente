// Las frases de la que anda. Cada medida guarda qué velocidad saca cada cuerpo, y las cuentas se
// hacen desde ahí. Andar: medio metro por segundo o más, y de pie nueve de cada diez instantes.
import { constante, datos, texto } from '../comun.mjs';
import { AHORA, AJENO, cada, CASO, DATOS, DISENO, json, media, redondea } from './medidas.mjs';
import { minutosDeMas } from './suelo-roto.mjs';

const DIR = 'cuerpo/entrenamiento';
const PARADO = 0.2; // metros por segundo

/**
 * Cuántas cumplen algo. Las listas están redondeadas a dos decimales y la cuenta del fichero se
 * hizo antes de redondear: vale la suya si cabe entre lo que sale contando y sin contar los empates.
 */
const vale = (dice, minimo, maximo) => (dice >= minimo && dice <= maximo ? dice : NaN);
/** De una lista de velocidades: la media y cuántos casi se paran. */
const cuenta = ({ valores: l, parados }) => ({
  media: media(l),
  parados: vale(parados, l.filter((v) => v < PARADO).length, l.filter((v) => v <= PARADO).length),
  casos: l.length,
});
/** Lo mismo de cada prueba de un fichero que guarde sus velocidades. */
const pruebas = (o) =>
  Object.fromEntries(
    Object.entries(o)
      .filter(([, x]) => x.valores)
      .map(([k, x]) => [k.replace('sorteados_', ''), cuenta(x)]),
  );
const nueva = (f) => json(`${DIR}/registros/medidas_nuevas/${f}.json`);
const andan = (v, pie) => v.filter((x, i) => x >= 0.5 && pie[i] >= 0.9).length;
const andanSeguro = (v, pie) => v.filter((x, i) => x > 0.5 && pie[i] > 0.9).length;

// ---------- el cuerpo que practicó ----------
export const red = pruebas({ ...nueva('d_examen'), ...nueva('d_suelos'), ...nueva('d_controles') });
export const CASOS = red[5].casos;
// con mensajes y sin ellos, si a cada pieza se le dice el rumbo; y si no se le dice: imitando, sin
// mensajes y sin imitar
const [conMensajes, sinMensajes, habla, calla, sola] = ['con', 'sin', 'habla', 'calla', 'sola'].map(
  (q) => pruebas(nueva('d_primera')[q]),
);
export const otras = [1, 2, 3].map((i) =>
  pruebas(json(`resultados/desde-cero/anda-${i}/examen.json`)),
);
const volcadas = json(`${DIR}/controles/volcada/medidas.json`);
export const seLevantan = (q) => andan(volcadas[q].velocidad, volcadas[q].de_pie);
const [marcha, marchaConAzar] = ['relevo', 'relevo-con-azar'].map((f) =>
  pruebas(json(`${DIR}/controles/marcha-18/medidas/${f}.json`)),
);
const deLaMarcha = [
  ...texto(`${DIR}/controles/marcha-18/relevo.h`)
    .split('=')[1]
    .matchAll(/-?[\d.]+(?=f)/g),
].map(Number);
const deLaPata = texto(`${DIR}/controles/montarse/pata.h`).match(/-?[\d.]+(?=f)/g).length;

// ---------- montarse ----------
/** Los tiempos de una prueba: 99 si no lo consigue. */
const montaje = (o) => {
  const t = o.tiempos.filter((x) => x < 99).sort((a, b) => a - b);
  const mitad = t.length >> 1;
  return {
    bien: t.length,
    de: o.total,
    mediana: t[mitad],
    peor: t.at(-1),
    limite: o.limite,
    en9: t.filter((x) => x <= 9).length,
  };
};
const deMontar = (f) => montaje(nueva(`montaje/${f}`));
const [entera, unaPata] = [deMontar('arma_sola'), deMontar('vuelta_sola')];
const [muda, apagada] = [deMontar('arma_mudo_sola'), deMontar('arma_off_sola')];
const unaPataMuda = deMontar('vuelta_mudo_sola');
const [seVa, seVaSola] = [deMontar('lejos'), deMontar('lejos_sola')];
const formulaMontada = montaje(json(`${DIR}/controles/montarse/medidas/pata-desmontada.json`));

// ---------- otros cuerpos ----------
const libre = (f) => json(`${DIR}/libre/${f}.json`);
const [raros, pocas] = [libre('raros'), libre('pocas-patas')];
export const cadena = libre('cadena/medidas/final');
export const enRaros = (o, q = 'con') => {
  const l = [o[q].valores, o[q].pie];
  return vale(o[q].bien, andanSeguro(...l), andan(...l));
};
const { ficha } = cadena.azar;
// los que son como los que practicó (PRACTICO, en datos_raros.py): patas iguales y del derecho
const PRACTICO = { 1: [3, 6], 2: [4, 8], 3: [6, 9], 4: [8, 10] };
const parecidos = ficha.map(
  ([c, p, distintas, reves, colgadas]) =>
    !distintas && !reves && !colgadas && p >= PRACTICO[c][0] && p <= PRACTICO[c][1],
);
const deLosParecidos = (si) => {
  const l = cadena.azar.con.valores.map((v, i) => [v, cadena.azar.con.pie[i]]);
  const suyos = l.filter((_, i) => parecidos[i] === si);
  return [suyos.length, andan(...[0, 1].map((k) => suyos.map((x) => x[k])))];
};
const varios = ficha.flatMap(([c], i) => (c > 1 ? [i] : []));
const deVarios = (q) => {
  const { valores, pie } = cadena.azar[q];
  return andan(...[valores, pie].map((l) => varios.map((i) => l[i])));
};
const ciempies = libre('montaje/ciempies-uno-ve');
const ciempiesFormula = libre('montaje/ciempies-con-formula-y-azar');
const ciempiesMudo = libre('montaje/ciempies-uno-ve-sin-mensajes');
const extra = libre('cadena/medidas/extra');
const sinAzar = libre('controles')['sin nada de azar en los gestos'];

// ---------- la práctica ----------
const RED = json(`${DIR}/RED.json`);
const [millones, minutos] = RED.base.at(-1);
const minutosCruzadas = RED.baseCruz.at(-1)[1];
const numeros = constante('cuerpo/fuentes/red.js', 'RED_CUERPO').n;
const momentos = constante('cuerpo/fuentes/red.js', 'RED_CUERPO').edades.length;
const CUERPOS = 1536; // los que practican a la vez
const segundosDePractica = (millones * 1e6) / 30; // treinta decisiones por segundo
const vuelve = nueva('d_curva').curva.filter((p) => p.min > RED.corte);
const posturas = nueva('d_posturas').posturas;
/** Segundos desde que se les quita el rumbo hasta que las patas van a 0,8 metros por segundo. */
const vuelven = (vuelve.find((p) => p.v >= 0.8).min - RED.corte) * 60;
// el rato de más para que se oigan entre centros: tres tramos
const deMas = json(`${DIR}/libre/cadena/registros/cuaderno.json`)
  .filter((e) => e.papel === 'obra')
  .reduce((s, e) => s + e.dura, 0);
const nucleos = +texto(`${DIR}/registros/lscpu.txt`).match(/^CPU\(s\): +(\d+)/m)[1];
const examen = datos('cuerpo').examen.filas.length;
const kb = (2 * numeros) / 1000;
/** Lo que avanza el centro en una grabación, en metros, y lo que dura. */
const tramos = posturas.map(({ cuadros, fps }) => {
  const [a, b] = [cuadros[0], cuadros.at(-1)];
  return [Math.hypot(b[0] - a[0], b[1] - a[1]) / 100, cuadros.length / fps];
});
const [ARRANCA, DIEZ] = [6, 10]; // segundos que se le dejan para arrancar y que se la mide
const REPETIDAS = [1, 2, 3].map((i) => seLevantan(`repetida_${i}`));
const [MEM, SENT, H1, H2] = ['MEM', 'SENT', 'H1', 'H2'].map(
  (k) => +texto(`${DIR}/red.h`).match(new RegExp(`\\b${k} = (\\d+)`))[1],
);
// de cuántos centros y de cuántas patas son los sorteados
const sorteo = [
  Math.max(...ficha.map((f) => f[0])),
  Math.min(...ficha.map((f) => f[1])),
  Math.max(...ficha.map((f) => f[1])),
];

export default [
  ['#: se oyen entre ellas. #: mensajes cortados', [1, 0], DISENO],
  ['las patas, a #: son varias', [1 / 3], DISENO],
  [
    'Todas sus piezas hacen esta misma cuenta con los mismos # números: # sentidos, su memoria y lo que oye; #; #; y salen su memoria nueva y los # ángulos que le pide al músculo.',
    [numeros, SENT, H1, H2, 2],
  ],
  ['# centros unidos | # de #', [3, enRaros(cadena.tres), CASOS]],
  ['Todo al azar, # cuerpos sorteados | # de #', [CASOS, enRaros(cadena.azar), CASOS]],
  ['# centros en fila, # patas | # de #', [6, 12, enRaros(cadena.largo), CASOS]],
  ['Cada pata de un tamaño | # de #', [enRaros(raros.distintas), CASOS]],
  ['Una pata colgada de otra | # de #', [enRaros(raros.colgada), CASOS]],
  ['Un centro con # patas | # de #', [12, enRaros(raros.doce), CASOS]],
  ['Una pata del revés | # de #', [enRaros(raros.reves), CASOS]],
  ['Todas las patas al mismo lado | # de #', [enRaros(raros.lado), CASOS]],
  [
    '# centros en fila: se le sueltan las # patas y vuelven a engancharse. Después va más despacio: a # metros por segundo, no a # | # de #',
    [6, ciempies.patas, ciempies.velDespues, ciempies.velAntes, ciempies.bien, ciempies.total],
  ],
  [
    'Cuántos de # cuerpos andan: van de pie y a # metro por segundo o más cuando se les pide #.',
    [CASOS, 0.5, 1],
  ],
  [
    'Con los mensajes cortados no anda #.',
    [Math.max(...Object.values(raros).map((o) => enRaros(o, 'sin')))],
  ],
  [
    'De los sorteados al azar, #; con el azar en los gestos que lleva la red, #.',
    [enRaros(cadena.azar, 'mano, se repite'), enRaros(cadena.azar, 'mano, se repite, con azar')],
  ],
  [
    'Y con solo # patas, que sí las practicó, la red anda en # de #.',
    [3, enRaros(pocas.tresPatas), CASOS],
  ],
  ['Con sus # patas | # m/s', [5, red[5].media]],
  ['Recién perdida una | # m/s', [red.quita1.media]],
  ['Recién perdidas # | # m/s', [2, red.quita2.media]],
  ['Con los mensajes de otro cuerpo | # m/s', [red.ajenos.media]],
  ['Si se le cortan los mensajes | # m/s', [red.sin.media]],
  ['Con las rodillas cruzadas | # m/s', [red.cruz.media]],
  ['Rodillas cruzadas, tras volver a practicar | # m/s', [red.cruz2.media]],
  ['En colinas | # m/s', [red.suelo_colinas.media]],
  ['En escalones | # m/s', [red.suelo_escalones.media]],
  [
    'Desmontada entera, se vuelve a montar sin ayuda del programa | # de #',
    [entera.bien, entera.de],
  ],
  ...cada('Lo mismo, con los mensajes cortados | # de #', [
    [muda.bien, muda.de],
    [unaPataMuda.bien, unaPataMuda.de],
  ]),
  ['Una pata arrancada vuelve sin ayuda del programa | # de #', [unaPata.bien, unaPata.de]],
  [
    'Velocidades: se les pide # metro por segundo hacia un sitio y se mide cuánto avanzan hacia él.',
    [1],
    CASO,
  ],
  [
    'Es la media de # cuerpos sorteados que la red no había visto, en llano salvo donde se dice.',
    [CASOS],
  ],
  [
    'Recién perdidas # patas, # de los # casi se paran; en colinas, #; en escalones, #.',
    [2, red.quita2.parados, CASOS, red.suelo_colinas.parados, red.suelo_escalones.parados],
  ],
  ['Montarse: # intentos por caso, en llano y andando.', [entera.de]],
  [
    'Desmontada entera tarda unos # segundos, y la que más, #; con una pata arrancada, unos #, y la que más, #.',
    [entera.mediana, entera.peor, unaPata.mediana, unaPata.peor],
  ],
  [
    'Sin ayuda quiere decir que nadie la empuja y que el imán que engancha alcanza siempre # metro.',
    [0.5],
    DISENO,
  ],
  [
    '# cuerpos practicaron a la vez durante # minutos, con # a # núcleos de un procesador de servidor y sin tarjeta gráfica.',
    [CUERPOS, minutos, 2, nucleos],
    'los núcleos que se usaron están en las órdenes de los registros',
  ],
  [
    'Entre todos suman # días de práctica simulada, unos # minutos cada uno.',
    [segundosDePractica / 86400, segundosDePractica / CUERPOS / 60],
  ],
  [
    'Lo que ves al principio son # momentos guardados de ese entrenamiento, con sus números de verdad.',
    [momentos],
  ],
  [
    'Para saber si los mensajes servían de algo entrenamos otra red sin ellos, y andaba parecido: # metros por segundo frente a #. Sobraban.',
    [sinMensajes.anda.media, conMensajes.anda.media],
  ],
  ['En el minuto # se les quita a las patas y se quedan quietas.', [RED.corte]],
  ['Con unos # segundos más de entrenamiento vuelven a andar, ya con los mensajes.', [vuelven]],
  [
    'Para eso la red imita un rato a la que era antes; con esa práctica ya va a #.',
    [habla.anda.media],
  ],
  [
    'Cuando la dejamos ver a # solo, los que tenían varios dejaban de andar casi siempre: andaban # de #.',
    [1, deVarios('antes, uno'), varios.length],
  ],
  [
    'Practicando otros # minutos, imitando a la de antes, aprendió a pasar el aviso de cuerpo en cuerpo.',
    [deMas],
  ],
  [
    'El primer intento, con hasta #, no bastó para #: nadie practicaba oírlo de uno que tampoco la ve y pasárselo a otro. Con #, sí.',
    [3, 6, 4],
    DISENO,
  ],
  ['Con # solo cuerpo sigue mandando la red de siempre.', [1], CASO],
  [
    'Al cruzarlas se queda en # metros por segundo, y lo que ves después es el entrenamiento que le hizo falta para mejorar, grabado y acelerado.',
    [red.cruz.media],
  ],
  [
    'A # metro se engancha con un imán simulado; aquí, pasados # segundos, alcanza más.',
    [0.5, 9],
    DISENO,
  ],
  ['Apoyos de cada pata en los últimos # segundos', [6], DISENO],
  ['Practicaron # a la vez. Aprende #, aprenden todos.', [CUERPOS, 1]],
  ['Cada una busca a su cuerpo. Ya de vuelta: # de #.', [null, null], AHORA],
  ['# cuerpo', [null], AHORA],
  ['Se han encontrado. Vuelven a ser #.', [1], DISENO],
  ['Está entera otra vez. Ha tardado ${.cuerpo-tardo}.', [], AHORA],
  ['Ya suman ${.cuerpo-mas} más.', [], DATOS],
  ['Así andaban con ${.cuerpo-ed} de práctica entre todos.', [], DATOS],
  ['Práctica ${.cuerpo-ed}', [], DATOS],
  [
    'Cada trozo del cuerpo ejecuta la misma red neuronal: ${.cuerpo-np} números.',
    [],
    'los cuenta la página en la red que corre, y numeros.test.mjs',
  ],
  ['Hay ${.cuerpo-copias} copias en este cuerpo.', [], AHORA],
  ['Ahora avanza a # metros por segundo.', [null], AHORA],
  [
    'Con un centro practicó con entre # y # patas, iguales y del derecho.',
    [PRACTICO[1][0], PRACTICO[1][1]],
  ],
  [
    'Si le juntas otros cuerpos, la luz la ve # solo y se lo tiene que contar a los demás.',
    [1],
    CASO,
  ],
  [
    'Eso lo hace otra red igual: partió de esta y practicó # minutos más, con hasta # cuerpos. Con #, nunca.',
    [deMas, Math.max(...Object.keys(PRACTICO)), 6],
  ],
  [
    'La idea de repetir la misma red en cada pieza del cuerpo es de Pathak y otros (NeurIPS #) y de Huang, Mordatch y Pathak (ICML #), que ya vieron que así anda en cuerpos que no practicó.',
    [2019, 2020],
    AJENO,
  ],
  [
    'Imitar a una red que sabe más, para arreglarse con menos, de Lee y otros (Science Robotics, #).',
    [2020],
    AJENO,
  ],
  [
    'Hablar solo con los vecinos, como en la portada, de Mordvintsev y otros (Distill, #).',
    [2020],
    AJENO,
  ],
  [
    'Se entrena con PPO, un método que prueba, puntúa y corrige la red a pasos cortos, de Schulman y otros (#), con muchas copias a la vez, como Rudin y otros (#).',
    [2017, 2021],
    AJENO,
  ],
  [
    'La física sigue los pasos pequeños de Macklin y otros (#) y las uniones blandas de Erin Catto (#).',
    [2019, 2024],
    AJENO,
  ],
  ['Robots reales que se rehacen tras un golpe: Yim y otros (#).', [2007], AJENO],
  ['Practicó con #, como mucho.', [PRACTICO[1][1]]],
  ['Cuerpos de # patas sorteados ahora mismo.', [5], CASO],
  ['Tienen # segundos para levantarse y arrancar, y se mide durante #.', [ARRANCA, DIEZ]],
  [
    'Aprueban si van a # metro por segundo o más y pasan de pie # de cada # instantes; se les pide # metro, en llano.',
    [0.5, 9, 10, 1],
    'es lo que se pide para aprobar',
  ],
  ['En cuerpos sorteados, con # solo centro viendo la luz, ¿andan?', [1], CASO],
  [
    'Cuerpos sorteados ahora mismo, cada uno de una forma: de uno a # centros unidos y de # a # patas, a veces desiguales, del revés o colgadas de otra.',
    [...sorteo],
  ],
  [
    'La red practicó con hasta # centros y patas iguales, del derecho.',
    [Math.max(...Object.keys(PRACTICO))],
  ],
  ['Tienen # segundos para arrancar y se mide durante #.', [ARRANCA, DIEZ]],
  ['Sin mensajes, # de # no avanzan.', [red.sin.parados, CASOS]],
  [
    'Y no basta con que llegue algo: con los mensajes de otro cuerpo va a # m/s.',
    [red.ajenos.media],
  ],
  ['Sin imitarse, # de # casi se paran.', [sola.anda.parados, CASOS]],
  [
    'Sin practicar, # de # casi se paran; después, #.',
    [red.cruz.parados, CASOS, red.cruz2.parados],
  ],
  [
    'Y al aprender esto olvida buena parte de lo anterior: con las rodillas bien, esta red va a # m/s.',
    [red.cruz_vuelta.media],
  ],
  ['Con # solo centro anda la red de siempre, sin # minuto más de práctica.', [1, 1], CASO],
  [
    'Con varios, otra igual: partió de ella y practicó # minutos más, con cuerpos de #, # y # centros; con #, nunca.',
    [deMas, ...Object.keys(PRACTICO).slice(1).map(Number), 6],
  ],
  ['# cuerpos por fila, con medidas y roce del suelo sorteados.', [CASOS]],
  [
    'Se les pide # metro por segundo hacia un lado; se miden # segundos después de # de arranque.',
    [1, DIEZ, ARRANCA],
  ],
  [
    'Andan si van a # metros por segundo o más y están de pie # de cada # instantes: el primer centro a # centímetros del suelo o más, por el tamaño del cuerpo, y la espalda hacia arriba.',
    [0.5, 9, 10, 20],
    'es lo que se pide para aprobar',
  ],
  [
    'En la fila «Todo al azar» se sortea la forma de cada uno: de uno a # centros y de # a # patas.',
    [...sorteo],
  ],
  [
    '# de los # son como los que practicó, con otras medidas; los demás, no.',
    [deLosParecidos(true)[0], CASOS],
  ],
  ['Con varios centros, a # solo, sorteado, se le dice hacia dónde está la luz.', [1], CASO],
  [
    'Los centros se oyen entre sí a volumen entero; a sus patas, como siempre, a #.',
    [1 / 3],
    DISENO,
  ],
  [
    'La fórmula es la misma de siempre, # marchas de # números, sin volver a ajustarla; con varios centros, cada uno va medio paso detrás del anterior.',
    [2, deLaMarcha.length / 2],
  ],
  ['Andan, de # | La red | Cable cortado | La fórmula', [CASOS]],
  ['# patas, como practicó', [5], CASO],
  ['# patas', [8], CASO],
  ['# patas', [10], CASO],
  ['# centros unidos, # patas', [2, 8], CASO],
  ['# centros unidos, # patas', [3, 9], CASO],
  ['# centros en fila, # patas', [4, 8], CASO],
  ['# patas, # del revés', [6, 2], CASO],
  ['# patas, una del revés', [5], CASO],
  ['Las # patas al mismo lado', [5], CASO],
  [
    'La red de antes no sabía hacerlo: de los # sorteados con varios centros, con # solo viendo la luz andaban #, y ahora andan #.',
    [varios.length, 1, deVarios('antes, uno'), deVarios('con')],
  ],
  [
    'Practicó # minutos más imitando a la de antes, que los movía con todos los centros viendo la luz.',
    [deMas],
  ],
  [
    'Con cuerpos de hasta # centros no bastaba: el de # andaba en # de #.',
    [3, 6, enRaros(libre('cadena/medidas/b1_filas').largo), CASOS],
  ],
  [
    'Practicando lo mismo que esta, pero sin los de #, en #.',
    [4, enRaros(libre('cadena/medidas/c3_filas').largo)],
  ],
  [
    'Con #, # centro practica oír el aviso de uno que tampoco la ve y pasárselo a otro. Con #, sí.',
    [3, 0, 4],
    DISENO,
  ],
  ['Andan, de # | Al azar | # centros | # en fila', [CASOS, 3, 6]],
  ['La red, # solo', [1], CASO],
  ['La red de antes, # solo', [1], CASO],
  ['La fórmula, # solo', [1], CASO],
  [
    'La red necesita que sus piezas se hablen y un poco de azar en los gestos: sin él, con # o # patas en # solo centro no anda #.',
    [10, 12, 1, sinAzar.diez.bien + sinAzar.doce.bien],
  ],
  ['Andan, de # | Al azar | # patas | Una del revés', [CASOS, 12]],
  ['Un ciempiés de # centros unidos, con sus # patas sueltas', [6, ciempies.patas]],
  [
    'Las # se enganchan # de # veces, en # segundos de mediana.',
    [ciempies.patas, ciempies.bien, ciempies.total, ciempies.mediana],
  ],
  ['Vuelven a quedar # en cada centro, como antes.', [ciempies.patas / 6]],
  [
    'Eso sí: # de las # veces acaba panza arriba y le cuesta levantarse: al minuto, # siguen así.',
    [ciempies.panzaArriba, ciempies.total, ciempies.panzaMinuto],
  ],
  ['Con los mensajes cortados no se rehace #.', [ciempiesMudo.bien]],
  [
    'Una fórmula también lo rehace las #, en # segundos de mediana, con todos los centros viendo la luz.',
    [ciempiesFormula.bien, ciempiesFormula.mediana],
  ],
  [
    'Practicó con cuerpos sorteados de # a # patas, de distinto tamaño y fuerza, en llano, cuestas, escalones y hielo, con empujones y patas que se caían.',
    [PRACTICO[1][0], PRACTICO[1][1]],
  ],
  ['Cada pieza lee la memoria de las que toca, # números, # veces por segundo.', [MEM, 30]],
  [
    'No se programa nada nuevo: se la pone a practicar otra vez, # minutos, con las rodillas ya cruzadas.',
    [minutosCruzadas],
  ],
  ['Con # patas menos, # de # casi se paran.', [2, red.quita2.parados, CASOS]],
  [
    'En colinas va a # m/s y # de # casi se paran. En escalones, a # y #.',
    [
      red.suelo_colinas.media,
      red.suelo_colinas.parados,
      CASOS,
      red.suelo_escalones.media,
      red.suelo_escalones.parados,
    ],
  ],
  ['Si pierde # patas de golpe, # de # casi se paran.', [3, red.quita3.parados, CASOS]],
  [
    'Sin nada de azar en los gestos va más despacio: # m/s en vez de #.',
    [red.seco.media, red[5].media],
  ],
  [
    'Con las rodillas cruzadas y tras practicar, # en vez de #, y # de # casi se paran.',
    [red.cruz2seco.media, red.cruz2.media, red.cruz2seco.parados, CASOS],
  ],
  ['La de la página es la que mejor salió de #.', [1 + otras.length]],
  [
    'Entrenada otras # veces desde cero, con las mismas órdenes, va a #, # y # m/s, y recién perdida una pata casi se paran #, # y # de #; en esta, #.',
    [
      otras.length,
      ...otras.map((o) => o[5].media),
      ...otras.map((o) => o.quita1.parados),
      CASOS,
      red.quita1.parados,
    ],
  ],
  [
    'Lo que sale siempre: sin mensajes se paran, y volcadas se levantan #, # y # de # (esta, #).',
    [...REPETIDAS, CASOS, seLevantan('red')],
  ],
  [
    '# marchas escritas a mano que se turnan, una de pie y otra mientras está volcada, van a # m/s (esta, #) y se levantan # de # (esta, #).',
    [2, marcha[5].media, red[5].media, seLevantan('marcha_relevo'), CASOS, seLevantan('red')],
  ],
  [
    'Es sin azar en los gestos, que les estorba; con el mismo que esta, # m/s y #.',
    [marchaConAzar[5].media, seLevantan('marcha_relevo_con_azar')],
  ],
  [
    'Con otra fórmula para las patas sueltas se vuelven a montar # de # veces, en # segundos de mediana (esta, #).',
    [formulaMontada.bien, formulaMontada.de, formulaMontada.mediana, entera.mediana],
  ],
  [
    'Con las # patas al mismo lado no anda: # de #. Con una del revés, #.',
    [5, enRaros(raros.lado), CASOS, enRaros(raros.reves)],
  ],
  [
    'Y con # patas, aunque las practicó, solo # van de pie y a # metro por segundo o más; con #, #.',
    [3, enRaros(pocas.tresPatas), 0.5, 4, enRaros(pocas.cuatroPatas)],
  ],
  [
    'Si el cuerpo se va y no espera a su pata, # de # no lo alcanzan en # segundos.',
    [seVa.de - seVa.bien, seVa.de, seVa.limite],
  ],
  ['Es con las ayudas de esta página; sin ellas, #.', [seVaSola.de - seVaSola.bien]],
  [
    'La pata suelta sabe dónde está su cuerpo y se engancha con un imán que, pasados # segundos, alcanza más.',
    [9],
    DISENO,
  ],
  [
    '# minutos de entrenamiento con # a # núcleos de procesador y sin tarjeta gráfica. # números, # kB.',
    [minutos, 2, nucleos, numeros, kb],
    'los núcleos que se usaron están en las órdenes de los registros',
  ],
  ['# minutos son los tramos que quedaron en la red final.', [minutos]],
  [
    'En los # primeros usó # de los # núcleos: en los otros # se entrenaba a la vez una red de comparación.',
    [RED.corte, 2, nucleos, 2],
    'los núcleos que se usaron están en las órdenes de los registros',
  ],
  [
    'Con las rodillas cruzadas usó # núcleos, y al final los #.',
    [3, nucleos],
    'los núcleos que se usaron están en las órdenes de los registros',
  ],
  [
    'Repetir la misma red en cada pieza del cuerpo: Pathak y otros (NeurIPS #) y Huang, Mordatch y Pathak (ICML #), que ya vieron que así anda en cuerpos que no practicó.',
    [2019, 2020],
    AJENO,
  ],
  ['Hablar solo con los vecinos: Mordvintsev y otros (Distill, #).', [2020], AJENO],
  [
    'El método de aprendizaje, PPO, que prueba, puntúa y corrige la red a pasos cortos: Schulman y otros (#).',
    [2017],
    AJENO,
  ],
  ['Con muchas copias a la vez: Rudin y otros (#).', [2021], AJENO],
  [
    'Imitar a una red que sabe más para aprender a arreglarse con menos: Lee y otros (Science Robotics, #).',
    [2020],
    AJENO,
  ],
  [
    'La física: pasos pequeños de Macklin y otros (#) y uniones blandas de Erin Catto (#).',
    [2019, 2024],
    AJENO,
  ],
  [
    'Los de cuerpos de # solo centro con otras formas, con libre/mide.mjs, y los de varios centros, con libre/cadena/final.mjs y libre/montaje.mjs, sobre el que mueve a la criatura que se toca. Registros en entrenamiento/registros/.',
    [1],
    CASO,
  ],
  ['Prueba | Lo logran | En # s | Mediana', [9], DISENO],
  [
    'Una fórmula de # números, sin red y sin ayudas | # de # | # | # s',
    [
      deLaMarcha.length + deLaPata,
      formulaMontada.bien,
      formulaMontada.de,
      formulaMontada.en9,
      formulaMontada.mediana,
    ],
  ],
  [
    '# cuerpos por caso, sorteados con semillas que no se usaron al practicar: tamaño (de # a # veces), largo de cada tramo (de # a #), sitio de cada pata, fuerza (de # a #) y roce con el suelo (de # a #); el peso sale de las medidas.',
    [192, 0.85, 1.15, 0.82, 1.2, 0.85, 1.2, 0.5, 1.2],
    'son los márgenes del sorteo, escritos en el examen',
  ],
  [
    'Es # sola red, de # solo entrenamiento: son # cuerpos distintos, no # redes.',
    [1, 1, CASOS, CASOS],
  ],
  [
    'Suelo llano salvo donde se dice; colinas y escalones son # solo terreno cada uno, el de la pieza.',
    [1],
    CASO,
  ],
  [
    'Con el mismo azar en los gestos con el que acabó de practicar (#), que es el que lleva la página.',
    [posturas.at(-1).azar],
  ],
  [
    'Se les deja arrancar # segundos y se mide durante #; con patas recién perdidas, de los # a los # segundos después.',
    [ARRANCA, DIEZ, 2, 10],
    'es como se mide',
  ],
  ['«Casi parados»: menos de # m/s hacia donde se les pide.', [PARADO], 'es el límite'],
  ['Caso | Media, m/s | De # a # % | Casi parados', [10, 90], 'es la cabecera de la tabla'],
  ['Rodillas cruzadas y # minutos más de práctica', [minutosCruzadas]],
  ['# patas, sin nada de azar en los gestos', [5], CASO],
  ['# patas de nacimiento', [4], CASO],
  ['# patas de nacimiento', [3], CASO],
  ['# fórmulas de # números que se turnan', [2, deLaMarcha.length / 2]],
  [
    '# marchas, cada una con una onda por pata y # números, buscados por evolución en la misma física.',
    [2, deLaMarcha.length / 2],
  ],
  [
    'Con el cuerpo vencido más de # grados manda la que practicó levantarse; si no, la que practicó andar entera, con una pata recién perdida y en cuestas.',
    [60],
    DISENO,
  ],
  ['A las # se les restan puntos por ir por el suelo.', [2], CASO],
  [
    '# minutos en # núcleos. Los # números: #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #; #.',
    [12, nucleos, deLaMarcha.length, ...deLaMarcha],
    'lo que tardó la búsqueda no quedó en ningún registro',
  ],
  [
    'En llano | # | # de # | # | # de #',
    [marcha[5].media, marcha[5].parados, CASOS, red[5].media, red[5].parados, CASOS],
  ],
  [
    'Recién perdida una pata | # | # de # | # | # de #',
    [
      marcha.quita1.media,
      marcha.quita1.parados,
      CASOS,
      red.quita1.media,
      red.quita1.parados,
      CASOS,
    ],
  ],
  [
    'En colinas | # | # de # | # | # de #',
    [
      marcha.suelo_colinas.media,
      marcha.suelo_colinas.parados,
      CASOS,
      red.suelo_colinas.media,
      red.suelo_colinas.parados,
      CASOS,
    ],
  ],
  [
    'En escalones | # | # de # | # | # de #',
    [
      marcha.suelo_escalones.media,
      marcha.suelo_escalones.parados,
      CASOS,
      red.suelo_escalones.media,
      red.suelo_escalones.parados,
      CASOS,
    ],
  ],
  [
    'Aprendió | probando, # cuerpos a la vez. Sin ejemplos de nadie: con premios por avanzar, ir derecha y levantar los pies, y al final imitándose a sí misma. La del suelo roto, por el camino, copió además a una fórmula, y siguió sola hasta pasarla en bloques y piedras',
    [CUERPOS],
  ],
  [
    'Costó | # minutos con # a # núcleos, sin tarjeta gráfica; la de varios centros, # más, y la del suelo roto, otras # horas. Pesa # kB',
    [minutos, 2, nucleos, deMas, minutosDeMas / 60, kb],
    'los núcleos que se usaron están en las órdenes de los registros',
  ],
  [
    'Aprendió | probando, sin ejemplos: # cuerpos a la vez. La del suelo roto, por el camino, copió a una fórmula',
    [CUERPOS],
  ],
  [
    'Cuerpo ${k + 1}, empieza volcado ${num(Math.max(0, d.con[k]), 2)} m/s, de pie el ${num(d.conPie[k] * 100)} % del rato Con el cable cortado, ${num(Math.max(0, d.sin[k]), 2)} m/s y el ${num(d.sinPie[k] * 100)} %',
    [],
    DATOS,
  ],
  ['${f.parados} de ${f.casos}', [], DATOS],
  ['# de #', [marcha.quita2.parados, CASOS]],
  ['# de #', [red.volcada.parados, CASOS]],
  ['# números, los mismos en cada pieza.', [numeros]],
  ['fórmula, # m', [DIEZ * marcha[5].media]],
  ['la red, # m', [DIEZ * red[5].media]],
  ['fórmula, # se para', [marcha.volcada.parados]],
  ['la red, # se para', [red[5].parados]],
  ['la red, # se paran', [red.volcada.parados]],
  ['con mensajes, # m', [DIEZ * conMensajes.anda.media]],
  ['entrenada muda, # m', [DIEZ * sinMensajes.anda.media]],
  ['con mensajes, # m', [DIEZ * red[5].media]],
  ['entrenada muda, # m', [DIEZ * calla.anda.media]],
  ['En llano, fórmula: # m', [DIEZ * marcha[5].media]],
  ['En llano, la red: # m', [DIEZ * red[5].media]],
  ['Volcada, fórmula: # se para', [marcha.volcada.parados]],
  ['Volcada, la red: # se paran', [red.volcada.parados]],
  ['Primera versión, con mensajes: # m', [DIEZ * conMensajes.anda.media]],
  ['Primera versión, entrenada muda: # m', [DIEZ * sinMensajes.anda.media]],
  ['La de ahora, con mensajes: # m', [DIEZ * red[5].media]],
  ['La de ahora, entrenada muda: # m', [DIEZ * calla.anda.media]],
  ['Cuerpo ${i + 1} ${num(Math.max(0, B3[b][2][i] * 10), 1)} m en # segundos', [DIEZ], DATOS],
  [
    'Son # marchas que se turnan, de # números cada una: una de pie y otra mientras está volcada.',
    [2, deLaMarcha.length / 2],
  ],
  [
    'Van más deprisa que la red y se levantan # de # veces; la red, #.',
    [seLevantan('marcha_relevo'), CASOS, seLevantan('red')],
  ],
  [
    'Los # números salen de # minutos de búsqueda en la misma física.',
    [deLaMarcha.length, 12],
    'lo que tardó la búsqueda no quedó en ningún registro',
  ],
  [
    'La fórmula va sin azar en los gestos, que le estorba; con el de la red va a # metros por segundo y se levanta # veces.',
    [marchaConAzar[5].media, seLevantan('marcha_relevo_con_azar')],
  ],
  [
    'Lo de la red no es correr más: es que # pieza manda ni hay reloj común, y que desmontada se vuelve a montar antes que otra fórmula: # segundos de mediana contra #.',
    [0, entera.mediana, formulaMontada.mediana],
  ],
  ['Cada luz es un cuerpo, # por grupo.', [CASOS]],
  ['Cada luz es un cuerpo del examen, # por grupo, y acaba donde acabó.', [CASOS]],
  // la entrada: con sus mensajes y con ellos cortados
  ['# de # se levantan y andan', [seLevantan('red'), CASOS]],
  ['# de # se levantan y andan', [seLevantan('red_sin'), CASOS]],
  ['# m en # s', [...tramos[0]]],
  ['# m en # s', [...tramos[1]]],
  ['# m en # s', [...tramos[2]]],
  ['# m en # s', [...tramos[3]]],
  ['# m en # s', [...tramos[4]]],
  ['# días de práctica en # minutos.', [segundosDePractica / 86400, minutos]],
  ['Es la suma de # cuerpos que practicaban a la vez. Nadie les enseñó a andar.', [CUERPOS]],
  [
    'En el minuto # dejamos de decirles a las patas adónde ir: se paran, y aprenden a contárselo.',
    [RED.corte],
  ],
  ['# segundo', [60 * posturas[0].min]],
  ['minuto #', [posturas[1].min]],
  ['minuto #', [posturas[2].min]],
  ['minuto #', [posturas[3].min]],
  ['minuto #', [posturas[4].min]],
  ['Minuto ${num(cu.x[k], 1)} ${num(cu.y[k])} % de lo que se le pide', [], DATOS],
  [
    'Esta red es la que mejor salió: va a # metros por segundo; repetida # veces desde cero, a #, # y #.',
    [red[5].media, otras.length, ...otras.map((o) => o[5].media)],
  ],
  [
    'Pero las # aprenden a levantarse y seguir a # metro por segundo o más: # de # esta; #, # y # las otras.',
    [1 + otras.length, 0.5, seLevantan('red'), CASOS, ...REPETIDAS],
  ],
  ['Practicó # minutos y dejó de pararse.', [minutosCruzadas]],
  [
    'Y aquí falla: si pierde # patas de golpe, # de # casi se paran.',
    [3, red.quita3.parados, CASOS],
  ],
  ['Son # de sus # pruebas; el resto está en «Todos los números».', [6, examen], DISENO],
  ['Se le pide # metro por segundo.', [1], CASO],
  ['Son # de sus # pruebas; el resto está en «Todos los números».', [4, examen], DISENO],
  ['# de media. # de # casi parados', [red[5].media, red[5].parados, CASOS]],
  ['# de media. # de # casi parados', [red.cruz.media, red.cruz.parados, CASOS]],
  ['# de media. # de # casi parados', [red.cruz2.media, red.cruz2.parados, CASOS]],
  ['# de media. # de # casi parados', [red.quita1.media, red.quita1.parados, CASOS]],
  [
    '# de media. # de # casi parados',
    [red.suelo_escalones.media, red.suelo_escalones.parados, CASOS],
  ],
  ['# de media. # de # casi parados', [red.quita3.media, red.quita3.parados, CASOS]],
  ['Sus # patas: #', [5, red[5].media]],
  ['Rodillas cruzadas, sin practicar: #', [red.cruz.media]],
  ['Rodillas cruzadas, tras practicar: #', [red.cruz2.media]],
  ['Recién perdidas #: #', [3, red.quita3.media]],
  ['Sin él, tras practicar casi se paran # de #.', [red.cruz2seco.parados, CASOS]],
  ['En cada cuerpo, solo un centro ve la luz. Andan # de #.', [enRaros(cadena.azar), CASOS]],
  [
    'Los cuerpos los sorteó el azar: hasta # centros y # patas, a veces desiguales, del revés o colgadas de otra.',
    [Math.max(...ficha.map((f) => f[0])), Math.max(...ficha.map((f) => f[1]))],
  ],
  ['# se parecen a los que practicó.', [deLosParecidos(true)[0]]],
  ['De los otros #, que nunca practicó, andan #.', [...deLosParecidos(false)]],
  ['De los # que no se parecen a los que practicó, andan #.', [...deLosParecidos(false)]],
  ['Con el cable cortado, no anda # de estos #.', [enRaros(cadena.azar, 'sin'), CASOS]],
  [
    '${…}, ${f.p} patas${…} ${num(Math.max(0, v[0][k]), 2)} m/s, de pie el ${num(v[1][k] * 100)} % del rato',
    [],
    DATOS,
  ],
  ['${f.c} centros', [], DATOS],
  // los que se sortean en el aparato de quien mira
  ['solo andan ${b}', [], AHORA],
  ['Andan ${b}', [], AHORA],
  ['${…}${…} de ${k}.', [], AHORA],
  [
    'Los # de un centro los mueve la red de siempre; los otros #, otra igual con # minutos más de práctica.',
    [CASOS - varios.length, varios.length, deMas],
  ],
  ['Los de varios centros los mueve otra red igual, con # minutos más de práctica.', [deMas]],
  [
    'Una fórmula a mano, con más pistas y una regla que repite el aviso, anda en # y va más deprisa.',
    [enRaros(cadena.azar, 'mano, se repite')],
  ],
  [
    'De otros # con las patas a # solo lado, la red anda en #; con # patas, en #.',
    [CASOS, 1, enRaros(raros.lado), 3, enRaros(pocas.tresPatas)],
  ],
  [
    'Una fórmula a mano, con más pistas, anda en # de los # del examen.',
    [enRaros(cadena.azar, 'mano, se repite'), CASOS],
  ],
  ['Con las patas a # solo lado, la red anda en # de otros #.', [1, enRaros(raros.lado), CASOS]],
  ['La desmontamos # veces. Se rehízo sola las #.', [entera.de, entera.bien]],
  ['Desmontada, ${F[0].bien} de cada ${F[0].total} se rehacen solas.', [], DATOS],
  [
    'La que anda, sin que el programa la ayude y en menos de # minuto.',
    [entera.limite / 60],
    'es el límite de la prueba',
  ],
  ['Con los mensajes cortados, ${F[1].bien}.', [], DATOS],
  ['Con las patas apagadas, ${F[2].bien}.', [], DATOS],
  ['Con los mensajes cortados o las patas apagadas, # vez.', [muda.bien + apagada.bien]],
  ['# de # en # segundos', [entera.bien, entera.de, entera.limite]],
  ['# de # en # segundos', [muda.bien, muda.de, muda.limite]],
  ['Con todo: # de #', [entera.bien, entera.de]],
  ['Con los mensajes cortados: # de #', [muda.bien, muda.de]],
  ['Con las patas apagadas: # de #', [apagada.bien, apagada.de]],
  ['No llegó en # segundos', [entera.limite]],
  ['Entera en ${num(v, 1)} s', [], DATOS],
  [
    'Una fórmula también la monta las # veces, pero tarda más: # segundos de mediana contra #.',
    [formulaMontada.bien, formulaMontada.mediana, entera.mediana],
  ],
  ['Se le da hecho hacia dónde está el cuerpo y un imán que engancha a # metro.', [0.5], DISENO],

  // el marcador, lo que vale para las cuatro. Cada fila está con la IA que se examina
  ['Cada luz es # de cada # veces que lo consigue.', [1, 100], DISENO],
  ['Son # pruebas distintas: los números no se comparan entre filas.', [4], DISENO],
  ['${f.n}, ${…}: ${j ? f.b : f.a} de cada 100', [], DATOS],
];
