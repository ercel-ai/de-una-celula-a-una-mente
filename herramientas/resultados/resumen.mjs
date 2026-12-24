// docs/RESULTADOS.md: lo principal de cada una, en dos pantallas. Lo demás, en los anexos
import {
  anda5,
  conTresPatas,
  cualesSeLevantan,
  montarse,
  red as laQueAnda,
  relevoConAzar,
  seLevantan,
  sorteados,
} from './anda.mjs';
import { caza } from './caza.mjs';
import { AVISO, dos, entero, enumera, es, ganador, tabla } from './comun.mjs';
import { aCiegas, aMedias, contra, suyosElegidos, susRedes } from './dibuja.mjs';
import { letras } from './escribe.mjs';
import { cazan, letrasDeNuevo, otra, van } from './repetido.mjs';

/**
 * Quién gana, según las dos cifras de la fila. Solo donde hay miles de casos y la distancia es
 * tanta que no puede ser azar; en lo demás decide ganador(), caso a caso.
 */
const gana = (nuestra, suya, rival) =>
  nuestra > suya ? 'la red' : nuestra < suya ? rival : 'empate';
/** Una cifra y su unidad, sin que la tabla las parta en dos líneas. */
const con = (x, unidad) => `${es(x)}\u00a0${unidad}`;
const aVelocidad = (x) => `${dos(x)}\u00a0m/s`;
const pct = (x) => con(entero(x), '%');
const medidas = (filas) =>
  tabla(['Qué se midió', 'Casos', 'Sale', 'Con qué se compara', 'Gana'], filas);

const [pagina, despierta, soloCrecer] = letras.cuatro;
const escribe = medidas([
  [
    'Parecido a su letra, 100 pasos después de una herida',
    pagina.casos,
    pct(pagina.parecido200),
    `recién herida, ${pct(pagina.recienHerida)}; si solo practicó crecer, ${pct(soloCrecer.parecido200)}`,
    gana(pagina.parecido200, soloCrecer.parecido200, 'la que solo creció'),
  ],
  [
    'Lo mismo, 1.900 pasos después',
    pagina.casos,
    pct(pagina.parecido2000),
    `sin la regla de dormirse, ${pct(despierta.parecido2000)}`,
    'la regla, escrita a mano',
  ],
  [
    'Letras que acaban en un 90 % o más',
    pagina.casos,
    pagina.bien2000,
    `antes de la herida, ${es(letras.examen.filas.find((f) => /^Recién crecida/.test(f.que)).bien)}`,
    'nadie: se cura en parte',
  ],
]);

const { desmontada } = anda5;
const formula = montarse('pata-desmontada');
const anda = medidas([
  [
    'Velocidad, si se le pide 1 m/s',
    anda5.casos,
    aVelocidad(anda5.velocidad),
    `dos marchas que se turnan, ${aVelocidad(relevoConAzar.sorteados_5.media)}`,
    ganador(laQueAnda.sorteados_5.valores, relevoConAzar.sorteados_5.valores, 'las marchas'),
  ],
  [
    'Levantarse y andar, si empieza volcada',
    anda5.casos,
    seLevantan('red'),
    `las dos marchas, ${seLevantan('marcha_relevo_con_azar')}`,
    ganador(cualesSeLevantan('red'), cualesSeLevantan('marcha_relevo_con_azar'), 'las marchas'),
  ],
  [
    'Subir y bajar colinas',
    anda5.casos,
    `${aVelocidad(laQueAnda.suelo_colinas.media)}, y ${laQueAnda.suelo_colinas.parados} casi se paran`,
    `las dos marchas, ${aVelocidad(relevoConAzar.suelo_colinas.media)} y ${relevoConAzar.suelo_colinas.parados}`,
    ganador(laQueAnda.suelo_colinas.valores, relevoConAzar.suelo_colinas.valores, 'las marchas'),
  ],
  [
    'Volver a montarse, desmontada entera',
    desmontada.total,
    `${desmontada.bien}, en ${con(desmontada.mediana, 's')}`,
    `una fórmula, ${formula.bien}, en ${con(formula.mediana, 's')}`,
    // aquí gana la que menos tarda
    `${ganador(formula.tiempos, montarse('red-desmontada').tiempos, 'la fórmula')}, por rápida`,
  ],
  [
    'Andar con otros cuerpos, sorteados',
    sorteados.de,
    sorteados.red,
    `las marchas, ${sorteados.formulaConAzar}`,
    ganador(...sorteados.cuales, 'las marchas'),
  ],
]);

const [elegidas, sueltas, contraSuMejor] = [
  contra('nuestra48', 'suya48'),
  contra('nuestra1', 'suya1'),
  contra('nuestra48', 'suya1'),
];
const conGoogle = (que, x) => [que, x.casos, con(x.n, '%'), `sketch-rnn, ${con(x.s, '%')}`, x.gana];
const dibuja = medidas([
  [
    'Adivinar qué es, a medio dibujo',
    aMedias.casos,
    con(aMedias.red, '%'),
    `una búsqueda sencilla del más parecido entre un millón, ${con(aMedias.rival, '%')}`,
    gana(aMedias.red, aMedias.rival, 'la búsqueda'),
  ],
  conGoogle('Que se reconozca lo que termina, eligiendo entre 48 las dos', elegidas),
  conGoogle('Lo mismo, con un intento cada una', sueltas),
  conGoogle('Nuestros 48 contra su único intento', contraSuMejor),
  [
    'Nuestros 48 contra los 48 de Google, eligiendo siempre la nuestra',
    es(contraSuMejor.casos),
    `${es(contraSuMejor.n)} %`,
    `sketch-rnn, ${es(suyosElegidos)} %`,
    'sketch-rnn',
  ],
  [
    'Dibujar mejor que nuestra primera red, a ciegas',
    `${aCiegas.de / 3} parejas, de ${aCiegas.de / 12} comienzos`,
    `${aCiegas.nueva} de ${aCiegas.de}\u00a0votos`,
    `la primera, ${aCiegas.de - aCiegas.nueva}`,
    'la de ahora, según otras IA',
  ],
]);

const { red, regla, lista, enOtros, unPaso, enPagina, sola, grande, elMayor } = caza;
const cazar = medidas([
  [
    'Cazar a una presa perfecta, el doble de rápida',
    red.de,
    red.gana,
    `una buena regla a mano, ${regla.gana}`,
    ganador(red.cual, regla.cual, 'la regla'),
  ],
  [
    'Lo mismo, contra otra regla más lista',
    red.de,
    red.gana,
    `esa, ${lista.gana}`,
    ganador(red.cual, lista.cual, 'la regla'),
  ],
  [
    'Las mismas dos, en otros 30 mundos',
    enOtros.red.de,
    enOtros.red.gana,
    `la más lista, ${enOtros.lista.gana}`,
    ganador(enOtros.red.cual, enOtros.lista.cual, 'la regla'),
  ],
  [
    'La red mirando un solo paso, sin imaginar futuros',
    red.de,
    unPaso.gana,
    `la primera regla, que también mira uno, ${regla.gana}`,
    ganador(unPaso.cual, regla.cual, 'la regla'),
  ],
  [
    'Otra red, en un mundo mayor que no podemos resolver',
    grande.red.de,
    grande.red.gana,
    `nuestra mejor regla, ${grande.regla.gana}`,
    ganador(grande.red.cual, grande.regla.cual, 'la regla'),
  ],
  [
    'Lo mismo, en uno todavía mayor',
    elMayor.red.de,
    elMayor.red.gana,
    `la misma regla, ${elMayor.regla.gana}`,
    ganador(elMayor.red.cual, elMayor.regla.cual, 'la regla'),
  ],
]);

export default [
  '# Resultados',
  AVISO,
  'Cuatro redes pequeñas, cada una medida contra lo mejor que supimos hacer sin ella, o sin alguna de sus partes. Todas las tablas, las condiciones y los fallos, en los anexos.',
  tabla(
    ['', 'Qué hace', '¿Funciona?', '¿Gana a su rival?'],
    [
      [
        'Escribe',
        'Hace crecer una letra y la recompone si se rompe',
        'Se cura en parte',
        'Solo se compara con ella misma, sin alguna de sus partes',
      ],
      [
        'Anda',
        'Mueve un cuerpo hecho de piezas',
        'En llano, sí. En cuestas casi se para uno de cada tres',
        'No: dos marchas escritas a mano andan más deprisa',
      ],
      [
        'Dibuja',
        'Termina lo que empiezas a dibujar',
        'Sí',
        'A la red de Google, si las dos eligen entre 48. A su mejor modo, empata. Con un solo intento, pierde',
      ],
      [
        'Caza',
        'Rodea con tres cuerpos a una presa más rápida',
        'Sí',
        'A una buena regla escrita a mano, sí. Con otra más lista empata en el examen y gana en otros mundos. Otra red, en un mundo mayor, gana de largo, y en uno mayor todavía pierde',
      ],
    ],
  ),
  '«Empate» es que la diferencia puede ser azar: con la prueba de los signos, o con el margen del 95 % en la que dibuja, sale así más de una vez de cada veinte.',

  '## La que escribe',
  escribe,
  'No demuestra que la red aprendiera a durar: lo hace una regla que duerme las células. Tampoco se ha medido contra redes de otros. [Todo lo medido](resultados/la-que-escribe.md).',

  '## La que anda',
  anda,
  `No demuestra que para esto haga falta una red. Las marchas llevan aquí el mismo azar en los gestos que ella, pero tienen un reloj común y más pistas. Con solo tres patas, que sí practicó, la red anda ${conTresPatas}. Y es una física simulada, no un robot. [Todo lo medido](resultados/la-que-anda.md).`,

  '## La que dibuja',
  dibuja,
  `Quien los reconoce es otra red nuestra, que solo ve la foto del dibujo acabado y acierta el ${susRedes.juez} % de los de personas. De las ${susRedes.todas} redes de Google, ${susRedes.todas - susRedes.grandes} son de las pequeñas: contra las grandes, eligiendo las dos entre 48, es un empate. Y los dibujos por adivinar son de los que el juego de Google reconoció: con los que descartó, a medias acierta el ${aMedias.descartados} %.`,
  `No demuestra que guste más a las personas: a ciegas votan otras IA. Trazo a trazo dibujan mejor las redes de Google, una para cada cosa; la nuestra gana por saber elegir. [Todo lo medido](resultados/la-que-dibuja.md).`,

  '## La que caza',
  cazar,
  `No demuestra que la red se baste: necesita imaginar 1.200 futuros por jugada (redondeada para la página gana ${enPagina}), y si cada cuerpo elige por su cuenta, sin mirar ni un paso, gana ${sola.gana}. Además, se le da calculado el terreno que le queda a la presa. Sin ese dato gana entre ${Math.min(...cazan.sin)} y ${Math.max(...cazan.sin)}, menos que la regla. No ha jugado contra personas. [Todo lo medido](resultados/la-que-caza.md).`,

  '## Repetido',
  `**Entrenadas otra vez desde cero.** La que caza sale casi igual: gana ${enumera(cazan.con)} de ${red.de}. La que anda sale siempre peor, a ${enumera(van)} m/s: la de la página es la mejor de ${['dos', 'tres', 'cuatro', 'cinco'][van.length - 1]}. La que escribe, repetida solo en parte, se cura parecido de media, pero a los 100 pasos deja bien menos letras: ${enumera(letrasDeNuevo.otras)}, y la nuestra, ${letrasDeNuevo.nuestra}. La que dibuja y la red del mundo mayor no se han repetido.`,
  `**Segunda medida.** En otra máquina y con los motores recompilados, la que caza gana ${otra.decide.examen.gana} de ${otra.decide.examen.de} en mundos nuevos, y los exámenes de la que anda y la que dibuja salen iguales, byte a byte. La que escribe no entró. [Todo lo repetido](resultados/repetido.md).`,

  'Las cifras salen de los `datos.js` de cada carpeta, los mismos que enseña la página, y de las medidas guardadas junto a cada programa.',
].join('\n\n') + '\n';
