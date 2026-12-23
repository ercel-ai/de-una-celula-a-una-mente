#!/usr/bin/env node
// Escribe docs/RESULTADOS.md a partir de los datos.js de cada pieza (los mismos que enseña la página)
// y de resultados/segunda-medida.json. Ninguna cifra se copia a mano.
//   node herramientas/resultados.mjs [--mira]
import fs from 'node:fs';
import { datos, ruta, texto } from '../pruebas/comun.mjs';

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

const letras = fs.existsSync(ruta('entrenamiento/datos.js')) ? datos('entrenamiento') : null;
const comun = (d) => {
  pon('### Qué se quita y qué pasa', tabla(['Decisión', 'Con', 'Sin', 'Unidad', 'Casos'], d.decisiones.map((x) => [x.decision, x.con, x.sin, x.unidad, x.casos])));
  for (const x of d.decisiones) if (x.nota) pon(`*${x.decision}* ${x.nota}`);
};
const fallos = (d) => pon('### Dónde falla', lista([...d.falla, ...(d.limites ?? [])]));

if (letras) {
  pon('## La que escribe');
  pon(tabla(['', ''], letras.cifras.map((c) => [c.que, c.v])));
  comun(letras);
  fallos(letras);
}

pon('## La que anda', '![Un punto por cuerpo](figuras/anda.svg)', `**${cuerpo.examen.pregunta}** ${cuerpo.examen.condiciones}`,
  tabla(['Caso', 'Media (m/s)', 'Mediana', 'Percentil 10', 'Percentil 90', 'Casi parados'], cuerpo.examen.filas.map((f) => [f.que, f.valor, f.mediana, f.p10, f.p90, `${f.parados} de ${f.casos}`])));
comun(cuerpo);
const dc = cuerpo.decisiones.find((d) => d.desdeCero)?.desdeCero;
if (dc) pon('**Un control que matiza lo anterior.** ' + dc.nota, tabla(['Red entrenada desde cero', 'Velocidad media (m/s)'], [['con mensajes', dc.con], ...(dc.otraVez ? [['con mensajes, otra semilla', dc.otraVez.valor]] : []), ['sin mensajes', dc.sin]]));
pon('### Volver a montarse', tabla(['Prueba', 'Lo consigue', 'Mediana (s)', 'Peor (s)', 'Nota'], cuerpo.examen.montaje.map((m) => [m.que, `${m.bien} de ${m.total}`, m.mediana, m.max, m.nota])));
fallos(cuerpo);

pon('## La que dibuja', '![Aciertos según lo visto](figuras/adivina.svg)', `**${dibujo.examen.pregunta}** ${dibujo.examen.condiciones}`,
  tabla(['Lo que ha visto', 'Acierta a la primera (%)', 'Entre sus tres primeras (%)'], dibujo.examen.filas.map((f) => [f.que, f.valor, f.tres])));
comun(dibujo);
fallos(dibujo);

pon('## La que caza', '![Partidas ganadas según los futuros](figuras/futuros.svg)', `**${decide.examen.pregunta}** ${decide.examen.condiciones}`,
  tabla(['Quién juega', 'Gana', 'Segundos de media'], decide.examen.filas.map((f) => [f.que, `${f.gana} de ${f.de}`, f.segundos ?? 'no la caza'])),
  `Unas cazadoras perfectas tardarían ${es(decide.examen.minimo)} segundos de media. Al calcular cuánto falta para cazarla se equivoca en ${es(decide.examen.calculo.error_medio)} segundos de media (${es(decide.examen.calculo.casos)} situaciones).`,
  tabla(['Futuros por movimiento', 'Gana', 'Segundos'], decide.dosis.x.map((x, i) => [x, `${decide.dosis.gana[i]} de ${decide.dosis.de}`, decide.dosis.segundos[i]])),
  `### ${decide.cuadro.pregunta}`, tabla(['', 'Futuros', 'Gana'], decide.cuadro.casos.map((c) => [c.que, c.futuros, `${c.gana} de ${decide.cuadro.de}`])),
  decide.exacta.texto);
comun(decide);
fallos(decide);

const f = otra.decide.futuros;
pon('## Segunda medida', otra.que, `Hecha el ${otra.fecha}, en ${otra.maquina}. Los datos, en [\`resultados/segunda-medida.json\`](../resultados/segunda-medida.json).`,
  lista([
    otra.motores.que,
    `La que caza, ${otra.decide.examen.que}: gana ${otra.decide.examen.gana} de ${otra.decide.examen.de}, en ${es(otra.decide.examen.segundos)} s de media (mínimo posible, ${es(otra.decide.examen.minimo)}). Yendo directas, sin red, ganan ${otra.decide.examen.directas}.`,
    `La que caza, ${f.que.toLowerCase()}: con ${f.x.join(', ')} futuros gana ${f.y.join(', ')} de 160.`,
    `La que caza, sin la regla de no repetir situación: ${otra.decide.sin_no_repetir.sin} de 160 en vez de ${otra.decide.sin_no_repetir.con}. ${otra.decide.sin_no_repetir.nota}`,
    `La que anda, ${otra.cuerpo.que}.`,
    `La que dibuja. ${otra.dibujo.que}`,
  ]));
if (otra.desde_cero) pon('## Entrenadas otra vez desde cero', otra.desde_cero.que, tabla(otra.desde_cero.cabecera, otra.desde_cero.filas), otra.desde_cero.nota);

const s = o.join('\n').replace(/\n{3,}/g, '\n\n');
const p = ruta('docs/RESULTADOS.md');
if (process.argv.includes('--mira')) {
  if (!fs.existsSync(p) || fs.readFileSync(p, 'utf8') !== s) {
    console.error('docs/RESULTADOS.md no está al día: node herramientas/resultados.mjs');
    process.exit(1);
  }
} else fs.writeFileSync(p, s);
