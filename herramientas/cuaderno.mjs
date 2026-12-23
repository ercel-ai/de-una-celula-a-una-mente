#!/usr/bin/env node
// Añade al cuaderno de entrenamientos de la obra (web/datos-cuaderno.js) los que lista
// herramientas/cuaderno.json, leyendo cada curva de su registro, y vuelve a sumar los totales.
//   node herramientas/cuaderno.mjs [salida]
import fs from 'node:fs';
import { datos, ruta } from '../pruebas/comun.mjs';

const { corrige, nuevos } = JSON.parse(fs.readFileSync(ruta('herramientas/cuaderno.json'), 'utf8'));
const C = datos('cuaderno', 'web/datos-cuaderno.js');
const redondea = (x, n) => +x.toFixed(n);

// Cómo se lee una línea de cada registro: [minuto, valor].
const LEE = {
  crece: (l) => /^\d+ perdida/.test(l) && [+l.match(/([\d.]+)m\s*$/)[1], +l.match(/semilla ([\d.]+)/)[1]],
  cuerpo: (l) => / 5:/.test(l) && [+l.match(/min ([\d.]+)/)[1], Math.round(100 * l.match(/ 5:(-?[\d.]+)/)[1])],
  decide: (l) => /^[\d.]+m paso/.test(l) && [parseFloat(l), redondea(100 * l.match(/caza ([\d.]+)/)[1], 1)],
};
const MIDE = {
  crece: ['error al dibujar desde una célula', 'bajo'],
  cuerpo: ['% de la velocidad pedida, con 5 patas', 'alto'],
  decide: ['de cada 100 partidas contra sí misma, cuántas acaban en caza', 'alto'],
};
const repartidas = (a, n) =>
  a.length <= n ? a : Array.from({ length: n }, (_, i) => a[Math.round((i * (a.length - 1)) / (n - 1))]);

function entrada({ ia, id, ini = null, entre, papel, frase, registros, seccion }) {
  // Una receta de varias fases es una sola curva: cada fase empieza donde acabó la anterior.
  const puntos = [];
  const lineas = [];
  let antes = 0;
  for (const r of registros) {
    let texto = fs.readFileSync(ruta(r), 'utf8');
    if (seccion) texto = texto.slice(texto.indexOf(seccion));
    let ultimo = 0;
    let base = antes;
    for (const l of texto.split('\n')) {
      const p = LEE[ia](l);
      if (!p) continue;
      if (p[0] < ultimo) base += ultimo; // otra fase dentro del mismo fichero
      ultimo = p[0];
      antes = base + p[0];
      puntos.push([redondea(antes, 1), p[1]]);
      lineas.push(l);
    }
  }
  const p = repartidas(puntos, 40);
  const inicio = ini && redondea((Date.parse(ini) - Date.parse(C.horaCero)) / 6e4, 2);
  const dura = redondea(antes, 1);
  const [mide, mejor] = MIDE[ia];
  return {
    ...{ ia, id, ini: inicio, fin: ini && redondea(inicio + dura, 2), dura, sirvio: papel !== 'tirado', papel, frase },
    ...{ mide, mejor, x: p.map((q) => q[0]), y: p.map((q) => q[1]) },
    registro: registros.length > 1 ? `${registros.length} registros` : registros[0].split('/').pop(),
    extracto: repartidas(lineas, 4),
    ...(entre && { entre }),
  };
}

for (const { ia, id, ...cambio } of corrige) {
  Object.assign(
    C.entrenamientos.find((e) => e.ia === ia && e.id === id),
    cambio,
  );
}
const ids = new Set(nuevos.map((e) => `${e.ia}/${e.id}`));
const todos = [...C.entrenamientos.filter((e) => !ids.has(`${e.ia}/${e.id}`)), ...nuevos.map(entrada)];
C.entrenamientos = ['crece', 'cuerpo', 'dibujo', 'decide'].flatMap((ia) => todos.filter((e) => e.ia === ia));

const suma = (l) => redondea(l.reduce((a, e) => a + e.dura, 0), 1);
const papeles = ['obra', 'control', 'tirado'];
const de = (p) => C.entrenamientos.filter((e) => e.papel === p);
C.totales.total = C.entrenamientos.length;
C.totales.minutos = suma(C.entrenamientos);
for (const ia of Object.keys(C.totales.porIA)) {
  const l = C.entrenamientos.filter((e) => e.ia === ia);
  C.totales.porIA[ia] = { total: l.length, minutos: suma(l) };
  for (const p of papeles) C.totales.porIA[ia][p] = l.filter((e) => e.papel === p).length;
}
for (const p of papeles) C.totales.porPapel[p] = { total: de(p).length, minutos: suma(de(p)) };
C.texto = `${C.totales.total} entrenamientos en un día y una noche. ${de('obra').length} llegaron a la obra, ${de('control').length} se hicieron para comparar y ${de('tirado').length} se tiraron.`;

const salida = process.argv[2] ?? ruta('web/datos-cuaderno.js');
fs.writeFileSync(
  salida,
  `// Lo escribe herramientas/cuaderno.mjs, del repositorio, a partir de los registros. No tocar a mano.\n(window.DATOS ??= {}).cuaderno = ${JSON.stringify(C)};\n`,
);
console.log(C.texto);
