#!/usr/bin/env node
// Dibuja las figuras de la documentación a partir de los datos.js de cada pieza y de los registros.
//   node herramientas/figuras.mjs            escribe docs/figuras/*.svg
//   node herramientas/figuras.mjs --mira     falla si alguna no está al día
import fs from 'node:fs';
import zlib from 'node:zlib';
import { cazaGrande, datos, GRANDE, repetidas, ruta, sinSello, texto } from '../pruebas/comun.mjs';
import { porDureza } from './resultados/suelo-roto.mjs';

const FONDO = '#0a0423';
const TINTA = '#eaf4ff';
const SUAVE = '#9db4dc';
const RAYA = '#2a2550';
const AZUL = '#3f7fe8';
const BRASA = '#d9783f';
const LETRA = 'system-ui, -apple-system, Segoe UI, Helvetica, Arial, sans-serif';

const n1 = (x) => Math.round(x * 10) / 10;
const es = (x) => String(x).replace('.', ',');
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const t = (x, y, s, { c = SUAVE, w = 400, z = 13, a = 'start' } = {}) =>
  `<text x="${n1(x)}" y="${n1(y)}" fill="${c}" font-size="${z}" font-weight="${w}" text-anchor="${a}">${esc(s)}</text>`;
const linea = (x1, y1, x2, y2, c = RAYA, w = 1, d = '') =>
  `<line x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}" stroke="${c}" stroke-width="${w}"${d && ` stroke-dasharray="${d}"`}/>`;
const punto = (x, y, c, r = 4) =>
  `<circle cx="${n1(x)}" cy="${n1(y)}" r="${r}" fill="${c}" stroke="${FONDO}" stroke-width="2"/>`;
const camino = (p, c) =>
  `<path d="M${p.map(([x, y]) => `${n1(x)} ${n1(y)}`).join('L')}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>`;
const barra = (x, y, w, h, c) => {
  const r = Math.min(4, w / 2);
  return w < 1
    ? `<rect x="${x}" y="${n1(y)}" width="1.5" height="${h}" fill="${c}"/>`
    : `<path d="M${x} ${n1(y)}h${n1(w - r)}a${r} ${r} 0 0 1 ${r} ${r}v${h - 2 * r}a${r} ${r} 0 0 1 -${r} ${r}h-${n1(w - r)}z" fill="${c}"/>`;
};
const clave = (x, y, pares) =>
  pares
    .map(
      ([c, s], i) =>
        `<circle cx="${x + 5 + i * 190}" cy="${y - 4}" r="5" fill="${c}"/>${t(x + 16 + i * 190, y, s, { c: TINTA })}`,
    )
    .join('');
const hoja = (w, h, titulo, sub, dentro) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(titulo)}" font-family="${LETRA}">
<rect width="${w}" height="${h}" rx="6" fill="${FONDO}"/>
${t(28, 38, titulo, { c: TINTA, w: 600, z: 18 })}
${t(28, 60, sub)}
${dentro}
</svg>
`;

/** Una gráfica de líneas en un hueco. series: [{x, y, c, nombre}] */
function ejes({
  x0,
  y0,
  w,
  h,
  series,
  ejex,
  ejey,
  ymax,
  xmax,
  log = false,
  marcasY,
  marcasX,
  miles = false,
  final = (v) => es(v),
}) {
  const X = Math.max(...series.flatMap((s) => s.x));
  xmax ??= X;
  const fx = log
    ? (v) => x0 + (w * Math.log(v + 1)) / Math.log(xmax + 1)
    : (v) => x0 + (w * v) / xmax;
  const fy = (v) => y0 + h - (h * v) / ymax;
  let o = '';
  for (const m of marcasY)
    o += linea(x0, fy(m), x0 + w, fy(m)) + t(x0 - 8, fy(m) + 4, es(m), { a: 'end', z: 12 });
  for (const m of marcasX)
    o += t(fx(m), y0 + h + 18, miles ? m.toLocaleString('es', { useGrouping: 'always' }) : es(m), {
      a: 'middle',
      z: 12,
    });
  o += t(x0, y0 - 12, ejey, { z: 12 }) + t(x0 + w, y0 + h + 36, ejex, { a: 'end', z: 12 });
  for (const s of series) {
    const p = s.x.map((v, i) => [fx(v), fy(s.y[i])]);
    o += camino(p, s.c);
    if (s.puntos) o += p.map((q) => punto(...q, s.c)).join('');
    const f = p.at(-1);
    o +=
      punto(...f, s.c) +
      t(f[0] + 9, f[1] + 4, `${final(s.y.at(-1))}${s.nombre ? ` ${s.nombre}` : ''}`, {
        c: TINTA,
        w: 600,
      });
  }
  return o;
}

const F = {};
const cuerpo = datos('cuerpo');
const decide = datos('decide');
const dibujo = datos('dibujo');
const letras = datos('entrenamiento', 'web/datos-crece.js');

// ---- aprender: los cuatro registros de entrenamiento ----
{
  const error = [
    ...texto(
      'entrenamiento/registros/' +
        (fs.existsSync(ruta('entrenamiento/registros/c.log')) ? 'c.log' : 'b.log'),
    ).matchAll(/^(\d+) perdida ([\d.eE+-]+)/gm),
  ].map((m) => [m[1] / 1000, m[2] * 1000]);
  const paneles = [];
  if (error.length > 5)
    paneles.push([
      'Escribe',
      {
        series: [{ x: error.map((l) => l[0]), y: error.map((l) => l[1]), c: AZUL }],
        ejex: 'miles de vueltas',
        ejey: 'error al dibujar las letras (milésimas)',
        ymax: 120,
        marcasY: [0, 60, 120],
        marcasX: [0, 10, 20, 30],
        final: (v) => es(n1(v)),
      },
    ]);
  const anda = cuerpo.curva[0];
  paneles.push([
    'Anda',
    {
      series: [{ x: anda.x, y: anda.y, c: AZUL }],
      ejex: 'minutos',
      ejey: '% de la velocidad pedida, mientras practica',
      ymax: 100,
      marcasY: [0, 50, 100],
      marcasX: [0, 10, 20, 30, 40],
      final: (v) => `${es(v)} %`,
    },
  ]);
  const imagina = [dibujo.curva].flat()[0];
  paneles.push([
    'Dibuja',
    {
      series: [{ x: imagina.x, y: imagina.y, c: AZUL }],
      ejex: 'minutos',
      ejey: '% de aciertos, tras cada punto del dibujo',
      ymax: 60,
      marcasY: [0, 20, 40, 60],
      marcasX: [0, 50, 100, 150, 200],
      xmax: 207,
      final: (v) => `${es(v)} %`,
    },
  ]);
  if (decide.curva) {
    const c = [decide.curva].flat()[0];
    const tope = +c.ejey.match(/ de (\d+)/)[1];
    const miles = c.x.map((x) => x / 1000);
    paneles.push([
      'Caza',
      {
        series: [{ x: miles, y: c.y, c: AZUL }],
        ejex: `miles de ${c.ejex}`,
        ejey: c.ejey,
        ymax: tope,
        marcasY: [0, tope / 2, tope],
        marcasX: [0, 10, 20, 30, 40],
      },
    ]);
  }
  let o = '';
  paneles.forEach(([nombre, p], i) => {
    const x0 = 66 + (i % 2) * 460;
    const y0 = 140 + ((i / 2) | 0) * 250;
    o +=
      t(x0 - 38, y0 - 34, nombre, { c: TINTA, w: 600, z: 15 }) +
      ejes({ x0, y0, w: 330, h: 130, ...p });
  });
  F.aprender = hoja(
    920,
    100 + Math.ceil(paneles.length / 2) * 250,
    'Lo que aprenden mientras entrenan',
    'Cada una desde números al azar, en cuatro núcleos y sin tarjeta gráfica.',
    o,
  );
}

// ---- quitar: qué pasa al quitar una decisión de ingeniería ----
{
  const filas = [];
  for (const d of decide.decisiones) filas.push(['Caza', d]);
  for (const d of cuerpo.decisiones) filas.push(['Anda', d]);
  for (const d of letras.decisiones) filas.push(['Escribe', d]);
  let o = clave(28, 92, [
    [AZUL, 'con la decisión'],
    [BRASA, 'sin ella'],
  ]);
  let y = 128;
  for (const [pieza, d] of filas) {
    const max = Math.max(d.con, d.sin, d.casos && d.con > 2 ? d.casos : 1);
    const frase = d.decision.split('. ')[0].replace(/\.$/, '') + '.';
    o += t(28, y, `${pieza}. ${frase}`, { c: TINTA });
    o +=
      barra(28, y + 10, (560 * d.con) / max, 14, AZUL) +
      t(28 + (560 * d.con) / max + 9, y + 22, `${es(d.con)}`, { c: TINTA, w: 600 });
    o +=
      barra(28, y + 26, (560 * d.sin) / max, 14, BRASA) +
      t(28 + (560 * d.sin) / max + 9, y + 38, `${es(d.sin)}`, { c: TINTA, w: 600 });
    o += t(892, y + 30, d.unidad, { a: 'end', z: 12 });
    y += 72;
  }
  F.quitar = hoja(
    920,
    y - 8,
    'Qué pasa al quitar una decisión',
    'Los mismos casos, con la pieza de ingeniería y sin ella.',
    o,
  );
}

// ---- futuros: cuánto gana por imaginar ----
{
  const d = decide.dosis;
  const [x0, y0, w, h] = [76, 118, d.a_mano ? 640 : 740, 190];
  // la mejor manera de usar la regla no es esa: es no imaginar nada
  const buena = decide.examen.filas[1].gana;
  const alli = y0 + h - (h * buena) / d.de;
  F.futuros = hoja(
    920,
    380,
    'Cuántos futuros imagina antes de moverse',
    `Partidas ganadas de ${d.de} a una presa que corre el doble y juega con la solución exacta.`,
    ejes({
      x0,
      y0,
      w,
      h,
      log: true,
      series: [
        ...(d.a_mano
          ? [
              {
                x: d.a_mano.x,
                y: d.a_mano.gana,
                c: BRASA,
                puntos: true,
                nombre: 'con una regla parecida',
              },
            ]
          : []),
        { x: d.x, y: d.gana, c: AZUL, puntos: true, nombre: d.a_mano && 'con la red' },
      ],
      ejex: 'futuros imaginados (escala logarítmica)',
      ejey: 'partidas ganadas',
      ymax: d.de,
      marcasY: [0, d.de / 2, d.de],
      marcasX: d.x,
      miles: true,
    }) +
      `<path d="M${x0} ${n1(alli)}H${x0 + w}" stroke="${BRASA}" stroke-width="2" stroke-dasharray="5 5"/>` +
      t(x0 + 8, alli + 20, `${buena} una buena regla, sin imaginar`, { c: TINTA, w: 600 }),
  );
}

// ---- grande: quién caza en el mundo que no podemos resolver ----
{
  const examen = cazaGrande('x');
  const quien = [
    [GRANDE.red, 'La red, imaginando 1.200 futuros', AZUL],
    [GRANDE.regla, 'Nuestra mejor regla: mira qué contestará la presa', BRASA],
    [GRANDE.sinAfinar, 'La misma regla, antes de afinarla', BRASA],
    ['regla:.6', 'Una regla anterior, que no lo mira', BRASA],
    ['mano:1200:1:.6', 'La anterior, imaginando 1.200 futuros', BRASA],
    ['g:r/qg.bin:1', 'La red, mirando un solo paso', AZUL],
    ['g:r/qg.bin:0', 'La red, sin imaginar', AZUL],
  ];
  let o = clave(28, 92, [
    [AZUL, 'con la red'],
    [BRASA, 'con una regla a mano'],
  ]);
  quien.forEach(([clase, nombre, color], i) => {
    const { gana, de, enUno } = examen[clase];
    const y = 128 + 50 * i;
    const largo = (700 * gana) / de;
    o += t(28, y, nombre, { c: TINTA }) + barra(28, y + 10, largo, 14, color);
    o += t(28 + largo + 9, y + 22, String(gana), { c: TINTA, w: 600 });
    o += t(892, y + 22, `${enUno} en el primer minuto`, { a: 'end', z: 12 });
  });
  F.grande = hoja(
    920,
    128 + 50 * quien.length,
    'Quién caza en un mundo que no podemos resolver',
    `Presas cazadas en dos minutos, de ${examen[GRANDE.red].de}. Seis cazadoras y una presa el triple de rápida, que mueve la misma red.`,
    o,
  );
}

// ---- dibujo: aciertos según lo visto ----
{
  const f = dibujo.examen.filas;
  const x = f.map((q) => +q.que.match(/(\d+) %/)[1]);
  F.adivina = hoja(
    920,
    380,
    'Cuánto adivina según lo que lleva visto del dibujo',
    `${dibujo.examen.casos.toLocaleString('es')} dibujos que no había visto, de 256 cosas. Al azar acertaría el ${es(dibujo.examen.azar)} %.`,
    ejes({
      x0: 76,
      y0: 118,
      w: 640,
      h: 190,
      xmax: 100,
      series: [
        { x, y: f.map((q) => q.tres), c: BRASA, puntos: true, nombre: 'entre tres' },
        { x, y: f.map((q) => q.valor), c: AZUL, puntos: true, nombre: 'a la primera' },
      ],
      ejex: '% del dibujo',
      ejey: '% de aciertos',
      ymax: 100,
      marcasY: [0, 50, 100],
      marcasX: [0, 25, 50, 75, 100],
    }),
  );
}

// ---- letras: cuánto se recomponen tras arrancarles un trozo ----
{
  const v = letras.trayectoria;
  // hasta la herida, de los casos a los que nadie tocó: la página solo guarda desde el paso 100
  const crece = (fichero) => {
    const suma = {};
    const casos = zlib.gunzipSync(fs.readFileSync(ruta(`entrenamiento/sueno/oficial/${fichero}`)));
    for (const l of casos.toString().trim().split('\n').slice(2)) {
      const q = l.split(',');
      const paso = Number(q[10]);
      if (q[0] !== 'B' || paso > v.herida) continue;
      suma[paso] ??= [0, 0];
      suma[paso][0] += Number(q[11]);
      suma[paso][1]++;
    }
    return Object.entries(suma).map(([paso, [s, n]]) => [Number(paso), (100 * s) / n]);
  };
  const serie = (fichero, despues, c, nombre) => {
    const p = [
      [0, 0],
      ...crece(fichero),
      [v.herida + 1, 100 * v.recienHerida],
      ...despues.filter((q) => q[0] > v.herida).map((q) => [q[0], 100 * q[1]]),
    ];
    return { x: p.map((q) => q[0]), y: p.map((q) => q[1]), c, nombre };
  };
  F.repara = hoja(
    920,
    450,
    'Lo que pasa al arrancarle un trozo a la letra',
    `En qué parte coincide con la letra que le toca. En el paso ${v.herida} se le arranca un trozo. ${letras.examen.filas[0].casos.toLocaleString('es', { useGrouping: 'always' })} letras por red.`,
    ejes({
      x0: 76,
      y0: 118,
      w: 560,
      h: 260,
      series: [
        serie('sin_despierta.csv.gz', v.sin, BRASA, '% solo practicó crecer'),
        serie('con_despierta.csv.gz', v.despierta, SUAVE, '% sin dormirse'),
        serie('con_duerme.csv.gz', v.con, AZUL, '% la de la página'),
      ],
      ejex: 'pasos',
      ejey: '% que coincide',
      ymax: 100,
      marcasY: [0, 50, 100],
      marcasX: [0, 500, 1000, 1500, 2000],
      final: (x) => es(Math.round(x)),
      miles: true,
    }),
  );
}

// ---- cuerpo: un punto por cuerpo ----
{
  // «Las mismas colinas» van detrás de las colinas
  const mismas = (q) => /^Las mismas/.test(q.que);
  const f = [
    ...cuerpo.examen.filas.filter((q) => !mismas(q)),
    ...cuerpo.examen.filas.filter(mismas),
  ];
  const x0 = 450;
  const w = 430;
  const max = 1.5;
  const h = 26;
  let o = '';
  for (const m of [0, 0.5, 1, 1.5])
    o +=
      linea(x0 + (w * m) / max, 84, x0 + (w * m) / max, 92 + f.length * h) +
      t(x0 + (w * m) / max, 110 + f.length * h, es(m), { a: 'middle', z: 12 });
  o += t(x0 + w, 128 + f.length * h, 'metros por segundo, si se le pide 1', { a: 'end', z: 12 });
  f.forEach((q, i) => {
    const y = 102 + i * h;
    o +=
      t(x0 - 60, y + 4, q.que, { a: 'end' }) +
      t(x0 - 14, y + 4, q.valor.toFixed(2).replace('.', ','), { a: 'end', c: TINTA, w: 600 });
    o += `<g fill="${AZUL}" fill-opacity=".45">${q.valores.map((v, k) => `<circle cx="${n1(x0 + (w * Math.max(0, Math.min(max, v))) / max)}" cy="${n1(y - 7 + ((k * 0.618034) % 1) * 14)}" r="1.8"/>`).join('')}</g>`;
    o += linea(x0 + (w * q.valor) / max, y - 10, x0 + (w * q.valor) / max, y + 10, TINTA, 2);
  });
  F.anda = hoja(
    920,
    146 + f.length * h,
    'A qué velocidad anda en cada situación',
    `Cada punto es un cuerpo (${f[0].casos} por fila). La raya es la media.`,
    o,
  );
}

// ---- suelo-roto: la red y la fórmula, según la dureza y las patas ----
{
  const panel = (patas, titulo, x0) => {
    const d = porDureza(patas);
    const x = d.map((q) => q.dureza);
    const casos = d[0].casos;
    return (
      t(x0, 110, `${titulo}: ${casos} cuerpos en cada punto`, { c: TINTA, w: 600 }) +
      ejes({
        x0,
        y0: 150,
        w: 320,
        h: 190,
        xmax: 1,
        ymax: 100,
        ejex: 'dureza del suelo',
        ejey: 'de cada 100, cuántos cruzan',
        marcasY: [0, 25, 50, 75, 100],
        marcasX: x,
        final: (v) => es(Math.round(v)),
        series: [
          { x, y: d.map((q) => q.formula), c: BRASA, puntos: true },
          { x, y: d.map((q) => q.red), c: AZUL, puntos: true },
        ],
      })
    );
  };
  F['suelo-roto'] = hoja(
    920,
    400,
    'Por bloques y piedras: con todas las patas van cerca; en tres, la red saca ventaja',
    'La red y la mejor fórmula encontrada, con los mismos cuerpos en los mismos suelos. En grietas de 37 cm o más no cruza ninguna.',
    clave(28, 88, [
      [AZUL, 'la red'],
      [BRASA, 'la fórmula'],
    ]) +
      panel('0', 'Con todas las patas', 70) +
      panel('3', 'Hasta quedarse en tres patas', 520),
  );
}

// ---- repetir: cuánto cambia de un entrenamiento a otro ----
{
  const json = (f) => JSON.parse(texto(f));
  const otraVez = (clase) =>
    fs
      .readdirSync(ruta('resultados/desde-cero'))
      .filter((d) => d.startsWith(`${clase}-`))
      .sort()
      .map((d) => json(`resultados/desde-cero/${d}/examen.json`));
  const ganan = (clase, como = 'con') => repetidas(clase).map((r) => r[como].gana);
  const sola = decide.cuadro.casos.find((c) => c.red === 'entrenada' && !c.paso && !c.futuros);
  const porCien = (x) => n1(100 * x);
  const { de } = repetidas('con')[0].con;
  // las repetidas de la que escribe llegan a la vuelta 30.000: la nuestra, en esa misma
  const escribe = json('entrenamiento/examen/examen.json').con.herida_en_100;
  // [pieza, qué se mide, escala, [de quién, la nuestra, las repetidas]...]
  const paneles = [
    [
      'Escribe',
      '% que coincide 100 pasos después de la herida',
      100,
      [
        'todas, en la vuelta 30.000',
        porCien(escribe.paso_200.media),
        otraVez('escribe').map((r) => porCien(r.paso_200.media)),
      ],
    ],
    [
      'Anda',
      'metros por segundo, si se le pide 1',
      1,
      ['', cuerpo.examen.filas[0].valor, otraVez('anda').map((r) => r.sorteados_5.media)],
    ],
    [
      'Caza',
      `partidas ganadas de ${de}`,
      de,
      ['imaginando 1.200 futuros', decide.examen.filas[0].gana, ganan('con')],
      ['las mismas redes, sin imaginar', sola.gana, ganan('con', 'sola')],
      ['otras, sin el dato del terreno de la presa', null, ganan('sin')],
    ],
  ];
  const x0 = 360;
  const w = 300;
  const lado = 14; // entre dos puntos que se tocarían
  const y_lista = (l) =>
    l
      .map(es)
      .join(', ')
      .replace(/, ([^ ]*)$/, ' y $1');
  const aro = (x, y) =>
    `<circle cx="${n1(x)}" cy="${n1(y)}" r="5" fill="${FONDO}" stroke="${SUAVE}" stroke-width="2"/>`;
  let o =
    punto(33, 88, AZUL, 7) +
    t(46, 92, 'la nuestra', { c: TINTA }) +
    aro(193, 88) +
    t(206, 92, 'entrenada otra vez', { c: TINTA });
  let y = 124;
  for (const [pieza, que, max, ...filas] of paneles) {
    const alto = 60 * filas.length;
    for (const m of [0, max / 2, max]) {
      const x = x0 + (w * m) / max;
      o += linea(x, y, x, y + alto) + t(x, y + alto + 16, es(m), { a: 'middle', z: 12 });
    }
    o += t(28, y + 14, pieza, { c: TINTA, w: 600, z: 15 }) + t(28, y + 33, que, { z: 12 });
    filas.forEach(([quien, pagina, otras], i) => {
      const medio = y + 30 + 60 * i;
      o += t(28, i ? medio + 4 : y + 50, quien, { z: 12, c: TINTA });
      // si dos caen casi en el mismo sitio, uno se pone encima o debajo
      const puestos = [];
      for (const v of pagina === null ? otras : [pagina, ...otras]) {
        const x = x0 + (w * v) / max;
        const sitio = [0, -1, 1, -2, 2].find((s) =>
          puestos.every(([a, b]) => Math.hypot(x - a, (s - b) * lado) >= lado - 1),
        );
        puestos.push([x, sitio]);
      }
      const dibuja = puestos.map(([x, s], k) =>
        k || pagina === null ? aro(x, medio + s * lado) : punto(x, medio, AZUL, 7),
      );
      o += dibuja.reverse().join('');
      if (pagina !== null)
        o += t(x0 + w + 30, medio - 4, `${es(pagina)} la nuestra`, { c: TINTA, w: 600 });
      o +=
        pagina === null
          ? t(x0 + w + 30, medio + 4, `${y_lista(otras)}, tres sin ese dato`)
          : t(x0 + w + 30, medio + 15, `${y_lista(otras)} las repetidas`);
    });
    y += alto + 44;
  }
  o += t(28, y + 6, 'Dibuja, y Caza en el mundo grande', { c: TINTA, w: 600, z: 15 });
  o += t(x0, y + 6, 'Se han entrenado una sola vez: no sabemos cuánto cambiarían.');
  F.repetir = hoja(
    920,
    y + 32,
    'Lo que cambia de un entrenamiento a otro',
    'Cada punto es una red entrenada desde cero; en cada fila, todas con la misma receta. Cada escala empieza en cero.',
    o,
  );
}

const mira = process.argv.includes('--mira');
fs.mkdirSync(ruta('docs/figuras'), { recursive: true });
let mal = 0;
for (const [n, s] of Object.entries(F)) {
  const p = ruta('docs/figuras', `${n}.svg`);
  if (mira) {
    if (!fs.existsSync(p) || sinSello(fs.readFileSync(p, 'utf8')).trim() !== s.trim())
      (mal++, console.error(`docs/figuras/${n}.svg no está al día`));
  } else fs.writeFileSync(p, s);
}
process.exit(mal ? 1 : 0);
