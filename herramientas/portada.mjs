#!/usr/bin/env node
// Escribe la tabla de los dos README y las cifras de QUE-DEMUESTRA.md desde los datos, entre marcas
// como
// <!--tabla--> y <!--/tabla-->, y comprueba que las cifras sueltas del texto son las de los datos.
// Con --mira no escribe: falla si algo no está al día.
import fs from 'node:fs';
import {
  cazaGrande,
  constante,
  datos,
  GRANDE,
  partidas,
  repetidas,
  ruta,
  texto,
} from '../pruebas/comun.mjs';

const mira = process.argv.includes('--mira');
const [cuerpo, dibujo, caza] = ['cuerpo', 'dibujo', 'decide'].map((pieza) => datos(pieza));
const letras = datos('entrenamiento', 'web/datos-crece.js');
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
// la de la página, la misma sin dormirse, y la que solo practicó crecer, durmiéndose y sin dormirse
const [escribe, sinDormirse, soloCrecer] = letras.cuatro;
const [ensayoNada, ensayoMemoria, ensayoTodo] = letras.tercera.filas; // hasta la vuelta 30.000
const formas = constante('web/red.js', 'RED').usadas.length; // las que practicó
const herida = porCien(escribe.recienHerida);
const alos100 = porCien(escribe.parecido200);
const alFinal = porCien(escribe.parecido2000);
const vueltas = Math.max(...constante('web/hitos.js', 'HITOS').map((h) => h.v));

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

// cuántas veces se ha entrenado, con la de la página
const tiradas = {
  es: ['', '', 'dos', 'tres', 'cuatro', 'cinco'][andaRepetida.length + 1],
  en: ['', '', 'two', 'three', 'four', 'five'][andaRepetida.length + 1],
};
const lasOtras = [Math.min(...andaRepetida), Math.max(...andaRepetida)];

// ---------- La que dibuja ----------
// revisores que dicen qué ven, sin saber de quién es
const nombran = json('resultados/primer-intento/nombres-a-ciegas/cuenta.json');
const [aUno, a48] = ['un intento', 'entre 48'].map((k) => {
  const { nueva, google } = nombran[k].quienes;
  const [, desde, hasta] = nombran[k].diferencias['nueva menos google'];
  const empate = desde <= 0 && hasta >= 0;
  return { nuestra: nueva.reconocen, suya: google.reconocen, casos: nueva.dibujos, empate };
});
if (!aUno.empate || a48.empate)
  throw new Error('ya no empatan con un intento, o ya no gana con 48');
const [notas, revisa] = dibujo.decisiones;
const entrenador = dibujo.decisiones.find((d) =>
  d.decision.startsWith('Un programa de entrenamiento propio'),
);
const aCiegas = texto('resultados/a-ciegas/resultado/resultado.txt')
  .match(/todos: parejas \{'nueva': (\d+), .* flojos (\d+)% -> (\d+)%/)
  .slice(1);

// ---------- La que caza ----------
const [imagina] = caza.decisiones;
const caso = (red, futuros) =>
  caza.cuadro.casos.find((c) => c.red === red && c.futuros === futuros && !c.paso);
const regla = caso('regla a mano', 0);
const conRed = caso('entrenada', 1200);
// La red y la regla con el trato de los otros: unPaso valora de golpe las jugadas de las tres sin
// mirar más allá
const rivales = partidas('resultados/rivales');
const unPaso = rivales['uno:pesos.bin'];
const reglaAfinada = rivales['mano:1200:1:.6:5'];
// La que mira además qué contestará la presa, con el mejor de sus cuatro ajustes
const mejorRegla = Math.max(
  ...Object.entries(partidas('resultados/rivales/mira'))
    .filter(([k]) => k.startsWith('mira:'))
    .map(([, r]) => r.gana),
);
const ganan = (clase) => repetidas(clase).map((x) => x.con.gana);

// La otra red, en el mundo que no podemos resolver
const grande = cazaGrande('x');
const [redGrande, reglaGrande] = [grande[GRANDE.red], grande[GRANDE.regla]];

/** La tabla de los README: qué hace cada una, cuánto acierta y con qué se compara. */
const portada = {
  es: tabla(
    ['', 'Qué hace', 'Tamaño y entrenamiento', 'En el examen', 'Con qué se compara'],
    [
      [
        '[Escribe](entrenamiento/FICHA.md)',
        'De una célula hace crecer una letra, y la recompone en parte si se rompe',
        `8.320 números y 128 por forma (${formas} formas), ${num(vueltas, 'es')} vueltas`,
        `una herida la deja en un ${herida} % de su letra; 100 pasos después, un ${alos100} %, y a los 1.900, un ${alFinal} %, por una regla escrita a mano que la duerme`,
        `a los 100 pasos, si solo practicó crecer, un ${porCien(soloCrecer.parecido200)} %; a los 1.900, sin esa regla, un ${porCien(sinDormirse.parecido2000)} %`,
      ],
      [
        '[Anda](cuerpo/FICHA.md)',
        'Un cuerpo que aprende a andar y se vuelve a montar',
        `8.690 números, ${cuerpo.coste.minutos} minutos`,
        `va a ${num(anda.valor, 'es')} m/s si se le pide 1 (${anda.casos} cuerpos). Es la mejor de ${tiradas.es}: las otras, de ${num(lasOtras[0], 'es')} a ${num(lasOtras[1], 'es')}`,
        `una regla escrita a mano, con reloj común: ${num(marchaConAzar, 'es')} m/s. Gana la regla`,
      ],
      [
        '[Dibuja](dibujo/FICHA.md)',
        'Termina de cientos de maneras lo que empiezas',
        `4.427.020 números, ${dibujo.coste.minutos} minutos`,
        `hace 48 y enseña uno: revisores de IA que solo dicen qué ven reconocen el ${num(a48.nuestra, 'es')} % (${a48.casos} comienzos de personas)`,
        `sketch-rnn, de Google, también con 48: ${num(a48.suya, 'es')} %. Con un solo intento, y ${num(aUno.casos, 'es')} comienzos, empatan: ${num(aUno.nuestra, 'es')} % y ${num(aUno.suya, 'es')} %`,
      ],
      [
        '[Caza](decide/FICHA.md)',
        'Tres cuerpos a la mitad de velocidad que su presa la rodean',
        `48.800 números, ${caza.coste.minutos} minutos`,
        `${imagina.con} de ${imagina.casos} contra una presa perfecta. Otra red, en un mundo que no podemos resolver, ${redGrande.gana} de ${redGrande.de}`,
        `una buena regla escrita a mano, ${regla.gana}; otra más lista, hasta ${mejorRegla}. En el otro mundo, la mejor que tenemos: ${reglaGrande.gana}`,
      ],
    ],
  ),
  en: tabla(
    ['', 'What it does', 'Size and training', 'In the exam', 'Compared with'],
    [
      [
        '[Writes](docs/en/MODEL-CARDS.md#the-writer)',
        'Grows a letter from a single cell, and partly heals it when broken',
        `8,320 parameters plus 128 per shape (${formas} shapes), ${num(vueltas, 'en')} steps`,
        `a wound leaves ${herida}% of its letter; 100 steps later, ${alos100}%, and after 1,900, ${alFinal}%, thanks to a hand-written rule that puts it to sleep`,
        `after 100 steps, if it only practised growing, ${porCien(soloCrecer.parecido200)}%; after 1,900, without that rule, ${porCien(sinDormirse.parecido2000)}%`,
      ],
      [
        '[Walks](docs/en/MODEL-CARDS.md#the-walker)',
        'A body that learns to walk and puts itself back together',
        `8,690 parameters, ${cuerpo.coste.minutos} minutes`,
        `${num(anda.valor, 'en')} m/s when asked for 1 (${anda.casos} bodies). It is the best of ${tiradas.en} runs: the others, ${num(lasOtras[0], 'en')} to ${num(lasOtras[1], 'en')}`,
        `a hand-written rule with a shared clock: ${num(marchaConAzar, 'en')} m/s. The rule wins`,
      ],
      [
        '[Draws](docs/en/MODEL-CARDS.md#the-drawer)',
        'Finishes what you start drawing, hundreds of ways at once',
        `4,427,020 parameters, ${dibujo.coste.minutos} minutes`,
        `it makes 48 and shows one: AI reviewers who just say what they see recognise ${num(a48.nuestra, 'en')}% (${a48.casos} beginnings by people)`,
        `Google's sketch-rnn, also with 48: ${num(a48.suya, 'en')}%. With a single try, on ${num(aUno.casos, 'en')} beginnings, it is a tie: ${num(aUno.nuestra, 'en')}% and ${num(aUno.suya, 'en')}%`,
      ],
      [
        '[Hunts](docs/en/MODEL-CARDS.md#the-hunter)',
        'Three bodies at half the speed of their prey surround it',
        `48,800 parameters, ${caza.coste.minutos} minutes`,
        `${imagina.con} of ${imagina.casos} against a perfect prey. Another network, in a world we cannot solve, ${redGrande.gana} of ${redGrande.de}`,
        `a good hand-written rule, ${regla.gana}; a smarter one, up to ${mejorRegla}. In the other world, the best one we have: ${reglaGrande.gana}`,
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
  ['**1.200 futuros con la red entrenada**', '**1,200 futures with the trained network**', conRed],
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
const van = (idioma, y) =>
  enumera(
    andaRepetida.map((x) => num(x, idioma)),
    y,
  );
const repite = {
  es: `Y la de la página es una buena tirada, la mejor de ${tiradas.es}: entrenada ${veces.es} más desde cero, va a ${van('es', 'y')}.`,
  en: `And the one on the page is a good run, the best of ${tiradas.en}: trained ${veces.en} from scratch, it goes at ${van('en', 'and')}.`,
};

/** Las cifras que el texto de QUE-DEMUESTRA.md dice a mano: tienen que estar. */
const sueltas = (idioma) => [
  herida,
  alos100,
  alFinal,
  porCien(escribe.seLee / escribe.casos),
  porCien(sinDormirse.parecido2000),
  porCien(soloCrecer.parecido2000),
  ...[ensayoTodo, ensayoMemoria, ensayoNada].map((f) => porCien(f.parecido100)),
  num(marcha, idioma),
  num(anda.valor, idioma),
  num(marchaConAzar, idioma),
  num(Math.round((10 * entrenador.con) / entrenador.sin) / 10, idioma),
  notas.con,
  num(notas.sin, idioma),
  Math.round(revisa.con),
  Math.round(revisa.sin),
  ...aCiegas,
  imagina.con,
  imagina.sin,
  caza.examen.en_la_pagina.imaginando,
  unPaso.gana,
  regla.gana,
  caza.cuadro.de - regla.gana,
  num(regla.segundos, idioma),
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
  t = pon(t, 'grande-red', `${redGrande.gana} ${idioma === 'es' ? 'de' : 'of'} ${redGrande.de}`);
  t = pon(t, 'grande-regla', `${reglaGrande.gana}`);
  t = pon(t, 'anda', repite[idioma]);
  if (!mira) fs.writeFileSync(ruta(fichero), t);
  else if (t !== antes) falla(`${fichero} no está al día: node herramientas/portada.mjs`);
  for (const c of cifras(idioma))
    if (!new RegExp(`\\b${c}\\b`).test(t))
      falla(`${fichero} no dice ${c}, y es la cifra de los datos`);
}
process.exit(mal ? 1 : 0);
