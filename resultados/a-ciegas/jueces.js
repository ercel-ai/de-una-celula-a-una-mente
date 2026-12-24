export const meta = {
  name: 'prueba-a-ciegas-dibuja',
  description: 'Red de ahora contra la nueva: parejas a ciegas, valorar y adivinar sobre los arranques reservados',
  phases: [{ title: 'Parejas' }, { title: 'Valorar' }, { title: 'Adivinar' }],
}
// args: { dir: carpeta con parejas/ y sueltos/, hp: nº de hojas de parejas, np: nº de parejas, hs: nº de hojas sueltas, ns: nº de dibujos }
const { dir: D, hp, np, hs, ns } = args, dd = n => String(n).padStart(2, '0')
const R = `Solo lees imágenes con la herramienta Read, una a una y todas. No abras ningún otro fichero ni carpeta (hay claves que no debes ver), no busques en internet, no escribas nada en disco y no lances otros agentes. Tienes que dar una fila por cada número, sin saltarte ninguno.`
const PAR = { type: 'object', required: ['filas'], properties: { filas: { type: 'array', items: { type: 'object', required: ['n', 'e'], properties: { n: { type: 'integer' }, e: { type: 'string', enum: ['izq', 'der', 'igual'] } } } } } }
const NOM = { type: 'object', required: ['filas'], properties: { filas: { type: 'array', items: { type: 'object', required: ['n', 'es'], properties: { n: { type: 'integer' }, es: { type: 'string' } } } } } }
const NOT = { type: 'object', required: ['filas', 'resumen'], properties: { filas: { type: 'array', items: { type: 'object', required: ['n', 'q', 'f'], properties: { n: { type: 'integer' }, q: { type: 'integer', minimum: 0, maximum: 3 }, f: { type: 'string', enum: ['ninguno', 'no-se-reconoce', 'a-medias', 'mal-colocado', 'trazo-torpe', 'ignora-lo-empezado', 'idea-rara'] } } } }, resumen: { type: 'string' } } }
const M = ['Eres un ilustrador exigente que juzga garabatos rápidos.', 'Eres un visitante curioso de una web, sin formación en dibujo ni en IA, que acaba de empezar un dibujo y ve cómo lo termina una máquina.', 'Eres un investigador de modelos generativos de trazos (sketch-rnn y posteriores), escéptico y preciso.']
const orden = (i, n) => [`Empieza por la hoja 1.`, `Empieza por la hoja ${Math.ceil(n / 2)}, sigue hasta la ${n} y vuelve a la 1.`, `Empieza por la hoja ${n} y ve hacia atrás.`][i]
const pareja = (m, i) => agent(`${m} ${R}
Son ${hp} hojas con ${np} parejas numeradas: ${D}/parejas/hoja-01.png a ${D}/parejas/hoja-${dd(hp)}.png. En cada casilla hay dos dibujos, uno a la izquierda y otro a la derecha. Lo BLANCO lo empezó una persona y es igual en los dos; lo AZUL lo añadió una máquina para terminarlo. Debajo pone qué dice que es. Para cada pareja di cuál enseñarías: «izq», «der» o «igual» si de verdad no puedes elegir. Juzga el dibujo terminado: que se reconozca, que las piezas estén en su sitio y que tenga gracia. El lado no significa nada. ${orden(i, hp)}`, { label: `parejas-${i + 1}`, phase: 'Parejas', schema: PAR })
const valora = (m, i) => agent(`${m} ${R}
Son ${hs} hojas con ${ns} dibujos numerados: ${D}/sueltos/con-01.png a ${D}/sueltos/con-${dd(hs)}.png. Lo BLANCO es lo que empezó una persona y lo AZUL lo que añadió una máquina para terminarlo. Junto al número pone qué dice la máquina que es. ${orden(i, hs)}
Compáralo con un buen garabato de una persona en 20 segundos, no con una ilustración.
q, de 0 a 3: 0 = roto, no se entiende o da vergüenza enseñarlo; 1 = flojo, se intuye pero algo está claramente mal; 2 = bien, se reconoce a la primera; 3 = muy bien, con gracia.
f, el fallo principal: «ninguno»; «no-se-reconoce»; «a-medias» (le faltan partes esenciales); «mal-colocado» (las partes están pero descolocadas, sueltas o encima de otras); «trazo-torpe» (rayones o líneas sin sentido); «ignora-lo-empezado»; «idea-rara». Con q 2 o 3 el fallo suele ser «ninguno».
Usa toda la escala. No seas amable ni duro por sistema.`, { label: `valora-${i + 1}`, phase: 'Valorar', schema: NOT })
const adivina = i => agent(`Eres una persona que mira garabatos hechos en pocos segundos. ${R}
Son ${hs} hojas con ${ns} dibujos numerados: ${D}/sueltos/sin-01.png a ${D}/sueltos/sin-${dd(hs)}.png. Di qué representa cada uno, con lo primero que te venga a la cabeza, en una o dos palabras en español. Si no se entiende, pon «nada»: no fuerces una respuesta. ${orden(i ? 2 : 0, hs)}`, { label: `adivina-${i + 1}`, phase: 'Adivinar', schema: NOM })
const r = await parallel([...M.map((m, i) => () => pareja(m, i)), ...M.map((m, i) => () => valora(m, i)), () => adivina(0), () => adivina(1)])
return { parejas: r.slice(0, 3), notas: r.slice(3, 6), nombres: r.slice(6) }
