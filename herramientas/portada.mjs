#!/usr/bin/env node
// Escribe las tablas de README.md y README.en.md desde los datos, entre las marcas <!--tabla--> y
// <!--cuadro-->, y comprueba que las cifras sueltas del texto son las de los datos.
import fs from 'node:fs';
import { constante, datos, ruta } from '../pruebas/comun.mjs';

const mira = process.argv.includes('--mira');
const [cuerpo, dibujo, decide] = ['cuerpo', 'dibujo', 'decide'].map(datos);
const formas = [...constante('web/red.js', 'RED').letras].length;
const num = (x, i) => x.toLocaleString(i, { useGrouping: 'always', maximumFractionDigits: 2 });
const [imagina] = decide.decisiones;
const medio = dibujo.examen.filas[2].valor;
const anda = cuerpo.examen.filas[0];

const filas = {
  'README.md': ['es', [
    ['[Escribe](entrenamiento/FICHA.md)', 'De una célula hace crecer una letra, y la repara', `8.320 números y 128 por forma (${formas} formas)`, '30.000 vueltas', 'pendiente'],
    ['[Anda](cuerpo/FICHA.md)', 'Un cuerpo que aprende a andar y se vuelve a montar', '8.690 números', `${cuerpo.coste.minutos} minutos`, `va a ${num(anda.valor, 'es')} m/s si se le pide 1 (${anda.casos} cuerpos)`],
    ['[Dibuja](dibujo/FICHA.md)', 'Termina de cientos de maneras lo que empiezas', '2.570.827 números', `${dibujo.coste.minutos} minutos`, `con medio dibujo acierta el ${num(medio, 'es')} % entre 256 cosas (${num(dibujo.examen.casos, 'es')} dibujos)`],
    ['[Caza](decide/FICHA.md)', 'Tres cuerpos a la mitad de velocidad que su presa la rodean', '48.800 números', `${decide.coste.minutos} minutos`, `${imagina.con} de ${imagina.casos} contra una presa perfecta`],
  ]],
  'README.en.md': ['en', [
    ['[Writes](entrenamiento/FICHA.md)', 'Grows a letter from a single cell, and heals it', `8,320 parameters plus 128 per shape (${formas} shapes)`, '30,000 steps', 'pending'],
    ['[Walks](cuerpo/FICHA.md)', 'A body that learns to walk and puts itself back together', '8,690 parameters', `${cuerpo.coste.minutos} min`, `${num(anda.valor, 'en')} m/s when asked for 1 (${anda.casos} bodies)`],
    ['[Draws](dibujo/FICHA.md)', 'Finishes what you start drawing, hundreds of ways at once', '2,570,827 parameters', `${dibujo.coste.minutos} min`, `${num(medio, 'en')}% top-1 over 256 classes from half a drawing (${num(dibujo.examen.casos, 'en')} drawings)`],
    ['[Hunts](decide/FICHA.md)', 'Three bodies at half the speed of their prey surround it', '48,800 parameters', `${decide.coste.minutos} min`, `${imagina.con} of ${imagina.casos} against a perfect prey`],
  ]],
};
const cabecera = {
  es: '| | Qué hace | Tamaño | Entrenamiento | Examen |\n|---|---|---|---|---|',
  en: '| | What it does | Size | Training | Exam |\n|---|---|---|---|---|',
};
// ¿Gana la red o gana la fuerza bruta? Las cuatro combinaciones, sobre las mismas partidas
const gana = (red, futuros) => decide.cuadro.casos.find((c) => c.red === red && c.futuros > 0 === futuros).gana;
const cuadro = {
  es: ['| Partidas ganadas de 480 | Imaginando 1.200 futuros | Sin imaginar |\n|---|---|---|', '| **Con la red entrenada**', '| **Sin entrenar**'],
  en: ['| Games won out of 480 | Imagining 1,200 futures | No search |\n|---|---|---|', '| **Trained network**', '| **Untrained**'],
};
let mal = 0;
for (const [f, [idioma, t]] of Object.entries(filas)) {
  const antes = fs.readFileSync(ruta(f), 'utf8');
  let s = antes.replace(/<!--tabla-->[\s\S]*?<!--\/tabla-->/, `<!--tabla-->\n${cabecera[idioma]}\n${t.map((x) => `| ${x.join(' | ')} |`).join('\n')}\n<!--/tabla-->`);
  const [cab, con, sin] = cuadro[idioma];
  const c4 = `${cab}\n${con} | ${gana('entrenada', true)} | ${gana('entrenada', false)} |\n${sin} | ${gana('al azar', true)} | ${gana(null, false)} |`;
  s = s.replace(/<!--cuadro-->[\s\S]*?<!--\/cuadro-->/, `<!--cuadro-->\n${c4}\n<!--/cuadro-->`);
  if (!mira) fs.writeFileSync(ruta(f), s);
  else if (s !== antes) mal++, console.error(`la tabla de ${f} no está al día: node herramientas/portada.mjs`);
  for (const c of [imagina.con, imagina.sin]) if (!new RegExp(`\\b${c}\\b`).test(s)) mal++, console.error(`${f} no dice ${c}, y es la cifra de los datos`);
}
process.exit(mal ? 1 : 0);
