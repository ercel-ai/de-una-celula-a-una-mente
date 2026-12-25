export const meta = {
  name: 'parejas-a-ciegas',
  description: 'Revisores que eligen a ciegas entre dos finales del mismo comienzo',
  phases: [{ title: 'Parejas', detail: 'cada revisor ve su parte de las hojas' }],
};
const { hojas, ultima, revisores, votos, dir } = args;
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
const asig = Array.from({ length: revisores }, () => []);
for (let v = 0; v < votos; v++)
  for (let i = 0; i < hojas; i++)
    asig[(i + v * Math.max(1, Math.floor(revisores / votos))) % revisores].push(i);
const par = (r) => {
  const L = asig[r],
    O = L.slice((r * 3) % L.length).concat(L.slice(0, (r * 3) % L.length));
  return agent(
    `Eres ilustrador. Alguien empezó un dibujo (en blanco) y dos programas distintos lo terminaron (en azul). En cada casilla numerada tienes los dos finales, izquierda y derecha, del MISMO comienzo; el rótulo naranja dice qué se les pidió a los dos. Decide cuál está mejor terminado, como lo vería el visitante que empezó el dibujo: que se entienda lo que se pedía, que esté completo, que las piezas estén en su sitio, que aproveche lo empezado y que el trazo sea limpio. Un encuadre algo mayor o menor no cuenta. Qué programa sale a cada lado se ha echado a suertes en cada casilla: no busques un patrón.

Cada hoja tiene 6 filas de 3 casillas (la hoja p${id(hojas - 1)} tiene ${ultima} casillas). Para cada fila escribe 3 letras, de izquierda a derecha: I si es mejor el de la izquierda, D si es mejor el de la derecha, E si de verdad no hay diferencia. Usa E solo si no sabrías elegir. Pon - en una casilla vacía.

Hojas (ábrelas con Read, todas, en este orden):
${O.map((i) => dir + 'p' + id(i) + '.png').join('\n')}

Devuelve para cada una "h" (por ejemplo "p${id(O[0])}") y "filas". Mira de verdad cada casilla. No abras ningún otro fichero ni ejecutes órdenes.`,
    { label: `parejas ${r + 1}`, phase: 'Parejas', schema: SP },
  ).then((x) => ({ t: 'p', r, h: x && x.hojas }));
};
return (await parallel([...Array(revisores).keys()].map((r) => () => par(r)))).filter(Boolean);
