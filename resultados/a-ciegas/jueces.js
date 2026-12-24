export const meta = {
  name: 'prueba-a-ciegas-dibuja',
  description:
    'Red de ahora contra la nueva: parejas a ciegas, valorar y adivinar sobre los arranques reservados',
  phases: [{ title: 'Parejas' }, { title: 'Valorar' }, { title: 'Adivinar' }],
};

// Lo que se pide a los ocho revisores de la prueba a ciegas: tres eligen en cada pareja, tres ponen
// nota y dos adivinan qué es. Miran las hojas que deja parejas.py. No se lanza solo: lo ejecuta un
// programa que pone args, agent() y parallel(), y que recibe lo que devuelve, el jurado.json que
// lee resultado.py.
const {
  dir: carpeta, // con parejas/ y sueltos/
  hp: hojasDeParejas,
  np: parejas,
  hs: hojasDeSueltos,
  ns: sueltos, // cuántos dibujos
} = args;
const dosCifras = (n) => String(n).padStart(2, '0');

// ---------- lo que se les dice a todos ----------
const REGLAS = `Solo lees imágenes con la herramienta Read, una a una y todas. No abras ningún otro fichero ni carpeta (hay claves que no debes ver), no busques en internet, no escribas nada en disco y no lances otros agentes. Tienes que dar una fila por cada número, sin saltarte ninguno.`;

// ---------- la forma en que contestan: una fila por número ----------
const contesta = (campos, ademas = {}) => ({
  type: 'object',
  required: ['filas', ...Object.keys(ademas)],
  properties: {
    filas: {
      type: 'array',
      items: { type: 'object', required: Object.keys(campos), properties: campos },
    },
    ...ademas,
  },
});
const n = { type: 'integer' }; // el número de la pareja o del dibujo
const ELIGE = contesta({
  n,
  e: { type: 'string', enum: ['izq', 'der', 'igual'] },
});
const NOMBRA = contesta({ n, es: { type: 'string' } });
const PUNTUA = contesta(
  {
    n,
    q: { type: 'integer', minimum: 0, maximum: 3 }, // la nota
    // el fallo principal
    f: {
      type: 'string',
      enum: [
        'ninguno',
        'no-se-reconoce',
        'a-medias',
        'mal-colocado',
        'trazo-torpe',
        'ignora-lo-empezado',
        'idea-rara',
      ],
    },
  },
  { resumen: { type: 'string' } },
);

// ---------- quién mira ----------
const MIRADAS = [
  'Eres un ilustrador exigente que juzga garabatos rápidos.',
  'Eres un visitante curioso de una web, sin formación en dibujo ni en IA, que acaba de empezar un dibujo y ve cómo lo termina una máquina.',
  'Eres un investigador de modelos generativos de trazos (sketch-rnn y posteriores), escéptico y preciso.',
];
// Cada uno empieza por una hoja distinta
const orden = (i, hojas) =>
  [
    `Empieza por la hoja 1.`,
    `Empieza por la hoja ${Math.ceil(hojas / 2)}, sigue hasta la ${hojas} y vuelve a la 1.`,
    `Empieza por la hoja ${hojas} y ve hacia atrás.`,
  ][i];

// ---------- las tres tareas ----------
const eligeEnParejas = (mirada, i) =>
  agent(
    `${mirada} ${REGLAS}
Son ${hojasDeParejas} hojas con ${parejas} parejas numeradas: ${carpeta}/parejas/hoja-01.png a ${carpeta}/parejas/hoja-${dosCifras(hojasDeParejas)}.png. En cada casilla hay dos dibujos, uno a la izquierda y otro a la derecha. Lo BLANCO lo empezó una persona y es igual en los dos; lo AZUL lo añadió una máquina para terminarlo. Debajo pone qué dice que es. Para cada pareja di cuál enseñarías: «izq», «der» o «igual» si de verdad no puedes elegir. Juzga el dibujo terminado: que se reconozca, que las piezas estén en su sitio y que tenga gracia. El lado no significa nada. ${orden(i, hojasDeParejas)}`,
    { label: `parejas-${i + 1}`, phase: 'Parejas', schema: ELIGE },
  );
const poneNota = (mirada, i) =>
  agent(
    `${mirada} ${REGLAS}
Son ${hojasDeSueltos} hojas con ${sueltos} dibujos numerados: ${carpeta}/sueltos/con-01.png a ${carpeta}/sueltos/con-${dosCifras(hojasDeSueltos)}.png. Lo BLANCO es lo que empezó una persona y lo AZUL lo que añadió una máquina para terminarlo. Junto al número pone qué dice la máquina que es. ${orden(i, hojasDeSueltos)}
Compáralo con un buen garabato de una persona en 20 segundos, no con una ilustración.
q, de 0 a 3: 0 = roto, no se entiende o da vergüenza enseñarlo; 1 = flojo, se intuye pero algo está claramente mal; 2 = bien, se reconoce a la primera; 3 = muy bien, con gracia.
f, el fallo principal: «ninguno»; «no-se-reconoce»; «a-medias» (le faltan partes esenciales); «mal-colocado» (las partes están pero descolocadas, sueltas o encima de otras); «trazo-torpe» (rayones o líneas sin sentido); «ignora-lo-empezado»; «idea-rara». Con q 2 o 3 el fallo suele ser «ninguno».
Usa toda la escala. No seas amable ni duro por sistema.`,
    { label: `valora-${i + 1}`, phase: 'Valorar', schema: PUNTUA },
  );
const adivina = (i) =>
  agent(
    `Eres una persona que mira garabatos hechos en pocos segundos. ${REGLAS}
Son ${hojasDeSueltos} hojas con ${sueltos} dibujos numerados: ${carpeta}/sueltos/sin-01.png a ${carpeta}/sueltos/sin-${dosCifras(hojasDeSueltos)}.png. Di qué representa cada uno, con lo primero que te venga a la cabeza, en una o dos palabras en español. Si no se entiende, pon «nada»: no fuerces una respuesta. ${orden(i ? 2 : 0, hojasDeSueltos)}`,
    { label: `adivina-${i + 1}`, phase: 'Adivinar', schema: NOMBRA },
  );
const dicho = await parallel([
  ...MIRADAS.map((mirada, i) => () => eligeEnParejas(mirada, i)),
  ...MIRADAS.map((mirada, i) => () => poneNota(mirada, i)),
  () => adivina(0),
  () => adivina(1),
]);
return { parejas: dicho.slice(0, 3), notas: dicho.slice(3, 6), nombres: dicho.slice(6) };
