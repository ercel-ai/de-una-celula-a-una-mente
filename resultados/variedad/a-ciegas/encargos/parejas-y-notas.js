export const meta = {
  name: 'parejas-y-notas-a-ciegas',
  description: 'Prueba a ciegas de dos programas que terminan los mismos dibujos: parejas y notas',
  phases: [
    { title: 'Parejas', detail: 'cada revisor ve su parte de las hojas' },
    { title: 'Notas', detail: 'dos revisores, de 0 a 3' },
  ],
};
const { dir, hojas, ultima, revisores, votos, notas } = args;
const D = dir;
const asig = Array.from({ length: revisores }, () => []);
for (let v = 0; v < votos; v++)
  for (let i = 0; i < hojas; i++)
    asig[(i + v * Math.max(1, Math.floor(revisores / votos))) % revisores].push(i);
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
            items: { type: 'string', pattern: '^[0-3-]{8}$' },
            minItems: 1,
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
  const L = asig[r];
  const O = L.slice((r * 3) % L.length).concat(L.slice(0, (r * 3) % L.length));
  return agent(
    `Eres ilustrador. Alguien empezó un dibujo (en blanco) y dos programas distintos lo terminaron (en azul). En cada casilla numerada tienes los dos finales, izquierda y derecha, del MISMO comienzo; el rótulo naranja dice qué se les pidió a los dos. Decide cuál está mejor terminado, como lo vería el visitante que empezó el dibujo: que se entienda lo que se pedía, que esté completo, que las piezas estén en su sitio, que aproveche lo empezado y que el trazo sea limpio. Un encuadre algo mayor o menor no cuenta. Qué programa sale a cada lado se ha echado a suertes en cada casilla: no busques un patrón.

Cada hoja tiene 6 filas de 3 casillas (la hoja p${id(hojas - 1)} tiene ${ultima} casillas). Para cada fila escribe 3 letras, de izquierda a derecha: I si es mejor el de la izquierda, D si es mejor el de la derecha, E si de verdad no hay diferencia. Usa E solo si no sabrías elegir. Pon - en una casilla vacía.

Hojas (ábrelas con Read, todas, en este orden):
${O.map((i) => D + 'p' + id(i) + '.png').join('\n')}

Devuelve para cada una "h" (por ejemplo "p${id(O[0])}") y "filas". Mira de verdad cada casilla. No abras ningún otro fichero ni ejecutes órdenes.`,
    { label: `parejas ${r + 1}`, phase: 'Parejas', schema: SP },
  ).then((x) => ({ t: 'p', r, h: x && x.hojas }));
};
const val = (r) => {
  const L = [...Array(notas).keys()],
    O = r ? L.slice().reverse() : L;
  return agent(
    `Eres ilustrador y revisas dibujos hechos a dedo, punto a punto, en unos segundos. Pon nota a ciegas a cada dibujo de estas hojas. Cada hoja es una imagen con 8 filas (numeradas a la izquierda) y 8 columnas: 64 dibujos (la hoja v07 tiene menos: 22, dos filas llenas y una con 6). El rótulo naranja dice qué quiere ser el dibujo. En blanco va lo que alguien empezó y en azul cómo se terminó. Juzga el dibujo ENTERO, tal como lo vería un visitante que ha empezado lo blanco y recibe lo azul.

Escala:
0 = roto: no se entiende, garabato o rayones sin sentido, o lo azul estropea lo blanco.
1 = flojo: se adivina, pero hay piezas mal colocadas, sueltas o cruzadas donde no toca, trazo torpe, o está claramente a medias (le faltan partes que cualquiera esperaría).
2 = bien: se reconoce a la primera, está completo y las piezas están en su sitio, aunque sea sencillo.
3 = muy bien: limpio, completo y con gracia; lo enseñarías como ejemplo.

Sé exigente y usa toda la escala. Que el dibujo sea sencillo no resta si está bien hecho. No premies los rayones.

Hojas (ábrelas con Read, todas, en este orden):
${O.map((i) => D + 'v' + id(i) + '.png').join('\n')}

Para cada hoja devuelve "h" (por ejemplo "v${id(O[0])}") y "filas": 8 textos (3 en la v07) de 8 cifras del 0 al 3, una por dibujo de izquierda a derecha, fila 1 primero; en una casilla vacía pon -. Mira de verdad cada casilla. No abras ningún otro fichero ni ejecutes órdenes.`,
    { label: `notas ${r + 1}`, phase: 'Notas', schema: SV },
  ).then((x) => ({ t: 'v', r, h: x && x.hojas }));
};
const T = (
  await parallel(
    [...Array(revisores).keys()]
      .map((r) => () => par(r))
      .concat((notas ? [0, 1] : []).map((r) => () => val(r))),
  )
).filter(Boolean);
return T.map((x) => x.t + (x.h ? x.h.length : 0));
