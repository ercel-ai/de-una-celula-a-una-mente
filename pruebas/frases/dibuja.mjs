// Las frases de la que dibuja, y de su comparación con la de Google.
import { datos, texto } from '../comun.mjs';
import {
  AHORA,
  AJENO,
  cada,
  CASO,
  DATOS,
  DISENO,
  json,
  media,
  mediana,
  redondea,
  suma,
} from './medidas.mjs';

const DIR = 'dibujo/registros/noche';
const cien = (l) => 100 * media(l.map(Number));

// ---------- el examen: 25.600 dibujos ----------
// de cada uno: número, cosa y, en cada corte, el puesto de la respuesta buena, lo que dijo y con
// cuánta seguridad
const PRUEBA = 'resultados/primer-intento'; // la que decidió la red de ahora
const examen = [0, 1, 2, 3].flatMap((i) => json(`${PRUEBA}/examen/ex${i}.json`));
const CORTES = [15, 25, 50, 75, 100];
const COSAS = new Set(examen.map((x) => x[1])).size;
export const acierta = (k, puestos = 1, l = examen) => cien(l.map((x) => x[2 + 3 * k] < puestos));
const NOMBRES = datos('dibujo').nombres;
/** Las tres cosas con las que más confunde una y cuántas veces, viéndola entera. */
const confunde = (nombre) => {
  const veces = new Map();
  for (const x of examen)
    if (NOMBRES[x[1]] === nombre && x[14] > 0) veces.set(x[15], (veces.get(x[15]) ?? 0) + 1);
  return [...veces.values()].sort((a, b) => b - a).slice(0, 3);
};
const acertadas = (nombre) =>
  acierta(
    4,
    1,
    examen.filter((x) => NOMBRES[x[1]] === nombre),
  );
const rival = json(`${PRUEBA}/examen/rival.json`);
const numeros = datos('dibujo').coste.numeros; // los cuenta numeros.test.mjs
const kb = (4416768 * (6 / 8) + 24590 * 4) / 1000; // los que van a 6 bits y los que van a 32

// ---------- el entrenamiento ----------
/** Lo último que apunta un registro antes de un minuto: el minuto y los dibujos vistos. */
const hasta = (f, minuto = Infinity) => {
  const l = [
    ...texto(`${DIR}/entrenamiento/${f}.log`).matchAll(/^([\d.]+)m paso \d+ dib (\d+)k/gm),
  ].map((m) => [+m[1], 1000 * m[2]]);
  return l.findLast(([m]) => m <= minuto);
};
const fin = (f) => {
  const t = texto(`${DIR}/entrenamiento/${f}.log`);
  return [+t.match(/fichas en ([\d.]+) s/)[1] / 60, +t.match(/FIN VAL.* (\d+)\n/)[1]];
};
// la primera parte se cortó y siguió desde lo guardado en el minuto 80
export const partes = [hasta('4-red-mayor', 80.2), fin('6-practica-1'), fin('8-practica-2')];
const [minutosSegunda, vistosSegunda] = [0, 1].map((k) => suma(partes.map((p) => p[k])));
// qué parte de los de cada práctica son suyos
const deSuyos = [...texto('dibujo/fuente/datos/respaldo/tren.py').matchAll(/log", ([\d.]+)\)/g)];
const imitados = suma(deSuyos.map((m, i) => m[1] * partes[i][1]));
const finalesSegunda = suma(
  [1, 2].map(
    (i) => +texto(`${DIR}/entrenamiento/practica-${i}-dibujos.log`).match(/(\d+) dibujos en/)[1],
  ),
);
// la práctica con premio: las cinco tandas de las que sale la red de ahora. De cada una, los
// minutos, los comienzos (los de una vuelta son los de su orden), los finales suyos y los dibujos
// de personas
const VECES = 16; // termina cada comienzo
const premio = [
  '12-premio-2',
  '14-premio-4',
  '20-solo-bicis-1',
  '22-solo-bicis-2',
  '23-premio-7',
].map((f) => {
  const t = texto(`dibujo/registros/premio/entrenamiento/${f}.log`);
  // si la última vuelta se hizo cuando se acababa el tiempo, no enseñó nada y no se cuenta
  const pasos = +t.match(/^FIN VAL.* (\d+) \d+$/m)[1];
  const vueltas = [...t.matchAll(/(?:de la persona: (\d+) finales.*\n)?^vuelta \d+ paso (\d+) /gm)]
    .map((m) => ({ ajenos: +(m[1] ?? 0), paso: +m[2] }))
    .filter((v) => v.paso < pasos);
  const comienzos = vueltas.length * (f.includes('solo-bicis') ? 500 : 4000);
  return {
    ajenos: suma(vueltas.map((v) => v.ajenos)),
    minutos: +t.match(/fichas en ([\d.]+) s/)[1] / 60,
    comienzos,
    finales: VECES * comienzos - suma(vueltas.map((v) => v.ajenos)),
    personas: +t.match(/^FIN VAL.* (\d+)$/m)[1],
  };
});
const enPremio = (que) => suma(premio.map((x) => x[que]));
const minutos = minutosSegunda + enPremio('minutos');
const finales = finalesSegunda + enPremio('finales');
const dePersonas = vistosSegunda - imitados + enPremio('personas');
const suyos = imitados + enPremio('finales');
const vistos = dePersonas + suyos;
// lo que se tardó además: las cuatro redes que ponen nota, puntuar la colección y hacer la práctica
const segundos = (f, r) =>
  Math.max(...[...texto(`${DIR}/entrenamiento/${f}`).matchAll(r)].map((m) => m[1] / (m[2] ?? 1)));
const ACABA = /^FIN jueces.* (\d+)s$/gm;
const HACE = /^\d (\d+) intentos (\d+)\/s$/gm; // cada uno de los cuatro hilos
const PUNTUA = /^\d+ dibujos en (\d+) s$/gm;
const prepararla =
  suma([
    ...['2-maestro-1.txt', '3-maestro-2.log', '5-maestro-3.log', '7-maestro-4.log'].map((f) =>
      segundos(f, ACABA),
    ),
    segundos('puntuar-20M.log', PUNTUA),
    ...[1, 2].flatMap((i) => [HACE, PUNTUA].map((r) => segundos(`practica-${i}-dibujos.log`, r))),
  ]) / 60;
// y las que dan el premio: el juez de fotos, que solo apunta los minutos cada mil dibujos o así, y
// el maestro de la quinta tanda. De los otros tres maestros no quedó el tiempo en su registro: es
// el que les pone el cuaderno
const DEL_PREMIO = 'dibujo/registros/premio';
const lasDelPremio =
  +[...texto(`${DEL_PREMIO}/entrenamiento/10-juez-de-fotos-2.log`).matchAll(/^([\d.]+) min/gm)].at(
    -1,
  )[1] +
  +texto(`${DEL_PREMIO}/entrenamiento/16-maestro-5.log`).match(/^FIN jueces.* (\d+)s$/m)[1] / 60 +
  suma(
    datos('cuaderno', 'web/datos-cuaderno.js')
      .entrenamientos.filter((e) => ['maestro-6', 'bicis-1', 'bicis-2'].includes(e.id))
      .map((e) => e.dura),
  );
const ademas = (prepararla + lasDelPremio) / 60;
const valorados = json(`${DIR}/valoraciones.json.gz`).length;
const [quinta, ...deBicis] = ['lab5', 'lab-b1', 'lab-b2'].map(
  (f) => json(`${DEL_PREMIO}/valoraciones/${f}.json.gz`).length,
);
const valoradosTodos = valorados + quinta + suma(deBicis);
export const coleccion = +texto(`${DIR}/entrenamiento/6-practica-1.log`).match(
  /^dibujos (\d+)/m,
)[1];
const momentos = json(`${DIR}/entrenamiento/aprende_crudo.json`).o.map((x) => x.dibujos);
// contra PyTorch: tres vueltas con los mismos dibujos
const RITMO = texto('dibujo/registros/entrenamiento/ritmo/2/mide2.log');
const LOTES = +texto('dibujo/registros/entrenamiento/ritmo/2/mide2.sh')
  .match(/\(([\d.]+) dibujos\)/)[1]
  .replace('.', '');
export const propio = [...RITMO.matchAll(/C\+\+ propio.*en ([\d.]+) s/g)].map(
  (m) => (3 * LOTES) / m[1], // el propio los pasa tres veces en cada vuelta
);
const torch = (que) =>
  [...RITMO.matchAll(new RegExp(`${que}.* (\\d+) dib/s`, 'g'))].map((m) => +m[1]);
export const [aMano, deSerie] = [torch('4 procesos, atención a mano'), torch('4 procesos, scaled')];
// la primera comparación, que se retiró por injusta
export const ritmoAntes = texto('dibujo/registros/ORDENES.md')
  .match(/^\*\*Medida anterior, retirada .*:\*\* ([\d.]+) contra (\d+),/m)
  .slice(1)
  .map((x) => +x.replace('.', ''));
const abandonado = torch('1 proceso de 4 hilos, como')[0];
const separan = [
  ...texto('dibujo/registros/entrenamiento/comprobar-final.txt').matchAll(
    /acierto ([\d.e-]+).*\n.*error relativo mediano: propio ([\d.e-]+)/g,
  ),
].map((m) => [+m[1], +m[2]]);
const memoria = ['con', 'sin'].map((q) =>
  mediana(
    texto(`${DIR}/motor/memoria5.txt`)
      .match(new RegExp(`${q} dibujos/s ([\\d. ]+)`))[1]
      .trim()
      .split(' ')
      .map(Number),
  ),
);

// las capas de la red, contadas desde uno: cada una tiene sus números en el fichero de pesos
const CAPAS = [...new Set(texto('dibujo/pesos.js').match(/(?<="bl\.)\d+(?=\.)/g))].map(
  (k) => +k + 1,
);
const NUCLEOS = +texto('dibujo/registros/lscpu.txt').match(/^CPU\(s\): +(\d+)/m)[1];
const enHoras = (m) => [Math.floor(m / 60), Math.round(m % 60)];
const [horas, yMinutos] = enHoras(minutos);
const primera = ['1-hasta-interrupcion', '2-reanudado-final'].map((f) =>
  texto(`dibujo/registros/entrenamiento/${f}.log`),
);
const numerosPrimera = +primera[0].match(/^números (\d+)/m)[1];
// se cortó y siguió desde lo guardado en el minuto 64,9, como cuenta ORDENES.md
const minutosPrimera =
  +texto('dibujo/registros/ORDENES.md')
    .match(/Los 78 minutos son ([\d,]+) más/)[1]
    .replace(',', '.') +
  +primera[1].match(/fichas en ([\d.]+) s/)[1] / 60;

// ---------- terminar dibujos ----------
const aciertos = json(`${PRUEBA}/aciertos.json`); // de cada dibujo, si el juez de fotos lo reconoce
const TODAS = aciertos['las 256 cosas'];
/** Cuántos de cada 100 reconoce el juez, de una red y unos intentos: «nueva1», «ahora48». */
const R = Object.fromEntries(Object.entries(TODAS).map(([q, l]) => [q, cien(l)]));
const EMPEZADOS = TODAS.i.length;
const intentos = json(`${PRUEBA}/intentos.json`); // [cuántos reconoce, de cada 100]
const conCuantosBasta = +['1', '4', '16', '32', '48'].find(
  (n) => intentos[n][0] >= intentos[48][0],
);
const variedad = json(`${PRUEBA}/variedad.json`);
// las cosas que al primer intento pierden dibujos, y cuántos
const pierden = [...Map.groupBy(TODAS.i.keys(), (k) => Math.floor(TODAS.i[k] / 1000)).values()]
  .map((l) => suma(l.map((k) => TODAS.ahora1[k] - TODAS.nueva1[k])))
  .filter((n) => n > 0);
const deUnaCosa = ['bicicleta', 'coche', 'dragón'].flatMap((c) => [
  aciertos[c].i.length,
  suma(aciertos[c].nueva1),
  suma(aciertos[c].ahora1),
]);
// lo que prefieren los revisores, con las dos redes lado a lado
const parejasAntes = json(`${PRUEBA}/a-ciegas/votos/final.json`).parejas;
const prefieren = (q) => {
  const l = parejasAntes.filter((p) => p.q === q).flatMap((p) => p.votos);
  return [l.filter((v) => v === 1).length, l.filter((v) => v !== 0).length];
};
const [prefieren1, prefieren48] = ['nueva1-ahora1', 'nueva48-ahora48'].map(prefieren);
const parejas1 = parejasAntes.filter((p) => p.q === 'nueva1-ahora1').length;
const condiciones = texto(`${PRUEBA}/PROTOCOLO.md`)
  .split('## Cuándo se cambia')[1]
  .split('\n## ')[0]
  .match(/^\d+\. /gm).length;
const revisoresDeAntes = parejasAntes[0].votos.length;
const juezEnElExamen =
  100 * texto('dibujo/registros/juez/juez.log').match(/^FIN: .* acierta ([\d.]+)/m)[1];
const NP = texto('dibujo/registros/juez/juez_np.txt');
// la segunda red eligiendo entre 48: solo por su nota, y volviendo a mirarlos
const soloPorSuNota = ['sin-mirar', 'juez_crudo'].map((f) => {
  const { filas, casos } = json(`${DIR}/juez/${f}.json`);
  return (100 * filas.find((x) => x.intentos === 48).bien) / casos;
});
// la prueba a ciegas de 32 comienzos, y la otra, de 256
const [CIEGAS, OTRA] = [
  'resultados/a-ciegas/resultado/resultado.txt',
  `${DIR}/a-ciegas/cuenta.txt`,
].map(texto);
const lineaDe = (t, r) => t.match(r).slice(1).map(Number);
const [eligen, noEligen] = lineaDe(CIEGAS, /todos: parejas \{'nueva': (\d+), 'vieja': (\d+)\}/);
const [notaAntes, notaAhora, flojosAntes, flojosAhora] = lineaDe(
  CIEGAS,
  /todos:.* nota ([\d.]+) -> ([\d.]+) \| flojos (\d+)% -> (\d+)%/,
);
const [juezAntes, juezAhora] = [
  /primera red y su regla: ([\d,]+)/,
  /segunda red y su regla: ([\d,]+)/,
].map((r) => +NP.match(r)[1].replace(',', '.'));
const otra = {
  votos: lineaDe(OTRA, /^todos: votos nueva (\d+) vieja (\d+) empate (\d+)/),
  flojos: ['vieja', 'nueva'].map((q) => {
    const [n, de] = lineaDe(OTRA, `${q}: flojos (\\d+) de (\\d+)`);
    return (100 * n) / de;
  }),
};
const deLaOtra = json(`${DIR}/a-ciegas/arr2.json`);
const cosasEnOtra = new Set(deLaOtra.map((x) => x.c)).size;
const reservados = json('resultados/a-ciegas/resultado/reservados.json');
const deTipo = (q) => reservados.filter((x) => x.tipo === q).length;

// ---------- contra la de Google ----------
const G = 'resultados/sketch-rnn';
const C = `${PRUEBA}/contra-google`;
const [votos, revisores, vistosPorEllas] = ['votos', 'revisores', 'vistos'].map((f) =>
  json(`${C}/${f}.json`),
);
const REDES = Object.values(json(`${G}/elegidas.json`));
const suyosEnTotal = suma(REDES.map((r) => r.numeros));
const COMUNES = aciertos['las 94 comunes'];
const CASOS = COMUNES.i.length;
const G1 = Object.fromEntries(Object.entries(COMUNES).map(([q, l]) => [q, cien(l)]));
const { diferencias } = json(`${PRUEBA}/juez.json`)['las 94 comunes'];
/** Lo que reconoce la nuestra, la suya, la diferencia y su margen, sin el signo. */
const fila = (nuestra, suya) => [
  G1[nuestra],
  G1[suya],
  ...[G1[nuestra] - G1[suya], ...diferencias[`${nuestra} menos ${suya}`].slice(1)].map(Math.abs),
];
// lo mismo, según revisores que dicen qué ven: sus respuestas las cuenta nombres-a-ciegas.test.mjs
const nombran = json(`${PRUEBA}/nombres-a-ciegas/cuenta.json`);
const [unIntento, entre48, otroAzar] = ['un intento', 'entre 48', 'otro azar'].map(
  (k) => nombran[k],
);
const ven = (prueba, q) => (100 * prueba.quienes[q].aciertos) / prueba.quienes[q].dibujos;
const filaVen = (prueba, nuestra = 'nueva') => [
  ven(prueba, nuestra),
  ven(prueba, 'google'),
  ...prueba.diferencias[`${nuestra} menos google`].map(Math.abs),
];
/** Lo que dan el juez o los revisores de los mismos dibujos nuestros, con un intento y con 48. */
const enLasMismas = (que) => [unIntento, entre48].map((p) => p.quienes.nueva[que]);
const deMas = (p) => ['nueva', 'google'].map((q) => p.quienes[q]['el juez pone de más'][0]);
/** Los votos a la nuestra, a la suya, qué parte son los nuestros y su margen. */
const pareja = (q) => {
  const l = votos.parejas.filter((p) => p.q === q).flatMap((p) => p.votos);
  const [a, b] = [1, -1].map((v) => l.filter((x) => x === v).length);
  return [a, b, (100 * a) / l.length, ...revisores[`parejas ${q}`].margen];
};
const [de1, de48, contra1] = ['1', '48', '48 contra 1'].map(pareja);
const revisoresDeCadaPareja = votos.parejas[0].votos.length;
/** La nota media de un dibujo, y cuántas son un 0 o un 1. */
const nota = (q) => {
  const l = votos.notas.filter((n) => n.q === q).flatMap((n) => n.notas);
  return [media(l), cien(l.map((x) => x < 2))];
};
// los que publicó Google para entrenarla: igual que cuenta.py, que dice por qué esos dos límites
const publicados = Object.values(json(`${PRUEBA}/terminados.json.gz`).prueba).filter((t) => {
  const [distancia, parte] = vistosPorEllas.r[t.i] ?? [Infinity];
  return distancia < 1.5 && parte === 'train' && suma([...t.b, ...t.persona].map((p) => p[2])) >= 3;
}).length;
const TEMPERATURA = +texto(`${G}/PROTOCOLO.md`)
  .match(/temperatura ([\d,]+) y la regla de la página/)[1]
  .replace(',', '.');

export default [
  // lo que cuenta la red de sí misma
  [
    'Entrenada desde cero para esta página, en # horas y # minutos, con # núcleos y sin tarjeta gráfica, y con un programa de entrenamiento escrito a propósito.',
    [horas, yMinutos, NUCLEOS],
  ],
  [
    'Vio # de garabatos de gente real y después practicó: terminó comienzos # de veces, otras redes les pusieron nota y aprendió de los que salían mejor y de los que salían peor.',
    [dePersonas, finales],
  ],
  ['No cuenta el tiempo de poner notas ni de preparar la práctica. Conoce # cosas.', [COSAS]],
  [
    'Examen con # dibujos que nunca había visto, # de cada cosa.',
    [examen.length, examen.length / COSAS],
  ],
  [
    'Con # dibujo adivina a la primera qué es el # % de las veces, y el # % si le dejas decir #.',
    [0.5, acierta(2), acierta(2, 3), 3],
  ],
  ['Con el dibujo entero, el # %. Al azar sería el # %.', [acierta(4), 100 / COSAS]],
  ['# recuerda lo que ya ha leído; # lo relee en cada punto', [1, 0], DISENO],
  ['atención que suma #', [1], DISENO],
  ['Un punto más para cada # de los B dibujos', [1], DISENO],
  ['De su idea favorita no hace # solo dibujo: empieza estos a la vez.', [1], DISENO],
  ['Si la # levanta el lápiz sin añadir nada, es que tu dibujo ya está acabado.', [0.5], DISENO],
  ['A los # con mejor nota los vuelve a mirar enteros, sin saber qué quería dibujar.', [8], DISENO],

  // la hoja donde se dibuja
  ['# solo intento por idea.', [1], DISENO],
  ['Con memoria, lee tu trazo # sola vez.', [1], DISENO],
  ['# existía hace un momento.', [0], 'la red pone cada punto en el momento'],
  ['y # solo trazo', [1], DISENO],
  ['Con # trazo ya empieza a imaginar.', [0.5], DISENO],
  ['Que haga varios, se ponga nota y enseñe #.', [1], DISENO],
  ['Lo que más se dibuja, como una casa o una cara, cuenta # veces más.', [2.5], DISENO],
  [
    'En el examen ve # dibujo de otra persona, que nunca ha visto, y tiene que decir qué es.',
    [0.5],
    DISENO,
  ],
  ['No busca dibujos ni los copia. No tiene # guardado.', [0], 'en los pesos solo hay números'],
  [
    'A los que acaba les pone nota, vuelve a mirar los # mejores como si no supiera qué son, y te enseña el que mejor queda y se entiende.',
    [8],
    DISENO,
  ],
  ['Dibujos empezados en tu aparato | #', [null], AHORA],
  ['Puntos decididos, uno a uno | #', [null], AHORA],
  ['Puntos por segundo que decide tu aparato | #', [null], AHORA],
  [
    'Aprendió de Quick, Draw!, garabatos de gente de todo el mundo reunidos por Google (licencia CC BY #).',
    [4],
    AJENO,
  ],
  [
    'La idea de una red que continúa dibujos es de Ha y Eck, sketch-rnn (#), y el tipo de red, de Vaswani y otros (#).',
    [2017, 2017],
    AJENO,
  ],
  ['Ve # dibujo que nunca ha visto. ¿Adivina qué es?', [0.5], DISENO],
  ['# dibujo de otra persona.', [0.5], DISENO],

  // qué es: el examen
  [
    'El procesador hace en los # casos parecidas multiplicaciones por segundo; sin la memoria, cada dibujo necesita muchas más.',
    [2],
    DISENO,
  ],
  [
    'Medido con la segunda red, en un núcleo de servidor a # GHz y con el mismo motor que usa esta página, # dibujos a la vez.',
    [2.1, 24],
    'la máquina, en dibujo/registros/lscpu.txt, y cómo se midió, en dibujo/registros/ORDENES.md',
  ],
  [
    'Se le da el primer # de cada # de # dibujos que no ha visto, # de cada cosa, y se le dice qué tiene que ser.',
    [1 / 4, 1, EMPEZADOS, EMPEZADOS / COSAS],
  ],
  [
    'Son comienzos nuevos, que no se habían usado en # prueba: se apartaron, con las reglas, antes de la última práctica.',
    [0],
    'cómo se apartaron, en resultados/primer-intento/PROTOCOLO.md',
  ],
  ['Con # intentos ya se entienden tantos como con #.', [conCuantosBasta, 48]],
  [
    'Los mismos dibujos, terminados por las personas que los empezaron, los reconoce # de cada 100 veces.',
    [R.persona],
  ],
  [
    'Con la red anterior, estos mismos comienzos daban # al primer intento y # con #.',
    [R.ahora1, R.ahora48, 48],
  ],
  [
    'La página empieza # dibujos de su idea favorita en un ordenador con # núcleos o más, y # en los demás y en los móviles.',
    [48, 6, 32],
    DISENO,
  ],
  [
    'Aquí no se ha quitado # sola cosa: «con» es la segunda red, la de antes de practicar con premio, y «sin», la primera.',
    [1],
    DISENO,
  ],
  [
    'Cambian a la vez las notas y la práctica, el tamaño (# de números, antes #), el tiempo (# minutos, antes #), los intentos y la forma de elegir, y no sabemos cuánto pone cada cosa.',
    [numeros, numerosPrimera / 1e6, minutosSegunda, minutosPrimera],
  ],
  [
    'Son # comienzos de cosas muy corrientes, # de personas y # hechos para la prueba, que eligió y cifró quien no la entrenó (uno de ellos había salido también, al azar, en una prueba de quien sí la entrenó).',
    [reservados.length, deTipo('persona'), deTipo('mio')],
  ],
  ['Se terminan # veces cada uno.', [(eligen + noEligen) / 3 / reservados.length]],
  [
    '# revisores de IA ponen la nota: de # a # de media.',
    [3, notaAntes, notaAhora],
    'los tres revisores están en resultados/a-ciegas/resultado/jurado.json',
  ],
  [
    'Con los # finales lado a lado, eligen el de la segunda # veces de #.',
    [2, eligen, eligen + noEligen],
  ],
  [
    'En otra prueba a ciegas, de quien la entrenó, con # comienzos de personas y # cosas distintas, la mejora es menor: # de #, y los que salen flojos bajan del # al # %.',
    [deLaOtra.length, cosasEnOtra, otra.votos[0], suma(otra.votos), ...otra.flojos],
  ],
  [
    'Lo que no mejora es que se reconozcan: el juez que solo ve la foto pasa de # a # de cada 100, que con # dibujos es un empate.',
    [juezAntes, juezAhora, (eligen + noEligen) / 3],
  ],
  [
    'Termina # veces cada comienzo, sin elegir, y otras redes premian los #: una que aprendió qué gusta a los revisores, otra que mira la foto y dice qué es, y una copia de ella misma que lo adivina a ciegas.',
    [VECES, VECES],
    DISENO,
  ],
  [
    'Aprende a repetir lo que supera la media de los # y a evitar lo que no llega.',
    [VECES],
    DISENO,
  ],
  [
    'En las # últimas tandas, si quien empezó el dibujo lo acabó mejor que esa media, aprende también de su final.',
    [premio.filter((x) => x.ajenos).length],
  ],
  [
    'Las # condiciones para cambiar de red se escribieron antes de entrenar, y los comienzos se apartaron a la vez.',
    [condiciones],
  ],
  [
    'El juez que examina no es la red que da el premio, aunque las # aprendieron de la misma colección de dibujos.',
    [2],
    DISENO,
  ],
  [
    'A ciegas, revisores de IA eligen la nueva # veces de # al primer intento y # de # entre #.',
    [...prefieren1, ...prefieren48, 48],
  ],
  ['Con #, el juez pasa de # a #.', [48, R.ahora48, R.nueva48]],
  [
    '# revisores que solo dicen qué ven, a ciegas y en # cosas, reconocen al primer intento # de cada 100 de la nueva y # de la anterior.',
    [otroAzar.revisores, REDES.length, ven(otroAzar, 'nueva'), ven(otroAzar, 'anterior')],
  ],
  [
    'Practicó # h # min más: # comienzos y # de finales suyos.',
    [...enHoras(enPremio('minutos')), enPremio('comienzos'), enPremio('finales')],
  ],
  [
    'Por el camino encontró # trucos: una caja vacía en medio de la bicicleta le daba buena nota y, después, # manillares.',
    [2, 3],
    'están contados en dibujo/fuente/premio/LEEME.md',
  ],
  ['Se arregló puntuando # bicicletas con esos trucos dentro.', [suma(deBicis)]],
  [
    'En total, para esta práctica pusieron nota a # dibujos más: # con los de antes.',
    [quinta + suma(deBicis), valorados + quinta + suma(deBicis)],
  ],
  [
    'De # bicicletas, el juez reconoce ahora # al primer intento, antes #; de # coches, #, antes #; de # dragones, #, antes #.',
    deUnaCosa,
  ],
  [
    'La diferencia media entre # intentos del mismo comienzo baja de # a #, y entre # dibujos de personas, que no parten del mismo comienzo, es #.',
    [16, variedad.ahora[0], variedad.nueva[0], 16, variedad.personas[0]],
  ],
  ['Y # de las # cosas pierden un dibujo de #.', [pierden.length, COSAS, EMPEZADOS / COSAS]],
  [
    'Mediana de # vueltas alternas, de uno en uno, en una máquina virtual compartida y con los mismos # dibujos: el programa propio, entre # y #; PyTorch, entre # y #.',
    [3, LOTES, Math.min(...propio), Math.max(...propio), Math.min(...aMano), Math.max(...aMano)],
  ],
  [
    'A PyTorch le dimos todo lo que encontramos: # procesos, torch.compile, bf16 y páginas grandes.',
    [4],
    'los ajustes están en dibujo/registros/entrenamiento/ritmo/2/mide2.log',
  ],
  [
    'Con su atención de serie, scaled_dot_product_attention, iba más despacio (#).',
    [mediana(deSerie)],
  ],
  ['El primer entrenador que escribimos en PyTorch, el que abandonamos, daba #.', [abandonado]],
  [
    'Al principio el nuestro salía # veces más rápido: a PyTorch le faltaba ajuste.',
    [ritmoAntes[0] / ritmoAntes[1]],
  ],
  [
    'Las derivadas de los # programas no son idénticas: se separan un # % de mediana.',
    [2, 100 * media(separan.map((x) => x[1]))],
  ],
  [
    '# dibujos que nunca ha visto, # de cada # de las # cosas.',
    [examen.length, examen.length / COSAS, 1, COSAS],
  ],
  ['Usa los mismos números de # bits y el mismo motor que esta página.', [6], DISENO],
  ['Ha visto | A la primera | Entre #', [3], DISENO],
  ['# % del dibujo | # % | # %', [CORTES[0], acierta(0), acierta(0, 3)]],
  ['# % del dibujo | # % | # %', [CORTES[1], acierta(1), acierta(1, 3)]],
  ['# % del dibujo | # % | # %', [CORTES[2], acierta(2), acierta(2, 3)]],
  ['# % del dibujo | # % | # %', [CORTES[3], acierta(3), acierta(3, 3)]],
  ['# % del dibujo | # % | # %', [CORTES[4], acierta(4), acierta(4, 3)]],
  ['osito (#), tigre (#), cerdo (#)', [...confunde('oso')]],
  ['chaqueta (#), camiseta (#), sofá (#)', [...confunde('jersey')]],
  ['guitarra (#), violonchelo (#), chanclas (#)', [...confunde('violín')]],
  ['cama (#), mesa (#), piano (#)', [...confunde('banco')]],
  ['galleta (#), mochila (#), cara (#)', [...confunde('patata')]],
  ['dragón (#), mosquito (#), abeja (#)', [...confunde('ratón')]],
  ['tigre (#), conejo (#), caballo (#)', [...confunde('perro')]],
  ['tostadora (#), abeja (#), sándwich (#)', [...confunde('pan')]],
  ['calendario (#), microondas (#), sobre (#)', [...confunde('almohada')]],
  ['loro (#), pato (#), avión (#)', [...confunde('pájaro')]],
  ['plátano (#), galleta (#), reloj (#)', [...confunde('luna')]],
  ['escalera (#), faro (#), puerta (#)', [...confunde('rascacielos')]],
  ['calendario (#), microondas (#), tostadora (#)', [...confunde('maleta')]],
  ['bicicleta (#), tractor (#), monopatín (#)', [...confunde('moto')]],
  [
    'Vio # de dibujos, sacados al azar de una colección de # con # cosas, y practicó # de veces con dibujos suyos. No tiene # guardado.',
    [dePersonas, coleccion, COSAS, suyos, 0],
  ],
  [
    'Memoria. Tu trazo se lee # sola vez y todos los dibujos salen de esa lectura; cada uno recuerda lo suyo y solo calcula el punto nuevo.',
    [1],
    DISENO,
  ],
  ['# dibujos por segundo', [memoria[1]]],
  ['# dibujos por segundo', [memoria[0]]],
  ['# dibujos por segundo', [memoria[1]]],
  [
    'A los # con mejor nota los vuelve a mirar enteros, sin decirse qué quería dibujar, y baja la nota a los que ni ella reconoce.',
    [8],
    DISENO,
  ],
  ['# % de dibujos que reconoce otra IA', [R.nueva1]],
  ['# % de dibujos que reconoce otra IA', [R.ahora1]],
  [
    'Revisores de IA, no personas, pusieron nota a # dibujos, en # tandas.',
    [valorados, 4],
    'las cuatro tandas están contadas en dibujo/registros/ORDENES.md',
  ],
  [
    'Otra red aprendió a puntuar como ellos: con las # primeras tandas puntuó los # de aprender, y con las demás, # finales de la propia red, que practicó con los mejores.',
    [2, coleccion, finalesSegunda],
    'qué tandas se usaron está contado en dibujo/registros/ORDENES.md',
  ],
  ['# % de dibujos que no salen flojos', [100 - flojosAntes]],
  ['# dibujos leídos por segundo', [mediana(aMano)]],
  ['PyTorch, a tope: #', [mediana(aMano)]],
  ['el nuestro: #', [mediana(propio)]],
  ['Con el dibujo entero falla # de cada 100.', [100 - acierta(4)]],
  [
    'Lo que peor reconoce, con el dibujo entero: oso (# de #), patata (# de #), violín (# de #).',
    [acertadas('oso'), 100, acertadas('patata'), 100, acertadas('violín'), 100],
  ],
  [
    '# horas y # minutos de entrenamiento con # núcleos de procesador y sin tarjeta gráfica. # números, # kB.',
    [horas, yMinutos, NUCLEOS, numeros, kb],
  ],
  ['Dibujos: Quick, Draw! Dataset, Google, CC BY #.', [4], AJENO],
  ['Eck, «A Neural Representation of Sketch Drawings» (sketch-rnn), #.', [2017], AJENO],
  ['El tipo de red: Vaswani y otros, «Attention Is All You Need», #.', [2017], AJENO],
  ['Schulman y otros, «Proximal Policy Optimization Algorithms», #.', [2017], AJENO],
  [
    'Premiar cada intento comparándolo con los demás del mismo comienzo: Z. Shao y otros, «DeepSeekMath», #.',
    [2024],
    AJENO,
  ],
  [
    'Aprendió | de # de dibujos hechos por personas y, al final, de practicar # de veces con los suyos. El programa que la entrena es nuestro',
    [dePersonas, suyos],
  ],
  [
    'Costó | # horas y # minutos en # núcleos, sin tarjeta gráfica, más unas # horas y # de las redes que le ponen nota y de preparar la práctica. Pesa # MB',
    [horas, yMinutos, NUCLEOS, ademas - 0.5, 0.5, kb / 1000],
  ],
  [
    'Le dimos hecho | el nombre de cada dibujo, que se dibujan más casas y gatos que graneros, y las notas que revisores de IA pusieron a # dibujos',
    [valoradosTodos],
  ],

  // las escenas
  ['# números para acabar tu dibujo.', [numeros]],
  ...cada(
    'capa #',
    CAPAS.map((k) => [k]),
  ),
  ['Esta es la red entera: cada punto son # números suyos.', [170], DISENO],
  ['Esta es la red entera: cada punto son # números suyos.', [1000], DISENO],
  ['Con # dibujo, acierta # de cada 100.', [0.5, acierta(2)]],
  ['el # % del', [CORTES[0]]],
  ['# del', [CORTES[1] / 100]],
  ['# del', [CORTES[3] / 100]],
  ['Entre # cosas posibles.', [COSAS]],
  [
    'Cada punto es un dibujo que nunca había visto; relleno, lo acertó. A ciegas se rellenarían #.',
    [examen.length / COSAS],
  ],
  [
    'Viendo lo mismo, buscar los más parecidos entre # acierta # de cada 100.',
    [rival.guardados, rival.filas[2].rival],
  ],
  [
    'Con el dibujo entero, otra red que solo ve la foto acierta #; ella, #.',
    [juezEnElExamen, acierta(4)],
  ],
  ['A la primera se entendían # de cada 100. Ahora, #.', [R.ahora1, R.nueva1]],
  [
    'Practicó con premio: terminaba # veces el mismo comienzo, otras redes ponían nota y aprendía de lo mejor y de lo peor. Aquí, # solo intento.',
    [VECES, 1],
    DISENO,
  ],
  ['Los # revisores eligen', [revisoresDeAntes]],
  ['# de los # revisores elige', [1, revisoresDeAntes], DISENO],
  ['# revisor elige', [0], DISENO],
  ['Se ven # de los # comienzos de la prueba, sacados a suerte.', [32, parejas1], DISENO],
  [
    'Revisores de IA, del mismo tipo que los que la guiaron y sin saber cuál es cuál, eligen la de ahora # veces de #.',
    prefieren1,
  ],
  [
    'Lo de entenderse lo dice un juez de fotos, otra IA, con # comienzos apartados antes.',
    [EMPEZADOS],
  ],
  [
    'Otros revisores, poniendo nombres a ciegas en # cosas, dicen de # a #.',
    [REDES.length, ven(otroAzar, 'anterior'), ven(otroAzar, 'nueva')],
  ],
  [
    'Lo que empeora: dibuja menos variado, y # cosas de # pierden un dibujo de #.',
    [pierden.length, COSAS, EMPEZADOS / COSAS],
  ],
  [
    'Lo de entenderse lo dice un juez de fotos, otra IA; revisores de IA, poniendo nombres a ciegas en # cosas, dicen de # a #.',
    [REDES.length, ven(otroAzar, 'anterior'), ven(otroAzar, 'nueva')],
  ],

  // contra la de Google
  ['Elige entre #', [48], DISENO],
  ['Con un intento, empata con la de Google. Eligiendo entre #, gana.', [48], DISENO],
  [
    'sketch-rnn, de Google, también termina dibujos: son # redes, una por cosa, y # de números.',
    [REDES.length, suyosEnTotal],
  ],
  ['La nuestra es # sola, de #.', [1, numeros / 1e6]],
  ['La nuestra, # sola de #.', [1, numeros / 1e6]],
  [
    'Antes de practicar con premio, con un intento perdía: # a #.',
    [ven(otroAzar, 'anterior'), ven(otroAzar, 'google')],
  ],
  ['Sin practicar con premio perdía: # a #.', [ven(otroAzar, 'anterior'), ven(otroAzar, 'google')]],
  ['sketch-rnn son # redes, una por cosa, y # de números.', [REDES.length, suyosEnTotal]],
  ['Otras #, a suerte', [8], DISENO],
  ['Otras #', [4], DISENO],
  ['sketch-rnn, de Google: se entienden # de cada 100', [ven(unIntento, 'google')]],
  ['La nuestra: se entienden # de cada 100', [ven(unIntento, 'nueva')]],
  ['De # revisores de IA, ${…}.', [revisoresDeCadaPareja]],
  ['los # prefieren la suya', [revisoresDeCadaPareja]],
  ['# prefieren la nuestra', [2], DISENO],
  ['los # prefieren la nuestra', [revisoresDeCadaPareja]],
  ['Sacados a suerte de # comienzos de personas.', [CASOS]],
  [
    'Un juez de fotos nos pone mejor, # a # y # a #, pero aprendió de la misma colección de dibujos que el que daba el premio. sketch-rnn es de #.',
    [G1.nueva1, G1.google1, G1.nueva48, G1.google48, 2017],
  ],
  [
    'Un juez de fotos nos pone mejor, # a #, pero se parece al que daba el premio.',
    [G1.nueva1, G1.google1],
  ],
  ['Sacados a suerte de #.', [CASOS]],
  [
    'Las # cosas que tienen las #, # dibujos de personas que la nuestra no había visto.',
    [REDES.length, 2, CASOS],
  ],
  ['Se enseña la primera # del trazo y se dice qué es.', [1 / 4], CASO],
  ['Un intento | # | # | +# entre −# y +#', filaVen(unIntento)],
  ['Un intento, otros dibujos | # | # | −# entre −# y +#', filaVen(otroAzar)],
  ['La nuestra de antes, un intento | # | # | −# entre −# y −#', filaVen(otroAzar, 'anterior')],
  ['Eligiendo entre # | # | # | +# entre +# y +#', [48, ...filaVen(entre48)]],
  [
    '# revisores de IA, # en la prueba de # y # en cada # de las otras #, vieron los dibujos mezclados, sin saber de quién era cada uno, y dijeron qué era cada cosa entre las #.',
    [
      suma([unIntento, entre48, otroAzar].map((p) => p.revisores)),
      entre48.revisores,
      48,
      unIntento.revisores,
      1,
      2,
      COSAS,
    ],
  ],
  [
    'Son # dibujos de cada red en la primera fila y # en las demás.',
    [unIntento.quienes.nueva.dibujos, entre48.quienes.nueva.dibujos],
  ],
  [
    'Con un intento, es un empate. Terminados por personas, entienden #.',
    [ven(otroAzar, 'persona')],
  ],
  ['Un intento | # | # | +# entre +# y +#', fila('nueva1', 'google1')],
  [
    'Un intento, la misma temperatura (#) | # | # | +# entre +# y +#',
    [TEMPERATURA, ...fila('nueva1', 'google62')],
  ],
  ['Eligiendo entre # | # | # | +# entre +# y +#', [48, ...fila('nueva48', 'google48')]],
  [
    'La nuestra entre #, la suya a un intento | # | # | +# entre +# y +#',
    [48, ...fila('nueva48', 'google1')],
  ],
  [
    'En los mismos dibujos y con un intento, # puntos más que los revisores de arriba, y a la de Google, #. Con #, # y #.',
    [...deMas(unIntento), 48, ...deMas(entre48)],
  ],
  ['Las # cosas nos ayudan.', [2], DISENO],
  ['Si lo que va entre los # márgenes incluye el #, es un empate.', [2, 0], DISENO],
  ['Terminados por la persona que los empezó, se reconocen #.', [G1.persona]],
  ['Un intento | # | # | # % entre # y #', [...de1]],
  ['Eligiendo entre # | # | # | # % entre # y #', [48, ...de48]],
  ['La nuestra entre #, la suya a un intento | # | # | # % entre # y #', [48, ...contra1]],
  ['A ciegas: nota de # a #', [0, 3], DISENO],
  ['Flojos (# o #)', [0, 1], DISENO],
  ['La nuestra, entre # | # | # %', [48, ...nota('nuestra48')]],
  ['La nuestra, un intento | # | # %', [...nota('nuestra1')]],
  ['sketch-rnn, un intento | # | # %', [...nota('suya1')]],
  ['sketch-rnn, entre # | # | # %', [48, ...nota('suya48')]],
  ['La persona | # | # %', [...nota('persona')]],
  [
    'La nuestra aprendió a ponerse nota, y además vuelve a mirar los # mejores para ver si los reconoce.',
    [8],
    DISENO,
  ],
  [
    'Al menos # de los # dibujos están en la parte de entrenar de los datos que Google publicó para ella.',
    [publicados, CASOS],
  ],
  ['sketch-rnn es de # (Ha y Eck).', [2017], AJENO],
  ['# contra #', [48, 1], DISENO],

  // cómo aprendió
  ['La última columna es como trabaja aquí: empieza # y enseña el que cree mejor.', [48], DISENO],
  ['elige entre #', [48], DISENO],
  ['# mill.', [momentos[5] / 1e6]],
  ['# mill.', [momentos[6] / 1e6]],
  ['# mill.', [vistos / 1e6]],
  [
    'Hasta #, salen de repetir su entrenamiento con las mismas órdenes; después, son de esta red.',
    [momentos[4]],
  ],
  ['Entre # y #, practicó con los suyos.', [momentos[6] / 1e6, vistos]],
  [
    'Las # cosas y la tirada las hemos elegido nosotros: es la segunda de #.',
    [6, 3],
    'la tirada está en dibujo/registros/noche/entrenamiento/aprende_crudo.json, y las otras dos, contadas en dibujo/registros/ORDENES.md',
  ],
  [
    'La última columna es esa misma red, pero trabajando como en esta página: con la misma tirada empieza # dibujos, deja a medias los que van mal, vuelve a mirar los # mejores y enseña #.',
    [48, 8, 1],
    DISENO,
  ],
  ['En móviles y en ordenadores de pocos núcleos empieza #.', [32], DISENO],
  [
    'Al primer intento se entienden # de cada 100; eligiendo entre #, #.',
    [R.nueva1, 48, R.nueva48],
  ],
  [
    'Con la red anterior, eligiendo solo por la nota que se pone ella, se entendían #, y no #.',
    soloPorSuNota,
  ],
  ['# dibujos empezados por personas.', [EMPEZADOS]],
  [
    'Terminados por esas mismas personas, reconoce # de cada 100: ella hace lo más típico, que no es dibujar mejor.',
    [R.persona],
  ],
  [
    'Este juez se parece al que daba el premio y le pone de más: en # de las cosas dice # y #, con uno y con # intentos; revisores que ponen nombres a ciegas, # y #.',
    [REDES.length, ...enLasMismas('juez'), 48, ...enLasMismas('reconocen')],
  ],
  [
    'Se parece al del premio y le pone de más: en # cosas, # y #; a ciegas, # y #.',
    [REDES.length, ...enLasMismas('juez'), ...enLasMismas('reconocen')],
  ],
  ['Escribimos un entrenador # veces más rápido que PyTorch.', [mediana(propio) / mediana(aMano)]],
  [
    'Cada punto es un dibujo leído en # segundo por la primera red que hicimos, en la misma máquina.',
    [1],
    DISENO,
  ],
  ['Debajo, cómo aprendió la de ahora en # h # min.', [horas, yMinutos]],
  ['Mediana de # vueltas, sin tarjeta gráfica.', [3], CASO],
  [
    'Con los mismos dibujos, el error que calculan los # se separa # partes en #.',
    [2, 1e5 * media(separan.map((x) => x[0])), 100000],
  ],
  [
    'La red de ahora, # veces mayor, fue a # por segundo hasta que empezó a practicar con premio.',
    [numeros / numerosPrimera, redondea(vistosSegunda, 1e5) / Math.round(minutosSegunda) / 60],
    'hecha con los millones y los minutos ya redondeados, que son los que se leen',
  ],
  ['Sin memoria, # veces menos dibujos.', [memoria[0] / memoria[1]]],

  // lo que cuenta la página mientras trabaja o mientras se juega con ella
  ['No conoce «${parecido}». Lo más parecido, ${nombre(e.c)}.', [], AHORA],
  ['${Nombre(e.c)}, el mejor de ${cuantos(e.veces)} que empezó.', [], AHORA],
  ['${cuantos(n)} ${…} en ${…} segundos.', [], AHORA],
  ['Imagina ${cuantos(K)} dibujos a la vez.', [], AHORA],
  ['Apaga los flojos: quedan ${cuantos(q.l.length - q.i)}.', [], AHORA],
  ['${cuantos(Math.min(NF, Math.max(K, hechos)))} dibujos ${…}.', [], AHORA],
  ['Números que tiene la red | ${miles(INFO.numeros || 0)}', [], DATOS],
  ['Empieza ${cuantos(mente.intentos)} dibujos de su idea favorita.', [], AHORA],
  ['Hace ${cuantos(mente.intentos)} dibujos de su idea favorita.', [], AHORA],
  [
    '${cuantos(res.con.hechos)} dibujos en ${res.segundos.toFixed(0)} segundos: acierta ${miles(res.con.bien)}.',
    [],
    AHORA,
  ],
  ['Sin memoria, solo ${cuantos(res.sin.hechos)} dibujos.', [], AHORA],
  ['${…} Acierta ${cuantos(r.bien)} de ${miles(r.hechos)}.', [], AHORA],
  ['Dice qué es e imagina ${mente.ramas} finales.', [], AHORA],
  ['${…} Con el dibujo entero acierta ${cl[2]} de 100${…}.', [], DATOS],
  ['Ella ya ha contestado, en ${num(y.ms)} ${…} y en tu aparato.', [], AHORA],
  ['Ella acertó, segura al ${q[1]} %.', [], AHORA],
  ['Tú ${s(st.t)}, ella ${s(st.e)}, de ${st.t.length}', [], AHORA],
  ['${num(jf[v].intentos)}: ${num(jf[v].valor)} de cada 100', [], DATOS],
  ['${num(jf[j].intentos)}: ${num(jf[j].valor)} de cada 100', [], DATOS],
  ['Minuto ${c0.x[k]} ${num(c0.y[k], 1)} de cada 100', [], DATOS],
  ['${num(c.hechos)} dibujos; sin memoria, ${num(s.hechos)}', [], AHORA],
  ['sin su ingeniería, ${num(s.bien)} de ${num(s.hechos)}', [], AHORA],
];
