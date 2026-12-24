// Lo que comparten los anexos de docs/resultados/ y el resumen: tablas, listas y cómo se monta una
// hoja.
import { ancla, texto } from '../../pruebas/comun.mjs';

export const es = (x) =>
  typeof x === 'number'
    ? x.toLocaleString('es', { maximumFractionDigits: 2, useGrouping: 'always' })
    : (x ?? '');
/** De 0,801 a 80. */
export const entero = (x) => Math.round(100 * x);
/** De 0,801 a «80,1». */
export const porCien = (x) => es(+(100 * x).toFixed(1));
/** «a, b y c» */
export const enumera = (l) =>
  l
    .map((x) => es(x))
    .join(', ')
    .replace(/, ([^ ]*)$/, ' y $1');
/** Con un decimal, para los segundos. */
export const decima = (x) => Math.round(x * 10) / 10;
export const json = (f) => JSON.parse(texto(f));

export const tabla = (cab, filas) =>
  [
    `| ${cab.join(' | ')} |`,
    `|${cab.map(() => '---|').join('')}`,
    ...filas.map((f) => `| ${f.map(es).join(' | ')} |`),
  ].join('\n');

/** Cada punto es un texto, o una lista: el primero y, debajo, los que cuelgan de él. */
export const lista = (puntos) =>
  puntos
    .flatMap((x) =>
      Array.isArray(x) ? [`- ${x[0]}`, ...x.slice(1).map((y) => `  - ${y}`)] : `- ${x}`,
    )
    .join('\n');

/**
 * Parte un párrafo largo por donde empiezan esas frases. Los textos vienen de los datos.js: si
 * alguno cambia y una frase ya no está, falla.
 */
export function corta(parrafo, ...frases) {
  const trozos = [];
  let resto = parrafo;
  for (const frase of frases) {
    const i = resto.indexOf(frase);
    if (i < 0) throw new Error(`no encuentro «${frase}» en «${resto.slice(0, 80)}...»`);
    trozos.push(resto.slice(0, i).trim());
    resto = resto.slice(i);
  }
  return [...trozos, resto.trim()].filter(Boolean);
}

const cifras = (t) => t.match(/\d+(?:[.,]\d+)*/g)?.length ?? 0;
const frases = (t) => t.split(/(?<=\.) (?=[«A-ZÁÉÍÓÚ])/);
/** Dónde falla. Un fallo con muchas cifras se abre: la primera frase y, debajo, las demás. */
export const fallos = (d) => [
  '## Dónde falla',
  lista(
    [...d.falla, ...(d.limites ?? [])]
      .map((x) => x.t ?? x)
      .map((t) => (cifras(t) < 8 ? t : frases(t))),
  ),
];

/**
 * Qué se quita y qué pasa. En la tabla, el nombre de cada decisión; debajo, lo que se hizo y su
 * nota, partida por las frases de «cortes», que van en el orden de las decisiones.
 */
export const decisiones = (todas, cortes = []) => [
  '## Qué se quita y qué pasa',
  tabla(
    ['Decisión', 'Qué se mide', 'Con', 'Sin', 'Unidad', 'Casos'],
    todas.map((x) => [nombre(x).replace(/\.$/, ''), x.que, x.con, x.sin, x.unidad, x.casos]),
  ),
  ...todas.flatMap((x, i) => {
    if (!x.nota) return [];
    const detalle = x.decision.replace(nombre(x), '').trim();
    const cabeza = `*${nombre(x)}*${detalle && ` ${detalle}`}`;
    const nota = corta(x.nota, ...(cortes[i] ?? []));
    return nota.length > 1 ? [cabeza, lista(nota)] : [`${cabeza} ${nota}`];
  }),
];
// Una decisión contada en varias frases se llama como la primera
const nombre = (x) => x.nombre ?? (x.decision.length > 110 ? frases(x.decision)[0] : x.decision);

/** Una hoja: el título, el resumen, el índice de sus apartados y lo demás. */
export function hoja({ titulo, resumen, cuerpo }) {
  const indice = cuerpo
    .flatMap((x) => x.match(/^##+ .*/) ?? [])
    .map((x) => x.match(/^##(#*) (.*)/))
    .map(([, dentro, t]) => `${'  '.repeat(dentro.length)}- [${t}](#${ancla(t)})`)
    .join('\n');
  // los datos.js hablan de «esta página», que es la obra: aquí no está
  return (
    [`# ${titulo}`, AVISO, resumen, indice, VUELTA, ...cuerpo]
      .join('\n\n')
      .replaceAll('esta página', 'la página') + '\n'
  );
}
const VUELTA = 'Las cuatro, en corto, en [Resultados](../RESULTADOS.md).';
export const AVISO = '<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->';
