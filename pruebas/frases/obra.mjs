// Las frases de la obra entera: la portada, el cuaderno de entrenamientos y los cuatro exámenes.
import { datos } from '../comun.mjs';
import { CASOS, seLevantan } from './anda.mjs';
import { pagina, red as conLaRed } from './caza.mjs';
import { acierta } from './dibuja.mjs';
import { final } from './escribe.mjs';
import { AHORA, AJENO, DATOS, DISENO, REGISTROS, suma } from './medidas.mjs';

// documentos.test.mjs comprueba que el cuaderno sale de los registros
const { entrenamientos, horaCero } = datos('cuaderno', 'web/datos-cuaderno.js');
const deLa = (ia) => entrenamientos.filter((e) => e.ia === ia).length;
const tirados = entrenamientos.filter((e) => e.papel === 'tirado').length;
const horasEnTotal = suma(entrenamientos.map((e) => e.dura)) / 60;
// lo que va de la hora del primero a la del último, y qué días eran en España
const conHora = entrenamientos.filter((e) => e.ini !== null);
const [empieza, acaba] = [
  Math.min(...conHora.map((e) => e.ini)),
  Math.max(...conHora.map((e) => e.fin)),
];
const horas = (acaba - empieza) / 60;
const [elPrimero, elUltimo] = [empieza, acaba].map((minuto) =>
  new Date(Date.parse(horaCero) + 60000 * minuto).toLocaleDateString('es', {
    timeZone: 'Europe/Madrid',
  }),
);
const [[DIA], [HASTA, MES, ANNO]] = [elPrimero, elUltimo].map((d) => d.split('/').map(Number));
if (MES !== 12) throw new Error('el último entrenamiento no es de diciembre');
const enLaPagina = pagina['pagina:1200'];

export default [
  // lo que se lee nada más entrar
  [
    'Portafolio de inteligencia artificial de Ercel en # sola obra continua, con sus datos detrás.',
    [1],
    DISENO,
  ],
  [
    '# multiplicaciones por segundo, ahora, en tu aparato cuentas por segundo, en tu aparato',
    [null],
    AHORA,
  ],
  ['# IA hechas desde cero. Esta es la primera.', [4], DISENO],
  [
    'cuerpo.js pesos.js motor.js celula.glsl.js dibujo.js decide-motor.js decide-pesos.js decide-grande.js decide.js #.js obra.js',
    [1],
    'son nombres de ficheros',
  ],
  [
    'dibujo-examen.js objetivos.js escribe-examen.js datos-cuaderno.js datos-crece.js datos-crece-formas.js datos-placas.js datos-#.js freno.js datos-freno.js datos-cuerpo.js datos-dibujo.js datos-mejora.js datos-google.js datos-decide.js datos-anillo.js datos-presa.js respaldo.js escenas.js',
    [1],
    'son nombres de ficheros',
  ],
  ['Acércate con la rueda o con # dedos y verás las células una a una.', [2], DISENO],
  ['Los datos de las # IA', [4], DISENO],
  ['Las otras #', [3], DISENO],
  ['Estas #, a la misma escala. Suman ${num(this.N)} números.', [4], DATOS],
  [
    '# inteligencias artificiales. Entrenadas desde cero.',
    [new Set(entrenamientos.map((e) => e.ia)).size],
  ],
  ['${NOMBRE[q.nombre]}. ${num(q.n)} números.', [], DATOS],
  ['Escribe con estos ${num(q.n)} números. Apágale unos cuantos.', [], DATOS],
  ['Todo lo que sabe ${NOMBRE[q.nombre].toLowerCase()}: ${num(q.n)} números. Toca uno.', [], DATOS],
  ['${NOMBRE[q.nombre]}, número ${num(o + j + 1)}. Vale ${…}.', [], DATOS],
  ['# de', [null], AHORA],
  ['${n} pantallas más', [], AHORA],
  ['${n} pantallas, aquí debajo', [], AHORA],
  ['Se han dormido: # multiplicaciones', [0], DISENO],
  [', paso ${num(v)}', [], AHORA],
  ['${de}, ${l.indexOf(s) + 1} de ${n}', [], DATOS],
  ['Son # IA nuestras y sus exámenes.', [4], DISENO],
  ['Cada luz es una prueba superada; en la que dibuja, un dibujo hecho en # segundo.', [1], DISENO],
  ['Los # exámenes', [4], DISENO],
  ['Partido en #', [9], DISENO],

  // el cuaderno: cuántos entrenamientos hubo
  ['${NI[e.ia]}. ${PA[e.papel][1]}. ${…}Duró ${num(e.dura, 1)} minutos.', [], DATOS],
  ['Empezó a las ${hora(e.ini)}.', [], DATOS],
  ['# intentos en # horas. # acabaron en la basura.', [entrenamientos.length, horas, tirados]],
  ['Escribe, # intentos', [deLa('crece')]],
  ['Anda, # intentos', [deLa('cuerpo')]],
  ['Dibuja, # intentos', [deLa('dibujo')]],
  ['Caza, # intentos', [deLa('decide')]],
  ['${esc(c[4].frase)} ${num(c[4].dura, 1)} minutos. ${PA[c[4].papel][1]}.', [], DATOS],
  [
    'Sumando lo que duró cada una, # horas. Algunas corrieron a la vez. Sin tarjeta gráfica.',
    [horasEnTotal],
  ],
  ['# entrenamientos', [entrenamientos.length]],

  // los exámenes que pasan en el aparato de quien mira
  ['${d.con} de ${d.total}', [], DATOS],
  [
    'Casi todo con casos sorteados ahora mismo en tu aparato; los dibujos, hasta # de su examen.',
    [512],
    DISENO,
  ],
  ['No hay # servidor.', [0], 'los programas de los exámenes van en la página'],
  ['La que escribe el nuestro: # de #', [final.seLee, final.casos]],
  ['La que anda el nuestro: # de #', [seLevantan('red'), CASOS]],
  ['La que dibuja el nuestro: # de cada 100', [acierta(2)]],
  [
    'La que caza el nuestro: # de #, # sin redondear los números',
    [enLaPagina.gana, enLaPagina.de, conLaRed.gana],
  ],
  [
    'Autómatas celulares neuronales: Mordvintsev y otros, «Growing Neural Cellular Automata» (Distill, #).',
    [2020],
    AJENO,
  ],
  // los días de los entrenamientos: los de los programas no están apuntados
  ['Programado con Claude Code, del # al # de diciembre de #.', [DIA, HASTA, ANNO], REGISTROS],
];
