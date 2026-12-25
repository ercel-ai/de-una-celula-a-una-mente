#!/usr/bin/env node
// Las frases con cifras que puede leer quien visita web/, y si dicen lo que hay en las medidas.
// node herramientas/frases.mjs qué frases son nuevas, cuáles sobran y cuáles no cuadran
//   node herramientas/frases.mjs --todas    todas las frases con cifra, con su fichero y su línea
//   node herramientas/frases.mjs --cambia   cambia en el registro las frases que solo han cambiado
//                                           de palabras: mismas cuentas y las cifras cuadran
// Lo usa pruebas/frases.test.mjs. Las cuentas de cada frase están en pruebas/frases/.
//
// Si cambia la página: primero --cambia, y se lee lo que dice, porque «con mensajes» y «sin
// mensajes» llevan las mismas cifras. Después, sin nada: se pegan las nuevas en su fichero con la
// cuenta que da cada cifra, se borran las que sobran y, si una no cuadra, se corrige la página. Si
// no se puede corregir ahora, se apunta con noCuadra y su motivo, y la prueba la recuerda sin
// fallar.
//
// Cómo saca las frases. Mira qué ficheros carga web/index.html y busca en ellos las cadenas y las
// plantillas. Una plantilla lleva huecos, así que además ejecuta la página entera, sin pantalla,
// con sus datos de verdad y con el ancho de un ordenador y el de un móvil, y apunta qué texto da
// cada una, y los rótulos de las figuras. A donde no llega (lo que depende de lo que haga quien
// mira) deja el hueco como está escrito. Luego quita las marcas, parte en frases y cambia cada
// cifra por «#».
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(import.meta.dirname, '..');
const leidos = new Map();
const deLaCarpeta = (f) => {
  if (!leidos.has(f)) leidos.set(f, fs.readFileSync(path.join(RAIZ, 'web', f), 'utf8'));
  return leidos.get(f);
};

// ---------- las cadenas de un programa ----------
const TRAS_ESTAS =
  /(?:^|[^\w$.])(?:return|typeof|case|in|of|do|else|void|delete|throw|new|await|yield)$/;

/**
 * Las cadenas y las plantillas de un programa, en orden, con su sitio y el de sus huecos. No hace
 * falta entender lo demás: basta con no confundirlas con comentarios ni expresiones regulares.
 */
export function literales(t) {
  const sal = [];
  let i = 0;
  // hasta el final del fichero o, dentro de un hueco, hasta la llave que lo cierra
  const codigo = (hueco) => {
    let previo = ''; // lo último que no es espacio ni comentario
    const trasValor = () => /[\w$)\]}]$/.test(previo) && !TRAS_ESTAS.test(previo);
    for (let hondo = 0; i < t.length; ) {
      const c = t[i];
      if (/\s/.test(c)) i++;
      else if (t.startsWith('//', i)) i = t.indexOf('\n', i) < 0 ? t.length : t.indexOf('\n', i);
      else if (t.startsWith('/*', i)) i = t.indexOf('*/', i) + 2;
      else if (c === "'" || c === '"') {
        const ini = i++;
        while (t[i] !== c) i += t[i] === '\\' ? 2 : 1;
        sal.push({ ini, fin: ++i });
        previo = 'x';
      } else if (c === '`') {
        plantilla(trasValor());
        previo = 'x';
      } else if (c === '/' && !trasValor()) {
        for (let clase = false; ; i++) {
          const d = t[i + 1];
          if (d === '\\') i++;
          else if (d === '/' && !clase) break;
          else if (d === '[' || d === ']') clase = d === '[';
        }
        i += 2;
        previo = 'x';
      } else if (/[\w$]/.test(c)) {
        const ini = i;
        while (/[\w$]/.test(t[i] ?? '')) i++;
        previo = (previo.endsWith('.') ? '.' : ' ') + t.slice(ini, i);
      } else {
        if (hueco && c === '}' && !hondo) return;
        hondo += (c === '{') - (c === '}');
        previo = c;
        i++;
      }
    }
  };
  const plantilla = (etiquetada) => {
    const l = { ini: i++, fin: 0, huecos: [], etiquetada };
    sal.push(l);
    while (t[i] !== '`') {
      if (t[i] === '\\') i += 2;
      else if (t.startsWith('${', i)) {
        const ini = i;
        i += 2;
        codigo(true);
        l.huecos.push([ini, ++i]);
      } else i++;
    }
    l.fin = ++i;
  };
  codigo(false);
  return sal;
}

// ---------- la página, sin pantalla ----------
/** Algo que se deja llamar, leer y escribir como si fuera cualquier cosa del navegador. */
function nada() {
  const suyo = new Map();
  return new Proxy(function () {}, {
    get(_, k) {
      if (k === Symbol.toPrimitive) return (que) => (que === 'string' ? '' : 0);
      if (k === Symbol.iterator) return function* () {};
      if (typeof k === 'symbol' || k === 'then') return undefined;
      if (k === 'length' && !suyo.has(k)) return 0;
      if (k === 'toString') return () => '';
      if (!suyo.has(k)) suyo.set(k, nada());
      return suyo.get(k);
    },
    set: (_, k, v) => !!suyo.set(k, v),
    has: () => true,
    apply: () => nada(),
    construct: () => nada(),
  });
}
const PANTALLAS = [
  [1440, 900],
  [390, 844],
  [390, 700], // hay textos más cortos en los móviles bajos
];
const DEL_NAVEGADOR =
  `document navigator WebAssembly URL Worker ResizeObserver IntersectionObserver MutationObserver
  Image Audio AudioContext OfflineAudioContext Blob Path2D OffscreenCanvas ImageData MessageChannel
  CSS history screen localStorage sessionStorage fetch getComputedStyle visualViewport FontFace
  Event CustomEvent DOMParser crypto AbortController`.split(/\s+/);
/** Funciones de dentro de una pieza que escriben textos y a las que solo se llega tocando. */
const ASOMA = { 'decide.js': ['cuenta'] };

/** Los programas que carga la página, en el orden en que corren. */
export function programas(lee) {
  const lista = [...lee('index.html').matchAll(/<script src="([^"]+)"/g)].map(([, f]) => f);
  const resto = lee('resto.js');
  const tandas = literales(resto)
    .map(({ ini, fin }) => resto.slice(ini + 1, fin - 1).split(' '))
    .filter((l) => l.every((f) => /^[\w.-]+\.js$/.test(f)));
  // primero la obra; «Los datos» llegan después
  const [obra, datos] = [true, false].map((si) =>
    tandas.filter((l) => l.includes('obra.js') === si).flat(),
  );
  return [...lista, ...obra, ...datos];
}

/** Ejecuta la página y devuelve qué textos ha dado cada plantilla, por fichero y sitio. */
function ejecuta(lee, [ancho, alto], textos, rotulos) {
  const window = {
    ...{ atob, btoa, URLSearchParams, performance, TextDecoder, TextEncoder, structuredClone },
    console: { log() {}, warn() {}, error() {} },
    innerWidth: ancho,
    innerHeight: alto,
    devicePixelRatio: 1,
    location: { search: '', href: '', hash: '' },
    matchMedia: (q) => ({
      matches: /coarse|hover: ?none/.test(q)
        ? ancho < 700
        : ancho <= +(q.match(/max-width: ?(\d+)/)?.[1] ?? 0),
      addEventListener() {},
    }),
    // cada plantilla pasa por aquí con el texto que ha dado
    __da(sitio, texto) {
      if (!textos.has(sitio)) textos.set(sitio, new Set());
      textos.get(sitio).add(texto);
      return texto;
    },
    __asoma: {},
  };
  for (const k of DEL_NAVEGADOR) window[k] = nada();
  for (const k of ['setTimeout', 'setInterval', 'requestAnimationFrame']) window[k] = () => 0;
  for (const k of ['clearTimeout', 'clearInterval', 'cancelAnimationFrame', 'queueMicrotask'])
    window[k] = () => {};
  for (const k of ['addEventListener', 'removeEventListener', 'dispatchEvent'])
    window[k] = () => {};
  window.window = window.self = window;
  const contexto = vm.createContext(window);
  for (const f of programas(lee)) {
    let t = lee(f);
    const pon = literales(t)
      .filter((l) => l.huecos && !l.etiquetada)
      .flatMap(({ ini, fin }) => [
        [ini, `__da('${f}:${ini}',`],
        [fin, ')'],
      ])
      .sort((a, b) => a[0] - b[0] || (a[1] === ')' ? -1 : 1));
    let o = 0;
    t = pon.map(([i, x]) => t.slice(o, (o = i)) + x).join('') + t.slice(o);
    for (const n of ASOMA[f] ?? [])
      t = t.replace(`const ${n} = `, `const ${n} = globalThis.__asoma.${n} = `);
    vm.runInContext(t, contexto, { filename: f });
    // los rótulos de las figuras, que a veces se escriben sumando un texto y una cifra
    if (f === 'respaldo.js') {
      const { txt } = window.RESPALDO;
      window.RESPALDO.txt = (x, y, s, o) => (rotulos.add(String(s)), txt(x, y, s, o));
    }
  }
  // Se pasa por todo lo que se puede ver en «Los datos». Lo que pida una pantalla de verdad se
  // queda sin dar su texto, y entonces cuenta el que está escrito.
  const intenta = (f) => {
    try {
      f();
    } catch {}
  };
  for (const s of window.RESPALDO?.ESC ?? []) {
    for (const [, x] of s.ley ?? []) rotulos.add(x);
    // el título, el párrafo y el pie, que pueden venir de los datos sin pasar por una plantilla
    for (const x of [s.t, s.p, s.pie]) if (typeof x === 'string') rotulos.add(x);
  }
  const z = sitio(ancho, alto);
  for (const s of window.RESPALDO?.ESC ?? []) {
    const st = (s.st = {});
    s.el = s.ci = nada();
    const pinta = () => {
      intenta(() => s.forma?.(z, st));
      intenta(() => s.ejes?.(z, st));
      intenta(() => s.cifra?.(st));
    };
    intenta(() => s.monta?.(nada(), st));
    pinta();
    intenta(() => s.tabla?.());
    for (const { quita, pon } of s.mandos ?? [])
      if (quita) {
        intenta(() => pon(true, st));
        pinta();
        intenta(() => pon(false, st));
      }
  }
  for (const p of Object.values(window.PIEZAS ?? {}))
    intenta(() => p.monta(nada()).catch(() => {}));
  intenta(() => window.__asoma.cuenta(vm.runInContext('RED_DECIDE', contexto).fotos, enEs));
  return window;
}
const enEs = (x) => x.toLocaleString('es-ES', { useGrouping: 'always' });
/** El hueco donde se pinta la figura de una pantalla. */
function sitio(ancho, alto) {
  const z = { W: ancho, H: alto, p: 28, x0: 28, x1: ancho - 84, y0: 260, y1: alto - 100 };
  z.grande = ancho > 700;
  return z;
}

/**
 * Una pantalla de «Los datos», abierta sin pantalla para tocarla desde una prueba: la escena, su
 * estado, el hueco donde se pinta, los datos y «dicho», que devuelve los textos que salen al hacer
 * algo.
 */
export function abre(id, [ancho, alto] = PANTALLAS[0]) {
  const window = ejecuta(deLaCarpeta, [ancho, alto], new Map(), new Set());
  const escena = window.RESPALDO.ESC.find((s) => s.id === id);
  const dicho = (hace) => {
    const textos = [];
    window.__da = (_, texto) => (textos.push(texto), texto);
    hace();
    return textos;
  };
  return { escena, estado: escena.st, z: sitio(ancho, alto), DATOS: window.DATOS, dicho };
}

// ---------- de un texto con marcas a frases ----------
const EN_LINEA = 'b|i|em|strong|span|small|a|u|sub|sup';
const SENAS = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"' };
const plano = (t) =>
  t
    .replace(/&(nbsp|amp|lt|gt|quot);/g, (_, x) => SENAS[x])
    .replace(/https?:\/\/[^\s<)]+|\b[\w.-]+\.(?:pub|org|com)\/\S*/g, '')
    .replace(/[\s\u00a0]+/g, ' ')
    .trim();
const palabras = (t) => t.match(/\p{L}{2,}/gu)?.length ?? 0;
const ES_CODIGO =
  /=>|#version|postMessage|\b(?:void|uniform|float|layout|texelFetch|[iu]?vec[234])\b/;
// Lo que no lee nadie aunque lleve letras y cifras: sitios, colores, medidas de estilo, trazados,
// selectores y cambios de una cadena por otra
const DE_DENTRO =
  /^(?:(?:translate|rotate|scaleX?|rgba?)\(|\([a-z-]+: ?|[#.[]\S|\$\d|0 0 |M-?[\d$]|(?:\d+ )?(?:\d+|\$\{[^}]*\})px\b)/;
// Una casilla con solo una medida: «464 de 480», «0,90 m/s», «ninguno»
const SOLO_MEDIDA =
  /^(?:[-\d.,%\s]|\bde(?: cada 100)?\b|\ba\b|\by\b|\bm(?:\/s)?\b|\bs\b|\bkB\b|\bmin\b|ningun[oa]|igual)*$/;

const CASILLA = '\u0001';

/** Lo que se lee de un programa: sus comentarios. Hay pantallas que enseñan el código que corre. */
const comentarios = (t) =>
  t
    .replace(/\n\s*\/\/ ?/g, (m, i) => (/(?:^|\n)\s*\/\/[^\n]*$/.test(t.slice(0, i)) ? ' ' : m))
    .match(/\/\/[^\n]*/g)
    ?.map((l) => l.slice(2)) ?? [];

/** Parte un trozo en frases. Las de menos de cinco palabras se quedan con la anterior. */
function parte(trozo) {
  const sal = [];
  for (const f of plano(trozo).split(/(?<=[.?!…]»?) (?=[\p{Lu}¿¡«\d$])/u))
    if (sal.length && (palabras(f) < 5 || palabras(sal.at(-1)) < 2)) sal[sal.length - 1] += ` ${f}`;
    else sal.push(f);
  return sal.filter((f) => f && !DE_DENTRO.test(f));
}

/**
 * Las frases de un texto con marcas. La fila de una tabla es una sola frase, con «|» entre sus
 * casillas. Si lo que dice la fila viene de los datos y sus medidas no están escritas en el programa,
 * vienen también de ahí: de esas se ocupan las pruebas de los datos y aquí solo se mira lo que dice.
 */
function enFrases(t, vieneDeDatos = () => false, escritas = '') {
  if (ES_CODIGO.test(t)) return [];
  const sal = [];
  for (const m of t.matchAll(
    / (?:aria-label|title|placeholder|alt)="([^"]*)"|name="description" content="([^"]*)"/g,
  ))
    sal.push(...parte(m[1] ?? m[2]));
  const cuerpo = t
    // un sitio vacío que se rellena en marcha
    .replace(/<(span|b|output)\b[^>]*\b(?:class|id)="([\w -]+)"[^>]*><\/\1>/g, ' ${.$2}')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, '\n')
    .replace(/\n+/g, ' ')
    // una nota larga dentro de una casilla va aparte
    .replace(/<small>((?:(?!<\/small>).){60,})<\/small>/g, (_, x) => {
      sal.push(...parte(x));
      return '';
    })
    .replace(/<br\b[^>]*>/g, ' ')
    .replace(/(?<=[\p{L}\d])<small\b[^>]*>(?=[\p{L}\d])/gu, ', ')
    .replace(/<\/(?:t[hd]|dt)>\s*<(?:t[hd]|dd)\b[^>]*>/g, CASILLA)
    .replace(
      new RegExp(
        `(?<=[\\p{L}\\d])(?=</(?:${EN_LINEA})><(?:${EN_LINEA})\\b[^>]*>[\\p{L}\\d])`,
        'gu',
      ),
      ' ',
    )
    .replace(new RegExp(`</?(?:${EN_LINEA})(?: [^>]*)?>`, 'g'), '')
    .replace(/<[^>]*>/g, '\n');
  for (const trozo of cuerpo.split('\n')) {
    const fila = trozo.split(CASILLA).map(plano);
    if (fila.length < 2) sal.push(...parte(trozo));
    else if (fila.every((c) => SOLO_MEDIDA.test(c))) continue;
    else if (
      vieneDeDatos(fila[0]) &&
      !fila.some((c) => SOLO_MEDIDA.test(c) && /\d/.test(c) && escritas.includes(`>${c}<`))
    )
      sal.push(...fila.filter((c) => !SOLO_MEDIDA.test(c)).flatMap(parte));
    else sal.push(fila.join(' | '));
  }
  return sal;
}

// ---------- las cifras de una frase ----------
const EN_LETRA = Object.assign(
  Object.fromEntries(
    `cero x dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince
    dieciséis diecisiete dieciocho diecinueve veinte veintiuno veintidós veintitrés veinticuatro
    veinticinco veintiséis veintisiete veintiocho veintinueve treinta`
      .split(/\s+/)
      .map((x, i) => [x, i]),
  ),
  { cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 },
  { veintiún: 21, veintiuna: 21, decena: 10, docena: 12, docenas: 12, cien: 100, ciento: 100 },
  { cientos: 100, cientas: 100, centenar: 100, centenares: 100, quinientos: 500, quinientas: 500 },
  ...Object.entries({ dos: 2, tres: 3, cuatro: 4, seis: 6, sete: 7, ocho: 8, nove: 9 }).map(
    ([x, n]) => ({ [`${x}cientos`]: 100 * n, [`${x}cientas`]: 100 * n }),
  ),
  { mitad: 1 / 2, medio: 1 / 2, media: 1 / 2, '½': 1 / 2, '¼': 1 / 4, '¾': 3 / 4 },
  { doble: 2, triple: 3, cuádruple: 4, un: 1, una: 1, uno: 1 },
  { ningún: 0, ninguno: 0, ninguna: 0 },
);
delete EN_LETRA.x;
// de «treinta y uno» a «noventa y nueve»
for (const x of ['treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'])
  for (const y of 'un uno una dos tres cuatro cinco seis siete ocho nueve'.split(' '))
    EN_LETRA[`${x} y ${y}`] = EN_LETRA[x] + EN_LETRA[y];
const MAGNITUD = { mil: 1e3, miles: 1e3, millón: 1e6, millones: 1e6, billón: 1e12, billones: 1e12 };
const UNIDAD = '(?:milisegundo|segundo|minuto|hora|día|noche|mes|año|metro|kilo|millón|grado)s?';
const suelta = (x) => `(?<![\\p{L}\\d])(?:${x})(?![\\p{L}\\d])`;
const lasSeguras = Object.keys(EN_LETRA)
  .filter((x) => !/^(?:un|una|uno|medio|media)$/.test(x))
  .sort((a, b) => b.length - a.length); // «treinta y dos» antes que «treinta»
// «una quinta parte» y «el quinto intento». «Primera» y «segunda» no se cuentan: casi siempre dicen
// solo cuál va antes, y «segundo» es también una medida.
const ORDEN = { tercer: 3, cuart: 4, quint: 5, sext: 6, séptim: 7, octav: 8, noven: 9, décim: 10 };
const PARTE = { ...ORDEN, centésim: 100, milésim: 1000, millonésim: 1e6 };
const PEGADA = '(?:[kMG]?B|[mk]?s|[ckm]?m|k|M|h|min|GHz)'; // «17kB», «3s»
const CIFRA = new RegExp(
  [
    '(?<![\\p{L}\\d.,#])\\d{1,2}:\\d\\d(?!\\d)',
    // en un «de cada cien» no se cuenta el cien: es la manera de decirlo
    '(?<![\\p{L}\\d.,#]|de cada )(?:(?<=^|[ |])-)?(?:\\d{1,3}(?:\\.\\d{3})+(?:,\\d+)?|\\d+(?:[.,]\\d+)?)(?=x\\d|' +
      `${PEGADA}?(?![\\p{L}\\d]))`,
    '(?<=de cada )(?!100(?!\\d))\\d+',
    '(?<=\\dx)\\d+',
    suelta('tres cuartos|dos tercios|(?:un )?cuarto(?= del?\\b)|(?:un )?tercio'),
    suelta(`(?:(?:la|una) )?(?:${Object.keys(PARTE).join('|')})as? partes?`),
    suelta('(?<=se )doblan?|(?:du|tri|cuadru)plic\\p{L}+|par(?= de )'),
    suelta(`(?:${Object.keys(ORDEN).join('|')})[oa]?`),
    suelta(`medi[oa](?= (?:${UNIDAD}|dibujo|trazo|docena)(?!\\p{L}))|(?<= y )medi[oa]`),
    suelta(
      `una?(?= ${UNIDAD}(?!\\p{L}))|un[ao]?(?= sol[oa](?!\\p{L}))|un[ao](?= de (?:cada|l[ao]s|\\d))`,
    ),
    // «perdió una.», pero no «cada una.» ni «una a una.»
    `(?<!(?<!\\p{L})(?:cada|toca|a|en) )${suelta('un[ao](?=[.,;:!?»)]|$)')}`,
    // «desde cero» no es una cifra
    `(?<!desde )${suelta(lasSeguras.join('|'))}`,
    suelta(Object.keys(MAGNITUD).join('|')),
  ].join('|'),
  'giu',
);
const EN_PALABRAS = [
  [/^tres cuartos$/, 3 / 4],
  [/^dos tercios$/, 2 / 3],
  [/^(?:un )?cuarto$/, 1 / 4],
  [/tercio$/, 1 / 3],
  ...Object.entries(PARTE).map(([x, n]) => [new RegExp(`${x}as? partes?$`), 1 / n]),
  [/^(?:doblan?|par|duplic.*)$/, 2],
  [/^triplic/, 3],
  [/^cuadruplic/, 4],
  ...Object.entries(ORDEN).map(([x, n]) => [new RegExp(`^${x}[oa]?$`), n]),
];
const aNumero = (x) => {
  x = x.toLowerCase();
  if (/^\d+:/.test(x)) return { valor: x, paso: 0 };
  if (/\d/.test(x)) {
    const n = /^\d{1,3}(\.\d{3})+(,|$)/.test(x) ? x.replaceAll('.', '') : x;
    const [, decimales = ''] = n.split(/[.,]/);
    return { valor: +n.replace(',', '.'), paso: 10 ** -decimales.length };
  }
  const valor = EN_LETRA[x] ?? MAGNITUD[x] ?? EN_PALABRAS.find(([r]) => r.test(x))[1];
  return { valor, paso: valor % 1 ? Math.min(0.01, valor / 10) : 1 };
};

/** Las cifras de una frase, con lo que valen, y la frase con «#» en el sitio de cada una. */
export function cifras(frase) {
  // lo que hay dentro de un hueco es código, no texto
  const tapada = frase.replace(/\$\{[^}]*\}/g, (x) => 'ñ'.repeat(x.length));
  const l = [...tapada.matchAll(CIFRA)].map(({ index: ini, 0: dice }) => ({
    ini,
    fin: ini + dice.length,
    dice,
  }));
  // «1,5 millones» y «miles de billones» son una sola cifra
  const juntas = [];
  for (const c of l) {
    const previa = juntas.at(-1);
    const entre = previa && frase.slice(previa.fin, c.ini);
    const x = MAGNITUD[c.dice.toLowerCase()];
    if (x && previa && (entre === ' ' || entre === ' de ')) {
      previa.fin = c.fin;
      previa.por = (previa.por ?? 1) * x;
    } else juntas.push(c);
  }
  let patron = '';
  let o = 0;
  const son = juntas.map(({ ini, fin, dice, por = 1 }) => {
    const pone = frase.slice(ini, fin);
    const { valor, paso } = aNumero(dice);
    patron += `${frase.slice(o, ini)}#`;
    o = fin;
    const antes = frase.slice(0, ini);
    return {
      pone,
      valor: por > 1 ? valor * por : valor,
      paso: paso * por,
      vaga: /^(?:miles|cient[oa]s|docenas|millones|billones)/i.test(pone),
      modo: antes.match(
        /(?:(más|menos) del?|(unos|unas|casi|cerca de|alrededor de)|(al menos))(?: el| la| los| las)? $/i,
      )?.[0],
    };
  });
  return { patron: patron + frase.slice(o), cifras: son };
}

// ---------- las frases de la página ----------
/** El texto de una cadena o de una plantilla sin ejecutar, con los huecos como están escritos. */
const escrito = (t, { ini, fin, huecos = [] }) => {
  let s = '';
  let o = ini + 1;
  for (const [a, b] of huecos) {
    const dentro = t.slice(a, b).replace(/\s+/g, ' ');
    s += `${t.slice(o, a)}${/['"`]/.test(dentro) || dentro.length > 60 ? '${…}' : dentro}`;
    o = b;
  }
  return (s + t.slice(o, fin - 1))
    .replace(/\\u([\da-f]{4})/gi, (_, x) => String.fromCharCode(parseInt(x, 16)))
    .replace(/\\n/g, '\n')
    .replace(/\\(.)/g, '$1');
};

/**
 * Más textos distintos que estos no son una frase, son una lista: cuenta lo que está escrito. Diez
 * son las cinco durezas del suelo roto en los dos anchos de pantalla.
 */
const VARIOS = 10;
/** Huecos que solo dan nombres de cosas. */
const NOMBRES = /\$\{(?:[nN]ombre\(|esc\(|ES\[|N\(|NOMBRE|O\.NOMBRE)[^}]*\}?|\$\{…\}/g;

/** Todas las frases con cifra de la página: [{ fichero, linea, frase, patron, cifras }]. */
export function frases(lee = deLaCarpeta) {
  const textos = new Map();
  const rotulos = new Set();
  const [una] = PANTALLAS.map((p) => ejecuta(lee, p, textos, rotulos));
  const lista = programas(lee);
  const linea = (f, i) => lee(f).slice(0, i).split('\n').length;
  // los textos de los datos, con el sitio de cada uno
  const deDatos = new Map();
  for (const f of lista.filter((f) => f.startsWith('datos-')))
    for (const l of literales(lee(f))) {
      const x = escrito(lee(f), l);
      for (const y of [plano(x), ...parte(x)]) if (!deDatos.has(y)) deDatos.set(y, [f, l.ini]);
    }
  const vistas = new Map();
  const apunta = (f, ini, frases) => {
    for (const frase of frases) {
      if (vistas.has(frase)) continue;
      const c = cifras(frase);
      const dice = palabras(frase.replace(/\$\{[^}]*\}?/g, ''));
      if (!c.cifras.length && !(conHueco(frase) && dice)) continue;
      const [fichero, sitio] = deDatos.get(frase) ?? [f, ini];
      vistas.set(frase, { fichero, linea: linea(fichero, sitio), frase, ...c });
    }
  };
  let o = 0;
  for (const l of lee('index.html').split('\n')) {
    apunta('index.html', o, enFrases(l));
    o += l.length + 1;
  }
  for (const { texto } of una.VIDA?.codigo?.() ?? [])
    for (const x of comentarios(texto).flatMap(parte))
      apunta('vida.js', Math.max(0, lee('vida.js').indexOf(x.slice(0, 20))), [x]);
  for (const e of una.DATOS?.cuaderno?.entrenamientos ?? [])
    apunta('escenas.js', 0, parte(e.frase));
  for (const f of lista.filter((f) => !f.startsWith('datos-'))) {
    const t = lee(f);
    const ls = literales(t);
    // los trozos de programa que se enseñan
    const ensena = t.search(/\bconst \w*CODIGO\w* ?=/);
    const fin = t.indexOf('};', ensena);
    // la plantilla ejecutada que contiene a las siguientes, y lo que se lee en ella
    let fuera = { fin: 0 };
    for (const l of ls) {
      const crudo = t.slice(l.ini, l.fin);
      if (l.etiquetada || !/[\s\u00a0]|\\u00a0|&nbsp;/.test(crudo)) continue;
      if (ensena >= 0 && l.ini > ensena && l.ini < fin) {
        apunta(f, l.ini, comentarios(escrito(t, l)).flatMap(parte));
        continue;
      }
      const da = textos.get(`${f}:${l.ini}`);
      const ejecutada = da && da.size <= VARIOS;
      const suyas = (ejecutada ? [...da] : [escrito(t, l)]).flatMap((x) =>
        enFrases(x, (c) => deDatos.has(c), plano(crudo)),
      );
      if (l.ini < fuera.fin && suyas.every((x) => fuera.todo.includes(x))) continue;
      const escritas = l.huecos ? cifras(escrito(t, l)).cifras.length : 1;
      // una medida suelta que da un dato, sin nada escrito al lado
      apunta(f, l.ini, escritas ? suyas : suyas.filter((x) => !SOLO_MEDIDA.test(x)));
      if (l.ini >= fuera.fin && ejecutada) fuera = { fin: l.fin, todo: suyas.join('\n') };
    }
  }
  // el sitio de un rótulo es el del trozo más largo que no lleva cifras
  const escenas = lee('escenas.js');
  for (const x of rotulos) {
    const [fijo] = x.split(/[\d.,]+/).sort((a, b) => b.length - a.length);
    const sitio = [fijo, fijo.trim()].map((y) => escenas.indexOf(y)).find((i) => i >= 0) ?? 0;
    apunta(
      'escenas.js',
      sitio,
      enFrases(x).filter((f) => !SOLO_MEDIDA.test(f)),
    );
  }
  // un pedazo de otra frase no se cuenta aparte, pero «41 de 192» no es un pedazo de «141 de 192»
  const todas = [...vistas.values()];
  const junto = todas.map((v) => v.frase).join('\n');
  const veces = (x) => {
    const trozos = junto.split(x);
    return trozos.filter(
      (t, i) => i && !(/[\p{L}\d]$/u.test(trozos[i - 1]) || /^[\p{L}\d]/u.test(t)),
    ).length;
  };
  return todas.filter((v) => veces(v.frase) < 2);
}

// ---------- el registro ----------
const REGISTRO = path.join(RAIZ, 'pruebas/frases');
/**
 * Lo apuntado en pruebas/frases/*.mjs. Cada fichero exporta una lista de
 *   ['Frase con # en cada cifra.', [lo que sale de las medidas, …], 'motivo']
 * Lo que sale puede ser un número, un texto (una hora) o null si no hay con qué comprobarlo: ahí el
 * motivo es obligatorio, y también si la frase lleva un hueco que se rellena en marcha. Si dos
 * frases solo se diferencian en las cifras, van dos veces, en el orden en que salen en la página. Una
 * cifra que sabemos que no cuadra se apunta como noCuadra(lo que pone, lo que sale) y con su motivo: cuando se corrija en la página, la
 * prueba pide que se quite, y si cambia a otra que tampoco cuadra, lo dice.
 */
export async function registro() {
  const sal = [];
  for (const f of fs.readdirSync(REGISTRO).sort()) {
    const { default: lista } = await import(pathToFileURL(path.join(REGISTRO, f)));
    for (const [patron, salen, motivo] of lista ?? [])
      sal.push({ patron, salen, motivo, fichero: `pruebas/frases/${f}` });
  }
  return sal;
}

const EPSILON = 1e-9;
const corto = (x) => {
  // las cuentas dan NaN si una lista y el total que lleva apuntado su fichero no concuerdan
  if (Number.isNaN(x)) return 'otra cosa: las medidas no concuerdan entre ellas';
  return typeof x === 'number' ? enEs(+x.toPrecision(6)) : x;
};
/**
 * Si lo que pone una frase es lo que sale de las medidas, con las cifras que enseña. Si está copiada
 * de la página porque no hay con qué contarla, «más de 60» es un 60.
 */
export function cuadra({ pone, valor, paso, vaga, modo = '' }, sale, copiada = false) {
  if (sale === null) return true;
  if (typeof sale === 'string') return pone === sale;
  if (typeof sale !== 'number' || Number.isNaN(sale)) return false;
  if (vaga) return sale / valor >= 2 && sale / valor < 1000;
  if (copiada && /^(?:más |menos |casi)/i.test(modo) && sale === valor) return true;
  if (/^más /i.test(modo)) return sale > valor && sale <= 1.5 * valor;
  if (/^al menos/i.test(modo)) return sale >= valor && sale <= 1.5 * valor;
  if (/^menos /i.test(modo)) return sale < valor && sale >= valor / 2;
  if (/^casi/i.test(modo)) return sale < valor && sale >= 0.9 * valor;
  let margen = paso / 2;
  // «unas 83.000» dice que los últimos ceros no cuentan
  if (modo) margen = Math.max(margen, 10 ** (String(valor).match(/0*$/)[0].length || 0) / 2);
  if (modo) margen = Math.max(margen, 0.05 * valor);
  return Math.abs(valor - sale) <= margen + EPSILON * Math.max(1, Math.abs(sale));
}

const conHueco = (x) => /\$\{/.test(x.replace(NOMBRES, ''));
/** Compara las frases con el registro: { nuevas, sobran, mal, pendientes }. «mal» lleva por qué. */
export function compara(frases, registro) {
  const porPatron = Map.groupBy(registro, (r) => r.patron);
  const usadas = new Set();
  const iguales = Map.groupBy(frases, (f) => f.patron);
  const nuevas = [];
  const mal = [];
  const pendientes = [];
  for (const f of frases) {
    let suyas = porPatron.get(f.patron);
    // Si solo se diferencian en la cifra y hay una entrada por frase, van en el orden de la página,
    // y a cada una le toca la suya: así se ve si se han cambiado las cifras entre ellas
    const hermanas = iguales.get(f.patron);
    if (suyas?.length === hermanas.length && suyas.every((r) => r.fichero === suyas[0].fichero))
      suyas = [suyas[hermanas.indexOf(f)]];
    if (!suyas) {
      nuevas.push(f);
      continue;
    }
    const pegas = suyas.map((r) => {
      if (r.salen.length !== f.cifras.length)
        return [`lleva ${f.cifras.length} cifras y ${r.fichero} da ${r.salen.length}`];
      if ((r.salen.includes(null) || conHueco(f.frase)) && !r.motivo)
        return [`falta el motivo en ${r.fichero}`];
      return f.cifras.flatMap((c, i) => {
        const sale = r.salen[i];
        if (sale?.noCuadra === undefined)
          return cuadra(c, sale, !!r.motivo)
            ? []
            : [`pone «${c.pone}» y de los datos sale ${corto(sale)}`];
        if (!r.motivo) return [`falta el motivo en ${r.fichero}`];
        if (cuadra(c, sale.noCuadra)) return [`«${c.pone}» ya cuadra: quita noCuadra`];
        return c.valor === sale.pone
          ? []
          : [
              `pone «${c.pone}», y no ${corto(sale.pone)}; de los datos sale ${corto(sale.noCuadra)}`,
            ];
      });
    });
    const buenas = suyas.filter((_, i) => !pegas[i].length);
    for (const r of buenas) usadas.add(r);
    const sabida = buenas.find((r) => r.salen.some((x) => x?.noCuadra !== undefined));
    if (sabida) pendientes.push({ ...f, registro: sabida });
    if (!buenas.length) {
      const mejor = pegas.reduce((a, b) => (b.length < a.length ? b : a));
      mal.push({ ...f, pegas: mejor, registro: suyas[pegas.indexOf(mejor)] });
      for (const r of suyas) usadas.add(r);
    }
  }
  return { nuevas, mal, pendientes, sobran: registro.filter((r) => !usadas.has(r)) };
}

const donde = (f) => `web/${f.fichero}:${f.linea}`;
/** Lo que hay que arreglar, para leerlo. */
export function cuenta({ nuevas, sobran, mal }) {
  const sal = [];
  const comillas = (x) => `'${x.replace(/[\\']/g, '\\$&')}'`;
  if (mal.length) sal.push('NO CUADRAN');
  for (const f of mal) sal.push(`  ${donde(f)} «${f.frase}»`, ...f.pegas.map((p) => `    ${p}`));
  if (nuevas.length)
    sal.push(
      'NUEVAS: pega cada una en su fichero de pruebas/frases/ y cambia undefined por su cuenta',
    );
  for (const f of nuevas) {
    const huecos = f.cifras.map((c) => `undefined /* ${c.pone} */`).join(', ');
    const motivo = conHueco(f.frase) ? ", 'motivo'" : '';
    sal.push(`  // ${donde(f)}`, `  [${comillas(f.patron)}, [${huecos}]${motivo}],`);
    const parecida = sobran
      .map((r) => [parecido(r.patron, f.patron), r])
      .reduce((a, b) => (b[0] > a[0] ? b : a), [0.5]);
    if (parecida[1]) sal.push(`  // antes, en ${parecida[1].fichero}: ${parecida[1].patron}`);
  }
  if (sobran.length) sal.push('SOBRAN: ya no están en la página, o no con esas cifras');
  for (const r of sobran) sal.push(`  ${r.fichero} ${comillas(r.patron)}`);
  return sal.join('\n');
}

/** Las que se sabe que no cuadran, con su motivo: están apuntadas con noCuadra. */
export const cuentaPendientes = (pendientes) =>
  pendientes
    .map(({ registro: r, ...f }) => {
      const sale = r.salen.flatMap((x) => (x?.noCuadra === undefined ? [] : [corto(x.noCuadra)]));
      return `  ${donde(f)} «${f.frase}»\n    de los datos sale ${sale.join(' y ')}: ${r.motivo}`;
    })
    .join('\n');

/** De 0 a 1, cuántas palabras comparten dos frases. */
function parecido(a, b) {
  const [x, y] = [a, b].map((t) => new Set(t.toLowerCase().match(/[\p{L}\d#]+/gu)));
  return x && y ? (2 * x.intersection(y).size) / (x.size + y.size) : 0;
}

/** Cambia en el registro las frases que solo han cambiado de palabras. Devuelve cuántas. */
function renombra({ nuevas, sobran }) {
  let n = 0;
  const quedan = new Set(sobran);
  for (const f of nuevas) {
    const [mejor] = [...quedan]
      .filter((r) => r.salen.length === f.cifras.length)
      .filter((r) => f.cifras.every((c, i) => cuadra(c, r.salen[i])))
      .map((r) => ({ r, cuanto: parecido(r.patron, f.patron) }))
      .filter((x) => x.cuanto > 0.6)
      .sort((a, b) => b.cuanto - a.cuanto);
    if (!mejor) continue;
    const { fichero, patron } = mejor.r;
    const t = fs.readFileSync(path.join(RAIZ, fichero), 'utf8');
    const escribe = (x) => [`'${x.replace(/[\\']/g, '\\$&')}'`, `"${x.replace(/[\\"]/g, '\\$&')}"`];
    const [i] = escribe(patron).flatMap((x, k) => (t.split(x).length === 2 ? [k] : []));
    if (i === undefined) continue;
    fs.writeFileSync(
      path.join(RAIZ, fichero),
      t.replace(escribe(patron)[i], () => escribe(f.patron)[i]),
    );
    console.log(`${fichero}\n  - ${patron}\n  + ${f.patron}`);
    quedan.delete(mejor.r);
    n++;
  }
  return n;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const son = frases();
  if (process.argv.includes('--todas')) for (const f of son) console.log(`${donde(f)}\t${f.frase}`);
  else {
    const falta = compara(son, await registro());
    if (process.argv.includes('--cambia'))
      console.log(
        `${renombra(falta)} frases cambiadas en el registro. Mira lo que queda sin --cambia.`,
      );
    else {
      console.log(
        cuenta(falta) || `Las ${son.length} frases con cifras están apuntadas y cuadran.`,
      );
      if (falta.pendientes.length)
        console.log(`Menos estas, y se sabe:\n${cuentaPendientes(falta.pendientes)}`);
      process.exitCode = +!!(falta.nuevas.length + falta.sobran.length + falta.mal.length);
    }
  }
}
