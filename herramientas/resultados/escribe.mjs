// docs/resultados/la-que-escribe.md
import zlib from 'node:zlib';
import { datos, examenLetras, lee } from '../../pruebas/comun.mjs';
import { filas, media } from '../../pruebas/frases/medidas.mjs';
import {
  corta,
  decisiones,
  dos,
  entero,
  enumera,
  es,
  fallos,
  json,
  lista,
  tabla,
} from './comun.mjs';

export const letras = datos('entrenamiento', 'web/datos-crece.js');
const vista = letras.examen;
// la de la página, la misma sin dormirse, y la que solo practicó crecer
const [pagina, despierta, soloCrecer] = letras.cuatro;

// si la letra ya se reconoce recién arrancado el trozo, antes de que la red haga nada
const recienHerida = zlib
  .gunzipSync(lee('entrenamiento/sueno/oficial/recien_con_duerme.csv.gz'))
  .toString()
  .trim()
  .split('\n')
  .slice(2)
  .filter((l) => l.split(',')[0] === l.split(',')[4]).length;
const seLee = (f) => f.seLee ?? (/^Recién herida/.test(f.que) ? recienHerida : 0);
const examen = [
  '## El examen',
  `**${vista.pregunta}**`,
  lista(corta(vista.condiciones, 'Crece 100 pasos', 'Parecido:', 'Todas reciben', 'Dormirse es')),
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
  lista([
    '«Aún se reconoce»: se parece más a su forma que a cualquiera de las otras 35. Es una medida más blanda, añadida después de ver la primera red.',
    'Las dos redes tienen 51.000 vueltas y comparten las 5.000 primeras. La que «solo practicó crecer» empieza siempre de una célula y nadie la rompe.',
    'Lo que se pedía para dar por buena la regla de dormirse se escribió antes de medirla.',
  ]),
  'Programas y casos, en [`entrenamiento/sueno/`](../../entrenamiento/sueno/LEEME.md).',
];

// doce heridas seguidas: cada serie, según las que lleva y, si se pide, solo en algunas formas
const serie = (nombre) => {
  const todos = filas(`entrenamiento/sueno/seguidas/${nombre}.csv.gz`);
  return (heridas, formas) => {
    const casos = todos.filter(
      (x) => x.heridas === heridas && (!formas || formas.includes(x.forma)),
    );
    return {
      de: casos.length,
      parecido: media(casos.map((x) => x.parecido)),
      seReconocen: casos.filter((x) => x.se_lee_como === x.forma).length,
      enBlanco: casos.filter((x) => x.se_lee_como < 0).length,
      vuelve: media(casos.map((x) => x.repuesto).filter((x) => x >= 0)),
    };
  };
};
const seguidas = {
  siempre: serie('siempre'),
  pincel: serie('pincel'),
  sinDormirse: serie('sin-dormirse'),
  masTiempo: serie('mas-tiempo'),
};
const DE_ERCEL = [42, 43, 44, 45]; // el sitio de la e, la r, la c y la l en la red
const [trasUna, trasDos, trasCinco, trasDoce] = [1, 2, 5, 12].map((n) => seguidas.siempre(n));
const pasada = filas('entrenamiento/sueno/seguidas/de-la-pagina/salida.csv');
const deLaPagina = (n) => pasada.find((x) => x.heridas === n).se_reconocen_de_cada_100;
const variasHeridas = [
  '## Varias heridas seguidas',
  `El examen es de una sola herida. Aquí son doce, una cada 200 pasos, a la red de la página, en ${es(trasUna.de)} letras. Se mide cada vez que ha tenido sus 200 pasos para curarse:`,
  tabla(
    [
      'Heridas',
      'Como las del examen',
      'Se reconocen',
      'Como un toque en la página',
      'Se reconocen',
      'Las del examen, sin dormirse',
      'Las del examen, una cada 800 pasos',
    ],
    [0, 1, 2, 3, 5, 8, 12].map((n) => [
      n,
      dos(seguidas.siempre(n).parecido),
      seguidas.siempre(n).seReconocen,
      dos(seguidas.pincel(n).parecido),
      seguidas.pincel(n).seReconocen,
      dos(seguidas.sinDormirse(n).parecido),
      dos(seguidas.masTiempo(n).parecido),
    ]),
  ),
  lista([
    `**Se acumulan.** Antes de medir escribimos que aguantar era no bajar de 0,60 de parecido y reconocerse 9 de cada 10. Con dos ya no se cumple: ${es(trasDos.seReconocen)} de ${es(trasDos.de)}, y hacían falta ${es(Math.ceil(0.9 * trasDos.de))}. Con cinco, el parecido es ${dos(trasCinco.parecido)}: peor que una letra entera recién herida. Sin los tres signos más pequeños, que una herida así se lleva enteros, deja de cumplirse con cuatro.`,
    'Un toque en la página borra un disco de unas cinco células de radio, más pequeño que la mayoría de los del examen, y así aguanta ocho. Arrastrando el dedo se borra más, y eso no se ha medido.',
    'No es por dormirse, porque sin la regla va peor. Tampoco le falta tiempo: con cuatro veces más entre una y otra sale lo mismo.',
    `Cada vez cura un poco peor. De lo que se lleva la primera vuelve un ${entero(trasUna.vuelve)} %; de la duodécima, un ${entero(trasDoce.vuelve)} %. Y si no queda ninguna célula viva, no vuelve nada: tras la primera hay ${es(trasUna.enBlanco)} en blanco, todas tildes o puntos, y tras la duodécima, ${es(trasDoce.enBlanco)}.`,
    `Las letras de «ercel» van peor que la media: tras cinco, ${dos(seguidas.siempre(5, DE_ERCEL).parecido)}, y con el toque de la página, ${dos(seguidas.pincel(5, DE_ERCEL).parecido)}.`,
    `La página dice ${deLaPagina(3)} y ${deLaPagina(12)} de cada 100 tras tres y tras doce, donde aquí salen ${entero(seguidas.siempre(3).seReconocen / seguidas.siempre(3).de)} y ${entero(trasDoce.seReconocen / trasDoce.de)}: son de otra pasada, con otro azar.`,
  ]),
  'Programa y casos, en [`entrenamiento/sueno/seguidas/`](../../entrenamiento/sueno/seguidas/LEEME.md).',
];

const parte = dos;
const ensayo = [
  '## El ensayo que decidió cómo entrenarla',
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
      `${es(f.seReconoce, 1)} %`,
      parte(f.sinTocar2000),
    ]),
  ),
  '«Durar» es seguir viviendo de una vuelta a la siguiente, sin empezar siempre de una célula. De la que hace las tres cosas sale la de ahora. Casos, en [`entrenamiento/examen/`](../../entrenamiento/examen/LEEME.md).',
];

// Las dos primeras decisiones se midieron en el ensayo, y ahí el 0,73 no es de la red de la página
const loQueSeQuita = letras.decisiones.map((x) => ({
  ...x,
  nota: x.nota.replace(
    'La de la memoria larga aquí',
    'Medido en el ensayo de arriba, sin dormirse. La de la memoria larga',
  ),
}));

const segundo = ['letras', 'letras-sin-dormirse', 'letras-solo-crecer'].map((f) =>
  examenLetras(`resultados/${f}.txt`),
);
const alPaso = (n, i) => segundo[i].filas.find((f) => f.paso === n).parecido;
const otroExamen = [
  '## Otro examen, escrito aparte',
  `\`entrenamiento/comprueba.cpp\` tiene la red y la regla de dormirse programadas otra vez, en C++ corriente, sin instrucciones vectoriales, y otras heridas: un círculo de 8 células de radio en el paso 200, en ${segundo[0].formas * segundo[0].veces} letras por red. El parecido:`,
  tabla(
    ['Red', 'Doscientos pasos después', 'En el paso 3.000'],
    [
      'La de la página',
      'La de la página, si no se duerme',
      'La que solo practicó crecer y no se duerme',
    ].map((que, i) => [que, alPaso(400, i), alPaso(3000, i)]),
  ),
  'Las salidas enteras, en `resultados/letras*.txt`.',
];

const { placas } = datos('entrenamiento', 'web/datos-placas.js');
const simbolo = [
  '## El símbolo, en nueve placas',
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
  `Aquí dormirse resta: ${placas.con.bien.p2000} en vez de ${placas.despiertas.con}. Sin el borde de fuera de las parcelas, el logotipo no sale ([\`entrenamiento/placas/\`](../../entrenamiento/placas/LEEME.md)).`,
];

// qué números sostienen «ercel»
const poda = json('entrenamiento/poda/examen.json');
const frenos = json('entrenamiento/poda/frenos.json');
const neuronas = json('entrenamiento/poda/neurona.json');
/** Lo que queda sin la neurona del freno en la red de la página, según las letras que escribe. */
const sinLaNeurona = (letras) =>
  neuronas.find((x) => x.que === 'La de la página' && x.letras === letras).sin.entera;
const NOMBRE = { ercl: 'e, r, c y l', ERCL: 'E, R, C y L' };
const LETRAS = 4; // las de «ercel», sin repetir
const despues = json('entrenamiento/poda/despues.json');
const alFinal = despues.seguir.at(-1);
const sinNumeros = [
  '## Lo que pasa al quitarle números',
  'De sus 14.080 números, en «ercel» intervienen 8.832. Buscamos cuáles puede perder: se apagan unos cuantos, que es ponerlos a cero, y se mira si las cuatro letras siguen saliendo a los 100 pasos, 64 veces cada una, con un azar distinto del que se usó para buscarlos.',
  tabla(
    ['', 'Parecido', 'La peor letra', 'Se reconocen', 'En blanco'],
    [
      ['Con todos', poda.entera_ercl],
      ['Con 3.095 apagados a la vez, los que encontró la búsqueda', poda.sin_sobrantes_ercl],
      ['Con uno solo apagado, el 6.204', poda.sin_uno_ercl],
    ].map(([que, x]) => [
      que,
      dos(x.parecido),
      dos(x.peor),
      `${es(x.se_leen)} de ${es(x.de)}`,
      `${es(x.en_blanco)} de ${es(x.de)}`,
    ]),
  ),
  `Es a los 100 pasos. Después baja un poco más antes de dormirse: a los ${es(alFinal.pasos)}, con los 3.095 apagados el parecido es ${dos(alFinal.sin_sobrantes.parecido)} y la peor letra, ${dos(alFinal.sin_sobrantes.peor)}; se siguen reconociendo todas. La red entera se queda en ${dos(alFinal.entera.parecido)}.`,
  `Si los 3.095 se eligen al azar, tantos en cada parte de la red como en la lista (lo que escucha, los sesgos, lo que cambia y los números propios de las cuatro letras), no escribe con ninguna de ${poda.al_azar.sorteos} listas, probadas con ${poda.al_azar.de / poda.al_azar.sorteos / LETRAS} veces cada letra: el parecido medio es ${dos(poda.al_azar.parecido)}. Y si se quitan los más pequeños, que es lo que se suele hacer, es ${dos(despues.los_mas_pequenos.parecido)} y se reconocen ${despues.los_mas_pequenos.se_leen} de ${despues.los_mas_pequenos.de}.`,
  `El número 6.204 es el sesgo de la neurona 60, que hace de umbral. Esa neurona escucha sobre todo la luz de su propia célula y se la quita: es un freno. El sesgo se suma a lo que le llega, y la calla hasta que la célula está casi encendida del todo. Sin él frena en cuanto la célula tiene un poco de luz: casi ninguna llega a verse, y las que se ven se apagan.`,
  `No es que ahí esté lo que la red sabe. Quitando la neurona entera ninguna letra queda en blanco, aunque salen peores. Con la e, la r, la c y la l el parecido es ${dos(sinLaNeurona('ercl').parecido)}, por debajo del 0,74 que nos pusimos para decir que aún escribe. Con E, R, C y L sí llega: ${dos(sinLaNeurona('ERCL').parecido)}. Las dos redes entrenadas otra vez desde cero acabaron con uno parecido, en otra neurona, y sin la suya también llegan, pero no aprendieron las minúsculas y solo se han medido con las mayúsculas. Todo esto se midió después del examen, para entenderlo:`,
  tabla(
    [
      'Red',
      'Letras',
      'Neurona',
      'Cuánto escucha la luz',
      'Cuánto le cambia la luz',
      'Sesgo',
      'Sin el sesgo, en blanco',
      'Sin la neurona, en blanco',
      'Sin la neurona, se reconocen',
    ],
    neuronas.map(({ que, letras, sin }) => {
      const x = frenos.find((f) => f.que === que);
      return [
        que,
        NOMBRE[letras],
        x.neurona,
        ...[x.luz, x.quita, x.umbral].map((v) => dos(v).replace('-', '−')),
        `${sin.umbral.en_blanco} de ${sin.umbral.de}`,
        `${sin.entera.en_blanco} de ${sin.entera.de}`,
        `${sin.entera.se_leen} de ${sin.entera.de}`,
      ];
    }),
  ),
  `Antes de medir escribimos que diríamos «sin este número no escribe nada» si, con las 36 formas, se quedaba en blanco 99 de cada 100 veces. No se cumplió: fueron ${es(poda.sin_uno_36.en_blanco)} de ${es(poda.sin_uno_36.de)}, un ${entero(poda.sin_uno_36.en_blanco / poda.sin_uno_36.de)} %. Por eso solo lo decimos de «ercel», y eso lo decidimos después de ver el resultado. Programas y medidas, en [\`entrenamiento/poda/\`](../../entrenamiento/poda/LEEME.md).`,
];

// el mismo número, movido de −3 a 0 en vez de apagado
const freno = json('entrenamiento/poda/freno/resultado.json');
const conMenos = (x) => dos(x).replace('-', '−');
const [conMenosDos, conElSuyo] = [-2, -0.889].map((valor) =>
  freno.tabla_100.find((x) => x.valor === valor),
);
const aLos700 = freno.tabla_700.find((x) => x.valor === conMenosDos.valor);
const { suelto, apretado } = freno.grosor;
const { los_que_llegan: losQueMas, llegan_a_la_mitad: otrosSesgos } = freno.sesgos.sin_manchas;
const [apagaEste, apagaOtro] = freno.sesgos.los_que_mas_apagan;
const comoEste = losQueMas.slice(0, 4).filter((x) => x.neurona !== apagaEste.neurona);
const otraRed = (red) => freno.redes[red].como_se_espera;
const { de_la_obra: deLaObra, los_nuestros: nuestros } = json(
  'entrenamiento/poda/freno/umbrales.json',
);
const deLuz = json('entrenamiento/poda/freno/luz.json');
const luzCon = (valor) =>
  media(Object.values(deLuz.letras).map((letra) => letra[deLuz.valores.indexOf(valor)]));
const alMoverlo = [
  '## Lo que pasa al mover ese número',
  `El 6.204 vale ${conMenos(conElSuyo.valor)}. Aquí se le ponen otros valores y crecen las 36 formas, 32 veces cada una. El ancho del trazo se saca de lo lejos que quedan del borde sus células. A los 100 pasos:`,
  tabla(
    [
      'Vale',
      'Células encendidas, por cada 100 de su forma',
      'Ancho del trazo',
      'Parecido',
      'En blanco',
    ],
    freno.tabla_100
      .filter((x) => [-3, -2, -1.25, -0.889, -0.6, -0.5, -0.4, -0.3, -0.2, 0].includes(x.valor))
      .map((x) => [
        conMenos(x.valor),
        `${entero(x.celulas)}`,
        x.grosor === undefined ? '' : `${dos(x.grosor)} células`,
        dos(x.parecido),
        `${es(x.en_blanco)} de ${es(36 * 32)}`,
      ]),
  ),
  lista([
    `**Enciende más o menos células, en las 36.** Donde más se parecen, de media, es en su propio valor. Y el corte es brusco: de ${freno.corte.de_la_media.map(conMenos).join(' a ')} pasan de más de la mitad a menos de la décima parte.`,
    `**El trazo cambia de ancho, pero no solo eso.** Con −2 hay un ${entero(suelto.celulas - 1)} % más de células: el trazo es un ${entero(suelto.grosor - 1)} % más ancho y un ${entero(suelto.largo - 1)} % más largo. Con −0,5, un ${entero(1 - apretado.celulas)} % menos, y es un ${entero(1 - apretado.grosor)} % más delgado. Antes de medir pedimos que pasara en las 36, y no se cumple: con −2 pasa en ${suelto.formas_como_se_espera} y con −0,5, en ${apretado.formas_como_se_espera}. Además se deforma: ni engordando ni adelgazando su molde se parece tanto.`,
    `**No es el único que lo hace.** De los otros 127 sesgos, ${otrosSesgos} cambian el ancho al menos la mitad que él, y tres, los de las neuronas ${enumera(comoEste.map((x) => x.neurona))}, casi lo mismo o más. Lo que solo hace este es apagar la letra: subiéndolo se quedan en blanco ${apagaEste.en_blanco} de 288, y con el peor de los otros, ${apagaOtro.en_blanco}.`,
    `En las dos redes entrenadas otra vez desde cero, su freno ensancha y adelgaza el trazo en ${otraRed('desde-cero-1')} de 32 formas en una y en ${otraRed('desde-cero-2')} en la otra.`,
    `**La página cuenta otros ${deLaObra.engordan.length}, y no es lo mismo.** Cuenta los que encienden un 25 % más de células en la media de la e, la r, la c y la l. En ${deLaObra.engordan.length - deLaObra.engordan_las_cuatro.length} de ellos, con esa cantidad, alguna de las cuatro letras ya no se parece a la suya. Repetida la cuenta con otro motor y 32 veces por letra, salen ${nuestros.engordan.length} ([por qué no coinciden](../../entrenamiento/poda/freno/LEEME.md)).`,
    `**La luz no cae de golpe.** Lo que cae es la cuenta de células encendidas, que son las que pasan de media luz. De −0,45 a −0,30 la luz media dentro de la e, la r, la c y la l baja de ${dos(luzCon(-0.45))} a ${dos(luzCon(-0.3))}.`,
    `La curva de la página es de los 100 pasos, y lo que llama grosor son células encendidas. Con −2 la letra sigue creciendo: a los 700, donde se para, son ${entero(aLos700.celulas)} por cada 100 y el parecido baja a ${dos(aLos700.parecido)}.`,
  ]),
  'Programas y medidas, en [`entrenamiento/poda/freno/`](../../entrenamiento/poda/freno/LEEME.md).',
];

export default {
  titulo: 'La que escribe, medida entera',
  resumen: `Se cura en parte. Una herida deja la letra en un ${entero(pagina.recienHerida)} % y a los 100 pasos está en un ${entero(pagina.parecido200)} %; si solo practicó crecer, en un ${entero(soloCrecer.parecido200)} %. Que siga igual 1.900 pasos después no lo ha aprendido ella: es una regla escrita a mano, y sin ella baja a un ${entero(despierta.parecido2000)} %.`,
  cuerpo: [
    '![Lo que pasa al arrancarle un trozo](../figuras/repara.svg)',
    ...examen,
    ...variasHeridas,
    ...ensayo,
    ...decisiones(loQueSeQuita, [[], ['Sin tocarla']]),
    ...otroExamen,
    ...sinNumeros,
    ...alMoverlo,
    ...simbolo,
    ...fallos(letras),
  ],
};
