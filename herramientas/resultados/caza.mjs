// docs/resultados/la-que-caza.md
import { cazaGrande, datos, GRANDE, partidas } from '../../pruebas/comun.mjs';
import { corta, decima, decisiones, enumera, es, fallos, lista, tabla } from './comun.mjs';

export const decide = datos('decide');
const MEDIDAS = 'decide/entrenamiento/medidas';
const rivales = partidas('resultados/rivales');

const { minimo, calculo, filas } = decide.examen;
const examen = [
  '## El examen',
  `**${decide.examen.pregunta}**`,
  lista(
    corta(decide.examen.condiciones, 'Quedan fuera', 'Con los mismos mundos', 'Los segundos son'),
  ),
  tabla(
    ['Quién juega', 'Gana', 'Segundos de media'],
    filas.map((f) => [f.que, `${f.gana} de ${f.de}`, f.segundos ?? 'no la caza']),
  ),
  lista([
    `Unas cazadoras perfectas tardarían ${es(minimo)} segundos de media.`,
    `Al calcular cuánto falta para cazarla se equivoca en ${es(calculo.error_medio)} segundos de media (${es(calculo.casos)} situaciones). Contestando siempre «${es(calculo.diciendo_siempre.respuesta)} segundos» se equivocaría en ${es(calculo.diciendo_siempre.error)}.`,
  ]),
  '## Cuántos futuros imagina',
  'Un futuro es una simulación de la búsqueda, como en AlphaZero: avanza unas jugadas, llega a una posición nueva y la red dice qué espera de ella. No se juega hasta el final. Un turno son 0,2 segundos.',
  tabla(
    ['Futuros por movimiento', 'Gana', 'Segundos'],
    decide.dosis.x.map((x, i) => [
      x,
      `${decide.dosis.gana[i]} de ${decide.dosis.de}`,
      decide.dosis.segundos[i],
    ]),
  ),
  `## ${decide.cuadro.pregunta}`,
  tabla(
    ['', 'Futuros', 'Gana', 'Segundos'],
    decide.cuadro.casos.map((c) => [
      c.que,
      c.futuros,
      `${c.gana} de ${decide.cuadro.de}`,
      c.segundos,
    ]),
  ),
  lista(corta(decide.cuadro.nota, 'Gana más', 'El peso de la que')),
  `La regla está en \`decide/entrenamiento/mano.h\`, y sus partidas, una a una, en \`decide/entrenamiento/medidas/\` (\`unpaso/\` y \`mano/\`).`,
];

const conLaRed = Object.entries(partidas(`${MEDIDAS}/examen`)).find(([k]) =>
  k.endsWith(':1200'),
)[1];
const DE_GOLPE = 'ninguna: compara todas las jugadas de golpe';
const partes = [
  '## Qué pone cada parte de la que caza',
  'La búsqueda necesita dos cosas: qué jugadas mirar primero (las preferencias) y cuánto falta para cazar (el valor). Las dos las puede poner la red o la regla a mano. Las mismas 480 partidas:',
  tabla(
    ['Preferencias', 'Valor', 'Futuros', 'Gana', 'Segundos de media, si gana'],
    [
      ['todas iguales', 'la regla, 1 y 1', 1200, partidas(`${MEDIDAS}/mano`)['mano:1200:1:1']],
      ['todas iguales', 'la regla, 1 y 0,6', 1200, partidas(`${MEDIDAS}/mano06`)['mano:1200:1:.6']],
      ['todas iguales', 'la red', 1200, rivales['valora:pesos.bin:1200']],
      ['la regla, 1 y 1', 'la regla, 1 y 1', 1200, rivales['mano:1200:1:1:5']],
      ['la regla, 1 y 0,6', 'la regla, 1 y 0,6', 1200, rivales['mano:1200:1:.6:5']],
      ['la red', 'la regla, 1 y 1', 1200, rivales['prefiere:pesos.bin:1200:1:1']],
      ['la red', 'la regla, 1 y 0,6', 1200, rivales['prefiere:pesos.bin:1200:1:.6']],
      ['la regla, 1 y 1', 'la red', 1200, rivales['valora:pesos.bin:1200:1:1:5']],
      ['la regla, 1 y 0,6', 'la red', 1200, rivales['valora:pesos.bin:1200:1:.6:5']],
      ['la red', 'la red', 1200, conLaRed],
      [DE_GOLPE, 'la regla, 1 y 0,6', 0, rivales['mano:0:1:.6']],
      [DE_GOLPE, 'la red', 0, rivales['uno:pesos.bin']],
    ].map(([p, v, f, r]) => [p, v, f, `${r.gana} de ${r.de}`, decima(r.segundos)]),
  ),
  lista([
    'Los dos números de la regla son lo que pesa cada cosa que suma: a cuántos sitios llega la presa antes que nadie y lo lejos que están las tres. Los de la que se guía a sí misma se eligieron en otros mundos, 1 y 0,6: por eso citamos la de 462.',
    'Sin preferencias no llega ninguna de las dos. Con ellas, basta con que la red ponga una de las dos partes para quedarse muy cerca de la red entera, y la diferencia es de pocas partidas: no se puede decir cuál pone más.',
    'A la regla, imaginar no le ayuda ni guiando ella la búsqueda.',
  ]),
  'Las partidas, una a una, en [`resultados/rivales/`](../../resultados/rivales/LEEME.md).',
];

const [enElExamen, enOtrosMundos] = ['mira', 'otros-mundos'].map((d) =>
  partidas(`resultados/rivales/${d}`),
);
const reglas = [
  ['no lo mira', 'mano:0:1:.6'],
  ['lo mira, peso 0,3', 'mira:.3:8:16'],
  ['lo mira, peso 0,6', 'mira:.6:8:16'],
  ['lo mira, peso 1', 'mira:1:8:16'],
].map(([que, k]) => ({ que, aqui: enElExamen[k], fuera: enOtrosMundos[k] }));
const laQueMira = [
  '## Contra una regla que mira qué contestará la presa',
  tabla(
    [
      'Sin imaginar, mirando qué contestará la presa',
      'En el examen',
      'Segundos',
      'En otros 30 mundos',
    ],
    reglas.map(({ que, aqui, fuera }) => [
      que,
      `${aqui.gana} de ${aqui.de}`,
      decima(aqui.segundos),
      `${fuera.gana} de ${fuera.de}`,
    ]),
  ),
  'Es una regla que se escribió después, para el mundo grande. El peso es lo que cuenta estar cerca frente al terreno. El 0,3 ya lo llevaba; los otros dos se probaron en el propio examen, así que 476 es la mejor de tres. En esos otros 30 mundos la red gana 477.',
  '## El juego, resuelto entero',
  decide.exacta.texto,
];

// La otra red, la de los mundos que no se pueden resolver
const grande = cazaGrande('x');
const [red, regla] = [grande[GRANDE.red], grande[GRANDE.regla]];
const porTamano = [
  ['26 por 16', cazaGrande('z-26')],
  ['30 por 18', grande],
  ['34 por 20', cazaGrande('z-34')],
  ['42 por 26', cazaGrande('z-42')],
].map(([casillas, t]) => ({ casillas, red: t[GRANDE.red], regla: t[GRANDE.regla] }));
const enElGrande = (() => {
  const quien = {
    [GRANDE.red]: 'La red, imaginando 1.200 futuros',
    [GRANDE.regla]: 'Nuestra mejor regla a mano: mira qué contestará la presa',
    [GRANDE.sinAfinar]: 'La misma regla, antes de afinarla',
    'regla:.6': 'Una regla anterior, que no lo mira',
    'mano:1200:1:.6': 'La anterior, imaginando 1.200 futuros',
    'g:r/qg.bin:1': 'La red, mirando un solo paso',
    'g:r/qg.bin:0': 'La red, sin imaginar',
  };
  const cazada = (x) => x > 0 && x <= 600;
  const juntas = [0, 0, 0, 0]; // ninguna, solo la regla, solo la red, las dos
  red.turnos.forEach((x, i) => juntas[2 * cazada(x) + cazada(regla.turnos[i])]++);
  const presas = [
    ['La misma red, imaginando 400 futuros', grande],
    ['Una red anterior', cazaGrande('y', 'g:r/d-20.bin:400')],
    ['Un programa que busca sin red', cazaGrande('y', 'mano:400:.15:0')],
  ];
  const deLas = (x) => `${x.gana} de ${x.de}`;
  return [
    '## En un mundo que no podemos resolver',
    lista([
      'Es otra red, entrenada desde cero para esto: seis cazadoras contra una presa el triple de rápida, en mundos de 30 por 18 casillas. Guardar la respuesta de todas las posiciones, como en el examen de arriba, serían miles de billones.',
      'Aquí no hay presa perfecta: la mueve la misma red, imaginando 400 futuros.',
      `Son ${red.de} partidas en ${red.mundos.size} mundos nuevos, con las mismas salidas para todas y dos minutos de límite.`,
      'El criterio se escribió antes y el examen se pasó una vez. Repetido después en otra máquina, las partidas de la red y de las dos reglas que miran duran los mismos turnos.',
      `La regla se afinó después del examen, porque un jurado vio que no le habíamos dado el mismo trato que a la red. Dos búsquedas por separado, en otros mundos y con 14 ajustes cada una, eligieron el mismo: compara 256 jugadas, y no 16. Por el examen han pasado cuatro ajustes, que cazan ${enumera([grande[GRANDE.sinAfinar], grande['regla:.1:8:16'], grande['regla:1:8:64'], regla].map((x) => x.gana))}. Se cita el que más, que es el que eligieron las dos.`,
    ]),
    tabla(
      ['Quién caza', 'En dos minutos', 'En uno', 'Segundos de media, si la caza'],
      Object.entries(quien).map(([k, que]) => [
        que,
        deLas(grande[k]),
        grande[k].enUno,
        Math.round(grande[k].segundos),
      ]),
    ),
    tabla(
      ['Salida a salida, quién la caza', 'Partidas'],
      [
        ['Solo la red', juntas[2]],
        ['Solo la regla', juntas[1]],
        ['Las dos', juntas[3]],
        ['Ninguna', juntas[0]],
      ],
    ),
    tabla(
      ['Quién mueve a la presa', 'La red', 'La mejor regla'],
      presas.map(([que, t]) => [que, deLas(t[GRANDE.red]), deLas(t[GRANDE.regla])]),
    ),
    tabla(
      ['Casillas del mundo', 'La red', 'La mejor regla'],
      porTamano.map((t) => [t.casillas, deLas(t.red), deLas(t.regla)]),
    ),
    'Cuanto mayor es el mundo, más se le escapa, y en el mayor gana la regla. Sin imaginar no caza casi ninguna. La red se ha entrenado una sola vez, y no sabemos cuántas de las que se escapan se podían cazar. Los programas, las partidas una a una y lo que se probó antes, en [`decide/entrenamiento/grande/`](../../decide/entrenamiento/grande/LEEME.md).',
  ];
})();

/** Lo que el resumen toma de aquí. */
export const caza = {
  red: filas[0],
  regla: filas[1],
  unPaso: decide.cuadro.casos.find((c) => c.red === 'entrenada' && c.paso),
  mejorRegla: Math.max(...reglas.map((r) => r.aqui.gana)),
  grande: { red, regla },
  elMayor: porTamano.at(-1),
};
export default {
  titulo: 'La que caza, medida entera',
  resumen: `Contra una presa perfecta, el doble de rápida, gana ${caza.red.gana} de ${caza.red.de}. Una buena regla escrita a mano se le acerca, con ${caza.regla.gana}, y otra más lista, con ${caza.mejorRegla}; sin imaginar futuros antes de moverse, la red se queda por debajo de las dos. Otra red, en un mundo mayor que no podemos resolver, saca más ventaja: ${red.gana} de ${red.de}, y nuestra mejor regla, ${regla.gana}.`,
  cuerpo: [
    '![Partidas ganadas según los futuros](../figuras/futuros.svg)',
    ...examen,
    ...partes,
    ...laQueMira,
    ...decisiones(decide.decisiones, [[], ['Hubo otra antes']]),
    ...enElGrande,
    ...fallos(decide),
  ],
};
