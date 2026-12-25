// docs/resultados/la-que-caza.md
import { cazaGrande, datos, GRANDE, partidas } from '../../pruebas/comun.mjs';
import {
  corta,
  decima,
  decisiones,
  entero,
  enumera,
  es,
  fallos,
  json,
  lista,
  signos,
  tabla,
} from './comun.mjs';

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
  ['lo mira, peso 0,3 y 16 jugadas', 'mira:.3:8:16'],
  ['lo mira, peso 0,6 y 16 jugadas', 'mira:.6:8:16'],
  ['lo mira, peso 1 y 16 jugadas', 'mira:1:8:16'],
  ['lo mira, peso 0,1 y 256 jugadas', 'mira:.1:8:256'],
].map(([que, k]) => ({ que, aqui: enElExamen[k], fuera: enOtrosMundos[k] }));
// los 21 ajustes, en otros mundos
const afinada = partidas('resultados/rivales/ajuste-mira');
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
  'Es una regla que se escribió después, para el mundo grande. El peso es lo que cuenta estar cerca frente al terreno, y las jugadas, cuántas compara. En esos otros 30 mundos la red gana 477.',
  lista([
    'El de peso 0,3 es el que ya llevaba en el mundo grande. Los dos siguientes se probaron en el propio examen.',
    `Después se afinó en otros mundos, con ${Object.keys(afinada).filter((k) => k.startsWith('mira')).length} ajustes y ${afinada['mira:1:8:16'].de} partidas. Los dos mejores empatan: el de peso 1 y 16 jugadas y el de peso 0,1 y 256, con ${afinada['mira:1:8:16'].gana}. La red, ahí, gana ${afinada['pesos.bin:1200'].gana}.`,
    'Así que el de 476 es el mejor de los cuatro ajustes que han pasado por el examen. Comparar más jugadas, que en el mundo grande la mejora mucho, aquí no.',
  ]),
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
const cazada = (turnos) => turnos > 0 && turnos <= 600;
// Dos presas que practicaron solo para escaparse: una, de la red; otra, de la regla. En estos
// ficheros la red de la página se llama por su nombre
const DE_LA_PRESA = 'decide/entrenamiento/grande/presa';
const contraLasQueEscapan = Object.fromEntries(
  ['red', 'regla'].map((n) => {
    const t = cazaGrande('p-', `g:presa-${n}.bin:400`, `${DE_LA_PRESA}/medidas`);
    return [n, { red: t['g:final-pagina.bin:1200'], regla: t[GRANDE.regla] }];
  }),
);
const cuales = (x) => x.turnos.map((v) => +cazada(v));
/** El criterio de este examen se escribió antes: por encima de uno de cada cien, es un empate. */
const LIMITE_PRESA = 0.01;
const presasQueEscapan = (() => {
  const { red: deLaRed, regla: deLaRegla } = contraLasQueEscapan;
  const compara = (que, a, b, mas) => {
    const { solaUna, solaOtra, p } = signos(cuales(a), cuales(b));
    return [que, a.gana, b.gana, solaUna, solaOtra, p > LIMITE_PRESA ? 'empate' : mas];
  };
  const deLas = (x) => `${x.gana} de ${x.de}`;
  const deMenos = (antes, ahora) => antes.gana - ahora.gana;
  return [
    '### Contra una presa que solo practicó escaparse',
    'A la presa de este mundo la mueve la misma red que caza, y nadie había intentado de verdad ganarle. Lo pidieron tres jueces de IA. Se entrenaron dos presas, cada una contra unas cazadoras que no cambian: una, contra la red; otra, contra nuestra mejor regla. La misma receta para las dos y las mismas 240 salidas, con el criterio escrito antes.',
    tabla(
      [
        'Quién caza, en dos minutos',
        'A la presa de siempre',
        'A la que practicó contra la red',
        'A la que practicó contra la regla',
      ],
      [
        ['La red', deLas(red), deLas(deLaRed.red), deLas(deLaRegla.red)],
        ['La mejor regla', deLas(regla), deLas(deLaRed.regla), deLas(deLaRegla.regla)],
      ],
    ),
    'Salida a salida, con la prueba de los signos. El criterio dice que por encima de p = 0,01 es un empate:',
    tabla(
      [
        'Se comparan',
        'Caza la primera',
        'La segunda',
        'Solo la primera',
        'Solo la segunda',
        'Qué sale',
      ],
      [
        compara(
          'La red contra la presa de siempre, y contra la suya',
          red,
          deLaRed.red,
          'la suya se escapa más',
        ),
        compara(
          'La regla contra la presa de siempre, y contra la suya',
          regla,
          deLaRegla.regla,
          'la suya se escapa más',
        ),
        compara(
          'La red contra la suya, y la regla contra la suya',
          deLaRed.red,
          deLaRegla.regla,
          'la red caza más',
        ),
        compara(
          'Las dos contra la presa que practicó con la red',
          deLaRed.red,
          deLaRed.regla,
          'la red caza más',
        ),
        compara(
          'Las dos contra la presa que practicó con la regla',
          deLaRegla.red,
          deLaRegla.regla,
          'la red caza más',
        ),
        compara(
          'La red contra la presa de siempre, y contra la que practicó con la regla',
          red,
          deLaRegla.red,
          'la nueva se escapa más',
        ),
      ],
    ),
    lista([
      `La red pierde ${deMenos(red, deLaRed.red)} cazas y la regla ${deMenos(regla, deLaRegla.regla)}. Cada una contra la presa que la estudió, la red sigue por delante. Pero contra la que estudió a la red, las dos empatan.`,
      'No son presas perfectas. Es un entrenamiento de cada una, de hora y media, y puede que con más práctica se escaparan más. Parten de los pesos de la presa de siempre, que se crio jugando contra esta misma red.',
      'Un primer intento, con otra receta, no aprendía nada en 20 minutos y se tiró.',
      'La red no ha vuelto a practicar contra la presa nueva: no sabemos si aprendería a cazarla.',
      'La idea no es nuestra: entrenar a un rival contra una red que no cambia es de [Gleave y otros (2020)](https://arxiv.org/abs/1905.10615), y contra programas de go, de [Wang, Gleave y otros (2023)](https://arxiv.org/abs/2211.00241).',
    ]),
    `Los programas, el criterio y las partidas, en [\`${DE_LA_PRESA}/\`](../../${DE_LA_PRESA}/LEEME.md).`,
  ];
})();
/** Cuántas caza un ajuste de la regla en los dos sorteos con los que se afinó, juntos. */
const enLasDos = (tanda, ajuste) =>
  ['801', '660001'].reduce((s, sorteo) => s + cazaGrande(`${tanda}-${sorteo}`)[ajuste].gana, 0);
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
      'El criterio se escribió antes y el examen se pasó una vez. Repetido después en otra máquina, las partidas de la red y de las dos reglas que miran qué contestará la presa duran los mismos turnos.',
      `La regla se afinó después del examen, porque un jurado de IA vio que no le habíamos dado el mismo trato que a la red. Dos búsquedas en otros mundos, con 14 ajustes cada una, eligieron el mismo: compara 256 jugadas, y no 16. Al empezar la segunda ya se sabía, por el propio examen, que comparar más ayudaba. Por el examen han pasado cuatro ajustes, que cazan ${enumera([grande[GRANDE.sinAfinar], grande['regla:.1:8:16'], grande['regla:1:8:64'], regla].map((x) => x.gana))}. Se cita el que más, que es el que eligieron las dos. Comparar todavía más jugadas no ayuda: en los mundos de esas búsquedas, con ${es(512)} caza ${enLasDos('tope', 'regla:.6:8:512')} de 96, con ${es(1024)}, ${enLasDos('tope', 'regla:.6:8:1024')}, y con 256, ${enLasDos('afina', GRANDE.regla)}.`,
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
    'Cuanto mayor es el mundo, más se le escapa. En los de 26 por 16 y de 34 por 20 la diferencia puede ser azar: es un empate. En el mayor gana la regla. Sin imaginar no caza casi ninguna. La red se ha entrenado una sola vez, y no sabemos cuántas de las que se escapan se podían cazar. Los programas, las partidas una a una y lo que se probó antes, en [`decide/entrenamiento/grande/`](../../decide/entrenamiento/grande/LEEME.md).',
    ...presasQueEscapan,
  ];
})();

// cuánto acierta el anillo de la película: el sitio donde más futuros acaban en caza
const elAnillo = (() => {
  const DIR = 'decide/entrenamiento/anillo';
  const { perfecta, pelicula } = json(`${DIR}/resultado.json`);
  const dice = json(`${DIR}/segun-dice.json`);
  const cien = (a, de) => `${entero(a / de)} %`;
  const enteros = perfecta.tabla.filter((x) => x.seg >= 1 && x.seg <= 8);
  const alFaltar = (presa, seg) => presa.tabla.find((x) => x.seg === seg);
  const alDecir = (presa, seg) => dice[presa].find((x) => x.dice === seg);
  const dos = alFaltar(pelicula, 2);
  const dicho = alDecir('pelicula', 2);
  // desde aquí, cuando el anillo dice cuánto falta, la mayoría de las veces falta más
  const seRetrasa = dice.perfecta.find((d) => d.falta_mas > d.turnos / 2).dice;
  const porTramos = (dato) => enumera(perfecta.tramos.map((x) => entero(x[dato] / x.de)));
  const [enUna, enDos] = [0.2, 0.4].map((seg) => alFaltar(perfecta, seg));
  const seEquivoca = (seg) => es(alFaltar(perfecta, seg).anillo_tiempo_90, 1);
  return [
    '## Cuánto acierta el anillo',
    'En la película, un anillo marca el sitio donde más de los futuros que imagina acaban en caza. Se apuntó justo antes de cada movimiento de la presa, con el motor de la página a la velocidad de la película, en las 480 salidas del examen. Acierta si la caza en esa casilla o en una pegada. El criterio se escribió antes de medir, aunque se subió a la vez que los resultados.',
    tabla(
      [
        'Segundos',
        'Cuando de verdad faltaban, acierta',
        'La casilla exacta',
        'Diciendo «donde está ahora»',
        'Cuando el anillo dice que faltan, acierta',
      ],
      enteros.map((x) => {
        const d = alDecir('perfecta', x.seg);
        return [
          x.seg,
          cien(x.pegado, x.de),
          cien(x.exacto, x.de),
          cien(x.ingenuo, x.de),
          cien(d.acierta, d.turnos),
        ];
      }),
    ),
    `Es contra la presa perfecta, que a esa velocidad se le escapó en ${perfecta.partidas - perfecta.cazadas} partidas. «Cuando de verdad faltaban» mira hacia atrás, desde la caza. «Cuando el anillo dice que faltan» es lo que ve quien está mirando, que solo sabe lo que dice el anillo: desde ${seRetrasa} segundos, la mayoría de las veces falta más. Cuando dice cinco, la mitad de las veces faltan más de ${es(alDecir('perfecta', 5).faltaban_mediana)}. Esa columna se añadió después de medir.`,
    `Antes de medir escribimos que lo separaríamos por tramos: menos de 1 segundo, de 1 a 2, y así hasta más de 8. La tabla es otra cosa: lo que pasa justo a esos segundos. Por tramos, que se contaron después, el anillo acierta el ${porTramos('pegado')} % de las veces, y «donde está ahora», el ${porTramos('ingenuo')} %. En las dos últimas jugadas de la presa gana decir «donde está ahora»: a ${es(enUna.seg)} segundos, ${cien(enUna.ingenuo, enUna.de)} contra ${cien(enUna.pegado, enUna.de)}; a ${es(enDos.seg)}, ${cien(enDos.ingenuo, enDos.de)} contra ${cien(enDos.pegado, enDos.de)}.`,
    `Los segundos que dice el anillo también fallan. A dos de la caza, nueve de cada diez veces se equivoca en ${seEquivoca(2)} como mucho; a cinco, en ${seEquivoca(5)}, y a ocho, en ${seEquivoca(8)}.`,
    `De lejos falla más de lo que acierta, y por eso lo rehace en cada jugada. Contra la presa de la película, que mueve la misma red, dos segundos antes acierta el ${cien(dos.pegado, dos.de)}, y cuando dice que faltan dos, el ${cien(dicho.acierta, dicho.turnos)}. Programas y partidas, en [\`${DIR}/\`](../../${DIR}/LEEME.md).`,
  ];
})();

/** Cuántas gana de cuántas y, partida a partida, si la caza. */
const deUnaEnUna = ({ gana, de, cazada: c, turnos }) => ({
  gana,
  de,
  // las del examen que se puede resolver, por su nombre; las del mundo grande, por orden
  cual: turnos
    ? turnos.map(cazada)
    : Object.keys(c)
        .sort()
        .map((k) => c[k]),
});
const deLasDos = (t) => ({ red: deUnaEnUna(t.red), regla: deUnaEnUna(t.regla) });
const laMejor = reglas.reduce((a, b) => (b.aqui.gana > a.aqui.gana ? b : a));
const redFuera = Object.entries(partidas(`${MEDIDAS}/otrosmundos`)).find(([k]) =>
  k.endsWith(':1200'),
)[1];
/** Lo que el resumen toma de aquí. */
export const caza = {
  red: deUnaEnUna(conLaRed),
  regla: deUnaEnUna(rivales['mano:0:1:.6']),
  lista: deUnaEnUna(laMejor.aqui),
  enOtros: { red: deUnaEnUna(redFuera), lista: deUnaEnUna(laMejor.fuera) },
  unPaso: deUnaEnUna(rivales['uno:pesos.bin']),
  // la misma red redondeada, que es la que lleva la página
  enPagina: partidas(`${MEDIDAS}/pagina`)['pagina:1200'].gana,
  sola: decide.cuadro.casos.find((c) => c.red === 'entrenada' && !c.paso && !c.futuros),
  grande: deLasDos({ red, regla }),
  elMayor: deLasDos(porTamano.at(-1)),
  // cada una contra la presa que practicó para escaparse de ella
  presas: deLasDos({ red: contraLasQueEscapan.red.red, regla: contraLasQueEscapan.regla.regla }),
  limitePresas: LIMITE_PRESA,
};
export default {
  titulo: 'La que caza, medida entera',
  resumen: `Contra una presa perfecta, el doble de rápida, gana ${caza.red.gana} de ${caza.red.de}. Una buena regla escrita a mano se le acerca, con ${caza.regla.gana}, y otra más lista, con ${caza.lista.gana}; sin imaginar futuros antes de moverse, la red se queda por debajo de las dos. Otra red, en un mundo mayor que no podemos resolver, saca más ventaja: ${red.gana} de ${red.de}, y nuestra mejor regla, ${regla.gana}. Contra una presa entrenada solo para escaparse de ella baja a ${contraLasQueEscapan.red.red.gana}, y ahí empata con esa regla, ${contraLasQueEscapan.red.regla.gana}.`,
  cuerpo: [
    '![Partidas ganadas según los futuros](../figuras/futuros.svg)',
    ...examen,
    ...partes,
    ...laQueMira,
    ...decisiones(decide.decisiones, [[], ['Hubo otra antes']]),
    ...elAnillo,
    ...enElGrande,
    ...fallos(decide),
  ],
};
