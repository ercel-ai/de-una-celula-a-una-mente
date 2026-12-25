export const meta = {
  name: 'nombra-a-ciegas',
  description: 'Revisores que dicen qué ven en garabatos mezclados, sin saber de quién es cada uno',
  phases: [{ title: 'Nombrar', detail: 'un revisor por tanda de unos 190 dibujos' }],
};
const S = 'hojas';
const { dir, cuantos } = args;
const nombra = (k) => {
  const n = cuantos[k];
  return agent(
    `Vas a poner nombre a ${n} garabatos a línea, mezclados, de varias procedencias. No sabes de quién es cada uno y no debes intentar averiguarlo.

1. Lee ${S}/nombres.txt: son 256 cosas posibles, en español. Cada garabato quiere ser una de ellas. Una misma cosa puede salir varias veces y muchas no salen nunca: no descartes por eliminación.
2. Abre con la herramienta Read, de una en una y mirándolas con calma, estas ${Math.ceil(n / 24)} imágenes: ${Array.from({ length: Math.ceil(n / 24) }, (_, h) => `${S}/${dir}/r${k}-${h + 1}.png`).join(', ')}. Cada una tiene hasta 24 garabatos con su número en rojo encima.
3. Para cada número del 1 al ${n} di qué cosa de la lista es, con el nombre escrito exactamente como en la lista. Lo primero que diría una persona al verlo. Si no se entiende, di igualmente lo más probable y pon segura=false; si lo ves claro, segura=true.

No abras ningún otro fichero ni uses programas para analizar las imágenes: solo mirar. Trabaja hoja a hoja, apuntando los 24 nombres de cada hoja antes de pasar a la siguiente. Devuelve los ${n}, en orden, y revisor=${k}.`,
    {
      label: `${dir} ${k + 1}`,
      phase: 'Nombrar',
      effort: 'medium',
      schema: {
        type: 'object',
        properties: {
          revisor: { type: 'integer' },
          nombres: {
            type: 'array',
            minItems: n,
            maxItems: n,
            items: {
              type: 'object',
              properties: {
                n: { type: 'integer' },
                nombre: { type: 'string' },
                segura: { type: 'boolean' },
              },
              required: ['n', 'nombre', 'segura'],
            },
          },
        },
        required: ['revisor', 'nombres'],
      },
    },
  ).then((x) => ({ dir, k, nombres: x ? x.nombres : null }));
};
phase('Nombrar');
const r = await parallel(cuantos.map((_, k) => () => nombra(k)));
return r.map((x) => (x && x.nombres ? x.nombres.length : 0));
