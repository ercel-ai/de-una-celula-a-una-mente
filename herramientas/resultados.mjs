#!/usr/bin/env node
// Escribe docs/RESULTADOS.md, el resumen, y sus anexos, docs/resultados/, a partir de los datos.js
// de cada pieza (los mismos que enseña la página) y de las medidas guardadas. Ninguna cifra de las
// tablas se copia a mano. Cada hoja está en herramientas/resultados/.
//   node herramientas/resultados.mjs [--mira]
import fs from 'node:fs';
import path from 'node:path';
import { ruta } from '../pruebas/comun.mjs';
import anda from './resultados/anda.mjs';
import caza from './resultados/caza.mjs';
import { hoja } from './resultados/comun.mjs';
import dibuja from './resultados/dibuja.mjs';
import escribe from './resultados/escribe.mjs';
import repetido from './resultados/repetido.mjs';
import resumen from './resultados/resumen.mjs';

const salidas = {
  'docs/RESULTADOS.md': resumen,
  'docs/resultados/la-que-escribe.md': hoja(escribe),
  'docs/resultados/la-que-anda.md': hoja(anda),
  'docs/resultados/la-que-dibuja.md': hoja(dibuja),
  'docs/resultados/la-que-caza.md': hoja(caza),
  'docs/resultados/repetido.md': hoja(repetido),
};

let mal = 0;
for (const [f, s] of Object.entries(salidas))
  if (!process.argv.includes('--mira')) {
    fs.mkdirSync(path.dirname(ruta(f)), { recursive: true });
    fs.writeFileSync(ruta(f), s);
  } else if (!fs.existsSync(ruta(f)) || fs.readFileSync(ruta(f), 'utf8') !== s)
    (mal++, console.error(`${f} no está al día: node herramientas/resultados.mjs`));
process.exit(mal ? 1 : 0);
