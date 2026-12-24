// Cuerpos de cualquier forma: cómo se reparten las patas, cómo se sortean y cómo se montan en el motor libre.
// La red practicó siempre con un centro, entre tres y seis patas iguales entre sí y todas del derecho. Lo demás no lo ha visto nunca.
// Un diseño: c, los centros (de: de cuál cuelga; dir: hacia dónde; R) y p, las patas (c: en qué centro; en: o en qué otra pata; l: sus tres largos; e: su tamaño; f: su fuerza; rev: del revés).
function CUERPOS() {
  const TAU = Math.PI * 2,
    SEG = 3,
    MAXP = 12,
    MAXC = 6,
    ELEV = 0.42,
    LADO = 0.75; // LADO: lo que deja libre a cada lado un centro pegado a otro
  const vuelta = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const LARGOS = [0.3, 0.3, 0.28],
    patas = (n) => Array.from({ length: n }, () => ({ c: 0, l: LARGOS.slice(), e: 1, f: 1 }));
  const normal = (n = 5) => ({ c: [{ de: -1, dir: 0, R: 0.24 }], p: patas(n), e: 1, a0: 0.3 });
  // dónde va cada pata: se reparten por igual en los huecos que dejan libres los otros centros
  function reparte(d) {
    d.c.forEach((c, q) => {
      const dirs = [];
      d.c.forEach((o, r) => {
        if (o.de === q) dirs.push(o.dir);
      });
      if (c.de >= 0) dirs.push(c.dir + Math.PI);
      const suyas = d.p.filter((p) => p.en == null && p.c === q),
        n = suyas.length;
      if (!n) return;
      let arcos;
      if (d.lado && d.c.length === 1) arcos = [[d.a0, d.lado]];
      else if (!dirs.length) arcos = [[d.a0 - Math.PI / n, TAU]];
      else {
        const s = dirs.map((a) => ((a % TAU) + TAU) % TAU).sort((a, b) => a - b);
        arcos = s
          .map((a, i) => [a + LADO, (s[i + 1] ?? s[0] + TAU) - a - 2 * LADO])
          .filter((a) => a[1] > 0.3);
      }
      const cu = arcos.map(() => 0);
      for (let i = 0; i < n; i++) {
        let m = 0;
        arcos.forEach((a, k) => {
          if (a[1] / (cu[k] + 1) > arcos[m][1] / (cu[m] + 1) + 1e-6) m = k;
        });
        cu[m]++;
      }
      // cada pata, al sitio que le queda más cerca del que tenía, sin cruzarse: así, al poner o quitar una, las demás solo se corren un poco
      const sitios = [];
      arcos.forEach((a, k) => {
        for (let i = 0; i < cu[k]; i++)
          sitios.push([a[0] + ((i + 0.5) * a[1]) / cu[k], a[1] / cu[k]]);
      });
      const viejas = suyas.filter((p) => p.ang != null),
        nuevas = suyas.filter((p) => p.ang == null),
        pon = (p, s) => {
          p.meta = s[0] + (p.r || 0) * s[1];
        };
      if (!viejas.length) return nuevas.forEach((p, i) => pon(p, sitios[i]));
      const giro = (a) => ((a % TAU) + TAU) % TAU;
      viejas.sort((a, b) => giro(a.ang) - giro(b.ang));
      const st = sitios.sort((a, b) => giro(a[0]) - giro(b[0])),
        V = viejas.length;
      let mejor = 1e9,
        sol = null;
      for (let m = 0; m < 1 << n; m++) {
        let c = 0;
        for (let i = m; i; i &= i - 1) c++;
        if (c !== V) continue;
        const si = [];
        for (let i = 0; i < n; i++) if ((m >> i) & 1) si.push(i);
        for (let g = 0; g < V; g++) {
          let k = 0;
          for (let i = 0; i < V && k < mejor; i++)
            k += vuelta(st[si[(i + g) % V]][0] - viejas[i].ang) ** 2;
          if (k < mejor - 1e-9) {
            mejor = k;
            sol = [m, g, si];
          }
        }
      }
      viejas.forEach((p, i) => pon(p, st[sol[2][(i + sol[1]) % V]]));
      let j = 0;
      for (let i = 0; i < n; i++) if (!((sol[0] >> i) & 1)) pon(nuevas[j++], st[i]);
    });
    return d;
  }
  const ponAngulos = (d) => {
    for (const p of d.p) p.ang = p.meta;
    return d;
  };
  // ancla y giro de la pata i, y sitio del centro q: lo que se le dice al motor
  function ancla(X, l, k, d, i) {
    const p = d.p[i];
    if (p.en != null) {
      const h = d.p[p.en];
      X.ponPata(l, k, i, h.l[0] * h.e * 0.5, 0, 0, p.cu || 1.2, 0, p.rev ? Math.PI : 0);
      return;
    }
    const R = d.c[p.c].R * d.e;
    X.ponPata(
      l,
      k,
      i,
      0.86 * R * Math.cos(p.ang),
      0.86 * R * Math.sin(p.ang),
      0.1 * R,
      p.ang,
      ELEV,
      p.rev ? Math.PI : 0,
    );
  }
  const junto = (d, q) => (d.c[q].R + d.c[d.c[q].de].R) * d.e * 1.08;
  function medidas(X, l, k, d) {
    d.c.forEach((c, q) => {
      const s = q ? junto(d, q) : 0;
      X.ponCentro(l, k, q, c.R * d.e, s * Math.cos(c.dir), s * Math.sin(c.dir), d.e);
    });
    d.p.forEach((p, i) => {
      X.mide(l, k, i, p.l[0] * p.e, p.l[1] * p.e, p.l[2] * p.e, p.e, p.f);
      ancla(X, l, k, d, i);
    });
    X.pesa(l, k);
  }
  // las piezas, en orden: los centros primero y luego las patas
  function arbol(X, l, d, sem) {
    X.vacia(l, sem | 0);
    const A = {
      n: 0,
      np: d.p.length,
      nc: d.c.length,
      cen: [],
      cad: [],
      pad: [],
      niv: [],
      pata: [],
    };
    d.c.forEach((c) => {
      const b = X.centro(l, c.de < 0 ? 0 : A.cen[c.de]);
      A.cen.push(b);
      A.pad[b] = c.de < 0 ? -1 : A.cen[c.de];
      A.niv[b] = 0;
      A.pata[b] = -1;
    });
    d.p.forEach((p, i) => {
      const de = p.en != null ? A.cad[p.en] : A.cen[p.c],
        b = X.pata(l, de);
      A.cad.push(b);
      for (let s = 0; s < SEG; s++) {
        A.pad[b + s] = s ? b + s - 1 : de;
        A.niv[b + s] = s + 1;
        A.pata[b + s] = i;
      }
    });
    A.n = d.c.length + 3 * d.p.length;
    return A;
  }
  // ---------- sorteos ----------
  // clases de cuerpo. n: patas; c: centros; dist: cada pata de un tamaño; rev: cuántas del revés; en: cuántas cuelgan de otra; lado: todas en ese trozo de vuelta; fila: los centros, en línea recta
  const CLASES = {
    cinco: { n: 5 },
    seis: { n: 6 },
    ocho: { n: 8 },
    diez: { n: 10 },
    doce: { n: 12 },
    distintas: { n: 5, dist: 1 },
    reves: { n: 5, rev: 1 },
    dosreves: { n: 6, rev: 2 },
    colgada: { n: 5, en: 1 },
    lado: { n: 5, lado: Math.PI },
    dos: { c: 2, n: 8 },
    tres: { c: 3, n: 9 },
    ciempies: { c: 4, n: 8, fila: 1 },
    largo: { c: 6, n: 12, fila: 1 },
  };
  // u: azar de las cuatro iguales (la forma); v: azar de cada una (sus medidas)
  const practicado = (q) => q.c === 1 && q.n <= 6 && !q.dist && !q.rev && !q.en; // lo que ya conocía no vale para el examen: se vuelve a sortear
  function forma(cl, u) {
    if (cl === 'azar') {
      do {
        const c = 1 + Math.floor(u() * 4),
          n = Math.max(4, Math.min(12, c * 2 + Math.floor(u() * (c === 1 ? 9 : 6)))),
          x = u();
        cl = {
          c,
          n: c === 1 && n < 7 && x > 0.7 ? n + 4 : n,
          fila: u() < 0.4,
          dist: u() < 0.4,
          rev: u() < 0.2 ? 1 : 0,
          en: u() < 0.12 ? 1 : 0,
        };
      } while (practicado(cl));
    } else cl = { ...(CLASES[cl] || cl) };
    cl.c = cl.c || 1;
    const d = { c: [{ de: -1, dir: 0 }], p: [], cl };
    for (let q = 1; q < cl.c; q++)
      d.c.push({ de: cl.fila ? q - 1 : q < 3 ? q - 1 : Math.floor(u() * q), dir: 0 });
    const dir0 = u() * TAU;
    for (let q = 1; q < cl.c; q++) {
      if (cl.fila) {
        d.c[q].dir = dir0;
        continue;
      }
      let a = 0,
        m = -1;
      for (let g = 0; g < 24; g++) {
        const b = u() * TAU;
        let s = 9;
        d.c.forEach((o, r) => {
          if (r && r < q && o.de === d.c[q].de) s = Math.min(s, Math.abs(vuelta(o.dir - b)));
          if (r === d.c[q].de && o.de >= 0) s = Math.min(s, Math.abs(vuelta(o.dir + Math.PI - b)));
        });
        if (s > m) {
          m = s;
          a = b;
        }
        if (s > 1.9) break;
      }
      d.c[q].dir = a;
    }
    for (let i = 0; i < cl.n - (cl.en || 0); i++) d.p.push({ c: i % cl.c });
    for (let i = 0; i < (cl.en || 0); i++) d.p.push({ c: 0, en: i, cu: u() < 0.5 ? 1.2 : -1.2 });
    for (let i = 0; i < (cl.rev || 0); i++) d.p[Math.floor((i * cl.n) / (cl.rev || 1))].rev = true;
    d.a0 = u() * TAU;
    if (cl.lado) d.lado = cl.lado;
    return d;
  }
  function sortea(d0, v) {
    const d = {
      ...d0,
      c: d0.c.map((c) => ({ ...c, R: 0.24 * (0.88 + 0.24 * v()) })),
      p: d0.p.map((p) => ({ ...p })),
    };
    d.e = 0.85 + 0.3 * v();
    const f = 0.85 + 0.35 * v(),
      l = LARGOS.map((x) => x * (0.82 + 0.38 * v()));
    for (const p of d.p) {
      p.e = d.e;
      p.f = f;
      p.l = l;
      p.r = (v() - 0.5) * 0.5;
      if (d.cl.dist) {
        p.e = d.e * (0.7 + 0.6 * v());
        p.l = LARGOS.map((x) => x * (0.82 + 0.38 * v()));
      }
    }
    return ponAngulos(reparte(d));
  }
  const azar = (s) => () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // el dibujo de un cuerpo visto desde arriba, en pocas letras: cuántos centros y, de dos en dos letras y en centímetros, por dónde va cada pieza
  function silueta(d) {
    const P = [],
      c = [];
    d.c.forEach((o, q) => {
      const s = q ? junto(d, q) : 0,
        p = q ? c[o.de] : [0, 0];
      c.push([p[0] + s * Math.cos(o.dir), p[1] + s * Math.sin(o.dir)]);
    });
    P.push(...c);
    const b = [];
    const pata = (p, i) => {
      if (b[i]) return b[i];
      let x, y, a;
      if (p.en != null) {
        const m = pata(d.p[p.en], p.en),
          h = d.p[p.en].l[0] * d.p[p.en].e * 0.45;
        x = m[0] + h * Math.cos(m[2]);
        y = m[1] + h * Math.sin(m[2]);
        a = m[2] + (p.cu || 1.2);
      } else {
        const R = d.c[p.c].R * d.e * 0.86;
        a = p.ang;
        x = c[p.c][0] + R * Math.cos(a);
        y = c[p.c][1] + R * Math.sin(a);
      }
      return (b[i] = [x, y, a]);
    };
    d.p.forEach((p, i) => {
      const [x, y, a] = pata(p, i);
      let r = 0;
      p.l.forEach((l, s) => {
        const w = l * p.e * [0.9, 0.75, 0.45][s];
        P.push([x + (r + w * 0.55) * Math.cos(a), y + (r + w * 0.55) * Math.sin(a)]);
        r += w;
      });
    });
    const mx = P.reduce((s, q) => s + q[0], 0) / P.length,
      my = P.reduce((s, q) => s + q[1], 0) / P.length;
    return (
      d.c.length +
      P.map((q) =>
        [q[0] - mx, q[1] - my]
          .map((v) =>
            Math.max(0, Math.min(1295, Math.round(v * 100) + 648))
              .toString(36)
              .padStart(2, '0'),
          )
          .join(''),
      ).join('')
    );
  }
  // ---------- examen ----------
  // cuatro cuerpos de una clase, con las mismas piezas y medidas distintas: 6 segundos para arrancar y 10 en los que se mide cuánto avanzan hacia donde se les pide
  function examina(X, cl, sem, o = {}) {
    const u = azar(sem),
      l = 1,
      d = forma(cl, u),
      A = arbol(X, l, d, sem),
      NB = X.piezas(),
      sal = new Float32Array(X.memory.buffer, X.salida(), NB * 64),
      ds = [];
    X.ponRuido(l, o.azar || 0);
    X.ponNervio(o.nervio ?? 1);
    X.ponMano(l, o.mano ? 1 : 0);
    X.ponEdad(l, 0);
    for (let k = 0; k < 4; k++) {
      const e = sortea(d, u);
      ds.push(e);
      medidas(X, l, k, e);
      X.mundo(l, k, 0.5 + 0.7 * u(), 9.81);
      X.coloca(l, k, 0, 0, 0.62 * e.e, 0, 0);
      X.olvida(l, k);
      for (let m = 0; m <= A.np; m++) X.meta(l, k, m, 1, 0, 1);
    }
    const c = (k) => (l * 4 + k) * NB * 8,
      pie = [0, 0, 0, 0],
      T = o.t || 300;
    X.tic(l, l + 1);
    for (let t = 1; t < 180; t++) X.tic(l, l + 1);
    const x0 = [0, 1, 2, 3].map((k) => sal[c(k)]);
    for (let t = 0; t < T; t++) {
      X.tic(l, l + 1);
      for (let k = 0; k < 4; k++) {
        const q = c(k);
        pie[k] += sal[q + 2] >= 0.2 * ds[k].e && 1 - 2 * (sal[q + 3] ** 2 + sal[q + 4] ** 2) >= 0.3;
      }
    }
    return [0, 1, 2, 3].map((k) => ({
      v: (sal[c(k)] - x0[k]) / (T / 30),
      pie: pie[k] / T,
      d: ds[k],
    }));
  }
  return {
    silueta,
    practicado,
    TAU,
    MAXP,
    MAXC,
    CLASES,
    LARGOS,
    normal,
    reparte,
    ponAngulos,
    ancla,
    medidas,
    arbol,
    forma,
    sortea,
    azar,
    examina,
    vuelta,
    junto,
  };
}
