#!/usr/bin/env node
// Escribe docs/en/RESULTS.md, sus anexos, docs/en/results/, y docs/en/figures/ a partir de los
// documentos en español ya hechos.
// Traduce frase a frase con ingles.json; las cifras no están ahí: se toman del español y solo se
// les cambia la forma (2.304 pasa a 2,304 y 0,79 a 0.79). Si aparece una frase nueva sin traducir,
// falla y dice cuál.
//   node herramientas/ingles.mjs [--mira | --faltan | --sobran]
// Las dos últimas escriben los pares que faltan en ingles.json y los que ya no se usan.
import fs from 'node:fs';
import path from 'node:path';
import { ancla, ruta, sinSello, texto } from '../pruebas/comun.mjs';

const frases = new Map(JSON.parse(texto('herramientas/ingles.json')));
const NUMERO = /\d+(?:\.\d{3})+(?:,\d+)?|\d+(?:,\d+)?/g;
// en una dirección de internet las cifras se quedan como están
const O_ENLACE = new RegExp(`https?://[^\\s)]+|${NUMERO.source}`, 'g');
export const inglesa = (n) => n.replace(/[.,]/g, (c) => (c === '.' ? ',' : '.'));
const faltan = new Set();
const usadas = new Set();

function traduce(texto) {
  const t = texto.replaceAll('\u00a0', ' ');
  // Sin letras no hay nada que traducir: «49,5 %» pasa a «49.5%» y «1200» a «1,200»
  if (!/\p{L}/u.test(t))
    return t
      .replace(NUMERO, inglesa)
      .replace(/ %/g, '%')
      .replace(/^\d{4,}$/, (n) => (+n).toLocaleString('en-US'));
  const cifras = [];
  const clave = t.replace(O_ENLACE, (n) =>
    n.startsWith('http') ? n : (cifras.push(inglesa(n)), '#'),
  );
  usadas.add(clave);
  const en = frases.get(clave);
  if (en === undefined) {
    faltan.add(clave);
    return t;
  }
  let i = 0;
  // «#» es la cifra siguiente; «#2», la segunda, para cuando el inglés cambia el orden; «§», una
  // almohadilla de verdad si la traducción pide más cifras de las que hay, o NaN llega hasta aquí,
  // no se da por traducida
  const sale = en.replace(/#(\d*)/g, (_, k) => cifras[k ? k - 1 : i++]).replaceAll('§', '#');
  if (/undefined|NaN/.test(sale)) faltan.add(clave);
  return sale;
}

const linea = (l) => {
  if (!l.trim() || /^\|[-|]+$/.test(l)) return l;
  if (l.startsWith('|'))
    return l
      .split('|')
      .map((c) => (c.trim() ? ` ${traduce(c.trim())} ` : c))
      .join('|');
  const [, marca, resto] = l.match(/^(#+ | *- |)(.*)$/);
  // un apartado, en el índice: se traduce el título, y el enlace sale de él
  const [, titulo, sitio] = resto.match(/^\[(.*)\]\(#(.*)\)$/) ?? [];
  if (titulo && sitio === ancla(titulo))
    return `${marca}[${traduce(titulo)}](#${ancla(traduce(titulo))})`;
  return marca + traduce(resto);
};
/** El inglés está una carpeta más abajo: lo que sale de docs/ sube una más. */
const enlaces = (s, subir) =>
  s.replaceAll('figuras/', 'figures/').replaceAll(`](${subir}`, `](${subir}../`);

const HOJAS = {
  'docs/RESULTADOS.md': 'docs/en/RESULTS.md',
  'docs/resultados/la-que-escribe.md': 'docs/en/results/the-writer.md',
  'docs/resultados/la-que-anda.md': 'docs/en/results/the-walker.md',
  'docs/resultados/la-que-dibuja.md': 'docs/en/results/the-drawer.md',
  'docs/resultados/la-que-caza.md': 'docs/en/results/the-hunter.md',
  'docs/resultados/repetido.md': 'docs/en/results/repeated.md',
};
const salidas = {};
for (const [es, en] of Object.entries(HOJAS))
  salidas[en] = enlaces(
    texto(es).split('\n').map(linea).join('\n'),
    '../'.repeat(es.split('/').length - 1),
  );
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const sinEsc = (t) =>
  t
    .replace(/&lt;/g, '<')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&');
for (const f of fs.readdirSync(ruta('docs/figuras')).filter((f) => f.endsWith('.svg')))
  salidas[`docs/en/figures/${f}`] = sinSello(texto(`docs/figuras/${f}`))
    .replace(/(<text[^>]*>)([^<]*)(<\/text>)/g, (_, a, t, c) => a + esc(traduce(sinEsc(t))) + c)
    .replace(/aria-label="([^"]*)"/, (_, t) => `aria-label="${esc(traduce(sinEsc(t)))}"`);

let mal = 0;
if (process.argv.includes('--faltan'))
  console.log(
    JSON.stringify(
      [...faltan].map((k) => [k, '']),
      null,
      1,
    ),
  );
else if (process.argv.includes('--sobran'))
  console.log(
    JSON.stringify(
      [...frases.keys()].filter((k) => !usadas.has(k)),
      null,
      1,
    ),
  );
else {
  for (const k of faltan) (mal++, console.error(`sin traducir: ${k}`));
  for (const [f, s] of Object.entries(salidas))
    if (!process.argv.includes('--mira')) {
      fs.mkdirSync(path.dirname(ruta(f)), { recursive: true });
      fs.writeFileSync(ruta(f), s);
    } else if (!fs.existsSync(ruta(f)) || sinSello(texto(f)).trim() !== s.trim())
      (mal++, console.error(`${f} no está al día: node herramientas/ingles.mjs`));
}
process.exit(mal ? 1 : 0);
