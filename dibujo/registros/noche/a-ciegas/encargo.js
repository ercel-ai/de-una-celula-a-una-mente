export const meta = {
  name: 'antes-contra-ahora',
  description:
    'Prueba a ciegas de la red de antes contra la nueva, ya cerrada, en 256 comienzos de personas',
  phases: [
    { title: 'Parejas', detail: 'seis revisores eligen izquierda, derecha o empate' },
    { title: 'Notas', detail: 'cuatro revisores, 0 a 3' },
  ],
};
const D = 'hojas/';
const id = (i) => String(i).padStart(2, '0');
const SP = {
  type: 'object',
  properties: {
    hojas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          h: { type: 'string' },
          filas: {
            type: 'array',
            items: { type: 'string', pattern: '^[IDE-]{3}$' },
            minItems: 1,
            maxItems: 6,
          },
        },
        required: ['h', 'filas'],
      },
    },
  },
  required: ['hojas'],
};
const SV = {
  type: 'object',
  properties: {
    hojas: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          h: { type: 'string' },
          filas: {
            type: 'array',
            items: { type: 'string', pattern: '^[0-3]{8}$' },
            minItems: 8,
            maxItems: 8,
          },
        },
        required: ['h', 'filas'],
      },
    },
  },
  required: ['hojas'],
};
const par = (r) => {
  const L = [];
  for (let i = 0; i < 15; i++) if (i % 3 === r % 3) L.push(i);
  return agent(
    `Eres ilustrador. Alguien empezó un dibujo (en blanco) y dos programas distintos lo terminaron (en azul). En cada casilla numerada tienes los dos finales, izquierda y derecha, del MISMO comienzo; el rótulo naranja dice qué quiere ser cada uno (pueden ser cosas distintas). Decide cuál está mejor terminado, como lo vería el visitante que empezó el dibujo: que se entienda, que esté completo, que las piezas estén en su sitio, que aproveche lo empezado y que el trazo sea limpio. Un encuadre algo mayor o menor no cuenta.

Cada hoja tiene 6 filas de 3 casillas (la última hoja puede tener menos: solo 4 casillas). Para cada fila escribe 3 letras, de izquierda a derecha: I si es mejor el de la izquierda, D si es mejor el de la derecha, E si de verdad no hay diferencia. Usa E solo si no sabrías elegir. Pon - en una casilla vacía.

Hojas (ábrelas con Read):
${L.map((i) => D + 'p' + id(i) + '.png').join('\n')}

Devuelve "h" (por ejemplo "p${id(L[0])}") y "filas". Mira de verdad cada casilla. No abras ningún otro fichero (hay una clave que no debes ver) ni ejecutes órdenes.`,
    { label: `parejas ${r + 1}`, phase: 'Parejas', schema: SP },
  ).then((x) => ({ t: 'p', r, h: x && x.hojas }));
};
const val = (r) => {
  const L = [];
  for (let i = 0; i < 8; i++) if (i % 2 === r % 2) L.push(i);
  return agent(
    `Eres ilustrador y revisas dibujos hechos a dedo, punto a punto, en unos segundos. Pon nota a ciegas a cada dibujo de estas hojas. Cada hoja es una imagen con 8 filas (numeradas a la izquierda) y 8 columnas: 64 dibujos. El rótulo naranja dice qué quiere ser el dibujo. En blanco va lo que alguien empezó y en azul cómo se terminó. Juzga el dibujo ENTERO, tal como lo vería un visitante que ha empezado lo blanco y recibe lo azul.

Escala:
0 = roto: no se entiende, garabato o rayones sin sentido, o lo azul estropea lo blanco.
1 = flojo: se adivina, pero hay piezas mal colocadas, sueltas o cruzadas donde no toca, trazo torpe, o está claramente a medias (le faltan partes que cualquiera esperaría).
2 = bien: se reconoce a la primera, está completo y las piezas están en su sitio, aunque sea sencillo.
3 = muy bien: limpio, completo y con gracia; lo enseñarías como ejemplo.

Sé exigente y usa toda la escala. Que el dibujo sea sencillo no resta si está bien hecho. No premies los rayones.

Hojas (ábrelas con Read):
${L.map((i) => D + 'v' + id(i) + '.png').join('\n')}

Para cada hoja devuelve "h" (por ejemplo "v${id(L[0])}") y "filas": 8 textos de 8 cifras del 0 al 3, una por dibujo de izquierda a derecha, fila 1 primero. Mira de verdad cada casilla. No abras ningún otro fichero (hay una clave que no debes ver) ni ejecutes órdenes.`,
    { label: `notas ${r + 1}`, phase: 'Notas', schema: SV },
  ).then((x) => ({ t: 'v', r, h: x && x.hojas }));
};
return (
  await parallel(
    [...Array(6).keys()]
      .map((r) => () => par(r))
      .concat([...Array(4).keys()].map((r) => () => val(r))),
  )
).filter(Boolean);
