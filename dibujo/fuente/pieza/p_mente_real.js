// Un trabajador mira (qué cree que dibujas y dónde iría la punta); los demás imaginan, varios
// dibujos a la vez cada uno.
const nucleos = navigator.hardwareConcurrency || 4,
  movil = matchMedia('(pointer:coarse)').matches,
  NT = Math.max(1, Math.min(movil ? 4 : 7, nucleos - 1)),
  RAMAS = movil ? 32 : 48;
const url = URL.createObjectURL(
    new Blob(['(' + TRABAJADOR_DIBUJO + ')()'], { type: 'text/javascript' }),
  ),
  datos = RED_DIBUJO.datos;
let al = {},
  tanda = 0,
  recuerda = true,
  deExamen = null;
const nuevo = (ramas) => {
  const w = new Worker(url);
  w.postMessage({ tipo: 'iniciar', pesos: datos, wasm: WASM_DIBUJO, ramas });
  w.libre = true;
  w.onerror = (e) => console.log('trabajador', e.message);
  w.addEventListener('message', apunta);
  return w;
};
// El pulso: cada mensaje de un trabajador trae las multiplicaciones y los dibujos que ha hecho
// desde el anterior. Se suman las del último segundo
const golpes = [],
  apunta = ({ data: d, target: w }) => {
    if (d.ops > 0) golpes.push([performance.now(), d.ops, w, d.acabados || 0]);
  };
const pulso = () => {
  const t = performance.now() - 1000;
  let i = 0;
  while (i < golpes.length && golpes[i][0] < t) i++;
  golpes.splice(0, i);
  return {
    ops: golpes.reduce((s, g) => s + g[1], 0),
    dibujos: golpes.reduce((s, g) => s + g[3], 0),
    hilos: new Set(golpes.map((g) => g[2])).size,
  };
};
const vista = nuevo(1),
  manos = [...Array(NT)].map(() => nuevo(RAMAS)),
  todos = [vista, ...manos];
const plano = (f) => {
  const p = new Float32Array(f.length * 3);
  f.forEach((q, i) => p.set(q, i * 3));
  return p;
};
for (const w of manos)
  w.onmessage = ({ data: d }) => {
    if (d.tipo === 'error') return console.log('mente', d.mensaje, d.de || '');
    if (d.v !== tanda) return;
    if (d.tipo === 'examinado') return deExamen(d);
    if (d.tipo === 'puntos') {
      const p = d.datos;
      for (let i = 0; i < p.length; i += 5) al.punto(p[i], d.v, p[i + 1], p[i + 2], p[i + 3]);
      for (const f of d.fines) al.fin(f.id, d.v, f.logp / Math.max(1, f.n), f.nota);
      for (const h of d.hallados || []) {
        for (const o of h.otros) al.ensayo(h.id, d.v, o);
        al.juicio(h, d.v);
      }
    } else if (d.tipo === 'libre') {
      w.libre = true;
      if (d.fichas > 60) w.ritmo = (d.fichas / d.ms) * 1000;
    }
  };
//[ver intentos
// De su idea favorita no hace un solo dibujo: empieza estos a la vez.
let intentos = 32;
//]
const trabajo = (j) => {
  if (!j.juicio) return j;
  const u = base[base.length - 1] || [128, 128];
  return {
    id: j.id,
    clase: j.clase,
    semilla: j.semilla,
    temp: j.temp,
    n: Math.max(1, Math.ceil((peli ? 32 : intentos) * j.juicio)),
    desde: [u[0], u[1]],
    minimo: umbral(base) * 0.3,
    plazo: recuerda ? (peli ? 3200 : 1500) : 12000,
  };
};
// La mirada: para cada punto que dibuja la red, su duda (mapa) y a qué parte del dibujo atiende
let mir = null;
const pasoMirada = () => {
  const m = mir;
  if (!m || m.i >= m.pts.length) return;
  const f = plano(m.red.concat(m.pts.slice(0, m.i)));
  vista.postMessage({ tipo: 'prefijo', v: -m.k, puntos: f, atencion: true });
  vista.postMessage({ tipo: 'mapa', pedido: m.i, clases: [m.c] });
};
vista.onmessage = ({ data: d }) => {
  if (d.tipo === 'error') return console.log('mente', d.mensaje, d.de || '');
  if (d.tipo === 'clases') {
    if (d.v > 0) al.clases(d.probs, d.v);
    else if (mir && d.v === -mir.k) mir.mira[mir.i] = d.atencion;
  } else if (d.tipo === 'mapa' && d.datos) {
    if (d.v > 0) al.mapa(d.datos, d.v);
    else if (mir && d.v === -mir.k && d.pedido === mir.i) {
      mir.mapas[mir.i++] = d.datos;
      al.mirada(mir);
      pasoMirada();
    }
  }
};
// Orden de los nombres por parecido, según la propia red: el ángulo de cada clase en sus dos
// direcciones principales
const W = RED_DIBUJO.pesos()['hc.weight'],
  D = datos.cfg.d,
  ang = new Float32Array(NC);
{
  const m = new Float32Array(D);
  for (let i = 0; i < NC * D; i++) m[i % D] += W[i] / NC;
  const X = W.map((x, i) => x - m[i % D]),
    ejes = [];
  for (let e = 0; e < 2; e++) {
    let v = new Float32Array(D).map((_, i) => hue(i + e * 999) - 0.5);
    for (let it = 0; it < 40; it++) {
      const u = new Float32Array(NC),
        n = new Float32Array(D);
      for (let i = 0; i < NC; i++) {
        let s = 0;
        for (let j = 0; j < D; j++) s += X[i * D + j] * v[j];
        u[i] = s;
      }
      for (let i = 0; i < NC; i++) for (let j = 0; j < D; j++) n[j] += X[i * D + j] * u[i];
      if (e) {
        let s = 0;
        for (let j = 0; j < D; j++) s += n[j] * ejes[0][j];
        for (let j = 0; j < D; j++) n[j] -= s * ejes[0][j];
      }
      let l = 0;
      for (const x of n) l += x * x;
      l = Math.sqrt(l) || 1;
      v = n.map((x) => x / l);
    }
    ejes.push(v);
  }
  const p = ejes.map((v) => {
      const u = new Float32Array(NC);
      for (let i = 0; i < NC; i++) for (let j = 0; j < D; j++) u[i] += X[i * D + j] * v[j];
      return u;
    }),
    a = [...p[0].keys()].map((i) => Math.atan2(p[1][i], p[0][i])),
    o = [...a.keys()].sort((i, j) => a[i] - a[j]);
  o.forEach((c, k) => (ang[c] = (k / NC - 0.5) * 6.2832));
}
let base = [],
  kMir = 0;
intentos = NT > 4 ? 48 : 32;
const reparteTrabajo = (js) =>
  [...manos]
    .sort((a, b) => b.libre - a.libre)
    .forEach((w, i) => {
      const l = js.filter((_, k) => k % manos.length === i);
      if (l.length) {
        w.libre = false;
        w.postMessage({ tipo: 'imagina', trabajos: l });
      }
    });
return {
  angulos: ang,
  pulso,
  oye(o) {
    al = o;
  },
  percibe(f, n) {
    mir = null;
    vista.postMessage({ tipo: 'prefijo', v: n, puntos: plano(f) });
    vista.postMessage({ tipo: 'mapa', k: 5 });
  },
  imagina(f, js, t) {
    tanda = t;
    base = f;
    const p = plano(f);
    for (const w of manos) w.postMessage({ tipo: 'prefijo', v: t, puntos: p });
    reparteTrabajo(js.map(trabajo));
  },
  suma(js, t) {
    tanda = t;
    reparteTrabajo(js.map(trabajo));
  },
  mira(id, t, red, pts, c) {
    mir = { id, tanda: t, red, pts, c, i: 0, k: ++kMir, mapas: [], mira: [] };
    pasoMirada();
  },
  examen(lista, t, hecho) {
    tanda = t;
    deExamen = hecho;
    manos.forEach((w, i) => {
      w.libre = false;
      w.postMessage({
        tipo: 'examen',
        v: t,
        lista: lista
          .filter((_, k) => k % manos.length === i)
          .map((q) => ({ id: q.id, puntos: plano(q.puntos) })),
      });
    });
  },
  // quita o devuelve la memoria a todos los trabajadores, también a mitad de un dibujo
  memoria(si) {
    recuerda = si;
    for (const w of todos) w.postMessage({ tipo: 'memoria', si });
  },
  get intentos() {
    return intentos;
  },
  set intentos(n) {
    intentos = n;
  },
  para() {
    tanda = -1;
    mir = null;
    for (const w of manos) {
      w.libre = true;
      w.postMessage({ tipo: 'cancela' });
    }
  },
  mata() {
    for (const w of todos) w.terminate();
    URL.revokeObjectURL(url);
  },
  trabajadores: NT,
  ramas: RAMAS,
  ritmo: () => manos.reduce((s, w) => s + (w.ritmo || 0), 0),
  ocupada: () => manos.some((w) => !w.libre),
};
