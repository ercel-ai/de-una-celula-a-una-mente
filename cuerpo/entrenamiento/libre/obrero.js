// El obrero: lleva la física y las redes en segundo plano, treinta decisiones por segundo. Se crea desde un Blob.
// Cada obrero tiene lotes de cuatro criaturas de la manada. El primero lleva además a la protagonista, en su propio motor
// (motor libre): el mismo código, pero admite cuerpos de cualquier forma. Cómo se montan está en cuerpos.js.
function OBRERO() {
  const NB = 19,
    SEG = 3,
    MEM = 24,
    DT = 1 / 30,
    TAU = Math.PI * 2,
    HOG = NB * 8,
    CU = CUERPOS(),
    MP = CU.MAXP,
    NL = CU.MAXC + 3 * MP;
  let E = null,
    S = null; // el motor de la protagonista y lo que sale de él
  let X,
    sal,
    mem,
    manos,
    H,
    cfg,
    nl = 0,
    activos = 0,
    reloj = 0,
    marcha = false,
    previsto = 0,
    temp = 0,
    lento = 0;
  let edad = 0,
    luz = [2, 0],
    hielo = 0,
    terreno = 0,
    terrenoMeta = 'liso',
    terrenoAnt = null,
    terrenoNuevo = null,
    gravedad = 9.81,
    versionSuelo = 0,
    nervio = 1;
  const prota = {
    d: CU.ponAngulos(CU.reparte(CU.normal(5))),
    A: null,
    va: 0,
    suelta: new Float64Array(MP).fill(-1),
    tironDesde: -1,
    cogida: -1,
    coge: null,
    lejos: new Float64Array(MP),
    rumbo: 0,
    auto: true,
    vel: 0,
    pos: [0, 0, 0],
    esc: 1,
  };
  let ojo = null,
    lejos = 9;
  let av = []; // sucesos para la pantalla
  const libres = [];
  let azarS = 12345;
  const az = () => {
    azarS = (azarS + 0x6d2b79f5) | 0;
    let t = Math.imul(azarS ^ (azarS >>> 15), 1 | azarS);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const o = (l, k, b) => ((l * 4 + k) * NB + b) * 8,
    de = (b) => (b > 0 ? prota.A.pata[b] : -1); // de: a qué pata pertenece una pieza de la protagonista
  let HE = null,
    suelaE = -1,
    cruce = 1;
  // manada: posición, rumbo y ritmo de cada una
  let formas,
    NM = 0,
    mx,
    my,
    mg,
    mv,
    mesc,
    mfase,
    cx,
    cy,
    otros = new Float32Array(0); // otros: dónde están las de los demás obreros (x, y, tamaño)
  const PATAS = [4, 5, 6, 5, 4, 6, 3, 5];
  const suelos = {
    liso: () => 0,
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
  const pintaSuelo = (f) => {
    const a = new Float32Array(128 * 128);
    for (let j = 0; j < 128; j++)
      for (let i = 0; i < 128; i++) a[j * 128 + i] = f((i * 24) / 128, (j * 24) / 128);
    return a;
  };
  function ponSuelo(n) {
    if (n === terrenoMeta) return;
    terrenoAnt = H.slice();
    terrenoNuevo = pintaSuelo(suelos[n]);
    terrenoMeta = n;
    terreno = 1e-4;
  }
  function mueveSuelo() {
    if (!terrenoNuevo) return;
    terreno = Math.min(1, terreno + DT / 1.6);
    const s = terreno * terreno * (3 - 2 * terreno);
    for (let i = 0; i < H.length; i++) H[i] = terrenoAnt[i] + (terrenoNuevo[i] - terrenoAnt[i]) * s;
    versionSuelo++;
    if (terreno >= 1) terrenoNuevo = null;
  }
  function monta() {
    const P = prota;
    P.A = CU.arbol(E, 0, P.d, cfg.semilla);
    P.va++;
    CU.medidas(E, 0, 0, P.d);
    for (let k = 1; k < 4; k++) CU.medidas(E, 0, k, P.d);
    E.ponVistas(0, 1);
    porProta = FISL(P.A);
    P.A.largo = [];
    P.A.radio = [];
    for (let b = 0; b < P.A.n; b++) {
      P.A.largo.push(2 * E.medio(0, 0, b));
      P.A.radio.push(P.A.niv[b] ? E.grueso(0, 0, b) : P.d.c[P.A.cen.indexOf(b)].R * P.d.e);
    }
    for (let k = 0; k < 4; k++) E.mundo(0, k, hielo ? 0.16 : 0.9, gravedad);
    if (cruce < 0) E.rodillas(-1);
    for (let k = 1; k < 4; k++) E.coloca(0, k, 400, 400 + k * 9, 0.6, 0, 0);
  }
  function nace() {
    // la protagonista, recién nacida
    const P = prota;
    P.tregua = 0;
    P.coge = null;
    P.cogida = -1;
    P.lejos.fill(0);
    P.suelta.fill(-1);
    monta();
    const x = P.pos[0],
      y = P.pos[1];
    E.coloca(0, 0, x, y, E.altura(x, y) + 0.62, P.giro || 0, 0);
    E.olvida(0, 0);
  }
  // cambia de cuerpo sin dejar de andar: las piezas que ya tenía siguen como iban y las nuevas brotan en su sitio. haz(d) cambia el diseño
  function cambia(haz) {
    const P = prota,
      A = P.A;
    let d = P.d;
    d.c.forEach((c, q) => (c.b = A.cen[q]));
    d.p.forEach((p, i) => {
      p.b = A.cad[i];
      p.s = P.suelta[i];
      p.j = P.lejos[i];
    });
    d = haz(d) || d;
    P.d = d;
    CU.reparte(d);
    for (const p of d.p) if (p.ang == null) p.ang = p.meta;
    E.guarda();
    const V = S.slice();
    monta();
    E.ambiente();
    const B = P.A;
    d.c.forEach((c, q) => {
      if (c.b != null) E.trae(B.cen[q], c.b);
      else {
        E.brotaCentro(q);
        av.push({ q: 'brota', b: B.cen[q] });
      }
    });
    P.suelta.fill(-1);
    P.lejos.fill(0);
    d.p.forEach((p, i) => {
      if (p.b != null) {
        for (let s = 0; s < SEG; s++) E.trae(B.cad[i] + s, p.b + s);
        P.suelta[i] = p.s;
        P.lejos[i] = p.j;
      } else {
        E.brota(i, 0, 0);
        av.push({ q: 'brota', b: B.cad[i], pata: i });
      }
    });
    P.coge = null;
    P.cogida = -1;
    ultPie.fill(0);
    // lo que se sabe de cada pieza va por su número, y los números han cambiado: hasta el siguiente paso, cada una donde estaba y las nuevas donde brotan
    const va = (b, a) => S.set(V.subarray(a * 8, a * 8 + 8), b * 8);
    d.c.forEach((c, q) => {
      if (c.b != null) va(B.cen[q], c.b);
      else {
        const p = B.cen[c.de] * 8;
        for (let k = 0; k < 8; k++) S[B.cen[q] * 8 + k] = S[p + k];
      }
    });
    d.p.forEach((p, i) => {
      for (let s = 0; s < SEG; s++) {
        const j = B.cad[i] + s;
        if (p.b != null) va(j, p.b + s);
        else for (let k = 0; k < 8; k++) S[j * 8 + k] = S[B.pad[B.cad[i]] * 8 + k];
      }
    });
  }
  // las patas que han cambiado de sitio resbalan por el centro hasta el suyo mientras anda
  function acomoda() {
    const P = prota;
    P.d.p.forEach((p, i) => {
      if (p.en != null || p.meta == null) return;
      const f = CU.vuelta(p.meta - p.ang);
      if (Math.abs(f) < 1e-4) return;
      p.ang += Math.abs(f) < 0.05 ? f : Math.sign(f) * 0.05;
      CU.ancla(E, 0, 0, P.d, i);
      E.pesa(0, 0);
    });
  }
  function prepara(c) {
    cfg = c;
    NM = c.manada;
    const lotes = Math.ceil(NM / 4);
    nl = activos = lotes;
    const d = 0;
    NM = lotes * 4;
    mx = new Float32Array(NM);
    my = new Float32Array(NM);
    mg = new Float32Array(NM);
    mv = new Float32Array(NM);
    mesc = new Float32Array(NM);
    mfase = new Float32Array(NM);
    azarS = c.semilla;
    formas = new Float32Array(NM * 8);
    if (c.prota) nace();
    for (let m = 0; m < NM; m++) {
      const l = d + (m >> 2),
        k = m & 3,
        L = PATAS[(l * 5 + c.semilla) % 8];
      if (!k) {
        X.crea(l, L, 0, l * 7 + c.semilla * 131, 0);
        porLote[l] = 4 * FIS(L);
      }
      const e = 0.72 + 0.5 * az() + (az() < 0.08 ? 0.35 : 0),
        g0 = az() * TAU,
        R = 0.235 * (0.85 + 0.35 * az()),
        l0 = 0.3 * (0.8 + 0.45 * az()),
        l1 = 0.3 * (0.8 + 0.45 * az()),
        l2 = 0.28 * (0.8 + 0.4 * az());
      mesc[m] = e;
      X.forma(l, k, e, R, l0, l1, l2, 1);
      formas.set([R * e, l0 * e, l1 * e, l2 * e, e, L, az(), 0], m * 8);
      for (let i = 0; i < L; i++) X.angulo(l, k, i, g0 + ((i + (az() - 0.5) * 0.35) * TAU) / L);
      for (let i = 0; i < L; i++) for (let s = 0; s < 3; s++) X.rigida(l, k, 1 + i * 3 + s);
      // sitio: anillos crecientes en torno a la protagonista, repartidos entre los obreros
      const n = m * c.obreros + c.numero,
        r = Math.sqrt(5.5 + (n + 0.5) * c.area);
      let a = n * 2.399963 + az() * 0.5;
      if (r < 9) {
        const v = c.vista || 0,
          q = Math.atan2(Math.sin(a - v), Math.cos(a - v)),
          s = q < 0 ? -1 : 1,
          w =
            Math.asin(Math.min(0.97, (Math.abs(q) < 1.57 ? 1.9 : 1.6 + 0.35 * r) / r)) *
            (1 + 0.3 * az());
        if (Math.abs(q) < w) a = v + s * w;
        else if (Math.PI - Math.abs(q) < w) a = v + s * (Math.PI - w);
      } // ni delante ni justo detrás de la protagonista
      X.coloca(
        l,
        k,
        r * Math.cos(a),
        r * Math.sin(a),
        0.62 * e + 0.05,
        az() * TAU,
        az() < c.caidas ? az() * TAU : 0,
      );
      X.olvida(l, k);
      mfase[m] = az() * 100;
      mg[m] = az() * TAU;
    }
    pon();
  }
  // en la primera parte del entrenamiento a todas las piezas se les decía hacia dónde ir y no se hablaban; en la segunda solo lo sabe el centro
  let guiadas = [];
  function pon() {
    const g = guiadas[edad];
    X.ponRumbo(g ? 1 : 0);
    X.ponNervio(0, g ? 0 : nervio);
    for (let l = 0; l < nl; l++) {
      X.ponEdad(l, edad);
      X.ponRuido(l, ruido);
    }
    if (E) {
      E.ponRumbo(g ? 1 : 0);
      E.ponNervio(g ? 0 : nervio);
      E.ponEdad(0, edad);
      E.ponRuido(0, ruido);
    }
  }
  let ruido = 0;
  const extremo = (j, s) => {
    const q = j * 8,
      x = S[q + 3],
      y = S[q + 4],
      z = S[q + 5],
      w = S[q + 6],
      h = (prota.A.largo[j] / 2) * s;
    return [
      S[q] + (1 - 2 * (y * y + z * z)) * h,
      S[q + 1] + 2 * (x * y + w * z) * h,
      S[q + 2] + 2 * (x * z - w * y) * h,
    ];
  };
  // el centro más cercano a un punto
  const cercano = (x, y) => {
    let m = 0,
      b = 1e9;
    for (const c of prota.A.cen) {
      const e = Math.hypot(S[c * 8] - x, S[c * 8 + 1] - y);
      if (e < b) {
        b = e;
        m = c;
      }
    }
    return m;
  };
  // el medio de sus centros
  const medio = () => {
    const c = prota.A.cen;
    let x = 0,
      y = 0;
    for (const b of c) {
      x += S[b * 8] / c.length;
      y += S[b * 8 + 1] / c.length;
    }
    return [x, y];
  };
  function guia() {
    // hacia dónde quiere ir cada parte de la protagonista
    const P = prota,
      A = P.A,
      x = S[0],
      y = S[1];
    P.pos = [x, y, S[2]];
    let dx = luz[0] - x,
      dy = luz[1] - y,
      d = Math.hypot(dx, dy) || 1;
    let v = d < 0.35 ? 0 : Math.min(cfg.vmax || 1.15, 0.35 + d * 0.6);
    if (P.quieta) v = 0;
    for (let i = 0; i < A.np; i++) {
      const s = P.suelta[i],
        j = A.cad[i],
        q = j * 8;
      if (s < 0) {
        const h = P.d.p[i].en;
        if (h != null && P.suelta[h] >= 0) {
          const c = cercano(S[q], S[q + 1]) * 8,
            ex = S[c] - S[q],
            ey = S[c + 1] - S[q + 1],
            e = Math.hypot(ex, ey) || 1;
          E.meta(0, 0, 1 + i, ex / e, ey / e, 0.5);
        }
        continue;
      }
      const c = cercano(S[q], S[q + 1]) * 8,
        cx = S[c],
        cy = S[c + 1],
        R = A.radio[c / 8] - 0.24;
      let ex = cx - S[q],
        ey = cy - S[q + 1],
        e = Math.hypot(ex, ey) || 1;
      const mano = P.cogida >= 0 && de(P.cogida) === i;
      E.meta(0, 0, 1 + i, ex / e, ey / e, mano ? 0 : 0.5);
      // si la pata suelta alcanza al cuerpo, se unen
      P.lejos[i] = Math.max(P.lejos[i], e);
      if (reloj - s > (P.tregua || cfg.tregua) && (P.lejos[i] > 0.85 || reloj - s > 6) && !mano) {
        const p = extremo(j, -1),
          r = extremo(j + 2, 1);
        const cerca =
          Math.min(
            Math.hypot(p[0] - cx, p[1] - cy),
            Math.hypot(S[q] - cx, S[q + 1] - cy),
            Math.hypot(r[0] - cx, r[1] - cy) + 0.05,
            Math.hypot(S[q + 8] - cx, S[q + 9] - cy) + 0.03,
          ) - R;
        if (
          cerca <
            0.24 + cfg.iman + (ayuda ? Math.min(0.45, Math.max(0, (reloj - s - 9) * 0.06)) : 0) &&
          Math.abs(S[q + 2] - S[c + 2]) < 0.6
        )
          engancha(i, p, c / 8);
      }
    }
    // cuando le falta una pata y nadie guía, va a su encuentro
    if (P.auto) {
      let f = -1,
        t = 1e9;
      for (let i = 0; i < A.np; i++)
        if (P.suelta[i] >= 0 && P.suelta[i] < t) {
          t = P.suelta[i];
          f = i;
        }
      if (f >= 0 && reloj - t > cfg.vuelve) {
        const q = A.cad[f] * 8;
        dx = S[q] - x;
        dy = S[q + 1] - y;
        d = Math.hypot(dx, dy) || 1;
        v = d < cfg.espera ? 0 : Math.min(0.9, 0.3 + d * 0.5);
      } else if (f >= 0) v = Math.min(v, 0.6);
    }
    P.vel = v;
    E.meta(0, 0, 0, dx / d, dy / d, v);
  }
  // se une al centro c por el hueco libre que le queda más a mano. Si la lleva el dedo, donde la deje
  function engancha(i, p, c) {
    const P = prota,
      A = P.A,
      d = P.d,
      u = d.p[i],
      q = c * 8,
      ci = A.cen.indexOf(c),
      qx = S[q + 3],
      qy = S[q + 4],
      qz = S[q + 5],
      qw = S[q + 6];
    let vx = p[0] - S[q],
      vy = p[1] - S[q + 1],
      vz = p[2] - S[q + 2];
    // dirección en los ejes del centro, y el hueco libre más cercano
    const tx = 2 * (-qy * vz + qz * vy),
      ty = 2 * (-qz * vx + qx * vz),
      tz = 2 * (-qx * vy + qy * vx);
    const lx = vx + qw * tx - qy * tz + qz * ty,
      ly = vy + qw * ty - qz * tx + qx * tz;
    let a = Math.atan2(ly, lx);
    const oc = [];
    d.p.forEach((o, k) => {
      if (k !== i && o.en == null && o.c === ci && P.suelta[k] === -1) oc.push(o.ang);
    });
    d.c.forEach((o, r) => {
      if (o.de === ci) oc.push(o.dir);
      if (r === ci && o.de >= 0) oc.push(o.dir + Math.PI);
    });
    const cuantas = Math.max(
      3,
      d.p.filter((o) => o.en == null && o.c === ci).length + (d.c.length > 1 ? 2 : 0),
    );
    let mejor = a,
      mc = 1e9;
    for (let g = 0; g < 72; g++) {
      const b = (g * TAU) / 72;
      let m = 9;
      for (const w of oc) m = Math.min(m, Math.abs(CU.vuelta(b - w)));
      const co =
        Math.abs(CU.vuelta(b - a)) + Math.max(0, Math.min(0.95, (TAU / cuantas) * 0.8) - m) * 9;
      if (co < mc) {
        mc = co;
        mejor = b;
      }
    }
    const otro = u.c !== ci || u.en != null;
    u.ang = mejor;
    u.meta = null;
    P.suelta[i] = -1;
    if (!P.suelta.some((v) => v >= 0)) P.tregua = 0;
    if (otro) {
      cambia(() => {
        u.c = ci;
        delete u.en;
      });
      P.suelta[i] = -1;
    }
    CU.ancla(E, 0, 0, d, i);
    E.pesa(0, 0);
    E.une(0, 0, P.A.cad[i]);
    av.push({ q: 'union', pata: i, p });
  }
  function arranca(i, s = 0, brio = 1) {
    const P = prota,
      A = P.A;
    if (i >= A.np || i < 0 || (P.suelta[i] >= 0 && !s)) return;
    const j = A.cad[i] + s,
      fin = A.cad[i] + 3,
      p = extremo(j, -1),
      c = A.niv[A.pad[A.cad[i]]] ? 0 : A.pad[A.cad[i]] * 8;
    E.suelta(0, 0, j);
    if (!s) {
      P.suelta[i] = reloj;
      P.lejos[i] = 0;
    }
    let n = [p[0] - S[c], p[1] - S[c + 1], p[2] - S[c + 2]],
      l = Math.hypot(...n) || 1;
    n = n.map((v) => v / l);
    const h = Math.hypot(n[0], n[1]) || 1;
    if (P.cogida < 0 || de(P.cogida) !== i) {
      for (let b = j; b < fin; b++)
        E.lanza(0, 0, b, (n[0] / h) * 2.9 * brio, (n[1] / h) * 2.9 * brio, 1.7 * brio);
      for (let b = 0; b < A.n; b++)
        if (b < j || b >= fin) E.lanza(0, 0, b, (-n[0] / h) * 0.35, (-n[1] / h) * 0.35, 0);
    }
    av.push({ q: 'rotura', pata: i, p, n });
  }
  function mano() {
    const P = prota,
      h = P.coge;
    manos[0] = -1;
    if (!h) return;
    const i = de(h.b);
    const e = new Int32Array(manos.buffer, manos.byteOffset, 1);
    e[0] = h.b;
    manos[1] = h.l[0];
    manos[2] = h.l[1];
    manos[3] = h.l[2];
    manos[4] = h.t[0];
    manos[5] = h.t[1];
    manos[6] = h.t[2];
    manos[7] = i >= 0 ? 230 : 520;
    manos[8] = i >= 0 ? 70 : 130;
    const q = h.b * 8,
      D = Math.hypot(h.t[0] - S[q], h.t[1] - S[q + 1], h.t[2] - S[q + 2]);
    if (i >= 0) {
      const suelta = P.suelta[i] >= 0;
      const lejania = Math.hypot(h.t[0] - h.t0[0], h.t[1] - h.t0[1], h.t[2] - h.t0[2]);
      const tira = suelta
        ? 0
        : Math.min(1, Math.max(0, (D - 0.22) / cfg.tiron, (lejania - 0.25) / 0.6)); // o estira de golpe o la lleva lejos: en los dos casos se arranca
      h.tira = tira;
      if (tira >= 1 && !suelta) {
        arranca(i);
        h.tira = 0;
      }
    } else h.tira = 0;
  }
  let ultPie = new Float32Array(NL);
  function pisadas() {
    for (let i = 0; i < prota.A.np; i++) {
      const j = prota.A.cad[i] + 2,
        f = mem[j * 28 + 25],
        t = f > 4 ? 1 : 0;
      if (t && !ultPie[j]) {
        const p = extremo(j, 1);
        av.push({ q: 'pie', pata: i, p, f: Math.min(1, f / 55) });
      }
      ultPie[j] = t;
    }
  }
  function pastorea() {
    // cada una sigue el rumbo común sin pisar a las demás
    const d = 0;
    const G = 2.2,
      mapa = new Map(),
      [hx, hy] = cfg.prota ? medio() : [cfg.cx, cfg.cy],
      mete = (x, y, m) => {
        const k = Math.floor(x / G) * 7919 + Math.floor(y / G);
        let a = mapa.get(k);
        if (!a) mapa.set(k, (a = []));
        a.push(m);
      };
    for (let m = 0; m < NM; m++) {
      const q = o(d + (m >> 2), m & 3, 0);
      mete((mx[m] = sal[q]), (my[m] = sal[q + 1]), m);
    }
    for (let i = 0; i < otros.length; i += 3) mete(otros[i], otros[i + 1], -1 - i); // las de los demás obreros: de esas solo se aparta, no las mueve
    const ax = ojo ? ojo[0] - hx : 0,
      ay = ojo ? ojo[1] - hy : 0,
      al = Math.hypot(ax, ay) || 1,
      pasillo = ojo && lejos < 7;
    let gx = luz[0] - hx,
      gy = luz[1] - hy,
      gd = Math.hypot(gx, gy);
    const vb = quietas ? 0 : gd < 0.8 ? 0.0 : Math.min(1.05, 0.3 + gd * 0.35);
    gx /= gd || 1;
    gy /= gd || 1;
    const R = cfg.radio;
    for (let m = 0; m < NM; m++) {
      const x = mx[m],
        y = my[m],
        l = d + (m >> 2),
        k = m & 3;
      let sx = 0,
        sy = 0;
      const a = Math.floor(x / G),
        b = Math.floor(y / G);
      for (let i = -1; i < 2; i++)
        for (let j = -1; j < 2; j++) {
          const w = mapa.get((a + i) * 7919 + b + j);
          if (w)
            for (const n of w)
              if (n !== m) {
                const g = -1 - n,
                  ux = x - (n < 0 ? otros[g] : mx[n]),
                  uy = y - (n < 0 ? otros[g + 1] : my[n]),
                  u = ux * ux + uy * uy;
                const r = 1.12 * (mesc[m] + (n < 0 ? otros[g + 2] : mesc[n]));
                if (u < r * r && u > 1e-6) {
                  const f = (1 - Math.sqrt(u) / r) / Math.sqrt(u);
                  sx += ux * f;
                  sy += uy * f;
                }
              }
        }
      // hueco alrededor de la protagonista
      const ux = x - hx,
        uy = y - hy,
        u = Math.hypot(ux, uy) || 1;
      const hueco =
        (prota.tregua ? 4.8 : lejos > 7 ? 2 : cfg.claro) * (hielo ? 1.3 : 1) + cfg.bulto;
      // sobre el hielo resbalan hasta ella: si llegan demasiado cerca, algo las aparta con suavidad
      if (u < 2.3 + cfg.bulto * 0.7) {
        const f = (2.4 + cfg.bulto * 0.7 - u) * 0.8;
        for (let b = 0; b < NB; b++) X.lanza(l, k, b, (ux / u) * f, (uy / u) * f, 0);
      }
      if (u < hueco) {
        const f = ((hueco - u) / hueco) * 2.2;
        sx += (ux / u) * f;
        sy += (uy / u) * f;
      }
      // y nadie se cruza entre ella y la cámara
      if (pasillo && u < 9) {
        const s = (ux * ax + uy * ay) / al;
        if (s < al + 1) {
          const p = (ux * -ay + uy * ax) / al,
            b = s > 0 ? 1.9 * Math.max(1, lejos / 3.6) : 1.35 * (1 - s / al);
          if (Math.abs(p) < b) {
            const f = ((b - Math.abs(p)) / b) * 2.4 * (p < 0 ? -1 : 1);
            sx += (-ay / al) * f;
            sy += (ax / al) * f;
          }
        }
      }
      mfase[m] += DT * 6;
      const w = 0.35 * Math.sin(mfase[m] * 0.21 + m);
      let tx = gx * vb * Math.cos(w) - gy * vb * Math.sin(w) + sx * 1.5,
        ty = gy * vb * Math.cos(w) + gx * vb * Math.sin(w) + sy * 1.5;
      const t = Math.hypot(tx, ty);
      mv[m] = t < 0.12 ? 0 : Math.min(1.2, t);
      X.meta(l, k, 0, t > 1e-4 ? tx / t : 1, t > 1e-4 ? ty / t : 0, mv[m]);
      // las que se quedan atrás reaparecen por delante, dentro de la bruma
      if (u > R) {
        const nx = hx - (ux / u) * (R - 0.5) * (0.9 + 0.1 * az()) - x + (az() - 0.5) * 3,
          ny = hy - (uy / u) * (R - 0.5) * (0.9 + 0.1 * az()) - y + (az() - 0.5) * 3;
        for (let b = 0; b < NB; b++)
          X.traslada(l, k, b, nx, ny, X.altura(x + nx, y + ny) - X.altura(x, y), 0, 0, 0);
        salto[m] = 1;
      }
    }
  }
  // ---------- montarle otro cuerpo ----------
  const bulto = (d) => Math.max(0, (d.c.length - 1) * 0.42 + (d.p.length > 8 ? 0.25 : 0));
  function forma(m) {
    const P = prota,
      d = P.d;
    const pon = (d, c) => {
        d.p.push({
          c,
          l: d.dist ? CU.LARGOS.map((v) => v * (0.82 + 0.38 * az())) : CU.LARGOS.slice(),
          e: d.dist ? d.e * (0.7 + 0.6 * az()) : d.e,
          f: 1,
        });
      },
      cuantas = (d) => d.c.map((_, q) => d.p.filter((p) => p.c === q && p.en == null).length),
      cae = (b, f = 1) =>
        av.push({ q: 'cae', p: [S[b * 8], S[b * 8 + 1], S[b * 8 + 2]], n: [0, 0, 1], f });
    const quita = (d) => {
      const i = quita1(d);
      if (i < 0) return false;
      if (d.p[i].b != null) cae(d.p[i].b);
      d.p.splice(i, 1);
      for (const p of d.p) if (p.en > i) p.en--;
      return true;
    };
    if (m.que === 'patas') {
      if (m.v > 0) {
        if (d.p.length < CU.MAXP)
          cambia((d) => {
            const n = cuantas(d);
            pon(d, n.indexOf(Math.min(...n)));
          });
      } else if (d.p.length > 3)
        cambia((d) => {
          quita(d);
        });
    } else if (m.que === 'centros') {
      if (m.v > 0) {
        if (d.c.length < CU.MAXC)
          cambia((d) => {
            const u = d.c.length - 1;
            d.c.push({ de: u, dir: u ? d.c[u].dir : mejorLado(d), R: 0.24 });
            const q = u + 1,
              n = q > 1 ? 2 : 4;
            while (d.p.length + n > CU.MAXP && quita(d));
            for (let i = 0; i < n; i++) pon(d, q);
          });
      } else if (d.c.length > 1)
        cambia((d) => {
          const q = d.c.length - 1;
          cae(d.c[q].b, 2);
          const van = d.p.map((p, i) => (p.c === q && p.en == null ? i : -1)).filter((i) => i >= 0),
            va = (p, i) => van.includes(i) || van.includes(p.en);
          d.p.forEach((p, i) => {
            if (va(p, i)) cae(p.b);
          });
          const nuevo = [],
            donde = {};
          d.p.forEach((p, i) => {
            if (!va(p, i)) {
              donde[i] = nuevo.length;
              nuevo.push(p);
            }
          });
          for (const p of nuevo) if (p.en != null) p.en = donde[p.en];
          d.p = nuevo;
          d.c.pop();
          while (d.p.length < 4) pon(d, 0);
        });
    } else if (m.que === 'reves') {
      let i = d.p.findIndex((p) => p.rev);
      const si = i < 0;
      if (si) i = delante(d);
      cambia((d) => {
        d.p[i].rev = si;
      });
      const j = P.A.cad[i];
      E.afloja(j, 0.02);
      av.push({ q: 'gira', b: j, pata: i });
    } else if (m.que === 'distintas') {
      cambia((d) => {
        d.dist = !d.dist;
        for (const p of d.p) {
          p.e = d.dist ? d.e * (0.7 + 0.6 * az()) : d.e;
          p.l = CU.LARGOS.map((v) => v * (d.dist ? 0.82 + 0.38 * az() : 1));
        }
      });
      for (const j of P.A.cad) av.push({ q: 'gira', b: j });
    } else {
      // uno al azar, de los mismos que se sortean en el examen: se queda el centro con las patas que pueda aprovechar, y lo demás brota
      const v = m.que === 'clase' ? m.v : 'azar',
        u = CU.azar(m.semilla ?? Math.floor(az() * 1e9)),
        n = CU.sortea(CU.forma(v, u), u);
      n.dist = !!n.cl.dist;
      cambia((d) => {
        n.c[0].b = d.c[0].b;
        const mias = d.p.filter((p, i) => p.c === 0 && p.en == null && P.suelta[i] < 0),
          suyas = n.p.filter((p) => p.c === 0 && p.en == null);
        for (const p of n.p) p.ang = null;
        suyas.forEach((p, i) => {
          const o = mias[i];
          if (o) {
            p.b = o.b;
            p.s = -1;
            p.j = 0;
            p.ang = o.ang;
            if (!!o.rev !== !!p.rev) p.floja = true;
          }
        });
        d.p.forEach((p, i) => {
          if (!mias.slice(0, suyas.length).includes(p)) cae(p.b);
        });
        for (let q = 1; q < d.c.length; q++) cae(d.c[q].b, 2);
        return n;
      });
      P.d.p.forEach((p, i) => {
        if (p.floja) {
          E.afloja(P.A.cad[i], 0.02);
          delete p.floja;
        }
      });
      P.d.clase = v;
    }
    if (m.que !== 'azar' && m.que !== 'clase') P.d.clase = '';
    cfg.bulto = bulto(P.d);
  }
  const delante = (d) => {
    const i = d.p.findIndex((p, k) => p.en == null && !d.p.some((o) => o.en === k));
    return Math.max(0, i);
  };
  // quita la pata que menos falta hace: del centro que más tenga, la última que se puso
  function quita1(d) {
    const n = d.c.map((_, q) => d.p.filter((p) => p.c === q).length),
      q = n.lastIndexOf(Math.max(...n));
    for (let i = d.p.length - 1; i >= 0; i--)
      if (d.p[i].c === q && !d.p.some((o) => o.en === i)) return i;
    return -1;
  }
  const mejorLado = (d) => {
    let m = 0,
      b = -1;
    for (let g = 0; g < 48; g++) {
      const a = (g * TAU) / 48;
      let s = 9;
      for (const p of d.p)
        if (p.c === 0 && p.en == null) s = Math.min(s, Math.abs(CU.vuelta(p.ang - a)));
      if (s > b) {
        b = s;
        m = a;
      }
    }
    return m;
  };
  // multiplicaciones de la física por criatura y decisión: siempre las mismas, contadas una a una con cuentas/cuenta.sh
  const FIS = (L) => 2617 + 22458 * L,
    FISL = (A) => 2613 + 22325 * A.np + 7385 * (A.nc - 1);
  let porLote = [],
    porProta = 0,
    cuentas = 0;
  let ayuda = true; // con ayuda, a la que se atasca se la empuja y el imán alcanza más pasados 9 segundos. Sin ella, como en el examen, nada de eso
  let salto,
    quietas = false,
    cuentaT = 0,
    gasto = 0;
  function onda(x, y, f, R) {
    const d = 0;
    const golpea = (l, k) => {
      const q = l < 0 ? 0 : o(l, k, 0),
        T = l < 0 ? S : sal,
        ux = T[q] - x,
        uy = T[q + 1] - y,
        u = Math.hypot(ux, uy) || 0.3;
      pend.push({
        t: reloj + u / 14,
        l,
        k,
        vx: ux / u,
        vy: uy / u,
        f: f * Math.max(0.35, 1 - u / R),
      });
    };
    for (let m = 0; m < NM; m++) golpea(d + (m >> 2), m & 3);
    if (cfg.prota) golpea(-1, 0);
  }
  let pend = [];
  // la que lleva unos segundos sin moverse aunque quiera ir a algún sitio recibe un empujoncito y lo vuelve a intentar
  let anclas = null,
    plazo = 2.8;
  function reintenta() {
    if (!ayuda) return;
    const d = 0;
    if (!anclas) anclas = new Float32Array((NM + 1 + MP) * 3);
    const mira = (i, l, k, quiere, e) => {
      const T = l < 0 ? S : sal,
        q = l < 0 ? 0 : o(l, k, 0),
        a = i * 3;
      if (
        !quiere ||
        T[q + 2] - X.altura(T[q], T[q + 1]) > 0.32 * e ||
        Math.hypot(T[q] - anclas[a], T[q + 1] - anclas[a + 1]) > 0.9
      ) {
        anclas[a] = T[q];
        anclas[a + 1] = T[q + 1];
        anclas[a + 2] = reloj;
        return;
      }
      if (reloj - anclas[a + 2] > plazo) {
        anclas[a + 2] = reloj;
        const g = az() * TAU;
        pend.push({
          t: reloj,
          l,
          k,
          vx: Math.cos(g),
          vy: Math.sin(g),
          f: 3 * Math.sqrt(e),
          giro: 5.6,
        });
      }
    };
    if (cfg.prota) mira(NM, -1, 0, prota.vel > 0.2 && prota.cogida < 0, 1);
    if (cfg.prota)
      for (let i = 0; i < prota.A.np; i++) {
        const a = (NM + 1 + i) * 3,
          j = prota.A.cad[i],
          q = (j + 1) * 8;
        if (
          prota.suelta[i] < 0 ||
          reloj - prota.suelta[i] < 3 ||
          (prota.cogida >= 0 && de(prota.cogida) === i) ||
          Math.hypot(S[q] - anclas[a], S[q + 1] - anclas[a + 1]) > 0.4
        ) {
          anclas[a] = S[q];
          anclas[a + 1] = S[q + 1];
          anclas[a + 2] = reloj;
          continue;
        }
        if (reloj - anclas[a + 2] > 2.6) {
          anclas[a + 2] = reloj;
          const c = cercano(S[q], S[q + 1]) * 8,
            ux = S[c] - S[q],
            uy = S[c + 1] - S[q + 1],
            u = Math.hypot(ux, uy) || 1,
            g = (az() - 0.5) * 2;
          for (let s = 0; s < 3; s++)
            E.lanza(
              0,
              0,
              j + s,
              (ux / u) * 1.1 - (uy / u) * g * (1 - s),
              (uy / u) * 1.1 + (ux / u) * g * (1 - s),
              2.1 + 0.5 * s * g,
            );
        }
      }
    if (!quietas) for (let m = 0; m < NM; m++) mira(m, d + (m >> 2), m & 3, mv[m] > 0.25, mesc[m]);
  }
  function impulsos() {
    if (!pend.length) return;
    pend = pend.filter((p) => {
      if (p.t > reloj) return true;
      const yo = p.l < 0,
        T = yo ? S : sal,
        M = yo ? E : X,
        c = yo ? 0 : o(p.l, p.k, 0),
        n = yo ? prota.A.n : NB,
        l = yo ? 0 : p.l;
      if (p.giro) {
        for (let b = 0; b < n; b++) {
          const q = c + b * 8,
            rx = T[q] - T[c],
            ry = T[q + 1] - T[c + 1],
            rz = T[q + 2] - T[c + 2];
          if (rx * rx + ry * ry + rz * rz < 2)
            M.lanza(
              l,
              p.k,
              b,
              p.vy * rz * p.giro,
              -p.vx * rz * p.giro,
              p.f + (p.vx * ry - p.vy * rx) * p.giro,
            );
        }
        return false;
      }
      for (let b = 0; b < n; b++) {
        const g = b ? 0.75 + 0.7 * az() : 1;
        M.lanza(l, p.k, b, p.vx * p.f * g, p.vy * p.f * g, p.f * (0.55 + 0.3 * az()));
      }
      return false;
    });
  }
  function paso() {
    const t0 = performance.now();
    reloj += DT;
    mueveSuelo();
    if (cfg.prota) {
      guia();
      mano();
      acomoda();
    }
    if (++cuentaT % 5 === 0) {
      pastorea();
      if (cuentaT % 15 === 0 && edad > 1) reintenta();
    }
    impulsos();
    X.tic(0, activos);
    for (let l = 0; l < activos; l++) cuentas += porLote[l];
    if (cfg.prota) {
      if (suelaE !== versionSuelo) {
        suelaE = versionSuelo;
        HE.set(H);
      }
      E.tic(0, 1);
      cuentas += porProta;
      pisadas();
    }
    const t = performance.now() - t0;
    gasto = gasto ? gasto * 0.95 + t * 0.05 : t;
    envia();
  }
  function envia() {
    const n = activos * 4 * HOG;
    let b = libres.pop();
    if (!b || b.length < n) b = new Float32Array(nl * 4 * HOG);
    b.set(sal.subarray(0, n));
    const m = {
      q: 'cuadro',
      n: cfg.numero,
      b,
      reloj,
      lotes: activos,
      gasto,
      av,
      ops: X.cuenta() + (E ? E.cuenta() : 0),
      fis: cuentas,
      t: performance.timeOrigin + performance.now(),
    };
    cuentas = 0;
    let tr = [b.buffer];
    if (cfg.prota) {
      const n = prota.A.n;
      m.ella = S.slice(0, n * 8);
      m.mente = mem.slice(0, n * 28);
      tr.push(m.ella.buffer, m.mente.buffer);
      m.suelta = Array.from(prota.suelta).slice(0, prota.A.np);
      m.va = prota.va;
      if (prota.va !== vaEnviada) {
        vaEnviada = prota.va;
        m.arbol = prota.A;
        m.resumen = {
          patas: prota.A.np,
          centros: prota.A.nc,
          reves: prota.d.p.map((p, i) => (p.rev ? i : -1)).filter((i) => i >= 0),
          distintas: !!prota.d.dist,
          colgadas: prota.d.p.filter((p) => p.en != null).length,
          clase: prota.d.clase || '',
        };
      }
      m.tira = prota.coge ? prota.coge.tira || 0 : 0;
      if (versionSuelo !== enviada) {
        enviada = versionSuelo;
        m.suelo = H.slice();
        m.version = versionSuelo;
        tr.push(m.suelo.buffer);
      }
    }
    if (salto && salto.some((v) => v)) {
      m.salto = salto.slice();
      salto.fill(0);
    }
    av = [];
    postMessage(m, tr);
  }
  let enviada = -1,
    vaEnviada = -1;
  function bucle() {
    if (!marcha) return;
    const t = performance.now();
    if (t - previsto > 200) previsto = t - 34;
    let n = 0;
    while (previsto <= t && n < 2) {
      paso();
      previsto += 1000 * DT;
      n++;
    }
    if (n === 2 && performance.now() > previsto) lento++;
    else lento = Math.max(0, lento - 0.05);
    if (lento > 12 && activos > 2) {
      activos = Math.max(2, Math.floor(activos * 0.8));
      lento = 0;
      previsto = performance.now();
    }
    temp = setTimeout(bucle, Math.max(0, previsto - performance.now()));
  }
  const orden = {
    async crea(m) {
      const mod = await WebAssembly.instantiate(m.wasm, {
        env: { sinf: Math.sin, cosf: Math.cos, expf: Math.exp, logf: Math.log, atan2f: Math.atan2 },
      });
      X = mod.instance.exports;
      const B = X.memory.buffer;
      if (m.libre) {
        E = (
          await WebAssembly.instantiate(m.libre, {
            env: {
              sinf: Math.sin,
              cosf: Math.cos,
              expf: Math.exp,
              logf: Math.log,
              atan2f: Math.atan2,
            },
          })
        ).instance.exports;
        const C = E.memory.buffer;
        S = new Float32Array(C, E.salida(), NL * 8);
        mem = new Float32Array(C, E.memoria(), NL * 28);
        manos = new Float32Array(C, E.manos(), 36);
        for (let i = 0; i < 4; i++) new Int32Array(C, E.manos() + i * 36, 1)[0] = -1;
        HE = new Float32Array(C, E.suelo(), 128 * 128);
        m.edades.forEach((e, i) => new Float32Array(C, E.pesos(i), E.npesos()).set(e));
      }
      H = new Float32Array(B, X.suelo(), 128 * 128);
      guiadas = m.guiadas || [];
      m.edades.forEach((e, i) => new Float32Array(B, X.pesos(i), X.npesos()).set(e));
      sal = new Float32Array(B, X.salida());
      for (let i = 0; i < 4; i++) new Int32Array(B, X.manos() + i * 36, 1)[0] = -1;
      edad = m.edad;
      ruido = m.ruido || 0;
      m.cfg.bulto = 0;
      prepara(m.cfg);
      salto = new Uint8Array(NM);
      X.tic(0, nl);
      if (E) E.tic(0, 1);
      reloj = 0;
      postMessage({ q: 'listo', n: cfg.numero, manada: NM, formas, primero: 0 });
      envia();
    },
    marcha() {
      if (!marcha) {
        marcha = true;
        previsto = performance.now();
        bucle();
      }
    },
    para() {
      marcha = false;
      clearTimeout(temp);
    },
    pasos(m) {
      for (let i = 0; i < m.n; i++) paso();
    },
    edad(m) {
      edad = m.v;
      ruido = m.ruido || 0;
      pon();
    },
    luz(m) {
      if (isFinite(m.p[0] + m.p[1])) luz = m.p;
      if (m.ojo && isFinite(m.ojo[0] + m.ojo[1])) {
        ojo = m.ojo;
        lejos = m.lejos;
      }
      prota.auto = !!m.auto;
    },
    quietas(m) {
      quietas = m.v;
      prota.quieta = m.v;
    },
    coge(m) {
      if (m.b >= prota.A.n) return;
      prota.coge = m.b >= 0 ? { b: m.b, l: m.l, t: m.t, t0: m.t.slice(), tira: 0 } : null;
      prota.cogida = m.b;
    },
    mueve(m) {
      if (prota.coge) prota.coge.t = m.t;
    },
    deja() {
      const P = prota,
        i = P.cogida > 0 ? de(P.cogida) : -1;
      P.coge = null;
      P.cogida = -1;
      // si se deja una pata suelta encima del cuerpo, se queda donde se ha puesto
      if (i >= 0 && P.suelta[i] >= 0) {
        const a = extremo(P.A.cad[i], -1),
          b = extremo(P.A.cad[i] + 2, 1);
        for (const p of [a, b]) {
          const c = cercano(p[0], p[1]),
            q = c * 8;
          if (Math.hypot(p[0] - S[q], p[1] - S[q + 1], p[2] - S[q + 2]) < P.A.radio[c] + 0.2) {
            engancha(i, p, c);
            break;
          }
        }
      }
    },
    arranca(m) {
      arranca(m.i, m.s || 0);
    },
    desmonta(m) {
      prota.tregua = 2.4;
      for (let i = 0; i < prota.A.np; i++)
        if (prota.suelta[i] === -1) arranca(i, 0, (m.brio || 1.25) + 0.45 * az());
    },
    suelo(m) {
      ponSuelo(m.v);
    },
    hielo(m) {
      hielo = m.v;
      for (let l = 0; l < nl; l++)
        for (let k = 0; k < 4; k++) X.mundo(l, k, hielo ? 0.16 : 0.9, gravedad);
      if (E) for (let k = 0; k < 4; k++) E.mundo(0, k, hielo ? 0.16 : 0.9, gravedad);
    },
    gravedad(m) {
      gravedad = m.v;
      orden.hielo({ v: hielo });
    },
    cables(m) {
      cruce = m.v;
      X.rodillas(m.v);
      if (E) E.rodillas(m.v);
      plazo = m.v < 0 ? 1.8 : 2.8;
    },
    apaga(m) {
      const c = prota.A.cad[m.i];
      for (let j = c; j < c + 3; j++) E.apaga(j, m.v);
    }, // solo para el control: una pata sin red
    nervio(m) {
      nervio = m.v;
      pon();
    },
    ayuda(m) {
      ayuda = m.v;
      anclas = null;
    },
    onda(m) {
      onda(m.p[0], m.p[1], m.f, m.R || 40);
    },
    cuerpo(m) {
      forma(m);
    },
    nace() {
      prota.d = CU.ponAngulos(CU.reparte(CU.normal(5)));
      prota.d.a0 = 0.3;
      cfg.bulto = 0;
      nace();
    },
    centro(m) {
      if (m.p) {
        cfg.cx = m.p[0];
        cfg.cy = m.p[1];
      }
      if (m.otros) otros = m.otros;
    },
    devuelve(m) {
      if (libres.length < 4) libres.push(m.b);
    },
    lotes(m) {
      activos = Math.min(nl, m.v);
    },
  };
  onmessage = async (e) => {
    if (e.data.q === 'crea')
      try {
        await orden.crea(e.data);
      } catch (x) {
        postMessage({ q: 'fallo', m: String(x) });
      }
    else if (X) return orden[e.data.q](e.data);
  };
}
