// Todo lo que enseña la hoja de datos, medido de una vez con el mismo motor que corre en la página.
// node datos.mjs salida.json [parte]   partes: curva, examen, suelos, posturas, pasos (o todas)
// Cada velocidad es la de 48 cuerpos: se les pide 1 m/s hacia un punto fijo y se mide cuánto
// avanzan hacia él.
import fs from 'fs';
const env = { sinf: Math.sin, cosf: Math.cos, expf: Math.exp, logf: Math.log, atan2f: Math.atan2 };
const [, , salida, parte] = process.argv,
  NB = 19,
  R = 12,
  TAU = Math.PI * 2,
  mod = await WebAssembly.compile(fs.readFileSync('cuerpo.wasm')),
  ajeno = fs.existsSync('controles/ajeno.wasm')
    ? await WebAssembly.compile(fs.readFileSync('controles/ajeno.wasm'))
    : null;
const lee = (f) => {
  const b = fs.readFileSync(f);
  return { w: new Float32Array(b.buffer, b.byteOffset, 8690), tics: b.readDoubleLE(b.length - 8) };
};
const azar = (s) => () => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const suelos = {
  colinas: (x, y) =>
    0.55 * Math.sin((x * TAU) / 12 + 0.6) * Math.sin((y * TAU) / 12) +
    0.22 * Math.sin((x * TAU) / 6 + 2) * Math.sin((y * TAU) / 8 + 1) +
    0.1 * Math.sin((x * TAU) / 3 + 1) * Math.sin((y * TAU) / 3),
  escalones: (x, y) => {
    const h =
      0.62 * Math.sin((x * TAU) / 12 + 0.6) * Math.sin((y * TAU) / 12) +
      0.25 * Math.sin((x * TAU) / 8 + 2) * Math.sin((y * TAU) / 6 + 1);
    return Math.round(h / 0.11) * 0.11;
  },
};
// azarFormas: cuerpos sorteados dentro de los márgenes con los que practicó, con semillas que no
// vio
async function abre(
  red,
  {
    L = 5,
    mu = 0.9,
    g = 9.81,
    rod = 1,
    ruido = 0,
    nervio = 1,
    suelo,
    azarFormas,
    volcada,
    mezcla,
    otro,
    r = R,
  } = {},
) {
  const X = (await WebAssembly.instantiate(otro ? ajeno : mod, { env })).exports,
    B = X.memory.buffer;
  new Float32Array(B, X.pesos(0), 8690).set(red);
  const u = azar(90210 + L * 101);
  for (let q = 0; q < r; q++) {
    X.crea(q, L, 0, 1 + q * 7, 0);
    X.ponRuido(q, ruido);
    X.ponNervio(q, nervio);
  }
  if (suelo) {
    const H = new Float32Array(B, X.suelo(), 128 * 128);
    for (let j = 0; j < 128; j++)
      for (let i = 0; i < 128; i++) H[j * 128 + i] = suelos[suelo]((i * 24) / 128, (j * 24) / 128);
  }
  for (let q = 0; q < r; q++)
    for (let k = 0; k < 4; k++) {
      const u0 = u();
      X.mundo(q, k, azarFormas && mu === 0.9 ? 0.5 + 0.7 * u0 : mu, g);
      if (mezcla) X.relieve(q, k, u());
      if (azarFormas) {
        const e = 0.85 + 0.3 * u(),
          a0 = u() * TAU;
        X.forma(
          q,
          k,
          e,
          0.24 * (0.88 + 0.24 * u()),
          0.3 * (0.82 + 0.38 * u()),
          0.3 * (0.82 + 0.38 * u()),
          0.28 * (0.82 + 0.38 * u()),
          0.85 + 0.35 * u(),
        );
        for (let i = 0; i < L; i++) X.angulo(q, k, i, a0 + ((i + (u() - 0.5) * 0.5) * TAU) / L);
      } else {
        X.forma(q, k, 1, 0.24, 0.3, 0.3, 0.28, 1);
        for (let i = 0; i < L; i++) X.angulo(q, k, i, (i * 6.2832) / L + 0.3 + q * 0.2 + k * 0.35);
      }
      const x = suelo ? ((q % 12) - 6) * 2 : 0,
        y = suelo ? (k - 1.5) * 5 + ((q / 12) | 0) * 1.3 : 0;
      X.coloca(
        q,
        k,
        x,
        y,
        (suelo ? X.alturaDe(q, k, x, y) : 0) + 0.6,
        volcada ? q : 0,
        volcada ? 1.2 + ((q * 4 + k) % 7) * 0.6 : 0,
      );
      X.olvida(q, k);
    }
  X.rodillas(rod);
  const sal = () => new Float32Array(B, X.salida(), NB * 32 * r);
  return {
    X,
    L,
    r,
    sal,
    anda(t, cada) {
      for (let i = 0; i < t; i++) {
        for (let q = 0; q < r; q++)
          for (let k = 0; k < 4; k++)
            for (let m = 0; m < 7; m++) X.meta(q, k, m, 1, 0, m ? 0.45 : 1);
        X.tic(0, r);
        cada && cada(i);
      }
    },
    lee() {
      const a = sal(),
        p = [];
      for (let q = 0; q < r; q++)
        for (let k = 0; k < 4; k++) {
          const o = (q * 4 + k) * NB * 8;
          p.push({
            x: a[o],
            y: a[o + 1],
            z: a[o + 2] - (suelo ? X.alturaDe(q, k, a[o], a[o + 1]) : 0),
            up: 1 - 2 * (a[o + 3] ** 2 + a[o + 4] ** 2),
          });
        }
      return p;
    },
  };
}
const red2 = (x) => Math.round(x * 100) / 100,
  red3 = (x) => Math.round(x * 1000) / 1000;
const resume = (v, mas = {}) => {
  const s = [...v].sort((a, b) => a - b),
    n = s.length,
    q = (p) => red2(s[Math.min(n - 1, Math.round(p * (n - 1)))]);
  return {
    media: red2(s.reduce((a, b) => a + b) / n),
    mediana: q(0.5),
    min: red2(s[0]),
    max: red2(s[n - 1]),
    p10: q(0.1),
    p90: q(0.9),
    casos: n,
    parados: s.filter((x) => x < 0.2).length,
    ...mas,
    valores: v.map(red2),
  };
};
const vel = (a, b, s) => b.map((p, i) => (p.x - a[i].x) / s);
// los cuerpos: 'iguales', el de la página en 48 posiciones; 'sorteados', cada uno con su tamaño
// (0,85 a 1,15), largo de cada tramo (0,82 a 1,2), centro, sitio de cada pata, fuerza (0,85 a 1,2)
// y roce con el suelo (0,5 a 1,2). El peso sale de las medidas. Son los márgenes con los que
// practicó, con otras semillas.
// protocolo de medidas.mjs: 6 s para arrancar, 10 s midiendo
async function sigue(red, o = {}) {
  const c = await abre(red, o);
  c.anda(180);
  const a = c.lee();
  let caida = 0;
  c.anda(300, () => {
    for (const p of c.lee()) if (p.z < 0.25 || p.up < 0.3) caida++;
  });
  const b = c.lee();
  return resume(vel(a, b, 10), { caida: red3(caida / 300 / b.length) });
}
// protocolo de rotas.mjs: anda 5 s, se mide 5 s, se le arrancan q patas y se mide de los 2 a los 10
// s
async function rompe(red, q, o = {}) {
  const c = await abre(red, o),
    L = c.L;
  c.anda(300);
  for (let r = 0; r < c.r; r++)
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < q; i++) c.X.suelta(r, k, 1 + ((r + k + i * (k & 1 ? 2 : 1)) % L) * 3);
  c.anda(60);
  const a = c.lee();
  c.anda(240);
  return resume(vel(a, c.lee(), 8));
}
// se cortan los mensajes en marcha a los 6 s; se devuelven a los 9
async function corta(red) {
  const c = await abre(red, { azarFormas: true, r: 48 }),
    R = c.r,
    out = [];
  let p0 = c.lee();
  for (let t = 0; t < 16 * 30; t++) {
    if (t === 180) for (let r = 0; r < R; r++) c.X.ponNervio(r, 0);
    if (t === 270) for (let r = 0; r < R; r++) c.X.ponNervio(r, 1);
    c.anda(1);
    if ((t + 1) % 15 === 0) {
      const p = c.lee(),
        v = vel(p0, p, 0.5);
      p0 = p;
      out.push([
        red2((t + 1) / 30),
        red2(v.reduce((a, b) => a + b) / v.length),
        red2(p.reduce((a, b) => a + b.z, 0) / v.length),
      ]);
    }
  }
  return out;
}
async function nervios(red, v) {
  const c = await abre(red, { azarFormas: true, r: 48 }),
    R = c.r;
  c.anda(180);
  for (let r = 0; r < R; r++) c.X.ponNervio(r, v);
  c.anda(60);
  const a = c.lee();
  c.anda(300);
  return resume(vel(a, c.lee(), 10));
}
async function arrastra(red, nervio = 1) {
  const c = await abre(red, { nervio });
  for (let r = 0; r < R; r++)
    for (let k = 0; k < 4; k++) for (let i = 0; i < 5; i++) c.X.suelta(r, k, 1 + i * 3);
  c.anda(60);
  const lee = () => {
      const a = c.sal(),
        p = [];
      for (let q = 0; q < 48; q++) for (let i = 0; i < 5; i++) p.push(a[(q * NB + 2 + i * 3) * 8]);
      return p;
    },
    a = lee();
  c.anda(240);
  const b = lee();
  return resume(b.map((x, i) => (x - a[i]) / 8));
}
const res = {};
const quiere = (p) => !parte || parte === p,
  echo = (k, v) => {
    res[k] = v;
    console.log(k, JSON.stringify(v, (q, x) => (q === 'valores' ? undefined : x)).slice(0, 300));
    fs.writeFileSync(salida, JSON.stringify(res));
  };
// minutos de reloj de cada tramo que quedó en la red final, según la última línea de su cuaderno
const base = [
    [0, 0],
    [8.11, 5.7],
    [16.96, 10],
    [20.64, 12],
    [36.86, 18],
    [64.88, 32.2],
  ],
  cruz = [
    [64.88, 0],
    [72.25, 2.7],
    [81.84, 6.6],
    [88.47, 10.2],
    [95.85, 13.5],
  ];
const min = (tab, t) => {
  for (let i = 1; i < tab.length; i++)
    if (t <= tab[i][0] || i === tab.length - 1) {
      const [a, b] = [tab[i - 1], tab[i]];
      return red2(b[1] - ((b[0] - t) / (b[0] - a[0])) * (b[1] - a[1]));
    }
};
if (quiere('curva')) {
  const f = [
      ...fs
        .readdirSync('run')
        .filter((x) => /^k_\d+\.bin$/.test(x))
        .sort(),
      'maestra_anda.bin',
      'k_fase1.bin',
      'k_fase2.bin',
    ]
      .map((x) => ({ x, ...lee('run/' + x) }))
      .sort((a, b) => a.tics - b.tics),
    c = [];
  for (const p of f) {
    const s = await sigue(p.w),
      r = await rompe(p.w, 1),
      a = await arrastra(p.w);
    c.push({
      fichero: p.x,
      tics: p.tics,
      min: min(base, p.tics / 1e6),
      dias: red2(p.tics / 30 / 86400),
      v: s.media,
      p10: s.p10,
      p90: s.p90,
      parados: s.parados,
      caida: s.caida,
      sinuna: r.media,
      suelta: a.media,
    });
    console.log(JSON.stringify(c.at(-1)));
  }
  echo('curva', c);
  const g = [
      'k_fase2',
      ...fs
        .readdirSync('run')
        .filter((x) => /^r_\d+\.bin$/.test(x))
        .map((x) => x.slice(0, -4)),
      'r_fase1',
      's1_00074280960',
      's1_00078999552',
      's1_ult',
      's2_00083865600',
      's2_ult',
      's3_00090501120',
      's3_ult',
    ]
      .map((x) => ({ x, ...lee('run/' + x + '.bin') }))
      .filter(
        (p) =>
          !/^r_/.test(p.x) ||
          (p.tics <= 72.3e6 &&
            fs.statSync('run/' + p.x + '.bin').mtimeMs <=
              fs.statSync('run/r_fase1.bin').mtimeMs + 1000),
      )
      .sort((a, b) => a.tics - b.tics),
    d = [];
  for (const p of g) {
    const s = await sigue(p.w, { rod: -1, ruido: 0.165 }),
      z = await sigue(p.w, { rod: -1 });
    d.push({
      fichero: p.x + '.bin',
      tics: p.tics,
      min: min(cruz, p.tics / 1e6),
      v: s.media,
      p10: s.p10,
      p90: s.p90,
      sinazar: z.media,
    });
    console.log(JSON.stringify(d.at(-1)));
  }
  echo('cruzadas', d);
}
const F = lee('run/k_fase2.bin').w,
  C = lee('run/s3_ult.bin').w;
if (quiere('controles')) {
  const o = { azarFormas: true, r: 48 };
  echo('ajenos', await sigue(F, { ...o, otro: true }));
  echo('sin', await sigue(F, { ...o, nervio: 0 }));
  echo('mezcla', await sigue(F, { ...o, suelo: 'colinas', mezcla: true }));
  echo('mezcla_sin', await sigue(F, { ...o, suelo: 'colinas', mezcla: true, nervio: 0 }));
  // la red de las rodillas cruzadas, con las rodillas bien; y con seis patas y sin azar
  echo('cruz_vuelta', await sigue(C, o));
  echo('cruz_vuelta_azar', await sigue(C, { ...o, ruido: 0.165 }));
  echo('cruz6_seco', await sigue(C, { ...o, L: 6, rod: -1 }));
  echo('cruz6', await sigue(C, { ...o, L: 6, rod: -1, ruido: 0.165 }));
  // la red del minuto 12, antes de cambiar los ajustes de las patas sueltas
  const Q = lee('run/maestra_anda.bin').w;
  echo('min12', await sigue(Q, o));
  echo('min12_una', await rompe(Q, 1, o));
  echo('min12_colinas', await sigue(Q, { ...o, suelo: 'colinas' }));
  // el mismo cuerpo con distinto roce
  for (const m of [0.16, 0.3, 0.5, 0.8, 1.2]) echo('roce_' + m, await sigue(F, { ...o, mu: m }));
}
if (quiere('examen'))
  for (const [n, az] of [
    ['iguales', false],
    ['sorteados', true],
  ]) {
    const o = { azarFormas: az, r: az ? 48 : 12 };
    for (const L of [6, 5, 4, 3, 2, 1]) echo(n + '_' + L, await sigue(F, { ...o, L }));
    echo(n + '_quita1', await rompe(F, 1, o));
    echo(n + '_quita2', await rompe(F, 2, o));
    echo(n + '_quita3', await rompe(F, 3, o));
    echo(n + '_sin', await sigue(F, { ...o, nervio: 0 }));
    echo(n + '_cruz', await sigue(F, { ...o, rod: -1 }));
    echo(n + '_cruz2', await sigue(C, { ...o, rod: -1, ruido: 0.165 }));
    echo(n + '_cruz2seco', await sigue(C, { ...o, rod: -1 }));
    echo(n + '_hielo', await sigue(F, { ...o, mu: 0.16 }));
    echo(n + '_luna', await sigue(F, { ...o, g: 1.62 }));
    echo(n + '_volcada', await sigue(F, { ...o, volcada: true }));
  }
if (quiere('ensayos')) {
  const T = 'ensayos/run/',
    o = { azarFormas: true, r: 48 };
  for (const [n, f, nervio] of (process.argv[4] || '')
    .split(',')
    .filter(Boolean)
    .map((x) => x.split(':'))) {
    const w = lee(T + f + '.bin').w,
      q = { ...o, nervio: +nervio };
    echo(n, {
      anda: await sigue(w, q),
      conAzar: await sigue(w, { ...q, ruido: 0.3 }),
      una: await rompe(w, 1, q),
      dos: await rompe(w, 2, q),
      tres: await sigue(w, { ...q, L: 3 }),
      colinas: await sigue(w, { ...q, suelo: 'colinas' }),
      volcada: await sigue(w, { ...q, volcada: true }),
      cruz: await sigue(w, { ...q, rod: -1 }),
      unaAzar: await rompe(w, 1, { ...q, ruido: 0.165 }),
      dosAzar: await rompe(w, 2, { ...q, ruido: 0.165 }),
      cuestas: await sigue(w, { ...q, suelo: 'colinas', mezcla: true }),
      pata: await arrastra(w, +nervio),
    });
  }
}
if (quiere('suelos'))
  for (const s of ['colinas', 'escalones'])
    echo('suelo_' + s, await sigue(F, { suelo: s, azarFormas: true, r: 48 }));
if (quiere('corta')) {
  echo('corta', await corta(F));
  for (const v of [1, 0.8, 0.6, 0.4, 0.2, 0]) echo('nervio_' + v, await nervios(F, v));
}
// articulaciones en centímetros: centro y, por pata, cadera, rodilla, tobillo y pie
const LAR = [0.15, 0.15, 0.14],
  articula = (a, q, L) => {
    const p = [],
      m = (x, y, z) => p.push(Math.round(x * 100), Math.round(y * 100), Math.round(z * 100)),
      o0 = q * NB * 8;
    m(a[o0], a[o0 + 1], a[o0 + 2]);
    for (let i = 0; i < L; i++)
      for (let s = 0; s < 3; s++) {
        const o = o0 + (1 + i * 3 + s) * 8,
          x = a[o + 3],
          y = a[o + 4],
          z = a[o + 5],
          w = a[o + 6],
          e = [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)],
          h = LAR[s];
        if (!s) m(a[o] - e[0] * h, a[o + 1] - e[1] * h, a[o + 2] - e[2] * h);
        m(a[o] + e[0] * h, a[o + 1] + e[1] * h, a[o + 2] + e[2] * h);
      }
    return p;
  };
if (quiere('posturas')) {
  const P = [];
  for (const [x, tab, ruido] of [
    ['k_00000036864', base, 0.484],
    ['k_00002211840', base, 0.247],
    ['k_00005455872', base, 0.247],
    ['k_00015851520', base, 0.247],
    ['k_fase2', base, 0.15],
  ]) {
    const { w, tics } = lee('run/' + x + '.bin'),
      c = await abre(w, { r: 1, ruido }),
      t = [];
    c.anda(45);
    c.anda(120, (i) => {
      if (i % 4 === 0) t.push(articula(c.sal(), 0, 5));
    });
    P.push({ fichero: x + '.bin', min: min(tab, tics / 1e6), azar: ruido, fps: 7.5, cuadros: t });
  }
  echo('posturas', P);
  // la que peor sale con dos patas menos: mismos cuerpos que en la prueba de dos patas
  const c = await abre(F);
  c.anda(300);
  for (let r = 0; r < R; r++)
    for (let k = 0; k < 4; k++)
      for (let i = 0; i < 2; i++) c.X.suelta(r, k, 1 + ((r + k + i * (k & 1 ? 2 : 1)) % 5) * 3);
  c.anda(60);
  const a = c.lee(),
    todos = [];
  c.anda(240, (i) => {
    if (i % 4 === 0 && i < 120)
      todos.push(Array.from({ length: 48 }, (_, q) => articula(c.sal(), q, 5)));
  });
  const v = vel(a, c.lee(), 8),
    peor = v.indexOf(Math.min(...v)),
    r = peor >> 2,
    k = peor & 3;
  echo('peor2', {
    v: red2(v[peor]),
    sueltas: [0, 1].map((i) => (r + k + i * (k & 1 ? 2 : 1)) % 5),
    fps: 7.5,
    cuadros: todos.map((t) => t[peor]),
  });
}
if (quiere('pasos')) {
  const c = await abre(F, { r: 1 }),
    b = (n, f) => {
      const g = Array.from({ length: 5 }, () => '');
      c.anda(n, () => {
        const a = c.sal();
        for (let i = 0; i < 5; i++) g[i] += a[(3 + i * 3) * 8 + 7] >= 2 ? 1 : 0;
      });
      return g;
    };
  c.anda(150);
  const antes = b(150);
  c.X.suelta(0, 0, 1);
  c.anda(60);
  echo('pasos', { porSegundo: 30, quitada: 0, antes, despues: b(150) });
}
