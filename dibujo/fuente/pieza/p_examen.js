// ---------- el examen, aquí y ahora ----------
// 512 dibujos de otras personas que la red no ha visto. De cada uno ve la mitad, dice qué es y lo
// termina. Primero con memoria y luego sin ella, el mismo tiempo.
let exa = null;
const cargaExamen = () =>
  window.EXAMEN_DIBUJO
    ? Promise.resolve()
    : new Promise((si, no) => {
        const s = document.createElement('script');
        s.src = 'dibujo-examen.js';
        s.onload = si;
        s.onerror = () => no(new Error('no se ha podido cargar el examen'));
        document.head.appendChild(s);
      });
const casosExamen = () => {
  const b = atob(window.EXAMEN_DIBUJO),
    o = [];
  for (let i = 0; i < b.length; ) {
    const g = (k) => b.charCodeAt(i + k),
      c = g(0),
      n = g(1),
      p = [];
    for (let k = 0; k < n; k++)
      p.push([g(2 + 2 * k), g(3 + 2 * k), (g(2 + 2 * n + (k >> 3)) >> (k & 7)) & 1]);
    i += 2 + 2 * n + Math.ceil(n / 8);
    // encajado en la hoja como en el examen grande, y cortado a la mitad de su longitud
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9;
    for (const q of p) {
      x0 = Math.min(x0, q[0]);
      y0 = Math.min(y0, q[1]);
      x1 = Math.max(x1, q[0]);
      y1 = Math.max(y1, q[1]);
    }
    const e = 170 / Math.max(x1 - x0, y1 - y0, 1),
      f = p
        .slice(0, 159)
        .map((q) => [
          (q[0] - x0) * e + 128 - ((x1 - x0) * e) / 2,
          (q[1] - y0) * e + 128 - ((y1 - y0) * e) / 2,
          q[2],
        ]);
    let t = 0;
    const l = f.map((q, k) =>
      k && !q[2] ? (t += Math.hypot(q[0] - f[k - 1][0], q[1] - f[k - 1][1])) : t,
    );
    o.push({ c, f: f.slice(0, l.findIndex((v) => v >= t / 2 - 1e-6) + 1) });
  }
  return o;
};
const examen = (avisa) => {
  let suelta;
  const fin = new Promise((r) => (suelta = r)),
    res = {
      pregunta: 'Ve medio dibujo que nunca ha visto. ¿Adivina qué es?',
      unidad: 'aciertos',
      maneras: mente.ramas,
      con: { bien: 0, hechos: 0, total: 0 },
      sin: { bien: 0, hechos: 0, total: 0 },
    };
  const acaba = () => {
    if (!exa || exa.res !== res) return;
    exa = null;
    mente.para();
    if (olvida) {
      olvida = false;
      mente.memoria(true);
    }
    suelta(res);
  };
  exa?.acaba();
  const yo = (exa = { res, acaba, fase: '', ult: null });
  const tanda = (cual, casos, tope) =>
    new Promise((listo) => {
      const r = res[cual];
      r.total = casos.length;
      yo.fase = cual;
      tandaN++;
      giraTanda();
      if (muro) muro.ve = null;
      yo.ult = null;
      for (const e of ents) {
        vacia(e);
        e.tf = 0;
        e.c = -1;
      }
      nE = Math.min(casos.length, NF);
      for (let i = 0; i < nE; i++) {
        const e = ents[i];
        Object.assign(e, {
          c: casos[i].c,
          v: 0,
          k: i,
          sit: SIT[i],
          x: SIT[i].x,
          y: SIT[i].y,
          z: SIT[i].z,
          s: SIT[i].s / 256,
          tx: SIT[i].x,
          ty: SIT[i].y,
          tz: SIT[i].z,
          ts: (SIT[i].s / 256) * 0.96,
          tl: 0.5,
          th: 0.5,
          ret: 0,
          edad: 0,
          fun: 0,
          tf: 0,
          gen: ((e.gen || 0) + 1) % 65536,
          ju: 0,
        });
      }
      const t0 = performance.now();
      yo.para = () => {
        clearTimeout(rel);
        listo(performance.now() - t0);
      };
      const rel = setTimeout(yo.para, tope);
      mente.examen(
        casos.map((q, i) => ({ id: i, puntos: q.f })),
        tandaN,
        (d) => {
          if (exa !== yo || yo.fase !== cual || performance.now() - t0 > tope) return;
          const q = casos[d.id],
            bien = d.dice === q.c;
          r.hechos++;
          if (bien) r.bien++;
          const e = ents[d.id];
          if (e && d.id < nE) {
            const p = q.f[0];
            e.px = p[0];
            e.py = p[1];
            for (const w of q.f) pon(e, w[0], w[1], w[2], true);
            const u = q.f[q.f.length - 1];
            e.px = u[0];
            e.py = u[1];
            for (let k = 0; k < d.pts.length; k += 3) pon(e, d.pts[k], d.pts[k + 1], d.pts[k + 2]);
            e.fin = true;
            e.bien = bien;
            e.dice = d.dice;
            e.tf = 1;
            e.tl = bien ? 1.05 : 0.34;
            e.th = bien ? 0.62 : 0.12;
            hechos++;
            yo.ult = { e, era: q.c, dice: d.dice, bien, seguro: d.seguro };
          }
          avisa?.({
            con: { ...res.con },
            sin: { ...res.sin },
            fase: cual,
            ultimo: { era: ES[q.c], dice: ES[d.dice], bien, seguro: d.seguro },
          });
          if (r.hechos >= casos.length) yo.para();
        },
      );
    });
  (async () => {
    try {
      await cargaExamen();
      if (exa !== yo) return suelta(res);
      const casos = casosExamen();
      tocaVisitante();
      limpia();
      muro = { ve: null, t: -9 };
      lejosA = 1;
      zoom = 1;
      await new Promise((r) => setTimeout(r, 250));
      if (exa !== yo) return suelta(res);
      mente.memoria(true);
      olvida = false;
      res.con.total = res.sin.total = casos.length;
      const ms = await tanda('con', casos, 9000);
      if (exa !== yo) return suelta(res);
      res.segundos = ms / 1000;
      yo.fase = '';
      await new Promise((r) => setTimeout(r, 1500));
      if (exa !== yo) return suelta(res);
      olvida = true;
      mente.memoria(false);
      await tanda('sin', casos, ms);
      if (exa !== yo) return suelta(res);
      yo.fase = 'fin';
      di(
        `${cuantos(res.con.hechos)} dibujos en ${res.segundos.toFixed(0)} segundos: acierta ${miles(res.con.bien)}.<br>Sin memoria, solo ${cuantos(res.sin.hechos)} dibujos.`,
      );
      acaba();
    } catch (x) {
      console.log('examen', x.message);
      res.error = x.message;
      if (exa === yo) exa = null;
      suelta(res);
    }
  })();
  return {
    fin,
    corta() {
      const mia = exa === yo;
      acaba();
      if (mia && muro) boton(false);
    },
  };
};
const cuentaExamen = () => {
  if (!exa || !exa.fase || exa.fase === 'fin') return;
  const r = exa.res[exa.fase];
  if (muro && exa.ult && T - muro.t > 0.6) {
    muro.ve = exa.ult.e;
    muro.t = T;
  }
  di(
    `${exa.fase === 'con' ? `Medio dibujo de otra persona. Dice qué es e imagina ${mente.ramas} finales.` : 'Lo mismo sin memoria, y el mismo tiempo.'}<br>Acierta ${cuantos(r.bien)} de ${miles(r.hechos)}.`,
  );
};
