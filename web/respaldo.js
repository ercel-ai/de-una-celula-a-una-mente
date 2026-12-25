// El respaldo: detrás de la obra, sus datos. La misma materia, las mismas células: cada luz es una
// prueba que se hizo de verdad.
// Orden: las luces, utilidades de dibujo, el recorrido (abrir, bajar, volver). Las escenas, con los
// datos, en escenas.js.
{
  const V = window.VIDA,
    O = window.OBRA;
  if (V && O) {
    const { gl, prog, revela } = V,
      $ = (id) => document.getElementById(id),
      raiz = document.documentElement,
      quieto = matchMedia('(prefers-reduced-motion:reduce)').matches,
      tactil = matchMedia('(hover:none)').matches;
    const lim = (x, a, b) => Math.min(b, Math.max(a, x)),
      sale = (x) => {
        x = lim(x, 0, 1);
        return x * x * x * (x * (x * 6 - 15) + 10);
      };
    // colores en luz lineal; los dos primeros están comprobados para daltónicos
    const aces = (x) => lim((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0, 1),
      inv = (y) => {
        let a = 0,
          b = 9;
        for (let i = 0; i < 40; i++) {
          const m = (a + b) / 2;
          if (Math.pow(aces(m * 1.12), 1 / 2.2) < y) a = m;
          else b = m;
        }
        return a;
      }; // deshace el revelado, para que el color en pantalla sea el elegido
    const lin = (h) =>
      [1, 3, 5].map((i) =>
        Math.min(1.15, inv(Math.min(0.97, parseInt(h.slice(i, i + 2), 16) / 255))),
      );
    const COLOR = {
      con: lin('#1f9fd0'),
      sin: lin('#e0703a'),
      tuya: [0.62, 0.66, 0.72],
      suave: lin('#7f95c4'),
      hielo: lin('#81d6f3'),
      fondo: lin('#26356e'),
      brasa: lin('#ffb68a'),
    };

    // ---------- las luces ----------
    const MAX = 36000,
      F = () => new Float32Array(MAX),
      A = { x: F(), y: F(), r: F(), f: F(), R: F(), G: F(), B: F(), a: F() },
      D = { x: F(), y: F(), r: F(), f: F(), R: F(), G: F(), B: F(), a: F() },
      M = { x: F(), y: F(), r: F(), f: F(), R: F(), G: F(), B: F(), a: F() },
      ret = F(),
      az = F(),
      CH = Object.keys(A);
    for (let i = 0; i < MAX; i++) az[i] = Math.random();
    let N = 0,
      T = 0,
      t0 = -9,
      DUR = 1.35,
      vuela = false,
      arco = 1;
    const pLuces = prog(
      `
        layout(location = 0) in vec4 p;
        layout(location = 1) in vec4 c;
        uniform vec2 pant;
        uniform float dpr;
        out vec4 col;
        flat out vec2 rf;
        flat out float tam;
        void main() {
          float r = p.z * dpr;
          tam = 2. * (r * 1.0 + max(3., r * 1.6) + 1.);
          rf = vec2(r, p.w);
          col = c;
          gl_PointSize = tam;
          gl_Position = vec4(p.xy / pant * vec2(2, -2) + vec2(-1, 1), 0, 1);
          if (c.a < .004 || p.z < .02) gl_Position = vec4(2, 2, 2, 1);
        }`,
      `
        in vec4 col;
        flat in vec2 rf;
        flat in float tam;
        out vec4 o;
        void main() {
          vec2 u = (gl_PointCoord - .5) * tam;
          float d = length(u), r = rf.x, ra = max(r, .7), k = min(1., r / .7);
          k *= k;
          float w = max(1.1, r * .16);
          float disco = 1. - smoothstep(ra - .6, ra + .6, d),
                aro = disco * smoothstep(ra - w - .6, ra - w + .6, d),
                z = sqrt(max(0., 1. - d * d / (ra * ra)));
          float gr = smoothstep(2.5, 7., r);
          vec3 c = col.rgb * mix(1.12, .62 + .62 * z, gr);
          c += gr * vec3(.7, .85, 1.) *
               exp(-dot(u / ra - vec2(-.28, -.34), u / ra - vec2(-.28, -.34)) * 13.) * .22 * rf.y;
          float al = mix(aro, disco, rf.y) * k;
          float halo = exp(-d * d / (ra * ra * 1.7 + 2.)) * .10 * rf.y * k;
          o = vec4((c * al + col.rgb * halo) * col.a, al * col.a);
        }`,
    );
    const vao = gl.createVertexArray(),
      bL = gl.createBuffer(),
      buf = new Float32Array(MAX * 8),
      vao0 = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bL);
    gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.DYNAMIC_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
    }
    gl.bindVertexArray(vao0);
    // pon(i, x, y, radio, color, opacidad, llena): adónde va la luz i. Llena = la pasó; solo el
    // contorno = no la pasó
    const pon = (i, x, y, r, c = 'con', a = 1, f = 1) => {
      if (i >= MAX) return;
      const q = COLOR[c] || c;
      M.x[i] = x;
      M.y[i] = y;
      M.r[i] = r;
      M.R[i] = q[0];
      M.G[i] = q[1];
      M.B[i] = q[2];
      M.a[i] = a;
      M.f[i] = f;
    };
    // reparte las luces que hay entre las que hacen falta: cada columna va a su columna; si faltan,
    // una se divide
    const reparte = (n) => {
      const viv = [];
      for (let i = 0; i < N; i++) if (A.a[i] > 0.01 && A.r[i] > 0.02) viv.push(i);
      const S = {};
      if (!viv.length)
        for (let i = 0; i < MAX; i++) {
          A.x[i] = innerWidth * (0.2 + 0.6 * Math.random());
          A.y[i] = innerHeight * 1.05;
          A.r[i] = 0;
          A.a[i] = 0;
          A.R[i] = 0.1;
          A.G[i] = 0.4;
          A.B[i] = 0.8;
          A.f[i] = 1;
        }
      const de = viv.length ? viv : [0],
        ka = de.map((i) => A.x[i] + (Math.random() - 0.5) * innerWidth * 0.1),
        oa = [...de.keys()].sort((p, q) => ka[p] - ka[q]),
        ib = [...Array(n).keys()],
        kb = ib.map((i) => M.x[i] + (Math.random() - 0.5) * 14);
      ib.sort((p, q) => kb[p] - kb[q]);
      for (const k of CH) S[k] = A[k].slice();
      const usa = new Uint8Array(MAX);
      ib.forEach((i, j) => {
        const q = de[oa[Math.min(oa.length - 1, Math.floor((j * oa.length) / n))]];
        for (const k of CH) A[k][i] = S[k][q];
        if (usa[q] < 255 && usa[q]++) A.a[i] *= 0.5;
      });
      // las que sobran se apagan donde están
      let m = n;
      if (oa.length > n)
        for (let j = 0; j < oa.length && m < MAX; j++) {
          const q = de[oa[j]];
          if (usa[q]) continue;
          for (const k of CH) A[k][m] = S[k][q];
          for (const k of CH) M[k][m] = S[k][q];
          M.y[m] += 60 + 80 * az[m];
          M.a[m] = 0;
          m++;
        }
      N = m;
      for (let i = 0; i < N; i++) {
        for (const k of CH) D[k][i] = A[k][i];
        ret[i] = az[i] * 0.35;
      }
    };
    const cambia = (n, dur = 1.35, ar = 1) => {
      reparte(Math.min(n, MAX));
      t0 = T;
      DUR = quieto ? 0.01 : dur;
      vuela = true;
      arco = quieto ? 0 : ar;
    };
    const S1 = F(),
      mueve = (dt) => {
        T += dt;
        const h = innerHeight,
          sg = quieto ? 1 : 1 - Math.exp(-dt * 11);
        if (vuela) {
          let quedan = false;
          for (let i = 0; i < N; i++) {
            const e = lim((T - t0 - ret[i]) / DUR, 0, 1);
            if (e < 1) quedan = true;
            S1[i] = e * e * e * (e * (e * 6 - 15) + 10);
          }
          for (const k of CH) {
            const a = A[k],
              d = D[k],
              m = M[k];
            for (let i = 0; i < N; i++) a[i] = d[i] + (m[i] - d[i]) * S1[i];
          }
          if (arco)
            for (let i = 0; i < N; i++) {
              const s = S1[i];
              if (s > 0 && s < 1) {
                const m = 4 * s * (1 - s) * arco,
                  g = (az[i] - 0.5) * 0.36 * m;
                A.x[i] -= (M.y[i] - D.y[i]) * g;
                A.y[i] += (M.x[i] - D.x[i]) * g - m * h * 0.03 * az[(i * 7) % MAX];
              }
            }
          if (!quedan) vuela = false;
        } else
          for (const k of CH) {
            const a = A[k],
              m = M[k];
            for (let i = 0; i < N; i++) a[i] += (m[i] - a[i]) * sg;
          }
      };
    const DE_PAPEL = new Set([
      'adivina',
      'antes',
      'repite',
      'google',
      'hecha-dibujo',
      'aprende-dibujo',
      'entrenador',
      'pared',
      'juez',
    ]);
    let brillo = 1;
    const pintaLuces = () => {
      brillo += ((DE_PAPEL.has(raiz.dataset.escena) ? 0.1 : 1) - brillo) * 0.09;
      O.base();
      for (let i = 0, o = 0; i < N; i++) {
        buf[o++] = A.x[i];
        buf[o++] = A.y[i];
        buf[o++] = A.r[i];
        buf[o++] = A.f[i];
        buf[o++] = A.R[i];
        buf[o++] = A.G[i];
        buf[o++] = A.B[i];
        buf[o++] = A.a[i];
      }
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pLuces.p);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, bL);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, buf, 0, N * 8);
      gl.uniform2f(pLuces.u.pant, innerWidth, innerHeight);
      gl.uniform1f(pLuces.u.dpr, V.RH / innerHeight);
      gl.drawArrays(gl.POINTS, 0, N);
      gl.bindVertexArray(vao0);
      revela(T, 1, brillo);
    };

    // ---------- utilidades de dibujo ----------
    const num = (x, d = 0) =>
        x.toLocaleString('es-ES', {
          maximumFractionDigits: d,
          minimumFractionDigits: 0,
          useGrouping: 'always',
        }),
      esc = (s) =>
        String(s).replace(
          /[&<>"]/g,
          (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
        );
    const txt = (x, y, s, { a = 'start', c = '', g = '' } = {}) =>
        `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${a}" class="${c}" ${g}>${s}</text>`,
      raya = (x1, y1, x2, y2, c = '') =>
        `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" class="${c}"/>`;

    // ---------- el recorrido ----------
    const ESC = [],
      caja = $('respaldo'),
      svg = $('r-ejes'),
      tip = $('r-dice');
    let abierta = false,
      e = -1,
      st = {},
      tE = 0,
      z = {},
      vivo = '',
      pend = 0,
      prep = false;
    const escena = (o) => ESC.push(o),
      ancha = () => innerWidth > 700 && innerHeight > 480,
      tumb = () => innerWidth > 700 && innerHeight <= 480;
    // la figura acaba encima de lo que haya abajo: el pie y los botones del capítulo
    const suelo = (s, H) => {
      const a = ancha(),
        p = s.el.querySelector('.pie'),
        c = s.el.querySelector('.cap');
      return Math.min(
        H - (a ? 66 : 92),
        p ? p.offsetTop - (a ? 44 : 34) : H,
        c ? c.offsetTop - (a ? 36 : p ? 34 : 18) : H,
      );
    };
    const zona = () => {
      const s = ESC[e],
        a = s.el.querySelector('.txt'),
        p = ancha() ? 28 : 18,
        al = a.offsetHeight + a.offsetTop,
        W = innerWidth,
        H = innerHeight;
      if (tumb()) return { W, H, p, x0: W * 0.5, x1: W - 64, y0: 84, y1: H - 44, grande: false };
      return {
        W,
        H,
        p,
        x0: p + (s.margen ?? 0),
        x1: W - (ancha() ? 84 : p),
        y0: Math.max(al + (ancha() ? 30 : 22), H * (ancha() ? 0.34 : (s.techo ?? 0.36))),
        y1: suelo(s, H),
        grande: ancha(),
      };
    };
    const ejes = () => {
      const s = ESC[e];
      svg.setAttribute('viewBox', `0 0 ${innerWidth} ${innerHeight}`);
      svg.innerHTML = s?.ejes ? s.ejes(z, st) : '';
      const c = s?.cifra?.(st);
      if (c && s.ci) {
        if (!ancha()) s.ci.style.bottom = innerHeight - z.y1 + (s.cb || 0) + 'px';
        s.ci.firstChild.textContent = c[0];
        s.ci.lastChild.textContent = c[1];
      }
    };
    // vuelve a pedir la forma de la escena: tras un mando, un cambio de tamaño o al entrar
    const forma = (vuelo, ar) => {
      const s = ESC[e];
      if (!s?.forma) return;
      z = zona();
      const n = s.forma(z, st);
      if (vuelo) cambia(n, vuelo, ar);
      else {
        for (let i = n; i < N; i++) M.a[i] = 0;
        if (n > N) {
          for (let i = N; i < n; i++) {
            for (const k of CH) A[k][i] = M[k][i];
            A.a[i] = 0;
          }
          N = n;
        }
      }
      ejes();
    };
    const desvio = () => (innerWidth > 700 ? Math.round(innerWidth * 0.17) : 0);
    const baja = (n) => (innerWidth <= 700 && n === 'cuerpo' ? 64 : 0),
      celulas = (B, dx = 0, dy = 0) => {
        const n = Math.min(B.n, 6000),
          paso = B.n / n;
        for (let i = 0; i < n; i++) {
          const j = Math.floor(i * paso),
            h = B.tono[j];
          pon(
            i,
            B.xyr[j * 3] + dx,
            B.xyr[j * 3 + 1] + dy,
            Math.min(14, Math.max(0.8, B.xyr[j * 3 + 2] * 0.9)),
            [0.01 + 0.1 * h, 0.08 + 0.3 * h, 0.42 + 0.2 * h],
            0.95,
          );
        }
        return n;
      };
    const desdePieza = () => {
      let C = null;
      try {
        C = O.pieza(O.act).entrega?.();
      } catch (x) {}
      if (C?.n) {
        const n = celulas(C, vivo && vivo !== 'crece' ? desvio() : 0, baja(vivo));
        for (let i = 0; i < n; i++) for (const k of CH) A[k][i] = M[k][i];
        N = n;
      }
    };
    const calla = () => {
      if (O.secs[O.act]) {
        O.P[O.act].para();
        O.secs[O.act].classList.remove('ve');
      }
      vivo = '';
    };
    const turno = (dt) => {
      if (!vivo) {
        const s = ESC[e];
        tE += dt;
        if (s?.vive?.(tE, z, st, dt)) ejes();
        mueve(dt);
        if (!V.mudo) pintaLuces();
      } else tE += dt;
    };
    // las luces vuelan a la pieza y la pieza sigue viva donde las luces la dejan
    const tarde = (s) => {
      clearInterval(tarde.r);
      if (s?.vivo)
        tarde.r = setInterval(() => {
          if (!abierta || ESC[e] !== s) {
            clearInterval(tarde.r);
            return;
          }
          if (vivo === s.ia) {
            s.late?.(tE, s.st);
            const b = s.mandos?.[0]?.quita && s.mandos[0].b;
            if (b) {
              const q = O.quitada(s.ia);
              if ((b.getAttribute('aria-checked') === 'true') !== q) {
                b.setAttribute('aria-checked', q);
                b.lastChild.textContent = O.QUITA[s.ia][q ? 1 : 0];
              }
            }
          }
        }, 300);
    };
    const alVivo = async (n) => {
      tarde(ESC[e]);
      const yo = ++pend;
      prep = true;
      const listo = n === 'crece' || (await O.espera(O.monta(n), 20000));
      if (yo !== pend || !abierta) {
        prep = false;
        return;
      }
      prep = false;
      if (!listo) return;
      if (vivo && vivo !== n) calla();
      let B = null;
      if (n !== 'crece') {
        for (let i = 0; i < 20; i++) {
          try {
            B = O.P[n].recibe?.();
          } catch (x) {
            break;
          }
          if (B?.n) break;
          if (!i) O.P[n].sigue?.();
          await new Promise((r) => setTimeout(r, 80));
          if (yo !== pend || !abierta) return;
        }
      } else
        try {
          B = O.pieza(n).entrega();
        } catch (x) {}
      O.pon(n);
      guia();
      if (B?.n) cambia(celulas(B, n === 'crece' ? 0 : desvio(), baja(n)), 1.15);
      await new Promise((r) => setTimeout(r, quieto ? 20 : 1500));
      if (yo !== pend || !abierta) return;
      vivo = n;
      if (n === 'crece') {
        V.turno = null;
        V.soloLetras();
      } else {
        O.secs[n].classList.add('ve');
        O.P[n].arranca({
          solo: true,
          alAcabar: () => {
            if (vivo === n && abierta) {
              O.P[n].para();
              O.P[n].arranca({ solo: true, alAcabar() {} });
            }
          },
        });
      }
    };
    const entra = (i, como) => {
      if (i === e && !como) return;
      const s = ESC[i],
        antes = ESC[e];
      if (!s) return;
      antes?.sal?.(st);
      if (vivo && !(s.vivo && s.ia === vivo)) {
        desdePieza();
        calla();
        V.turno = turno;
      } else if (!vivo) pend++;
      e = i;
      st = s.st ??= {};
      tE = 0;
      tip.hidden = true;
      svg.classList.remove('ve');
      raiz.dataset.escena = s.id;
      ESC.forEach((q, j) => q.el.classList.toggle('ve', j === i));
      guia();
      if (s.ia)
        setTimeout(() => {
          if (abierta && ESC[e] === s && !prep) O.alivia([s.ia, ESC[junto(i, 1)]?.ia, vivo]);
        }, 2500);
      raiz.classList.toggle('r-vivo', !!s.vivo);
      V.sonar.aire(1.1);
      s.entra?.(st);
      if (s.vivo) {
        z = zona();
        ejes();
        if (vivo !== s.ia) {
          V.turno = turno;
          alVivo(s.ia);
        }
      } else {
        V.turno = turno;
        forma(1.35);
      }
      clearTimeout(entra.t);
      entra.t = setTimeout(() => svg.classList.add('ve'), quieto ? 0 : 950);
    };
    const cual = () => {
      const h = caja.clientHeight,
        y = caja.scrollTop + h * 0.5;
      let k = 0;
      ESC.forEach((s, i) => {
        if (!plegada(s) && s.el.offsetTop <= y) k = i;
      });
      return k;
    };
    let quietoT = 0;
    caja.addEventListener(
      'scroll',
      () => {
        if (!abierta) return;
        tip.hidden = true;
        const k = cual();
        if (k !== e) entra(k);
      },
      { passive: true },
    );
    const ve = (q, suave) => {
      const i = typeof q === 'string' ? ESC.findIndex((s) => s.id === q) : q,
        s = ESC[i];
      if (!s) return;
      clearTimeout(ve.r);
      if (suave && (plegada(s) || (i !== junto(e, 1) && i !== junto(e, -1) && i !== e)))
        return salta(i, s.eje ? cap : s.cap);
      cancelAnimationFrame(clava.r);
      pliega(s.eje ? cap : s.cap);
      caja.scrollTo({ top: s.el.offsetTop, behavior: suave && !quieto ? 'smooth' : 'instant' });
      // al abrir un capítulo, la pedida puede caer justo donde estaba la otra: no hay
      // desplazamiento que avise
      if (e >= 0 && !(suave && !quieto)) {
        if (i !== e) entra(i);
        clava(i);
      }
    };

    // ---------- los capítulos: se bajan las pantallas principales; lo demás de cada IA está
    // plegado detrás de la suya ----------
    let cap = -1,
      tCap = -1e4;
    const plegada = (s) => !s.eje && s.cap !== cap,
      junto = (i, d) => {
        do i += d;
        while (ESC[i] && plegada(ESC[i]));
        return ESC[i] ? i : -1;
      },
      principal = (k) => ESC.findIndex((s) => s.eje && s.cap === k),
      detras = (k) => ESC.filter((s) => !s.eje && s.cap === k),
      minus = (t) => t[0].toLowerCase() + t.slice(1);
    // abre el capítulo k y cierra el que hubiera, sin mover lo que se está viendo
    const pliega = (k) => {
      if (k === cap) return;
      const s = ESC[e],
        d = s ? caja.scrollTop - s.el.offsetTop : 0;
      cap = k;
      tCap = performance.now();
      for (const q of ESC) {
        const no = plegada(q);
        q.el.hidden = no;
        q.b?.classList.toggle('ab', !q.eje && !no);
        if (q.bc) {
          const a = q.cap === k;
          q.bc.setAttribute('aria-expanded', a);
          q.bc.querySelector('b').textContent = a ? 'Cerrar el capítulo' : q.abre[0];
          q.bc.querySelector('small').textContent = a ? q.abre[2] : q.abre[1];
        }
      }
      if (s && !s.el.hidden) caja.scrollTo({ top: s.el.offsetTop + d, behavior: 'instant' });
    };
    // a una pantalla que no es la de al lado no se llega pasando por todas: el texto se apaga, se
    // cambia de sitio y las luces hacen el viaje
    const salta = (i, k) => {
      clearTimeout(salta.t);
      tip.hidden = true;
      ESC[e]?.el.classList.remove('ve');
      svg.classList.remove('ve');
      salta.t = setTimeout(
        () => {
          if (!abierta) return;
          pliega(k);
          caja.scrollTo({ top: ESC[i].el.offsetTop, behavior: 'instant' });
          entra(i, i === e);
          clava(i);
        },
        quieto ? 0 : 230,
      );
    };
    // si había una bajada en marcha, su último paso llega después del salto y dejaría la hoja a
    // medias: se mira unos cuadros más
    const clava = (i, n = 5) => {
      cancelAnimationFrame(clava.r);
      clava.r = requestAnimationFrame(() => {
        if (!abierta || e !== i) return;
        const y = ESC[i].el.offsetTop;
        if (Math.abs(caja.scrollTop - y) > 0.5) caja.scrollTo({ top: y, behavior: 'instant' });
        if (n) clava(i, n - 1);
      });
    };
    const lleva = (i, b) => (b || ESC[i].el.querySelector('h2')).focus({ preventScroll: true });
    // con las flechas, el foco baja con la hoja: el tabulador sigue en la pantalla que se ve
    const paso = (d) => {
      const i = junto(e, d);
      if (i < 0) return;
      ve(i, true);
      lleva(i);
    };
    const cierraCap = () => {
      const i = principal(cap);
      salta(i, -1);
      setTimeout(() => abierta && lleva(i, ESC[i].bc), quieto ? 0 : 260);
    };
    const botones = (s) => {
      const k = s.cap,
        l = detras(k),
        n = l.length,
        a = s.el;
      if (!n) return;
      const d = document.createElement('div');
      d.className = 'cap' + (s.eje ? '' : ' den');
      // el botón de dentro cae donde estaba el de abrir: un doble toque no puede cerrar ni saltar.
      // Cuenta la hora del toque, no la de atenderlo
      d.addEventListener(
        'click',
        (ev) => {
          if (Math.min(performance.now(), ev.timeStamp) - tCap < 700) ev.stopPropagation();
        },
        true,
      );
      if (s.eje) {
        s.abre ??= ['Ver cómo está hecha', `${n} pantallas más`, `${n} pantallas, aquí debajo`];
        d.innerHTML = `<button type="button" class="abre" aria-expanded="false" aria-controls="${l.map((q) => 'r-' + q.id).join(' ')}"><i aria-hidden="true">${'<u></u>'.repeat(n)}</i><span><b>${s.abre[0]}</b> <small>${s.abre[1]}</small></span></button>`;
        s.bc = d.firstChild;
        s.bc.addEventListener('click', () => {
          const y = ESC.indexOf(s);
          if (cap === k) {
            pliega(-1);
            return ve(y);
          }
          pliega(k);
          const i = junto(y, 1);
          ve(i, true);
          lleva(i);
        });
      } else {
        const q = ESC[principal(k + 1)],
          de = s.ia ? O.NOMBRE[s.ia] : '';
        d.innerHTML = `${n > 1 ? `<span>${de}, ${l.indexOf(s) + 1} de ${n}</span>` : ''}<button type="button" class="bot leve" aria-label="Cerrar el capítulo${de ? ' de ' + minus(de) : ''}">Cerrar</button>${q ? `<button type="button" class="ir">Ir ${q.ia ? 'a ' + minus(O.NOMBRE[q.ia]) : 'al examen'}</button>` : ''}`;
        const [c, ir] = d.querySelectorAll('button');
        c.addEventListener('click', cierraCap);
        ir?.addEventListener('click', () => {
          const i = ESC.indexOf(q);
          salta(i, -1);
          setTimeout(() => abierta && lleva(i), quieto ? 0 : 260);
        });
      }
      a.append(d);
    };
    // la guía de puntos de la obra, con las principales siempre y, más pequeñas, las del capítulo
    // abierto
    const guia = () => {
        const s = ESC[e];
        for (const q of ESC) {
          q.b?.setAttribute('aria-current', q === s);
          q.b?.classList.toggle('en', !!s && q !== s && q.eje && q.cap === s.cap);
        }
      },
      puntos = () => {
        let tras = $('cual');
        for (const s of ESC) {
          let b =
            s.eje &&
            document.querySelector(
              `#ruta [data-n="${s.ia || (s.id === 'cierre' ? 'final' : '')}"]`,
            );
          if (!b) {
            b = document.createElement('button');
            b.type = 'button';
            b.className = 'r-p' + (s.eje ? '' : ' r-men');
            b.innerHTML = `<i></i><span>${s.nom}</span>`;
            b.setAttribute('aria-label', (s.eje || !s.ia ? '' : O.NOMBRE[s.ia] + ': ') + s.nom);
            b.addEventListener('click', (ev) => {
              ev.stopPropagation();
              ve(ESC.indexOf(s), true);
            });
            tras ? tras.after(b) : $('ruta').prepend(b);
          }
          s.b = b;
          tras = b;
        }
      },
      rotulaFin = (si) => {
        const b = document.querySelector('#ruta [data-n=final]');
        if (!b) return;
        const t = si ? 'Repite el examen' : 'Todas juntas';
        b.setAttribute('aria-label', t);
        b.lastChild.textContent = t;
      };
    const pega = (t) =>
      t
        .replace(/(\d[\d.,]*) de (?=\d)/g, '$1\u00a0de\u00a0')
        .replace(/(\d[\d.,]*) (?=[^\s\d<])/g, '$1\u00a0');
    const monta = () => {
      if (monta.ya) return;
      monta.ya = true;
      for (const s of ESC) {
        const a = document.createElement('article');
        a.className = 'toma' + (s.vivo ? ' vivo' : '') + (s.lado ? ' der' : '');
        a.id = 'r-' + s.id;
        a.innerHTML = `<div class="txt"><h2>${pega(s.t)}</h2>${s.p ? `<p>${s.p}</p>` : ''}${s.ley ? `<p class="ley">${s.ley.map(([c, t]) => `<span><i class="k ${c}"></i>${t}</span>`).join('')}</p>` : ''}<div class="mandos"></div></div>${s.cifra ? '<p class="cifra' + (s.cm ? ' cm' : '') + '"><b></b><span></span></p>' : ''}${s.pie || s.tabla ? `<p class="pie${s.pie ? '' : ' solo'}"><span>${s.pie || ''}</span></p>` : ''}`;
        $('r-tomas').append(a);
        s.el = a;
        s.ci = a.querySelector('.cifra');
        const m = a.querySelector('.mandos');
        for (const q of s.mandos || []) {
          if (q.quita) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'quita';
            b.setAttribute('role', 'switch');
            b.setAttribute('aria-checked', 'false');
            b.innerHTML = `<i></i><span>${q.quita[0]}</span>`;
            b.addEventListener('click', () => {
              const v = b.getAttribute('aria-checked') !== 'true';
              b.setAttribute('aria-checked', v);
              b.lastChild.textContent = q.quita[v ? 1 : 0];
              q.pon(v, (s.st ??= {}));
            });
            m.append(b);
            q.b = b;
          } else if (q.boton) {
            const b = document.createElement('button');
            b.type = 'button';
            b.className = 'bot';
            b.textContent = q.boton;
            b.addEventListener('click', () => q.pon((s.st ??= {}), b));
            m.append(b);
            q.b = b;
          } else if (q.rango) {
            const d = document.createElement('label');
            d.className = 'rango';
            d.innerHTML = `<span>${q.rango}</span><input type="range" min="${q.min}" max="${q.max}" step="${q.paso}" value="${q.valor}"><output></output>`;
            const r = d.querySelector('input'),
              o = d.querySelector('output'),
              f = () => {
                o.textContent = q.lee(+r.value);
                q.pon(+r.value, (s.st ??= {}));
              };
            o.textContent = q.lee(+r.value);
            r.addEventListener('input', f);
            m.append(d);
            q.b = r;
          }
        }
        if (s.html) a.querySelector('.txt').insertAdjacentHTML('beforeend', s.html);
        s.monta?.(a, (s.st ??= {}));
        a.querySelector('h2').tabIndex = -1;
        botones(s);
        if (s.tabla) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'bot nums';
          b.textContent = 'Todos los números';
          b.addEventListener('click', () => panel(s));
          a.querySelector('.pie').append(' ', b);
        }
      }
      puntos();
    };
    // rótulo suelto, para lo que no es una luz
    const rotulo = (h, x, y, y2) => {
      if (!h) {
        tip.hidden = true;
        return;
      }
      tip.innerHTML = h;
      tip.hidden = false;
      const w = tip.offsetWidth,
        a = tip.offsetHeight;
      tip.style.transform = `translate(${lim(x - w / 2, 10, innerWidth - w - 10)}px,${y - a - 8 < 70 ? y2 + 8 : y - a - 8}px)`;
    };
    // al cerrar el panel, el foco vuelve al botón que lo abrió
    const guarda = () => {
        $('r-tabla').hidden = true;
        panel.de?.focus({ preventScroll: true });
      },
      panel = (s) => {
        panel.de = document.activeElement;
        const p = $('r-tabla'),
          q = s.pie && s.el?.querySelector('.pie span'),
          h = s.tabla();
        p.innerHTML = `<button type="button" class="cierra">Cerrar</button>${q && !q.offsetHeight ? h.replace('</h3>', `</h3><p>${s.pie}</p>`) : h}`;
        p.hidden = false;
        p.scrollTop = 0;
        p.querySelector('.cierra').addEventListener('click', guarda);
        p.querySelector('.cierra').focus();
      };
    // pedidos en mitad de un paso entre piezas, se abren en cuanto llega
    const abre = (ia) => {
      clearInterval(abre.t);
      if (abierta) return;
      if (O.yendo) {
        abre.t = setInterval(() => O.yendo || abre(ia), 60);
        return;
      }
      abierta = true;
      monta();
      if (!monta.con) {
        monta.con = 1;
        const io = new ResizeObserver(() => {
          if (abierta && !ESC[e]?.vivo) forma();
        });
        io.observe(caja);
      }
      const n = O.act;
      desdePieza();
      calla();
      vivo = '';
      V.turno = turno;
      raiz.classList.add('hoja');
      $('dentro').hidden = true;
      raiz.classList.remove('con-panel');
      $('b-datos').textContent = 'Volver a la obra';
      $('b-datos').setAttribute('aria-pressed', 'true');
      O.abre?.();
      e = -1;
      cap = -2;
      pliega(-1);
      rotulaFin(true);
      const i = Math.max(
        0,
        ia
          ? ESC.findIndex((s) => s.id === ia || s.ia === ia)
          : n === 'crece' || n === 'final'
            ? 0
            : ESC.findIndex((s) => s.ia === n && s.eje),
      );
      ve(i);
      entra(cual(), true);
      caja.focus({ preventScroll: true });
    };
    const cierra = () => {
      if (!abierta) return;
      const s = ESC[e],
        n = s?.ia && O.ACTOS.includes(s.ia) ? s.ia : 'crece';
      if (s && !s.vivo) s.sal?.(st);
      abierta = false;
      pend++;
      clearTimeout(salta.t);
      rotulaFin(false);
      for (const q of ESC) q.b?.classList.remove('en');
      raiz.classList.remove('hoja', 'r-vivo');
      delete raiz.dataset.escena;
      tip.hidden = true;
      $('r-tabla').hidden = true;
      svg.classList.remove('ve');
      $('b-datos').textContent = 'Los datos';
      $('b-datos').setAttribute('aria-pressed', 'false');
      if (vivo === n) {
        O.pon(n);
        if (n === 'crece') {
          V.turno = null;
          V.conMarca();
        }
        vivo = '';
        O.reanuda(n, true);
        return;
      }
      if (vivo) calla();
      vivo = '';
      const X = { n: 0, xyr: [], tono: [] };
      for (let i = 0; i < N; i++)
        if (A.a[i] > 0.05) {
          X.xyr.push(A.x[i], A.y[i], A.r[i]);
          X.tono.push(0.5);
          X.n++;
        }
      O.vuelveDe(n, X);
    };
    // si se pulsa en mitad de un paso, el botón late y la hoja se abre al llegar. Un segundo toque
    // nada más cerrarla no la vuelve a abrir
    let cola = 0,
      cerro = -1e4;
    const alLlegar = () => {
      clearTimeout(cola);
      const v = O.yendo && !abierta;
      raiz.classList.toggle('trae', v);
      if (v) cola = setTimeout(alLlegar, 120);
      else abre();
    };
    $('b-datos').addEventListener('click', () => {
      if (abierta) {
        cerro = performance.now();
        cierra();
      } else if (!O.yendo || performance.now() - cerro > 900) alLlegar();
    });
    addEventListener('keydown', (ev) => {
      if (!abierta) return;
      if (ev.key === 'Escape') {
        if (!$('r-tabla').hidden) return guarda();
        ESC[e]?.eje === false ? cierraCap() : cierra();
      } else if (!$('r-tabla').hidden) return;
      else if (
        ['ArrowDown', 'PageDown', ' '].includes(ev.key) &&
        !ev.target.closest?.(ev.key === ' ' ? 'button,input,summary' : 'input')
      ) {
        ev.preventDefault();
        paso(1);
      } else if (['ArrowUp', 'PageUp'].includes(ev.key) && !ev.target.closest?.('input')) {
        ev.preventDefault();
        paso(-1);
      }
    });
    if (tactil)
      for (const k of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel'])
        caja.addEventListener(k, (ev) => {
          if (!vivo || !ev.isTrusted || ev.target.closest('button,input,label,.cod,.fich')) return;
          const c = vivo === 'crece' ? $('lienzo') : O.secs[vivo]?.querySelector('canvas');
          c?.dispatchEvent(
            new PointerEvent(k, {
              bubbles: true,
              cancelable: true,
              composed: true,
              pointerId: ev.pointerId,
              pointerType: ev.pointerType,
              isPrimary: ev.isPrimary,
              button: ev.button,
              buttons: ev.buttons,
              clientX: ev.clientX,
              clientY: ev.clientY,
              pressure: ev.pressure,
            }),
          );
        });
    // la rueda siempre baja la hoja, también cuando el puntero está sobre una pieza viva
    // con la rueda de un ratón, el imán de la hoja devolvía cada muesca: ahí, una muesca es una
    // pantalla. El trackpad baja solo, como siempre.
    // se decide con el primer golpe de cada tanda: el de una rueda llega entero (o, en un Mac, con
    // una pizca de más); el de un dedo empieza pequeño
    const muesca = (ev) => {
      const d = Math.abs(ev.deltaY),
        w = Math.abs(ev.wheelDeltaY || 0),
        r = d - w / 3;
      return (
        ev.deltaMode > 0 ||
        (d >= 40 && (!w || w < d * 2 || w % 120 === 0)) ||
        (w > 0 && r > 1e-5 && r < 0.02)
      );
    };
    // lo que tiene su propia bajada, y aún le queda, se mueve ello
    const suyo = (ev) => {
      for (let q = ev.target; q && q !== caja; q = q.parentElement)
        if (
          q.scrollHeight > q.clientHeight + 1 &&
          /auto|scroll/.test(getComputedStyle(q).overflowY) &&
          (ev.deltaY > 0 ? q.scrollTop + q.clientHeight < q.scrollHeight - 1 : q.scrollTop > 1)
        )
          return true;
    };
    addEventListener(
      'wheel',
      (ev) => {
        if (!abierta || ev.target.closest?.('#r-tabla')) return;
        const y = performance.now(),
          den = caja.contains(ev.target);
        if (y - golpe > 250) {
          rueda = muesca(ev);
          neta = 0;
          salioDe = e;
        }
        golpe = y;
        if (den && (ev.ctrlKey || Math.abs(ev.deltaX) >= Math.abs(ev.deltaY) || suyo(ev))) return;
        // un dedo la baja solo; si aun así vuelve a donde estaba (hay ratones y paneles que no
        // avisan de cuándo se sueltan), se termina el gesto
        if (den && !rueda) {
          neta += ev.deltaY;
          clearTimeout(ve.r);
          ve.r = setTimeout(() => {
            if (abierta && e === salioDe && Math.abs(neta) > 90)
              ve(junto(e, Math.sign(neta)), true);
          }, 300);
          return;
        }
        ev.stopImmediatePropagation();
        ev.preventDefault();
        acum += ev.deltaY * (ev.deltaMode ? 18 : 1);
        if ((rueda ? ev.deltaY : Math.abs(acum) > 60) && y - acT > 700) {
          acT = y;
          ve(junto(e, Math.sign(rueda ? ev.deltaY : acum)), true);
          acum = 0;
        }
      },
      { capture: true, passive: false },
    );
    let acum = 0,
      acT = 0,
      golpe = 0,
      rueda = false,
      neta = 0,
      salioDe = 0;
    setInterval(() => (acum *= 0.5), 200);
    // la luz que hay bajo el puntero cuenta qué prueba es
    const busca = (x, y, m = 18) => {
      let b = -1,
        q = m * m;
      for (let i = 0; i < N; i++) {
        if (M.a[i] < 0.05) continue;
        const d = (A.x[i] - x) ** 2 + (A.y[i] - y) ** 2 - A.r[i] * A.r[i] * 0.8;
        if (d < q) {
          q = d;
          b = i;
        }
      }
      return b;
    };
    const senala = (ev) => {
      const s = ESC[e];
      if (!abierta || !s || s.vivo) return;
      s.puntero?.(ev.clientX, ev.clientY, st, ev.type, z);
      if (!s.dice) return;
      const i = busca(ev.clientX, ev.clientY, tactil ? 26 : 16),
        h = i < 0 ? '' : s.dice(i, st);
      if (!h) {
        tip.hidden = true;
        return;
      }
      tip.innerHTML = h;
      tip.hidden = false;
      const w = tip.offsetWidth,
        x = lim(A.x[i] - w / 2, 10, innerWidth - w - 10),
        y = A.y[i] - tip.offsetHeight - 14;
      tip.style.transform = `translate(${x}px,${y < 70 ? A.y[i] + 16 : y}px)`;
      return i;
    };
    caja.addEventListener('pointermove', (ev) => {
      if (ev.pointerType !== 'touch' && !ev.target.closest('.txt,.cap')) senala(ev);
    });
    caja.addEventListener('click', (ev) => {
      if (ev.target.closest('button,input,label,a,summary,.txt')) return;
      const i = senala(ev);
      if (i >= 0) ESC[e].toca?.(i, st);
    });
    caja.addEventListener('pointerleave', () => (tip.hidden = true));
    addEventListener('resize', () => {
      if (abierta)
        setTimeout(() => {
          if (ESC[e]?.vivo) {
            z = zona();
            ejes();
          } else forma();
        }, 150);
    });
    window.RESPALDO = {
      desvio,
      abre,
      cierra,
      ve,
      escena,
      ESC,
      pon,
      COLOR,
      txt,
      raya,
      num,
      esc,
      lim,
      sale,
      forma,
      ejes,
      ancha,
      A,
      M,
      panel,
      get N() {
        return N;
      },
      get abierta() {
        return abierta;
      },
      get cap() {
        return cap;
      },
      cierraCap,
      get e() {
        return e;
      },
      get st() {
        return st;
      },
      get z() {
        return z;
      },
      get tE() {
        return tE;
      },
      set tE(v) {
        tE = v;
      },
      get vivo() {
        return vivo;
      },
      get T() {
        return T;
      },
      busca,
      rotulo,
      pega,
    };
    // sus luces se preparan en calma, antes de que nadie abra la hoja (calma.js)
    CALMA.listos(gl, [pLuces])
      .then(() =>
        CALMA.calienta(
          gl,
          () => {
            const n = N;
            N = 1;
            try {
              pintaLuces();
            } finally {
              N = n;
            }
          },
          () => !abierta,
        ),
      )
      .catch(() => {});
  }
}
