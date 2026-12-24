#!/usr/bin/env node
// Escribe la tabla de los dos README y las cifras de QUE-DEMUESTRA.md desde los datos, entre marcas como
// <!--tabla--> y <!--/tabla-->, y comprueba que las cifras sueltas del texto son las de los datos.
// Con --mira no escribe: falla si algo no está al día.
import fs from 'node:fs';
import { constante, datos, partidas, repetidas, ruta, texto } from '../pruebas/comun.mjs';

const mira = process.argv.includes('--mira');
const [cuerpo, dibujo, caza] = ['cuerpo', 'dibujo', 'decide'].map((pieza) => datos(pieza));
const { examen: letras } = datos('entrenamiento', 'web/datos-crece.js');
const json = (f) => JSON.parse(texto(f));

const num = (x, idioma) =>
  x.toLocaleString(idioma, { useGrouping: 'always', maximumFractionDigits: 2 });
const porCien = (x) => Math.round(100 * x);
/** «a, b y c» */
const enumera = (lista, y) =>
  lista.length > 1 ? `${lista.slice(0, -1).join(', ')} ${y} ${lista.at(-1)}` : `${lista[0]}`;
const tabla = (cabecera, filas) =>
  [cabecera, cabecera.map(() => '---'), ...filas].map((f) => `| ${f.join(' | ')} |`).join('\n');

// ---------- La que escribe ----------
const REDES_LETRAS = ['', 'Con memoria larga, sin averías: ', 'Sin averías ni memoria larga: '];
const filaLetras = (empieza) => letras.filas.find((f) => f.que.startsWith(empieza));
const formas = constante('web/red.js', 'RED').usadas.length; // las que practicó
const herida = porCien(letras.filas[1].valor);
const [alos100, sinRomper, sinNada] = REDES_LETRAS.map((red) =>
  porCien(filaLetras(`${red}100 pasos después`).valor),
);
const alFinal = REDES_LETRAS.map((red) => filaLetras(`${red}1.900 pasos después`));
const coincideAlFinal = porCien(alFinal[0].valor);

// ---------- La que anda ----------
const anda = cuerpo.examen.filas[0];
const MARCHAS = 'cuerpo/entrenamiento/controles/marcha-18/medidas';
const marcha = json(`${MARCHAS}/erguida.json`).sorteados_5.media;
const marchaConAzar = json(`${MARCHAS}/relevo-con-azar.json`).sorteados_5.media;
const andaRepetida = fs
  .readdirSync(ruta('resultados/desde-cero'))
  .filter((d) => d.startsWith('anda-'))
  .sort()
  .map((d) => json(`resultados/desde-cero/${d}/examen.json`).sorteados_5.media);

// ---------- La que dibuja ----------
const aMedias = dibujo.examen.filas[2].valor;
const { rival } = dibujo.examen;
const [notas, revisa] = dibujo.decisiones;
const entrenador = dibujo.decisiones.find((d) => d.decision.startsWith('Un programa de entrenamiento propio'));
const aCiegas = texto('resultados/a-ciegas/resultado/resultado.txt')
  .match(/todos: parejas \{'nueva': (\d+), .* flojos (\d+)% -> (\d+)%/)
  .slice(1);

// ---------- La que caza ----------
const [imagina] = caza.decisiones;
const caso = (red, futuros) =>
  caza.cuadro.casos.find((c) => c.red === red && c.futuros === futuros && !c.paso);
const regla = caso('regla a mano', 0);
const conRed = caso('entrenada', 1200);
// La red y la regla con el trato de los otros: unPaso valora de golpe las jugadas de las tres sin mirar más allá
const rivales = partidas('resultados/rivales');
const unPaso = rivales['uno:pesos.bin'];
const reglaAfinada = rivales['mano:1200:1:.6:5'];
const ganan = (clase) => repetidas(clase).map((x) => x.con.gana);

/** La tabla de los README: qué hace cada una, cuánto acierta y con qué se compara. */
const portada = {
  es: tabla(
    ['', 'Qué hace', 'Tamaño y entrenamiento', 'En el examen', 'Con qué se compara'],
    [
      [
        '[Escribe](entrenamiento/FICHA.md)',
        'De una célula hace crecer una letra, y la recompone en parte si se rompe',
        `8.320 números y 128 por forma (${formas} formas), 30.000 vueltas`,
        `una herida la deja en un ${herida} % de su letra; 100 pasos después, un ${alos100} %; a los 1.900, un ${coincideAlFinal} %`,
        `entrenada sin romperle letras: ${sinRomper} % a los 100 pasos`,
      ],
      [
        '[Anda](cuerpo/FICHA.md)',
        'Un cuerpo que aprende a andar y se vuelve a montar',
        `8.690 números, ${cuerpo.coste.minutos} minutos`,
        `va a ${num(anda.valor, 'es')} m/s si se le pide 1 (${anda.casos} cuerpos)`,
        `una regla escrita a mano, con reloj común: ${num(marchaConAzar, 'es')} m/s. Gana la regla`,
      ],
      [
        '[Dibuja](dibujo/FICHA.md)',
        'Termina de cientos de maneras lo que empiezas',
        `4.427.020 números, ${dibujo.coste.minutos} minutos`,
        `con medio dibujo acierta el ${num(aMedias, 'es')} % entre 256 cosas (${num(dibujo.examen.casos, 'es')} dibujos)`,
        `buscar los más parecidos entre un millón guardados: ${num(rival.filas[2].rival, 'es')} % (${num(rival.casos, 'es')} dibujos)`,
      ],
      [
        '[Caza](decide/FICHA.md)',
        'Tres cuerpos a la mitad de velocidad que su presa la rodean',
        `48.800 números, ${caza.coste.minutos} minutos`,
        `${imagina.con} de ${imagina.casos} contra una presa perfecta`,
        `una buena regla escrita a mano: ${regla.gana}`,
      ],
    ],
  ),
  en: tabla(
    ['', 'What it does', 'Size and training', 'In the exam', 'Compared with'],
    [
      [
        '[Writes](docs/en/MODEL-CARDS.md#the-writer)',
        'Grows a letter from a single cell, and partly heals it when broken',
        `8,320 parameters plus 128 per shape (${formas} shapes), 30,000 steps`,
        `a wound leaves ${herida}% of its letter; 100 steps later, ${alos100}%; after 1,900, ${coincideAlFinal}%`,
        `trained without breaking its letters: ${sinRomper}% after 100 steps`,
      ],
      [
        '[Walks](docs/en/MODEL-CARDS.md#the-walker)',
        'A body that learns to walk and puts itself back together',
        `8,690 parameters, ${cuerpo.coste.minutos} minutes`,
        `${num(anda.valor, 'en')} m/s when asked for 1 (${anda.casos} bodies)`,
        `a hand-written rule with a shared clock: ${num(marchaConAzar, 'en')} m/s. The rule wins`,
      ],
      [
        '[Draws](docs/en/MODEL-CARDS.md#the-drawer)',
        'Finishes what you start drawing, hundreds of ways at once',
        `4,427,020 parameters, ${dibujo.coste.minutos} minutes`,
        `from half a drawing it names ${num(aMedias, 'en')}% among 256 things (${num(dibujo.examen.casos, 'en')} drawings)`,
        `looking up the closest among a stored million: ${num(rival.filas[2].rival, 'en')}% (${num(rival.casos, 'en')} drawings)`,
      ],
      [
        '[Hunts](docs/en/MODEL-CARDS.md#the-hunter)',
        'Three bodies at half the speed of their prey surround it',
        `48,800 parameters, ${caza.coste.minutos} minutes`,
        `${imagina.con} of ${imagina.casos} against a perfect prey`,
        `a good hand-written rule: ${regla.gana}`,
      ],
    ],
  ),
};

/** Quién decide y cuánto gana, sobre las mismas partidas: [en español, en inglés, resultado]. */
const QUIEN = [
  ['Nadie: van derechas a por ella', 'Nobody: they run straight at it', caso(null, 0)],
  [
    'La red, sin imaginar y cada cuerpo por su cuenta',
    'The network, no search, each body on its own',
    caso('entrenada', 0),
  ],
  [
    '1.200 futuros a ciegas, sin red ni regla',
    '1,200 blind futures, no network and no rule',
    caso(null, 1200),
  ],
  [
    '1.200 futuros con una regla parecida, escrita a mano',
    '1,200 futures with a similar hand-written rule',
    caso('regla a mano', 1200),
  ],
  [
    'Lo mismo, con la regla afinada y diciendo también qué jugadas mirar primero',
    'The same, with the rule tuned and also saying which moves to look at first',
    reglaAfinada,
  ],
  [
    'La red mirando un solo paso, las tres a la vez',
    'The network looking a single step ahead, all three at once',
    unPaso,
  ],
  [
    'Una regla escrita a mano, mirando también un solo paso',
    'A hand-written rule, also looking a single step ahead',
    regla,
  ],
  [
    '**1.200 futuros con la red entrenada**',
    '**1,200 futures with the trained network**',
    conRed,
  ],
];
const segundos = (c, idioma) =>
  c.segundos ? `${num(Math.round(10 * c.segundos) / 10, idioma)} s` : '';
const cuadro = {
  es: tabla(
    ['Quién decide', 'Gana, de 480', 'Tarda de media, si gana'],
    QUIEN.map(([es, , c]) => [es, c.gana, segundos(c, 'es')]),
  ),
  en: tabla(
    ['Who decides', 'Wins, out of 480', 'Average time, when it wins'],
    QUIEN.map(([, en, c]) => [en, c.gana, segundos(c, 'en')]),
  ),
};

// La que caza, entrenada otra vez desde cero con el dato del terreno y sin él
const conTerreno = [conRed.gana, ...ganan('con')];
const sinTerreno = ganan('sin');
const terreno = {
  es: `Las que reciben el dato ganan ${enumera(conTerreno, 'y')} partidas de 480; las que no, ${enumera(sinTerreno, 'y')}.`,
  en: `The networks that get the fact win ${enumera(conTerreno, 'and')} games out of 480; the ones that do not, ${enumera(sinTerreno, 'and')}.`,
};

// La que anda, entera otra vez desde cero
const veces = {
  es: ['', 'una vez', 'dos veces', 'tres veces', 'cuatro veces'][andaRepetida.length],
  en: ['', 'once more', 'twice more', 'three more times', 'four more times'][andaRepetida.length],
};
const tiradas = {
  es: ['', '', 'dos', 'tres', 'cuatro', 'cinco'][andaRepetida.length + 1],
  en: ['', '', 'two', 'three', 'four', 'five'][andaRepetida.length + 1],
};
const van = (idioma, y) => enumera(andaRepetida.map((x) => num(x, idioma)), y);
const repite = {
  es: `Y la de la página es una buena tirada, la mejor de ${tiradas.es}: entrenada ${veces.es} más desde cero, va a ${van('es', 'y')}.`,
  en: `And the one on the page is a good run, the best of ${tiradas.en}: trained ${veces.en} from scratch, it goes at ${van('en', 'and')}.`,
};

/** Las cifras que el texto de QUE-DEMUESTRA.md dice a mano: tienen que estar. */
const sueltas = (idioma) => [
  herida, alos100, sinRomper, sinNada, coincideAlFinal,
  ...alFinal.map((f) => porCien(f.seLee / f.casos)),
  num(marcha, idioma), num(anda.valor, idioma), num(marchaConAzar, idioma),
  num(Math.round((10 * entrenador.con) / entrenador.sin) / 10, idioma),
  notas.con, num(notas.sin, idioma), Math.round(revisa.con), Math.round(revisa.sin), ...aCiegas,
  imagina.con, imagina.sin, caza.examen.en_la_pagina.imaginando, unPaso.gana,
  regla.gana, caza.cuadro.de - regla.gana, num(regla.segundos, idioma),
];

const DOCUMENTOS = [
  ['README.md', 'es'],
  ['README.en.md', 'en'],
  ['docs/QUE-DEMUESTRA.md', 'es', sueltas],
  ['docs/en/WHAT-IT-SHOWS.md', 'en', sueltas],
  ['docs/INGENIERIA.md', 'es'],
  ['docs/en/ENGINEERING.md', 'en'],
  ['decide/FICHA.md', 'es'],
  ['docs/en/MODEL-CARDS.md', 'en'],
];
const pon = (t, marca, contenido) =>
  t.replace(
    new RegExp(`<!--${marca}-->[\\s\\S]*?<!--/${marca}-->`, 'g'),
    () => `<!--${marca}-->${contenido}<!--/${marca}-->`,
  );

let mal = 0;
const falla = (que) => {
  mal++;
  console.error(que);
};
for (const [fichero, idioma, cifras = () => []] of DOCUMENTOS) {
  const antes = fs.readFileSync(ruta(fichero), 'utf8');
  let t = pon(antes, 'tabla', `\n${portada[idioma]}\n`);
  t = pon(t, 'cuadro', `\n${cuadro[idioma]}\n`);
  t = pon(t, 'terreno', terreno[idioma]);
  t = pon(t, 'anda', repite[idioma]);
  if (!mira) fs.writeFileSync(ruta(fichero), t);
  else if (t !== antes) falla(`${fichero} no está al día: node herramientas/portada.mjs`);
  for (const c of cifras(idioma))
    if (!new RegExp(`\\b${c}\\b`).test(t))
      falla(`${fichero} no dice ${c}, y es la cifra de los datos`);
}
process.exit(mal ? 1 : 0);
