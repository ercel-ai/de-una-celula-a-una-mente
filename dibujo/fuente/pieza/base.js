// Imagina: una red neuronal que termina lo que empiezas a dibujar.
// Orden: utilidades GL, sombreadores, la mente (trabajadores), la escena, el guion, los controles y
// el contrato.
(() => {
  'use strict';
  window.PIEZAS = window.PIEZAS || {};
  let P = null; // la pieza montada
  const pesosDibujo = () => {
    const p = RED_DIBUJO.pesos();
    return Object.keys(p).map((nombre) => ({ nombre, valores: p[nombre] }));
  };

  function monta(sec) {
    const Q = new URLSearchParams(location.search),
      PRUEBA = Q.has('prueba');
    const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
    sec.classList.add('dibujo-raiz');
    sec.innerHTML = `<canvas class="dibujo-lienzo" aria-label="Lienzo. Dibuja aquí con el ratón o con el dedo."></canvas>
<div class="dibujo-rotulos" aria-hidden="true"></div>
<p class="dibujo-pista">Dibuja aquí</p>
<div class="dibujo-voz" aria-live="polite"><p></p><p></p></div>
<div class="dibujo-mandos"><form autocomplete="off"><label for="dibujo-pide">Haz que tu trazo sea</label><div><input id="dibujo-pide" maxlength="24" placeholder="${matchMedia('(max-width:700px)').matches ? 'Que sea una jirafa' : 'una jirafa'}" spellcheck="false" enterkeyhint="go"><button type="submit">Dibújalo</button></div></form>
<div class="dibujo-fila"><button type="button" class="dibujo-borra">Borrar</button><button type="button" class="dibujo-otra">Otra idea</button><button type="button" class="dibujo-todo">Verlo todo</button></div></div>
<button type="button" class="dibujo-b-dentro" aria-expanded="false">Cómo funciona</button>
<div class="dibujo-panel" hidden role="region" aria-label="Cómo funciona"></div>`;
    const $ = (c) => sec.querySelector('.dibujo-' + c),
      cv = $('lienzo');
    const gl = cv.getContext('webgl2', {
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
    if (
      !gl ||
      !(
        gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')
      ) ||
      typeof WebAssembly !== 'object'
    ) {
      sec.innerHTML =
        '<p class="dibujo-sin">Tu navegador no puede ejecutar esta pieza. Ábrela en un móvil u ordenador reciente.</p>';
      return null;
    }
    const ES = RED_DIBUJO.ES,
      ART = RED_DIBUJO.ART,
      NC = ES.length;
    const nombre = (c) => (ART[c] ? ART[c] + ' ' : '') + ES[c],
      Nombre = (c) => {
        const s = nombre(c);
        return s[0].toUpperCase() + s.slice(1);
      };
    const miles = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');
    const lim = (x, a, b) => (x < a ? a : x > b ? b : x),
      mez = (a, b, k) => a + (b - a) * k,
      suave = (x) => {
        x = lim(x, 0, 1);
        return x * x * (3 - 2 * x);
      };
    const azar = (s) => () => {
      s |= 0;
      s = (s + 0x6d2b79f5) | 0;
      let t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const hue = (i) => {
      let t = Math.imul(i + 1, 0x9e3779b1);
      t ^= t >>> 15;
      t = Math.imul(t, 0x85ebca77);
      return ((t ^ (t >>> 13)) >>> 0) / 4294967296;
    };

    // ---------- utilidades GL ----------
    const CAB =
      '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
    const prog = (v, f) => {
      const p = gl.createProgram();
      for (const [t, s] of [
        [gl.VERTEX_SHADER, v],
        [gl.FRAGMENT_SHADER, f],
      ]) {
        const h = gl.createShader(t);
        gl.shaderSource(h, CAB + s);
        gl.compileShader(h);
        if (!gl.getShaderParameter(h, gl.COMPILE_STATUS))
          throw new Error(gl.getShaderInfoLog(h) + s.slice(0, 160));
        gl.attachShader(p, h);
      }
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
      const u = {},
        n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const k = gl.getActiveUniform(p, i).name;
        u[k] = gl.getUniformLocation(p, k);
      }
      return { p, u };
    };
    const tex = (w, h, i, f, t, d = null, fil = gl.NEAREST) => {
      const x = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, d);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, k, fil);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      return x;
    };
    const fbo = (t) => {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return f;
    };
    const liga = (p, n, u, t) => {
      gl.activeTexture(gl.TEXTURE0 + u);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(p.u[n], u);
    };

    // ---------- sombreadores ----------
    const PLENO =
      'void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}';
    const CAM =
      'uniform vec3 ojo;uniform mat3 giro;uniform vec2 foco,res;vec4 pro(vec3 p){vec3 q=transpose(giro)*(p-ojo);return vec4(q.xy*foco,0.,-q.z);}';
    // Cadena de células: cada segmento del trazo pinta las que tienen el centro dentro de él. Muy
    // lejos, la cadena se funde en un hilo de luz.
    const pHilo = prog(
      `
        ${CAM}uniform sampler2D ent, tru;
        uniform float R, minpx, gen, velo;
        uniform int modo, nU, fe;
        uniform vec4 fan;
        uniform float fcur;
        layout(location = 0) in vec4 seg;
        layout(location = 1) in vec4 dat;
        out vec2 lp;
        flat out float Lp, sp0, px, hu, luz, act, fun, sem, punta;
        void main() {
          int e;
          vec4 S;
          float s0, ord = 0.;
          if (modo == 1) {
            int i = gl_InstanceID % nU;
            e = gl_InstanceID / nU;
            S = texelFetch(tru, ivec2(i, 0), 0);
            s0 = texelFetch(tru, ivec2(i, 1), 0).x;
          } else {
            S = seg;
            s0 = dat.x;
            ord = dat.y;
            e = int(dat.z);
          }
          bool ajeno = modo != 1 && s0 < 0.;
          if (ajeno) s0 = -1. - s0;
          vec4 a0 = texelFetch(ent, ivec2(e, 0), 0), a1 = texelFetch(ent, ivec2(e, 1), 0),
               a2 = texelFetch(ent, ivec2(e, 2), 0);
          if (modo == 3) {
            if (e != fe || dat.w != a2.z) {
              gl_Position = vec4(2, 2, 2, 1);
              return;
            }
            a0 = vec4(fan.xy, 1., fan.z);
            a1 = vec4(.55, .62, fan.w, fcur);
          }
          float cur = modo == 2 ? 999. : a1.w, rev = modo == 1 ? 1. : clamp(cur - ord, 0., 1.);
          fun = modo == 2 ? a2.w * velo : a1.z * velo;
          gl_Position = vec4(2, 2, 2, 1);
          if (rev <= 0. || fun < .004 || a0.w <= 0. || (modo == 0 && dat.w != a2.z) ||
              (modo == 2 && dat.w != a2.y))
            return;
          vec2 a = S.xy, b = mix(a, S.zw, rev);
          vec4 ca = pro(a0.xyz + vec3(a.x - 128., 128. - a.y, 0) * a0.w),
               cb = pro(a0.xyz + vec3(b.x - 128., 128. - b.y, 0) * a0.w);
          if (ca.w < 8. || cb.w < 8.) return;
          vec2 h = res * .5, sa = ca.xy / ca.w * h, sb = cb.xy / cb.w * h;
          float pu = foco.y * h.y / ca.w * a0.w, rp = max(R * pu, minpx);
          if (max(abs(sa.x) - h.x, abs(sa.y) - h.y) > 60. * pu + 40.) return;
          vec2 d = sb - sa;
          float l = length(d);
          d = l > 1e-4 ? d / l : vec2(1, 0);
          float g = 1. + 1.6 / rp;
          vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1);
          vec2 q = vec2(mix(-rp * g, l + rp * g, c.x), (c.y * 2. - 1.) * rp * g);
          gl_Position = vec4((sa + d * q.x + vec2(-d.y, d.x) * q.y) / h, 0, 1);
          lp = q / rp;
          Lp = l / rp;
          sp0 = s0 * pu / rp;
          px = rp;
          float lej = smoothstep(3.2, 1.2, R * pu);
          hu = ajeno ? 1.02 : modo == 1 ? mix(1.02, .72, lej) : mix(a1.x, min(1., a1.x + .34), lej);
          luz = a1.y * (modo == 1 ? mix(1.1, .42, lej) : mix(1.12, 1.75, lej)) *
                min(1., .35 + .65 * R * pu / minpx);
          act = modo == 1 || ajeno ? 0. : 1.3 * exp(-max(0., cur - ord - 1.) * .42);
          punta = float(rev < 1.);
          sem = a2.x;
        }`,
      `
        ${GLSL_CELULA}
        in vec2 lp;
        flat in float Lp, sp0, px, hu, luz, act, fun, sem, punta;
        uniform float t;
        out vec4 o;
        vec3 tono(float h) {
          vec3 c = mix(vec3(.05, .08, .75), vec3(.07, .28, 1.), smoothstep(0., .42, h));
          c = mix(c, vec3(.26, .74, 1.), smoothstep(.36, .80, h));
          return mix(c, vec3(.80, .95, 1.), .85 * smoothstep(.86, 1.05, h));
        }
        void main() {
          float w = 1.4 / px, dl = length(lp - vec2(clamp(lp.x, 0., Lp), 0.));
          float m = 1. - smoothstep(1. - w, 1. + w * .5, dl);
          vec3 L = tono(hu) * (.62 + .5 * (1. - dl * dl));
          L += vec3(1., .42, .16) * act * 1.5;
          vec4 hilo = vec4(L * m, m);
          float k = smoothstep(1.7, 3., px);
          vec4 c = hilo;
          if (k > 0.) {
            const float SP = 1.72;
            float s = sp0 + lp.x, i = floor(s / SP + .5), x = i * SP - sp0;
            if (x < 0.) {
              i += 1.;
              x += SP;
            }
            if (x > Lp && Lp > 0.) {
              i -= 1.;
              x -= SP;
            }
            vec4 z = vec4(0);
            if (x >= -1e-3 && x <= Lp + 1e-3) {
              float r = ce_h(vec2(i, sem * 91.));
              z = celula(vec2(lp.x - x, lp.y), px, r, hu * .95, act * 1.25,
                         vec4(r * 2. - 1., sem * 2. - 1., 0., -1.), t + r * 9., vec3(0, 0, 1), .25);
            }
            c = mix(hilo, z, k);
          }
          o = vec4(c.rgb * luz * fun, c.a * fun * min(1., luz * 1.4));
        }`,
    );
    // Las células del dibujo central, una a una
    const pCel = prog(
      `
        ${CAM}layout(location = 0) in vec4 a;
        layout(location = 1) in vec4 b;
        out vec2 uv;
        flat out vec4 e;
        flat out float px;
        out vec3 mun;
        void main() {
          uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
          e = b;
          vec4 q = pro(a.xyz);
          px = a.w * foco.y / max(q.w, .01) * res.y * .5;
          if (a.w < .02 || q.w < 4. || b.z < .004) {
            gl_Position = vec4(2, 2, 2, 1);
            return;
          }
          float g = 1. + 2.5 / max(px, 1.);
          uv *= g;
          mun = a.xyz + (giro[0] * uv.x + giro[1] * uv.y) * a.w;
          gl_Position = pro(mun);
        }`,
      `
        ${GLSL_CELULA}
        in vec2 uv;
        flat in vec4 e;
        flat in float px;
        in vec3 mun;
        uniform float t;
        uniform vec3 luz;
        out vec4 o;
        void main() {
          vec3 q = luz - mun;
          float d = dot(q, q);
          vec4 c = celula(uv, px, e.w, e.x, e.y, vec4(sin(e.w * 40.), cos(e.w * 57.), 0., -1.),
                          t + e.w * 20., normalize(q), 900. / (1100. + d));
          if (c.a <= .003) discard;
          o = c * min(1., e.z) * vec4(vec3(max(1., e.z)), 1.);
        }`,
    );
    // Halo: dónde cree la red que irá la punta del lápiz
    const pHalo = prog(
      `
        ${CAM}uniform vec4 marco;
        out vec2 u;
        void main() {
          u = vec2(gl_VertexID & 1, gl_VertexID >> 1);
          vec2 p = marco.xy + marco.zw * vec2(u.x, -u.y);
          gl_Position = pro(vec3(p, 0.));
        }`,
      `
        in vec2 u;
        uniform sampler2D m;
        uniform float k;
        out vec4 o;
        void main() {
          vec2 T = vec2(64.), x = u * T - .5, f = fract(x);
          f = f * f * (3. - 2. * f);
          float v = texture(m, (floor(x) + f + .5) / T).r;
          v = 1. - exp(-v * 1.6);
          float b = smoothstep(0., .03, min(min(u.x, u.y), min(1. - u.x, 1. - u.y)));
          o = vec4(mix(vec3(.02, .09, .55), vec3(.30, .75, 1.), v) * v * k * b, 0.);
        }`,
    );
    const pFondo = prog(
      PLENO,
      `
        uniform vec3 ojo, luz;
        uniform mat3 giro;
        uniform vec2 foco, res;
        uniform float claro;
        out vec4 o;
        float h2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        void main() {
          vec2 u = gl_FragCoord.xy / res * 2. - 1.;
          vec3 r = giro * vec3(u / foco, -1.);
          vec3 p = ojo - r * (ojo.z / r.z);
          vec3 c = mix(vec3(.0045, .0026, .021), vec3(.0009, .0006, .006),
                       smoothstep(.1, 1.5, length(u * vec2(.8, 1.) + vec2(0, -.1))));
          vec2 g = p.xy / 8., f = fract(g) - .5;
          float dl = dot(p.xy - luz.xy, p.xy - luz.xy), px = fwidth(g.x),
                en = smoothstep(150., 110., max(abs(p.x), abs(p.y)));
          float pt =
              (1. - smoothstep(.05, .05 + px * 1.2, length(f))) * (1. - smoothstep(.10, .32, px));
          c += vec3(.10, .22, .60) * pt * en * claro * (.16 + .75 * exp(-dl / 2600.)) *
               (.6 + .4 * h2(floor(g)));
          c += vec3(.004, .010, .042) * exp(-dl / 9000.) * claro;
          o = vec4(c, 1);
        }`,
    );
    // Brillo y color final: los mismos de la portada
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

    // ---------- memoria de los dibujos imaginados ----------
    const MAXE = 1024,
      SEGE = 100,
      tEnt = tex(MAXE, 3, gl.RGBA32F, gl.RGBA, gl.FLOAT),
      dEnt = new Float32Array(MAXE * 12);
    const MAXU = 256,
      tTru = tex(MAXU, 2, gl.RGBA32F, gl.RGBA, gl.FLOAT),
      dTru = new Float32Array(MAXU * 8);
    const CAPS = MAXE * 72; // segmentos por tanda
    const tanda = () => {
      const v = gl.createVertexArray(),
        b = gl.createBuffer();
      gl.bindVertexArray(v);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, CAPS * 32, gl.DYNAMIC_DRAW);
      for (const i of [0, 1]) {
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
        gl.vertexAttribDivisor(i, 1);
      }
      return { v, b, d: new Float32Array(CAPS * 8), n: 0, sub: 0 };
    };
    let hoy = tanda(),
      ayer = tanda(),
      fundeAyer = 0;
    const vacio = gl.createVertexArray();
    const MAXC = 3000,
      vCel = gl.createVertexArray(),
      bCel = gl.createBuffer(),
      dCel = new Float32Array(MAXC * 8);
    gl.bindVertexArray(vCel);
    gl.bindBuffer(gl.ARRAY_BUFFER, bCel);
    gl.bufferData(gl.ARRAY_BUFFER, MAXC * 32, gl.DYNAMIC_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    const tHalo = tex(64, 64, gl.R16F, gl.RED, gl.FLOAT, new Float32Array(4096), gl.LINEAR),
      dHalo = new Float32Array(4096),
      oHalo = new Float32Array(4096);

    // ---------- medidas ----------
    let AN = 1,
      AL = 1,
      vertical = false,
      RW = 0,
      RH = 0,
      hdr = null,
      niv = [],
      esc = 1,
      S = 400,
      K = 96,
      NF = 1024;
    const mk = (w, h) => {
      w = Math.max(2, w | 0);
      h = Math.max(2, h | 0);
      const t = tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR);
      return { t, f: fbo(t), w, h };
    };
    const FOV = 0.62;
    const medidas = () => {
      const r = sec.getBoundingClientRect();
      AN = Math.max(1, r.width);
      AL = Math.max(1, r.height);
      vertical = AN / AL < 0.8;
      const d = Math.min(devicePixelRatio || 1, 2) * esc,
        w = Math.round(AN * d),
        h = Math.round(AL * d);
      S = vertical ? Math.min(0.94 * AN, 0.47 * AL) : Math.min(0.56 * AL, 0.4 * AN);
      K = vertical ? 40 : 96;
      NF = vertical ? 512 : 1024;
      if (w === RW && h === RH) return;
      RW = cv.width = w;
      RH = cv.height = h;
      for (const n of [hdr, ...niv])
        if (n) {
          gl.deleteTexture(n.t);
          gl.deleteFramebuffer(n.f);
        }
      hdr = mk(w, h);
      niv = [];
      let a = w / 2,
        b = h / 2;
      for (let i = 0; i < 6; i++) {
        niv.push(mk(a, b));
        a /= 2;
        b /= 2;
      }
      huecos();
    };

    // ---------- sitios: alrededor de tu dibujo, de más a menos probable ----------
    let SIT = [],
      radioTodo = 500;
    const huecos = () => {
      const a = lim(AN / AL, 0.5, 1.9),
        ax = Math.sqrt(a),
        ay = 1 / ax,
        tam = vertical
          ? [
              [4, 82],
              [14, 62],
              [60, 48],
              [1e9, 40],
            ]
          : [
              [10, 86],
              [34, 64],
              [110, 50],
              [1e9, 41],
            ];
      const LIB = vertical ? [131, 140] : [146, 140],
        cand = [],
        paso = 7,
        lx = NF > 600 ? 1150 * ax * 0.8 : 760 * ax,
        ly = NF > 600 ? 1150 * ay * 0.8 : 760 * ay,
        r = azar(5);
      for (let y = -ly; y <= ly; y += paso)
        for (let x = -lx; x <= lx; x += paso) {
          const X = x + (r() - 0.5) * 6,
            Y = y + (r() - 0.5) * 6;
          cand.push([
            X,
            Y,
            Math.pow(Math.pow(Math.abs(X / ax), 2.7) + Math.pow(Math.abs(Y / ay), 2.7), 1 / 2.7),
          ]);
        }
      cand.sort((p, q) => p[2] - q[2]);
      const G = 90,
        mapa = new Map(),
        clave = (x, y) => Math.floor(x / G) * 4096 + Math.floor(y / G);
      SIT = [];
      let c0 = 0,
        ant = 0,
        tier = 0;
      for (let k = 0; k < NF; k++) {
        while (k >= tam[tier][0]) tier++;
        const s = tam[tier][1];
        if (s !== ant) {
          c0 = 0;
          ant = s;
        }
        for (; c0 < cand.length; c0++) {
          const [x, y, d] = cand[c0],
            m = s / 2;
          if (Math.abs(x) < LIB[0] + m && Math.abs(y) < LIB[1] + m) continue;
          let ok = true;
          for (let i = -1; i < 2 && ok; i++)
            for (let j = -1; j < 2 && ok; j++)
              for (const q of mapa.get(clave(x + i * G, y + j * G)) || [])
                if (Math.hypot(q[0] - x, q[1] - y) < (q[2] + s) * 0.475) {
                  ok = false;
                  break;
                }
          if (ok) {
            const q = [x, y, s];
            SIT.push({
              x,
              y,
              s,
              d,
              z: Math.pow(d / 900, 2) * 150 + (r() - 0.5) * 14,
              ang: Math.atan2(y / ay, x / ax),
              nivel: tier,
            });
            const c = clave(x, y);
            mapa.has(c) ? mapa.get(c).push(q) : mapa.set(c, [q]);
            c0++;
            break;
          }
        }
      }
      radioTodo = SIT.length ? SIT[SIT.length - 1].d : 500;
    };

    // ---------- cámara ----------
    const cam = { x: 0, y: 0, D: 800, yaw: 0, pit: 0 },
      meta = { x: 0, y: 0, D: 800 },
      paseo = { x: 0, y: 0 };
    let lejos = 0,
      zoom = 1; // lejos: 0 junto a tu dibujo, 1 para verlo todo
    const altoVisto = () => (256 * AL) / S;
    const encuadra = () => {
      const h = altoVisto(),
        D0 = h / FOV,
        sube = vertical ? 0.075 : 0.055,
        a = lim(AN / AL, 0.5, 1.9);
      const Hf = Math.max(
        (radioTodo / Math.sqrt(a)) * 2 * 1.02,
        (radioTodo * Math.sqrt(a) * 2 * 1.02) / (AN / AL),
      );
      const D1 = (Hf / FOV) * 1.04;
      const k = lejos;
      meta.D = Math.exp(mez(Math.log(D0), Math.log(D1), k)) / zoom;
      meta.y = -meta.D * FOV * mez(sube, vertical ? 0.1 : 0.03, k) + paseo.y;
      meta.x = paseo.x;
      if (!$('panel').hidden) {
        if (vertical) meta.y -= meta.D * FOV * 0.2;
        else meta.x += ((meta.D * FOV * AN) / AL) * 0.5 * Math.min(0.45, 440 / AN);
      }
    };
    const giros = () => {
      const a = cam.yaw,
        b = cam.pit,
        ca = Math.cos(a),
        sa = Math.sin(a),
        cb = Math.cos(b),
        sb = Math.sin(b);
      return [ca, 0, -sa, sa * sb, cb, ca * sb, sa * cb, -sb, ca * cb];
    };
    const camara = () => {
      const g = giros(),
        D = cam.D;
      return {
        g,
        ojo: [cam.x + g[6] * D, cam.y + g[7] * D, g[8] * D],
        foco: [2 / FOV / (RW / RH), 2 / FOV],
      };
    };
    const aPlano = (px, py) => {
      const c = camara(),
        u = ((px / AN) * 2 - 1) / c.foco[0],
        v = (1 - (py / AL) * 2) / c.foco[1],
        g = c.g,
        r = [g[0] * u + g[3] * v - g[6], g[1] * u + g[4] * v - g[7], g[2] * u + g[5] * v - g[8]],
        k = -c.ojo[2] / r[2];
      return [c.ojo[0] + r[0] * k, c.ojo[1] + r[1] * k];
    };
    const aVentana = (x, y, z, c = camara()) => {
      const g = c.g,
        a = x - c.ojo[0],
        b = y - c.ojo[1],
        d = z - c.ojo[2],
        q = [
          g[0] * a + g[1] * b + g[2] * d,
          g[3] * a + g[4] * b + g[5] * d,
          -(g[6] * a + g[7] * b + g[8] * d),
        ];
      return [
        (((q[0] * c.foco[0]) / q[2]) * 0.5 + 0.5) * AN,
        (0.5 - ((q[1] * c.foco[1]) / q[2]) * 0.5) * AL,
        (c.foco[1] / q[2]) * AL * 0.5,
      ];
    };

    // ---------- trazos ----------
    // Coordenadas de la hoja: 0..256, y hacia abajo. La red ve la hoja; si te sales, la hoja crece
    // contigo.
    const trazos = [];
    let hoja = { x: 128, y: 128, k: 1 };
    const aRed = (p) => [(p[0] - hoja.x) * hoja.k + 128, (p[1] - hoja.y) * hoja.k + 128],
      deRed = (p) => [(p[0] - 128) / hoja.k + hoja.x, (p[1] - 128) / hoja.k + hoja.y];
    const ajustaHoja = () => {
      let a = 1e9,
        b = 1e9,
        c = -1e9,
        d = -1e9;
      for (const t of trazos)
        for (const p of t) {
          a = Math.min(a, p[0]);
          b = Math.min(b, p[1]);
          c = Math.max(c, p[0]);
          d = Math.max(d, p[1]);
        }
      if (a > c || (a > 10 && b > 10 && c < 246 && d < 246)) {
        hoja = { x: 128, y: 128, k: 1 };
        return;
      }
      const m = Math.max(c - a, d - b);
      hoja = { x: (a + c) / 2, y: (b + d) / 2, k: Math.min(1, 215 / Math.max(m, 1)) };
    };
    const rdp = (p, e) => {
      const n = p.length;
      if (n < 3) return p.slice();
      const s = new Uint8Array(n);
      s[0] = s[n - 1] = 1;
      const pila = [[0, n - 1]];
      while (pila.length) {
        const [i, j] = pila.pop(),
          dx = p[j][0] - p[i][0],
          dy = p[j][1] - p[i][1],
          l = Math.hypot(dx, dy);
        let m = 0,
          q = -1;
        for (let k = i + 1; k < j; k++) {
          const x = p[k][0] - p[i][0],
            y = p[k][1] - p[i][1],
            d = l < 1e-6 ? Math.hypot(x, y) : Math.abs(dx * y - dy * x) / l;
          if (d > m) {
            m = d;
            q = k;
          }
        }
        if (m > e) {
          s[q] = 1;
          pila.push([i, q], [q, j]);
        }
      }
      return p.filter((_, i) => s[i]);
    };
    const fichas = () => {
      ajustaHoja();
      const f = [];
      for (const t of trazos) {
        let q = rdp(t.map(aRed), 1.4);
        if (q.length === 1) q = [q[0], [q[0][0] + 1.5, q[0][1] + 1]];
        q.forEach((p, i) => f.push([lim(p[0], 1, 254), lim(p[1], 1, 254), i ? 0 : 1]));
      }
      return f.slice(0, 90);
    };
    // Curva que pasa por los puntos y respeta las esquinas
    const curva = (p, sep) => {
      const n = p.length;
      if (n < 2) return p.map((q) => [...q, 0]);
      const tan = (i, j) => {
        const s = [p[j + 1][0] - p[j][0], p[j + 1][1] - p[j][1]],
          ls = Math.hypot(...s) || 1;
        if (i <= 0 || i >= n - 1) return s;
        const a = [p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]],
          b = [p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]],
          la = Math.hypot(...a) || 1,
          lb = Math.hypot(...b) || 1,
          c = (a[0] * b[0] + a[1] * b[1]) / la / lb;
        if (c < 0.35) return s;
        const m = [a[0] / la + b[0] / lb, a[1] / la + b[1] / lb],
          lm = Math.hypot(...m) || 1;
        return [(m[0] / lm) * ls, (m[1] / lm) * ls];
      };
      const o = [];
      let resto = 0,
        ux = p[0][0],
        uy = p[0][1];
      o.push([ux, uy, 0]);
      for (let j = 0; j < n - 1; j++) {
        const a = p[j],
          b = p[j + 1],
          l = Math.hypot(b[0] - a[0], b[1] - a[1]),
          m = tan(j, j),
          q = tan(j + 1, j),
          N = Math.max(2, Math.ceil(l / 1.5));
        for (let i = 1; i <= N; i++) {
          const t = i / N,
            t2 = t * t,
            t3 = t2 * t,
            h0 = 2 * t3 - 3 * t2 + 1,
            h1 = t3 - 2 * t2 + t,
            h2 = -2 * t3 + 3 * t2,
            h3 = t3 - t2,
            x = h0 * a[0] + h1 * m[0] + h2 * b[0] + h3 * q[0],
            y = h0 * a[1] + h1 * m[1] + h2 * b[1] + h3 * q[1];
          resto += Math.hypot(x - ux, y - uy);
          ux = x;
          uy = y;
          if (resto >= sep) {
            resto -= sep;
            o.push([x, y, j + 1]);
          }
        }
      }
      return o;
    };

    // ---------- la mente: los trabajadores ----------
    const mente = (() => {
      //MENTE
    })();

    // ---------- pensamientos: cada uno es tu trazo acabado de una manera ----------
    const ents = [];
    let nE = 0,
      prob = new Float32Array(NC).fill(1 / NC),
      version = 0,
      temp = 0.62,
      hechos = 0,
      imaginados = 0,
      tomadas = 0;
    const angClase = mente.angulos;
    for (let i = 0; i < MAXE; i++)
      ents.push({
        i,
        c: -1,
        v: 0,
        sit: null,
        x: 0,
        y: 0,
        z: 0,
        s: 0,
        tx: 0,
        ty: 0,
        tz: 0,
        ts: 0,
        luz: 0,
        tl: 0,
        fun: 0,
        tf: 0,
        cur: 0,
        ret: 0,
        n: 0,
        fin: false,
        pts: [],
        px: 0,
        py: 0,
        arc: 0,
        h: 0.5,
        th: 0.5,
        foco: 0,
        viejo: 0,
      });
    // Cuánto tiene que añadir la red para que valga: mucho si solo hay un trazo, poco si tu dibujo
    // ya está casi hecho
    const umbral = (f) => {
      let l = 0;
      for (let i = 1; i < f.length; i++)
        if (!f[i][2]) l += Math.hypot(f[i][0] - f[i - 1][0], f[i][1] - f[i - 1][1]);
      return lim(190 - 0.4 * l, 30, 150);
    };
    const orden = () => [...prob.keys()].sort((a, b) => prob[b] - prob[a]);
    // Si cambia el tamaño de la ventana los sitios son otros: cada uno pasa al que tiene su mismo
    // número
    let sitDe = null;
    const recoloca = () => {
      if (SIT === sitDe) return;
      const m = new Map();
      if (sitDe) sitDe.forEach((s, i) => m.set(s, i));
      sitDe = SIT;
      for (const e of ents)
        if (e.sit) {
          e.sit = SIT[m.get(e.sit)] || null;
          if (e.sit) {
            e.tx = e.sit.x;
            e.ty = e.sit.y;
            e.tz = e.sit.z;
            e.ts = (e.sit.s / 256) * 0.96;
          }
        }
    };
    // Reparte los sitios: los más probables, cerca. Quien ya está en su nivel no se mueve.
    const reparte = (n, salto) => {
      recoloca();
      const ord = orden(),
        lista = [];
      if (n <= NC) for (let k = 0; k < n; k++) lista.push([ord[k], 0]);
      else {
        for (let k = 0; k < Math.min(K, NC); k++) lista.push([ord[k], 0]);
        const mas = [];
        for (let v = 0; v < n / NC; v++)
          ord.forEach((c, k) => {
            if (v || k >= K)
              mas.push([c, v, Math.log(prob[c] + 1e-5) - v * 1.5 + hue(c * 7 + v) * 2]);
          });
        mas.sort((a, b) => b[2] - a[2]);
        for (const m of mas) {
          if (lista.length >= n) break;
          lista.push(m);
        }
      }
      const id = (c, v) => c * 8 + v,
        quien = new Map();
      for (let i = 0; i < nE; i++) if (ents[i].c >= 0) quien.set(id(ents[i].c, ents[i].v), ents[i]);
      const quedan = new Set(lista.map((m) => id(m[0], m[1]))),
        libres = [];
      for (let i = 0; i < MAXE; i++) {
        const e = ents[i];
        if (e.c < 0 || !quedan.has(id(e.c, e.v))) libres.push(e);
      }
      const usado = new Set(),
        pend = [[], [], [], []],
        sale = [];
      lista.forEach(([c, v], k) => {
        let e = quien.get(id(c, v));
        if (!e) {
          e = libres.shift();
          if (!e) return;
          e.c = c;
          e.v = v;
          e.sit = null;
          e.nuevo = true;
        }
        const nv = SIT[Math.min(k, SIT.length - 1)].nivel;
        e.k = k;
        if (e.sit && e.sit.nivel === nv && SIT.indexOf(e.sit) < n && !usado.has(e.sit))
          usado.add(e.sit);
        else {
          pend[nv].push(e);
        }
        sale.push(e);
      });
      const porNivel = [[], [], [], []];
      for (let k = 0; k < Math.min(n, SIT.length); k++)
        if (!usado.has(SIT[k])) porNivel[SIT[k].nivel].push(SIT[k]);
      pend.forEach((l, nv) => {
        for (const e of l) {
          const L = porNivel[nv];
          if (!L.length) continue;
          const a = angClase[e.c];
          let m = 0,
            md = 1e9;
          const tope = nv === 3 ? Math.min(L.length, 140) : L.length;
          for (let i = 0; i < tope; i++) {
            let d = Math.abs(L[i].ang - a);
            d = Math.min(d, 6.2832 - d);
            if (d < md) {
              md = d;
              m = i;
            }
          }
          e.sit = L.splice(m, 1)[0];
          if (e.nuevo || salto) {
            e.x = e.sit.x;
            e.y = e.sit.y;
            e.z = e.sit.z;
            e.s = e.sit.s / 256;
            e.nuevo = false;
          }
        }
      });
      for (const e of libres)
        if (e.c >= 0) {
          e.tf = 0;
          e.c = -1;
        }
      nE = 0;
      for (let i = 0; i < MAXE; i++) if (ents[i].c >= 0) nE = i + 1;
      brilla();
      return sale;
    };
    const brilla = () => {
      let mx = 0;
      for (const p of prob) mx = Math.max(mx, p);
      for (let i = 0; i < nE; i++) {
        const e = ents[i];
        if (e.c < 0 || !e.sit) continue;
        const p = prob[e.c],
          r = Math.sqrt(p / mx);
        e.tl = 0.2 + 0.85 * Math.pow(r, 0.8) * (e.v ? 0.6 : 1) + 0.1 * (e.k < 12 ? 1 : 0);
        e.th = 0.24 + 0.52 * r;
        e.tx = e.sit.x;
        e.ty = e.sit.y;
        e.tz = e.sit.z;
        e.ts = (e.sit.s / 256) * 0.96;
        e.tf = 1;
      }
    };
    // Cada borrón y cuenta nueva sube la vuelta del dibujo: los trazos de vueltas anteriores dejan
    // de pintarse
    const borra = (e) => {
        e.pts = [];
        e.n = 0;
        e.fin = false;
        e.cur = 0;
        e.arc = 0;
        e.gen = ((e.gen || 0) + 1) % 65536;
        e.ens = false;
      },
      vacia = (e) => {
        borra(e);
        e.cola = [];
        e.final = null;
      };
    const giraTanda = () => {
      const v = ayer;
      ayer = hoy;
      hoy = v;
      hoy.n = hoy.sub = 0;
      fundeAyer = 1;
      for (let i = 0; i < MAXE; i++) {
        ents[i].viejo = ents[i].fun;
        ents[i].genV = ents[i].gen || 0;
      }
    };
    const ultima = () => (red.length ? red[red.length - 1] : [128, 128, 1]);
    let red = []; // las fichas de tu dibujo, como las ve la red
    const pon = (e, x, y, pl, ajeno) => {
      const o = e.n++;
      if (!pl) {
        if (hoy.n < CAPS) {
          const d = hoy.d,
            i = hoy.n * 8;
          d[i] = e.px;
          d[i + 1] = e.py;
          d[i + 2] = x;
          d[i + 3] = y;
          d[i + 4] = ajeno ? -1 - e.arc : e.arc;
          d[i + 5] = o;
          d[i + 6] = e.i;
          d[i + 7] = e.gen;
          hoy.n++;
        }
        e.arc += Math.hypot(x - e.px, y - e.py);
      }
      e.px = x;
      e.py = y;
      e.pts.push([x, y, pl]);
    };
    const encarga = (lista, espera) => {
      const u = ultima();
      const j = [];
      for (const e of lista) {
        vacia(e);
        e.px = u[0];
        e.py = u[1];
        e.ret = espera ? espera(e) : 0;
        e.sem = (version * 7919 + e.c * 131 + e.v * 17 + 1) >>> 0;
        j.push({ id: e.i, clase: e.c, semilla: e.sem, temp: temp * (e.v ? 1.12 : 1) });
      }
      imaginados += j.length;
      mente.imagina(j);
    };
    const subeTrazo = () => {
      let n = 0;
      for (let i = 1; i < red.length && n < MAXU; i++)
        if (!red[i][2]) {
          dTru.set([red[i - 1][0], red[i - 1][1], red[i][0], red[i][1]], n * 4);
          n++;
        }
      let s = 0,
        k = 0;
      for (let i = 1; i < red.length && k < n; i++) {
        if (red[i][2]) {
          s = 0;
          continue;
        }
        dTru[MAXU * 4 + k * 4] = s;
        s += Math.hypot(red[i][0] - red[i - 1][0], red[i][1] - red[i - 1][1]);
        k++;
      }
      nTru = n;
      gl.bindTexture(gl.TEXTURE_2D, tTru);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, MAXU, 2, gl.RGBA, gl.FLOAT, dTru);
    };
    let nTru = 0;

    // ---------- el dibujo central, célula a célula ----------
    const cel = [];
    const SEP = 4.7,
      RC = 2.95;
    const nace = (x, y, tipo, o = {}) => {
      const c = {
        x: x - 128,
        y: 128 - y,
        z: 0,
        tx: x - 128,
        ty: 128 - y,
        r: 0,
        tr: RC * (0.88 + 0.24 * hue(cel.length * 13 + 7)),
        tipo,
        act: 0,
        fun: 1,
        h: tipo ? 0.42 : 0.98,
        nac: T,
        sem: hue(cel.length * 31 + 3),
        ret: 0,
        f: -1,
        mira: 0,
        vx: 0,
        vy: 0,
        ox: 0,
        oy: 0,
        oz: 0,
        ux: 0,
        uy: 0,
        muere: 0,
        ...o,
      };
      cel.push(c);
      return c;
    };
    const borraIA = (suelta = true) => {
      for (const c of cel)
        if (c.tipo === 1 && !c.muere) {
          c.muere = 0.55;
          if (suelta) {
            const a = c.sem * 6.28;
            c.vx = Math.cos(a) * 22;
            c.vy = Math.sin(a) * 22;
          }
        }
      ia = null;
    };
    let ia = null; // {e, orden, t, dur, ...}: lo que está dibujando la red en el centro

    //GUION

    //PINTA

    //CONTROLES

    //EXAMEN
    return api;
  }
  //CONTRATO
})();
