// La calma: lo pesado se trocea y se hace a ratos, para que la película no dé tirones.
// Si alguien ya está esperando una pieza (CALMA.prisa), va seguido. En las pruebas (?prueba),
// también.
{
  const prueba = /[?&]prueba/.test(location.search),
    pide = window.requestIdleCallback,
    ya = () => performance.now(),
    cola = [],
    canal = new MessageChannel();
  canal.port1.onmessage = () => cola.shift()?.();
  let hasta = 0;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms)),
    un = () =>
      new Promise((r) => {
        let h = 0;
        const f = () => {
          if (!h) {
            h = 1;
            r();
          }
        };
        requestAnimationFrame(f);
        setTimeout(f, prueba ? 0 : 200);
      });
  const C = (window.CALMA = {
    prueba,
    prisa: prueba ? 1 : 0,
    espera,
    // mientras no sea 0, la tarjeta está preparando algo: quien vaya a leer de ella, que lo deje
    // para el fotograma siguiente
    arde: 0,
    // ¿se ha gastado ya este rato?
    get harta() {
      return ya() > hasta;
    },
    // cede el hilo y vuelve cuando el navegador tiene un hueco. Donde no se sabe cuándo lo hay,
    // justo después de pintar
    cede: () =>
      new Promise((r) => {
        const v = (ms) => {
          hasta = ya() + ms;
          r();
        };
        if (C.prisa) {
          cola.push(() => v(24));
          canal.port2.postMessage(0);
        } else if (pide)
          pide((d) => v(Math.min(8, Math.max(3, d.timeRemaining() - 1))), { timeout: 160 });
        else un().then(() => setTimeout(v, 0, 5));
      }),
    // deja pasar n fotogramas
    async cuadros(n) {
      while (n-- > 0) await un();
    },
    // lo que se espera con prisa: mientras dure, nadie se anda con ratos
    async corre(p) {
      C.prisa++;
      try {
        return await p;
      } finally {
        C.prisa--;
      }
    },
    // un trabajo escrito como generador (function*, con un yield de vez en cuando): deUna lo hace
    // seguido; aRatos, cediendo el hilo
    deUna(g) {
      let r;
      while (!(r = g.next()).done);
      return r.value;
    },
    async aRatos(g) {
      let r;
      while (!(r = g.next()).done) if (C.harta) await C.cede();
      return r.value;
    },
    // de texto a números. abre lo hace de una vez; abreAsi, a trozos
    abre(s) {
      if (Uint8Array.fromBase64) return Uint8Array.fromBase64(s);
      const t = atob(s),
        d = new Uint8Array(t.length);
      for (let i = 0; i < t.length; i++) d[i] = t.charCodeAt(i);
      return d;
    },
    async abreAsi(s) {
      const L = 1 << 17,
        p = [];
      let n = 0;
      for (let i = 0; i < s.length; i += L) {
        if (C.harta) await C.cede();
        const q = C.abre(s.slice(i, i + L));
        p.push(q);
        n += q.length;
      }
      const d = new Uint8Array(n);
      let o = 0;
      for (const q of p) {
        if (C.harta) await C.cede();
        d.set(q, o);
        o += q.length;
      }
      return d;
    },
    // un programa de dibujo que no espera a nadie: se pide ya, y se remata la primera vez que se
    // usa. alta(p,u) deja puesto lo que sea fijo
    programa(gl, vs, fs, alta) {
      gl.aLaVez ??= gl.getExtension('KHR_parallel_shader_compile') || 0;
      const p = gl.createProgram(),
        hs = [
          [gl.VERTEX_SHADER, vs],
          [gl.FRAGMENT_SHADER, fs],
        ].map(([t, s]) => {
          const h = gl.createShader(t);
          gl.shaderSource(h, s);
          gl.compileShader(h);
          gl.attachShader(p, h);
          return h;
        });
      gl.linkProgram(p);
      for (const h of hs) gl.deleteShader(h);
      let u;
      return {
        p,
        get u() {
          if (u) return u;
          if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
            if (gl.isContextLost()) return (u = {});
            throw new Error(
              hs.map((h) => gl.getShaderInfoLog(h)).join('') +
                gl.getProgramInfoLog(p) +
                fs.slice(0, 200),
            );
          }
          u = {};
          const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
          for (let i = 0; i < n; i++) {
            const a = gl.getActiveUniform(p, i),
              l = gl.getUniformLocation(p, a.name);
            if (l) u[a.name.replace(/\[0\]$/, '')] = l;
          }
          alta?.(p, u);
          return u;
        },
      };
    },
    // espera a que la tarjeta acabe con lo que ya se le ha pedido. Así, la primera pregunta que se
    // le haga no deja a la página parada
    async vacia(gl, n = 250) {
      const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!s) return;
      gl.flush();
      for (
        let i = 0;
        i < n && !gl.isContextLost() && gl.getSyncParameter(s, gl.SYNC_STATUS) !== gl.SIGNALED;
        i++
      )
        await espera(12);
      gl.deleteSync(s);
    },
    // espera a que la tarjeta los tenga todos, sin pararla a preguntar, y los remata de uno en uno
    async listos(gl, l) {
      l = l.filter((q) => q);
      const e = !prueba && gl.aLaVez;
      for (const q of l)
        for (
          let i = 0;
          e &&
          i < 900 &&
          !gl.isContextLost() &&
          gl.getProgramParameter(q.p, e.COMPLETION_STATUS_KHR) === false;
          i++
        )
          await espera(12);
      if (!prueba) await C.vacia(gl);
      for (const q of l) {
        if (C.harta) await C.cede();
        q.u;
      }
    },
    // calienta: llama a pinta, pero solo deja salir un dibujo por vez, el primero que la tarjeta no
    // haya hecho nunca (programa, mezcla, lienzo y forma de los datos), y en 4 × 4 píxeles. Así lo
    // prepara todo en un rato tranquilo, y no en mitad de la película. Con prisa salen todos de una
    // vez, y no se espera por ellos más de un segundo. Un lienzo dice de qué clase es en su campo
    // «clase»
    async calienta(gl, pinta, vale = () => true, cada = 4) {
      if (prueba) return;
      const { vistos, ids } = (gl.caliente ??= { vistos: new Set(), ids: new WeakMap() });
      let n = 0;
      const id = (o) => {
        if (!o) return 0;
        if (!ids.has(o)) ids.set(o, vistos.size + '.' + n++);
        return ids.get(o);
      };
      for (let vez = 0; vez < 80; vez++) {
        if (!vale() || gl.isContextLost()) return;
        let hecho = false,
          P = null,
          m = false,
          B = '',
          F = '',
          A = null;
        const pon = (k, f) => {
            const o = gl[k].bind(gl);
            gl[k] = (...a) => f(o, a);
          },
          puestos = [];
        const mira = (k, f) => {
          puestos.push(k);
          pon(k, f);
        };
        mira('useProgram', (o, a) => {
          P = a[0];
          o(...a);
        });
        mira('enable', (o, a) => {
          if (a[0] === gl.BLEND) m = true;
          o(...a);
        });
        mira('disable', (o, a) => {
          if (a[0] === gl.BLEND) m = false;
          o(...a);
        });
        mira('blendFunc', (o, a) => {
          B = a.join();
          o(...a);
        });
        mira('blendFuncSeparate', (o, a) => {
          B = a.join();
          o(...a);
        });
        mira('bindFramebuffer', (o, a) => {
          F = a[1] ? a[1].clase || 'c' : 'p';
          o(...a);
        });
        mira('bindVertexArray', (o, a) => {
          A = a[0];
          o(...a);
        });
        mira('clear', () => {});
        const G = [gl.enable.bind(gl), gl.disable.bind(gl)];
        for (const [k, j] of [
          ['drawArrays'],
          ['drawElements'],
          ['drawArraysInstanced', 3],
          ['drawElementsInstanced', 4],
        ])
          mira(k, (o, a) => {
            const l = [id(P), m ? B : '', F, id(A), a[0]].join('|');
            if ((hecho && !C.prisa) || vistos.has(l)) return;
            vistos.add(l);
            hecho = true;
            if (j) a[j] = Math.max(1, Math.min(4, a[j]));
            G[0](gl.SCISSOR_TEST);
            gl.scissor(0, 0, 4, 4);
            o(...a);
            G[1](gl.SCISSOR_TEST);
          });
        try {
          pinta();
        } finally {
          for (const k of puestos) delete gl[k];
        }
        if (!hecho) return;
        C.arde++;
        try {
          await C.vacia(gl, C.prisa ? 80 : 250);
        } finally {
          C.arde--;
        }
        if (!C.prisa) await C.cuadros(cada);
      }
    },
  });
}
