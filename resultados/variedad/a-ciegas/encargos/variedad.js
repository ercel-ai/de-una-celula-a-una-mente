export const meta = {
  name: 'cual-es-mas-variado',
  description:
    'Revisores que dicen en cuál de dos grupos de doce hay dibujos más distintos entre sí',
  phases: [{ title: 'Mirar', detail: 'cada pareja de grupos la ven dos revisores' }],
};
const S = 'hojas';
const { dir, repartos, total } = args;
const DOS = (n) => String(n).padStart(2, '0');
const mira = (k) => {
  const [a, b] = repartos[k],
    n = Math.min(total, b * 6) - a * 6;
  return agent(
    `Vas a comparar parejas de grupos de dibujos. En cada pareja, los dos grupos son doce maneras de terminar el mismo dibujo empezado (una casa, un gato, lo que sea). No sabes de quién es cada grupo y no debes intentar averiguarlo.

Abre con la herramienta Read, de una en una y mirándolas con calma, estas ${b - a} imágenes: ${Array.from({ length: b - a }, (_, h) => `${S}/${dir}/g${DOS(a + h)}.png`).join(', ')}. En cada una hay hasta seis parejas, con su número en rojo encima: dos recuadros, izquierda y derecha, con doce dibujos cada uno.

Para cada número del ${a * 6 + 1} al ${a * 6 + n} contesta a una sola pregunta: ¿en cuál de los dos recuadros hay dibujos más distintos entre sí? Fíjate en si cambian la forma, las partes y la manera de dibujarlo, no en si están mejor o peor hechos, ni en el tamaño. Contesta I (izquierda), D (derecha) o E (igual, solo si de verdad no ves diferencia).

No abras ningún otro fichero ni uses programas para analizar las imágenes: solo mirar. Devuelve las ${n} respuestas, en orden, y revisor=${k}.`,
    {
      label: `variedad ${k + 1}`,
      phase: 'Mirar',
      effort: 'medium',
      schema: {
        type: 'object',
        properties: {
          revisor: { type: 'integer' },
          votos: {
            type: 'array',
            minItems: n,
            maxItems: n,
            items: {
              type: 'object',
              properties: {
                n: { type: 'integer' },
                voto: { type: 'string', enum: ['I', 'D', 'E'] },
              },
              required: ['n', 'voto'],
            },
          },
        },
        required: ['revisor', 'votos'],
      },
    },
  );
};
phase('Mirar');
const r = await parallel(repartos.map((_, k) => () => mira(k)));
return r.map((x) => (x ? x.votos.length : 0));
