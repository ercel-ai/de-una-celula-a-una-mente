#!/usr/bin/env node
// Pone en el cuaderno de entrenamientos de la obra (web/datos-cuaderno.js) los que lista
// herramientas/cuaderno.json, leyendo cada curva de su registro, y vuelve a sumar los totales. Si
// la obra ya trae uno, se queda en su sitio y, si aquí no se sabe a qué hora empezó, con la hora de
// allí.
//   node herramientas/cuaderno.mjs [salida]
// El fichero guardado está además pasado por Prettier (100 columnas, comillas simples): los datos
// son los mismos.
import fs from 'node:fs';
import { datos, ruta } from '../pruebas/comun.mjs';

const {
  corrige,
  nuevos,
  dudas = [],
} = JSON.parse(fs.readFileSync(ruta('herramientas/cuaderno.json'), 'utf8'));
const C = datos('cuaderno', 'web/datos-cuaderno.js');
const redondea = (x, n) => +x.toFixed(n);

// Cómo se lee una línea de cada registro: [minuto, valor]. «antes» es el minuto de la última línea
// que lo dice.
const LEE = {
  crece: (l) =>
    /^\d+ perdida/.test(l) && [
      +l.match(/([\d.]+)m(?: edad.*)?\s*$/)[1],
      +l.match(/semilla ([\d.]+)/)[1],
    ],
  cuerpo: (l) =>
    / 5:/.test(l) && [+l.match(/min ([\d.]+)/)[1], Math.round(100 * l.match(/ 5:(-?[\d.]+)/)[1])],
  decide: (l) =>
    /^[\d.]+m paso/.test(l) && [parseFloat(l), redondea(100 * l.match(/caza ([\d.]+)/)[1], 1)],
  dibujo: (l) =>
    /^[\d.]+m paso/.test(l) && [
      parseFloat(l),
      redondea(100 * l.replace(/ nota .*/, '').match(/([\d.]+)\s*$/)[1], 1),
    ],
  examen: (l, minuto) =>
    /VAL ciego/.test(l) && [minuto, redondea(100 * l.match(/acierta ([\d.]+)/)[1], 1)],
  maestro: (l) =>
    /propias: corr/.test(l) && [
      redondea(l.match(/(\d+)s\s*$/)[1] / 60, 1),
      +l.match(/propias: corr ([\d.]+)/)[1],
    ],
};
const MIDE = {
  crece: ['error al dibujar desde una célula', 'bajo'],
  cuerpo: ['% de la velocidad pedida, con 5 patas', 'alto'],
  decide: ['de cada 100 partidas contra sí misma, cuántas acaban en caza', 'alto'],
  dibujo: ['aciertos de cada 100 mientras practica', 'alto'],
  examen: ['aciertos de cada 100, con dibujos que no entrena', 'alto'],
  maestro: ['cuánto se parecen sus notas a las de los revisores (1 sería del todo)', 'alto'],
};
const repartidas = (a, n) =>
  a.length <= n
    ? a
    : Array.from({ length: n }, (_, i) => a[Math.round((i * (a.length - 1)) / (n - 1))]);

function entrada({
  ia,
  id,
  ini = null,
  entre,
  papel,
  frase,
  registros,
  seccion,
  dura: aMano,
  lee = ia,
}) {
  // Una receta de varias fases es una sola curva: cada fase empieza donde acabó la anterior.
  const puntos = [];
  const lineas = [];
  let antes = 0;
  for (const r of registros) {
    let texto = fs.readFileSync(ruta(r), 'utf8');
    if (seccion) texto = texto.slice(texto.indexOf(seccion));
    let ultimo = 0;
    let base = antes;
    let minuto = 0;
    let previa = '';
    for (const l of texto.split('\n')) {
      if (/^[\d.]+m paso/.test(l)) [minuto, previa] = [parseFloat(l), l];
      const p = LEE[lee](l, minuto);
      if (!p) continue;
      if (p[0] < ultimo) base += ultimo; // otra fase dentro del mismo fichero
      ultimo = p[0];
      antes = base + p[0];
      puntos.push([redondea(antes, 1), p[1]]);
      lineas.push(lee === 'examen' ? `${previa}\n${l}` : l);
    }
  }
  const p = repartidas(puntos, 40);
  const inicio = ini && redondea((Date.parse(ini) - Date.parse(C.horaCero)) / 6e4, 2);
  // si al registro le falta una fase o su reloj cuenta pasos, la duración va a mano en
  // cuaderno.json
  const dura = aMano ?? redondea(antes, 1);
  const [mide, mejor] = MIDE[lee];
  return {
    ...{
      ia,
      id,
      ini: inicio,
      fin: ini && redondea(inicio + dura, 2),
      dura,
      sirvio: papel !== 'tirado',
      papel,
      frase,
    },
    ...{ mide, mejor, x: p.map((q) => q[0]), y: p.map((q) => q[1]) },
    registro:
      registros.length > 1 ? `${registros.length} registros` : registros[0].split('/').pop(),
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
const clave = (e) => `${e.ia}/${e.id}`;
const hechos = new Map(nuevos.map((e) => [clave(e), entrada(e)]));
const enSuSitio = C.entrenamientos.map((e) => {
  const nuevo = hechos.get(clave(e));
  if (!nuevo) return e;
  hechos.delete(clave(e));
  return nuevo.ini === null ? { ...nuevo, ini: e.ini, fin: e.fin } : nuevo;
});
const todos = [...enSuSitio, ...hechos.values()];
C.entrenamientos = ['crece', 'cuerpo', 'dibujo', 'decide'].flatMap((ia) =>
  todos.filter((e) => e.ia === ia),
);

C.dudas = [...new Set([...C.dudas, ...dudas])];

const suma = (l) =>
  redondea(
    l.reduce((a, e) => a + e.dura, 0),
    1,
  );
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

// del día en que empezó el primero al día en que acabó el último, en España
const dia = (minuto) =>
  new Date(Date.parse(C.horaCero) + 6e4 * minuto).toLocaleDateString('es-ES', {
    timeZone: 'Europe/Madrid',
    day: 'numeric',
    month: 'long',
  });
const conHora = C.entrenamientos.filter((e) => e.ini !== null);
const primero = dia(Math.min(...conHora.map((e) => e.ini)));
const ultimo = dia(Math.max(...conHora.map((e) => e.fin)));
const [, mes] = ultimo.split(' de ');
const dias = `del ${primero.replace(` de ${mes}`, '')} al ${ultimo}`;
C.texto = `${C.totales.total} entrenamientos, ${dias}. ${de('obra').length} llegaron a la obra, ${de('control').length} se hicieron para comparar y ${de('tirado').length} se tiraron.`;

const salida = process.argv[2] ?? ruta('web/datos-cuaderno.js');
fs.writeFileSync(
  salida,
  `// Lo escribe herramientas/cuaderno.mjs, del repositorio, a partir de los registros. No tocar a mano.\n(window.DATOS ??= {}).cuaderno = ${JSON.stringify(C)};\n`,
);
console.log(C.texto);
