// Las frases de la que caza. Un turno son 0,2 segundos, y una partida perdida se guarda con 0.
import fs from 'node:fs';
import {
  cazaGrande,
  constante,
  datos,
  GRANDE,
  lee,
  partidas,
  repetidas,
  ruta,
  texto,
} from '../comun.mjs';
import {
  AHORA,
  AJENO,
  CASO,
  DATOS,
  DISENO,
  filas,
  json,
  media,
  mediana,
  redondea,
  signos,
  suma,
} from './medidas.mjs';

const DIR = 'decide/entrenamiento';
const de = (d) => partidas(`${DIR}/medidas/${d}`);
/** Las filas de todos los ficheros de una carpeta de medidas que acaban igual. */
const todas = (d, final) =>
  fs
    .readdirSync(ruta(`${DIR}/medidas/${d}`))
    .filter((f) => f.endsWith(final))
    .sort()
    .flatMap((f) => filas(`${DIR}/medidas/${d}/${f}`));
/** Las partidas de una configuración, por semilla, mundo y número. */
const unaAUna = (d, config) =>
  new Map(
    todas(d, '-partidas.csv')
      .filter((f) => f.config === config)
      .map((f) => [`${f.semilla} ${f.mundo} ${f.partida}`, f]),
  );

// ---------- el anillo ----------
const TURNO = 0.2; // segundos
/** Las partidas contra la presa perfecta, cada una con todos sus turnos. */
const conAnillo = [
  ...Map.groupBy(
    filas(`${DIR}/anillo/partidas.csv.gz`).filter((f) => f.presa === 'perfecta'),
    (f) => `${f.semilla} ${f.mundo} ${f.partida}`,
  ).values(),
];
/** Lo que se veía dos segundos antes de cada caza. */
const dosAntes = conAnillo.flatMap((turnos) =>
  turnos.filter((t) => t.caza && t.k === t.caza - 2 / TURNO),
);
const acierta = media(dosAntes.map((t) => +(t.anillo >= 0 && t.dista <= 1)));
/** Y, en plena partida, cuando el anillo dice que faltan dos segundos. */
const segunDice = json(`${DIR}/anillo/segun-dice.json`).perfecta.find((d) => d.dice === 2);
const sinAdelantarse = media(dosAntes.map((t) => +(t.lejos <= 1)));

// ---------- el mundo pequeño ----------
const examen = de('examen');
const FUTUROS = 1200; // los que imagina: con ellos están guardadas las partidas del examen
export const red = examen[`s2.bin:${FUTUROS}`];
const sola = examen['s2.bin:0'];
const unPaso = de('unpaso');
const regla = unPaso['mano:0:1:.6'];
const rivales = partidas('resultados/rivales');
const enUnPaso = rivales['uno:pesos.bin'];
const mira = partidas('resultados/rivales/mira');
const MIRA = Object.entries(mira).flatMap(([c, r]) => (c.startsWith('mira') ? [r.gana] : []));
export const pagina = de('pagina');
export const corta = de('sinterreno')['sin-terreno.bin:1200'];
const { 'r/foto-0:1200': alAzar, 's2.bin:1200:repite': repite } = de('b');
export const con = repetidas('con');
export const sin = repetidas('sin');
const mundos = todas('examen', '-mundos.csv');
const escapan = mundos.map((m) => m.escapa_con_dos).filter((x) => x > 0.5);
const situaciones = media(mundos.map((m) => m.posiciones));
const mundos2 = todas('otrosmundos', '-mundos.csv');
const otros = de('otrosmundos')['pesos.bin:1200'];
/** De los mundos que salen del generador, uno de cada cuántos tiene más sitios que el tope. */
const deCadaCuantos = (tope) => {
  const mundos = texto(`${DIR}/medidas/sitios.csv`)
    .trim()
    .split('\n')
    .slice(1)
    .map((l) => l.split(',').map(Number));
  const cuantos = (f) => mundos.filter(f).reduce((s, [, n]) => s + n, 0);
  return cuantos(() => true) / cuantos(([sitios]) => sitios > tope);
};
const tope = +texto(`${DIR}/examen.cpp`).match(/MAX_SITIOS_EXAMEN = (\d+)/)[1];
const mayor = Math.max(...mundos.map((m) => m.sitios));
const suyas = unaAUna('examen', 's2.bin:1200');
const minimo = media([...suyas.values()].map((f) => f.minimo * 0.2));
const calculo = todas('examen', '-calculo.csv').filter((f) => f.config === 's2.bin:1200');
const error = media(calculo.map((f) => Math.abs(f.calcula - f.real) * 0.2));
const loMismo = mediana(calculo.map((f) => f.real));
const errorDeSiempre = media(calculo.map((f) => Math.abs(loMismo - f.real) * 0.2));
const dichas = todas('dice', '.csv')
  .map((f) => ({ ...f, tarda: suyas.get(`${f.semilla} ${f.mundo} ${f.partida}`).turnos }))
  .filter((f) => f.tarda > 0);
const dice = media(dichas.map((f) => f.dice * 0.2));
const deMenos = (100 * dichas.filter((f) => f.dice < f.tarda).length) / dichas.length;
/** Segundos de media de cada una en las partidas que ganan las dos. */
const enLasDos = (a, b) => {
  const comunes = [...a.keys()].filter((k) => a.get(k).turnos > 0 && b.get(k).turnos > 0);
  return [comunes.length, ...[a, b].map((m) => media(comunes.map((k) => m.get(k).turnos * 0.2)))];
};
// la red sin afinar, r6.bin: una de las tres semillas está en otra carpeta
const sinAfinar = new Map([...unaAUna('c', 'r6.bin:1200'), ...unaAUna('e', 'r6.bin:1200')]);
const afinar = enLasDos(suyas, sinAfinar);
const seguir = de('f');
const sueltas = (m) => [...m.values()].filter((f) => f.turnos > 0).length;
const zonas = json(`${DIR}/medidas/zonas.json`);
const K = zonas.cuerpos.length; // cuántas cazadoras
const [aciegas, reglaImagina] = [de('ciegas')['mano:1200:0:0'], de('mano')['mano:1200:1:1']];
const bytes = json(`${DIR}/medidas/motor-bytes.json`);

/** Pasos, partidas, jugadas y posiciones valoradas: van al final de cada fichero de pesos. */
const contadores = (f) => {
  const b = lee(`${DIR}/${f}`);
  return { partidas: b.readDoubleLE(b.length - 24), jugadas: b.readDoubleLE(b.length - 16) };
};
const practico = contadores('pesos.bin').partidas;
const pesos = constante('decide/decide-pesos.js', 'RED_DECIDE').fotos.at(-1);
const numeros = suma(pesos.bloques.map(([n]) => n));
/** Los minutos que llevaba un entrenamiento al dar un paso o, sin decir cuál, al acabar. */
const minutos = (f, paso = Infinity) => {
  const l = [...texto(`${DIR}/${f}.log`).matchAll(/^([\d.]+)m paso (\d+)/gm)];
  return +(l.find((m) => +m[2] >= paso) ?? l.at(-1))[1];
};
const registro = (f, paso) => minutos(`registros/${f}`, paso);
// la línea que acaba en esta red (registros/linaje.txt): a hasta el paso 1.780, b hasta el 1.090, c
// hasta el 480, y las dos que afinan
const entreno = suma([
  registro('desde-cero/a', 1780),
  registro('desde-cero/b', 1090),
  registro('desde-cero/c', 480),
  registro('afinar/s'),
  registro('afinar/t'),
]);
const conDescartes =
  suma(['a', 'b', 'c'].map((f) => registro(`desde-cero/${f}`))) +
  suma(['s', 't'].map((f) => registro(`afinar/${f}`))) +
  suma([...'defghij'].map((f) => registro(`lo-que-salio-mal/${f}`)));

// ---------- el mundo grande ----------
const grande = cazaGrande('x');
const [redG, reglaG] = [grande[GRANDE.red], grande[GRANDE.regla]];
const [solaG, unPasoG] = [0, 1].map((futuros) => grande[`g:r/qg.bin:${futuros}`]);
const caza = (x) => x > 0 && x <= 600; // dos minutos
// lo que tarda la red en las dos salidas de la película, con la pantalla de pie y tumbada
const deLaPelicula = Object.values(json(`${DIR}/grande/peli.json`)).flat();
const topeDeEscena = 25;
if (deLaPelicula.some(({ t }) => t * TURNO >= topeDeEscena))
  throw new Error(`una salida de la película pasa de ${topeDeEscena} segundos`);
/** En las mismas salidas: cuántas caza solo la red, cuántas solo la regla, las dos y ninguna. */
const enLasMismas = (red, regla) => {
  const cuantas = { red: 0, regla: 0, dos: 0, ninguna: 0 };
  red.turnos.forEach((x, i) => {
    const [a, b] = [caza(x), caza(regla.turnos[i])];
    cuantas[a ? (b ? 'dos' : 'red') : b ? 'regla' : 'ninguna']++;
  });
  return cuantas;
};
const juntas = enLasMismas(redG, reglaG);
const cien = ({ gana, de }) => (100 * gana) / de;
const [otraPresa, sinRed] = ['g:r/d-20.bin:400', 'mano:400:.15:0'].map((p) => cazaGrande('y', p));
// los ajustes de la mejor regla que han pasado por el examen, y los que se probaron para elegirlo
const ajustes = Object.entries(grande)
  .filter(([quien]) => /^regla(:[\d.]+){3}$/.test(quien))
  .map(([, x]) => x.gana)
  .sort((a, b) => a - b);
const probados = Object.keys(cazaGrande('afina-801')).length;
const JUGADAS = GRANDE.regla.split(':')[3]; // las que compara
const tamanos = [26, 34, 42].map((n) => cazaGrande(`z-${n}`));
/** Quién gana en un tamaño, con el tope que se escribió para el examen: grande/criterio.txt. */
const ganaEn = (t) => {
  const { red, regla } = enLasMismas(t[GRANDE.red], t[GRANDE.regla]);
  if (signos(red, regla) > 0.01) return 'puede ser azar';
  return red > regla ? 'la red' : 'la regla';
};
/** Qué parte de los futuros de cada jugada llega hasta la presa, y hasta la jugada siguiente. */
const hastaDonde = filas(`${DIR}/grande/medidas/hasta-donde.csv.gz`);
const enElMayor = [GRANDE.regla, GRANDE.red].map((quien) =>
  ganaEn(tamanos[2]) === 'la regla' ? tamanos[2][quien].gana : NaN,
);
const sitiosG = [1, 2, 3].flatMap((i) =>
  filas(`${DIR}/grande/medidas/x-42430${i}.csv`).map((f) => f.sitios),
);
const numerosG =
  suma(constante('decide/decide-grande.js', 'DECIDE_GRANDE').bloques.map(([n]) => n)) -
  // huecos que la red no usa
  texto(`${DIR}/grande/exportag.py`).match(/RELLENO = (\d+)/)[1];
// la b empezó de cero, y la c también; d, f y g siguen a la c
const practicoG = suma(['pesos/b.bin', 'final.bin'].map((f) => contadores(`grande/${f}`).partidas));
// cuántas cazadoras y cuántos pasos da la presa por cada uno suyo
const [KG, VG] = texto(`${DIR}/grande/medidas/examen.txt`)
  .match(/K (\d) vel (\d)/)
  .slice(1)
  .map(Number);
const horasG = suma([...'bcdfg'].map((f) => minutos(`grande/registros/${f}`))) / 60;
const NUCLEOS = +texto(`${DIR}/registros/maquina/lscpu.txt`).match(/^CPU\(s\): +(\d+)/m)[1];
// cuántas posiciones tiene un mundo de n sitios: las seis, sin importar cuál es cuál, la presa y
// sus tres pasos
const mundoG = datos('decide', 'web/datos-decide.js').grande.partida.casillas;
const n = [...mundoG].filter((c) => c === '1').length;
let posicionesG = 3 * n;
for (let i = 1; i <= KG; i++) posicionesG *= (n - 1 + i) / i;
// de finales de ajedrez de hasta siete piezas
const AJEDREZ = +texto(`${DIR}/grande/datosg.py`).match(/FINALES_DE_AJEDREZ = (\d+)/)[1];

export default [
  ['v: # si la coge ya, casi # si nunca', [1, 0], 'es la escala con la que contesta la red'],
  ['las # mueven a la vez', [K]],
  ['con el mundo y lo que hay bajo los # cuerpos, calcula cuánto queda', [K + 1]],
  [
    'En el mundo pequeño, # sola red neuronal mueve los # cuerpos azules y también imagina lo que harás tú. Son # números.',
    [1, K, numeros],
  ],
  [
    'Empezaron al azar y nadie le ha enseñado # sola jugada: ha disputado # partidas contra sí misma, en mundos distintos: # minutos en # núcleos y sin tarjeta gráfica.',
    [1, practico, entreno, NUCLEOS],
  ],
  ['Las # líneas gruesas son # de los que acaban ahí.', [K + 1, 1], DISENO],
  ['# segundos antes ya sabe dónde, # de cada # veces.', [2, acierta * 10, 10]],
  ['# segundos antes, «donde está ahora» acierta # de cada 100.', [2, sinAdelantarse * 100]],
  ['Corre el #: cuando llegas, ya no está.', [2], DISENO],
  ...[8, 7, 6, 5, 4, 3, 2, 1].map((s) => ['# s antes', [s], CASO]),
  ['A ${t.seg} segundo${…} de cazarla acierta en ${st.s ? t.aqui : t.ok} de ${t.de}', [], DATOS],
  [
    'En # segundos la presa puede alejarse # casillas.',
    [2, 2 / TURNO], // una por turno
  ],
  ['En # segundos la presa puede alejarse #.', [2, 2 / TURNO]],
  [
    'Segundos antes | Partidas | En el anillo o pegada | La casilla exacta | A # casillas o menos | Decir «donde está ahora» | Error en el tiempo',
    [2],
    CASO,
  ],
  [
    'El error en el tiempo es la mediana de lo que se equivoca el anillo al decir cuánto falta. Cuenta de # en # segundos.',
    [2 * TURNO, 2 * TURNO], // la jugada de ellas, que es una por cada dos de la presa
  ],
  [
    'Son las mismas # salidas del examen, con el programa de esta página a la velocidad de la película.',
    [conAnillo.length],
  ],
  [
    'La perfecta se le escapó en #, que no cuentan.',
    [conAnillo.filter(([turno]) => !turno.caza).length],
  ],
  [
    'En plena partida acierta menos: cuando dice que faltan # segundos, la caza ahí # de cada 100 veces, porque a veces tarda más o se le escapa.',
    [segunDice.dice, (100 * segunDice.acierta) / segunDice.turnos],
  ],
  [
    'Antes de mover, busca: elige una jugada, imagina la respuesta, la valora y vuelve a empezar, hasta # veces, gastando el tiempo en lo que promete.',
    [FUTUROS],
  ],
  ['Es el método de AlphaZero, con # cuerpos que mueven a la vez.', [K]],
  ['Por qué # cuerpos', [K]],
  ['Corres el # que ella.', [2], CASO],
  [
    'Hemos resuelto el duelo entero en los # mundos del examen, unos # de situaciones de media.',
    [mundos.length, situaciones],
  ],
  ['# cuerpos que jueguen perfecto te cogen siempre.', [K]],
  [
    'Con #, en # de los # te escapas desde más del # % de las posiciones, si mueves tú primero. Quítale uno y lo verás.',
    [K - 1, escapan.length, mundos.length, 100 * Math.min(...escapan)],
  ],
  ['Imaginando # futuros antes de cada movimiento | # de #', [FUTUROS, red.gana, red.de]],
  [
    '# repeticiones: redes entrenadas desde cero con la misma receta | #, # y #',
    [con.length, ...con.map((r) => r.con.gana)],
  ],
  [
    '# más, sin darles calculado el terreno que le queda a la presa | #, # y #',
    [sin.length, ...sin.map((r) => r.con.gana)],
  ],
  [
    'Una buena regla escrita a mano, sin red ni imaginación: cerrarle el terreno | # de #',
    [regla.gana, regla.de],
  ],
  [
    'Una regla parecida, imaginando # futuros | # de #',
    [FUTUROS, reglaImagina.gana, reglaImagina.de],
  ],
  [
    'La red mirando # solo paso, con las # a la vez: el mismo trato que la regla | # de #',
    [1, K, enUnPaso.gana, enUnPaso.de],
  ],
  [
    'La red sola, sin imaginar: cada cuerpo elige por su cuenta. En las # repeticiones, #, # y # | # de #',
    [con.length, ...con.map((r) => r.sola.gana), sola.gana, sola.de],
  ],
  [
    'Fuerza bruta: imaginar # futuros a ciegas, sin red ni regla para valorar | # de #',
    [FUTUROS, aciegas.gana, aciegas.de],
  ],
  ['# que van directos a por ella | # de #', [K, examen.directas.gana, examen.directas.de]],
  [
    'Lo que tarda de media. Con la regla a mano, #; la red mirando un paso, #. El mínimo posible es # | # s',
    [regla.segundos, enUnPaso.segundos, minimo, red.segundos],
  ],
  [
    'Su error al calcular cuánto quedaría si los # jugaran perfecto. Diciendo siempre lo mismo sería de # | # s',
    [2, errorDeSiempre, error],
  ],
  [
    'Partidas ganadas a una presa que juega perfecto, con la solución exacta, en # mundos nuevos de hasta # sitios y con # minuto de límite.',
    [mundos.length, tope, 1],
  ],
  ['En otros # mundos, después y en otra máquina, #.', [mundos2.length, otros.gana]],
  [
    'Tal como corre en esta página gana #, y # sin imaginar.',
    [pagina['pagina:1200'].gana, pagina['pagina:0'].gana],
  ],
  [
    'Ahí juega otra red, de # números, entrenada desde cero en unas # horas de # núcleos.',
    [numerosG, horasG, NUCLEOS],
  ],
  ['Mueve a los # cuerpos y también a la luz, que corre el #.', [KG, VG]],
  [
    'En # partidas de # minutos caza #; nuestra mejor regla, contra la misma luz, #.',
    [redG.de, 2, redG.gana, reglaG.gana],
  ],
  ['Lo probamos con # redes entrenadas desde cero.', [1 + con.length + sin.length]],
  [
    'Con ese dato, # ganan #, #, # y #; sin él, # ganan #, # y #.',
    [
      1 + con.length,
      red.gana,
      ...con.map((r) => r.con.gana),
      sin.length,
      ...sin.map((r) => r.con.gana),
    ],
  ],
  ['Hubo otra antes, sin él, que ganó #: se había entrenado menos y no cuenta.', [corta.gana]],
  [
    'Enseñar el pensamiento de una máquina mientras juega es idea de Martin Wattenberg y Marek Walczak, en Thinking Machine (#).',
    [2004],
    AJENO,
  ],
  ['La búsqueda con red propia viene de AlphaZero (Silver y otros, #).', [2018], AJENO],
  [
    'El juego de policías y ladrones es de Nowakowski, Winkler y Quilliot; Aigner y Fromme demostraron en # que, a igual velocidad, # bastan en un grafo plano.',
    [1984, 3],
    AJENO,
  ],
  [
    'Una presa más rápida que sus cazadores: Fomin, Golovach, Kratochvíl, Nisse y Suchan, #.',
    [2010],
    AJENO,
  ],
  ['La luz naranja corre el #.', [2], CASO],
  ['Una IA mueve las # azules.', [K]],
  ['En cada paso imagina # futuros.', [FUTUROS]],
  ['A trazos va el resto: cómo cree la red que seguiríais los #.', [2], DISENO],
  [
    'En su examen la presa juega perfecto. La caza # de # veces.',
    [pagina['pagina:1200'].gana, red.de],
  ],
  ['Otra red, con # cuerpos.', [KG]],
  ['Aquí la presa corre el #.', [VG]],
  ['No podemos calcularlo entero: son # de casos.', [posicionesG]],
  [
    'La red también mueve la presa. Caza # de #; nuestra regla, #.',
    [redG.gana, redG.de, reglaG.gana],
  ],
  ['Sin imaginar, caza # de #. Imaginando, #.', [solaG.gana, solaG.de, redG.gana]],
  ['Mirando # solo paso, la red caza #. Imaginando, #.', [1, unPasoG.gana, redG.gana]],
  ['Llevas # segundos.', [null], AHORA],
  ['# futuros imaginados. Llévale la contraria.', [null], AHORA],
  ['Ahí has perdido # segundos. ${.decide-queda}', [null], AHORA],
  ['Ella sigue pensando: # futuros imaginados.', [null], AHORA],
  ['Lo aprendió sola, en # partidas.', [null], AHORA],
  ['Te ha cazado en # segundos. Es tu mejor huida.', [null], AHORA],
  ['Te ha cazado en # segundos. Tu mejor huida: #.', [null, null], AHORA],
  ['Cazada en # segundos.', [null], AHORA],
  ['Con # cuerpos no le llega.', [K - 1]],
  ['Con #, casi siempre puedes escapar.', [K - 1]],
  ['# cuerpos, la misma inteligencia.', [K - 1]],
  ['Vuelven a ser #. Otra vez puede rodearte.', [K]],
  ['Aquí llevaba # partidas jugadas contra sí misma.', [null], AHORA],
  [
    'En el examen, contra una presa perfecta, así cazó # de # veces.',
    [pagina['pagina:0'].gana, red.de],
  ],
  ['Vuelve a imaginar: # futuros por jugada.', [FUTUROS]],
  [
    'En el examen, contra una presa perfecta, así cazó # de # veces.',
    [pagina['pagina:1200'].gana, red.de],
  ],
  ['Vuelve a imaginar: # futuros antes de cada jugada.', [FUTUROS]],
  ['Se le ha escapado: # segundos.', [45], DISENO],
  ['Cazada en # segundos desde que empezó a imaginar.', [null], AHORA],
  ['Cogida en # segundos. Y sin imaginar nada.', [null], AHORA],
  ['Solo imagina # futuros antes de moverse. Es más fácil escapar.', [null], AHORA],
  ['Has aguantado # segundos. Toca y prueba otra vez.', [null], AHORA],
  ['Lo calculó en el segundo #. Toca y prueba otra vez.', [null], AHORA],
  ['# segundos y no te ha cogido. Toca y prueba otra vez.', [null], AHORA],
  ['dentro de ${sg} segundos', [], AHORA],
  ['te da ${es(numV)} s más', [], AHORA],
  ['ahora cree que aquí, en ${s} s', [], AHORA],
  ['Partidas que ha jugado: ${.decide-o1}', [], DATOS],
  ['Futuros por decisión: ${.decide-o2}', [], AHORA],
  ['Otras ${q} se han quedado a medias y no cuentan', [], AHORA],
  ['Otras ${q} no ha dado tiempo a acabarlas y no cuentan', [], AHORA],
  ['Calcula que te queda${…} ${es(q)}.', [], AHORA],
  ['en ${Math.max(1, Math.round(r * PASO))} s', [], AHORA],
  ['Inventa mundos nuevos, los resuelve enteros y juega cada partida # veces.', [2], DISENO],
  ['En ${…}, imaginando ha cazado ${r.con.bien} de ${n}.', [], AHORA],
  ['Sin imaginar, ${r.sin.bien} de ${n}.', [], AHORA],
  ['Ha tardado ${es(r.segundos)} segundos en tu aparato.${…}', [], AHORA],
  ['No le ha dado tiempo a acabar # partida.', [null], AHORA],
  ['Imaginando ha cazado ${con.bien} de ${con.total}.', [], AHORA],
  ['Sin imaginar, ${sin.bien} de ${sin.total}.', [], AHORA],
  ['caza ${bien} de ${vistas}', [], AHORA],
  ['FUTUROS = #', [FUTUROS]],
  ['Mirando # solo paso, con las # a la vez, la misma red gana #.', [1, K, enUnPaso.gana]],
  ['Son # redes entrenadas desde cero.', [1 + con.length + sin.length]],
  [
    'Con el dato, #, #, # y #; sin él, #, # y #.',
    [red.gana, ...con.map((r) => r.con.gana), ...sin.map((r) => r.con.gana)],
  ],
  ['Corre la # que tú.', [1 / 2], CASO],
  ['# partidas en # mundos que no había visto.', [red.de, mundos.length]],
  ['La presa corre el # y juega con la solución exacta. Límite de # minuto.', [2, 1], CASO],
  [
    'Quedan fuera los mundos de más de # sitios, # de cada # de los que salen del generador.',
    [tope + 1, 1, deCadaCuantos(tope)],
  ],
  [
    'Con los mismos mundos se hicieron después las demás comparaciones, y # sirvió para cambiar la red.',
    [0],
    'es lo que se hizo, y lo cuentan los registros',
  ],
  [
    'Otra regla posterior, que mira qué contestará la presa: el mejor de # ajustes, sin imaginar | # de # | #',
    [MIRA.length, mira['mira:1:8:16'].gana, mira['mira:1:8:16'].de, mira['mira:1:8:16'].segundos],
  ],
  ['Imaginar # futuros con una regla parecida', [FUTUROS]],
  [
    'Lo mismo, y la regla dice también qué jugadas mirar primero | # de # | #',
    [
      rivales['mano:1200:1:.6:5'].gana,
      rivales['mano:1200:1:.6:5'].de,
      rivales['mano:1200:1:.6:5'].segundos,
    ],
  ],
  ['La red mirando # solo paso: el mismo trato que la regla', [1], CASO],
  [
    'Para saber si juega bien se ha resuelto el juego entero en cada mundo del examen: # de situaciones de media.',
    [situaciones],
  ],
  ['Con # cuerpos bien llevados la presa cae siempre.', [K]],
  [
    'Con #, en # de los # mundos se escapa desde más del # % de las posiciones, si mueve ella primero. En #, # bastan.',
    [
      K - 1,
      escapan.length,
      mundos.length,
      100 * Math.min(...escapan),
      mundos.length - escapan.length,
      K - 1,
    ],
  ],
  [
    'Empezó con números al azar y jugó # partidas contra sí misma, moviendo ella a los # cuerpos y también a la presa, en mundos generados al azar.',
    [practico, K],
  ],
  [
    'De cada situación aprende # cosas: qué jugada prefirió después de imaginar y cuánto faltaba, según lo que calculó y cómo acabó la partida.',
    [2],
    DISENO,
  ],
  [
    'Antes de cada movimiento imagina # futuros con su propia red y elige con lo que ve.',
    [FUTUROS],
  ],
  ['# partidas ganadas de #', [sola.gana, sola.de]],
  ['# partidas ganadas de #', [sin[0].con.gana, sin[0].con.de]],
  ['# partidas ganadas de #', [repite.gana, repite.de]],
  [
    'Ayuda: sin él, # redes entrenadas igual ganan #, # y # de #.',
    [sin.length, ...sin.map((r) => r.con.gana), sin[0].con.de],
  ],
  ['# de # partidas se le escapó: # minuto rondándola sin cerrar.', [red.de - red.gana, red.de, 1]],
  [
    'Caza, pero no por el camino más corto: tarda # segundos de media y bastaban #.',
    [red.segundos, minimo],
  ],
  [
    'Cree que juega mejor de lo que juega: antes de empezar calcula # segundos y tarda #.',
    [dice, red.segundos],
  ],
  ['En el # % de las partidas dice de menos.', [deMenos]],
  ['Al calcular cuánto quedaría si los # jugaran perfecto falla # segundos de media.', [2, error]],
  [
    'Respondiendo siempre # se fallaría #: acierta, pero no por mucho.',
    [loMismo * 0.2, errorDeSiempre],
  ],
  [
    'Seguir entrenando la red entera la empeoró: de # partidas ganadas de # a # y #, los # intentos que se midieron en el examen entero.',
    [
      sueltas(sinAfinar),
      sinAfinar.size,
      seguir['r/i.bin:1200'].gana,
      seguir['r/j.bin:1200'].gana,
      Object.keys(seguir).length,
    ],
  ],
  [
    'Salió de ahí congelando lo que ya sabía ver y afinando solo cómo elige y cómo calcula el tiempo: en las # partidas que ganan las #, tarda # segundos en vez de #.',
    [afinar[0], 2, afinar[1], afinar[2]],
  ],
  [
    'Tal como corre en la página, con los números redondeados a # bits, gana # de #.',
    [16, pagina['pagina:1200'].gana, red.de],
  ],
  [
    'El resultado se mueve unas pocas partidas según cómo redondee el procesador: # aquí, # compilado de otra forma.',
    [red.gana, de('sinfma')['src/pesos.bin:1200'].gana],
  ],
  ['En el examen no: las # salen al azar y la presa, donde más aguanta.', [K]],
  [
    '# minutos de entrenamiento con # núcleos de procesador y sin tarjeta gráfica. # números, # kB.',
    [entreno, NUCLEOS, numeros, (2 * numeros) / 1000],
  ],
  ['# minutos cuenta la línea que acaba en esta red.', [entreno]],
  ['Con lo que se descartó por el camino, más de # hora.', [conDescartes / 60]],
  ['Los números, con # bits cada uno, son # kB.', [16, (2 * numeros) / 1000]],
  ['El programa que imagina, otros #.', [bytes / 1000]],
  [
    'La búsqueda guiada por una red que aprende jugando sola es de AlphaZero (Silver y otros, #).',
    [2018],
    AJENO,
  ],
  [
    'Enseñar lo que piensa una máquina mientras juega: Thinking Machine, de Martin Wattenberg y Marek Walczak (#).',
    [2004],
    AJENO,
  ],
  [
    'Aigner y Fromme (#) demostraron que, a igual velocidad, # bastan en un grafo plano.',
    [1984, 3],
    AJENO,
  ],
  [
    'Una presa más rápida que sus cazadores: Fomin, Golovach, Kratochvíl, Nisse y Suchan (#).',
    [2010],
    AJENO,
  ],
  ['Partidas de práctica | Gana, de #', [de('c')['r/foto-300:1200'].de]],
  ['Recibe | a qué distancia está cada sitio de los # cuerpos', [K + 1]],
  [
    'Costó | # minutos en # núcleos, sin tarjeta gráfica. Pesa # kB',
    [entreno, NUCLEOS, (2 * numeros) / 1000],
  ],
  ['la cazó en ${num(x, 1)} s', [], DATOS],
  // la entrada: imaginando y sin imaginar
  ['# de # partidas ganadas', [pagina['pagina:1200'].gana, red.de]],
  ['# de # partidas ganadas', [pagina['pagina:0'].gana, red.de]],
  ['# de # ganadas', [pagina['pagina:1200'].gana, red.de]],
  ['# de # ganadas', [pagina['pagina:0'].gana, red.de]],
  ['# números para cazarte.', [numeros]],
  [
    'Es la red de # cazadoras, entera: cada luz son # números suyos.',
    [K, 2],
    'es cómo se reparten los números en el dibujo',
  ],
  ['La del mundo grande tiene #.', [numerosG]],
  [
    'Es la red de # cazadoras, entera: cada luz son # números suyos.',
    [K, 8],
    'es cómo se reparten los números en el dibujo',
  ],
  ['La red, a # solo paso', [1], CASO],
  [
    'Mundo pequeño: la regla falla #. Otra mejor, #. La red, #.',
    [regla.de - regla.gana, red.de - Math.max(...MIRA), red.de - red.gana],
  ],
  ['Es la red de # cazadoras, en # partidas contra una presa que no se equivoca.', [K, red.de]],
  [
    'Mirando # solo paso, como la regla, gana #: es imaginar lo que le quita los fallos.',
    [1, enUnPaso.gana],
  ],
  ['Es la red de # cazadoras, en # partidas.', [K, red.de]],
  ['Mirando # solo paso, como la regla, gana #.', [1, enUnPaso.gana]],
  [
    'Otra posterior, que mira qué contestará la presa, gana entre # y #, según se ajuste.',
    [Math.min(...MIRA), Math.max(...MIRA)],
  ],
  [
    'Otras # redes con la misma receta ganan #, # y #.',
    [con.length, ...con.map((r) => r.con.gana)],
  ],
  [
    'Redondeada para esta página, que es como se ve en la película, la nuestra gana #.',
    [pagina['pagina:1200'].gana],
  ],
  ['Le quitamos # solo dato: de # a #.', [1, red.gana, sin[0].con.gana]],
  ['con ese dato, de #', [con[0].con.de]],
  ['sin ese dato, de #', [sin[0].con.de]],
  ['# redes entrenadas desde cero con la misma receta.', [1 + con.length + sin.length]],
  ['A # no les dijimos cuánto terreno le queda a la presa.', [sin.length]],
  ['${…} Gana ${q[3].gana} de ${ST.de}', [], DATOS],
  [
    '# repeticiones ganan las #, pero cambiarla ahora sería elegir mirando el examen.',
    [con.filter((r) => r.con.gana === r.con.de).length, con[0].con.de],
  ],
  ['Otra anterior, sin el dato, ganó #: había practicado menos y no cuenta.', [corta.gana]],
  ['De # partidas perdió #. Es la de arriba.', [red.de, red.de - red.gana]],
  ['De ${n} partidas perdió ${lost}. Son las de arriba.', [], DATOS],
  ['Cada luz es una partida contra una presa que corre el # y no se equivoca nunca.', [2], CASO],
  ['Sin imaginar gana ${fi[1].gana} de ${n}.', [], DATOS],
  ['# min', [1], CASO],
  ['Gana ${f.gana} de ${f.de}', [], DATOS],
  ['Una cazadora perfecta, ${num(Q.examen.minimo, 1)}.', [], DATOS],
  ['Mínimo posible: ${num(Q.examen.minimo, 1)} s', [], DATOS],
  ['Partida ${q + 1} ${…} Lo mínimo posible: ${num(p.minimo[q], 1)} s', [], DATOS],
  ['Se le escapó durante # minuto', [1], CASO],
  ['La cazó en ${num(s, 1)} s', [], DATOS],
  ['Sin imaginar gana # de #. Imaginando, #.', [sola.gana, sola.de, red.gana]],
  ['de ${n} ganadas', [], DATOS],
  ['La misma red y las mismas # partidas.', [red.de]],
  [
    'En cada columna imagina los mismos # futuros por jugada y juega las mismas # partidas.',
    [FUTUROS, de('c')['r/foto-300:1200'].de],
  ],
  ['Recién nacida no gana #.', [alAzar.gana]],
  ['Tras ${num(QV.x[k])} partidas de práctica gana ${QV.y[k]} de ${NP}', [], DATOS],
  [
    'Desde # este examen ya no distingue cuál es mejor.',
    [contadores('registros/fotos/foto-16870').partidas],
  ],
  [
    'Afinar solo cómo elige y cómo calcula el tiempo bajó la caza de # a # segundos.',
    [afinar[2], afinar[1]],
  ],
  ['En el mundo pequeño, contra # no hay escapatoria.', [K]],
  ['Contra #, casi siempre la hay.', [K - 1]],
  [
    'Lo sabemos porque estos mundos sí los resolvimos enteros, con la presa al #: # de situaciones de media.',
    [2, situaciones],
  ],
  ['Solo #', [K - 1]],
  ['Se escapa desde # de # sitios.', [zonas.escapan, zonas.sitios]],
  ['Cae desde los # sitios.', [zonas.sitios]],
  ['En # de los # mundos del examen, # no bastan.', [escapan.length, mundos.length, K - 1]],
  ['Jugando perfecto aguanta ${num(EM.tres[c] * 0.2, 1)} s', [], DATOS],
  ['De # partidas perdió #. Esta.', [red.de, red.de - red.gana]],
  ['De ${n} partidas perdió ${lost}. Esta es #.', [1], DATOS],
  ['# minuto entero rondándola, sin cerrar.', [1], CASO],
  ['Se ve a # veces su velocidad.', [6], DISENO],
  ['las # cazadoras', [K]],
  ['Esta la ganó en ${num(fm.ganada.segundos)} segundos.', [], DATOS],
  ['En # partidas, la red caza #.', [redG.de, redG.gana]],
  ['Nuestra mejor regla escrita a mano, #.', [reglaG.gana]],
  [
    'El mundo tiene # de posiciones: unas # veces los finales de ajedrez de hasta # piezas, los mayores calculados enteros.',
    [redondea(posicionesG, 1e14), posicionesG / AJEDREZ, 7],
  ],
  [
    'La red caza # de #. Nuestra mejor regla, #. Hay # de posiciones.',
    [redG.gana, redG.de, reglaG.gana, redondea(posicionesG, 1e14)],
  ],
  [
    'Hay # de posiciones, unas # veces los finales de ajedrez de hasta # piezas.',
    [redondea(posicionesG, 1e14), posicionesG / AJEDREZ, 7],
  ],
  ['Se ve a # veces su velocidad.', [4], DISENO],
  ['Es otra red, con # cuerpos y # minutos por partida.', [KG, 2]],
  ['En # minutos no la coge.', [2], CASO],
  ['Ella mueve a la presa las # veces.', [2], CASO],
  ['La red caza # de #. La regla, #.', [redG.gana, redG.de, reglaG.gana]],
  ['${(s / 60) | 0} min${…}', [], AHORA],
  ['cazada en ${l}', [], AHORA],
  ['huye ${l}', [], AHORA],
  [
    'En el mundo grande de la película, la salida está elegida: la regla, en # minutos, no la caza, y la red sí, en menos de # segundos, para que quepa en la escena.',
    [2, topeDeEscena],
    'es el tope; que lo cumplen las salidas de la película se comprueba arriba, con peli.json',
  ],
  [
    'La salida que ves está elegida: la regla no la caza y la red sí, en menos de # segundos, para que quepa en la escena.',
    [topeDeEscena],
    'es el tope; que lo cumplen las salidas de la película se comprueba arriba, con peli.json',
  ],
  [
    'En el examen, de # salidas, solo la red caza en # y solo la regla en #, y la red tarda # segundos de media.',
    [redG.de, juntas.red, juntas.regla, redG.segundos],
  ],
  [
    'En el examen, solo la red caza en # salidas y solo la regla en #, y la red tarda # segundos de media.',
    [juntas.red, juntas.regla, redG.segundos],
  ],
  ['Aquí todo va a más del # de velocidad: el rótulo cuenta segundos de partida.', [2], DISENO],
  [
    'En la película, el mundo grande va a más del # de velocidad: el rótulo cuenta segundos de partida.',
    [2],
    DISENO,
  ],
  ['La presa corre el # y la mueve la misma red: no hay solución con la que comparar.', [VG]],
  ['Esta es # de las # partidas que solo gana la red.', [1, juntas.red]],
  ['Otra red: mueve a las # y a la presa.', [KG]],
  ['# de las # partidas que gana la red y no la regla.', [1, juntas.red]],
  ['Con la regla a mano, sigue suelta a los # minutos.', [2], CASO],
  ['Con ${q}, cazada en ${dura(j)} s.', [], AHORA],
  ['A ${q} se le escapa.', [], AHORA],
  ['Partidas jugadas aquí: ${T.n}.', [], AHORA],
  ['Caza la red en ${T.a} y la regla en ${T.b}.', [], AHORA],
  ['En nuestras ${GD.de}, ${F[0].gana} y ${F[1].gana}.', [], DATOS],
  [
    'El mundo, la salida y las # partidas salen ahora de tu aparato: primero juega una y después la otra.',
    [2],
    CASO,
  ],
  ['las # cazadoras', [KG]],
  [
    '# partidas en # mundos nuevos de # por # casillas, con entre # y # sitios.',
    [redG.de, redG.mundos.size, 30, 18, Math.min(...sitiosG), Math.max(...sitiosG)],
  ],
  [
    'La misma salida para todas y # minutos de límite; en el otro examen es #, pero su mayor mundo tiene # sitios.',
    [2, 1, mayor],
  ],
  ['La presa la mueve la misma red, imaginando # futuros por paso.', [400], CASO],
  [
    'La red imagina # futuros por jugada, más anchos que hondos: en # partidas aparte, # de cada 100 llegan a mover a la presa y #, a la jugada siguiente de las #.',
    [
      FUTUROS,
      new Set(hastaDonde.map((j) => j.semilla)).size,
      100 * media(hastaDonde.map((j) => j.llegan_a_la_presa)),
      100 * media(hastaDonde.map((j) => j.llegan_a_la_siguiente)),
      KG,
    ],
  ],
  [
    'Mirando # solo paso, prueba las jugadas de las # cambiándolas de # en # y se queda con la que mejor valora; sin imaginar, cada una hace la que prefiere.',
    [1, KG, 2, 2],
    'es cómo juega el programa del examen: medirg.cpp, con u2',
  ],
  [
    'En # salidas solo caza la red; en #, solo la regla; en #, las #, y en #, #.',
    [juntas.red, juntas.regla, juntas.dos, 2, juntas.ninguna, 0],
  ],
  [
    'Si la presa la mueve una red anterior: la red, # de #; la regla, #.',
    [otraPresa[GRANDE.red].gana, otraPresa[GRANDE.red].de, otraPresa[GRANDE.regla].gana],
  ],
  [
    'Si la mueve un programa que busca sin red: la red, # de #; la regla, #.',
    [sinRed[GRANDE.red].gana, sinRed[GRANDE.red].de, sinRed[GRANDE.regla].gana],
  ],
  [
    'La regla se afinó después del examen, en # búsquedas con # ajustes cada una y partidas de otros sorteos.',
    [2, probados],
  ],
  ['Por este han pasado # ajustes, que cazan #, #, # y #.', [ajustes.length, ...ajustes]],
  [
    'Los finales de ajedrez de hasta # piezas son # posiciones, según los recuentos de Kirill Kryukov.',
    [7, AJEDREZ],
  ],
  ['Nuestra mejor regla a mano: compara # jugadas por lo que contestará la presa', [+JUGADAS]],
  ['La misma regla, comparando #', [+GRANDE.sinAfinar.split(':')[3]]],
  ['La red, imaginando # futuros', [FUTUROS]],
  ['La regla de antes, imaginando # futuros', [FUTUROS]],
  ['La red, mirando # solo paso', [1], CASO],
  ['Desde cero, jugando contra sí misma: unas # partidas.', [practicoG]],
  ['La misma red mueve a las # y a la presa.', [KG]],
  [
    'Cuanto mayor es el mundo, más se le escapa: de # partidas caza # en mundos de # por # casillas, # en los de # por # y # en los de # por #.',
    [
      tamanos[0][GRANDE.red].de,
      tamanos[0][GRANDE.red].gana,
      26,
      16,
      tamanos[1][GRANDE.red].gana,
      34,
      20,
      tamanos[2][GRANDE.red].gana,
      42,
      26,
    ],
  ],
  [
    'La regla, #, # y #: en los más grandes gana ella, y en los otros # la diferencia puede ser azar.',
    [
      ...tamanos.map((t) => t[GRANDE.regla].gana),
      tamanos.filter((t) => ganaEn(t) === 'puede ser azar').length,
    ],
  ],
  ['Sin imaginar, la red sola caza # de #.', [solaG.gana, solaG.de]],

  // el marcador
  ...['todavía', 'aún'].map((cuanto) => [
    `En uno ${cuanto} mayor gana la regla: # a #, de # partidas.`,
    [...enElMayor, tamanos[2][GRANDE.regla].de],
  ]),
  [
    '«Caza»: en el mundo pequeño, la mejor regla gana # partidas de # y la red, #.',
    [Math.max(...MIRA), red.de, red.gana],
  ],
  [
    'Caza. Atrapa en el mundo grande | # # de # | # # de #, nuestra mejor regla a mano',
    [cien(redG), redG.gana, redG.de, cien(reglaG), reglaG.gana, reglaG.de],
  ],

  [
    'La red se ha entrenado # sola vez: no sabemos cuánto cambiaría al repetirlo.',
    [1],
    'es lo que se hizo',
  ],
  ['Unas # horas de # núcleos de servidor, sin tarjeta gráfica.', [horasG, NUCLEOS]],
  [
    'Son # números; con el motor, unos # kB.',
    [numerosG, lee('web/decide-grande.js').length / 1000],
  ],
  ['Antes de cada paso imagina hasta # futuros. Quítaselos y compara.', [FUTUROS]],
  [
    'Partida ${k + 1} Imaginando, ${q(p.imaginando[k])} Sin imaginar, ${q(p.red_sola[k])}',
    [],
    DATOS,
  ],
];
