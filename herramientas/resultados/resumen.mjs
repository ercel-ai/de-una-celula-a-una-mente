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
import { aMedias, cosasComunes, recupera, segunLosQueNombran } from './dibuja.mjs';
import { letras } from './escribe.mjs';
import { cazan, letrasDeNuevo, otra, van } from './repetido.mjs';
import { sueloRoto } from './suelo-roto.mjs';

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
    'Letras que acaban al 90 % o más',
    pagina.casos,
    pagina.bien2000,
    `antes de la herida, ${es(letras.examen.filas.find((f) => /^Recién crecida/.test(f.que)).bien)}`,
    'nadie: se cura en parte',
  ],
]);

const { desmontada } = anda5;
const { carrera, todoALaVez, enTres } = sueloRoto;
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
  [
    'Llegar por suelo roto, en tres patas',
    carrera.casos,
    carrera.red,
    `otra fórmula, ${carrera.formula}`,
    ganador(...carrera.cual, 'la fórmula'),
  ],
  [
    'Uno más difícil, con todas las patas',
    todoALaVez.casos,
    todoALaVez.red,
    `la misma, ${todoALaVez.formula}`,
    'la fórmula; con la regla escrita antes, empate',
  ],
]);

// lo dice el texto de abajo
if (recupera[0] < 60 || recupera[0] > 66) throw new Error('ya no recupera casi dos tercios');
const conGoogle = (que, x) => [que, x.casos, con(x.n, '%'), `sketch-rnn, ${con(x.s, '%')}`, x.gana];
const dibuja = medidas([
  [
    'Adivinar qué es, a medio dibujo',
    aMedias.casos,
    con(aMedias.red, '%'),
    `buscar el más parecido, ${con(aMedias.rival, '%')}`,
    gana(aMedias.red, aMedias.rival, 'la búsqueda'),
  ],
  conGoogle(
    'Que se reconozca lo que termina, eligiendo entre 48 las dos',
    segunLosQueNombran('entre 48'),
  ),
  conGoogle(
    'Lo mismo, contra un solo intento suyo, su mejor modo',
    segunLosQueNombran('contra su mejor modo'),
  ),
  conGoogle('Lo mismo, si elige la nuestra en las dos', segunLosQueNombran('elige la nuestra')),
  conGoogle('Lo mismo, con un intento cada una', segunLosQueNombran('un intento')),
]);

const { red, regla, lista, enOtros, unPaso, enPagina, sola, grande, elMayor, presas } = caza;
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
    'La red, mirando un solo paso',
    red.de,
    unPaso.gana,
    `la primera regla, que mira lo mismo, ${regla.gana}`,
    ganador(unPaso.cual, regla.cual, 'la regla'),
  ],
  [
    'Otra red, en un mundo que no podemos resolver',
    grande.red.de,
    grande.red.gana,
    `nuestra mejor regla, ${grande.regla.gana}`,
    ganador(grande.red.cual, grande.regla.cual, 'la regla'),
  ],
  [
    'Allí, contra una presa entrenada para escaparse',
    presas.red.de,
    presas.red.gana,
    `la regla, contra la suya, ${presas.regla.gana}`,
    ganador(presas.red.cual, presas.regla.cual, 'la regla', caza.limitePresas),
  ],
  [
    'La presa de siempre, en uno todavía mayor',
    elMayor.red.de,
    elMayor.red.gana,
    `la misma regla, ${elMayor.regla.gana}`,
    ganador(elMayor.red.cual, elMayor.regla.cual, 'la regla'),
  ],
]);

export default [
  '# Resultados',
  AVISO,
  'Cuatro redes pequeñas, cada una contra lo mejor que supimos hacer sin ella, o sin alguna de sus partes.',
  tabla(
    ['', 'Qué hace', '¿Funciona?', '¿Gana a su rival?'],
    [
      [
        'Escribe',
        'Hace crecer una letra y la recompone',
        'Se cura en parte',
        'Solo se compara con ella misma, sin alguna parte',
      ],
      [
        'Anda',
        'Mueve un cuerpo hecho de piezas',
        'En llano, sí. En colinas casi se para uno de cada tres',
        'No: dos marchas escritas a mano andan más deprisa. Por suelo roto y en tres patas, sí',
      ],
      [
        'Dibuja',
        'Termina lo que empiezas',
        'Sí',
        'A la red de Google, si las dos eligen entre 48. Con un intento, empatan',
      ],
      [
        'Caza',
        'Rodea con tres cuerpos a una presa más rápida',
        'Sí',
        'A una buena regla a mano, sí. Con otra más lista empata. Otra red, en un mundo mayor, gana, y en el más grande pierde',
      ],
    ],
  ),
  '«Empate»: la diferencia puede ser azar, por la prueba de los signos o, en la que dibuja, por el margen del 95 %.',

  '## La que escribe',
  escribe,
  'Que la letra dure lo hace una regla, no la red. No se ha medido contra redes de otros. [Todo lo medido](resultados/la-que-escribe.md).',

  '## La que anda',
  anda,
  `Para andar no hace falta una red. Nacida con tres patas, la red anda ${conTresPatas}. La del suelo roto es otra versión, y ese es el suelo donde más se separan: en la prueba escrita antes, ${enTres.red} y ${enTres.formula} de ${enTres.casos}, y con las tres patas a un lado, empate. Todo es simulado. [Todo lo medido](resultados/la-que-anda.md).`,

  '## La que dibuja',
  dibuja,
  `Contra sketch-rnn son las ${cosasComunes} cosas que tienen las dos. Revisores de IA dicen a ciegas qué ven. Gana por elegir mejor: en cuánto se reconoce lo que dibujan, según ellos, no se ve diferencia. De la variedad perdida practicando con premio ha recuperado casi dos tercios, con un intento. Ninguna persona ha votado. [Todo lo medido](resultados/la-que-dibuja.md).`,

  '## La que caza',
  cazar,
  `La red no se basta: necesita imaginar 1.200 futuros por jugada (en la página, con los números redondeados, gana ${enPagina}); si cada cuerpo elige sin mirar ni un paso, gana ${sola.gana}. Se le da calculado el terreno que le queda a la presa; sin ese dato gana entre ${Math.min(...cazan.sin)} y ${Math.max(...cazan.sin)}, menos que la regla. Contra una misma presa que practicó con la red, las dos empatan. No ha jugado contra personas. [Todo lo medido](resultados/la-que-caza.md).`,

  '## Repetido',
  `**Entrenadas otra vez desde cero.** La que caza gana ${enumera(cazan.con)} de ${red.de}. La que anda sale siempre peor, a ${enumera(van)} m/s: la de la página es la mejor de ${['dos', 'tres', 'cuatro', 'cinco'][van.length - 1]}. La que escribe, hasta la vuelta 30.000, se cura parecido de media, pero a los 100 pasos llegan al 90 % menos letras: ${enumera(letrasDeNuevo.otras)}; la nuestra, en esa vuelta, ${letrasDeNuevo.nuestra}. La que dibuja, la del suelo roto y la del mundo mayor no se han repetido.`,
  `**Examinadas en otra máquina.** La que caza gana ${otra.decide.examen.gana} en mundos nuevos; la que anda sale idéntica; la que dibuja da las mismas cifras. [Todo lo repetido](resultados/repetido.md).`,
].join('\n\n') + '\n';
