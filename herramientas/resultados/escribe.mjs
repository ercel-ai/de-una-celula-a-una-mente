// docs/resultados/la-que-escribe.md
import zlib from 'node:zlib';
import { datos, examenLetras, lee } from '../../pruebas/comun.mjs';
import { corta, decisiones, dos, entero, es, fallos, json, lista, tabla } from './comun.mjs';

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
  `Si los 3.095 se eligen al azar, tantos en cada parte de la red como en la lista (lo que escucha, los sesgos, lo que cambia y los números propios de las cuatro letras), no escribe con ninguna de ${poda.al_azar.sorteos} listas: el parecido medio es ${dos(poda.al_azar.parecido)}. Y si se quitan los más pequeños, que es lo que se suele hacer, es ${dos(despues.los_mas_pequenos.parecido)} y se reconocen ${despues.los_mas_pequenos.se_leen} de ${despues.los_mas_pequenos.de}.`,
  `El número 6.204 es el sesgo de la neurona 60, que hace de umbral. Esa neurona escucha sobre todo la luz de su propia célula y se la quita: es un freno. El sesgo se suma a lo que le llega, y la calla hasta que la célula está casi encendida del todo. Sin él frena en cuanto la célula tiene un poco de luz: casi ninguna llega a verse, y las que se ven se apagan.`,
  `No es que ahí esté lo que la red sabe. Quitando la neurona entera ninguna letra queda en blanco, aunque salen peores: el parecido es ${dos(neuronas[0].sin.entera.parecido)}, por debajo del 0,74 que nos pusimos para decir que aún escribe. Las dos redes entrenadas otra vez desde cero acabaron con uno parecido, en otra neurona, y sin la suya sí llegan. Todo esto se midió después del examen, para entenderlo:`,
  tabla(
    [
      'Red',
      'Neurona',
      'Cuánto escucha la luz',
      'Cuánto le cambia la luz',
      'Sesgo',
      'Sin el sesgo, en blanco',
      'Sin la neurona, en blanco',
      'Sin la neurona, se reconocen',
    ],
    neuronas.map(({ que, sin }) => {
      const x = frenos.find((f) => f.que === que);
      return [
        que,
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

export default {
  titulo: 'La que escribe, medida entera',
  resumen: `Se cura en parte. Una herida deja la letra en un ${entero(pagina.recienHerida)} % y a los 100 pasos está en un ${entero(pagina.parecido200)} %; si solo practicó crecer, en un ${entero(soloCrecer.parecido200)} %. Que siga igual 1.900 pasos después no lo ha aprendido ella: es una regla escrita a mano, y sin ella baja a un ${entero(despierta.parecido2000)} %.`,
  cuerpo: [
    '![Lo que pasa al arrancarle un trozo](../figuras/repara.svg)',
    ...examen,
    ...ensayo,
    ...decisiones(loQueSeQuita, [[], ['Sin tocarla']]),
    ...otroExamen,
    ...sinNumeros,
    ...simbolo,
    ...fallos(letras),
  ],
};
