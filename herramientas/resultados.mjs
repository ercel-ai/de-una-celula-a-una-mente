#!/usr/bin/env node
// Escribe docs/RESULTADOS.md a partir de los datos.js de cada pieza (los mismos que enseña la página)
// y de resultados/segunda-medida.json. Ninguna cifra se copia a mano.
//   node herramientas/resultados.mjs [--mira]
import fs from 'node:fs';
import { datos, examenLetras, ruta, texto } from '../pruebas/comun.mjs';

const es = (x) => (typeof x === 'number' ? x.toLocaleString('es', { maximumFractionDigits: 2, useGrouping: 'always' }) : (x ?? ''));
const tabla = (cab, filas) => [`| ${cab.join(' | ')} |`, `|${cab.map(() => '---|').join('')}`, ...filas.map((f) => `| ${f.map(es).join(' | ')} |`), ''].join('\n');
const lista = (l) => l.map((x) => `- ${typeof x === 'string' ? x : x.t}`).join('\n') + '\n';

const cuerpo = datos('cuerpo');
const decide = datos('decide');
const dibujo = datos('dibujo');
const otra = JSON.parse(texto('resultados/segunda-medida.json'));
const o = [];
const pon = (...l) => o.push(l.join('\n\n'), '');

pon('# Resultados', '<!-- Lo escribe herramientas/resultados.mjs. No editar a mano. -->',
  'Todas las cifras salen de los ficheros `datos.js` de cada carpeta, que son también los que enseña la página. Cada una lleva cuántos casos hay detrás y en qué condiciones se midió.');

const letras = datos('entrenamiento', 'web/datos-crece.js');
const comun = (d) => {
  pon('### Qué se quita y qué pasa', tabla(['Decisión', 'Con', 'Sin', 'Unidad', 'Casos'], d.decisiones.map((x) => [x.decision, x.con, x.sin, x.unidad, x.casos])));
  for (const x of d.decisiones) if (x.nota) pon(`*${x.decision}* ${x.nota}`);
};
const fallos = (d) => pon('### Dónde falla', lista([...d.falla, ...(d.limites ?? [])]));

const examen = examenLetras();
pon('## La que escribe', `**¿Se parece lo que crece a la letra que le toca?** ${examen.formas} formas, ${examen.veces} veces cada una, desde una sola célula. A los 200 pasos se le borra un círculo de 8 células de radio y se la deja seguir. «Parecido» es la parte de la letra que coincide: 1 es calcada. «La reconoce»: veces que se parece más a su forma que a cualquiera de las otras ${examen.formas - 1}. Programa: \`entrenamiento/examen.cpp\`, que tiene la red escrita otra vez, aparte del entrenador.`,
  tabla(['Pasos', 'Parecido', 'En una de cada diez, menos de', 'La reconoce'], examen.filas.map((f) => [f.paso === 201 ? '201, recién borrado' : f.paso, f.parecido, f.p10, `${es(f.bien)} de ${es(f.de)}`])));
const [recuerda, sinNada] = ['letras-memoria-sin-averias', 'letras-sin-averias'].map((f) => examenLetras(`resultados/${f}.txt`));
pon('![Lo que pasa al borrarle un trozo](figuras/repara.svg)', '**Quitando cosas al entrenarla.** Las tres redes comparten las 5.000 primeras vueltas y tienen las mismas en total. «Memoria larga» es dejar las letras vivas de una vuelta a otra, en vez de empezar siempre de una célula. «Averías», borrarles trozos mientras practican.',
  tabla(['Pasos', 'Con las dos (la de la página)', 'Memoria, sin averías', 'Sin ninguna'], examen.filas.map((f, i) => [f.paso === 201 ? '201, recién borrado' : f.paso, f.parecido, recuerda.filas[i].parecido, sinNada.filas[i].parecido])));
if (letras?.falla) fallos(letras);

pon('## La que anda', '![Un punto por cuerpo](figuras/anda.svg)', `**${cuerpo.examen.pregunta}** ${cuerpo.examen.condiciones}`,
  tabla(['Caso', 'Media (m/s)', 'Mediana', 'Percentil 10', 'Percentil 90', 'Casi parados'], [...cuerpo.examen.filas].sort((a, b) => /^Las mismas/.test(a.que) - /^Las mismas/.test(b.que)).map((f) => [f.que, f.valor, f.mediana, f.p10, f.p90, `${f.parados} de ${f.casos}`])));
comun(cuerpo);
const habla = cuerpo.decisiones.find((d) => d.primeraVersion);
pon('**Bajando el volumen de los mensajes, con el cuerpo ya andando.** ' + habla.notaGrados,
  tabla(['Volumen', 'Velocidad (m/s)', 'Casi parados'], habla.grados.map((g) => [`${es(g.oye * 100)} %`, g.v, `${g.parados} de ${g.casos}`])));
pon('**Entrenadas sin poder hablarse.** ' + habla.desdeCero.nota);
pon('**La primera versión.** ' + habla.primeraVersion.nota,
  tabla(['Primera versión, dos redes desde cero (m/s)', 'Con mensajes', 'Sin mensajes', 'Cuerpos'], habla.primeraVersion.pruebas.map((p) => [p.que, p.con, p.sin, p.casos])));
pon('### Volver a montarse', tabla(['Prueba', 'Lo consigue', 'Mediana (s)', 'Peor (s)', 'Nota'], cuerpo.examen.montaje.map((m) => [m.que, `${m.bien} de ${m.total}`, m.mediana ?? '', m.max ?? '', m.nota])));
fallos(cuerpo);

pon('## La que dibuja', '![Aciertos según lo visto](figuras/adivina.svg)', `**${dibujo.examen.pregunta}** ${dibujo.examen.condiciones}`,
  tabla(['Lo que ha visto', 'Acierta a la primera (%)', 'Entre sus tres primeras (%)'], dibujo.examen.filas.map((f) => [f.que, f.valor, f.tres])));
const { rival, descartados } = dibujo.examen;
if (rival) pon(`**${rival.que}.** ${rival.nota}`, tabla(['Lo que ha visto', 'La red (%)', 'Buscar el más parecido (%)'], rival.filas.map((f) => [f.que, f.red, f.rival])));
if (descartados) pon(`**Los dibujos que Google descartó.** ${descartados.t}`, tabla(['Lo que ha visto', 'Acierta a la primera (%)', 'Entre tres (%)'], descartados.filas.map((f) => [f.que, f.valor, f.tres])));
comun(dibujo);
const revisa = dibujo.decisiones.find((d) => d.juez);
if (revisa) pon(tabla(['Intentos', 'Dibujos que reconoce el juez (%)'], [...revisa.filas.map((f) => [f.intentos, f.valor]), ['los de las personas', revisa.personas]]), revisa.descubrio.t);
fallos(dibujo);

pon('## La que caza', '![Partidas ganadas según los futuros](figuras/futuros.svg)', `**${decide.examen.pregunta}** ${decide.examen.condiciones}`,
  tabla(['Quién juega', 'Gana', 'Segundos de media'], decide.examen.filas.map((f) => [f.que, `${f.gana} de ${f.de}`, f.segundos ?? 'no la caza'])),
  `Unas cazadoras perfectas tardarían ${es(decide.examen.minimo)} segundos de media. Al calcular cuánto falta para cazarla se equivoca en ${es(decide.examen.calculo.error_medio)} segundos de media (${es(decide.examen.calculo.casos)} situaciones). Contestando siempre «${es(decide.examen.calculo.diciendo_siempre.respuesta)} segundos» se equivocaría en ${es(decide.examen.calculo.diciendo_siempre.error)}.`,
  tabla(['Futuros por movimiento', 'Gana', 'Segundos'], decide.dosis.x.map((x, i) => [x, `${decide.dosis.gana[i]} de ${decide.dosis.de}`, decide.dosis.segundos[i]])),
  `### ${decide.cuadro.pregunta}`, tabla(['', 'Futuros', 'Gana', 'Segundos'], decide.cuadro.casos.map((c) => [c.que, c.futuros, `${c.gana} de ${decide.cuadro.de}`, c.segundos])),
  `${decide.cuadro.nota} Está en \`decide/entrenamiento/mano.h\`, y sus partidas, una a una, en \`decide/entrenamiento/medidas/\` (\`unpaso/\` y \`mano/\`).`,
  decide.exacta.texto);
comun(decide);
fallos(decide);

const f = otra.decide.futuros;
pon('## Segunda medida', otra.que, `Hecha el ${otra.fecha}, en ${otra.maquina}. Los datos, en [\`resultados/segunda-medida.json\`](../resultados/segunda-medida.json).`,
  lista([
    otra.motores.que,
    `La que caza, ${otra.decide.examen.que}: gana ${otra.decide.examen.gana} de ${otra.decide.examen.de}, en ${es(otra.decide.examen.segundos)} s de media (mínimo posible, ${es(otra.decide.examen.minimo)}). Yendo directas, sin red, ganan ${otra.decide.examen.directas}. Cada partida, en \`resultados/semilla-2026/\`.`,
    `La que caza, ${f.que.toLowerCase()}: con ${f.x.join(', ')} futuros gana ${f.y.join(', ')} de 160.`,
    `La que caza, sin la regla de no repetir situación: ${otra.decide.sin_no_repetir.sin} de 160 en vez de ${otra.decide.sin_no_repetir.con}. ${otra.decide.sin_no_repetir.nota}`,
    `La que anda, ${otra.cuerpo.que}.`,
    `La que dibuja. ${otra.dibujo.que}`,
  ]));
if (otra.desde_cero) pon('## Entrenadas otra vez desde cero', otra.desde_cero.que, tabla(otra.desde_cero.cabecera, otra.desde_cero.filas), otra.desde_cero.nota);

const st = otra.sin_terreno;
if (st) pon('## Sin una pista', `${st.que} Imaginando 1.200 futuros gana ${st.gana} de ${st.de}, en ${es(st.segundos)} segundos de media; sin imaginar, ${st.sola}. ${st.nota} Las partidas, en \`decide/entrenamiento/medidas/sinterreno/\`.`);

const s = o.join('\n').replace(/\n{3,}/g, '\n\n');
const p = ruta('docs/RESULTADOS.md');
if (process.argv.includes('--mira')) {
  if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== s) {
    console.error('docs/RESULTADOS.md no está al día: node herramientas/resultados.mjs');
    process.exit(1);
  }
} else fs.writeFileSync(p, s);
