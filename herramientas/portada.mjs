#!/usr/bin/env node
// Escribe las tablas de README.md y README.en.md desde los datos, entre las marcas <!--tabla--> y
// <!--cuadro-->, y comprueba que las cifras sueltas del texto son las de los datos.
import fs from 'node:fs';
import { constante, datos, partidas, repetidas, ruta, texto } from '../pruebas/comun.mjs';

const mira = process.argv.includes('--mira');
const [cuerpo, dibujo, decide] = ['cuerpo', 'dibujo', 'decide'].map((p) => datos(p));
const formas = constante('web/red.js', 'RED').usadas.length; // las que practicó: las demás se quedaron fuera
const num = (x, i) => x.toLocaleString(i, { useGrouping: 'always', maximumFractionDigits: 2 });
const [imagina] = decide.decisiones;
const medio = dibujo.examen.filas[2].valor;
const anda = cuerpo.examen.filas[0];
const [memoria, revisa] = dibujo.decisiones;
const propio = dibujo.decisiones.find((d) => d.decision.startsWith('Un programa de entrenamiento propio'));
const aCiegas = texto('resultados/a-ciegas/resultado/resultado.txt').match(/todos: parejas \{'nueva': (\d+), .* flojos (\d+)% -> (\d+)%/).slice(1);
const { examen: vista } = datos('entrenamiento', 'web/datos-crece.js');
const [alos100, letras] = ['100', '1.900'].map((n) => vista.filas.find((f) => f.que === `${n} pasos después de la herida`));
const pct = (f) => Math.round(100 * f.valor);

const filas = {
  'README.md': ['es', [
    ['[Escribe](entrenamiento/FICHA.md)', 'De una célula hace crecer una letra, y la recompone en parte si se rompe', `8.320 números y 128 por forma (${formas} formas)`, '30.000 vueltas', `recién arrancado un trozo coincide en un ${pct(vista.filas[1])} % con la letra que toca; 100 pasos después, en un ${pct(alos100)} %; a los 1.900, en un ${pct(letras)} % (${num(letras.casos, 'es')} heridas)`],
    ['[Anda](cuerpo/FICHA.md)', 'Un cuerpo que aprende a andar y se vuelve a montar', '8.690 números', `${cuerpo.coste.minutos} minutos`, `va a ${num(anda.valor, 'es')} m/s si se le pide 1 (${anda.casos} cuerpos)`],
    ['[Dibuja](dibujo/FICHA.md)', 'Termina de cientos de maneras lo que empiezas', '4.427.020 números', `${dibujo.coste.minutos} minutos`, `con medio dibujo acierta el ${num(medio, 'es')} % entre 256 cosas (${num(dibujo.examen.casos, 'es')} dibujos)`],
    ['[Caza](decide/FICHA.md)', 'Tres cuerpos a la mitad de velocidad que su presa la rodean', '48.800 números', `${decide.coste.minutos} minutos`, `${imagina.con} de ${imagina.casos} contra una presa perfecta`],
  ]],
  'README.en.md': ['en', [
    ['[Writes](docs/en/MODEL-CARDS.md#the-writer)', 'Grows a letter from a single cell, and partly heals it when broken', `8,320 parameters plus 128 per shape (${formas} shapes)`, '30,000 steps', `${pct(vista.filas[1])}% match with the target letter just after losing a piece; ${pct(alos100)}% 100 steps later; ${pct(letras)}% after 1,900 (${num(letras.casos, 'en')} wounds)`],
    ['[Walks](docs/en/MODEL-CARDS.md#the-walker)', 'A body that learns to walk and puts itself back together', '8,690 parameters', `${cuerpo.coste.minutos} min`, `${num(anda.valor, 'en')} m/s when asked for 1 (${anda.casos} bodies)`],
    ['[Draws](docs/en/MODEL-CARDS.md#the-drawer)', 'Finishes what you start drawing, hundreds of ways at once', '4,427,020 parameters', `${dibujo.coste.minutos} min`, `${num(medio, 'en')}% top-1 over 256 classes from half a drawing (${num(dibujo.examen.casos, 'en')} drawings)`],
    ['[Hunts](docs/en/MODEL-CARDS.md#the-hunter)', 'Three bodies at half the speed of their prey surround it', '48,800 parameters', `${decide.coste.minutos} min`, `${imagina.con} of ${imagina.casos} against a perfect prey`],
  ]],
};
const cabecera = {
  es: '| | Qué hace | Tamaño | Entrenamiento | Examen |\n|---|---|---|---|---|',
  en: '| | What it does | Size | Training | Exam |\n|---|---|---|---|---|',
};
// Quién decide y cuánto gana, sobre las mismas partidas
const caso = (red, futuros) => decide.cuadro.casos.find((c) => c.red === red && c.futuros === futuros && !c.paso);
const mano = { ...caso('regla a mano', 0), de: decide.cuadro.de };
// La misma red, valorando de golpe todas las jugadas de las tres y sin mirar más allá: el trato que recibe la regla a mano
const rivales = partidas('resultados/rivales');
const unPaso = rivales['uno:pesos.bin'];
const quien = [
  ['Nadie: van derechas a por ella', 'Nobody: they run straight at it', caso(null, 0)],
  ['La red, sin imaginar y cada cuerpo por su cuenta', 'The network, no search, each body on its own', caso('entrenada', 0)],
  ['1.200 futuros a ciegas, sin red ni regla', '1,200 blind futures, no network and no rule', caso(null, 1200)],
  ['1.200 futuros con una regla parecida, escrita a mano', '1,200 futures with a similar hand-written rule', caso('regla a mano', 1200)],
  ['Lo mismo, con la regla afinada y diciendo también qué jugadas mirar primero', 'The same, with the rule tuned and also saying which moves to look at first', rivales['mano:1200:1:.6:5']],
  ['La red, sin imaginar y las tres a la vez', 'The network, no search, all three at once', unPaso],
  ['Una regla escrita a mano, sin imaginar', 'A hand-written rule, no search', mano],
  ['**1.200 futuros con la red entrenada**', '**1,200 futures with the trained network**', caso('entrenada', 1200)],
];
const cuadro = (i) => [
  i === 'es' ? '| Quién decide | Gana, de 480 | Tarda de media, si gana |' : '| Who decides | Wins, out of 480 | Average time, when it wins |', '|---|---|---|',
  ...quien.map(([es, en, c]) => `| ${i === 'es' ? es : en} | ${c.gana} | ${c.segundos ? `${num(Math.round(10 * c.segundos) / 10, i)} s` : ''} |`)].join('\n');
// La que caza entrenada otra vez desde cero, con el dato del terreno y sin él
const [conTerreno, sinTerreno] = ['con', 'sin'].map((c) => repetidas(c).map((x) => x.con.gana));
const junta = (l, y) => (l.length > 1 ? `${l.slice(0, -1).join(', ')} ${y} ${l.at(-1)}` : `${l[0]}`);
const deLaPagina = caso('entrenada', 1200).gana;
const terreno = {
  es: `Las que reciben el dato ganan ${junta([deLaPagina, ...conTerreno], 'y')} partidas de 480; las que no, ${junta(sinTerreno, 'y')}.`,
  en: `The networks that get the fact win ${junta([deLaPagina, ...conTerreno], 'and')} games out of 480; the ones that do not, ${junta(sinTerreno, 'and')}.`,
};
// La que anda, entera otra vez desde cero
const otras = fs.readdirSync(ruta('resultados/desde-cero')).filter((d) => d.startsWith('anda-')).sort()
  .map((d) => JSON.parse(fs.readFileSync(ruta('resultados/desde-cero', d, 'examen.json'), 'utf8')).sorteados_5.media);
const veces = { es: ['una vez', 'dos veces', 'tres veces', 'cuatro veces'], en: ['once more', 'twice more', 'three more times', 'four more times'] };
const cuantas = { es: ['dos', 'tres', 'cuatro', 'cinco'], en: ['two', 'three', 'four', 'five'] };
const andan = {
  es: `Y la de la página es una buena tirada, la mejor de ${cuantas.es[otras.length - 1]}: entrenada ${veces.es[otras.length - 1]} más desde cero, va a ${junta(otras.map((x) => num(x, 'es')), 'y')}.`,
  en: `And the one on the page is a good run, the best of ${cuantas.en[otras.length - 1]}: trained ${veces.en[otras.length - 1]} from scratch, it goes at ${junta(otras.map((x) => num(x, 'en')), 'and')}.`,
};
const ponTerreno = (s, i) => s.replace(/<!--anda-->[\s\S]*?<!--\/anda-->/g, `<!--anda-->${andan[i]}<!--/anda-->`).replace(/<!--terreno-->[\s\S]*?<!--\/terreno-->/g, `<!--terreno-->${terreno[i]}<!--/terreno-->`);
// Lo que coincide la letra 100 pasos después de arrancarle un trozo, y cuántas se reconocen a los 1.900: la red de la página, sin averías y sin averías ni memoria larga
const nombres = ['', 'Con memoria larga, sin averías: ', 'Sin averías ni memoria larga: '];
const curada = [...nombres.map((n) => vista.filas.find((f) => f.que === `${n}100 pasos después de la herida`).valor), ...nombres.map((n) => vista.filas.find((f) => f.que.startsWith(`${n}1.900 pasos después`))).map((f) => f.seLee / f.casos), vista.filas[1].valor, letras.valor];
const erguida = JSON.parse(fs.readFileSync(ruta('cuerpo/entrenamiento/controles/marcha-18/medidas/erguida.json'), 'utf8')).sorteados_5.media;
let mal = 0;
for (const [f, i] of [['docs/INGENIERIA.md', 'es'], ['decide/FICHA.md', 'es'], ['docs/en/ENGINEERING.md', 'en'], ['docs/en/MODEL-CARDS.md', 'en']]) {
  const antes = fs.readFileSync(ruta(f), 'utf8');
  const s = ponTerreno(antes, i);
  if (!mira) fs.writeFileSync(ruta(f), s);
  else if (s !== antes) mal++, console.error(`${f} no está al día: node herramientas/portada.mjs`);
}
const ventaja = Math.round((10 * propio.con) / propio.sin) / 10;
for (const [f, [idioma, t]] of Object.entries(filas)) {
  const antes = fs.readFileSync(ruta(f), 'utf8');
  let s = antes.replace(/<!--tabla-->[\s\S]*?<!--\/tabla-->/, `<!--tabla-->\n${cabecera[idioma]}\n${t.map((x) => `| ${x.join(' | ')} |`).join('\n')}\n<!--/tabla-->`);
  s = s.replace(/<!--cuadro-->[\s\S]*?<!--\/cuadro-->/, `<!--cuadro-->\n${cuadro(idioma)}\n<!--/cuadro-->`);
  s = ponTerreno(s, idioma);
  if (!mira) fs.writeFileSync(ruta(f), s);
  else if (s !== antes) mal++, console.error(`la tabla de ${f} no está al día: node herramientas/portada.mjs`);
  const sueltas = [unPaso.gana, num(ventaja, idioma), num(erguida, idioma), num(anda.valor, idioma), ...curada.map((x) => Math.round(100 * x)), memoria.con, num(memoria.sin, idioma), Math.round(revisa.con), Math.round(revisa.sin), ...aCiegas, imagina.con, imagina.sin, decide.examen.en_la_pagina.imaginando, mano.de - mano.gana, mano.gana, num(mano.segundos, idioma)];
  for (const c of sueltas) if (!new RegExp(`\\b${c}\\b`).test(s)) mal++, console.error(`${f} no dice ${c}, y es la cifra de los datos`);
}
process.exit(mal ? 1 : 0);
