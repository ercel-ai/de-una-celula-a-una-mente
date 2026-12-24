// ---------- guion ----------
let T = 0,
  mano = false,
  trazando = false,
  reposo = -1,
  tLanza = -9,
  tPercibe = -9,
  sucio = false,
  ultClase = -1,
  forzada = -1,
  vistas = new Set(),
  pendiente = null,
  guiado = null,
  espera = 0,
  solo = false,
  alAcabar = null,
  primeraVez = true,
  otraN = 0,
  velo = 0,
  cuentaTodo = 0,
  avisado = false;
const vp = [...$('voz').children];
let vi = 0,
  dicho = '';
let dichoIA = '',
  tDicho = 0;
const di = (h) => {
    if (h === dicho) return;
    const a = vp[vi];
    if (h.replace(/[\d.,]/g, '') === dicho.replace(/[\d.,]/g, '')) {
      dicho = a.innerHTML = h;
      return;
    }
    dicho = h;
    tDicho = T;
    vi ^= 1;
    const b = vp[vi];
    b.innerHTML = h;
    a.classList.remove('dibujo-si');
    b.classList.add('dibujo-si');
  },
  dice = di;
const cuantos = (n) => `<b>${miles(n)}</b>`;
// La red aprendió con tantos graneros como casas, pero quien empieza un dibujo hace muchas más
// casas. Se le dice aquí, a mano: es una suposición, no una medida.
// En los exámenes de adivinar no se usa. En las pruebas a ciegas sí: comparan la página entera
const FRECUENTE = new Set(
  'casa cara gato perro pez sol flor árbol coche estrella bicicleta manzana nube luna pájaro avión velero mariposa conejo caballo montaña mano'.split(
    ' ',
  ),
);
const intuye = (p) => {
  let s = 0;
  const q = p.map((v, c) => {
    v *= ES[c] === 'granero' ? 0.15 : FRECUENTE.has(ES[c]) ? 2.5 : 1;
    s += v;
    return v;
  });
  return q.map((v) => v / s);
};
const OIDO = {
  clases(p, n) {
    if (n !== version) return;
    prob = intuye(p);
    if (trazando && !peli && T - tVoz > 0.6) {
      tVoz = T;
      const [a, b] = orden();
      di(
        p[a] > 0.5
          ? `Parece ${nombre(a)}.<br>Sigue si quieres.`
          : `¿${Nombre(a)}?<br>¿${Nombre(b)}?`,
      );
    }
    if (quiereLanzar) {
      quiereLanzar = false;
      lanza();
    } else brilla();
    cuentaPanel();
  },
  punto(id, t, x, y, pl) {
    if (t !== tandaN) return;
    tomadas++;
    pon(ents[id], x, y, pl);
  },
  fin(id, t, lp, nota = -9) {
    if (t !== tandaN) return;
    const e = ents[id];
    // si lo ha dejado casi igual que estaba, que lo intente otra vez
    if (!e.ya && e.arc < umbral(red) * 0.3 && e.re < 3 && e.c >= 0) {
      e.re++;
      e.rep = true;
      const n = e.sem;
      const [j] = trabajos([e], () => e.ret, false);
      e.rep = false;
      j.semilla = e.sem = (n + e.re * 7717) >>> 0;
      imaginados--;
      mente.suma([j], tandaN);
      return;
    }
    e.fin = true;
    e.bus = false;
    e.lp = lp;
    e.nota = nota;
    hechos++;
    tic(e.c);
  },
  // de sus favoritas se ven pasar los intentos y al final se queda el elegido
  ensayo(id, t, pts) {
    const e = ents[id];
    if (t === tandaN && !quieto && pts.length > 2 && e.cola.length < 5) e.cola.push(pts);
  },
  juicio(h, t) {
    if (t !== tandaN) return;
    const e = ents[h.id];
    e.ju = h.nota;
    imaginados += h.intentos - 1;
    tomadas += h.puntos - h.pts.length;
    e.final = { pts: h.pts, lp: -9, nota: h.nota, ya: h.acabado };
    e.veces = h.empezo;
  },
  mapa(m, n) {
    if (n === version && !ia) {
      ponHalo(m);
      kHalo = trazando ? 0.5 : 1;
    }
  },
  mirada(o) {
    if (ia && ia.e.i === o.id && ia.tanda === o.tanda) ia.mira = o;
  },
};
mente.oye(OIDO);
const repasa = () => {
  for (let i = 0; i < nE; i++) {
    const e = ents[i];
    if ((!e.cola?.length && !e.final) || e.ret > 0 || T - (e.tEns || -9) < 0.1) continue;
    const q = e.cola.shift(),
      f = q ? null : e.final,
      u = ultima();
    e.tEns = T;
    borra(e);
    e.px = u[0];
    e.py = u[1];
    if (q) {
      for (const p of q) pon(e, p[0], p[1], p[2]);
      e.cur = e.n + 14;
      e.ens = true;
    } else {
      e.final = null;
      e.ya = f.ya;
      for (const p of f.pts) OIDO.punto(i, tandaN, p[0], p[1], p[2]);
      OIDO.fin(i, tandaN, f.lp, f.nota);
    }
  }
};
// El mapa trae probabilidades por casilla: se levanta lo tenue para que se vea también la duda
const ponHalo = (m) => {
  let x = 1e-9;
  for (const v of m) if (v > x) x = v;
  const f = 0.12 + 1.6 * Math.pow(lim(Math.log(x * 4096) / 6, 0, 1), 0.8);
  for (let i = 0; i < 4096; i++) oHalo[i] = f * Math.pow(m[i] / x, 0.55);
};
let tVoz = -9,
  quiereLanzar = false,
  tandaN = 0,
  kHalo = 0,
  vHalo = 0;
// Lee lo que hay dibujado y actualiza qué cree que es
// Sonido: usa el de la obra, si está encendido
const ESC = [220, 277.2, 329.6, 415.3, 440, 554.4, 659.3, 830.6, 880],
  suena = (...a) => window.VIDA?.sonar?.acorde(...a);
let tTic = 0;
const tic = (c) => {
  if (T - tTic < 0.055) return;
  tTic = T;
  suena([ESC[(hue(c) * 9) | 0]], 0.012 + 0.02 * Math.sqrt(prob[c]), 0.55);
};
const percibe = (lanzar) => {
  red = fichas();
  for (const c of cel)
    if (c.tipo === 0) {
      const p = aRed([c.tx + 128, 128 - c.ty]);
      let m = 0,
        md = 1e9;
      for (let i = 0; i < red.length; i++) {
        const d = Math.hypot(red[i][0] - p[0], red[i][1] - p[1]);
        if (d < md) {
          md = d;
          m = i;
        }
      }
      c.fi = m;
    }
  subeTrazo();
  version++;
  quiereLanzar = lanzar || quiereLanzar;
  tPercibe = T;
  sucio = false;
  mente.percibe(red, version);
};
// Empieza a imaginar finales desde cero
const lanza = () => {
  giraTanda();
  tandaN++;
  tLanza = T;
  hechos = 0;
  if (olvida && !trazando) {
    tSin = performance.now();
    hSin = 0;
    midiendo = true;
  }
  const n = lejos > 0.5 ? NF : K,
    l = reparte(n, false),
    r = radioTodo;
  const j = trabajos(
    l,
    (e) => (quieto ? 0 : lejos > 0.5 ? (e.sit.d / r) * 1.1 : e.sit.d * 0.0011),
    !trazando,
  );
  mente.imagina(red, j, tandaN);
};
const trabajos = (lista, esp, juicio) => {
  const u = ultima();
  imaginados += lista.length;
  return lista.map((e) => {
    vacia(e);
    if (!e.rep) e.re = 0;
    e.px = u[0];
    e.py = u[1];
    e.ret = esp(e);
    e.ju = e.nota = -9;
    e.ya = false;
    e.veces = 0;
    e.sem = (Math.imul(otraN * 977 + semillaBase, 2654435761) + e.c * 131 + e.v * 17) >>> 0;
    const j =
      juicio && ((e.k < 9 && !e.v) || juicio > 1)
        ? juicio > 1
          ? 2
          : e.k < 1
            ? 1
            : e.k < 3
              ? 0.5
              : 0.25
        : 0;
    e.bus = j > 0;
    return { id: e.i, clase: e.c, semilla: e.sem, temp: temp * (e.v ? 1.15 : 1), juicio: j };
  });
};
let semillaBase = 1,
  onda = null;
const azarNuevo = () => window.SEMILLA_DIBUJO || 1 + ((Math.random() * 1e6) | 0);
// Cuánto pesa la nota que se pone la red y desde dónde reconoce que no le ha salido: por debajo de
// 0,8, la mitad eran flojos en la prueba a ciegas
const valor = (n) => Math.exp(0.8 * Math.max(-3, n)),
  FLOJO = 0.8;
const lanzaOnda = (t) => {
  const p = t?.[t.length - 1] || [128, 128];
  suena([110, 220, 329.6], 0.03, 2.2);
  if (!quieto) onda = { x: p[0] - 128, y: 128 - p[1], t: 0 };
};
// Tu trazo
const bajo = (e) => {
  if (e.nb === e.pts.length && e.vb === version) return e.bajo;
  let m = 0;
  for (const p of red) m = Math.max(m, p[1]);
  for (const p of e.pts) m = Math.max(m, p[1]);
  e.nb = e.pts.length;
  e.vb = version;
  return (e.bajo = m || 200);
};
const celulasDe = (t, desde = 0) => {
  // células que faltan por poner a lo largo del trazo t
  let l = 0;
  t.dado = t.dado || 0;
  const p = t;
  for (let i = 1; i < p.length; i++) {
    const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    while (t.dado <= l + d) {
      const k = d ? (t.dado - l) / d : 0;
      const c = nace(mez(p[i - 1][0], p[i][0], k), mez(p[i - 1][1], p[i][1], k), 0, {
        act: quieto ? 0 : 0.5,
      });
      t.dado += SEP;
    }
    l += d;
  }
  if (p.length === 1 && !t.dado) {
    nace(p[0][0], p[0][1], 0);
    t.dado = SEP;
  }
};
const empiezaTrazo = (p) => {
  if (!peli) semillaBase = azarNuevo();
  if (ia || pendiente) sueltaIA();
  pendiente = null;
  forzada = -1;
  vistas.clear();
  const t = [p];
  trazos.push(t);
  trazando = true;
  reposo = -1;
  lejosA = 0;
  celulasDe(t);
  sucio = true;
};
const sigueTrazo = (p) => {
  const t = trazos[trazos.length - 1];
  if (!t) return;
  const u = t[t.length - 1];
  if (Math.hypot(p[0] - u[0], p[1] - u[1]) < 1.2) return;
  t.push(p);
  celulasDe(t);
  sucio = true;
};
const acabaTrazo = () => {
  if (!trazando) return;
  trazando = false;
  const t = trazos[trazos.length - 1];
  if (t && largo(t) < 3 && trazos.length > 1 && t.length < 2) {
    /* un punto también cuenta */
  }
  percibe(true);
  reposo = 0;
  lanzaOnda(t);
};
const largo = (t) => {
  let l = 0;
  for (let i = 1; i < t.length; i++) l += Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]);
  return l;
};
const limpia = () => {
  const habia = !!muro;
  muro = null;
  midiendo = false;
  cuentaTodo = 0;
  for (const c of cel)
    if (!c.muere) {
      c.muere = 0.5;
      const a = c.sem * 6.28;
      c.vx = Math.cos(a) * 30;
      c.vy = Math.sin(a) * 30;
    }
  trazos.length = 0;
  red = [];
  nTru = 0;
  ia = null;
  pendiente = null;
  reposo = -1;
  forzada = -1;
  ultClase = -1;
  vistas.clear();
  tandaN++;
  version++;
  quiereLanzar = false;
  mente.para();
  giraTanda();
  for (const e of ents) {
    e.tf = 0;
    vacia(e);
    if (habia) e.c = -1;
  }
  if (habia) nE = 0;
  kHalo = 0;
  lejosA = 0;
  prob = new Float32Array(NC).fill(1 / NC);
};
let lejosA = 0; // a dónde va la cámara: 0 cerca, 1 verlo todo
// La red termina el dibujo en el centro
const dibujaIA = (e, vuela) => {
  const banco = cel.filter((c) => c.tipo === 1 && !c.muere);
  for (const c of banco) c.libre = true;
  const g = [];
  let t = [ultima()];
  for (const [i, p] of e.pts.entries()) {
    if (p[2]) {
      if (t.length > 1) g.push(t);
      t = [];
    }
    t.push([p[0], p[1], i]);
  }
  if (t.length > 1 || (t.length === 1 && e.pts.length)) g.push(t);
  const l = [];
  for (const s of g) {
    const q = s.map(deRed),
      c = curva(q, SEP);
    c.forEach((p, i) => {
      if (!i && s === g[0] && !e.pts[0][2]) return;
      l.push([p[0], p[1], s[Math.min(p[2], s.length - 1)][2] || 0, !i]);
    });
  }
  const n = l.length,
    dur = quieto ? 0.01 : vuela ? 0.75 : lim((n * SEP) / 430, 0.8, 2.7);
  ia = { e, c: e.c, l, i: 0, t: 0, dur, vuela, banco, tanda: tandaN, mira: null, fin: false };
  vistas.add(e.c);
  mente.mira(e.i, tandaN, red, e.pts, e.c);
  const di = (h) => {
    dichoIA = h;
    dice(h);
  };
  const p = prob[e.c],
    o = orden(),
    dos = o.find((c) => c !== e.c),
    antes = ultClase;
  ultClase = e.c;
  if (!e.pts.length) {
    conMando = false;
    parecido = '';
    di(`${Nombre(e.c)}.<br>Ya está, no le añade nada.`);
  } else if (peli && forzada >= 0) di(`Con el mismo trazo,<br>${nombre(e.c)}.`);
  else if (forzada >= 0 && parecido) {
    di(`No conoce «${parecido}».<br>Lo más parecido, ${nombre(e.c)}.`);
    parecido = '';
  } else if (forzada >= 0)
    di(
      `${Nombre(e.c)}, porque se lo pides tú.<br>${e.nota < 0 ? 'No es de sus mejores: prueba con otro trazo' : 'Empieza con tu trazo'}.`,
    );
  else if (conMando) {
    conMando = false;
    di(
      e.veces > 1
        ? `${Nombre(e.c)}, el mejor de ${cuantos(e.veces)} que empezó.<br>La nota se la pone ella.`
        : `${Nombre(e.c)}, a la primera.<br>Un solo intento por idea.`,
    );
  } else if (e.nota < FLOJO && e.c === o[0])
    di(`Cree que es ${nombre(e.c)}, pero no le sale bien.<br>Ayúdala con otro trazo.`);
  else if (antes >= 0 && antes !== e.c && otraN === 0)
    di(`Ya no ve ${nombre(antes)}.<br>Ahora ve ${nombre(e.c)}.`);
  else if (p > (FRECUENTE.has(ES[e.c]) ? 0.75 : 0.55) && e.c === o[0])
    di(`${Nombre(e.c)}.<br>Está segura.`);
  else if (p > 0.2 && e.c === o[0])
    di(`Cree que es ${nombre(e.c)}.<br>También podría ser ${nombre(dos)}.`);
  else if (e.c !== o[0] && prob[o[0]] > 0.22)
    di(`Lo más probable es ${nombre(o[0])}.<br>Le ha salido mejor ${nombre(e.c)}.`);
  else if (p > 0.2)
    di(`Duda entre ${nombre(o[0])} y ${nombre(e.c)}.<br>De momento, ${nombre(e.c)}.`);
  else di(`Podría ser casi cualquier cosa.<br>Se queda con ${nombre(e.c)}.`);
};
// Una célula de la red ocupa su sitio: sale de las que ya había, del dibujo elegido o de la nada
const ponIA = (x, y, o) => {
  const a = ia,
    bc = a.banco;
  a.o = o;
  let c = null;
  if (bc.length) {
    let m = -1,
      md = 1e9;
    for (let k = 0; k < 14 && k < bc.length; k++) {
      const j = Math.floor(Math.random() * bc.length),
        q = bc[j],
        d = Math.hypot(q.x - x + 128, q.y - 128 + y);
      if (d < md) {
        md = d;
        m = j;
      }
    }
    c = bc[m];
    bc[m] = bc[bc.length - 1];
    bc.pop();
  }
  if (!c) {
    c = nace(x, y, 1, { act: 1.5 });
    if (!a.vuela) return;
    const e = a.e,
      r = aRed([x, y]);
    c.x = e.x + (r[0] - 128) * e.s;
    c.y = e.y + (128 - r[1]) * e.s;
    c.z = e.z;
    c.r = RC * e.s * 1.4;
  }
  c.libre = false;
  c.tx = x - 128;
  c.ty = 128 - y;
  c.tr = RC * (0.88 + 0.24 * c.sem);
  c.act = 1.3;
  c.tf = 1;
  c.lento = 1;
  const dx = c.tx - c.x,
    dy = c.ty - c.y,
    g = (c.sem - 0.5) * 3.2;
  c.vx = -dy * g;
  c.vy = dx * g;
};
// Al cambiar tú el dibujo, lo que había puesto la red se suelta y espera
const sueltaIA = () => {
  for (const c of cel)
    if (c.tipo === 1 && !c.muere) {
      const a = c.sem * 6.283,
        d = 9 + 16 * hue((c.sem * 1e6) | 0);
      c.tx += Math.cos(a) * d;
      c.ty += Math.sin(a) * d;
      c.tr = RC * 0.55;
      c.tf = 0.38;
      c.lento = 1;
      c.vx = c.vy = 0;
    }
  ia = null;
};
const elige = (e) => {
  if (e && parecido && forzada !== e.c && ES[e.c] !== COMO[llano(parecido)]) parecido = '';
  if (!e || e.c < 0) return;
  forzada = e.c;
  lejosA = 0;
  zoom = 1;
  paseo.x = paseo.y = 0;
  reposo = -1;
  if (e.fin) dibujaIA(e, true);
  else pendiente = e;
};
const llano = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(un|una|unos|unas|el|la|los|las)\s+/, '')
    .trim();
const COMO = {
  barco: 'velero',
  barca: 'canoa',
  persona: 'cara',
  nino: 'cara',
  nina: 'cara',
  hombre: 'cara',
  mujer: 'cara',
  payaso: 'cara',
  senor: 'cara',
  toro: 'vaca',
  burro: 'caballo',
  yegua: 'caballo',
  gallina: 'pájaro',
  paloma: 'pájaro',
  aguila: 'pájaro',
  rosa: 'flor',
  margarita: 'flor',
  ovni: 'platillo volante',
  gorro: 'sombrero',
  vino: 'copa',
  auto: 'coche',
  carro: 'coche',
  zapatilla: 'zapato',
  peces: 'pez',
  bus: 'autobús',
  ambulancia: 'camión',
  tomate: 'manzana',
  naranja: 'manzana',
  cocodrilos: 'cocodrilo',
  mono: 'mono',
  edificio: 'rascacielos',
  torre: 'torre Eiffel',
  barba: 'bigote',
  nieve: 'copo de nieve',
  tele: 'televisor',
  movil: 'móvil',
  pc: 'ordenador',
  cuadro: 'cuadro',
  mona: 'Gioconda',
  balon: 'balón de fútbol',
  pelota: 'balón de fútbol',
};
const MISMO = new Set([
  'ovni',
  'auto',
  'carro',
  'bus',
  'tele',
  'movil',
  'pc',
  'cuadro',
  'mono',
  'peces',
  'cocodrilos',
  'mona',
]);
let parecido = '';
const NL = ES.map(llano),
  busca = (s) => {
    s = llano(s);
    if (!s) return -1;
    let c = NL.indexOf(COMO[s] ? llano(COMO[s]) : s);
    if (c < 0 && s.length < 3) return -1;
    if (c < 0) c = NL.indexOf(s.replace(/e?s$/, ''));
    if (c < 0) c = NL.findIndex((n) => n.startsWith(s));
    if (c < 0 && s.length > 3) c = NL.findIndex((n) => n.includes(s) || s.includes(n));
    return c;
  };
const pide = (txt) => {
  if (muro) return false;
  const c = busca(txt),
    ll = llano(txt);
  parecido =
    c >= 0 && COMO[ll] && !MISMO.has(ll)
      ? txt
          .trim()
          .toLowerCase()
          .replace(/^(un|una|unos|unas|el|la|los|las)\s+/, '')
          .replace(/[<>&]/g, '')
      : '';
  if (c < 0) {
    di(
      `Eso no lo ha visto nunca.<br>Prueba con ${nombre(['flamenco', 'cocodrilo', 'piña', 'helicóptero', 'dragón', 'pulpo', 'castillo', 'tetera'].map((n) => ES.indexOf(n)).filter((i) => i >= 0)[(Math.random() * 8) | 0] ?? 0)}.`,
    );
    return false;
  }
  let e = ents.find((e) => e.c === c && e.v === 0 && e.tf > 0);
  if (!e) {
    for (let i = 0; i < MAXE && !e; i++)
      if (
        ents[i].c < 0 ||
        (ents[i].fin && ents[i].k >= K - 6 && ents[i].k < K && lejosA === 0 && ents[i].c !== c)
      )
        e = ents[i];
    if (!e) return false;
    if (e.c < 0) {
      e.k = K - 1;
      e.sit = SIT[K - 1];
    }
    e.c = c;
    e.v = 0;
    nE = Math.max(nE, e.i + 1);
    if (!e.sit) e.sit = SIT[K - 1];
    brilla();
    mente.suma(
      trabajos([e], () => 0, 2),
      tandaN,
    );
  }
  // si solo tenía un intento suelto, ahora que se lo piden lo busca de verdad
  else if (e.fin && !e.veces)
    mente.suma(
      trabajos([e], () => 0, 2),
      tandaN,
    );
  elige(e);
  return true;
};
const otra = () => {
  if (!red.length) return;
  otraN++;
  forzada = -1;
  const o = orden().filter((c) => !vistas.has(c)),
    c = o[0];
  const e = ents.find((e) => e.c === c && e.v === 0 && e.tf > 0);
  lejosA = 0;
  if (e && e.fin) dibujaIA(e, true);
  else {
    vistas.clear();
    percibe(true);
    reposo = 0;
  }
};
const verTodo = () => {
  if (!red.length) return;
  window.VIDA?.sonar?.aire(2.2);
  lejosA = 1;
  zoom = 1;
  paseo.x = paseo.y = 0;
  lanzaOnda();
  const antes = new Set(ents.filter((e) => e.c >= 0 && e.tf > 0));
  const l = reparte(NF, false).filter((e) => !antes.has(e) || (!e.fin && !e.n && !e.bus));
  const r = radioTodo;
  const js = trabajos(l, (e) => (quieto ? 0 : 0.35 + Math.pow(e.sit.d / r, 1.2) * 1.6));
  mente.suma(js, tandaN);
  cuentaTodo = 1;
};
// Quita o devuelve la memoria del motor. Sin ella, para poner cada punto relee el trazo y todo lo
// dibujado: las mismas multiplicaciones por segundo y unas cuarenta veces menos dibujos. Los que
// están a medias siguen donde iban
let muro = null,
  olvida = false,
  conMando = false,
  tSin = 0,
  hSin = 0,
  midiendo = false;
const cieloEntero = () => {
  lejosA = 1;
  zoom = 1;
  paseo.x = paseo.y = 0;
  cuentaTodo = 0;
  reposo = -1;
  pendiente = null;
  giraTanda();
  tandaN++;
  tLanza = T;
  hechos = 0;
  const l = reparte(NF, false),
    r = radioTodo;
  mente.imagina(
    red,
    trabajos(l, (e) => (quieto ? 0 : (e.sit.d / r) * 0.35), false),
    tandaN,
  );
};
const quitaMemoria = (si) => {
  if (si === olvida) return;
  olvida = si;
  mente.memoria(!si);
  if (!red.length) {
    const q = redonda(DEMOS[0][0]);
    trazos.push(q);
    celulasDe(q);
    percibe(false);
  }
  if (si || (lejosA && hechos >= NF)) cieloEntero();
  else if (!lejosA && !ia) percibe(true);
  tSin = performance.now();
  hSin = hechos;
  midiendo = true;
};
const cuentaSin = () => {
  if (!midiendo) return;
  if (trazando || (!lejosA && (ia || !red.length))) {
    midiendo = false;
    return;
  }
  const n = hechos - hSin,
    s = (performance.now() - tSin) / 1000;
  di(
    (olvida
      ? 'Sin memoria, relee todo para poner cada punto.<br>'
      : 'Con memoria, lee tu trazo una sola vez.<br>') +
      `${cuantos(n)} ${n === 1 ? 'dibujo' : 'dibujos'} en ${s.toFixed(1).replace('.', ',')} segundos.`,
  );
  if (!olvida && hechos >= NF) midiendo = false;
};
const cerca = () => {
  lejosA = 0;
  zoom = 1;
  if (ia && dichoIA) di(dichoIA);
};
// La película: se cuenta sola hasta que alguien toca
// Los dos trazos son siempre los mismos. Lo que imagina la red, no: cada visita empieza con otro
// número al azar
const DEMOS = [
  [
    [
      [44, 158],
      [56, 124],
      [82, 100],
      [114, 92],
      [146, 102],
      [168, 122],
      [186, 138],
      [202, 128],
      [214, 112],
    ],
    [
      [44, 158],
      [90, 166],
      [140, 160],
      [186, 138],
    ],
  ],
];
const redonda = (p) => {
  const c = curva(p, 2);
  return c.map((q) => [q[0], q[1]]);
};
function* traza(p, seg) {
  const q = redonda(p);
  empiezaTrazo(q[0]);
  const n = q.length;
  let i = 1,
    t = 0;
  while (i < n) {
    yield 0;
    t += dtA;
    const m = Math.min(n, Math.ceil(suave(t / seg) * n));
    for (; i < m; i++) sigueTrazo(q[i]);
  }
  acabaTrazo();
}
const quietud = () => ia && ia.fin && !pendiente;
// una frase no se cambia hasta que ha dado tiempo a leerla, por deprisa que vaya la red
const leida = () => T - tDicho >= dicho.replace(/<[^>]+>/g, '').length / 15 + 0.35,
  quietaYleida = () => quietud() && leida(),
  llenoYleido = () => hechos >= NF * 0.97 && leida();
// De todos los dibujos lejanos, el que mejor nota tiene, de otra cosa y cuanto más distinta mejor
const sorpresa = () => {
  const o = orden()
      .filter((c) => !vistas.has(c))
      .slice(0, 9),
    n = (e) =>
      e.nota +
      Math.log(prob[e.c] + 1e-3) * 0.5 +
      (ia ? 0.7 * Math.abs(Math.sin((angClase[e.c] - angClase[ia.c]) / 2)) : 0),
    l = ents
      .filter((e) => e.fin && e.c >= 0 && o.includes(e.c) && e.arc > 130)
      .sort((a, b) => n(b) - n(a));
  return l[0] || ents.find((e) => e.c === o[0] && e.fin);
};
function* pelicula() {
  const d = DEMOS[0];
  semillaBase = azarNuevo();
  di('Un trazo.<br>Todavía puede ser cualquier\u00a0cosa.');
  if (!trazos.length) yield* traza(d[0], 1.2);
  else percibe(true);
  reposo = -1;
  yield 0.5;
  yield leida;
  di(`Imagina ${cuantos(K)} dibujos a la vez.<br>Todos empiezan con ese trazo.`);
  yield 1.9;
  yield leida;
  reposo = 0.5;
  yield 0.2;
  yield quietaYleida;
  yield 0.2;
  verTodo();
  yield 0.2;
  yield llenoYleido;
  yield 0.2;
  cribalos();
  yield 0.2;
  yield () => !criba || (criba.fin && leida());
  yield 0.3;
  elige(sorpresa());
  yield 0.1;
  yield quietaYleida;
  yield 0.3;
  if (!solo) sec.classList.add('dibujo-lista');
  semillaBase = azarNuevo();
  di('Y ahora, un trazo más.');
  yield 1.1;
  yield* traza(d[1], 0.7);
  reposo = 0.2;
  yield 0.2;
  yield quietud;
  yield 1.4;
  yield leida;
  yield 0.3;
  if (solo) {
    if (alAcabar && !avisado) {
      avisado = true;
      alAcabar();
    }
  } else pista(true);
}
let peli = null,
  dormir = 0,
  dtA = 0;
const pista = (v) => $('pista').classList.toggle('dibujo-si', v);
// Se pone nota a sí misma. Los que no llegan a FLOJO, un límite que hemos puesto nosotros, se
// apagan de peor a mejor
let criba = null;
const cribalos = () => {
  cuentaTodo = 0;
  const l = ents
    .slice(0, nE)
    .filter((e) => e.c >= 0 && e.fin)
    .sort((a, b) => a.nota - b.nota);
  criba = { t: 0, l, i: 0, j: 0, n: l.filter((e) => e.nota < FLOJO).length };
};
const cribando = (dt) => {
  const q = criba;
  if (!peli || !lejosA) {
    if (!peli) {
      criba = null;
      if (red.length) brilla();
    }
    return;
  }
  q.t += dt;
  const m = Math.ceil(q.n * suave((q.t - 0.5) / 2.6));
  for (; q.i < m; q.i++) {
    const e = q.l[q.i];
    e.tl = 0.55;
    e.th = 0.1;
    e.tc = T;
  }
  for (; q.j < q.i && T - q.l[q.j].tc > 0.28; q.j++) q.l[q.j].tl = 0.03;
  if (q.j >= q.n && !q.fin) {
    q.fin = true;
    for (const e of q.l.slice(q.n)) e.tl = Math.max(e.tl, 0.85);
  }
  di(`Se pone nota en cada uno.<br>Apaga los flojos: quedan ${cuantos(q.l.length - q.i)}.`);
};
const guion = (dt) => {
  dtA = dt;
  repasa();
  cuentaExamen();
  if (criba) cribando(dt);
  if (peli) {
    if (typeof dormir === 'number') {
      dormir -= dt;
      if (dormir <= 0) avanzaPeli();
    } else if (dormir()) avanzaPeli();
  }
  if (trazando && sucio && T - tPercibe > 0.09) {
    percibe(T - tLanza > 0.75 && !mente.ocupada());
  }
  if (reposo >= 0 && !trazando && lejosA === 0) {
    reposo += dt;
    if (reposo > 0.6) {
      const um = umbral(red) * 0.45,
        o = orden(),
        v = o
          .slice(0, 8)
          .filter((c) => prob[c] > prob[o[0]] * 0.3)
          .map((c) => ents.find((e) => e.c === c && e.v === 0 && e.tf > 0))
          .filter(Boolean),
        gana = (e) =>
          Math.pow(prob[e.c], 0.75) * valor(e.nota) * (e.ya ? 0.6 : e.arc > um ? 1 : 0.3),
        l = v.filter((e) => e.fin).sort((a, b) => gana(b) - gana(a)),
        e = l[0] || v[0];
      if (e && !quiereLanzar && (l.length === v.length || reposo > (peli ? 3.6 : 1.7))) {
        reposo = -1;
        e.fin ? dibujaIA(e, false) : (pendiente = e);
      }
    }
  }
  if (pendiente && pendiente.fin) {
    const e = pendiente;
    pendiente = null;
    dibujaIA(e, forzada >= 0);
  }
  if (ia && !ia.fin) {
    ia.t += dt;
    const m = Math.min(ia.l.length, Math.ceil((ia.t / ia.dur) * ia.l.length));
    for (; ia.i < m; ia.i++) {
      const [x, y, o] = ia.l[ia.i];
      ponIA(x, y, o);
    }
    if (ia.mira) miraPaso(ia);
    if (ia.i >= ia.l.length) {
      ia.fin = true;
      kHalo = 0;
      suena([220, 329.6, 440, 554.4], 0.03, 3);
      primeraVez = false;
      for (const c of ia.banco)
        if (c.libre) {
          c.muere = 0.5;
          c.libre = false;
        }
    }
  }
  if (lejosA && cuentaTodo)
    di(
      `${cuantos(Math.min(NF, Math.max(K, hechos)))} dibujos ${trazos.length > 1 ? 'y todos empiezan con tus trazos' : 'y un solo trazo'}.<br>Ninguno existía hace\u00a0un\u00a0momento.`,
    );
  cuentaSin();
  lejos += (lejosA - lejos) * (1 - Math.exp(-dt * (lejosA ? 1.5 : 2.6)));
  if (Math.abs(lejosA - lejos) < 0.001) lejos = lejosA;
};
const avanzaPeli = () => {
  const r = peli.next();
  if (r.done) {
    peli = null;
    return;
  }
  dormir = r.value;
  if (dormir === 0) dormir = 1e-9;
};
const miraPaso = (a) => {
  const m = a.mira,
    o = Math.min((a.o || 0) + 1, m.mapas.length - 1);
  if (o < 0 || o === a.oa) return;
  a.oa = o;
  ponHalo(m.mapas[o]);
  kHalo = 1.15;
  const w = m.mira[o];
  if (w) {
    let mx = 1e-6;
    for (let i = 1; i < w.length; i++) mx = Math.max(mx, w[i]);
    atiende = w;
    atMax = mx;
  }
};
let atiende = null,
  atMax = 1;
