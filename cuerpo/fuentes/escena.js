// «Cuerpo», visto al microscopio de campo oscuro: una gran célula con patas de células de cristal,
// envueltas en una membrana, que camina sobre una lámina de tejido vivo. Solo dibuja: no decide
// nada.
// Orden del fichero: utilidades, formas precalculadas, sombreadores, memoria de vídeo, estado
// propio,
// preparación de cada cuadro (curvas de las patas, células, orden), dibujo, cámara.
function creaEscena(canvas, opciones) {
  const { movil = false, quieto = false } = opciones || {};
  const gl = canvas.getContext('webgl2', {
    antialias: false,
    alpha: false,
    depth: false,
    stencil: false,
    powerPreference: 'high-performance',
  });
  if (!gl) return null;
  if (!gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float'))
    return null;

  {
    const e = gl.getExtension('WEBGL_provoking_vertex');
    if (e) e.provokingVertexWEBGL(e.FIRST_VERTEX_CONVENTION_WEBGL);
  } // más rápido en Mac y iPhone

  // ---------- medidas ----------
  const MAXP = 40,
    MAXC = 3200,
    MAXG = 360,
    MAXA = 64; // piezas, células, gotas de un desgarro, anillos en el suelo
  const NC = 352; // células del suelo por lado
  const LADOS = 18,
    AROS = 34; // malla de la membrana
  const FOV = 0.62; // tangente de medio ángulo vertical = FOV/2, como en la portada
  const CERCA = 0.08,
    LEJOS = 75;
  const TAU = Math.PI * 2,
    F = (n) => new Float32Array(n);
  const lim = (x, a, b) => (x < a ? a : x > b ? b : x),
    suave = (a, b, x) => {
      x = lim((x - a) / (b - a), 0, 1);
      return x * x * (3 - 2 * x);
    };
  const azar = (s) => () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // ---------- utilidades GL ----------
  const cosas = []; // todo lo que hay que liberar
  const guarda = (tipo, x) => {
    cosas.push([tipo, x]);
    return x;
  };
  const CAB =
    '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler3D;\n';
  const COMUN = `
    layout(std140) uniform C {
      vec4 ojo, gx, gy, gz, pro, luz, cen, res, tie, cor;
    };
    vec3 aVista(vec3 p) {
      p -= ojo.xyz;
      return vec3(dot(p, gx.xyz), dot(p, gy.xyz), dot(p, gz.xyz));
    }
    vec4 aClip(vec3 v) {
      float w = -v.z;
      return vec4(v.x * pro.x, v.y * pro.y + pro.z * w, (w * ${(LEJOS + CERCA).toFixed(3)} - ${(2 * LEJOS * CERCA).toFixed(4)}) / ${(LEJOS - CERCA).toFixed(3)}, w);
    }
    float hondo(float w) {
      float x = max(0., w - cen.w - .3) / 5.2;
      return mix(1.12, .60, smoothstep(-.55, .85, w - cen.w)) * exp(-x * x);
    }
    float bruma(float w) {
      float x = max(0., w - cen.w + .4) / res.w;
      return exp(-x * x);
    }
    float cua(float x) {
      return x * x;
    }
    vec3 vaho(vec2 f) {
      vec2 u = f / res.xy * 2. - 1.;
      vec4 q = aClip(aVista(cor.xyz));
      vec2 d = (u - q.xy / q.w) * vec2(pro.y / pro.x, 1.);
      return vec3(.0016, .0011, .0095) + vec3(.0018, .0060, .026) * exp(-dot(d, d) * 1.9);
    }
    const vec3 LV = vec3(-.4194, .6990, .5779);
    vec3 tinte(float hu) {
      vec3 c = mix(vec3(.030, .055, .62), vec3(.055, .24, .93), smoothstep(0., .42, hu));
      c = mix(c, vec3(.22, .67, .90), smoothstep(.36, .80, hu));
      return mix(c, vec3(.66, .90, 1.), .8 * smoothstep(.86, 1.15, hu));
    }
    vec3 brasa(float a) {
      a = clamp(a, 0., 1.7);
      return mix(vec3(1., .33, .095), vec3(1., .60, .32), clamp(a * .7 - .35, 0., 1.)) * a;
    }
    vec3 templa(vec3 c, float a) {
      return c * (1. - clamp(a * 1.25, 0., 1.) * vec3(.35, .80, .96));
    }`;
  const UNIDAD = {
    s: 0,
    b: 1,
    tAlt: 2,
    tAzar: 3,
    tRuido: 4,
    tVol: 5,
    tBulto: 6,
    tCel: 7,
    tSitio: 8,
  }; // cada textura, siempre en su sitio
  // los programas se piden todos juntos (el navegador los compila en paralelo) y se rematan al
  // final
  const progs = [],
    prog = (v, f) => {
      const p = guarda('Program', gl.createProgram()),
        h = [];
      for (const [t, s] of [
        [gl.VERTEX_SHADER, v],
        [gl.FRAGMENT_SHADER, f],
      ]) {
        const x = gl.createShader(t);
        gl.shaderSource(x, CAB + s);
        gl.compileShader(x);
        gl.attachShader(p, x);
        h.push(x);
      }
      gl.linkProgram(p);
      const o = { p, u: {}, h };
      progs.push(o);
      return o;
    };
  const remata = () => {
    for (const o of progs) {
      const p = o.p;
      if (!gl.getProgramParameter(p, gl.LINK_STATUS) && !gl.isContextLost())
        throw new Error(
          gl.getProgramInfoLog(p) + ' ' + o.h.map((x) => gl.getShaderInfoLog(x)).join(' '),
        );
      for (const x of o.h) gl.deleteShader(x);
      o.h = null;
      const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const a = gl.getActiveUniform(p, i),
          l = gl.getUniformLocation(p, a.name);
        if (l) o.u[a.name.replace(/\[0\]$/, '')] = l;
      }
      const b = gl.getUniformBlockIndex(p, 'C');
      if (b !== gl.INVALID_INDEX) gl.uniformBlockBinding(p, b, 0);
      gl.useProgram(p);
      for (const k in UNIDAD) if (o.u[k]) gl.uniform1i(o.u[k], UNIDAD[k]);
    }
  };
  const pega = (u, t, q = gl.TEXTURE_2D) => {
    gl.activeTexture(gl.TEXTURE0 + u);
    gl.bindTexture(q, t);
  };
  const tex = (w, h, i, f, t, d = null, fil = gl.NEAREST, env = gl.CLAMP_TO_EDGE) => {
    const x = gl.createTexture();
    pega(0, x);
    gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, d);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, fil);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, fil);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, env);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, env);
    return x;
  };
  const fbo = (t, z) => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    if (z) gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, z);
    return f;
  };
  const PLENO =
    'void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}';

  // ---------- formas precalculadas ----------
  // radio de la envoltura a lo largo de cada segmento, sin contar uniones (f: 0 junto al centro, 1
  // en la punta)
  const VIS = [0.24, 0.082, 0.053, 0.034];
  const vientre = (tipo, f) =>
    tipo === 3
      ? 1 - 0.26 * suave(0.05, 0.62, f) + 0.46 * suave(0.7, 0.97, f)
      : 1 + (tipo === 1 ? 0.1 : 0.14) * Math.sin(Math.PI * lim(f, 0, 1));
  // reparte 24 células grandes (una por cada número de la memoria), relleno y gránulos dentro de un
  // segmento
  const empaqueta = (tipo) => {
    const z = azar(311 + tipo * 97),
      L = 0.3,
      R0 = VIS[tipo] * (tipo === 1 ? 1 : tipo === 2 ? 1.08 : 1.12),
      R1 = tipo === 3 ? VIS[3] : (VIS[tipo] + VIS[tipo + 1]) / 2,
      R = (f) => (R0 + (R1 - R0) * f) * vientre(tipo, f),
      c = [];
    for (let k = 0; k < 24; k++) {
      const f = (k + 0.5) / 24,
        a = k * 2.39996 + z() * 0.5,
        g = z(),
        r = VIS[tipo] * (0.36 + 0.27 * g * g + (k % 5 === 2 ? 0.1 : 0)),
        d = R(f) - r;
      c.push({ x: f * L, y: Math.cos(a) * d, z: Math.sin(a) * d, r, canal: k, clase: 0 });
    }
    const encierra = (c) => {
      const f = lim(c.x / L, 0, 1),
        d = Math.hypot(c.y, c.z) || 1e-6,
        m = Math.max(0.001, R(f) - c.r * 0.96);
      if (d > m) {
        c.y *= m / d;
        c.z *= m / d;
      }
      c.x = lim(c.x, 0.0, L);
    };
    for (let v = 0; v < 90; v++) {
      for (let i = 0; i < 24; i++)
        for (let j = 0; j < i; j++) {
          const a = c[i],
            b = c[j],
            dx = a.x - b.x,
            dy = a.y - b.y,
            dz = a.z - b.z,
            d = Math.hypot(dx, dy, dz) || 1e-6,
            s = (a.r + b.r) * 0.93 - d;
          if (s > 0) {
            const k = (s / d) * 0.5;
            a.x += dx * k;
            a.y += dy * k;
            a.z += dz * k;
            b.x -= dx * k;
            b.y -= dy * k;
            b.z -= dz * k;
          }
        }
      for (const q of c) encierra(q);
    }
    // relleno: burbujas pequeñas en los huecos de la superficie
    for (let k = 0; k < (movil ? 20 : 44); k++) {
      let m = null,
        mh = -1;
      for (let q = 0; q < 160; q++) {
        const f = z(),
          a = z() * TAU,
          d = R(f) * 0.86,
          p = { x: f * L, y: Math.cos(a) * d, z: Math.sin(a) * d };
        let h = 1;
        for (const o of c) h = Math.min(h, Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z) - o.r);
        if (h > mh) {
          mh = h;
          m = p;
        }
      }
      m.r = lim(mh * 1.25, 0.0045, VIS[tipo] * 0.27);
      m.canal = (k * 7 + 3) % 24;
      m.clase = 1;
      encierra(m);
      c.push(m);
    }
    // gránulos: viajan por dentro de la pata, como en cualquier célula viva
    for (let k = 0; k < 10; k++) {
      const a = z() * TAU,
        d = VIS[tipo] * (0.25 + 0.5 * z());
      c.push({
        x: z() * L,
        y: Math.cos(a) * d,
        z: Math.sin(a) * d,
        r: 0.0032 + 0.0032 * z(),
        canal: k,
        clase: 2,
      });
    }
    return c.map((q) => {
      const d = Math.hypot(q.y, q.z) || 1e-6,
        f = q.x / L,
        n = [z() - 0.5, z() - 0.5, z() - 0.5],
        m = Math.hypot(...n) || 1;
      return {
        f,
        cy: q.y / d,
        cz: q.z / d,
        d: d / R(f),
        r: q.r / VIS[tipo],
        canal: q.canal,
        clase: q.clase,
        sem: z(),
        n0: (n[0] / m) * 0.36,
        n1: (n[1] / m) * 0.36,
        n2: (n[2] / m) * 0.36,
        x: q.x,
        y: q.y,
        z: q.z,
        R0: q.r,
        vel: 0.5 + z(),
      };
    });
  };
  const PAQ = [null, empaqueta(1), empaqueta(2), empaqueta(3)];
  // la membrana se ciñe a las células: cuánto sobresale en cada punto de su malla
  const PARTE = [6, 22]; // aros del arranque y del tramo recto; el resto, la punta
  const aroF = (j) =>
    j < PARTE[0]
      ? -1 + j / PARTE[0]
      : j <= PARTE[0] + PARTE[1]
        ? (j - PARTE[0]) / PARTE[1]
        : 1 + (j - PARTE[0] - PARTE[1]) / (AROS - 1 - PARTE[0] - PARTE[1]);
  const bultos = (() => {
    const d = F(LADOS * AROS * 3).fill(1),
      L = 0.3;
    for (let t = 1; t < 4; t++) {
      const R0 = VIS[t] * (t === 1 ? 1 : t === 2 ? 1.08 : 1.12),
        R1 = t === 3 ? VIS[3] : (VIS[t] + VIS[t + 1]) / 2;
      let g = F(LADOS * AROS).fill(1);
      for (let j = 0; j < AROS; j++) {
        const f = aroF(j);
        if (f < 0 || f > 1) continue;
        const R = (R0 + (R1 - R0) * f) * vientre(t, f);
        for (let i = 0; i < LADOS; i++) {
          const a = (i / LADOS) * TAU,
            cy = Math.cos(a),
            cz = Math.sin(a);
          let m = R * 0.8;
          for (const q of PAQ[t]) {
            if (q.clase === 2) continue;
            const b = q.y * cy + q.z * cz,
              h = q.R0 * q.R0 - (q.y * q.y + q.z * q.z + (q.x - f * L) ** 2 - b * b);
            if (h > 0) m = Math.max(m, b + Math.sqrt(h));
          }
          g[j * LADOS + i] = m / R;
        }
      }
      for (let v = 0; v < 2; v++) {
        const s = F(LADOS * AROS);
        for (let j = 0; j < AROS; j++)
          for (let i = 0; i < LADOS; i++) {
            const G = (a, b) => g[lim(b, 0, AROS - 1) * LADOS + ((a + LADOS) % LADOS)];
            s[j * LADOS + i] =
              (G(i, j) * 2 + G(i - 1, j) + G(i + 1, j) + G(i, j - 1) + G(i, j + 1)) / 6;
          }
        g = s;
      }
      for (let j = 0; j < AROS; j++) {
        const f = aroF(j),
          k = Math.min(suave(-0.02, 0.12, f), 1 - suave(0.9, 1.02, f));
        for (let i = 0; i < LADOS; i++)
          d[((t - 1) * AROS + j) * LADOS + i] = 1 + (g[j * LADOS + i] * 1.05 - 1) * k;
      }
    }
    return d;
  })();
  // 24 orgánulos del centro (uno por número de su memoria) y polvo que circula
  const ORG = (() => {
    const z = azar(77),
      o = [];
    for (let k = 0; k < 24; k++) {
      const h = 1 - (2 * (k + 0.5)) / 24,
        a = k * 2.39996,
        q = Math.sqrt(1 - h * h),
        d = 0.52 + 0.3 * z();
      o.push({
        x: q * Math.cos(a) * d,
        y: q * Math.sin(a) * d,
        z: h * d,
        r: 0.055 + 0.075 * z() * z() + (k % 6 === 1 ? 0.035 : 0),
        canal: k,
        sem: z(),
        vel: 0.04 + 0.1 * z(),
        f: z() * TAU,
        clase: 0,
      });
    }
    for (let k = 0; k < 70; k++) {
      const h = 1 - 2 * z(),
        a = z() * TAU,
        q = Math.sqrt(1 - h * h),
        d = 0.35 + 0.57 * Math.sqrt(z());
      o.push({
        x: q * Math.cos(a) * d,
        y: q * Math.sin(a) * d,
        z: h * d,
        r: 0.011 + 0.017 * z() * z(),
        canal: k % 24,
        sem: z(),
        vel: 0.1 + 0.22 * z(),
        f: z() * TAU,
        clase: 1,
      });
    }
    return o;
  })();
  // collar: células pequeñas que cosen la cadera al centro
  const COLLAR = (() => {
    const z = azar(5),
      o = [];
    for (let k = 0; k < 16; k++)
      o.push({
        a: k * 2.39996,
        d: 0.24 + 0.2 * z(),
        r: 0.01 + 0.012 * z(),
        sem: z(),
        canal: (k * 5) % 24,
        n0: (z() - 0.5) * 0.5,
        n1: (z() - 0.5) * 0.5,
        n2: (z() - 0.5) * 0.5,
      });
    return o;
  })();

  // ---------- texturas de azar y ruido ----------
  const ruidos = (() => {
    const z = azar(9),
      n = 256,
      a = new Uint8Array(n * n * 4),
      b = new Uint8Array(n * n * 4);
    for (let i = 0; i < a.length; i++) a[i] = z() * 256;
    const red = (p, s) => {
      const q = azar(s),
        g = F(p * p);
      for (let i = 0; i < g.length; i++) g[i] = q();
      return (x, y) => {
        x *= p;
        y *= p;
        let i = Math.floor(x),
          j = Math.floor(y),
          u = x - i,
          v = y - j;
        u = u * u * (3 - 2 * u);
        v = v * v * (3 - 2 * v);
        i %= p;
        j %= p;
        const i1 = (i + 1) % p,
          j1 = (j + 1) % p;
        return (
          (g[j * p + i] * (1 - u) + g[j * p + i1] * u) * (1 - v) +
          (g[j1 * p + i] * (1 - u) + g[j1 * p + i1] * u) * v
        );
      };
    };
    const o = [4, 8, 16, 32, 64].map((p, i) => red(p, 20 + i)),
      pp = 26,
      pt = F(pp * pp * 2);
    for (let i = 0; i < pt.length; i++) pt[i] = z();
    for (let j = 0; j < n; j++)
      for (let i = 0; i < n; i++) {
        const x = i / n,
          y = j / n,
          k = (j * n + i) * 4;
        b[k] =
          255 *
          lim(
            (o[0](x, y) * 0.5 +
              o[1](x, y) * 0.25 +
              o[2](x, y) * 0.14 +
              o[3](x, y) * 0.07 +
              o[4](x, y) * 0.04 -
              0.2) *
              1.6,
            0,
            1,
          );
        b[k + 1] = 255 * (o[2](x, y) * 0.5 + o[3](x, y) * 0.32 + o[4](x, y) * 0.18);
        const cx = Math.floor(x * pp),
          cy = Math.floor(y * pp);
        let m = 9;
        for (let v = -1; v < 2; v++)
          for (let u = -1; u < 2; u++) {
            const q = (((cy + v + pp) % pp) * pp + ((cx + u + pp) % pp)) * 2,
              dx = cx + u + pt[q] - x * pp,
              dy = cy + v + pt[q + 1] - y * pp;
            m = Math.min(m, dx * dx + dy * dy);
          }
        b[k + 2] = 255 * lim(1 - Math.sqrt(m) * 1.9, 0, 1);
        b[k + 3] = 255 * o[1](x, y);
      }
    return { a, b };
  })();
  const tAzar = guarda(
    'Texture',
    tex(256, 256, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, ruidos.a, gl.NEAREST, gl.REPEAT),
  );
  const tRuido = guarda(
    'Texture',
    tex(256, 256, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, ruidos.b, gl.LINEAR, gl.REPEAT),
  );
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const tBulto = guarda('Texture', tex(LADOS, AROS * 3, gl.R32F, gl.RED, gl.FLOAT, bultos));
  // ruido en volumen para el citoplasma: nubes, gránulos y remolino
  const tVol = guarda(
    'Texture',
    (() => {
      const n = 40,
        d = new Uint8Array(n * n * n * 4),
        z = azar(33),
        red = (p) => {
          const g = F(p * p * p);
          for (let i = 0; i < g.length; i++) g[i] = z();
          return (x, y, w) => {
            x *= p;
            y *= p;
            w *= p;
            let i = x | 0,
              j = y | 0,
              k = w | 0,
              u = x - i,
              v = y - j,
              s = w - k;
            u = u * u * (3 - 2 * u);
            v = v * v * (3 - 2 * v);
            s = s * s * (3 - 2 * s);
            const G = (a, b, c) => g[((c % p) * p + (b % p)) * p + (a % p)],
              m = (a, b, t) => a + (b - a) * t;
            return m(
              m(m(G(i, j, k), G(i + 1, j, k), u), m(G(i, j + 1, k), G(i + 1, j + 1, k), u), v),
              m(
                m(G(i, j, k + 1), G(i + 1, j, k + 1), u),
                m(G(i, j + 1, k + 1), G(i + 1, j + 1, k + 1), u),
                v,
              ),
              s,
            );
          };
        };
      const a = red(4),
        b = red(8),
        c = red(16),
        e = red(5),
        p = 8,
        pt = F(p * p * p * 3);
      for (let i = 0; i < pt.length; i++) pt[i] = z();
      for (let k = 0, o = 0; k < n; k++)
        for (let j = 0; j < n; j++)
          for (let i = 0; i < n; i++, o += 4) {
            const x = i / n,
              y = j / n,
              w = k / n;
            d[o] =
              255 *
              lim((a(x, y, w) * 0.55 + b(x, y, w) * 0.3 + c(x, y, w) * 0.15 - 0.22) * 1.75, 0, 1);
            const X = x * p,
              Y = y * p,
              W = w * p,
              cx = X | 0,
              cy = Y | 0,
              cz = W | 0;
            let m = 9;
            for (let r = -1; r < 2; r++)
              for (let q = -1; q < 2; q++)
                for (let s = -1; s < 2; s++) {
                  const h =
                      ((((cz + r + p) % p) * p + ((cy + q + p) % p)) * p + ((cx + s + p) % p)) * 3,
                    dx = cx + s + pt[h] - X,
                    dy = cy + q + pt[h + 1] - Y,
                    dz = cz + r + pt[h + 2] - W,
                    l = dx * dx + dy * dy + dz * dz;
                  if (l < m) m = l;
                }
            d[o + 1] = 255 * lim(1 - Math.sqrt(m) * 1.7, 0, 1);
            d[o + 2] = 255 * e(x, y, w);
            d[o + 3] = 255 * b(x, y, w);
          }
      const t = gl.createTexture();
      pega(5, t, gl.TEXTURE_3D);
      gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, n, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_3D, k, gl.LINEAR);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R])
        gl.texParameteri(gl.TEXTURE_3D, k, gl.REPEAT);
      return t;
    })(),
  );

  // ---------- sombreadores ----------
  const pFondo = prog(
    PLENO,
    `
      ${COMUN}out vec4 o;
      void main() {
        vec2 u = gl_FragCoord.xy / res.xy * 2. - 1.;
        vec3 r = normalize(gx.xyz * (u.x / pro.x) + gy.xyz * ((u.y - pro.z) / pro.y) - gz.xyz);
        vec3 c = mix(vec3(.0045, .0026, .021), vec3(.0009, .0006, .006),
                     smoothstep(.1, 1.5, length(u * vec2(.8, 1.) + vec2(0, -.1))));
        o = vec4(mix(vaho(gl_FragCoord.xy), c + vaho(gl_FragCoord.xy) - vec3(.0016, .0011, .0095),
                     smoothstep(.0, .16, r.z)),
                 1);
      }`,
  );

  // Suelo: una lámina de células. El vértice sigue el relieve; el fragmento busca a qué célula
  // pertenece cada punto.
  const RELIEVE = `
    uniform sampler2D tAlt;
    uniform float lado;
    float alt_(ivec2 c) {
      return texelFetch(tAlt, c & (textureSize(tAlt, 0) - 1), 0).r;
    }  // el suelo se repite sin costuras
    vec4 cr(float f) {
      float g = f * f, h = g * f;
      return vec4(-.5 * h + g - .5 * f, 1.5 * h - 2.5 * g + 1., -1.5 * h + 2. * g + .5 * f,
                  .5 * h - .5 * g);
    }
    vec4 dcr(float f) {
      float g = f * f;
      return vec4(-1.5 * g + 2. * f - .5, 4.5 * g - 5. * f, -4.5 * g + 4. * f + .5, 1.5 * g - f);
    }
    vec3 relieve(vec2 p) {
      float T = float(textureSize(tAlt, 0).x);
      vec2 g = (p / lado + .5) * T, b = floor(g), f = g - b;
      ivec2 c = ivec2(b);
      vec4 X = cr(f.x), DX = dcr(f.x), Y = cr(f.y), DY = dcr(f.y), s, d;
      for (int j = 0; j < 4; j++) {
        vec4 h = vec4(alt_(c + ivec2(-1, j - 1)), alt_(c + ivec2(0, j - 1)),
                      alt_(c + ivec2(1, j - 1)), alt_(c + ivec2(2, j - 1)));
        s[j] = dot(h, X);
        d[j] = dot(h, DX);
      }
      return vec3(dot(s, Y), dot(d, Y) * T / lado, dot(s, DY) * T / lado);
    }`;
  const MALLA = movil ? 120 : 172;
  const pSuelo = prog(
    `
      ${COMUN}${RELIEVE}uniform vec3 malla;
      out vec3 mundo;
      out vec3 nor;
      void main() {
        ivec2 i = ivec2(gl_VertexID % ${MALLA + 1}, gl_VertexID / ${MALLA + 1});
        vec2 u = (vec2(i) - ${(MALLA / 2).toFixed(1)}) / ${(MALLA / 2).toFixed(1)}, u2 = u * u;
        vec2 p = malla.xy + (vec2(i) - ${(MALLA / 2).toFixed(1)}) * malla.z * (1. + u2 * u2 * u2 * 7.5);
        vec3 h = relieve(p);
        mundo = vec3(p, h.x);
        nor = normalize(vec3(-h.yz, 1.));
        gl_Position = aClip(aVista(mundo));
      }`,
    `
      ${COMUN}uniform sampler2D tAzar, tCel, tRuido, tSitio;
      uniform float lado;
      in vec3 mundo, nor;
      out vec4 o;
      void main() {
        vec3 v = aVista(mundo);
        float w = -v.z, B = bruma(w);
        if (B < .012) {
          o = vec4(vaho(gl_FragCoord.xy), 1);
          return;
        }
        vec3 N = normalize(nor), V = normalize(ojo.xyz - mundo);
        float hie = tie.y;
        vec2 g = (mundo.xy / lado + .5) * ${NC}., b = floor(g), gdx = dFdx(g), gdy = dFdy(g);
        float D1 = 9., D2 = 9.;
        vec2 c1 = g, c2 = g;
        ivec2 id = ivec2(0), id2 = ivec2(0);
        vec2 lad = mix(vec2(-1.), vec2(1.), step(.5, g - b));
        bool menuda = max(dot(gdx, gdx), dot(gdy, gdy)) > 1.3;
        for (int n = 0; n < 6; n++) {
          vec2 q = b + (n == 0   ? vec2(0.)
                        : n == 1 ? vec2(lad.x, 0.)
                        : n == 2 ? vec2(0., lad.y)
                        : n == 3 ? lad
                        : n == 4 ? vec2(-lad.x, 0.)
                                 : vec2(0., -lad.y));
          ivec2 k = ivec2(q) % ${NC};
          k = (k + ${NC}) % ${NC};
          if (menuda && n > 1) break;
          vec3 z = texelFetch(tSitio, k, 0).xyz;
          vec2 c = q + z.xy, d = c - g;
          float D = dot(d, d) - z.z;
          if (D < D1) {
            D2 = D1;
            c2 = c1;
            id2 = id;
            D1 = D;
            c1 = c;
            id = k;
          } else if (D < D2) {
            D2 = D;
            c2 = c;
            id2 = k;
          }
        }
        vec4 z = texelFetch(tAzar, id & 255, 0), S = texelFetch(tCel, id, 0);
        S.g = min(S.g, .9);
        S = mix(.5 * (S + texelFetch(tCel, id2, 0)), S, smoothstep(.0, .10, .5 * (D2 - D1)));
        vec2 nn = c2 - c1;
        float ln = max(length(nn), .05);
        nn /= ln;
        float e = .5 * (D2 - D1) / ln, aa = abs(dot(gdx, nn)) + abs(dot(gdy, nn)),
              fw = max(length(gdx), length(gdy)), cerca = 1. - smoothstep(.25, .9, aa);
        vec2 q = g - c1;
        float dq = length(q);
        // cada célula es una cúpula de cristal: blanda en el centro, cae hacia la pared
        float caida = 1. - smoothstep(0., .30, e);
        vec2 inc = (q / max(dq, .05) * caida * .85 + q * .45) * cerca * mix(1., .12, hie);
        vec3 n = normalize(N + vec3(inc, 0.) - N * dot(vec3(inc, 0.), N) * .5);
        vec3 l = luz.xyz - mundo;
        float dl = dot(l, l);
        l /= sqrt(dl + 1e-4);
        float foco = luz.w * .55 / (1. + dl * 3.4), I = foco * (.25 + .75 * max(0., dot(n, l)));
        vec3 k = cor.xyz - mundo;
        float dk = dot(k, k);
        k /= sqrt(dk);
        float lej = smoothstep(6., 11., cen.w),
              cu = cor.w * .60 * (1. + 2.6 * lej) / (1. + dk * dk * mix(7., 1.3, lej) + dk * 2.),
              J = cu * (.3 + .7 * max(0., dot(n, k)));
        vec3 nv = vec3(dot(n, gx.xyz), dot(n, gy.xyz), dot(n, gz.xyz));
        float K = max(0., dot(nv, LV));
        float pared = (1. - smoothstep(.012, .012 + aa * 1.3, e - .028)) * cerca + (1. - cerca) * .22,
              fino = exp(-e * 9.) * cerca;
        vec2 nu = q - (z.zw - .5) * .34;
        float ndn = length(nu), rn = .07 + .09 * z.w,
              nuc = (1. - smoothstep(rn - .02, rn + .03 + fw, ndn)) * (1. - smoothstep(.10, .45, fw));
        float gr = texture(tRuido, g * .21 + z.xy).b * (1. - smoothstep(.02, .09, fw));
        float vid = S.r + S.g * .45;
        // tejido en reposo: casi negro, solo se le ve la pared y el núcleo
        vec3 azul = vec3(.055, .20, .90), hielo = vec3(.42, .80, 1.),
             frio = mix(azul, vec3(.30, .55, .95), hie * .7);
        float amb = .006 + .010 * K;
        vec3 c =
            frio * (pared * .55 + fino * .45) * (amb * 1.6 + I * .40 + J * .34) * (.35 + 1.1 * z.z) +
            tinte(.30 + .35 * z.w) * (.05 + .10 * gr) * (amb + I * .9 + J * .7) * (.35 + .65 * K);
        c += hielo * nuc * (amb * .5 + I * .20 + J * .085) * (.06 + 1.5 * z.z * z.z * z.z) *
             (1. - .6 * hie);
        // brillo húmedo de la luz sobre cada cúpula
        vec3 h = normalize(l + V);
        float es = pow(max(0., dot(normalize(mix(n, N, hie)), h)), mix(60., 240., hie));
        c += mix(vec3(.16, .50, 1.), vec3(.45, .80, 1.), hie) * es * foco * mix(.22, .6, hie) *
             (.3 + .7 * cerca);
        h = normalize(k + V);
        es = pow(max(0., dot(n, h)), 30.);
        c += vec3(.14, .44, 1.) * es * cu * .45;
        // anillo de una pisada, rastro y brasa de un desgarro: se encienden células enteras
        float a = min(S.r, .80) * (1. - min(1., S.b * 2.2));
        vec3 t1 = tinte(.06 + .88 * a);
        float cen_ = exp(-dq * dq * 7.);
        c += t1 * vec3(.55, .85, 1.15) * a * (.02 + .20 * cen_ + .14 * gr) +
             t1 * a * (.46 * pared + .38 * fino) + hielo * (nuc * .8 + .10 * cen_) * a;
        c += tinte(.18 + .30 * S.g) * S.g * (.035 + .16 * fino + .10 * pared) +
             vec3(.10, .42, 1.) * nuc * S.g * .55;
        c = c * (1. - .92 * smoothstep(.0, .30, S.b)) +
            vec3(1., .38, .14) * S.b / (1. + .35 * S.b) * (.40 + 1.2 * z.z) *
                (.03 + .16 * cen_ + .50 * pared + .36 * fino + .55 * nuc);
        // hielo: placas pálidas, grietas largas y reflejo rasante
        if (hie > .001) {
          vec2 m = mundo.xy;
          vec4 r = texture(tRuido, m * .085), r2 = texture(tRuido, m * .62 + r.rg * .05),
               r3 = texture(tRuido, m * .23 + .4);
          float g1 = abs(r.r - .5 + .05 * (r2.g - .5)), g2 = abs(r3.a - .5 + .09 * (r2.g - .5)),
                lg = 1. - smoothstep(0., .0035 + fwidth(r.r) * 1.1, g1),
                l2 = 1. - smoothstep(0., .004 + fwidth(r3.a) * 1.1, g2);
          float fr = pow(1. - clamp(dot(N, V), 0., 1.), 2.6), cl = .030 + I * .75 + J * 1.5,
                es_ = smoothstep(.45, .95, r2.b) * .6 + .55 * r2.r;
          vec3 h_ = vec3(.050, .155, .40) * (.35 + .65 * es_ + 1.1 * fr) * cl * 1.5 +
                    vec3(.34, .66, 1.) * (lg * .85 + l2 * .38) * (cl * .75) * (.4 + r2.a) +
                    vec3(.12, .34, .78) * exp(-g1 * 34.) * cl * .55;
          c = mix(c, c * vec3(.16, .22, .32) + h_ * 1.15, hie);
        }
        // lomo de las colinas: el borde se recorta contra lo oscuro
        float lomo = pow(1. - clamp(dot(N, V), 0., 1.), 4.) * (1. - smoothstep(.93, .999, N.z));
        c *= mix(mix(.62, .38, smoothstep(.97, .999, N.z)), 1., smoothstep(.45, .92, w / cen.w));
        c += vec3(.05, .19, .62) * lomo * .70;
        o = vec4(mix(vaho(gl_FragCoord.xy), c + vec3(.0016, .0011, .010), B), 1);
      }`,
  );

  // Estado de las células del suelo: una textura en la que cada punto es una célula. Anillo,
  // rastro, brasa, hinchazón.
  const pApaga = prog(PLENO, 'out vec4 o;void main(){o=vec4(0);}');
  const pAnillo = prog(
    `
      layout(location = 0) in vec4 p;
      layout(location = 1) in vec4 k;
      uniform float lado;
      flat out vec4 P, K;
      uniform vec2 salto;
      void main() {
        P = p;
        P.xy = p.xy - lado * floor(p.xy / lado + .5) + salto;
        K = k;
        vec2 e = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
        float r = .30 + p.z * 1.15;
        gl_Position = vec4((P.xy + e * r) / lado * 2., 0, 1);
      }`,
    `
      uniform sampler2D tAzar;
      uniform float lado;
      flat in vec4 P, K;
      out vec4 o;
      void main() {
        vec2 q = floor(gl_FragCoord.xy);
        vec4 z = texelFetch(tAzar, ivec2(q) & 255, 0);
        vec2 c = ((q + .5 + (z.xy - .5) * .78) / ${NC}.- .5) * lado;
        float d = length(c - P.xy), t = P.z, f = P.w;
        float r = .04 + t * 1.05, x = (d - r) / (.055 + .05 * t),
              frente = x > 0. ? exp(-x * x * 1.6) : exp(-x * x * .35),
              a = frente * exp(-t * 2.5) * f / (1. + 1.2 * r);
        a += exp(-d * d * 130.) * exp(-t * 5.) * f * .75;
        o = vec4(a * (1. - K.y), K.x * f * exp(-d * d * 95.) * .9, a * K.y * 1.3 * exp(-t * 1.4),
                 exp(-d * d * 70.) * f * exp(-t * 3.2) * 1.1);
      }`,
  );

  // Dónde está el centro de cada célula del suelo y cuánto empuja a sus vecinas (crece al pisarla).
  const pSitio = prog(
    PLENO,
    `
      uniform sampler2D tAzar, tCel;
      out vec4 o;
      void main() {
        ivec2 k = ivec2(gl_FragCoord.xy);
        vec4 z = texelFetch(tAzar, k & 255, 0);
        o = vec4(.5 + (z.xy - .5) * .78, .16 * z.z * z.z + .20 * min(texelFetch(tCel, k, 0).a, 1.6),
                 1);
      }`,
  );

  // Sombra de contacto: cada pieza oscurece el suelo que tiene debajo, más cuanto más cerca.
  const pSombra = prog(
    `
      ${COMUN}${RELIEVE}layout(location = 0) in vec4 A;
      layout(location = 1) in vec4 B;
      out vec2 q;
      flat out float l;
      flat out vec4 K;
      out float w;
      void main() {
        vec2 e = vec2(gl_VertexID % 9, gl_VertexID / 9) / vec2(8., 6.) * 2. - 1.;
        vec2 d = B.xy - A.xy;
        l = length(d);
        vec2 u = l > 1e-4 ? d / l : vec2(1, 0);
        float s = A.w * 1.5 + max(A.z, B.z) * .55 + .03;
        q = vec2(mix(-2.1 * s, l + 2.1 * s, e.x * .5 + .5), e.y * 2.1 * s);
        K = vec4(A.z, B.z, A.w, B.w);
        vec2 p = A.xy + u * q.x + vec2(-u.y, u.x) * q.y;
        vec3 v = aVista(vec3(p, relieve(p).x + .004));
        v *= 1. - .012 / max(.3, -v.z);
        w = -v.z;
        gl_Position = aClip(v);
      }`,
    `
      ${COMUN}in vec2 q;
      flat in float l;
      flat in vec4 K;
      in float w;
      out vec4 o;
      void main() {
        float f = clamp(q.x / max(l, .001), 0., 1.), h = max(0., mix(K.x, K.y, f)),
              s = K.z * 1.15 + h * .5 + .012;
        vec2 d = vec2(q.x - clamp(q.x, 0., l), q.y);
        float a = 1.25 * exp(-dot(d, d) / (s * s)) * K.w * K.z / (K.z + h * .45);
        o = vec4(0, 0, 0, min(.93, a) * bruma(w));
      }`,
  );

  // Curva de una pata: segmentos con las articulaciones redondeadas (la misma cuenta se hace en JS
  // para las células).
  const pTubo = (v) => `
    ${COMUN}layout(location = 0) in vec4 a0;
    layout(location = 1) in vec4 a1;
    layout(location = 2) in vec4 a2;
    layout(location = 3) in vec4 a3;
    layout(location = 4) in vec4 a4;
    layout(location = 5) in vec4 a5;
    layout(location = 6) in vec4 a6;
    uniform sampler2D tBulto;
    uniform vec2 espejo;
    out vec3 nv, vp;
    out vec4 k;
    out vec2 m;
    out float rp, fr;
    const float DEL = .128;
    float ss(float a, float b, float x) {
      return smoothstep(a, b, x);
    }
    void main() {
      int j = gl_VertexID / ${LADOS + 1}, i = gl_VertexID % ${LADOS + 1};
      int tipo = int(a0.w);
      float l = length(a1.xyz - a0.xyz);
      vec3 u = (a1.xyz - a0.xyz) / l;
      // a5: radio al empezar, en medio, al acabar, unión (0 suelta, 1 a otra pieza, 2 al centro). a6: tensión al empezar y al acabar, ensanche, punta libre
      float fj = j < ${PARTE[0]}    ? -1. + float(j) / ${PARTE[0]}.
                 : j <= ${PARTE[0] + PARTE[1]} ? float(j - ${PARTE[0]}) / ${PARTE[1]}.
                                : 1. + float(j - ${PARTE[0] + PARTE[1]}) / ${AROS - 1 - PARTE[0] - PARTE[1]}.;
      float ini = a5.w > 1.5  ? .055
                  : a5.w > .5 ? 0.
                              : a5.x * .95,
            fin = a6.w > .5 ? a5.z * (tipo == 3 ? 1.35 : .95) : 0.;
      float s = fj < 0. ? fj * ini : fj <= 1. ? fj * l : l + sin((fj - 1.) * 1.5708) * fin;
      if (fj < 0. && a5.w < .5) s = -ini * sin(-fj * 1.5708);
      float f = clamp(s / l, 0., 1.),
            R = f < .5 ? mix(a5.x, a5.y, ss(0., .5, f)) : mix(a5.y, a5.z, ss(.5, 1., f));
      if (tipo == 3) R *= 1. - .26 * ss(.05, .62, f) + .46 * ss(.70, .97, f);
      float bul = texelFetch(tBulto, ivec2(i % ${LADOS}, (tipo - 1) * ${AROS} + j), 0).r;
      R *= bul;
      R += a6.z * exp(-max(s, -.02) / .040);
      R *= 1. - .62 * a6.x * exp(-s * s / .0032);
      R *= 1. - .62 * a6.y * exp(-(l - s) * (l - s) / .0032);
      if (fj < 0. && a5.w < .5) R *= sqrt(max(0., 1. - s * s / (ini * ini)));
      if (fj > 1. && fin > 0.) {
        float x = (s - l) / fin;
        R *= sqrt(max(0., 1. - x * x));
      }
      R *= a1.w;
      vec3 P, T;
      float d = min(DEL, l * .45);
      if (s < d) {
        float t = .5 + .5 * s / d;
        if (t < 0.) {
          P = a0.xyz + a2.xyz * s;
          T = a2.xyz;
        } else {
          P = a0.xyz + d * (-(1. - t) * (1. - t) * a2.xyz + t * t * u);
          T = (1. - t) * a2.xyz + t * u;
        }
      } else if (s > l - d) {
        float t = .5 * (s - l + d) / d;
        P = a1.xyz + d * (-(1. - t) * (1. - t) * u + t * t * a3.xyz);
        T = (1. - t) * u + t * a3.xyz;
      } else {
        P = a0.xyz + u * s;
        T = u;
      }
      T = normalize(T);
      vec3 X = normalize(a4.xyz - T * dot(a4.xyz, T)), Y = cross(T, X);
      float an = float(i) * ${(TAU / LADOS).toFixed(6)};
      vec3 n = X * cos(an) + Y * sin(an);
      // en los casquetes la normal se tumba hacia la punta
      vec3 nn = n;
      if (fj < 0. && a5.w < .5)
        nn = normalize(n * max(.02, sqrt(max(0., 1. - s * s / (ini * ini)))) - T * (-s / ini));
      if (fj > 1. && fin > 0.) {
        float x = (s - l) / fin;
        nn = normalize(n * max(.02, sqrt(max(0., 1. - x * x))) + T * x);
      }
      vec3 p = P + n * R;
      if (espejo.x > 0.) {
        p.z = 2. * espejo.y - p.z;
        nn.z = -nn.z;
      }
      fr = abs(dot(T, normalize(P - ojo.xyz)));
      vec3 v = aVista(p);
      nv = vec3(dot(nn, gx.xyz), dot(nn, gy.xyz), dot(nn, gz.xyz));
      vp = v;
      k = vec4(a2.w, a3.w, a4.w,
               a1.w * (espejo.x > 0. ? espejo.x * exp(-max(0., espejo.y - p.z) * 2.2) : 1.));
      m = vec2(max(a6.x * exp(-s * s / .006), a6.y * exp(-(l - s) * (l - s) / .006)), fj);
      rp = R * res.z / max(-v.z, .1);
      if (a5.w > 1.5) k.w *= ss(.004, .085, s);
      ${v}
    }`;
  const pFondoTubo = prog(
    pTubo('float w=-v.z;v*=1.+(.03+(a5.w>1.5?.15*(1.-ss(.0,.12,s)):0.))/w;gl_Position=aClip(v);'),
    `
      ${COMUN}in vec3 nv, vp;
      in vec4 k;
      in vec2 m;
      in float rp;
      out vec4 o;
      void main() {
        vec3 n = normalize(nv), V = normalize(-vp);
        float c = abs(dot(n, V)), B = hondo(-vp.z), x = sqrt(max(0., 1. - c * c)), px = (1. - x) * rp,
              a = smoothstep(0., 1.4, px) * k.w;
        vec3 q = mix(vec3(.006, .012, .075), vec3(.012, .050, .24), .5 - .5 * n.y) * (.6 + k.z) +
                 brasa(k.y * .3 + m.x) * .045;
        o = vec4(q * a * B, a * .80);
      }`,
  );
  const pMembrana = prog(
    pTubo('gl_Position=aClip(v);'),
    `
      ${COMUN}in vec3 nv, vp;
      in vec4 k;
      in vec2 m;
      in float rp, fr;
      out vec4 o;
      void main() {
        vec3 n = normalize(nv), V = normalize(-vp);
        float c = max(0., dot(n, V)), B = hondo(-vp.z), x = sqrt(max(0., 1. - c * c)),
              px = (1. - x) * rp;
        float an = 1.1 + .035 * rp, li = smoothstep(0., 1.1, px) * exp(-max(0., px - 1.) / an),
              dif = .30 + .70 * max(0., dot(n, LV));
        vec3 q = mix(vec3(.10, .34, 1.), vec3(.45, .84, 1.), clamp(dif * .9 + k.x * .25, 0., 1.));
        float es = pow(max(0., dot(reflect(-LV, n), V)), 48.);
        float al = li * .42 + pow(x, 5.) * .14 * smoothstep(0., 2., px) + .03;
        vec3 r = q * (li * (.16 + .80 * dif * dif) + pow(x, 5.) * .10 * dif) * (.50 + .6 * k.z) +
                 vec3(.8, .94, 1.) * es * .22;
        {
          float a = k.y * .45 + m.x * 1.1;
          r = templa(r, a) + brasa(a) * (li * .75 + .05 * x);
        }
        float pu = mix(1., .22, smoothstep(.45, .90, fr));
        o = vec4(r * B * k.w * pu * (1. + .8 * smoothstep(6., 11., cen.w)),
                 al * pu * k.w * smoothstep(0., 1.1, px));
      }`,
  );

  // Célula de cristal: pared de luz, interior translúcido, núcleo, y la luz que se concentra en el
  // lado contrario.
  const pCel = prog(
    `
      ${COMUN}layout(location = 0) in vec4 a0;
      layout(location = 1) in vec4 a1;
      layout(location = 2) in vec4 a2;
      layout(location = 3) in vec4 a3;
      uniform float espejo;
      out vec2 uv;
      flat out vec4 e;
      flat out vec3 nu, ng, lz;
      flat out vec4 px;
      void main() {
        uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
        vec3 p = a0.xyz;
        if (espejo > 0.) p.z = 2. * a3.w - p.z;
        vec3 v = aVista(p);
        float w = -v.z, r = a0.w, x = r * res.z / max(w, .01);
        if (x < .3 || w < .12 || a2.w < .01) {
          gl_Position = vec4(2, 2, 2, 1);
          return;
        }
        float ext = 1. + max(1.6 / x, espejo > 0. ? .4 * (.12 + max(0., a0.z - a3.w) * 1.4) : 0.);
        v.xy += uv * r * ext;
        uv *= ext;
        gl_Position = aClip(v);
        nu = vec3(dot(a1.xyz, gx.xyz), dot(a1.xyz, gy.xyz), dot(a1.xyz, gz.xyz));
        ng = vec3(dot(a3.xyz, gx.xyz), dot(a3.xyz, gy.xyz), dot(a3.xyz, gz.xyz));
        vec3 l = luz.xyz - p;
        float d2 = dot(l, l);
        l /= sqrt(d2 + 1e-4);
        lz = vec3(dot(l, gx.xyz), dot(l, gy.xyz), dot(l, gz.xyz)) * luz.w * .62 / (1. + d2 * 4.5);
        float foco = clamp((abs(w - cen.w) - .42) * .30, 0., .34) * step(espejo, .5);
        e = vec4(a2.x, a2.y,
                 a2.z * hondo(w) *
                     (1. + smoothstep(6., 11., cen.w) *
                               (.35 + 1.5 * smoothstep(170., 280., res.z / cen.w))),
                 a2.w);
        px = vec4(x, a1.w, max(1.5 / x, foco), r);
        if (espejo > 0.) {
          float h = max(0., a0.z - a3.w);
          e.z *= espejo * exp(-h * 2.6);
          px.z = max(px.z, .12 + h * 1.4);
          nu.y = -nu.y;
          ng.y = -ng.y;
        }
      }`,
    `
      ${COMUN}uniform sampler2D tRuido;
      uniform float espejo;
      in vec2 uv;
      flat in vec4 e;
      flat in vec3 nu, ng, lz;
      flat in vec4 px;
      out vec4 o;
      void main() {
        float d = length(uv), m = 1. - smoothstep(1. - px.z, 1. + px.z * .4, d);
        if (m < .004) discard;
        d = min(d, 1.);
        float z = sqrt(max(0., 1. - d * d));
        vec3 n = vec3(uv, z);
        float ver = smoothstep(3., 9., px.x), gran = smoothstep(11., 46., px.x);
        vec3 c = tinte(clamp(e.x, 0., 1.25) + (px.y - .5) * .14);
        c = mix(c, vec3(.30, .12, .95),
                .50 * smoothstep(.50, 1., px.y) * (1. - smoothstep(.35, .8, e.x)));
        vec3 N = normalize(n + ng * 1.15);
        float mac = smoothstep(-.40, .80, dot(normalize(ng + vec3(0, 0, 1e-3)), LV));
        float dif = max(0., dot(N, LV)), lat = max(0., dot(n, LV));
        vec2 q = uv * (.70 + .30 * d * d);  // la pared curva agranda lo de dentro
        float g = 1.;
        if (gran > 0.) {
          vec4 r = texture(tRuido, q * .13 + px.yy * vec2(7.3, 3.1) + tie.x * .004),
               s = texture(tRuido, q * .34 - px.yy * vec2(2.1, 5.7) - tie.x * .007);
          g = mix(1., .40 + .95 * r.r + .75 * s.b, gran);
        }
        vec2 dn = q - nu.xy * (.8 + .2 * z);
        float nd = length(dn) / (.34 + .08 * px.y), nuc = (1. - smoothstep(.80, 1., nd)) * ver,
              halo = (1. - smoothstep(.9, 1.7, nd)) * ver;
        float bor = (d - .88) / .115, rim = exp(-bor * bor),
              cau = pow(max(0., dot(uv, vec2(.514, -.857))), 2.) * smoothstep(.25, .80, d) *
                    (1. - rim * .6);
        vec3 col = c * g * (.05 + .62 * dif * dif) * (1. - .55 * halo);
        col += c * cau * (.55 + .5 * dif) * 1.1 +
               mix(c, vec3(.40, .78, 1.), .22) * rim * (.12 + 1.25 * dif) * 1.10;
        col += mix(c * 1.7, vec3(.38, .78, 1.), .45) * nuc * (.20 + .75 * dif) *
               (.30 + 1.25 * pow(max(0., 1. - nd), 1.4)) * 1.15;
        col += vec3(.85, .96, 1.) * pow(max(0., dot(reflect(-LV, n), vec3(0, 0, 1))), 42.) *
               (.05 + .42 * ver) * (.20 + .80 * dif);
        col += c * vec3(1.5, 1.7, 1.8) * max(0., dot(normalize(n + ng * .6), lz)) * .80;
        col *= e.z * .47 * mix(.30, 1.30, mac);
        col = templa(col, e.y) +
              brasa(e.y) * (.05 + .10 * g * z + .42 * rim * (.4 + dif) + .80 * nuc + .30 * cau) *
                  (espejo > 0. ? espejo * e.z : .75 + .25 * min(1., e.z));
        float a = m * e.w * clamp(.50 + .36 * rim + .34 * nuc + .12 * z, 0., .97);
        if (espejo > 0.) a = 0.;  // el reflejo solo suma luz
        o = vec4(col * m * e.w, a);
      }`,
  );

  // La célula central. Un solo cuadrado: se calcula por dónde entra y sale cada rayo de una bola
  // deformada por sus patas.
  const BOLA = `
    uniform vec4 cad[8];
    uniform vec4 her[6];
    uniform vec4 nuc, ondas;
    uniform vec3 pup, jig;
    uniform mat3 eje;
    uniform vec4 val;
    in vec3 mp;
    out vec4 o;
    float radio(vec3 d) {
      float r = 1. + dot(d, jig) + val.y * (d.z * d.z - .33);
      for (int i = 0; i < 8; i++) {
        if (cad[i].w == 0.) continue;
        r += cad[i].w * exp(8.5 * (dot(d, cad[i].xyz) - 1.));
      }
      vec3 q = d * eje;
      r += .010 * sin(q.x * 5. + tie.x * .9 + q.z * 3.) +
           .008 * sin(q.y * 7. - tie.x * 1.1 + q.x * 4.);
      return r * cor.w;
    }
    vec3 normal(vec3 d, float R) {
      vec3 g = vec3(0);
      for (int i = 0; i < 8; i++) {
        if (cad[i].w == 0.) continue;
        float c = dot(d, cad[i].xyz);
        g += (cad[i].xyz - d * c) * 8.5 * cad[i].w * exp(8.5 * (c - 1.));
      }
      return normalize(d - g * cor.w / R);
    }
    bool rayo(out vec3 rd, out vec3 p0, out float largo, out float px, out vec3 pc, out float Rb) {
      rd = normalize(mp - ojo.xyz);
      vec3 oc = ojo.xyz - cor.xyz;
      float b = dot(oc, rd);
      pc = oc - rd * b;
      float d = length(pc);
      Rb = radio(pc / max(d, 1e-5));
      px = (Rb - d) * res.z / (-b);
      if (px < -.8) return false;
      float h = sqrt(max(0., Rb * Rb - d * d));
      p0 = pc - rd * h;
      vec3 n = normalize(p0);
      p0 = n * mix(Rb, radio(n), smoothstep(0., .35, h / Rb));
      largo = h + length(p0 - pc);
      return true;
    }`;
  const vBola = `
    ${COMUN}out vec3 mp;
    void main() {
      vec2 e = (vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.) * cor.w * 1.55;
      mp = cor.xyz + gx.xyz * e.x + gy.xyz * e.y;
      vec3 v = aVista(mp);
      gl_Position = aClip(v);
      // profundidad de su cara delantera: así no lo recortan las patas que nacen por detrás, pero sí las colinas
      vec4 q = aClip(vec3(0, 0, min(v.z + cor.w, -.1)));
      gl_Position.z = q.z / q.w * gl_Position.w;
    }`;
  const pCito = prog(
    vBola,
    `
      ${COMUN}uniform sampler3D tVol;
      ${BOLA}
      void main() {
        vec3 rd, p0, pc;
        float la, px, Rb;
        if (!rayo(rd, p0, la, px, pc, Rb)) discard;
        float m = smoothstep(-.8, .8, px);
        vec3 LW = gx.xyz * LV.x + gy.xyz * LV.y + gz.xyz * LV.z;
        int N = int(mix(${movil ? '9.,7.' : '16.,10.'}, smoothstep(170., 480., cor.w * res.z / cen.w)));
        float paso = la / float(N),
              j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453 + tie.z);
        vec3 on = p0 - nuc.xyz;
        float nb = dot(on, rd), nh = nb * nb - dot(on, on) + nuc.w * nuc.w,
              tn = nh > 0. ? -nb - sqrt(nh) : 1e3;
        float T = 1.;
        vec3 C = vec3(0);
        bool hecho = false;
        float iR = 1. / cor.w, mt = 0.;
        for (int i = 0; i <= N; i++) {
          float t = (float(i) + j) * paso;
          if (!hecho && (t > tn || (i == N && tn < 1e2))) {
            hecho = true;
            vec3 q = p0 + rd * tn, n = normalize(q - nuc.xyz);
            float c = clamp(dot(n, -rd), 0., 1.);
            vec3 lo = (q - nuc.xyz) / nuc.w;
            vec4 r = texture(tVol, (lo * eje) * .23 + vec3(0, 0, tie.x * .006)),
                 r2 = texture(tVol, (lo * eje) * .61 + .3);
            // el nucleolo: la pupila luminosa que apunta a lo que mira
            vec3 op = q - pup;
            op -= rd * dot(op, rd);
            float pd = length(op) / (nuc.w * .40);
            float ra =
                texture(tVol, (op / max(length(op), 1e-4) * eje) * 1.35 + vec3(0, 0, pd * .05)).r;
            float iris = pow(1. - c, 1.6), fib = .55 + .9 * r.r + .7 * r2.g;
            vec3 k = mix(vec3(.022, .090, .78), vec3(.10, .48, 1.), smoothstep(.15, .9, 1. - c)) *
                     fib * (.25 + 1.9 * ra * ra) * (.22 + .70 * max(0., dot(n, LW))) * .50;
            k *= mix(.18, 1., smoothstep(.80, 1.65, pd));
            k += vec3(.42, .82, 1.) * iris * iris * (.40 + .60 * r2.g) * 2.1 +
                 vec3(.50, .86, 1.) * val.x *
                     (1.25 * (1. - smoothstep(.55, 1., pd)) + .32 * exp(-pd * pd * .9));
            k += vec3(.6, .88, 1.) * pow(max(0., dot(reflect(-LW, n), -rd)), 60.) * .35;
            k = templa(k, val.z * .5) + brasa(val.z) * (.12 * fib + .35 * iris);
            float a = smoothstep(0., .22, c);
            C += T * k * a;
            T *= 1. - .90 * a;
          }
          if (i == N) break;
          vec3 p = p0 + rd * t;
          float rr = length(p) / Rb;
          vec3 q = (p * eje) * iR;
          float gi = tie.x * .10 * (1.2 - rr), cs = cos(gi), sn = sin(gi);
          q.xy = mat2(cs, sn, -sn, cs) * q.xy;
          vec4 v = texture(tVol, q * .42 + vec3(0, 0, tie.x * .008)),
               w = texture(tVol, q * 1.15 - vec3(tie.x * .006, 0, 0));
          float endo = 1. - smoothstep(.76, .955, rr), dn = length(p - nuc.xyz);
          float fi =
              texture(tVol, ((p - nuc.xyz) / max(dn, .001) * eje) * .72 + vec3(0, 0, tie.x * .004)).r;
          float claro = smoothstep(1.02, 1.42, dn / nuc.w),
                de = endo * claro * (.06 + 1.15 * v.r * v.r) * (.25 + 1.7 * fi * fi);
          float lz = .12 + .88 * smoothstep(-.9, 1.1, dot(p, LW) * iR + .10),
                luzn = val.x * .020 / (.006 + dn * dn);
          float onda = ondas.x * exp(-cua((rr - ondas.y) * 7.));
          vec3 k = mix(vec3(.022, .060, .66), vec3(.06, .34, 1.),
                       clamp(v.a * 1.2 * lz + luzn * .25, 0., 1.)) *
                       de * (lz * 1.05 + luzn * .85 + onda) +
                   vec3(.20, .60, 1.) * (pow(w.g, 2.4) * (.3 + 1.6 * v.b) * endo * claro) *
                       (lz * .95 + luzn * .75 + onda * 1.6) * 3.4;
          C += T * k * paso * iR * .47;
          T *= exp(-(de * 1.6 + .30) * paso * iR * 1.15);
        }
        o = vec4(C * m * val.w * bruma(cen.w), (1. - T) * m * val.w);
      }`,
  );
  const pCorteza = prog(
    vBola,
    `
      ${COMUN}${BOLA}
      void main() {
        vec3 rd, p0, pc;
        float la, px, Rb;
        if (!rayo(rd, p0, la, px, pc, Rb)) discard;
        float m = smoothstep(-.8, .8, px);
        vec3 LW = gx.xyz * LV.x + gy.xyz * LV.y + gz.xyz * LV.z;
        vec3 n = normal(normalize(p0), Rb);
        float c = clamp(dot(n, -rd), 0., 1.), f = pow(1. - c, 2.4), dif = .5 + .5 * dot(n, LW),
              r = length(pc) / Rb;
        float R = Rb * res.z / cen.w, g = 1.3 + .010 * R, li = exp(-cua((px - 1.6) / g)),
              li2 = exp(-cua((px - .085 * R) / (g * 1.5)));
        vec3 azul = vec3(.10, .38, 1.), hielo = vec3(.55, .88, 1.);
        vec3 k = mix(azul, hielo, dif) * li * (.45 + 1.15 * dif * dif) +
                 azul * li2 * (.10 + .35 * dif) + mix(azul, hielo, .15) * f * (.05 + .30 * dif * dif);
        // luz recogida en el lado opuesto y brillo de ventana arriba
        float cau =
            pow(max(0., -dot(n, LW)), 1.5) * smoothstep(.45, .93, r) * (1. - smoothstep(.95, 1., r));
        k += vec3(.10, .40, 1.) * cau * .55;
        vec3 h = reflect(rd, n);
        float e1 = dot(h, LW);
        k += vec3(.55, .84, 1.) * (smoothstep(.978, .995, e1) * .26 + pow(max(0., e1), 16.) * .07);
        vec3 l = luz.xyz - (cor.xyz + p0);
        float d2 = dot(l, l);
        k += vec3(.20, .62, 1.) * max(0., dot(n, l / sqrt(d2 + 1e-4))) * luz.w / (1. + d2 * 2.6) *
             (.03 + .8 * f);
        float he = 0.;
        vec3 dn = normalize(p0);
        for (int i = 0; i < 6; i++)
          if (her[i].w > 0.) he += her[i].w * exp(16. * (dot(dn, her[i].xyz) - 1.));
        {
          float a = he * 1.25 + val.z * .35;
          k = templa(k, a) + brasa(a) * (.16 + li * .8 + f * .2);
        }
        o = vec4(k * m * val.w * bruma(cen.w),
                 clamp(li * .75 + f * .28 + .03 + he * .3, 0., 1.) * m * val.w);
      }`,
  );

  // Hilos: los nervios de luz que van del núcleo a cada punta. Por ellos sube el aviso de cada
  // pisada.
  const pHilo = prog(
    `
      ${COMUN}layout(location = 0) in vec4 A;
      layout(location = 1) in vec4 B;
      layout(location = 2) in vec4 D;
      layout(location = 3) in vec4 P;
      out vec2 q;
      flat out vec4 K;
      flat out float g;
      out float w;
      void main() {
        float t = float(gl_VertexID >> 1) / 14., l = float(gl_VertexID & 1) * 2. - 1.;
        vec3 a = aVista(A.xyz), b = aVista(B.xyz), c = aVista(D.xyz),
             p = mix(mix(a, b, t), mix(b, c, t), t), T = mix(b - a, c - b, t);
        vec2 n = normalize(vec2(-T.y * -p.z + p.y * T.z * -1., T.x * -p.z + p.x * T.z) + 1e-6);
        w = -p.z;
        float an = max(.0046, 1.9 * w / res.z);
        p.xy += n * l * an;
        q = vec2(mix(A.w, B.w, t), l);
        K = P;
        g = D.w;
        gl_Position = aClip(p);
      }`,
    `
      ${COMUN}in vec2 q;
      flat in vec4 K;
      flat in float g;
      in float w;
      out vec4 o;
      void main() {
        float a = exp(-q.y * q.y * 5.) - .0067, x = (q.x - K.x) / .085, y = (q.x - K.z) / .085,
              s = K.y * exp(-x * x) + K.w * exp(-y * y);
        vec3 c = g < 0. ? brasa(-g * 1.1) * a * 1.4
                        : (vec3(.10, .42, 1.) * .16 + vec3(.55, .88, 1.) * s * 1.5) * a * g * .42;
        o = vec4(c * bruma(w), 0);
      }`,
  );

  // Cilios: un vello de luz que late en ola alrededor del centro. Solo se ve de perfil, como en el
  // microscopio.
  const pCilio = prog(
    `
      ${COMUN}uniform vec4 cad[8];
      uniform vec3 jig;
      uniform mat3 eje;
      uniform vec4 val;
      layout(location = 0) in vec4 a;
      out vec2 q;
      out float w;
      flat out float k;
      void main() {
        float t = float(gl_VertexID >> 1) / 7., l = float(gl_VertexID & 1) * 2. - 1.;
        vec3 d = eje * a.xyz;
        float r = 1. + dot(d, jig) + val.y * (d.z * d.z - .33), tapa = 1.;
        for (int i = 0; i < 8; i++) {
          if (cad[i].w == 0.) continue;
          float c = dot(d, cad[i].xyz);
          r += cad[i].w * exp(8.5 * (c - 1.));
          tapa *= 1. - smoothstep(.86, .95, c);
        }
        vec3 e = normalize(eje * cross(vec3(.2, .1, 1.), a.xyz)), f = cross(d, e);
        float fa = tie.x * 5.2 - a.x * 7. - a.z * 9. + a.w * .8, L = cor.w * (.13 + .12 * a.w);
        float s = sin(fa) * .75 + .35, b = s * t * t;
        vec3 p = cor.xyz + d * (cor.w * r * .992 + L * t * (1. - .22 * b * b)) +
                 (e * b + f * .15 * cos(fa) * t * t) * L * .80;
        vec3 v = aVista(p), v2 = aVista(p + d * .01 + e * b * .01);
        vec2 n = normalize(vec2(-(v2.y - v.y), v2.x - v.x) + 1e-6);
        w = -v.z;
        float an = max(.0009, .62 * w / res.z);
        v.xy += n * l * an * (1.25 - .6 * t);
        vec3 V = normalize(ojo.xyz - cor.xyz);
        float pe = max(0., 1. - abs(dot(d, V)));
        k = tapa * val.w * pow(pe, 2.2) * step(-.35, dot(d, V)) * (.0009 / an) *
            (.42 + .6 * max(0., dot(d, gx.xyz * LV.x + gy.xyz * LV.y + gz.xyz * LV.z)));
        q = vec2(t, l);
        gl_Position = aClip(v);
      }`,
    `
      ${COMUN}in vec2 q;
      in float w;
      flat in float k;
      out vec4 o;
      void main() {
        float a = (1. - q.x * q.x) * smoothstep(0., .10, q.x) * (1. - q.y * q.y * .6);
        o = vec4(mix(vec3(.30, .66, 1.), vec3(.10, .34, 1.), q.x) * a * k * .66 * bruma(w), 0);
      }`,
  );

  // Luces sueltas: motas desenfocadas, halo de la luz que sigue y del dedo.
  const pMota = prog(
    `
      ${COMUN}layout(location = 0) in vec4 a;
      layout(location = 1) in vec4 k;
      out vec2 uv;
      flat out vec4 K;
      void main() {
        uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
        K = k;
        vec3 v = aVista(a.xyz);
        float r = a.w;
        if (k.w < .5) {
          float w = -v.z, c = min(.05, abs(w - cen.w) * .016);
          r = a.w + c * w * .30;
          K.x *= a.w * a.w / (r * r) * smoothstep(.25, .9, w) * (w > cen.w ? bruma(w) : 1.);
        }
        v.xy += uv * r;
        if (-v.z < .12) {
          gl_Position = vec4(2, 2, 2, 1);
          return;
        }
        gl_Position = aClip(v);
      }`,
    `
      ${COMUN}in vec2 uv;
      flat in vec4 K;
      out vec4 o;
      void main() {
        float d = length(uv);
        if (d > 1.) discard;
        vec3 c;
        if (K.w < .5)
          c = mix(vec3(.10, .36, 1.), vec3(.42, .80, 1.), K.y) *
              (.45 + .9 * exp(-cua((d - .82) / .12))) * (1. - smoothstep(.90, 1., d));
        else if (K.w < 1.5)
          c = vec3(.10, .40, 1.) * (exp(-d * d * 10.) * .26 + exp(-d * d * 70.) * .9) *
              (1. - smoothstep(.7, 1., d));
        else {
          float r = exp(-cua((d - .62) / .035));
          c = mix(vec3(.45, .84, 1.), vec3(1., .34, .10), K.y) * (r * .34 + exp(-d * d * 7.) * .22) *
              (1. - smoothstep(.8, 1., d));
        }
        o = vec4(c * K.x, 0);
      }`,
  );

  // Brillo y curva final: los mismos de la portada.
  const pBaja = prog(
    PLENO,
    `
      uniform sampler2D s;
      uniform vec2 px;
      uniform float umb;
      out vec4 o;
      vec3 q(vec2 u) {
        vec3 c = min(texture(s, u).rgb, vec3(8.));
        if (umb > 0.) {
          float l = max(c.r, max(c.g, c.b));
          c *= smoothstep(umb * .4, umb * 1.6, l);
        }
        return c;
      }
      void main() {
        vec2 u = gl_FragCoord.xy * px;
        o = vec4((q(u) * 4. + q(u + px * vec2(1, 1) * .5) + q(u - px * vec2(1, 1) * .5) +
                  q(u + px * vec2(-1, 1) * .5) + q(u + px * vec2(1, -1) * .5)) /
                     8.,
                 1);
      }`,
  );
  const pSube = prog(
    PLENO,
    `
      uniform sampler2D s;
      uniform vec2 px;
      out vec4 o;
      void main() {
        vec2 u = gl_FragCoord.xy * px;
        vec2 d = px * 2.;
        vec3 c = texture(s, u).rgb * 4.;
        for (int j = -1; j < 2; j++)
          for (int i = -1; i < 2; i++)
            c += texture(s, u + d * vec2(i, j)).rgb * float((2 - abs(i)) * (2 - abs(j)));
        o = vec4(c / 20., 1);
      }`,
  );
  const pFin = prog(
    PLENO,
    `
      uniform sampler2D s, b;
      uniform vec2 res;
      uniform float t, velo;
      out vec4 o;
      float h2(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
      }
      vec3 aces(vec3 x) {
        return clamp(x * (2.51 * x + .03) / (x * (2.43 * x + .59) + .14), 0., 1.);
      }
      void main() {
        vec2 u = gl_FragCoord.xy / res, c = u - .5;
        vec2 k = c * dot(c, c) * .006;
        vec3 x = vec3(texture(s, u + k).r, texture(s, u).g, texture(s, u - k).b) +
                 texture(b, u).rgb * vec3(.42, .47, .58);
        x *= 1. - .55 * smoothstep(.35, .95, length(c * vec2(1., .9)));
        x = aces(x * 1.12);
        x = pow(x, vec3(1. / 2.2));
        x += (h2(gl_FragCoord.xy + fract(t) * 61.) - .5) * .028;
        o = vec4(x * velo, 1);
      }`,
  );

  // ---------- memoria de vídeo ----------
  const vacio = guarda('VertexArray', gl.createVertexArray());
  const bComun = guarda('Buffer', gl.createBuffer()),
    comun = F(40);
  gl.bindBuffer(gl.UNIFORM_BUFFER, bComun);
  gl.bufferData(gl.UNIFORM_BUFFER, comun.byteLength, gl.DYNAMIC_DRAW);
  gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, bComun);
  const lote = (campos, max) => {
    const a = F(max * campos * 4),
      v = guarda('VertexArray', gl.createVertexArray()),
      b = guarda('Buffer', gl.createBuffer());
    gl.bindVertexArray(v);
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, a.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < campos; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, campos * 16, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindVertexArray(null);
    return { a, v, b, campos, desde: 0 };
  };
  const manda = (l, n) => {
    if (!n) return;
    gl.bindBuffer(gl.ARRAY_BUFFER, l.b);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, l.a, 0, n * l.campos * 4);
  };
  const desde = (l, k) => {
    gl.bindVertexArray(l.v);
    if (l.desde === k) return;
    l.desde = k;
    gl.bindBuffer(gl.ARRAY_BUFFER, l.b);
    for (let i = 0; i < l.campos; i++)
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, l.campos * 16, k * l.campos * 16 + i * 16);
  };
  const lCel = lote(4, MAXC + 1),
    lTubo = lote(7, MAXP),
    lAnillo = lote(2, MAXA),
    lSombra = lote(2, MAXP),
    lHilo = lote(4, MAXP * 6),
    NMOTA = movil ? 46 : 90,
    lMota = lote(2, NMOTA + 4);
  const NCIL = movil ? 520 : 950,
    lCilio = lote(1, NCIL);
  {
    const z = azar(61),
      d = lCilio.a;
    for (let k = 0; k < NCIL; k++) {
      const h = 1 - (2 * (k + 0.5)) / NCIL,
        a = k * 2.39996 + z() * 0.3,
        q = Math.sqrt(1 - h * h);
      d[k * 4] = q * Math.cos(a);
      d[k * 4 + 1] = q * Math.sin(a);
      d[k * 4 + 2] = h;
      d[k * 4 + 3] = z();
    }
    manda(lCilio, NCIL);
  }
  const indices = (nx, ny, vao) => {
    const d = new Uint16Array(nx * ny * 6);
    let o = 0;
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const a = j * (nx + 1) + i,
          b = a + 1,
          c = a + nx + 1,
          e = c + 1;
        d[o++] = a;
        d[o++] = b;
        d[o++] = c;
        d[o++] = b;
        d[o++] = e;
        d[o++] = c;
      }
    const b = guarda('Buffer', gl.createBuffer());
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, b);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return d.length;
  };
  const vSuelo = guarda('VertexArray', gl.createVertexArray()),
    nSuelo = indices(MALLA, MALLA, vSuelo),
    nTubo = indices(LADOS, AROS - 1, lTubo.v),
    nSombra = indices(8, 6, lSombra.v);
  const tCel = guarda('Texture', tex(NC, NC, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT)),
    fCel = guarda('Framebuffer', fbo(tCel));
  if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
    for (const [t, x] of cosas) gl['delete' + t](x);
    return null;
  }
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  const tSitio = guarda('Texture', tex(NC, NC, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT)),
    fSitio = guarda('Framebuffer', fbo(tSitio));
  let tAlt = null,
    altN = 0,
    altV = NaN;
  pega(3, tAzar);
  pega(4, tRuido);
  pega(5, tVol, gl.TEXTURE_3D);
  pega(6, tBulto);
  pega(7, tCel);
  pega(8, tSitio);

  // ---------- tamaño ----------
  let RW = 0,
    RH = 0,
    CW = 1,
    CH = 1,
    hdr = null,
    prof = null,
    niv = [],
    esc = 1,
    aspecto = 1;
  const suelta = () => {
    for (const n of [hdr, ...niv])
      if (n) {
        gl.deleteTexture(n.t);
        gl.deleteFramebuffer(n.f);
      }
    if (prof) gl.deleteRenderbuffer(prof);
    hdr = prof = null;
    niv = [];
  };
  const tam = () => {
    CW = canvas.clientWidth || canvas.width || 1;
    CH = canvas.clientHeight || canvas.height || 1;
    aspecto = CW / CH;
    const tope = movil ? 1.35e6 : 2.6e6; // puntos como mucho
    const d =
        Math.min(window.devicePixelRatio || 1, 2, Math.max(1, Math.sqrt(tope / (CW * CH)))) * esc,
      w = Math.max(2, Math.round(CW * d)),
      h = Math.max(2, Math.round(CH * d));
    if (w === RW && h === RH) return;
    RW = canvas.width = w;
    RH = canvas.height = h;
    suelta();
    const mk = (w, h, z) => {
      w = Math.max(2, w | 0);
      h = Math.max(2, h | 0);
      const t = tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR);
      return { t, f: fbo(t, z), w, h };
    };
    prof = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, prof);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    hdr = mk(w, h, prof);
    let a = w / 2,
      b = h / 2;
    for (let i = 0; i < (movil ? 5 : 6); i++) {
      niv.push(mk(a, b));
      a /= 2;
      b /= 2;
    }
  };

  // ---------- cámara ----------
  const cam = { dist: 3.8, yaw: -1.05, pitch: 0.27 };
  const mira = F(3),
    ojo = F(3),
    g = F(9),
    foco = F(3);
  const marcha = [0, 0],
    antes = [0, 0];
  let miraLista = false,
    dReal = 3.8,
    centroZ = 0;
  const cruceta = () => {
    // columnas: derecha, arriba, hacia atrás
    const cp = Math.cos(cam.pitch),
      sp = Math.sin(cam.pitch),
      cy = Math.cos(cam.yaw),
      sy = Math.sin(cam.yaw);
    g[6] = cp * cy;
    g[7] = cp * sy;
    g[8] = sp;
    g[0] = -sy;
    g[1] = cy;
    g[2] = 0;
    g[3] = -sp * cy;
    g[4] = -sp * sy;
    g[5] = cp;
    const vert = lim((1.05 - aspecto) / 0.55, 0, 1); // 1 en un móvil vertical
    dReal = cam.dist * (1 + 0.62 * vert);
    foco[1] = 2 / FOV;
    foco[0] = foco[1] / aspecto;
    foco[2] = 0.13 + 0.07 * vert + (cam.sube || 0);
    for (let i = 0; i < 3; i++) ojo[i] = mira[i] + g[6 + i] * dReal;
  };
  const rayo = (x, y) => {
    const u = ((x / CW) * 2 - 1) / foco[0],
      v = (1 - (y / CH) * 2 - foco[2]) / foco[1],
      d = [g[0] * u + g[3] * v - g[6], g[1] * u + g[4] * v - g[7], g[2] * u + g[5] * v - g[8]],
      l = Math.hypot(d[0], d[1], d[2]);
    return { o: [ojo[0], ojo[1], ojo[2]], d: [d[0] / l, d[1] / l, d[2] / l] };
  };
  const proyecta = (p) => {
    const x = p[0] - ojo[0],
      y = p[1] - ojo[1],
      z = p[2] - ojo[2],
      a = x * g[0] + y * g[1] + z * g[2],
      b = x * g[3] + y * g[4] + z * g[5],
      w = -(x * g[6] + y * g[7] + z * g[8]);
    return [
      (((a * foco[0]) / w) * 0.5 + 0.5) * CW,
      (0.5 - ((b * foco[1]) / w + foco[2]) * 0.5) * CH,
      w,
    ];
  };

  // ---------- estado propio ----------
  const ux = F(MAXP),
    uy = F(MAXP),
    uz = F(MAXP),
    vx = F(MAXP),
    vy = F(MAXP),
    vz = F(MAXP),
    Js = F(MAXP * 3),
    Je = F(MAXP * 3),
    pv = F(MAXP * 3),
    nx = F(MAXP * 3),
    ll = F(MAXP),
    r0 = F(MAXP),
    r1 = F(MAXP),
    r2 = F(MAXP),
    un = F(MAXP);
  const hijo = new Int16Array(MAXP),
    punta = new Int16Array(MAXP),
    hasta = F(MAXP),
    raiz = new Int16Array(MAXP),
    grupo = new Uint8Array(MAXP),
    padreA = new Int16Array(MAXP).fill(-9);
  const padreV = new Int16Array(MAXP).fill(-1),
    apego = F(MAXP),
    herA = F(MAXP),
    herB = F(MAXP),
    cura = F(MAXP),
    tenA = F(MAXP),
    tenB = F(MAXP),
    mente = F(MAXP * 24),
    pul = F(MAXP * 4).fill(9),
    orden = new Int16Array(MAXP);
  const val = F(4),
    ondas = F(4),
    nucU = F(4),
    cad = F(32),
    herC = F(24),
    herL = F(24),
    herD = F(MAXP * 3),
    jig = F(3),
    jigV = F(3),
    nu = F(3),
    nuV = F(3),
    pup = F(3),
    velA = F(3),
    posA = F(3),
    eje = F(9);
  let sq = 0,
    sqV = 0,
    nacido = false,
    ondaT = 9,
    ondaF = 0;
  const an = {
    x: F(MAXA),
    y: F(MAXA),
    t: F(MAXA).fill(9),
    f: F(MAXA),
    b: F(MAXA),
    n: new Uint8Array(MAXA),
    k: 0,
  };
  const anillo = (x, y, f, b) => {
    const k = an.k;
    an.k = (k + 1) % MAXA;
    an.x[k] = x;
    an.y[k] = y;
    an.t[k] = 0;
    an.f[k] = f;
    an.b[k] = b;
    an.n[k] = 1;
  };
  const go = {
      p: F(MAXG * 3),
      v: F(MAXG * 3),
      t: F(MAXG).fill(99),
      d: F(MAXG).fill(1),
      r: F(MAXG),
      s: F(MAXG),
      b: new Uint8Array(MAXG),
      k: 0,
    },
    zg = azar(4242);
  const motas = (() => {
    const z = azar(808),
      a = F(NMOTA * 6);
    for (let i = 0; i < NMOTA; i++) {
      a[i * 6] = z() * 7;
      a[i * 6 + 1] = z() * 7;
      a[i * 6 + 2] = z() * 2.1;
      a[i * 6 + 3] = 0.0035 + 0.0075 * z() * z();
      a[i * 6 + 4] = z();
      a[i * 6 + 5] = z() * TAU;
    }
    return a;
  })();
  let alt = null,
    altLado = 24;
  const altura = (x, y) => {
    if (!alt) return 0;
    const n = altN,
      u = (x / altLado + 0.5) * n,
      v = (y / altLado + 0.5) * n,
      i = Math.floor(u),
      j = Math.floor(v),
      a = u - i,
      b = v - j,
      m = n - 1,
      H = (p, q) => alt[(q & m) * n + (p & m)];
    return (
      (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) +
      (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b
    );
  };

  // ---------- células: se calculan aquí, se ordenan de lejos a cerca y se mandan de una vez
  // ----------
  const tmp = F((MAXC + 1) * 16),
    llave = new Uint16Array(MAXC),
    cuentas = new Uint32Array(12290),
    corte = [0, 0, 0, 0];
  let nc = 0;
  const mete = (gr, x, y, z, r, n0, n1, n2, sem, tono, act, bri, alfa, a, b, c, h) => {
    if (nc >= MAXC || alfa < 0.01 || r <= 0) return;
    const o = nc * 16,
      w = (ojo[0] - x) * g[6] + (ojo[1] - y) * g[7] + (ojo[2] - z) * g[8];
    tmp[o] = x;
    tmp[o + 1] = y;
    tmp[o + 2] = z;
    tmp[o + 3] = r;
    tmp[o + 4] = n0;
    tmp[o + 5] = n1;
    tmp[o + 6] = n2;
    tmp[o + 7] = sem;
    tmp[o + 8] = tono;
    tmp[o + 9] = act;
    tmp[o + 10] = bri;
    tmp[o + 11] = alfa;
    tmp[o + 12] = a;
    tmp[o + 13] = b;
    tmp[o + 14] = c;
    tmp[o + 15] = h;
    llave[nc++] = (gr * 4096 + 4095 - lim((w - dReal + 2.5) * 819, 0, 4095)) | 0;
  };
  const ordena = () => {
    cuentas.fill(0);
    for (let i = 0; i < nc; i++) cuentas[llave[i] + 1]++;
    for (let k = 0; k < 12288; k++) cuentas[k + 1] += cuentas[k];
    corte[1] = cuentas[4096];
    corte[2] = cuentas[8192];
    corte[3] = nc;
    const d = lCel.a;
    for (let i = 0; i < nc; i++) {
      let o = cuentas[llave[i]]++ * 16,
        q = i * 16;
      for (let k = 0; k < 16; k++) d[o + k] = tmp[q + k];
    }
  };
  // punto de la curva de la pieza i a s metros de su arranque: centro, tangente y dos direcciones
  // de lado
  let px = 0,
    py = 0,
    pz = 0,
    tx = 0,
    ty = 0,
    tz = 0,
    ax = 0,
    ay = 0,
    az = 0,
    bx = 0,
    by = 0,
    bz = 0;
  const curva = (i, s) => {
    const k = 3 * i,
      l = ll[i],
      d = Math.min(0.128, l * 0.45),
      U = ux[i],
      V = uy[i],
      W = uz[i];
    if (s < d) {
      const t = 0.5 + (0.5 * s) / d,
        m = 1 - t,
        a = t < 0 ? s : -d * m * m,
        b = t < 0 ? 0 : d * t * t,
        e = t < 0 ? 1 : m,
        f = t < 0 ? 0 : t;
      px = Js[k] + a * pv[k] + b * U;
      py = Js[k + 1] + a * pv[k + 1] + b * V;
      pz = Js[k + 2] + a * pv[k + 2] + b * W;
      tx = e * pv[k] + f * U;
      ty = e * pv[k + 1] + f * V;
      tz = e * pv[k + 2] + f * W;
    } else if (s > l - d) {
      const t = (0.5 * (s - l + d)) / d,
        m = 1 - t,
        a = -d * m * m,
        b = d * t * t;
      px = Je[k] + a * U + b * nx[k];
      py = Je[k + 1] + a * V + b * nx[k + 1];
      pz = Je[k + 2] + a * W + b * nx[k + 2];
      tx = m * U + t * nx[k];
      ty = m * V + t * nx[k + 1];
      tz = m * W + t * nx[k + 2];
    } else {
      px = Js[k] + U * s;
      py = Js[k + 1] + V * s;
      pz = Js[k + 2] + W * s;
      tx = U;
      ty = V;
      tz = W;
    }
    let m = 1 / (Math.hypot(tx, ty, tz) || 1);
    tx *= m;
    ty *= m;
    tz *= m;
    const q = vx[i] * tx + vy[i] * ty + vz[i] * tz;
    ax = vx[i] - tx * q;
    ay = vy[i] - ty * q;
    az = vz[i] - tz * q;
    m = 1 / (Math.hypot(ax, ay, az) || 1);
    ax *= m;
    ay *= m;
    az *= m;
    bx = ty * az - tz * ay;
    by = tz * ax - tx * az;
    bz = tx * ay - ty * ax;
  };
  const grosor = (i, tipo, s) => {
    const l = ll[i],
      f = lim(s / l, 0, 1);
    let R =
      f < 0.5
        ? r0[i] + (r1[i] - r0[i]) * suave(0, 0.5, f)
        : r1[i] + (r2[i] - r1[i]) * suave(0.5, 1, f);
    if (tipo === 3) R *= 1 - 0.26 * suave(0.05, 0.62, f) + 0.46 * suave(0.7, 0.97, f);
    R += un[i] * Math.exp(-Math.max(s, -0.02) / 0.04);
    if (tenA[i] > 0.01) R *= 1 - 0.62 * tenA[i] * Math.exp((-s * s) / 0.0032);
    if (tenB[i] > 0.01) R *= 1 - 0.62 * tenB[i] * Math.exp((-(l - s) * (l - s)) / 0.0032);
    return R;
  };
  const radioC = (x, y, z, R) => {
    let r = 1 + x * jig[0] + y * jig[1] + z * jig[2] + sq * (z * z - 0.33);
    for (let i = 0; i < 8; i++)
      if (cad[4 * i + 3])
        r +=
          cad[4 * i + 3] *
          Math.exp(8.5 * (x * cad[4 * i] + y * cad[4 * i + 1] + z * cad[4 * i + 2] - 1));
    return r * R;
  };
  const arde = (c, s) => lim((c - 0.32 - 1.15 * s) * 1.6, 0, 1.25);
  const golpe = (p, d) => {
    const o = p * 4;
    let s = 0;
    for (let k = 0; k < 4; k += 2) {
      const t = pul[o + k];
      if (t < 1.2) {
        const x = (d - t * 2.3) / 0.085;
        s += pul[o + k + 1] * Math.exp(-x * x) * (1 - t * 0.6);
      }
    }
    return s;
  };

  const prepara = (est, dt) => {
    const n = Math.min(est.n, MAXP),
      t = est.t,
      pos = est.pos,
      q = est.quat,
      sin = Math.sin,
      exp = Math.exp;
    // marcos de cada pieza
    for (let i = 0; i < n; i++) {
      const o = 4 * i,
        x = q[o],
        y = q[o + 1],
        z = q[o + 2],
        w = q[o + 3];
      ux[i] = 1 - 2 * (y * y + z * z);
      uy[i] = 2 * (x * y + z * w);
      uz[i] = 2 * (x * z - y * w);
      vx[i] = 2 * (x * y - z * w);
      vy[i] = 1 - 2 * (x * x + z * z);
      vz[i] = 2 * (y * z + x * w);
      hijo[i] = -1;
    }
    let nucleo = 0;
    for (let i = 0; i < n; i++) {
      if (est.tipo[i] === 0) nucleo = i;
      else if (est.padre[i] >= 0 && est.tipo[est.padre[i]] > 0) hijo[est.padre[i]] = i;
    }
    const X = pos[3 * nucleo],
      Y = pos[3 * nucleo + 1],
      Z = pos[3 * nucleo + 2],
      R = est.radio[nucleo] || 0.24,
      esc0 = R / 0.24;
    // sucesos: piezas que se sueltan o vuelven
    for (let i = 0; i < n; i++) {
      const p = est.padre[i];
      if (padreA[i] !== -9 && est.tipo[i] > 0) {
        if (padreA[i] >= 0 && p < 0) {
          herA[i] = 1;
          padreV[i] = padreA[i];
          const a = padreA[i];
          if (est.tipo[a] > 0) herB[a] = 1;
          else {
            let m = 0;
            for (let k = 1; k < 6; k++) if (herL[4 * k + 3] < herL[4 * m + 3]) m = k;
            const h = 3 * i;
            let a0 = Js[h] - posA[0],
              a1 = Js[h + 1] - posA[1],
              a2 = Js[h + 2] - posA[2],
              v = 1 / (Math.hypot(a0, a1, a2) || 1);
            a0 *= v;
            a1 *= v;
            a2 *= v;
            herL[4 * m] = a0 * eje[0] + a1 * eje[1] + a2 * eje[2];
            herL[4 * m + 1] = a0 * eje[3] + a1 * eje[4] + a2 * eje[5];
            herL[4 * m + 2] = a0 * eje[6] + a1 * eje[7] + a2 * eje[8];
            herL[4 * m + 3] = 1;
            for (let e = 0; e < 3; e++) herD[h + e] = herL[4 * m + e];
          }
        } else if (padreA[i] < 0 && p >= 0) {
          cura[i] = 1;
          herA[i] = 0;
          if (est.tipo[p] > 0) herB[p] = 0;
          else for (let k = 0; k < 6; k++) herL[4 * k + 3] *= 0.3;
          anillo(pos[3 * i], pos[3 * i + 1], 0.9, 0);
        }
      }
      if (padreA[i] === -9) apego[i] = p >= 0 ? 1 : 0;
      padreA[i] = p;
    }
    for (let i = n; i < MAXP; i++) padreA[i] = -9;
    const kA = 1 - exp(-dt / 0.16),
      kH = exp(-dt / 3.2),
      kM = 1 - exp(-dt / 0.09);
    // tensión: la pata que se está agarrando se afina y arde por la articulación que va a ceder
    let presa = -1,
      raizP = -1;
    if (est.dedo && est.dedo.tira > 0) {
      let m = 0.5;
      for (let i = 0; i < n; i++)
        if (est.tipo[i] > 0) {
          const d = Math.hypot(
            pos[3 * i] - est.dedo.x,
            pos[3 * i + 1] - est.dedo.y,
            pos[3 * i + 2] - est.dedo.z,
          );
          if (d < m) {
            m = d;
            presa = i;
          }
        }
      raizP = presa;
      while (raizP >= 0 && est.padre[raizP] >= 0 && est.tipo[est.padre[raizP]] > 0)
        raizP = est.padre[raizP];
    }
    for (let i = 0; i < n; i++) {
      const p = est.padre[i];
      apego[i] += ((p >= 0 ? 1 : 0) - apego[i]) * kA;
      herA[i] = p < 0 ? Math.max(0.1, herA[i] * kH) : herA[i] * 0.8;
      herB[i] *= hijo[i] < 0 ? kH : 0.8;
      cura[i] *= exp(-dt / 0.7);
      let a = 0;
      if (i === raizP && p >= 0) a = est.dedo.tira;
      else if (i === presa && p >= 0) a = est.dedo.tira * 0.35;
      tenA[i] += (a - tenA[i]) * kA;
      for (let k = 0, o = 24 * i; k < 24; k++)
        mente[o + k] += (est.mente[o + k] - mente[o + k]) * kM;
    }
    for (let i = 0; i < n; i++) tenB[i] = hijo[i] >= 0 ? tenA[hijo[i]] : 0;
    // extremos, uniones y radios
    for (let i = 0; i < n; i++) {
      if (est.tipo[i] === 0) continue;
      const k = 3 * i,
        h = est.largo[i] / 2,
        p = est.padre[i];
      for (let e = 0; e < 3; e++) {
        const u = e === 0 ? ux[i] : e === 1 ? uy[i] : uz[i];
        Js[k + e] = pos[k + e] - u * h;
        Je[k + e] = pos[k + e] + u * h;
      }
    }
    for (let i = 0; i < n; i++) {
      const c = hijo[i];
      if (c >= 0)
        for (let e = 0; e < 3; e++) {
          const m = (Je[3 * i + e] + Js[3 * c + e]) / 2;
          Je[3 * i + e] = m;
          Js[3 * c + e] = m;
        }
    }
    const radioV = (i) => est.radio[i] * 0.18 + VIS[est.tipo[i]] * esc0 * 0.82;
    for (let i = 0; i < n; i++) {
      const T = est.tipo[i];
      if (!T) continue;
      const k = 3 * i;
      let a = Je[k] - Js[k],
        b = Je[k + 1] - Js[k + 1],
        c = Je[k + 2] - Js[k + 2],
        l = Math.hypot(a, b, c) || 1e-3;
      ll[i] = l;
      ux[i] = a / l;
      uy[i] = b / l;
      uz[i] = c / l;
    }
    for (let i = 0; i < n; i++) {
      const T = est.tipo[i];
      if (!T) continue;
      const k = 3 * i,
        p = est.padre[i],
        c = hijo[i],
        R1 = radioV(i);
      let P0 = ux[i],
        P1 = uy[i],
        P2 = uz[i];
      if (p >= 0 && est.tipo[p] === 0) {
        P0 = Js[k] - X;
        P1 = Js[k + 1] - Y;
        P2 = Js[k + 2] - Z;
        const l = 1 / (Math.hypot(P0, P1, P2) || 1);
        P0 *= l;
        P1 *= l;
        P2 *= l;
      } else if (p >= 0) {
        P0 = ux[p];
        P1 = uy[p];
        P2 = uz[p];
      }
      pv[k] = P0;
      pv[k + 1] = P1;
      pv[k + 2] = P2;
      if (c >= 0) {
        nx[k] = ux[c];
        nx[k + 1] = uy[c];
        nx[k + 2] = uz[c];
      } else {
        nx[k] = ux[i];
        nx[k + 1] = uy[i];
        nx[k + 2] = uz[i];
      }
      r0[i] = p >= 0 && est.tipo[p] > 0 ? (R1 + radioV(p)) / 2 : T === 1 ? R1 : R1 * 1.02;
      r1[i] = R1 * (T === 3 ? 1 : T === 1 ? 1.1 : 1.12);
      r2[i] = c >= 0 ? (R1 + radioV(c)) / 2 : T === 3 ? R1 : R1 * 0.92;
      un[i] =
        T === 1 || (p >= 0 && est.tipo[p] === 0) ? 0.05 * esc0 * apego[i] * (p >= 0 ? 1 : 0) : 0;
      // a qué punta lleva y a qué distancia queda
      let e = i,
        d = 0;
      while (hijo[e] >= 0) {
        e = hijo[e];
        d += ll[e];
      }
      punta[i] = e;
      hasta[i] = d;
      e = i;
      while (est.padre[e] >= 0 && est.tipo[est.padre[e]] > 0) e = est.padre[e];
      raiz[i] = e;
      const w =
          (ojo[0] - pos[k]) * g[6] + (ojo[1] - pos[k + 1]) * g[7] + (ojo[2] - pos[k + 2]) * g[8],
        wc = (ojo[0] - X) * g[6] + (ojo[1] - Y) * g[7] + (ojo[2] - Z) * g[8];
      grupo[i] = w > wc ? 0 : 2;
    }
    // pisadas: anillo en el suelo y aviso que sube por la pata
    for (let i = 0; i < MAXP * 4; i += 2) pul[i] += dt;
    const voz = est.voz,
      mudo = 1 - voz;
    if (est.saludo)
      for (let i = 0; i < n; i++)
        if (est.tipo[i] > 0 && hijo[i] < 0) {
          pul[i * 4] = 0;
          pul[i * 4 + 1] = 1.9;
          pul[i * 4 + 2] = -0.16;
          pul[i * 4 + 3] = 1.2;
        }
    for (const p of est.pisadas) {
      anillo(p.x, p.y, 0.35 + 0.65 * p.f, 0);
      let m = 0.3,
        e = -1;
      for (let i = 0; i < n; i++)
        if (est.tipo[i] > 0 && hijo[i] < 0) {
          const d = Math.hypot(Je[3 * i] - p.x, Je[3 * i + 1] - p.y);
          if (d < m) {
            m = d;
            e = i;
          }
        }
      if (e >= 0) {
        const o = e * 4;
        pul[o + 2] = pul[o];
        pul[o + 3] = pul[o + 1];
        pul[o] = 0;
        pul[o + 1] = 0.4 + 0.6 * p.f;
      }
    }
    // desgarros: salpicadura de células que arden y se enfrían
    for (const r of est.roturas) {
      anillo(r.x, r.y, 1.5, 1);
      ondaT = 0;
      ondaF = 1.2;
      const N = movil ? 54 : 92;
      for (let k = 0; k < N; k++) {
        const i = go.k;
        go.k = (i + 1) % MAXG;
        const a = zg() * TAU,
          h = zg() * 2 - 1,
          s = Math.sqrt(1 - h * h),
          v = 0.35 + 1.9 * zg() * zg(),
          d = 0.5 + 1.4 * zg();
        go.p[3 * i] = r.x + (zg() - 0.5) * 0.07;
        go.p[3 * i + 1] = r.y + (zg() - 0.5) * 0.07;
        go.p[3 * i + 2] = r.z + (zg() - 0.5) * 0.07;
        go.v[3 * i] = r.nx * d + s * Math.cos(a) * v;
        go.v[3 * i + 1] = r.ny * d + s * Math.sin(a) * v;
        go.v[3 * i + 2] = r.nz * d + h * v + 0.9;
        go.t[i] = -zg() * 0.05;
        go.d[i] = 1.1 + 1.9 * zg();
        go.r[i] = (0.006 + 0.021 * zg() * zg()) * esc0;
        go.s[i] = zg();
        go.b[i] = 0;
      }
    }

    // --- el centro: gelatina con inercia, núcleo que se inclina hacia la luz ---
    for (let e = 0; e < 3; e++) {
      eje[e] = e === 0 ? ux[nucleo] : e === 1 ? uy[nucleo] : uz[nucleo];
      eje[3 + e] = e === 0 ? vx[nucleo] : e === 1 ? vy[nucleo] : vz[nucleo];
    }
    eje[6] = eje[1] * eje[5] - eje[2] * eje[4];
    eje[7] = eje[2] * eje[3] - eje[0] * eje[5];
    eje[8] = eje[0] * eje[4] - eje[1] * eje[3];
    if (!nacido) {
      posA[0] = X;
      posA[1] = Y;
      posA[2] = Z;
    }
    let lx = est.luz[0] - X,
      ly = est.luz[1] - Y,
      lz = est.luz[2] - Z,
      l = 1 / (Math.hypot(lx, ly, lz) || 1);
    lx = lx * l * 0.86 + g[6] * 0.52;
    ly = ly * l * 0.86 + g[7] * 0.52;
    lz = lz * l * 0.86 + g[8] * 0.52 + 0.56;
    l = 1 / (Math.hypot(lx, ly, lz) || 1);
    lx *= l;
    ly *= l;
    lz *= l;
    {
      const h = Math.max(dt, 1e-3),
        k = Math.min(dt, 0.05);
      for (let e = 0; e < 3; e++) {
        const P = e === 0 ? X : e === 1 ? Y : Z,
          v = (P - posA[e]) / h,
          a = lim((v - velA[e]) / h, -14, 14);
        velA[e] += (v - velA[e]) * (1 - exp(-dt / 0.05));
        posA[e] = P;
        const o = (e === 0 ? lx : e === 1 ? ly : lz) * R * 0.4;
        nuV[e] += ((o - nu[e]) * 150 - nuV[e] * 15 - a * 0.55) * k;
        nu[e] += nuV[e] * k;
        jigV[e] += (-jig[e] * 190 - jigV[e] * 12 - a * 1.1) * k;
        jig[e] = lim(jig[e] + jigV[e] * k, -0.09, 0.09);
        if (e === 2) {
          sqV += (-sq * 210 - sqV * 11 - a * 1.6) * k;
          sq = lim(sq + sqV * k, -0.13, 0.13);
        }
      }
      let m = Math.hypot(nu[0], nu[1], nu[2]);
      if (m > R * 0.52) for (let e = 0; e < 3; e++) nu[e] *= (R * 0.52) / m;
    }
    const RN = R * 0.345;
    pup[0] = nu[0] + lx * RN * 0.52;
    pup[1] = nu[1] + ly * RN * 0.52;
    pup[2] = nu[2] + lz * RN * 0.52;
    cad.fill(0);
    let kc = 0;
    for (let i = 0; i < n && kc < 8; i++)
      if (est.tipo[i] > 0 && est.padre[i] === nucleo) {
        const k = 3 * i,
          o = 4 * kc++;
        cad[o] = pv[k];
        cad[o + 1] = pv[k + 1];
        cad[o + 2] = pv[k + 2];
        cad[o + 3] = 0.095 * apego[i] * (1 - 0.3 * tenA[i]) + 0.1 * tenA[i];
      }
    for (let k = 0; k < 6; k++) {
      const o = 4 * k;
      herL[o + 3] *= kH;
      const a = herL[o],
        b = herL[o + 1],
        c = herL[o + 2];
      for (let e = 0; e < 3; e++) herC[o + e] = eje[e] * a + eje[3 + e] * b + eje[6 + e] * c;
      herC[o + 3] = herL[o + 3] < 0.01 ? 0 : herL[o + 3];
    }
    // aviso que llega al centro
    let llega = 0;
    for (let i = 0; i < n; i++)
      if (est.tipo[i] > 0 && hijo[i] < 0 && est.padre[raiz[i]] >= 0)
        for (let k = 0; k < 4; k += 2) {
          const x = (pul[i * 4 + k] - 0.42) / 0.1;
          llega += pul[i * 4 + k + 1] * exp(-x * x);
        }
    ondaT += dt;
    const sueloC = altura(X, Y);

    // --- células de las patas ---
    nc = 0;
    const LX = -0.4194,
      LY = 0.699,
      LZ = 0.5779,
      DX = g[0] * LX + g[3] * LY + g[6] * LZ,
      DY = g[1] * LX + g[4] * LY + g[7] * LZ,
      DZ = g[2] * LX + g[5] * LY + g[8] * LZ;
    for (let i = 0; i < n; i++) {
      const T = est.tipo[i];
      if (!T) continue;
      const paq = PAQ[T],
        viv = lim(est.vivo[i], 0, 1);
      if (viv < 0.02) continue;
      const cam_ = est.cambio[i],
        gr = grupo[i],
        l = ll[i],
        Rv = radioV(i),
        pun = punta[i],
        has = hasta[i],
        m0 = 24 * i,
        suelta_ = est.padre[i] < 0,
        libre = hijo[i] < 0,
        cu = cura[i];
      for (let c = 0; c < paq.length; c++) {
        const k = paq[c];
        let f = k.f,
          fun = 1;
        if (k.clase === 2) {
          f = (k.f + t * 0.09 * k.vel) % 1;
          fun = Math.min(1, f * 9, (1 - f) * 9);
        }
        let s = f * l;
        if (libre && k.clase < 2) s = f * (l + r2[i] * (T === 3 ? 0.95 : 0.35));
        curva(i, s);
        const Rg = grosor(i, T, Math.min(s, l)),
          lat = k.clase === 2 ? 1 : 1 + 0.035 * sin(t * 2.1 + f * 7 + k.sem * 6);
        let d = k.d * Rg * viv,
          r = k.r * Rv * lat * viv;
        if (s > l && T === 3) {
          const x = (s - l) / (r2[i] * 1.35);
          d *= Math.sqrt(Math.max(0, 1 - x * x));
        }
        const M = Math.max(0.25, Rg / (Rv * 1.05));
        if (k.clase < 2 && M < 1) r *= M;
        if (r + d > Rg * 1.02 && k.clase < 2) d = Math.max(0, Rg * 1.02 - r);
        const N0 = k.cy * ax + k.cz * bx,
          N1 = k.cy * ay + k.cz * by,
          N2 = k.cy * az + k.cz * bz,
          x = px + N0 * d,
          y = py + N1 * d,
          z = pz + N2 * d,
          v = mente[m0 + k.canal];
        const go_ = golpe(pun, has + l - s),
          ten = Math.max(
            tenA[i] * exp((-s * s) / 0.012),
            tenB[i] * exp((-(l - s) * (l - s)) / 0.012),
          ),
          her =
            (suelta_ ? herA[i] * exp(-s / 0.055) : 0) +
            (libre && T < 3 ? herB[i] * exp(-(l - s) / 0.05) : 0);
        const hz = altura(x, y),
          sub = lim((z - hz) / (0.52 * esc0), 0, 1.15),
          arr = 0.5 + 0.5 * N2,
          act =
            arde(cam_, k.sem) +
            ten * (0.35 + 0.8 * k.sem) +
            her * (0.35 + 0.9 * k.sem) +
            cu * Math.max(0, k.sem - 0.35) * 1.1 * exp(-s / 0.16) +
            mudo *
              (0.3 + 0.75 * k.sem) *
              (exp((-s * s) / 0.0016) + (libre ? 0 : exp((-(l - s) * (l - s)) / 0.0016)));
        const tono =
            0.06 +
            0.24 * arr +
            0.28 * sub +
            0.28 * v +
            0.2 * go_ +
            (k.clase === 1 ? 0.08 : 0) +
            cu * 0.3,
          bri =
            (k.clase === 2 ? 1.5 : 0.78 + 0.4 * v) *
            (0.46 + 0.5 * arr) *
            (0.62 + 0.52 * sub) *
            (1 + 0.25 * go_ + 0.8 * cu) *
            (0.66 + 0.34 * voz);
        mete(
          gr,
          x,
          y,
          z,
          r,
          k.n0 * ax + k.n1 * bx + k.n2 * tx,
          k.n0 * ay + k.n1 * by + k.n2 * ty,
          k.n0 * az + k.n1 * bz + k.n2 * tz,
          k.sem,
          tono,
          act,
          bri,
          viv * fun,
          N0,
          N1,
          N2,
          suelta_ ? hz : sueloC,
        );
      }
      // collar de la cadera
      if (est.padre[i] === nucleo && apego[i] > 0.05) {
        const k3 = 3 * i,
          a0 = pv[k3],
          a1 = pv[k3 + 1],
          a2 = pv[k3 + 2];
        let e0 = -a1,
          e1 = a0,
          m = Math.hypot(e0, e1);
        if (m < 1e-3) {
          e0 = 1;
          e1 = 0;
          m = 1;
        }
        e0 /= m;
        e1 /= m;
        const f0 = -a2 * e1,
          f1 = a2 * e0,
          f2 = a0 * e1 - a1 * e0,
          ap = apego[i] * viv;
        for (let c = 0; c < COLLAR.length; c++) {
          const k = COLLAR[c],
            w = k.d * (1 + 0.25 * tenA[i]),
            C = Math.cos(k.a) * w,
            S = sin(k.a) * w;
          let x = a0 + C * e0 + S * f0,
            y = a1 + C * e1 + S * f1,
            z = a2 + S * f2,
            m = 1 / Math.hypot(x, y, z);
          x *= m;
          y *= m;
          z *= m;
          const rr = radioC(x, y, z, R) - k.r * esc0 * 0.35,
            v = mente[m0 + k.canal],
            go_ = golpe(pun, has + l + 0.03),
            P = X + x * rr,
            Q = Y + y * rr,
            W = Z + z * rr,
            w2 = x * g[6] + y * g[7] + z * g[8];
          mete(
            w2 < -0.12 ? 0 : 2,
            P,
            Q,
            W,
            k.r * esc0 * ap,
            k.n0,
            k.n1,
            k.n2,
            k.sem,
            0.3 + 0.24 * z + 0.28 * v + 0.34 * go_,
            arde(cam_, k.sem) + tenA[i] * (0.3 + 0.8 * k.sem) + cu * k.sem,
            (0.78 + 0.3 * v) * (0.75 + 0.3 * z) * (1 + go_),
            ap,
            x,
            y,
            z,
            sueloC,
          );
        }
      }
    }
    // --- orgánulos del centro ---
    {
      const m0 = 24 * nucleo,
        viv = lim(est.vivo[nucleo], 0, 1),
        cam_ = est.cambio[nucleo];
      for (let c = 0; c < ORG.length; c++) {
        const k = ORG[c],
          an_ = t * k.vel * (1.25 - Math.abs(k.z)),
          C = Math.cos(an_),
          S = sin(an_);
        let x = k.x * C - k.y * S,
          y = k.x * S + k.y * C,
          z = k.z + 0.05 * sin(t * 0.5 * k.vel * 4 + k.f);
        let P = (eje[0] * x + eje[3] * y + eje[6] * z) * R + jig[0] * R * 0.6,
          Q = (eje[1] * x + eje[4] * y + eje[7] * z) * R + jig[1] * R * 0.6,
          W = (eje[2] * x + eje[5] * y + eje[8] * z) * R + jig[2] * R * 0.6;
        const r = k.r * R * (1 + (k.clase ? 0 : 0.1 * mente[m0 + k.canal]));
        // el núcleo los aparta al moverse
        const a = P - nu[0],
          b = Q - nu[1],
          d = W - nu[2],
          e = Math.hypot(a, b, d) || 1e-4,
          mi = RN * 1.03 + r;
        if (e < mi) {
          const u = mi / e;
          P = nu[0] + a * u;
          Q = nu[1] + b * u;
          W = nu[2] + d * u;
        }
        let q_ = Math.hypot(P, Q, W);
        const mx = R * 0.95 - r;
        if (q_ > mx) {
          const u = mx / q_;
          P *= u;
          Q *= u;
          W *= u;
          q_ = mx;
        }
        // velo del citoplasma: cuanto más hondo, más apagado; detrás del núcleo no se ve
        const h = P * g[6] + Q * g[7] + W * g[8],
          p2 = q_ * q_ - h * h,
          sal = Math.sqrt(Math.max(0, R * R - p2)),
          hon = (sal - h) / R,
          dx = (P - nu[0]) * g[0] + (Q - nu[1]) * g[1],
          dy = (P - nu[0]) * g[3] + (Q - nu[1]) * g[4] + (W - nu[2]) * g[5],
          hn = nu[0] * g[6] + nu[1] * g[7] + nu[2] * g[8],
          tap = h < hn ? suave(RN * 0.75, RN * 1.05, Math.hypot(dx, dy)) : 1;
        const v = mente[m0 + k.canal],
          velo = exp(-hon * (k.clase ? 0.75 : 0.62)) * tap,
          n = 1 / (q_ || 1);
        mete(
          1,
          X + P,
          Y + Q,
          Z + W,
          r * viv,
          0.22 * sin(k.f * 3),
          0.22 * Math.cos(k.f * 5),
          0.2 * sin(k.f * 7),
          k.sem,
          k.clase ? 0.85 : 0.46 + 0.34 * v + 0.2 * llega,
          arde(cam_, k.sem),
          (k.clase ? 1.5 : 0.95 + 0.4 * v) * velo * (1 + 0.4 * llega),
          viv * (0.25 + 0.75 * velo),
          P * n * 0.5,
          Q * n * 0.5,
          W * n * 0.5,
          sueloC,
        );
      }
    }
    // --- gotas del desgarro ---
    for (let i = 0; i < MAXG; i++) {
      if (go.t[i] >= go.d[i]) continue;
      go.t[i] += dt;
      const k = 3 * i,
        a = Math.max(0, go.t[i]);
      if (go.t[i] > 0) {
        const f = exp(-dt * 1.3);
        go.v[k] *= f;
        go.v[k + 1] *= f;
        go.v[k + 2] = go.v[k + 2] * f - 5.2 * dt;
        for (let e = 0; e < 3; e++) go.p[k + e] += go.v[k + e] * dt;
        const h = altura(go.p[k], go.p[k + 1]) + go.r[i];
        if (go.p[k + 2] < h) {
          go.p[k + 2] = h;
          if (!go.b[i] && go.v[k + 2] < -0.5) {
            go.b[i] = 1;
            if (go.s[i] > 0.55) anillo(go.p[k], go.p[k + 1], 0.22, 0.55);
          }
          go.v[k + 2] *= -0.32;
          go.v[k] *= 0.7;
          go.v[k + 1] *= 0.7;
        }
      }
      const x = go.p[k],
        y = go.p[k + 1],
        z = go.p[k + 2],
        q = a / go.d[i],
        w = (ojo[0] - x) * g[6] + (ojo[1] - y) * g[7] + (ojo[2] - z) * g[8],
        wc = (ojo[0] - X) * g[6] + (ojo[1] - Y) * g[7] + (ojo[2] - Z) * g[8];
      mete(
        w > wc ? 0 : 2,
        x,
        y,
        z,
        go.r[i] * (1 - q * q * q),
        0.2 * sin(a * 5 + i),
        0.2 * Math.cos(a * 4 + i),
        0.1,
        go.s[i],
        0.62,
        1.5 * exp(-a * 1.5),
        0.9,
        1 - suave(0.75, 1, q),
        0,
        0,
        0.5,
        altura(x, y),
      );
    }
    // la luz que sigue: una célula diminuta y muy encendida
    {
      const x = est.luz[0],
        y = est.luz[1],
        z = est.luz[2],
        w = (ojo[0] - x) * g[6] + (ojo[1] - y) * g[7] + (ojo[2] - z) * g[8],
        wc = (ojo[0] - X) * g[6] + (ojo[1] - Y) * g[7] + (ojo[2] - Z) * g[8];
      mete(w > wc ? 0 : 2, x, y, z, 0.013, 0, 0, 0, 0.4, 1.15, 0, 5, 1, 0, 0, 0.9, altura(x, y));
    }
    ordena();
    // copia barata del centro, solo para su reflejo
    {
      const o = nc * 16,
        d = lCel.a;
      d[o] = X;
      d[o + 1] = Y;
      d[o + 2] = Z;
      d[o + 3] = R;
      d[o + 4] = nu[0] / R;
      d[o + 5] = nu[1] / R;
      d[o + 6] = nu[2] / R;
      d[o + 7] = 0.5;
      d[o + 8] = 0.55;
      d[o + 9] = 0;
      d[o + 10] = 1.5;
      d[o + 11] = est.vivo[nucleo];
      d[o + 12] = 0;
      d[o + 13] = 0;
      d[o + 14] = 0;
      d[o + 15] = sueloC;
    }

    // --- membranas, sombras e hilos ---
    let nt = 0;
    for (let gr = 0; gr < 3; gr += 2) {
      for (let i = 0; i < n; i++) {
        if (!est.tipo[i] || grupo[i] !== gr || est.vivo[i] < 0.02) continue;
        const o = nt++ * 28,
          k = 3 * i,
          d = lTubo.a,
          p = est.padre[i];
        let v = 0;
        for (let c = 0; c < 24; c++) v += mente[24 * i + c];
        v /= 24;
        const go_ = golpe(punta[i], hasta[i] + ll[i] * 0.5);
        d[o] = Js[k];
        d[o + 1] = Js[k + 1];
        d[o + 2] = Js[k + 2];
        d[o + 3] = est.tipo[i];
        d[o + 4] = Je[k];
        d[o + 5] = Je[k + 1];
        d[o + 6] = Je[k + 2];
        d[o + 7] = lim(est.vivo[i], 0, 1);
        d[o + 8] = pv[k];
        d[o + 9] = pv[k + 1];
        d[o + 10] = pv[k + 2];
        d[o + 11] = v + cura[i] * 0.6;
        d[o + 12] = nx[k];
        d[o + 13] = nx[k + 1];
        d[o + 14] = nx[k + 2];
        d[o + 15] = lim(est.cambio[i] - 0.7, 0, 0.6) * 0.6 + cura[i] * 0.3;
        d[o + 16] = vx[i];
        d[o + 17] = vy[i];
        d[o + 18] = vz[i];
        d[o + 19] = 0.62 + 0.12 * go_ + cura[i] * 0.6;
        d[o + 20] = r0[i];
        d[o + 21] = r1[i];
        d[o + 22] = r2[i];
        d[o + 23] = p < 0 ? 0 : est.tipo[p] === 0 ? 2 : 1;
        d[o + 24] = Math.max(tenA[i], p < 0 ? herA[i] * 0.55 : 0);
        d[o + 25] = Math.max(tenB[i], hijo[i] < 0 ? herB[i] * 0.5 : 0);
        d[o + 26] = un[i];
        d[o + 27] = hijo[i] < 0 ? 1 : 0;
      }
      if (gr === 0) nLejos = nt;
    }
    nTubos = nt;
    let ns = 0;
    for (let i = 0; i < n; i++) {
      const o = ns++ * 8,
        d = lSombra.a,
        k = 3 * i,
        T = est.tipo[i];
      if (!T) {
        d[o] = X;
        d[o + 1] = Y;
        d[o + 2] = Math.max(0, Z - R - sueloC);
        d[o + 3] = R * 0.95;
        d[o + 4] = X;
        d[o + 5] = Y;
        d[o + 6] = d[o + 2];
        d[o + 7] = 0.95 * est.vivo[i];
      } else {
        const r = radioV(i);
        d[o] = Js[k];
        d[o + 1] = Js[k + 1];
        d[o + 2] = Math.max(0, Js[k + 2] - r - altura(Js[k], Js[k + 1]));
        d[o + 3] = r;
        d[o + 4] = Je[k];
        d[o + 5] = Je[k + 1];
        d[o + 6] = Math.max(0, Je[k + 2] - r - altura(Je[k], Je[k + 1]));
        d[o + 7] = 0.92 * est.vivo[i];
      }
    }
    nSombras = ns;
    let nh = 0;
    const hd = lHilo.a,
      hilo = (x0, y0, z0, d0, x1, y1, z1, d1, x2, y2, z2, f, p) => {
        const o = nh++ * 16;
        hd[o] = x0;
        hd[o + 1] = y0;
        hd[o + 2] = z0;
        hd[o + 3] = d0;
        hd[o + 4] = x1;
        hd[o + 5] = y1;
        hd[o + 6] = z1;
        hd[o + 7] = d1;
        hd[o + 8] = x2;
        hd[o + 9] = y2;
        hd[o + 10] = z2;
        hd[o + 11] = f < 0 ? f : f * voz * voz;
        const q = p * 4;
        hd[o + 12] = pul[q] * 2.3;
        hd[o + 13] = pul[q] < 1.2 ? pul[q + 1] * (1 - pul[q] * 0.6) : 0;
        hd[o + 14] = pul[q + 2] * 2.3;
        hd[o + 15] = pul[q + 2] < 1.2 ? pul[q + 3] * (1 - pul[q + 2] * 0.6) : 0;
      };
    for (let i = 0; i < n; i++) {
      const T = est.tipo[i];
      if (!T) continue;
      const k = 3 * i,
        c = hijo[i],
        p = est.padre[i],
        l = ll[i],
        h = hasta[i],
        q = punta[i],
        v = lim(est.vivo[i], 0, 1),
        MX = (Js[k] + Je[k]) / 2,
        MY = (Js[k + 1] + Je[k + 1]) / 2,
        MZ = (Js[k + 2] + Je[k + 2]) / 2;
      if (p === nucleo) {
        const a = apego[i] * (1 - 0.6 * tenA[i]) * v,
          m =
            1 / (Math.hypot(pv[k] * R - nu[0], pv[k + 1] * R - nu[1], pv[k + 2] * R - nu[2]) || 1),
          x = X + nu[0] + (pv[k] * R - nu[0]) * m * RN * 0.9,
          y = Y + nu[1] + (pv[k + 1] * R - nu[1]) * m * RN * 0.9,
          z = Z + nu[2] + (pv[k + 2] * R - nu[2]) * m * RN * 0.9;
        hilo(
          x,
          y,
          z,
          h + l + 0.16,
          Js[k],
          Js[k + 1],
          Js[k + 2],
          h + l * 0.5,
          MX,
          MY,
          MZ,
          a * 0.7,
          q,
        );
      } else if (p < 0)
        hilo(
          Js[k],
          Js[k + 1],
          Js[k + 2],
          h + l,
          (Js[k] + MX) / 2,
          (Js[k + 1] + MY) / 2,
          (Js[k + 2] + MZ) / 2,
          h + l * 0.5,
          MX,
          MY,
          MZ,
          v * 0.8,
          q,
        );
      if (c >= 0) {
        const d = 3 * c;
        hilo(
          MX,
          MY,
          MZ,
          h + l * 0.5,
          Je[k],
          Je[k + 1],
          Je[k + 2],
          h - ll[c] * 0.5,
          (Js[d] + Je[d]) / 2,
          (Js[d + 1] + Je[d + 1]) / 2,
          (Js[d + 2] + Je[d + 2]) / 2,
          v,
          q,
        );
      } else
        hilo(
          MX,
          MY,
          MZ,
          h + l * 0.5,
          (MX + Je[k]) / 2,
          (MY + Je[k + 1]) / 2,
          (MZ + Je[k + 2]) / 2,
          0,
          Je[k],
          Je[k + 1],
          Je[k + 2],
          v * 0.9,
          q,
        );
      if (p < 0 && herA[i] > 0.8 && padreV[i] >= 0) {
        const v_ = padreV[i];
        let fu = (herA[i] - 0.8) * 5 * 0.9;
        let a = 0,
          b = 0,
          c_ = 0;
        if (v_ === nucleo) {
          const d = 3 * i;
          a = X + (eje[0] * herD[d] + eje[3] * herD[d + 1] + eje[6] * herD[d + 2]) * R;
          b = Y + (eje[1] * herD[d] + eje[4] * herD[d + 1] + eje[7] * herD[d + 2]) * R;
          c_ = Z + (eje[2] * herD[d] + eje[5] * herD[d + 1] + eje[8] * herD[d + 2]) * R;
        } else {
          a = Je[3 * v_];
          b = Je[3 * v_ + 1];
          c_ = Je[3 * v_ + 2];
        }
        fu *= 1 - suave(0.5, 1.35, Math.hypot(Js[k] - a, Js[k + 1] - b, Js[k + 2] - c_));
        if (fu > 0.02)
          for (let e = 0; e < 4; e++) {
            const o1 = (e - 1.5) * 0.022,
              o2 = Math.cos(e * 2.1) * 0.022;
            hilo(
              a + o1 * uy[i],
              b - o1 * ux[i],
              c_ + o2,
              9,
              (a + Js[k]) / 2 + o1 * 2,
              (b + Js[k + 1]) / 2 + o2 * 2,
              (c_ + Js[k + 2]) / 2 - 0.05 - 0.03 * e,
              9,
              Js[k] + o1 * uy[i] * 0.6,
              Js[k + 1] - o1 * ux[i] * 0.6,
              Js[k + 2] + o2 * 0.6,
              -fu,
              q,
            );
          }
      }
    }
    nHilos = nh;
    // --- motas ---
    let nm = 0;
    {
      const d = lMota.a,
        tt = quieto ? 0 : t;
      for (let i = 0; i < NMOTA; i++) {
        const o = nm++ * 8,
          k = i * 6,
          env = (v, c) => ((((v - c) % 7) + 10.5) % 7) - 3.5 + c;
        d[o] = env(
          motas[k] + 0.05 * tt * (motas[k + 4] - 0.5) + 0.1 * sin(tt * 0.21 + motas[k + 5]),
          mira[0],
        );
        d[o + 1] = env(motas[k + 1] + 0.1 * sin(tt * 0.17 + motas[k + 5] * 2), mira[1]);
        d[o + 2] = centroZ + motas[k + 2] + 0.08 * sin(tt * 0.24 + motas[k + 5] * 3);
        d[o + 3] = motas[k + 3];
        d[o + 4] = 0.12 + 0.3 * motas[k + 4] * motas[k + 4];
        d[o + 5] = motas[k + 4];
        d[o + 7] = 0;
      }
      let o = nm++ * 8;
      d[o] = est.luz[0];
      d[o + 1] = est.luz[1];
      d[o + 2] = est.luz[2];
      d[o + 3] = 0.26;
      d[o + 4] = 1;
      d[o + 5] = 0;
      d[o + 7] = 1;
      o = nm++ * 8;
      for (let e = 0; e < 3; e++)
        d[o + e] = (e === 0 ? X : e === 1 ? Y : Z) + pup[e] + g[6 + e] * R * 1.7;
      d[o + 3] = R * 0.42;
      d[o + 4] = 0.3 * val[0] * lim(est.vivo[nucleo], 0, 1);
      d[o + 5] = 0;
      d[o + 7] = 1;
      if (est.dedo) {
        o = nm++ * 8;
        d[o] = est.dedo.x;
        d[o + 1] = est.dedo.y;
        d[o + 2] = est.dedo.z;
        d[o + 3] = 0.13 - 0.04 * est.dedo.tira;
        d[o + 4] = 0.55 + 0.7 * est.dedo.tira;
        d[o + 5] = lim(est.dedo.tira * 1.3, 0, 1);
        d[o + 7] = 2;
      }
    }
    nMotas = nm;
    // --- anillos vivos ---
    let na = 0;
    for (let k = 0; k < MAXA; k++) {
      if (an.t[k] > 1.7) continue;
      const o = na++ * 8,
        d = lAnillo.a;
      d[o] = an.x[k];
      d[o + 1] = an.y[k];
      d[o + 2] = an.t[k];
      d[o + 3] = an.f[k];
      d[o + 4] = an.n[k];
      d[o + 5] = an.b[k];
      an.n[k] = 0;
      an.t[k] += dt;
    }
    nAnillos = na;
    // datos comunes
    val[0] = (1 + 0.55 * llega + 0.25 * mente[24 * nucleo]) * (0.62 + 0.38 * voz);
    val[1] = sq;
    val[2] = lim(est.cambio[nucleo] - 0.6, 0, 0.8) * 0.7;
    val[3] = lim(est.vivo[nucleo], 0, 1);
    ondas[0] = ondaT < 1.4 ? ondaF * exp(-ondaT * 2.2) : 0;
    ondas[1] = 1 - ondaT * 0.9;
    ondas[2] = 0;
    if (llega > 0.25 && ondaT > 0.6) {
      ondaT = 0.05;
      ondaF = 0.45;
    }
    const c = comun;
    c[0] = ojo[0];
    c[1] = ojo[1];
    c[2] = ojo[2];
    for (let e = 0; e < 3; e++) {
      c[4 + e] = g[e];
      c[8 + e] = g[3 + e];
      c[12 + e] = g[6 + e];
      c[20 + e] = est.luz[e];
      c[24 + e] = mira[e];
    }
    c[16] = foco[0];
    c[17] = foco[1];
    c[18] = foco[2];
    c[23] = 1;
    c[27] = dReal;
    c[28] = RW;
    c[29] = RH;
    c[30] = foco[1] * RH * 0.5;
    c[31] = 3.6 + Math.max(0, dReal - 2.8) * 3.4;
    c[32] = t;
    c[33] = est.suelo.hielo;
    c[35] = est.voz;
    c[34] = quieto ? 0 : (cuadros++ * 0.618034) % 1;
    c[36] = X;
    c[37] = Y;
    c[38] = Z;
    c[39] = R;
    nucU[0] = nu[0];
    nucU[1] = nu[1];
    nucU[2] = nu[2];
    nucU[3] = RN;
    nacido = true;
  };
  let cuadros = 0,
    nTubos = 0,
    nLejos = 0,
    nSombras = 0,
    nHilos = 0,
    nMotas = 0,
    nAnillos = 0;

  // ---------- dibujo ----------
  const cel = (a, b, espejo) => {
    if (b <= a) return;
    gl.useProgram(pCel.p);
    gl.uniform1f(pCel.u.espejo, espejo);
    desde(lCel, a);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, b - a);
  };
  let espZ = 0;
  const tubos = (p, a, b, cara, esp_) => {
    if (b <= a) return;
    gl.enable(gl.CULL_FACE);
    gl.cullFace(cara);
    gl.useProgram(p.p);
    gl.uniform2f(p.u.espejo, esp_ || 0, espZ);
    desde(lTubo, a);
    gl.drawElementsInstanced(gl.TRIANGLES, nTubo, gl.UNSIGNED_SHORT, 0, b - a);
    gl.disable(gl.CULL_FACE);
  };
  const bola = (p, n) => {
    gl.useProgram(p.p);
    gl.uniform4fv(p.u.cad, cad);
    if (p.u.her) gl.uniform4fv(p.u.her, herC);
    if (p.u.nuc) gl.uniform4fv(p.u.nuc, nucU);
    if (p.u.ondas) gl.uniform4fv(p.u.ondas, ondas);
    if (p.u.pup) gl.uniform3fv(p.u.pup, pup);
    gl.uniform3fv(p.u.jig, jig);
    gl.uniformMatrix3fv(p.u.eje, false, eje);
    gl.uniform4fv(p.u.val, val);
    gl.bindVertexArray(n ? lCilio.v : vacio);
    if (n) gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 16, n);
    else gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  const PROF = [gl.DEPTH_ATTACHMENT];
  const pleno = () => {
    gl.bindVertexArray(vacio);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const pieza = (a, b) => {
    // fondo de un grupo de patas: su cara de dentro, que además tapa las que queden detrás
    gl.depthMask(true);
    tubos(pFondoTubo, a, b, gl.FRONT);
    gl.depthMask(false);
  };
  const manada =
    typeof creaManada === 'function'
      ? creaManada({ gl, prog, guarda, COMUN, pega, movil, NC })
      : null;
  const pinta = (est, dt) => {
    dt = lim(dt || 0, 0, 0.1);
    tam();
    if (gl.isContextLost()) return;
    // seguimiento suave
    const cz = altura(est.centro[0], est.centro[1]) * 0.6 + est.centro[2] * 0.4;
    if (!miraLista) {
      mira[0] = est.centro[0];
      mira[1] = est.centro[1];
      mira[2] = cz + 0.12;
      antes[0] = mira[0];
      antes[1] = mira[1];
      miraLista = true;
    }
    const k = 1 - Math.exp(-Math.max(dt, est.real || 0) / 0.26);
    // la cámara adelanta lo que va a andar: así no se le queda atrás al borde del cuadro
    {
      const e = Math.max(dt, est.real || 0);
      if (e > 1e-3 && !quieto) {
        const kv = 1 - Math.exp(-e / 0.45);
        for (let a = 0; a < 2; a++) {
          const v = Math.max(-2.2, Math.min(2.2, (est.centro[a] - antes[a]) / e));
          marcha[a] += (v - marcha[a]) * kv;
        }
      }
      antes[0] = est.centro[0];
      antes[1] = est.centro[1];
    }
    mira[0] += (est.centro[0] + marcha[0] * 0.3 - mira[0]) * k;
    mira[1] += (est.centro[1] + marcha[1] * 0.3 - mira[1]) * k;
    mira[2] += (cz + 0.12 - mira[2]) * (1 - Math.exp(-dt / 0.45));
    centroZ = mira[2] - 0.35;
    cruceta();
    // relieve
    const s = est.suelo;
    if (altN !== s.N) {
      if (tAlt) gl.deleteTexture(tAlt);
      tAlt = tex(s.N, s.N, gl.R32F, gl.RED, gl.FLOAT);
      altN = s.N;
      altV = NaN;
    }
    pega(2, tAlt);
    if (altV !== s.version) {
      altV = s.version;
      alt = s.h;
      altLado = s.lado;
      gl.activeTexture(gl.TEXTURE2);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, s.N, s.N, gl.RED, gl.FLOAT, s.h);
    }
    // la cámara nunca atraviesa una colina
    {
      const h = altura(ojo[0], ojo[1]) + 0.22;
      if (ojo[2] < h) ojo[2] = h;
    }
    prepara(est, dt);
    if (manada) manada.prepara(est.manada, ojo, g, foco, est.centro);
    gl.bindBuffer(gl.UNIFORM_BUFFER, bComun);
    gl.bufferSubData(gl.UNIFORM_BUFFER, 0, comun);
    gl.bindBufferBase(gl.UNIFORM_BUFFER, 0, bComun);
    manda(lCel, nc + 1);
    manda(lTubo, nTubos);
    manda(lSombra, nSombras);
    manda(lHilo, nHilos);
    manda(lMota, nMotas);
    manda(lAnillo, nAnillos);
    // 1. el estado de las células del suelo
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fCel);
    gl.viewport(0, 0, NC, NC);
    gl.blendColor(0, Math.exp(-dt / 3.4), 0, Math.exp(-dt / 0.05));
    gl.blendFuncSeparate(gl.ZERO, gl.CONSTANT_COLOR, gl.ZERO, gl.CONSTANT_ALPHA);
    gl.useProgram(pApaga.p);
    pleno();
    if (nAnillos) {
      gl.blendFunc(gl.ONE, gl.ONE);
      gl.useProgram(pAnillo.p);
      gl.uniform1f(pAnillo.u.lado, s.lado);
      gl.bindVertexArray(lAnillo.v);
      const mx = mira[0] - s.lado * Math.floor(mira[0] / s.lado + 0.5),
        my = mira[1] - s.lado * Math.floor(mira[1] / s.lado + 0.5),
        B = s.lado / 2 - 3.5;
      for (const ox of Math.abs(mx) > B ? [0, -s.lado, s.lado] : [0])
        for (const oy of Math.abs(my) > B ? [0, -s.lado, s.lado] : [0]) {
          gl.uniform2f(pAnillo.u.salto, ox, oy);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nAnillos);
        }
    }
    if (manada) manada.pisa(s.lado, dt);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fSitio);
    gl.useProgram(pSitio.p);
    pleno();
    // 2. fondo y suelo
    gl.bindFramebuffer(gl.FRAMEBUFFER, hdr.f);
    gl.viewport(0, 0, RW, RH);
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.useProgram(pFondo.p);
    pleno();
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.useProgram(pSuelo.p);
    const paso = (s.lado / s.N / 2) * (movil ? 1.3 : 1);
    gl.uniform1f(pSuelo.u.lado, s.lado);
    gl.uniform3f(
      pSuelo.u.malla,
      Math.round(mira[0] / paso / 2) * paso * 2 - paso,
      Math.round(mira[1] / paso / 2) * paso * 2 - paso,
      paso,
    );
    gl.bindVertexArray(vSuelo);
    gl.drawElements(gl.TRIANGLES, nSuelo, gl.UNSIGNED_SHORT, 0);
    // 3. sombras de contacto y reflejo (lo reflejado queda por debajo del suelo: se pinta solo
    // donde está detrás)
    gl.depthMask(false);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(pSombra.p);
    gl.uniform1f(pSombra.u.lado, s.lado);
    gl.bindVertexArray(lSombra.v);
    gl.drawElementsInstanced(gl.TRIANGLES, nSombra, gl.UNSIGNED_SHORT, 0, nSombras);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthFunc(gl.GREATER);
    espZ = altura(comun[36], comun[37]);
    let rug = 0;
    for (const [a, b] of [
      [0.5, 0],
      [-0.5, 0],
      [0, 0.5],
      [0, -0.5],
    ])
      rug = Math.max(rug, Math.abs(altura(comun[36] + a, comun[37] + b) - espZ));
    const llano = 1 - 0.85 * suave(0.03, 0.15, rug),
      esp = (0.07 + 0.6 * s.hielo) * llano;
    if (!movil || s.hielo > 0.02) {
      cel(0, corte[1], esp);
      cel(corte[2], nc + 1, esp);
    }
    if (s.hielo > 0.02) {
      tubos(pMembrana, 0, nTubos, gl.FRONT, s.hielo * 0.62 * llano);
    }
    gl.depthFunc(gl.LEQUAL);
    // 3 y medio. la manada
    if (manada) manada.dibuja();
    // 4. patas de detrás, el centro, patas de delante
    pieza(0, nLejos);
    cel(0, corte[1], 0);
    tubos(pMembrana, 0, nLejos, gl.BACK);
    bola(pCito);
    cel(corte[1], corte[2], 0);
    bola(pCorteza);
    bola(pCilio, NCIL);
    pieza(nLejos, nTubos);
    cel(corte[2], nc, 0);
    tubos(pMembrana, nLejos, nTubos, gl.BACK);
    gl.useProgram(pHilo.p);
    gl.bindVertexArray(lHilo.v);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 30, nHilos);
    gl.useProgram(pMota.p);
    gl.bindVertexArray(lMota.v);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nMotas);
    // 5. brillo y curva final, como en la portada
    gl.invalidateFramebuffer(gl.FRAMEBUFFER, PROF);
    gl.disable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.useProgram(pBaja.p);
    let a = hdr;
    for (let i = 0; i < niv.length; i++) {
      const n = niv[i];
      gl.bindFramebuffer(gl.FRAMEBUFFER, n.f);
      gl.viewport(0, 0, n.w, n.h);
      pega(0, a.t);
      gl.uniform2f(pBaja.u.px, 1 / n.w, 1 / n.h);
      gl.uniform1f(pBaja.u.umb, i ? 0 : 0.9);
      pleno();
      a = n;
    }
    gl.useProgram(pSube.p);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = niv.length - 1; i > 0; i--) {
      const n = niv[i - 1];
      gl.bindFramebuffer(gl.FRAMEBUFFER, n.f);
      gl.viewport(0, 0, n.w, n.h);
      pega(0, niv[i].t);
      gl.uniform2f(pSube.u.px, 1 / n.w, 1 / n.h);
      pleno();
    }
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, RW, RH);
    gl.useProgram(pFin.p);
    pega(0, hdr.t);
    pega(1, niv[0].t);
    gl.uniform2f(pFin.u.res, RW, RH);
    gl.uniform1f(pFin.u.t, quieto ? 0 : est.t);
    gl.uniform1f(pFin.u.velo, 1);
    pleno();
  };
  const quita = () => {
    if (manada) manada.quita();
    suelta();
    if (tAlt) gl.deleteTexture(tAlt);
    for (const [t, x] of cosas) gl['delete' + t](x);
    cosas.length = 0;
    const e = gl.getExtension('WEBGL_lose_context');
    if (e) e.loseContext();
  };
  remata();
  tam();
  return {
    celulas() {
      return { n: nc, d: lCel.a };
    },
    pinta,
    rayo,
    proyecta,
    tam,
    quita,
    cam,
    // extra: baja o sube la resolución (1 = la normal) y cuenta lo que se dibuja
    calidad(v) {
      esc = lim(v, 0.08, 1);
      tam();
    },
    cuenta() {
      return {
        celulas: nc,
        centro: corte[2] - corte[1],
        piezas: nTubos,
        hilos: nHilos,
        motas: nMotas,
        anillos: nAnillos,
        ancho: RW,
        alto: RH,
      };
    },
  };
}
