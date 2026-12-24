// ---------- cada fotograma ----------
const raton = { hay: false, x: 0, y: 0, px: 0, py: 0, wx: 0, wy: 40 };
const LIBX = 152;
let punta = 0,
  conPunta = false,
  nPin = 0;
const fan = { e: null, k: 0, cur: 0 };
let encima = null,
  apaga = 1,
  caricia = 0;
const mueveTodo = (dt) => {
  recoloca();
  encuadra();
  const kc = 1 - Math.exp(-dt * 3.2);
  cam.x += (meta.x - cam.x) * kc;
  cam.y += (meta.y - cam.y) * kc;
  cam.D *= Math.pow(meta.D / cam.D, kc);
  const q = quieto ? 0 : trazando ? 0.0 : 1,
    ty = q * ((raton.hay ? raton.x : 0) * 0.1 + 0.03 * Math.sin(T * 0.23)),
    tp = q * (-(raton.hay ? raton.y : 0) * 0.07 + 0.02 * Math.sin(T * 0.31)),
    kg = 1 - Math.exp(-dt * 2.2);
  cam.yaw += (ty - cam.yaw) * kg;
  cam.pit += (tp - cam.pit) * kg;
  const m = raton.hay
      ? aPlano(raton.px, raton.py)
      : [90 * Math.sin(T * 0.42), 60 * Math.sin(T * 0.29)],
    kl = 1 - Math.exp(-dt * 12);
  raton.wx += (m[0] - raton.wx) * kl;
  raton.wy += (m[1] - raton.wy) * kl;
  const ks = 1 - Math.exp(-dt * 4.2),
    kf = 1 - Math.exp(-dt * 5),
    kl2 = 1 - Math.exp(-dt * 7),
    vel = lejos > 0.5 ? 46 : 42;
  fundeAyer = Math.max(0, fundeAyer - dt * 3.2);
  if (onda) {
    onda.t += dt;
    if (onda.t > 1.6) onda = null;
  }
  const R = onda ? onda.t * 900 : 0,
    fo = onda ? 1 - onda.t / 1.6 : 0;
  apaga += ((ia && lejosA === 0 ? 0.62 : 1) - apaga) * (1 - Math.exp(-dt * 3));
  // la materia responde al puntero sin pulsar; si no hay puntero, una atención lenta la recorre
  // sola
  const toca = quieto ? 0 : trazando ? 0 : raton.hay ? 1 : 0.45,
    ra = lejos > 0.35 ? cam.D * 0.045 : 46,
    ra2 = 2 * ra * ra;
  caricia += (toca - caricia) * (1 - Math.exp(-dt * 4));
  const lupa = lejos * suave((zoom - 1.3) / 1.5);
  for (let i = 0; i < nE; i++) {
    const e = ents[i];
    if (e.c < 0 && e.fun < 0.003) {
      if (e.fun) {
        e.fun = 0;
      }
      continue;
    }
    e.x += (e.tx - e.x) * ks;
    e.y += (e.ty - e.y) * ks;
    e.z += (e.tz - e.z) * ks;
    e.s += (e.ts - e.s) * ks;
    const f = e === encima;
    e.luz += ((f ? Math.max(1.5, e.tl * 1.3) : e.tl) - e.luz) * kl2;
    e.h += ((f ? 0.95 : e.th) - e.h) * kl2;
    if (e.ret > 0) {
      e.ret -= dt;
      e.edad = 0;
    } else {
      e.edad = (e.edad || 0) + dt;
      e.fun += (e.tf - e.fun) * kf;
      if (e.tf > 0) {
        const mas = Math.max(vel, e.fin ? (e.n - e.cur) * 1.2 : 0);
        e.cur = Math.min(e.cur + dt * (quieto ? 999 : mas), e.fin || e.ens ? e.n + 14 : e.n);
      }
    }
    if (e.tf <= 0) e.fun += (0 - e.fun) * kf;
    let px = e.x,
      py = e.y,
      ps = e.s,
      pl = e.luz * ((ia && ia.e === e) || e === encima ? 1 : apaga);
    pl += Math.max(0, 0.72 - pl) * lupa;
    if (e.ens) pl *= 0.62;
    if (e.edad < 0.8 && !quieto) ps *= 1 + 0.22 * Math.exp(-7 * e.edad) * Math.cos(e.edad * 15);
    if (onda) {
      const dx = e.x - onda.x,
        dy = e.y - onda.y,
        d = Math.hypot(dx, dy) || 1,
        g = Math.exp(-Math.pow((d - R) / 70, 2)) * fo;
      px += (dx / d) * g * 16;
      py += (dy / d) * g * 16;
      ps *= 1 + 0.16 * g;
      pl *= 1 + 1.6 * g;
    }
    {
      const dx = e.x - raton.wx,
        dy = e.y - raton.wy,
        d2 = dx * dx + dy * dy,
        g = caricia * Math.exp(-d2 / ra2);
      e.cx = (e.cx || 0) + (g - (e.cx || 0)) * (1 - Math.exp(-dt * 6));
      if (e.cx > 0.002) {
        const d = Math.sqrt(d2) || 1;
        px += (dx / d) * e.cx * ra * 0.13;
        py += (dy / d) * e.cx * ra * 0.13;
        ps *= 1 + 0.2 * e.cx;
        pl *= 1 + 0.75 * e.cx;
      }
    }
    {
      const g = lim((LIBX - Math.abs(px)) / 40, 0, 1) * lim((150 - Math.abs(py)) / 40, 0, 1);
      pl *= 1 - 0.86 * g;
    } // al cambiar de sitio no tapan tu dibujo
    const o = i * 4;
    dEnt[o] = px;
    dEnt[o + 1] = py;
    dEnt[o + 2] = e.z;
    dEnt[o + 3] = ps;
    let p = MAXE * 4 + o;
    dEnt[p] = e.h + Math.max(0, 0.52 - e.h) * lupa;
    dEnt[p + 1] = pl;
    dEnt[p + 2] = e.fun;
    dEnt[p + 3] = e.ret > 0 ? 0 : e.cur;
    p += MAXE * 4;
    dEnt[p] = hue(i);
    dEnt[p + 1] = e.genV || 0;
    dEnt[p + 2] = e.gen || 0;
    dEnt[p + 3] = e.viejo * fundeAyer;
  }
  // con el ratón encima de una idea, se ve en grande sobre tu trazo antes de elegirla
  {
    const q = muro
      ? encima?.fin
        ? encima
        : muro.ve
      : encima && raton.hay && encima.fin && lejos < 0.3 && !trazando && !(ia && ia.e === encima)
        ? encima
        : null;
    if (q && fan.e !== q) {
      fan.e = q;
      fan.cur = 0;
      fan.k *= 0.3;
    }
    fan.k += ((q ? 1 : 0) - fan.k) * (1 - Math.exp(-dt * 9));
    if (fan.e) fan.cur += dt * Math.max(40, fan.e.n * 3);
  }
  // células del centro
  const kv = 1 - Math.exp(-dt * 9),
    kq = 1 - Math.exp(-dt * 3.4),
    ka = Math.exp(-dt * 2.6),
    fuera = 1 - 0.0 * lejos;
  let n = 0;
  for (let i = 0; i < cel.length; i++) {
    const c = cel[i];
    if (c.muere) {
      c.muere -= dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.z += dt * 30 * c.sem;
      c.fun = Math.max(0, c.muere / 0.5);
      if (c.muere <= 0) continue;
    } else {
      const k = c.lento ? kq * 1.6 : 1;
      if (c.lento) {
        const w = 8.5;
        c.vx += ((c.tx - c.x) * w * w - c.vx * 2 * w) * dt;
        c.vy += ((c.ty - c.y) * w * w - c.vy * 2 * w) * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.z += (0 - c.z) * k;
      }
      c.r += (c.tr - c.r) * (c.lento ? k : kv);
      if (c.tf !== undefined) c.fun += (c.tf - c.fun) * k;
    }
    c.act *= ka;
    let at = 0;
    if (ia && !ia.fin && atiende && c.tipo === 0 && c.fi !== undefined)
      at = lim((atiende[c.fi + 1] || 0) / atMax, 0, 1);
    c.mira += (at - c.mira) * kv;
    {
      const dx = c.x + c.ox - raton.wx,
        dy = c.y + c.oy - raton.wy,
        d = Math.hypot(dx, dy) || 1,
        g = caricia * (1 - lejos) * Math.exp((-d * d) / 700) * 9,
        W = 11;
      c.ux += (((dx / d) * g - c.ox) * W * W - c.ux * W * 0.75) * dt;
      c.uy += (((dy / d) * g - c.oy) * W * W - c.uy * W * 0.75) * dt;
      c.ox += c.ux * dt;
      c.oy += c.uy * dt;
      c.oz += (g * 0.8 - c.oz) * (1 - Math.exp(-dt * 8));
    }
    const s0 = c.tf === 0.38 ? 6 : 1,
      w = 0.22 * s0 * Math.sin(T * 1.1 + c.sem * 30),
      o = n * 8;
    if (n < MAXC) {
      dCel[o] = c.x + c.ox + w * 0.5;
      dCel[o + 1] = c.y + c.oy + 0.22 * s0 * Math.cos(T * 0.9 + c.sem * 50);
      dCel[o + 2] = c.z + c.oz + 2 * c.sem;
      dCel[o + 3] = c.r * (1 + 0.05 * Math.sin(T * 1.7 + c.sem * 60));
      dCel[o + 4] = c.h;
      dCel[o + 5] = c.act + c.mira * 0.75;
      dCel[o + 6] = c.tipo === 1 ? c.fun * (1 - 0.9 * fan.k) : c.fun;
      dCel[o + 7] = c.sem;
    }
    cel[n++] = c;
  }
  cel.length = n;
  nPin = n;
  // la punta del lápiz: una célula más, justo donde está el puntero
  {
    const v =
      raton.hay && lejos < 0.3 && !pinza && $('panel').hidden && dentroHoja(raton.px, raton.py);
    punta += ((v ? (trazando ? 0.8 : 1) : 0) - punta) * (1 - Math.exp(-dt * 10));
    if (v !== conPunta) {
      conPunta = v;
      cv.classList.toggle('dibujo-con-punta', v);
    }
    if (punta > 0.02 && n < MAXC) {
      const m = aPlano(raton.px, raton.py),
        o = n * 8;
      dCel.set(
        [
          m[0],
          m[1],
          4,
          RC * (1.25 + 0.12 * Math.sin(T * 3.1)) * punta,
          1,
          trazando ? 0.9 : 0.18 + 0.12 * Math.sin(T * 3.1),
          punta,
          0.37,
        ],
        o,
      );
      nPin = n + 1;
    }
  }
  vHalo += (kHalo - vHalo) * (1 - Math.exp(-dt * 5));
  const kh = 1 - Math.exp(-dt * 11);
  for (let i = 0; i < 4096; i++) dHalo[i] += (oHalo[i] - dHalo[i]) * kh;
};
const camU = (p, c) => {
  gl.useProgram(p.p);
  gl.uniform3fv(p.u.ojo, c.ojo);
  gl.uniformMatrix3fv(p.u.giro, false, c.g);
  gl.uniform2fv(p.u.foco, c.foco);
  gl.uniform2f(p.u.res, RW, RH);
};
const sube = (t) => {
  if (t.sub < t.n) {
    gl.bindBuffer(gl.ARRAY_BUFFER, t.b);
    gl.bufferSubData(gl.ARRAY_BUFFER, t.sub * 32, t.d, t.sub * 8, (t.n - t.sub) * 8);
    t.sub = t.n;
  }
};
const pinta = () => {
  const c = camara(),
    luz = [raton.wx, raton.wy, 26];
  gl.bindFramebuffer(gl.FRAMEBUFFER, hdr.f);
  gl.viewport(0, 0, RW, RH);
  gl.disable(gl.BLEND);
  gl.bindVertexArray(vacio);
  camU(pFondo, c);
  gl.uniform3fv(pFondo.u.luz, luz);
  gl.uniform1f(pFondo.u.claro, 1 - lejos);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.enable(gl.BLEND);
  if (vHalo > 0.01) {
    gl.blendFunc(gl.ONE, gl.ONE);
    gl.bindTexture(gl.TEXTURE_2D, tHalo);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 64, 64, gl.RED, gl.FLOAT, dHalo);
    camU(pHalo, c);
    liga(pHalo, 'm', 0, tHalo);
    const a = deRed([0, 0]),
      l = 256 / hoja.k;
    gl.uniform4f(pHalo.u.marco, a[0] - 128, 128 - a[1], l, l);
    gl.uniform1f(pHalo.u.k, vHalo * (1 - lejos) * 0.5);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  if (nE) {
    gl.bindTexture(gl.TEXTURE_2D, tEnt);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAXE, 3, gl.RGBA, gl.FLOAT, dEnt);
    camU(pHilo, c);
    liga(pHilo, 'ent', 0, tEnt);
    liga(pHilo, 'tru', 1, tTru);
    gl.uniform1f(pHilo.u.R, 4.3);
    gl.uniform1f(pHilo.u.minpx, (0.62 * RH) / AL + 0.25);
    gl.uniform1f(pHilo.u.t, T);
    gl.uniform1f(pHilo.u.velo, 1);
    if (fundeAyer > 0.01 && ayer.n) {
      gl.uniform1i(pHilo.u.modo, 2);
      gl.bindVertexArray(ayer.v);
      sube(ayer);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ayer.n);
    }
    gl.uniform1i(pHilo.u.modo, 0);
    gl.bindVertexArray(hoy.v);
    sube(hoy);
    if (hoy.n) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, hoy.n);
    if (nTru) {
      gl.bindVertexArray(vacio);
      gl.uniform1i(pHilo.u.modo, 1);
      gl.uniform1i(pHilo.u.nU, nTru);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nTru * nE);
    }
    if (fan.k > 0.02 && fan.e && hoy.n) {
      gl.bindVertexArray(hoy.v);
      gl.uniform1i(pHilo.u.modo, 3);
      gl.uniform1i(pHilo.u.fe, fan.e.i);
      gl.uniform4f(pHilo.u.fan, hoja.x - 128, 128 - hoja.y, 1 / hoja.k, 0.46 * fan.k);
      gl.uniform1f(pHilo.u.fcur, fan.cur);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, hoy.n);
    }
  }
  if (nPin) {
    camU(pCel, c);
    gl.uniform1f(pCel.u.t, T);
    gl.uniform3fv(pCel.u.luz, luz);
    gl.bindVertexArray(vCel);
    gl.bindBuffer(gl.ARRAY_BUFFER, bCel);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, dCel, 0, Math.min(MAXC, nPin) * 8);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.min(MAXC, nPin));
  }
  gl.bindVertexArray(vacio);
  gl.disable(gl.BLEND);
  gl.useProgram(pBaja.p);
  let s = hdr;
  niv.forEach((n, i) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, n.f);
    gl.viewport(0, 0, n.w, n.h);
    liga(pBaja, 's', 0, s.t);
    gl.uniform2f(pBaja.u.px, 1 / n.w, 1 / n.h);
    gl.uniform1f(pBaja.u.umb, i ? 0 : 0.9);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    s = n;
  });
  gl.useProgram(pSube.p);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE);
  for (let i = niv.length - 1; i > 0; i--) {
    const n = niv[i - 1];
    gl.bindFramebuffer(gl.FRAMEBUFFER, n.f);
    gl.viewport(0, 0, n.w, n.h);
    liga(pSube, 's', 0, niv[i].t);
    gl.uniform2f(pSube.u.px, 1 / n.w, 1 / n.h);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  gl.viewport(0, 0, RW, RH);
  gl.useProgram(pFin.p);
  liga(pFin, 's', 0, hdr.t);
  liga(pFin, 'b', 1, niv[0].t);
  gl.uniform2f(pFin.u.res, RW, RH);
  gl.uniform1f(pFin.u.t, T);
  gl.uniform1f(pFin.u.velo, velo);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
};
// Nombres junto a los pensamientos más probables
const rot = [...Array(9)].map(() => {
  const s = document.createElement('span');
  $('rotulos').appendChild(s);
  return { s, e: null, c: -1 };
});
const rotula = () => {
  const c = camara(),
    n = vertical ? 5 : 8,
    l = [];
  if (encima && encima.c >= 0) l.push(encima);
  if (muro?.ve && !encima) l.push(muro.ve);
  if (lejos < 0.35)
    for (let i = 0; i < nE; i++) {
      const e = ents[i];
      if (red.length && e.c >= 0 && e.v === 0 && e.k < n && e.fun > 0.4 && e !== encima) l.push(e);
    }
  if (lejos > 0.6 && zoom > 1.9) {
    const m = [];
    for (let i = 0; i < nE; i++) {
      const e = ents[i];
      if (e.c < 0 || e.fun < 0.4 || e === encima) continue;
      const p = aVentana(e.x, e.y, e.z, c);
      if (
        p[2] * e.s * 256 > 52 &&
        p[0] > 30 &&
        p[0] < AN - 30 &&
        p[1] > 70 &&
        p[1] < AL - (vertical ? 230 : 150)
      )
        m.push([
          e,
          Math.hypot(p[0] - AN / 2, p[1] - AL / 2) - (rot.some((r) => r.e === e) ? 60 : 0),
        ]);
    }
    m.sort((a, b) => a[1] - b[1]);
    for (const x of m.slice(0, 8)) l.push(x[0]);
  } else l.sort((a, b) => a.k - b.k);
  for (const r of rot)
    if (r.e && !l.includes(r.e)) {
      r.e = null;
      r.s.style.opacity = 0;
    }
  const hay = [];
  for (const e of l) {
    let r = rot.find((r) => r.e === e) || rot.find((r) => !r.e);
    if (!r) continue;
    r.e = e;
    const tx = muro ? (e.bien ? ES[e.c] : `dice ${ES[e.dice]}, era ${ES[e.c]}`) : ES[e.c];
    if (r.c !== tx) {
      r.c = tx;
      r.s.textContent = tx;
      r.an = tx.length * 7.4 + 8;
    }
    r.s.classList.toggle('dibujo-uno', e === encima || e.k === 0 || !!muro);
    e.yb = e.yb === undefined ? bajo(e) : e.yb + (bajo(e) - e.yb) * 0.12;
    const p =
        muro && e === muro.ve && !encima
          ? aVentana(0, -128, 0, c)
          : aVentana(e.x, e.y - e.s * (e.yb - 128), e.z, c),
      q = lim(p[0], 40, AN - 40);
    r.s.style.transform = `translate(${q.toFixed(1)}px,${(p[1] + 9).toFixed(1)}px) translate(-50%,0)`;
    const pisa = hay.some(
      (h) => Math.abs(h[0] - q) < (h[2] + r.an) / 2 && Math.abs(h[1] - p[1]) < 17,
    );
    if (!pisa) hay.push([q, p[1], r.an]);
    r.s.style.opacity =
      pisa || (p[1] > AL - (vertical ? 205 : 130) && e !== encima)
        ? 0
        : e === encima
          ? 1
          : lim(0.35 + e.luz * 0.6, 0, 1);
  }
};
// «Dibuja aquí» acompaña al puntero; si no hay ratón, se queda al pie de la hoja
let gx = 0,
  gy = 0,
  guiado0 = false;
const guia = (dt) => {
  const s = $('pista');
  if (!s.classList.contains('dibujo-si')) {
    guiado0 = false;
    return;
  }
  const q =
      raton.hay && dentroHoja(raton.px, raton.py)
        ? [raton.px, raton.py + 34]
        : aVentana(0, -104, 0),
    k = guiado0 ? 1 - Math.exp(-dt * 9) : 1;
  guiado0 = true;
  gx += (q[0] - gx) * k;
  gy += (q[1] - gy) * k;
  s.style.transform = `translate(${gx.toFixed(1)}px,${gy.toFixed(1)}px) translate(-50%,-50%)`;
};
const cuadro = (dt) => {
  T += dt;
  velo = Math.min(1, velo + dt / 0.5);
  if (mente.paso) mente.paso();
  guion(dt);
  mueveTodo(dt);
  pinta();
  rotula();
  guia(dt);
  if (!$('panel').hidden && (tp += dt) > 0.25) {
    tp = 0;
    cifras();
  }
};
let tp = 0;
