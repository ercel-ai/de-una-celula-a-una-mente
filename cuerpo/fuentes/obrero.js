// El obrero: lleva la física y las redes en segundo plano, treinta decisiones por segundo. Se crea
// desde un Blob.
// Cada obrero tiene lotes de cuatro criaturas. El primero lleva además a la protagonista (lote 0,
// carril 0).
function OBRERO() {
  const NB = 19,
    SEG = 3,
    MEM = 24,
    DT = 1 / 30,
    TAU = Math.PI * 2,
    HOG = NB * 8;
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
    L: 5,
    ang: [],
    suelta: new Float64Array(6).fill(-1),
    tironDesde: -1,
    cogida: -1,
    coge: null,
    lejos: new Float64Array(6),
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
  const o = (l, k, b) => ((l * 4 + k) * NB + b) * 8;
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
    cy;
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
  function nace() {
    // la protagonista, recién nacida
    const P = prota,
      L = P.L;
    P.esc = 1;
    P.tregua = 0;
    P.coge = null;
    P.cogida = -1;
    P.lejos.fill(0);
    X.forma(0, 0, 1, 0.24, 0.3, 0.3, 0.28, 1);
    for (let i = 0; i < 6; i++) {
      X.angulo(0, 0, i, 0.3 + (i * TAU) / L);
      P.suelta[i] = i < L ? -1 : -2;
      for (let s = 0; s < SEG; s++)
        if (i < L) {
          for (let j = 1 + i * 3; j < 4 + i * 3; j++) X.une(0, 0, j, -100);
        }
    }
    for (let i = 0; i < 6; i++) for (let s = 0; s < 3; s++) X.rigida(0, 0, 1 + i * 3 + s);
    const x = P.pos[0],
      y = P.pos[1];
    X.coloca(0, 0, x, y, X.altura(x, y) + 0.62, P.giro || 0, 0);
    for (let i = L; i < 6; i++) X.aparca(0, 0, i, x + 300, y + i * 3);
    X.olvida(0, 0);
  }
  function prepara(c) {
    cfg = c;
    NM = c.manada;
    const lotes = (c.prota ? 1 : 0) + Math.ceil(NM / 4);
    nl = activos = lotes;
    const d = c.prota ? 1 : 0;
    NM = (lotes - d) * 4;
    mx = new Float32Array(NM);
    my = new Float32Array(NM);
    mg = new Float32Array(NM);
    mv = new Float32Array(NM);
    mesc = new Float32Array(NM);
    mfase = new Float32Array(NM);
    azarS = c.semilla;
    formas = new Float32Array(NM * 8);
    if (c.prota) {
      X.crea(0, 6, 0, 3, 0);
      X.ponVistas(0, 1);
      porLote[0] = FIS(6);
      for (let k = 0; k < 4; k++) X.mundo(0, k, 0.9, 9.81);
      for (let k = 1; k < 4; k++) X.coloca(0, k, 400, 400 + k * 5, 0.6, 0, 0);
      nace();
    }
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
  // en la primera parte del entrenamiento a todas las piezas se les decía hacia dónde ir y no se
  // hablaban; en la segunda solo lo sabe el centro
  let guiadas = [];
  function pon() {
    const g = guiadas[edad];
    X.ponRumbo(g ? 1 : 0);
    X.ponNervio(0, g ? 0 : nervio);
    for (let l = 0; l < nl; l++) {
      X.ponEdad(l, edad);
      X.ponRuido(l, ruido);
    }
  }
  let ruido = 0;
  const dist = (a, b) =>
    Math.hypot(sal[a] - sal[b], sal[a + 1] - sal[b + 1], sal[a + 2] - sal[b + 2]);
  const extremo = (l, k, j, s) => {
    const q = o(l, k, j),
      x = sal[q + 3],
      y = sal[q + 4],
      z = sal[q + 5],
      w = sal[q + 6],
      h = [0.15, 0.15, 0.14][(j - 1) % 3] * s;
    return [
      sal[q] + (1 - 2 * (y * y + z * z)) * h,
      sal[q + 1] + 2 * (x * y + w * z) * h,
      sal[q + 2] + 2 * (x * z - w * y) * h,
    ];
  };
  function guia() {
    // hacia dónde quiere ir cada parte de la protagonista
    const P = prota,
      c = o(0, 0, 0),
      x = sal[c],
      y = sal[c + 1];
    P.pos = [x, y, sal[c + 2]];
    let dx = luz[0] - x,
      dy = luz[1] - y,
      d = Math.hypot(dx, dy) || 1;
    let v = d < 0.35 ? 0 : Math.min(cfg.vmax || 1.15, 0.35 + d * 0.6);
    if (P.quieta) v = 0;
    for (let i = 0; i < P.L; i++) {
      const s = P.suelta[i];
      if (s < 0) continue;
      const j = 1 + i * 3,
        q = o(0, 0, j);
      let ex = x - sal[q],
        ey = y - sal[q + 1],
        e = Math.hypot(ex, ey) || 1;
      X.meta(
        0,
        0,
        1 + i,
        ex / e,
        ey / e,
        P.cogida >= 0 && (((P.cogida - 1) / 3) | 0) === i ? 0 : 0.5,
      );
      // si la pata suelta alcanza al cuerpo, se unen
      P.lejos[i] = Math.max(P.lejos[i], e);
      if (
        reloj - s > (P.tregua || cfg.tregua) &&
        (P.lejos[i] > 0.85 || reloj - s > 6) &&
        !(P.cogida > 0 && (((P.cogida - 1) / 3) | 0) === i)
      ) {
        const p = extremo(0, 0, j, -1),
          r = extremo(0, 0, j + 2, 1);
        const cerca = Math.min(
          Math.hypot(p[0] - x, p[1] - y),
          Math.hypot(sal[q] - x, sal[q + 1] - y),
          Math.hypot(r[0] - x, r[1] - y) + 0.05,
          Math.hypot(sal[q + 8] - x, sal[q + 9] - y) + 0.03,
        );
        if (
          cerca <
            0.24 + cfg.iman + (ayuda ? Math.min(0.45, Math.max(0, (reloj - s - 9) * 0.06)) : 0) &&
          Math.abs(sal[q + 2] - sal[c + 2]) < 0.6
        )
          engancha(i, p);
      }
    }
    // cuando le falta una pata y nadie guía, va a su encuentro
    if (P.auto) {
      let f = -1,
        t = 1e9;
      for (let i = 0; i < P.L; i++)
        if (P.suelta[i] >= 0 && P.suelta[i] < t) {
          t = P.suelta[i];
          f = i;
        }
      if (f >= 0 && reloj - t > cfg.vuelve) {
        const q = o(0, 0, 1 + f * 3);
        dx = sal[q] - x;
        dy = sal[q + 1] - y;
        d = Math.hypot(dx, dy) || 1;
        v = d < cfg.espera ? 0 : Math.min(0.9, 0.3 + d * 0.5);
      } else if (f >= 0) v = Math.min(v, 0.6);
    }
    P.vel = v;
    X.meta(0, 0, 0, dx / d, dy / d, v);
  }
  function engancha(i, p) {
    const P = prota,
      c = o(0, 0, 0),
      qx = sal[c + 3],
      qy = sal[c + 4],
      qz = sal[c + 5],
      qw = sal[c + 6];
    let vx = p[0] - sal[c],
      vy = p[1] - sal[c + 1],
      vz = p[2] - sal[c + 2];
    // dirección en los ejes del centro, y el hueco libre más cercano
    const tx = 2 * (-qy * vz + qz * vy),
      ty = 2 * (-qz * vx + qx * vz),
      tz = 2 * (-qx * vy + qy * vx);
    const lx = vx + qw * tx - qy * tz + qz * ty,
      ly = vy + qw * ty - qz * tx + qx * tz;
    let a = Math.atan2(ly, lx);
    const oc = [];
    for (let k = 0; k < P.L; k++) if (k !== i && P.suelta[k] === -1) oc.push(P.ang[k]);
    let mejor = a,
      mc = 1e9;
    for (let g = 0; g < 72; g++) {
      const b = (g * TAU) / 72;
      let m = 9;
      for (const w of oc) m = Math.min(m, Math.abs(Math.atan2(Math.sin(b - w), Math.cos(b - w))));
      const co =
        Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) +
        Math.max(0, Math.min(0.95, (TAU / P.L) * 0.8) - m) * 9;
      if (co < mc) {
        mc = co;
        mejor = b;
      }
    }
    P.ang[i] = mejor;
    P.suelta[i] = -1;
    if (!P.suelta.some((v) => v >= 0)) P.tregua = 0;
    X.une(0, 0, 1 + i * 3, mejor);
    av.push({ q: 'union', pata: i, p });
  }
  function arranca(i, s = 0, brio = 1) {
    const P = prota,
      j = 1 + i * 3 + s;
    if (i >= P.L || (P.suelta[i] >= 0 && !s)) return;
    const p = extremo(0, 0, j, -1),
      c = o(0, 0, 0);
    X.suelta(0, 0, j);
    if (!s) {
      P.suelta[i] = reloj;
      P.lejos[i] = 0;
    }
    let n = [p[0] - sal[c], p[1] - sal[c + 1], p[2] - sal[c + 2]],
      l = Math.hypot(...n) || 1;
    n = n.map((v) => v / l);
    const h = Math.hypot(n[0], n[1]) || 1;
    if (P.cogida < 0 || (((P.cogida - 1) / 3) | 0) !== i) {
      for (let b = j; b < 1 + (i + 1) * 3; b++)
        X.lanza(0, 0, b, (n[0] / h) * 2.9 * brio, (n[1] / h) * 2.9 * brio, 1.7 * brio);
      for (let b = 0; b < 1 + P.L * 3; b++)
        if (b < j || b >= 1 + (i + 1) * 3)
          X.lanza(0, 0, b, (-n[0] / h) * 0.35, (-n[1] / h) * 0.35, 0);
    }
    av.push({ q: 'rotura', pata: i, p, n });
  }
  function mano() {
    const P = prota,
      h = P.coge;
    manos[0] = -1;
    if (!h) return;
    const e = new Int32Array(manos.buffer, manos.byteOffset, 1);
    e[0] = h.b;
    manos[1] = h.l[0];
    manos[2] = h.l[1];
    manos[3] = h.l[2];
    manos[4] = h.t[0];
    manos[5] = h.t[1];
    manos[6] = h.t[2];
    manos[7] = h.b ? 230 : 520;
    manos[8] = h.b ? 70 : 130;
    const q = o(0, 0, h.b),
      D = Math.hypot(h.t[0] - sal[q], h.t[1] - sal[q + 1], h.t[2] - sal[q + 2]);
    if (h.b) {
      const i = ((h.b - 1) / 3) | 0;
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
  let ultPie = new Float32Array(NB);
  function pisadas() {
    for (let i = 0; i < 6; i++) {
      const j = 3 + i * 3,
        f = mem[j * 28 + 25],
        t = f > 4 ? 1 : 0;
      if (t && !ultPie[j]) {
        const p = extremo(0, 0, j, 1);
        av.push({ q: 'pie', pata: i, p, f: Math.min(1, f / 55) });
      }
      ultPie[j] = t;
    }
  }
  function pastorea() {
    // cada una sigue el rumbo común sin pisar a las demás
    const d = cfg.prota ? 1 : 0;
    const G = 2.2,
      mapa = new Map();
    const c = o(0, 0, 0),
      hx = cfg.prota ? sal[c] : cfg.cx,
      hy = cfg.prota ? sal[c + 1] : cfg.cy;
    for (let m = 0; m < NM; m++) {
      const q = o(d + (m >> 2), m & 3, 0);
      const x = (mx[m] = sal[q]),
        y = (my[m] = sal[q + 1]),
        k = Math.floor(x / G) * 7919 + Math.floor(y / G);
      let a = mapa.get(k);
      if (!a) mapa.set(k, (a = []));
      a.push(m);
    }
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
                const ux = x - mx[n],
                  uy = y - my[n],
                  u = ux * ux + uy * uy;
                const r = 1.12 * (mesc[m] + mesc[n]);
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
      const hueco = (prota.tregua ? 4.8 : lejos > 7 ? 2 : cfg.claro) * (hielo ? 1.3 : 1);
      // sobre el hielo resbalan hasta ella: si llegan demasiado cerca, algo las aparta con suavidad
      if (u < 2.3) {
        const f = (2.4 - u) * 0.8;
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
  // multiplicaciones de la física por criatura y decisión: siempre las mismas, contadas una a una
  // con cuentas/cuenta.sh
  const FIS = (L) => 2617 + 22458 * L;
  let porLote = [],
    cuentas = 0;
  // con ayuda, a la que se atasca se la empuja y el imán alcanza más pasados 9 segundos. Sin ella,
  // como en el examen, nada de eso
  let ayuda = true;
  let salto,
    quietas = false,
    cuentaT = 0,
    gasto = 0;
  function onda(x, y, f, R) {
    const d = cfg.prota ? 1 : 0;
    const golpea = (l, k) => {
      const q = o(l, k, 0),
        ux = sal[q] - x,
        uy = sal[q + 1] - y,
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
    if (cfg.prota) golpea(0, 0);
  }
  let pend = [];
  // la que lleva unos segundos sin moverse aunque quiera ir a algún sitio recibe un empujoncito y
  // lo vuelve a intentar
  let anclas = null,
    plazo = 2.8;
  function reintenta() {
    if (!ayuda) return;
    const d = cfg.prota ? 1 : 0;
    if (!anclas) anclas = new Float32Array((NM + 7) * 3);
    const mira = (i, l, k, quiere, e) => {
      const q = o(l, k, 0),
        a = i * 3;
      if (
        !quiere ||
        sal[q + 2] - X.altura(sal[q], sal[q + 1]) > 0.32 * e ||
        Math.hypot(sal[q] - anclas[a], sal[q + 1] - anclas[a + 1]) > 0.9
      ) {
        anclas[a] = sal[q];
        anclas[a + 1] = sal[q + 1];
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
    if (cfg.prota) mira(NM, 0, 0, prota.vel > 0.2 && prota.cogida < 0, 1);
    if (cfg.prota)
      for (let i = 0; i < prota.L; i++) {
        const a = (NM + 1 + i) * 3,
          j = 1 + i * 3,
          q = o(0, 0, j + 1);
        if (
          prota.suelta[i] < 0 ||
          reloj - prota.suelta[i] < 3 ||
          (prota.cogida >= 0 && (((prota.cogida - 1) / 3) | 0) === i) ||
          Math.hypot(sal[q] - anclas[a], sal[q + 1] - anclas[a + 1]) > 0.4
        ) {
          anclas[a] = sal[q];
          anclas[a + 1] = sal[q + 1];
          anclas[a + 2] = reloj;
          continue;
        }
        if (reloj - anclas[a + 2] > 2.6) {
          anclas[a + 2] = reloj;
          const c = o(0, 0, 0),
            ux = sal[c] - sal[q],
            uy = sal[c + 1] - sal[q + 1],
            u = Math.hypot(ux, uy) || 1,
            g = (az() - 0.5) * 2;
          for (let s = 0; s < 3; s++)
            X.lanza(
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
      if (p.giro) {
        const c = o(p.l, p.k, 0);
        for (let b = 0; b < NB; b++) {
          const q = o(p.l, p.k, b),
            rx = sal[q] - sal[c],
            ry = sal[q + 1] - sal[c + 1],
            rz = sal[q + 2] - sal[c + 2];
          if (rx * rx + ry * ry + rz * rz < 2)
            X.lanza(
              p.l,
              p.k,
              b,
              p.vy * rz * p.giro,
              -p.vx * rz * p.giro,
              p.f + (p.vx * ry - p.vy * rx) * p.giro,
            );
        }
        return false;
      }
      for (let b = 0; b < NB; b++) {
        const g = b ? 0.75 + 0.7 * az() : 1;
        X.lanza(p.l, p.k, b, p.vx * p.f * g, p.vy * p.f * g, p.f * (0.55 + 0.3 * az()));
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
    }
    if (++cuentaT % 5 === 0) {
      pastorea();
      if (cuentaT % 15 === 0 && edad > 1) reintenta();
    }
    impulsos();
    X.tic(0, activos);
    for (let l = 0; l < activos; l++) cuentas += porLote[l];
    if (cfg.prota) pisadas();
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
      ops: X.cuenta(),
      fis: cuentas,
      t: performance.timeOrigin + performance.now(),
    };
    cuentas = 0;
    let tr = [b.buffer];
    if (cfg.prota) {
      m.mente = mem.slice(0, NB * 28);
      tr.push(m.mente.buffer);
      m.suelta = Array.from(prota.suelta);
      m.L = prota.L;
      m.ang = prota.ang.slice();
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
  let enviada = -1;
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
    if (lento > 12 && activos > (cfg.prota ? 3 : 2)) {
      activos = Math.max(cfg.prota ? 3 : 2, Math.floor(activos * 0.8));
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
      H = new Float32Array(B, X.suelo(), 128 * 128);
      guiadas = m.guiadas || [];
      m.edades.forEach((e, i) => new Float32Array(B, X.pesos(i), X.npesos()).set(e));
      sal = new Float32Array(B, X.salida());
      mem = new Float32Array(B, X.memoria(), NB * 28);
      manos = new Float32Array(B, X.manos(), 36);
      for (let i = 0; i < 4; i++) new Int32Array(B, X.manos() + i * 36, 1)[0] = -1;
      edad = m.edad;
      ruido = m.ruido || 0;
      prota.L = m.cfg.L || 5;
      for (let i = 0; i < 6; i++) prota.ang[i] = 0.3 + (i * TAU) / prota.L;
      prepara(m.cfg);
      salto = new Uint8Array(NM);
      X.tic(0, nl);
      reloj = 0;
      postMessage({ q: 'listo', n: cfg.numero, manada: NM, formas, primero: cfg.prota ? 1 : 0 });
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
      prota.coge = m.b >= 0 ? { b: m.b, l: m.l, t: m.t, t0: m.t.slice(), tira: 0 } : null;
      prota.cogida = m.b;
    },
    mueve(m) {
      if (prota.coge) prota.coge.t = m.t;
    },
    deja() {
      prota.coge = null;
      prota.cogida = -1;
    },
    arranca(m) {
      arranca(m.i, m.s || 0);
    },
    desmonta(m) {
      prota.tregua = 2.4;
      for (let i = 0; i < prota.L; i++)
        if (prota.suelta[i] === -1) arranca(i, 0, (m.brio || 1.25) + 0.45 * az());
    },
    suelo(m) {
      ponSuelo(m.v);
    },
    hielo(m) {
      hielo = m.v;
      for (let l = 0; l < nl; l++)
        for (let k = 0; k < 4; k++) X.mundo(l, k, hielo ? 0.16 : 0.9, gravedad);
    },
    gravedad(m) {
      gravedad = m.v;
      orden.hielo({ v: hielo });
    },
    cables(m) {
      X.rodillas(m.v);
      plazo = m.v < 0 ? 1.8 : 2.8;
    },
    apaga(m) {
      for (let j = 1 + m.i * 3; j < 4 + m.i * 3; j++) X.apaga(j, m.v);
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
    patas(m) {
      prota.L = m.v;
      for (let i = 0; i < 6; i++) prota.ang[i] = 0.3 + (i * TAU) / m.v;
      nace();
    },
    nace() {
      nace();
    },
    centro(m) {
      cfg.cx = m.p[0];
      cfg.cy = m.p[1];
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
