// Las frases de la que escribe. Parecido: las células que se ven donde deben, entre todas las que
// se ven o deberían verse.
import fs from 'node:fs';
import vm from 'node:vm';
import zlib from 'node:zlib';
import { datos, lee, ruta, texto } from '../comun.mjs';
import {
  AHORA,
  AJENO,
  cada,
  CASO,
  DATOS,
  DISENO,
  filas,
  json,
  media,
  REGISTROS,
  suma,
} from './medidas.mjs';

const DIR = 'entrenamiento';
const UMBRAL = json(`${DIR}/examen/examen.json`).umbral;

// ---------- el examen: 36 formas, 64 heridas en cada una ----------
/** Los casos de una red en un paso. «A» lleva una herida en el paso 100; «B», no. */
const examen = (f) => {
  const l = filas(f);
  return (paso, brazo = 'A') => {
    const son = l.filter((x) => x.brazo === brazo && x.paso === paso);
    // si la herida no se llevó nada de la forma, no hay nada que reponer: lleva un -1
    const repuestos = son.map((x) => x.repuesto).filter((x) => x >= 0);
    return {
      son,
      casos: son.length,
      parecido: media(son.map((x) => x.parecido)),
      bien: son.filter((x) => x.parecido >= UMBRAL).length,
      seLee: son.filter((x) => x.se_lee_como === x.forma).length,
      repone: 100 * media(repuestos),
    };
  };
};
/** En qué vuelta estaba la red de un examen: lo dice su primera línea. */
const vueltaDe = (f) =>
  +zlib
    .gunzipSync(lee(`${DIR}/${f}.csv.gz`))
    .toString()
    .match(/vuelta (\d+)/)[1];
const oficial = (f) => examen(`${DIR}/sueno/oficial/${f}.csv.gz`);
const [laDeLaPagina, despierta, soloCrecerDuerme, soloCrecer] = [
  'con_duerme',
  'con_despierta',
  'sin_duerme',
  'sin_despierta',
].map(oficial);
// con la regla de antes, en la que a las células de la herida se las avisaba
const avisadas = examen(`${DIR}/sueno/avisadas/con_duerme.csv.gz`);
const curada = laDeLaPagina(200);
export const final = laDeLaPagina(2000);
const { casos } = final;
const HERIDA = Math.min(
  ...filas(`${DIR}/sueno/oficial/con_duerme.csv.gz`).flatMap((x) =>
    x.brazo === 'A' ? [x.paso] : [],
  ),
);
const FIN = 2000;
const TRAS = FIN - HERIDA; // pasos después de la herida
// de las que solo practicaron crecer, cuántas cambian algo entre las dos últimas medidas
const alAcabar = [1500, FIN].map((paso) =>
  soloCrecerDuerme(paso).son.map((x) => [x.parecido, x.perdida, x.visibles, x.repuesto].join()),
);
const seMovian = alAcabar[0].filter((x, i) => x !== alAcabar[1][i]).length;
const recien = filas(`${DIR}/sueno/oficial/recien_con_duerme.csv.gz`);
const recienHerida = media(recien.map((x) => x.base_parecido));
export const FORMAS = new Set(recien.map((x) => x.forma)).size;
const yaSeReconocian = recien.filter((x) => x.se_lee_recien_herida === x.forma).length;
const HERIDAS = casos / FORMAS;
// las heridas que se llevaron la forma entera
const arrasadas = curada.son.filter((x) => x.base_parecido === 0);
const vuelven = arrasadas.filter(
  (x) => final.son.find((y) => y.forma === x.forma && y.rep === x.rep).parecido >= UMBRAL,
);
const conRadio = (desde) =>
  media(curada.son.filter((x) => x.radio >= desde && x.radio < desde + 2).map((x) => x.parecido));
const deForma = (forma, { son }) => son.filter((x) => x.forma === forma);
const radios = final.son.map((x) => x.radio);
const RADIOS = [Math.floor(Math.min(...radios)), Math.ceil(Math.max(...radios))];
const formas = [...new Set(final.son.map((x) => x.forma))];
const pequenas = new Set(arrasadas.map((x) => x.forma));
const dePeorAMejor = (fs) =>
  fs.map((f) => media(deForma(f, final).map((x) => x.parecido))).sort((a, b) => a - b);
const peores = [
  ...dePeorAMejor([...pequenas]),
  ...dePeorAMejor(formas.filter((f) => !pequenas.has(f))).slice(0, 6),
];

// ---------- doce heridas seguidas: la pasada de la que salen las cifras de la página ----------
const seguidas = filas(`${DIR}/sueno/seguidas/de-la-pagina/salida.csv`).map((x) => ({
  parecido: x.parecido,
  seReconocen: x.se_reconocen_de_cada_100,
}));
const LAS_DE_LA_FRASE = [1, 3, 5, 12];
const DOCE = seguidas.length - 1; // la primera fila es de antes de la primera herida
const seReconocenTrasDoce = seguidas[DOCE].seReconocen;

// ---------- el marcador ----------
// contra otra nuestra que solo practicó crecer. Las dos se duermen: con la misma regla se examinan
const rival = soloCrecerDuerme(FIN);
const cien = ({ seLee, casos: de }) => (100 * seLee) / de;
const recienHeridas = (100 * yaSeReconocian) / recien.length;

// ---------- las tres redes del ensayo, en la vuelta 30.000 ----------
export const [ensayo, soloMemoria, soloNacer] = ['con', 'memoria', 'sin'].map((f) =>
  examen(`${DIR}/examen/casos_${f}.csv.gz`),
);
export const repetidas = [1, 2].map((i) =>
  examen(`resultados/desde-cero/escribe-${i}/casos.csv.gz`),
);
export const [averiasPrimero, crecerPrimero] = ['orden_desde_cero', 'orden_despues'].map((f) =>
  examen(`${DIR}/examen/${f}.csv.gz`),
);

/** Cuánto se parece cada forma a ella misma corrida una célula: la media, de lado y hacia abajo. */
const corrida = (() => {
  const ventana = {};
  vm.runInNewContext(texto('web/objetivos.js'), { window: ventana });
  const { S, usadas, mascara } = ventana.ESCRIBE_OBJETIVOS;
  const bits = Buffer.from(mascara, 'base64');
  const se = (i) => (bits[i >> 3] >> (i & 7)) & 1;
  // van seguidas, una por cada forma de `usadas`
  const parecidos = usadas.flatMap((_, forma) =>
    [1, S].map((paso) => {
      let [juntas, alguna] = [0, 0];
      for (let i = 0; i < S * S; i++) {
        const [a, b] = [i, i - paso].map((j) => (j < 0 ? 0 : se(forma * S * S + j)));
        juntas += a & b;
        alguna += a | b;
      }
      return juntas / alguna;
    }),
  );
  return parecidos.reduce((a, b) => a + b) / parecidos.length;
})();

// ---------- las placas del símbolo ----------
const [placas, placasSolo, despiertas] = ['con', 'sin', 'con_despiertas'].map((f) =>
  json(`${DIR}/nuevared/placas/${f}.json`),
);
const llegan = (l) => l.filter((x) => x >= UMBRAL).length;

// ---------- los números y lo que costó ----------
const RED = vm.runInNewContext(`${texto('web/red.js')};RED`);
const entre = (t, r) => +t.match(r)[1];
const nca = texto(`${DIR}/nca.cpp`);
// las 46 formas que guarda la red y, de ellas, las que se entrenaron
const LETRAS = [...texto(`${DIR}/mira.py`).match(/^LETRAS = "(.*)"$/m)[1]];
const [logotipo, ...marca] = ['⊕', 'e', 'r', 'c', 'l'].map((x) => LETRAS.indexOf(x));
export const FORMAS_DE_ANTES = LETRAS.length - 1 - marca.length; // sin el logotipo ni la marca
export const PLACAS = entre(texto(`${DIR}/mira.py`), /^PLACAS = (\d+)$/m);
export const GENES = RED.H;
const guardados = Buffer.from(RED.b64, 'base64').length / 2;
const numeros = guardados - GENES * LETRAS.length;
const kb = (2 * guardados) / 1000;
/** Lo que dice el reloj de un registro al acabar, sumando las veces que se siguió. */
const minutosDe = (f) => {
  const l = [...texto(`${DIR}/${f}.log`).matchAll(/^(\d+) perdida.* ([\d.]+)m\b/gm)];
  return suma(l.filter((m, i) => !(+m[2] <= +l[i + 1]?.[2])).map((m) => +m[2]));
};
const ultimaVuelta = (f) =>
  Math.max(...[...texto(`${DIR}/${f}.log`).matchAll(/^(\d+) perdida/gm)].map((m) => +m[1]));
const alPrincipio = minutosDe('registros/p');
const lasDeAhora = minutosDe('nuevared/tren/con') + minutosDe('nuevared/junta/con');
const minutos = minutosDe('registros/c') + lasDeAhora;
const minutosPlacas =
  entre(texto(`${DIR}/placas/LEEME.md`).replace(/(\d),(\d)/g, '$1.$2'), /^([\d.]+) minutos/m) +
  minutosDe('nuevared/placas/con');
export const [VUELTAS, HASTA, DESDE_AVERIAS] = [
  'nuevared/junta/con',
  'registros/c',
  'registros/p',
].map(ultimaVuelta);
const SALTO = entre(texto('web/vida.js'), /SALTO = ([\d.]+)/);
const intentosDeDurar = fs
  .readdirSync(ruta(`${DIR}/registros/intento-larga-vida`))
  .filter((f) => f.endsWith('.log')).length;
const tirada = ultimaVuelta('registros/intento-fallido/c');
const VIGILIA = entre(texto('web/vida.js'), /const VIGILIA = (\d+)/);
const deTipo = (r) => RED.usadas.filter((i) => r.test(LETRAS[i])).length;
const [mayusculas, signos] = [deTipo(/[A-Z]/), deTipo(/[^A-Za-z⊕]/)];
// las redes de la página, en los momentos que se guardaron
const MOMENTOS = texto(`${DIR}/momentos/lista.txt`)
  .trim()
  .split('\n')
  .map((l) => +l.split(' ')[0]);

/** El logotipo de una pieza en un paso: su parecido y cuántas veces llega al umbral. */
const enUnaPieza = (en) => {
  const l = deForma(logotipo, en).map((x) => x.parecido);
  return [media(l), llegan(l)];
};
const [unaPieza, unaPiezaCurada, unaPiezaFinal] = [laDeLaPagina(HERIDA), curada, final].map(
  enUnaPieza,
);
const unaPiezaHerida = media(
  recien.filter((x) => x.forma === logotipo).map((x) => x.base_parecido),
);
/** Las nueve placas: su parecido en cada momento, cuántas llegan y qué parte vuelve. */
const enPlacas = (o) => [
  ...['p100', 'herida', 'p200', 'p2000'].map((k) => media(o[k])),
  llegan(o.p2000),
  o.p2000.length,
  100 * media(o.repuesto),
];
// un ejemplo de cada red del ensayo: lo saca entrenamiento/datos_hitos.py con sus pesos
const vidas = datos('entrenamiento', 'web/datos-crece-formas.js').vidas;
const EJEMPLO =
  'se lee de la propia página, web/datos-crece-formas.js: es un ejemplo que saca entrenamiento/datos_hitos.py con los pesos guardados, y aquí no se vuelve a contar';
const PASOS_DE_VIDA = vidas[0].pasos.map((q) => q.p).filter(Number);
const vida = (red) =>
  vidas.find((v) => v.red === red).pasos.flatMap((q) => (q.iou === undefined ? [] : [100 * q.iou]));

export default [
  // la obra
  ['Cada copia solo ve a las # que tiene al lado.', [8], DISENO],
  ['La que escribe: # copias de la misma red.', [null], AHORA],
  ['# sabe que está escribiendo un nombre.', [0], 'a cada célula solo se le dice qué letra toca'],
  ['# copia sabe dónde está.', [0], 'a cada célula solo se le dice qué letra toca'],
  ['A esta la rompimos # de veces al entrenarla. Por eso se cura.', [HASTA - DESDE_AVERIAS]],
  ['# redes iguales.', [2], DISENO],
  ['Al nacer no sabía escribir. Lleva # vueltas aprendiendo.', [MOMENTOS[0]]],
  ['# copias escriben a Calderón. # sabe leer.', [null, 0], AHORA],
  ['Le has cambiado # de sus # números.', [null, numeros], AHORA],
  ['# números, más # que le dicen qué letra toca.', [numeros, GENES]],
  [
    'En cada paso, cada una mira su estado y el de sus # vecinas, y decide cómo cambiar.',
    [8],
    DISENO,
  ],
  ['Vivas ahora | #', [null], AHORA],
  ['Pasos dados | #', [null], AHORA],
  ['Multiplicaciones hechas en tu pantalla | #', [null], AHORA],
  [
    'Entrenada desde cero para esta página, con # núcleos de procesador como mucho y sin tarjeta gráfica.',
    [4],
    'los tiene la máquina; de los 78 minutos, 56 los compartió con otra red',
  ],
  [
    'Todo ocurre en tu navegador: no hay servidor, y la red no guarda # imagen.',
    [0],
    'en web/red.js solo hay números',
  ],
  [
    'La idea de base es de Mordvintsev y otros, «Growing Neural Cellular Automata» (Distill, #).',
    [2020],
    AJENO,
  ],
  ['si ni ella ni sus # vecinas están vivas, muere', [8], DISENO],
  ['la # de las veces descansa: nadie marca el compás', [0.5], DISENO],
  ['la red: lo que ve pasa por # neuronas y sale lo que decide cambiar', [GENES]],
  [
    '---- y su reloj, aparte: esta regla la escribimos nosotros, no la ha aprendido la red recién nacida, o su luz acaba de dar un salto: # pasos despierta. nadie le avisa de una herida: la nota ella',
    [VIGILIA],
  ],
  ['y en cada paso le queda uno menos. A #, duerme', [0], DISENO],
  ['Ahora mismo: # vueltas de prueba y error.', [VUELTAS]],
  ['En la vuelta ${n} de ${…}.', [], AHORA],
  [
    'se queda con lo suyo o con lo de la vecina más despierta, menos #',
    [entre(texto('web/vida.js'), /vecina > 0u \? vecina - (\d+)u/)],
  ],
  ['¿Sigue siendo la misma letra # pasos después?', [TRAS]],
  ['¿Está como el original # pasos después?', [TRAS]],
  ['formas con un parecido de # o más', [UMBRAL]],

  // por qué es así
  ['La que además las vio se queda en #.', [ensayo(FIN, 'B').parecido]],
  ['Las # con memoria larga: solo cambian las averías.', [2], DISENO],
  [
    'Vuelven a su sitio # de cada 100 células arrancadas, frente a #.',
    [ensayo(200).repone, soloMemoria(200).repone],
  ],
  ['La que solo practicó crecer repone #, pero luego se deshace.', [soloNacer(200).repone]],
  [
    'Sin tocarla, en el paso # la que las vio se conserva peor, # frente a #.',
    [FIN, ensayo(FIN, 'B').parecido, soloMemoria(FIN, 'B').parecido],
  ],
  [
    'Pero no se puede achacar a las averías: las # repetidas desde cero, que también las vieron, se quedan en # y #.',
    [repetidas.length, ...repetidas.map((en) => en(FIN, 'B').parecido)],
  ],
  [
    'La que empezó con averías se paró en la vuelta # y se tiró; se compara con la otra en la #.',
    [tirada, vueltaDe('examen/orden_despues')],
  ],
  ['Es # sola tirada de cada una.', [1], DISENO],
  [
    'De # dibujos, y de nada más: las # letras mayúsculas, # signos, el logotipo de Ercel y las letras e, r, c, l de la marca.',
    [FORMAS, mayusculas, signos],
  ],
  ['En cada vuelta crecen # a la vez, entre # y # pasos.', [10, 40, 66], REGISTROS],
  ['A # célula se le dice qué parte le toca.', [0], DISENO],
  ['# parecido (# es idéntica)', [soloNacer(FIN, 'B').parecido, 1]],
  [
    'Averías: en # de cada # prácticas, como mucho, se le borra un disco antes de seguir.',
    [3, 10],
    'lo hace prepara, en entrenamiento/nca.cpp, con diez hojas por vuelta',
  ],
  ['# parecido (# es idéntica)', [soloMemoria(200).parecido, 1]],
  ['Primero solo crecer, # vueltas. Después, las averías.', [DESDE_AVERIAS]],
  ['# parecido (# es idéntica)', [averiasPrimero(60, 'D').parecido, 1]],
  ['Los # números de cada forma sí los ha aprendido ella.', [GENES]],
  [
    'Una célula se apaga si ni ella ni # de sus # vecinas pasa de # de opacidad.',
    [0, 8, 0.1],
    DISENO,
  ],
  [
    'Tras la herida el parecido medio vuelve a #, no al # de recién crecida, y solo # de # llegan a #.',
    [curada.parecido, laDeLaPagina(HERIDA).parecido, final.bien, casos, UMBRAL],
  ],
  ['En el paso # se le hace una herida.', [HERIDA]],
  [
    'Sin la regla, a los # pasos de la herida baja a #; sin tocarla, a #.',
    [TRAS, despierta(FIN).parecido, despierta(FIN, 'B').parecido],
  ],
  [
    'Y la regla sola no basta: con ella, la que solo practicó crecer acaba en #: casi siempre se duerme, pero ya estropeada, y # de # veces aún se movía al final.',
    [soloCrecerDuerme(FIN).parecido, seMovian, casos],
  ],
  ['Se intentó # veces que aprendiera a durar sin la regla, y no salió.', [intentosDeDurar]],
  [
    '# heridas de # no dejaron # célula a la vista y # volvió a estar bien: como mucho, rebrotó un trozo.',
    [arrasadas.length, casos, 0, vuelven.length],
  ],
  [
    'El logotipo de una pieza nunca le sale perfecto: # recién crecido, y # de las # veces llega a #.',
    [unaPieza[0], unaPieza[1], HERIDAS, UMBRAL],
  ],
  [
    'Por eso en la obra el símbolo son # placas, cada una con su célula: # y # de #.',
    [PLACAS, media(placas.p100), llegan(placas.p100), placas.p100.length],
  ],
  [
    'Al símbolo, dormirse le resta: tras una herida acaban casi idénticos # de #; sin dormirse, #.',
    [llegan(placas.p2000), placas.p2000.length, llegan(despiertas.p2000)],
  ],
  [
    'Lo que peor acaba es lo que cabe casi entero en una herida: acento #, punto # y tilde #. Después, logotipo #, c #, r #, ¿ #, C #, e #.',
    peores,
  ],
  [
    'Con radio de # a # células el parecido vuelve a #; con radio de # a #, a #.',
    [10, 12, conRadio(10), 4, 6, conRadio(4)],
  ],
  ['Las # primeras vueltas, # minutos, con # núcleos.', [DESDE_AVERIAS, alPrincipio, 4], REGISTROS],
  ['Los kB incluyen # formas que se guardan pero no se entrenaron.', [LETRAS.length - FORMAS]],
  [
    'Los últimos # minutos, con # núcleos y de la vuelta # a la #, son para las # letras de la marca y para practicar durmiéndose; las # placas del símbolo, aparte.',
    [lasDeAhora, 4, HASTA, VUELTAS, marca.length, PLACAS],
    REGISTROS,
  ],
  [
    'Autómatas celulares neuronales, con su memoria larga y sus averías: Mordvintsev, Randazzo, Niklasson y Levin, «Growing Neural Cellular Automata», Distill, #.',
    [2020],
    AJENO,
  ],
  ['Recibe | lo que llevan ella y sus # vecinas', [8], DISENO],
  [
    'Aprendió | creciendo # de veces desde una célula y comparándose con la letra. El programa que la entrena es nuestro',
    [VUELTAS],
  ],
  [
    '${…}, herida ${(k % re) + 1} # pasos después ${…} Si solo practicó crecer y no se duerme, ${…}',
    [TRAS],
    DATOS,
  ],
  [
    'Con heridas seguidas como la del examen, el parecido medio va de # a # tras #, # tras #, # tras # y # tras #. Se reconocen #, #, # y # de cada 100.',
    [
      seguidas[0].parecido,
      ...LAS_DE_LA_FRASE.flatMap((heridas) => [seguidas[heridas].parecido, heridas]),
      ...LAS_DE_LA_FRASE.map((heridas) => seguidas[heridas].seReconocen),
    ],
  ],

  // en el marcador
  ['se parece más. Y tras #', [DOCE]],
  ['Recién herida ya son #. Y tras # seguidas, #.', [recienHeridas, DOCE, seReconocenTrasDoce]],
  ['Recién herida ya son #: luego se parece más.', [recienHeridas]],
  ['Y tras # heridas seguidas, son #.', [DOCE, seReconocenTrasDoce]],
  [
    'Escribe. Se la reconoce tras una herida | # # de # | # # de #, otra nuestra: solo creció',
    [final, rival].flatMap((x) => [cien(x), x.seLee, x.casos]),
  ],
  [
    '«Escribe»: las # llevan la regla de dormirse; la única diferencia es que la rival no practicó durar ni curarse.',
    [2],
    CASO,
  ],

  // la entrada: la de la página, y la que solo sabe crecer
  ['# de # heridas y aún se reconocen', [final.seLee, casos]],
  ['# de # heridas y aún se reconocen', [soloCrecer(FIN).seLee, casos]],
  ['# de # aguantan', [final.seLee, casos]],
  ['# de # aguantan', [soloCrecer(FIN).seLee, casos]],
  ['Aguanta si, # pasos después, se parece más a la suya que a las otras #.', [TRAS, FORMAS - 1]],
  ['Recién heridas ya se reconocían #.', [yaSeReconocian]],
  ['Lo que vuelve es la forma: el parecido sube de # a #.', [recienHerida, final.parecido]],
  [
    'Recién heridas, ya se reconocían #: lo que sube es el parecido, de # a #.',
    [yaSeReconocian, recienHerida, final.parecido],
  ],
  ['# números comunes y # por letra.', [numeros, GENES]],
  ['Esta es la red entera, # números: cada luz es #.', [numeros + GENES * (FORMAS + PLACAS), 1]],
  [
    'Todas las células llevan la misma receta y # sabe qué parte le toca.',
    [0],
    'a cada célula solo se le dice qué letra toca',
  ],

  // lo que costó
  [
    '# minutos de entrenamiento con # a # núcleos de procesador y sin tarjeta gráfica. # números, # kB.',
    [minutos, 2, 4, numeros, kb],
    'los otros dos núcleos entrenaban la red de comparar',
  ],

  // el examen
  ['# formas y # heridas distintas en cada una: # casos por fila.', [FORMAS, HERIDAS, casos]],
  [
    'Crece # pasos desde una célula, se le borra un disco de radio # a # células con el centro al azar sobre la forma y se la deja sola hasta el paso #.',
    [HERIDA, ...RADIOS, FIN],
  ],
  [
    'El # se fijó antes de medir # red: correr la forma entera una célula ya la deja en #.',
    [UMBRAL, 0, corrida],
  ],
  [
    'Dormirse es una regla escrita a mano, igual para todas las células: al nacer, o cuando su luz da un salto, le quedan # pasos despierta, y cada paso gasta #.',
    [VIGILIA, 1],
  ],
  ['Caso | Parecido medio | Llegan a # | Se reconocen', [UMBRAL]],
  ['Recién crecida, paso #', [HERIDA]],
  ['Crece, se cura y se duerme (la de la página): # pasos después de la herida', [200 - HERIDA]],
  ['Crece, se cura y se duerme (la de la página): # pasos después', [TRAS]],
  ['Crece, se cura y se duerme (la de la página): paso # sin haberla tocado', [FIN]],
  ['Crece y se cura, sin dormirse: # pasos después de la herida', [200 - HERIDA]],
  ['Crece y se cura, sin dormirse: # pasos después', [TRAS]],
  ['Crece y se cura, sin dormirse: paso # sin haberla tocado', [FIN]],
  ['Solo practicó crecer, con la regla de dormirse: # pasos después de la herida', [200 - HERIDA]],
  ['Solo practicó crecer, con la regla de dormirse: # pasos después', [TRAS]],
  ['Solo practicó crecer, con la regla de dormirse: paso # sin haberla tocado', [FIN]],
  ['Solo practicó crecer, sin dormirse: # pasos después de la herida', [200 - HERIDA]],
  ['Solo practicó crecer, sin dormirse: # pasos después', [TRAS]],
  ['Solo practicó crecer, sin dormirse: paso # sin haberla tocado', [FIN]],
  [
    'Red | Repone de lo arrancado | Parecido # pasos después | Parecido # después | Casi idénticas al final | Aún se reconoce | Parecido sin tocarla',
    [200 - HERIDA, TRAS],
  ],
  [
    'Los # pasos, el salto de # y el uno por célula se eligieron con otras heridas. Antes las avisábamos, y aguantaban #.',
    [VIGILIA, SALTO, avisadas(FIN).seLee],
  ],
  ['El ensayo que decidió cómo entrenarla: # redes, las mismas # heridas.', [3, casos]],
  [
    'Red | Parecido # pasos después | Parecido # después | Aún se reconoce | Repone de lo arrancado | Parecido sin tocarla',
    [200 - HERIDA, TRAS],
  ],
  ['# %, pero crece también fuera', [soloNacer(200).repone]],
  [
    'La #, repetida entera otras # veces desde cero, con otras semillas y las mismas # heridas: # y # de parecido # pasos después; # y # a los #.',
    [
      vidas.findIndex((v) => v.red === 'todo') + 1,
      repetidas.length,
      casos,
      ...repetidas.map((en) => en(200).parecido),
      200 - HERIDA,
      ...repetidas.map((en) => en(FIN).parecido),
      TRAS,
    ],
  ],
  [
    'Al final se reconocían # y #; en la primera, #.',
    [...repetidas.map((en) => en(FIN).seLee), ensayo(FIN).seLee],
  ],
  ['Red | # | # | # | # | # | #', [...PASOS_DE_VIDA], EJEMPLO],
  ['Solo crecer | # % | # % | # % | # % | # % | # %', [...vida('nada')], EJEMPLO],
  ['Crecer y durar | # % | # % | # % | # % | # % | # %', [...vida('memoria')], EJEMPLO],
  ['Crecer, durar y rehacerse | # % | # % | # % | # % | # % | # %', [...vida('todo')], EJEMPLO],
  ['${num(f.bien)} de ${num(f.casos)}', [], DATOS],
  [
    'El mismo dibujo, el logotipo en una pieza, hecho desde # sola célula con los números que tenía en cada momento de su entrenamiento.',
    [1],
    DISENO,
  ],
  ['Vuelta ${num(RG.x[k])} Error ${num(RG.c[k], 4)}', [], DATOS],

  // el símbolo, en nueve placas
  ['El símbolo no le salía. Lo partimos en #.', [PLACAS]],
  [
    'De una pieza se le fundían las placas: # de # veces quedó casi idéntico.',
    [unaPiezaFinal[1], HERIDAS],
  ],
  [
    'Ahora cada placa nace de su propia célula y aprendió sus # números en # minutos.',
    [GENES, minutosPlacas],
  ],
  ['Con una herida por medio, # de #.', [llegan(placas.p2000), placas.p2000.length]],
  ['En una pieza: # de #', [unaPiezaFinal[1], HERIDAS]],
  ['En # placas: # de #', [PLACAS, llegan(placas.p2000), placas.p2000.length]],
  ['${n}: ${bien(v)} de #', [HERIDAS], DATOS],
  ['${FI[j][0]}, # pasos después de la herida Parecido ${num(FI[j][2][k])} %', [TRAS], DATOS],
  ['Casi idéntico: de lo que ocupan entre las # formas, coincide el # %.', [2, 100 * UMBRAL]],
  [
    'Recién crecidas, las # placas lo consiguen # de # veces.',
    [PLACAS, llegan(placas.p100), placas.p100.length],
  ],
  [
    'Si solo practican crecer, también; pero # pasos después de la herida, #.',
    [TRAS, llegan(placasSolo.p2000)],
  ],
  ['El logotipo, en una pieza y en #', [PLACAS]],
  ...cada(
    'paso #',
    PASOS_DE_VIDA.filter((p) => p !== HERIDA && p !== FIN).map((p) => [p]),
    EJEMPLO,
  ),
  ['El símbolo, en # placas: cada una nace de su célula y tiene sus # números.', [PLACAS, GENES]],
  [
    '# veces, con las reglas del examen: # pasos, una herida de # a # células de radio y # pasos más.',
    [placas.p100.length, HERIDA, ...RADIOS, TRAS],
  ],
  [
    'Símbolo | Parecido a los # pasos | Recién herido | # pasos después | # pasos después | Llegan a # al final | Células arrancadas que vuelven',
    [HERIDA, 200 - HERIDA, TRAS, UMBRAL],
  ],
  [
    'En una pieza | # | # | # | # | # de # | ',
    [unaPieza[0], unaPiezaHerida, unaPiezaCurada[0], ...unaPiezaFinal, HERIDAS],
  ],
  ['En # placas | # | # | # | # | # de # | # de cada 100', [PLACAS, ...enPlacas(placas)]],
  [
    'En #, si solo practican crecer | # | # | # | # | # de # | # de cada 100',
    [PLACAS, ...enPlacas(placasSolo)],
  ],

  // curarse y dormirse
  ['La rompimos mientras aprendía: de cada 100 células arrancadas repone #.', [curada.repone]],
  ['Así se la reconoce # de cada 100 veces tras una herida.', [cien(final)]],
  ['A la que solo practicó crecer, aunque se duerma, #.', [cien(rival)]],
  [
    'Así se la reconoce # de cada 100 veces; a la que solo practicó crecer, aunque también se duerma, #.',
    [cien(final), cien(rival)],
  ],
  ['se la reconoce # de cada 100', [cien(soloCrecer(FIN))]],
  ['se la reconoce # de cada 100', [cien(despierta(FIN))]],
  ['Solo crecer, sin dormirse: al final, #', [soloCrecer(FIN).parecido]],
  ['Crecer y curarse, sin dormirse: al final, #', [despierta(FIN).parecido]],
  ['Crecer, curarse y dormirse: al final, #', [final.parecido]],
  ['Un ejemplo elegido: la «e» de ercel, con la misma herida en las #.', [3], DISENO],
  [
    '«Al final» es el parecido medio de # heridas en # formas, # pasos después; # sería idéntica, y recién heridas están en #.',
    [casos, FORMAS, TRAS, 1, recienHerida],
  ],
  [
    '# de copias lo ejecutan a la vez en tu pantalla. # sabe dónde está. Arráncales un trozo.',
    [null, 0],
    AHORA,
  ],
];
