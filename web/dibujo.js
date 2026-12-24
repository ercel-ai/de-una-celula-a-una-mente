// Imagina: una red neuronal que termina lo que empiezas a dibujar.
// Orden: utilidades GL, sombreadores, la mente (trabajadores), la escena, el guion, los controles y
// el contrato.
(() => {
  'use strict';
  window.PIEZAS = window.PIEZAS || {};
  let P = null,
    montando = null,
    mia = 0,
    // la pieza montada, la que se está montando, la cuenta de montajes y cómo deshacer el que esté
    // a medias
    deshaz = [];
  const enLista = (p) => Object.keys(p).map((nombre) => ({ nombre, valores: p[nombre] })),
    pesosDibujo = () => enLista(RED_DIBUJO.pesos()),
    pesosAsi = async () => enLista(await RED_DIBUJO.pesosAsi());

  // se monta a ratos (calma.js), porque suele hacerse mientras se ve otra pieza. pausa() cede el
  // hilo cuando toca y corta si ya no hace falta; en tirar queda cómo deshacer lo hecho hasta ahí
  async function monta(sec, rehaz, pausa, tirar) {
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
    tirar.push(() => gl.getExtension('WEBGL_lose_context')?.loseContext());
    await pausa();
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
    // se piden todos juntos y se rematan al final, cuando la tarjeta los tiene
    const prog = (v, f) => CALMA.programa(gl, CAB + v, CAB + f);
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
          c += vec3(.001, .002, .008) * exp(-dl / 9000.) * claro;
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
        vec3 halo(vec3 b) {
          return b / (1. + 1.1 * max(b.r, max(b.g, b.b))) * vec3(.09, .16, .30);
        }
        void main() {
          vec2 u = gl_FragCoord.xy / res, c = u - .5;
          vec2 k = c * dot(c, c) * .006;
          vec3 x =
              vec3(texture(s, u + k).r, texture(s, u).g, texture(s, u - k).b) + halo(texture(b, u).rgb);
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
    await pausa();
    let hoy = tanda();
    await pausa();
    let ayer = tanda(),
      fundeAyer = 0;
    await pausa();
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
    const mideSec = () => {
      const r = sec.getBoundingClientRect();
      AN = Math.max(1, r.width);
      AL = Math.max(1, r.height);
      vertical = AN / AL < 0.8;
      S = vertical ? Math.min(0.94 * AN, 0.47 * AL) : Math.min(0.56 * AL, 0.4 * AN);
      K = vertical ? 40 : 96;
      NF = vertical ? 512 : 1024;
    };
    const medidas = () => {
      mideSec();
      const d = Math.min(devicePixelRatio || 1, 2) * esc,
        w = Math.round(AN * d),
        h = Math.round(AL * d);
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
      radioTodo = 500,
      sitiosDe = '';
    // solo dependen de la forma de la ventana: bajar la resolución no los cambia
    const formaV = () => [AN / AL, NF].join(),
      huecos = () => {
        if (sitiosDe !== formaV()) CALMA.deUna(reparteHuecos());
      };
    function* reparteHuecos() {
      const de = formaV(),
        a = lim(AN / AL, 0.5, 1.9),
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
        cubos = [],
        SI = [],
        paso = 7,
        lx = NF > 600 ? 1150 * ax * 0.8 : 760 * ax,
        ly = NF > 600 ? 1150 * ay * 0.8 : 760 * ay,
        r = azar(5);
      for (let y = -ly; y <= ly; y += paso, yield)
        for (let x = -lx; x <= lx; x += paso) {
          const X = x + (r() - 0.5) * 6,
            Y = y + (r() - 0.5) * 6,
            d = Math.pow(
              Math.pow(Math.abs(X / ax), 2.7) + Math.pow(Math.abs(Y / ay), 2.7),
              1 / 2.7,
            );
          (cubos[d >> 3] ??= []).push([X, Y, d]);
        }
      // de cerca a lejos, por anillos: ordenar cada uno por separado da el mismo orden y no para a
      // nadie
      for (const c of cubos)
        if (c) {
          c.sort((p, q) => p[2] - q[2]);
          for (const q of c) cand.push(q);
          yield;
        }
      const G = 90,
        mapa = new Map(),
        clave = (x, y) => Math.floor(x / G) * 4096 + Math.floor(y / G);
      let c0 = 0,
        ant = 0,
        tier = 0;
      for (let k = 0; k < NF; k++) {
        if (!(k & 7)) yield;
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
            SI.push({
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
      SIT = SI;
      sitiosDe = de;
      radioTodo = SIT.length ? SIT[SIT.length - 1].d : 500;
    }

    // ---------- cámara ----------
    const cam = { x: 0, y: 0, D: 800, yaw: 0, pit: 0 },
      meta = { x: 0, y: 0, D: 800 },
      paseo = { x: 0, y: 0 };
    let aire = 0,
      aireA = 0; // en vertical, cuánto se aparta la vista para que quepan los 40
    let lejos = 0,
      zoom = 1,
      primer = 0; // lejos: 0 junto a tu dibujo, 1 para verlo todo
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
      meta.D =
        (Math.exp(mez(Math.log(D0), Math.log(D1), k)) / zoom) *
        (1 - (vertical ? 0.1 : 0.3) * primer * (1 - k)) *
        (1 + (vertical ? 0.62 : 0) * aire * (1 - k));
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
    const mente = await (async () => {
      // Un trabajador mira (qué cree que dibujas y dónde iría la punta); los demás imaginan, varios
      // dibujos a la vez cada uno.
      const nucleos = navigator.hardwareConcurrency || 4,
        movil = matchMedia('(pointer:coarse)').matches,
        NT = Math.max(1, Math.min(movil ? 4 : 7, nucleos - 1)),
        RAMAS = movil ? 32 : 48;
      const url = URL.createObjectURL(
          new Blob(['(' + TRABAJADOR_DIBUJO + ')()'], { type: 'text/javascript' }),
        ),
        datos = RED_DIBUJO.datos;
      let al = {},
        tanda = 0,
        recuerda = true,
        deExamen = null;
      const nuevo = (ramas) => {
        const w = new Worker(url);
        w.postMessage({ tipo: 'iniciar', pesos: datos, wasm: WASM_DIBUJO, ramas });
        w.libre = true;
        w.onerror = (e) => console.log('trabajador', e.message);
        w.addEventListener('message', apunta);
        tirar.push(() => w.terminate());
        return w;
      };
      // El pulso: cada mensaje de un trabajador trae las multiplicaciones y los dibujos que ha
      // hecho desde el anterior. Se suman las del último segundo
      const golpes = [],
        apunta = ({ data: d, target: w }) => {
          if (d.ops > 0) golpes.push([performance.now(), d.ops, w, d.acabados || 0]);
        };
      const pulso = () => {
        const t = performance.now() - 1000;
        let i = 0;
        while (i < golpes.length && golpes[i][0] < t) i++;
        golpes.splice(0, i);
        return {
          ops: golpes.reduce((s, g) => s + g[1], 0),
          dibujos: golpes.reduce((s, g) => s + g[3], 0),
          hilos: new Set(golpes.map((g) => g[2])).size,
        };
      };
      const varios = async (n, ramas) => {
        const l = [];
        while (l.length < n) {
          await pausa();
          l.push(nuevo(ramas));
        }
        return l;
      };
      const vista = nuevo(1),
        manos = await varios(NT, RAMAS),
        todos = [vista, ...manos];
      const plano = (f) => {
        const p = new Float32Array(f.length * 3);
        f.forEach((q, i) => p.set(q, i * 3));
        return p;
      };
      for (const w of manos)
        w.onmessage = ({ data: d }) => {
          if (d.tipo === 'error') return console.log('mente', d.mensaje, d.de || '');
          if (d.v !== tanda) return;
          if (d.tipo === 'examinado') return deExamen(d);
          if (d.tipo === 'puntos') {
            const p = d.datos;
            for (let i = 0; i < p.length; i += 5) al.punto(p[i], d.v, p[i + 1], p[i + 2], p[i + 3]);
            for (const f of d.fines) al.fin(f.id, d.v, f.logp / Math.max(1, f.n), f.nota);
            for (const h of d.hallados || []) {
              for (const o of h.otros) al.ensayo(h.id, d.v, o);
              al.juicio(h, d.v);
            }
          } else if (d.tipo === 'libre') {
            w.libre = true;
            if (d.fichas > 60) w.ritmo = (d.fichas / d.ms) * 1000;
          }
        };
      //[ver intentos
      // De su idea favorita no hace un solo dibujo: empieza estos a la vez.
      let intentos = 32;
      //]
      const trabajo = (j) => {
        if (!j.juicio) return j;
        const u = base[base.length - 1] || [128, 128];
        return {
          id: j.id,
          clase: j.clase,
          semilla: j.semilla,
          temp: j.temp,
          n: Math.max(1, Math.ceil((peli ? 32 : intentos) * j.juicio)),
          desde: [u[0], u[1]],
          minimo: umbral(base) * 0.3,
          plazo: recuerda ? (peli ? 3200 : 1500) : 12000,
        };
      };
      // La mirada: para cada punto que dibuja la red, su duda (mapa) y a qué parte del dibujo
      // atiende
      let mir = null;
      const pasoMirada = () => {
        const m = mir;
        if (!m || m.i >= m.pts.length) return;
        const f = plano(m.red.concat(m.pts.slice(0, m.i)));
        vista.postMessage({ tipo: 'prefijo', v: -m.k, puntos: f, atencion: true });
        vista.postMessage({ tipo: 'mapa', pedido: m.i, clases: [m.c] });
      };
      vista.onmessage = ({ data: d }) => {
        if (d.tipo === 'error') return console.log('mente', d.mensaje, d.de || '');
        if (d.tipo === 'clases') {
          if (d.v > 0) al.clases(d.probs, d.v);
          else if (mir && d.v === -mir.k) mir.mira[mir.i] = d.atencion;
        } else if (d.tipo === 'mapa' && d.datos) {
          if (d.v > 0) al.mapa(d.datos, d.v);
          else if (mir && d.v === -mir.k && d.pedido === mir.i) {
            mir.mapas[mir.i++] = d.datos;
            al.mirada(mir);
            pasoMirada();
          }
        }
      };
      // Orden de los nombres por parecido, según la propia red: el ángulo de cada clase en sus dos
      // direcciones principales
      const W = (await RED_DIBUJO.pesosAsi('hc.weight'))['hc.weight'],
        D = datos.cfg.d,
        ang = new Float32Array(NC);
      {
        const m = new Float32Array(D);
        for (let i = 0; i < NC * D; i++) m[i % D] += W[i] / NC;
        const X = W.map((x, i) => x - m[i % D]),
          ejes = [];
        for (let e = 0; e < 2; e++) {
          let v = new Float32Array(D).map((_, i) => hue(i + e * 999) - 0.5);
          for (let it = 0; it < 40; it++) {
            await pausa();
            const u = new Float32Array(NC),
              n = new Float32Array(D);
            for (let i = 0; i < NC; i++) {
              let s = 0;
              for (let j = 0; j < D; j++) s += X[i * D + j] * v[j];
              u[i] = s;
            }
            for (let i = 0; i < NC; i++) for (let j = 0; j < D; j++) n[j] += X[i * D + j] * u[i];
            if (e) {
              let s = 0;
              for (let j = 0; j < D; j++) s += n[j] * ejes[0][j];
              for (let j = 0; j < D; j++) n[j] -= s * ejes[0][j];
            }
            let l = 0;
            for (const x of n) l += x * x;
            l = Math.sqrt(l) || 1;
            v = n.map((x) => x / l);
          }
          ejes.push(v);
        }
        const p = ejes.map((v) => {
            const u = new Float32Array(NC);
            for (let i = 0; i < NC; i++) for (let j = 0; j < D; j++) u[i] += X[i * D + j] * v[j];
            return u;
          }),
          a = [...p[0].keys()].map((i) => Math.atan2(p[1][i], p[0][i])),
          o = [...a.keys()].sort((i, j) => a[i] - a[j]);
        o.forEach((c, k) => (ang[c] = (k / NC - 0.5) * 6.2832));
      }
      let base = [],
        kMir = 0;
      intentos = NT > 4 ? 48 : 32;
      const reparteTrabajo = (js) =>
        [...manos]
          .sort((a, b) => b.libre - a.libre)
          .forEach((w, i) => {
            const l = js.filter((_, k) => k % manos.length === i);
            if (l.length) {
              w.libre = false;
              w.postMessage({ tipo: 'imagina', trabajos: l });
            }
          });
      return {
        angulos: ang,
        pulso,
        oye(o) {
          al = o;
        },
        percibe(f, n) {
          mir = null;
          vista.postMessage({ tipo: 'prefijo', v: n, puntos: plano(f) });
          vista.postMessage({ tipo: 'mapa', k: 5 });
        },
        imagina(f, js, t) {
          tanda = t;
          base = f;
          const p = plano(f);
          for (const w of manos) w.postMessage({ tipo: 'prefijo', v: t, puntos: p });
          reparteTrabajo(js.map(trabajo));
        },
        suma(js, t) {
          tanda = t;
          reparteTrabajo(js.map(trabajo));
        },
        mira(id, t, red, pts, c) {
          mir = { id, tanda: t, red, pts, c, i: 0, k: ++kMir, mapas: [], mira: [] };
          pasoMirada();
        },
        examen(lista, t, hecho) {
          tanda = t;
          deExamen = hecho;
          manos.forEach((w, i) => {
            w.libre = false;
            w.postMessage({
              tipo: 'examen',
              v: t,
              lista: lista
                .filter((_, k) => k % manos.length === i)
                .map((q) => ({ id: q.id, puntos: plano(q.puntos) })),
            });
          });
        },
        // quita o devuelve la memoria a todos los trabajadores, también a mitad de un dibujo
        memoria(si) {
          recuerda = si;
          for (const w of todos) w.postMessage({ tipo: 'memoria', si });
        },
        get intentos() {
          return intentos;
        },
        set intentos(n) {
          intentos = n;
        },
        para() {
          tanda = -1;
          mir = null;
          for (const w of manos) {
            w.libre = true;
            w.postMessage({ tipo: 'cancela' });
          }
        },
        mata() {
          for (const w of todos) w.terminate();
          URL.revokeObjectURL(url);
        },
        trabajadores: NT,
        ramas: RAMAS,
        ritmo: () => manos.reduce((s, w) => s + (w.ritmo || 0), 0),
        ocupada: () => manos.some((w) => !w.libre),
      };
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
    const SEP = 3.5,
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
    const PRUEBA_S = +new URLSearchParams(location.search).get('semilla') || null,
      azarNuevo = () => PRUEBA_S ?? 1 + ((Math.random() * 1e6) | 0);
    // Cuánto pesa la nota que se pone la red y desde dónde reconoce que no le ha salido: por debajo
    // de 0,8, la mitad eran flojos en la prueba a ciegas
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
      pendiente = pedido = null;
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
      for (let i = 1; i < t.length; i++)
        l += Math.hypot(t[i][0] - t[i - 1][0], t[i][1] - t[i - 1][1]);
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
          `${Nombre(e.c)}${e.nota < FLOJO ? '. Puede hacerlo mejor:<br>prueba con otro trazo' : ', porque se lo pides tú.<br>Empieza con tu trazo'}.`,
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
    // Una célula de la red ocupa su sitio: sale de las que ya había, del dibujo elegido o de la
    // nada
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
    // lo que se le pide por su nombre y sale flojo, lo intenta otra vez antes de enseñarlo, y se
    // queda con el mejor de los dos
    let pedido = null;
    const repite = (e) => {
      const q = pedido;
      if (!q || q.t !== tandaN || q.e !== e || q.c !== e.c) return false;
      if (!q.antes) {
        if (e.nota >= FLOJO || olvida) {
          pedido = null;
          return false;
        }
        q.antes = { pts: e.pts, nota: e.nota, ya: e.ya, veces: e.veces };
        di(`${Nombre(e.c)}: le sale flojo.<br>Lo intenta otra vez.`);
        const [j] = trabajos([e], () => 0, 2);
        j.semilla = e.sem = (e.sem + 7717) >>> 0;
        mente.suma([j], tandaN);
        pendiente = e;
        return true;
      }
      pedido = null;
      const a = q.antes,
        v = (e.veces || 0) + (a.veces || 0);
      if (e.nota < a.nota) {
        const u = ultima();
        borra(e);
        e.px = u[0];
        e.py = u[1];
        for (const p of a.pts) pon(e, p[0], p[1], p[2]);
        e.fin = true;
        e.bus = false;
        e.nota = a.nota;
        e.ya = a.ya;
      }
      e.veces = v;
      return false;
    };
    const elige = (e) => {
      if (e && parecido && forzada !== e.c && ES[e.c] !== COMO[llano(parecido)]) parecido = '';
      if (!e || e.c < 0) return;
      forzada = e.c;
      lejosA = 0;
      zoom = 1;
      paseo.x = paseo.y = 0;
      reposo = -1;
      if (!e.fin) pendiente = e;
      else if (!repite(e)) dibujaIA(e, true);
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
      pedido = { e, c, t: tandaN, antes: null };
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
    // Quita o devuelve la memoria del motor. Sin ella, para poner cada punto relee el trazo y todo
    // lo dibujado: las mismas multiplicaciones por segundo y unas cuarenta veces menos dibujos. Los
    // que están a medias siguen donde iban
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
    // Los dos trazos son siempre los mismos. Lo que imagina la red, no: cada visita empieza con
    // otro número al azar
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
    // De todos los dibujos lejanos, el que mejor nota tiene, de otra cosa y cuanto más distinta
    // mejor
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
      aireA = turno = 0;
      semillaBase = azarNuevo();
      di('Un trazo.<br>Todavía puede ser cualquier\u00a0cosa.');
      if (!trazos.length) yield* traza(d[0], 1.2);
      else percibe(true);
      reposo = -1;
      yield 0.5;
      yield leida;
      aireA = 1;
      di(`Imagina ${cuantos(K)} dibujos a la vez.<br>Todos empiezan con ese trazo.`);
      yield 1.9;
      yield leida;
      aireA = 0;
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
      if (solo && !quieto) {
        turno = 1;
        di('Ahora tú: haz un trazo.<br>Ella acaba el dibujo.');
        pista(true);
        yield 6;
        pista(false);
        turno = 0;
      }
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
    // turno: 1, se le ha invitado a dibujar; 2, ha dibujado, y cuando la red acabe y dé tiempo a
    // verlo la película sigue sola
    let turno = 0,
      tLibre = 0;
    const sigueSola = () => {
      if (
        dedos.size ||
        trazando ||
        pendiente ||
        pedido ||
        !ia?.fin ||
        lejosA ||
        muro ||
        !$('panel').hidden ||
        (sec.contains(document.activeElement) && document.activeElement.matches('input')) ||
        document.documentElement.matches('.hoja,.con-panel')
      )
        return (tLibre = T);
      if (T - Math.max(tLibre, tDicho) < 7 || !leida()) return;
      turno = 0;
      if (alAcabar && !avisado) {
        avisado = true;
        alAcabar({ sigue: true });
      }
    };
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
      if (turno === 2) sigueSola();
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
        if (!repite(e)) dibujaIA(e, forzada >= 0);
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
      primer += ((peli && ia && !lejosA ? 1 : 0) - primer) * (1 - Math.exp(-dt * 1.6));
      aire += ((peli ? aireA : 0) - aire) * (1 - Math.exp(-dt * 3));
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
          : encima &&
              raton.hay &&
              encima.fin &&
              lejos < 0.3 &&
              !trazando &&
              !(ia && ia.e === encima)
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
          if (red.length && e.c >= 0 && e.v === 0 && e.k < n && e.fun > 0.4 && e !== encima)
            l.push(e);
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

    // ---------- controles ----------
    const donde = (ev) => {
      const r = cv.getBoundingClientRect();
      return [ev.clientX - r.left, ev.clientY - r.top];
    };
    const enHoja = (p) => [p[0] + 128, 128 - p[1]];
    const cual = (px, py) => {
      const c = camara();
      let m = null,
        md = 1e9;
      for (let i = 0; i < nE; i++) {
        const e = ents[i];
        if (e.c < 0 || e.fun < 0.3) continue;
        const q = aVentana(e.x, e.y, e.z, c),
          r = Math.max(lejos > 0.5 ? 16 : 22, e.s * 128 * q[2]),
          d = Math.max(Math.abs(q[0] - px), Math.abs(q[1] - py));
        if (d < r && d < md) {
          md = d;
          m = e;
        }
      }
      return m;
    };
    let tRueda = -9,
      toque = null,
      demo = true;
    const dedos = new Map();
    let pinza = null;
    const tocaVisitante = () => {
      if (turno === 1) {
        turno = 2;
        tLibre = T;
      }
      if (!mano) {
        mano = true;
        if (peli) trazando = false;
        peli = null;
        solo = false;
        sec.classList.add('dibujo-lista');
        if (demo) {
          demo = false;
          return true;
        }
      }
      demo = false;
      return false;
    };
    const dentroHoja = (px, py) => {
      const w = enHoja(aPlano(px, py)),
        m = vertical ? 2 : -4;
      return lejos < 0.35 && w[0] > -m - 6 && w[0] < 262 + m && w[1] > -8 && w[1] < 264;
    };
    const comienza = () => {
      if (tocaVisitante()) limpia();
      toque.va = true;
      otraN = 0;
      empiezaTrazo(toque.w);
    };
    const mueveRaton = (ev) => {
      const p = donde(ev);
      raton.hay = ev.pointerType === 'mouse';
      raton.px = p[0];
      raton.py = p[1];
      raton.x = (p[0] / AN) * 2 - 1;
      raton.y = (p[1] / AL) * 2 - 1;
    };
    // Acercarse a un punto cuando se ve todo; el punto bajo el cursor se queda quieto
    const acerca = (k, px, py) => {
      const z = lim(zoom * k, 1, 5),
        q = z / zoom,
        m = aPlano(px, py);
      if (z <= 1.001) {
        paseo.x = paseo.y = 0;
        zoom = 1;
        return;
      }
      paseo.x = lim(m[0] - (m[0] - paseo.x) / q, -radioTodo, radioTodo);
      paseo.y = lim(m[1] - (m[1] - paseo.y) / q, -radioTodo, radioTodo);
      zoom = z;
    };
    const mide = () => {
      const [a, b] = [...dedos.values()];
      return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    };
    const baja = (ev) => {
      if (ev.button > 0) return;
      const p = donde(ev);
      dedos.set(ev.pointerId, p);
      mueveRaton(ev);
      try {
        cv.setPointerCapture(ev.pointerId);
      } catch {}
      if (dedos.size === 2) {
        if (toque && toque.va && trazando) {
          const t = trazos.pop();
          trazando = false;
          for (const c of cel)
            if (c.tipo === 0 && c.nac >= toque.t - 1e-3 && !c.muere) c.muere = 0.3;
          if (trazos.length) percibe(true);
          else {
            red = [];
            nTru = 0;
          }
        }
        toque = null;
        pinza = mide();
        pinza.lejos = lejosA;
        return;
      }
      if (dedos.size > 2) return;
      const dentro = dentroHoja(p[0], p[1]);
      pista(false);
      toque = {
        p,
        w: enHoja(aPlano(p[0], p[1])),
        e: dentro ? null : cual(p[0], p[1]),
        t: T,
        id: ev.pointerId,
        va: false,
        px: paseo.x,
        py: paseo.y,
      };
      if (dentro) comienza();
      else if (lejos > 0.35 && ev.pointerType !== 'mouse') encima = toque.e;
    };
    const mueve = (ev) => {
      mueveRaton(ev);
      if (dedos.has(ev.pointerId)) dedos.set(ev.pointerId, donde(ev));
      if (pinza && dedos.size === 2) {
        const m = mide(),
          k = m[0] / pinza[0];
        if (!pinza.lejos) {
          if (k < 0.8 && red.length) {
            tocaVisitante();
            boton(true);
            pinza.lejos = 1;
            pinza[0] = m[0];
          }
        } else {
          if (zoom <= 1.001 && k > 1.25 && pinza.nace) {
          }
          acerca(k, m[1], m[2]);
          pinza[0] = m[0];
        }
        return;
      }
      if (!toque) {
        const q =
          ev.pointerType === 'mouse' && !trazando && !dentroHoja(raton.px, raton.py)
            ? cual(raton.px, raton.py)
            : null;
        if (q) tLibre = T;
        if (q !== encima) {
          encima = q;
          cv.classList.toggle('dibujo-elige', !!q);
        }
        return;
      }
      if (ev.pointerId !== toque.id) return;
      const dx = raton.px - toque.p[0],
        dy = raton.py - toque.p[1];
      // si arrastras en plena película es que quieres dibujar: hoja limpia y tu trazo, sin esperar
      if (peli && !toque.va && lejos > 0.02 && Math.hypot(dx, dy) > 9) {
        lejos = lejosA = 0;
        zoom = 1;
        paseo.x = paseo.y = 0;
        encuadra();
        cam.x = meta.x;
        cam.y = meta.y;
        cam.D = meta.D;
        toque.w = enHoja(aPlano(toque.p[0], toque.p[1]));
        toque.e = encima = null;
        comienza();
      }
      if (lejos > 0.35) {
        if (zoom > 1.01) {
          const e = aVentana(0, 0, 0)[2];
          paseo.x = lim(toque.px - dx / e, -radioTodo, radioTodo);
          paseo.y = lim(toque.py + dy / e, -radioTodo, radioTodo);
          if (Math.hypot(dx, dy) > 9) {
            toque.e = null;
            encima = null;
          }
        } else if (Math.hypot(dx, dy) > 6) toque.e = encima = cual(raton.px, raton.py);
        return;
      }
      if (!toque.va) {
        if (Math.hypot(dx, dy) > 9) comienza();
        else return;
      }
      const js = ev.getCoalescedEvents?.();
      for (const v of js?.length ? js : [ev]) {
        const p = donde(v);
        sigueTrazo(enHoja(aPlano(p[0], p[1])));
      }
    };
    const alza = (ev) => {
      dedos.delete(ev.pointerId);
      if (pinza) {
        if (!dedos.size) pinza = null;
        return;
      }
      if (!toque || ev.pointerId !== toque.id) return;
      const q = toque;
      toque = null;
      if (q.va) {
        acabaTrazo();
        return;
      }
      if (muro) {
        if (!q.e && zoom < 1.01 && !exa) boton(false);
      } else if (q.e) {
        tocaVisitante();
        elige(q.e);
      } else if (lejos > 0.35 && zoom < 1.01 && dentroCentro(q.p)) boton(false);
      encima = null;
    };
    const dentroCentro = (p) => {
      const w = aPlano(p[0], p[1]);
      return Math.abs(w[0]) < 150 && Math.abs(w[1]) < 150;
    };
    cv.addEventListener('pointerdown', baja);
    cv.addEventListener('pointermove', mueve);
    cv.addEventListener('pointerup', alza);
    cv.addEventListener('pointercancel', alza);
    cv.addEventListener('pointerleave', () => {
      if (!toque) encima = null;
    });
    cv.addEventListener(
      'wheel',
      (ev) => {
        ev.preventDefault();
        const q = donde(ev);
        if ((!red.length && !muro) || trazando) return;
        if (lejosA) {
          if (ev.deltaY > 0 && zoom <= 1.001) {
            if (T - tRueda < 1.8) ev.stopPropagation();
            return;
          }
          ev.stopPropagation();
          acerca(Math.exp(-lim(ev.deltaY, -120, 120) * 0.004), q[0], q[1]);
        } else if (ev.deltaY > 8) {
          tRueda = T;
          ev.stopPropagation();
          tocaVisitante();
          boton(true);
        }
      },
      { passive: false },
    );
    sec.querySelector('form').addEventListener('submit', (ev) => {
      ev.preventDefault();
      const i = sec.querySelector('form input');
      if (!i.value.trim()) i.value = 'jirafa';
      const hab = tocaVisitante();
      if (!red.length && hab) limpia();
      if (!red.length) {
        di('Primero haz un trazo.<br>Vale cualquiera.');
        pista(true);
        return;
      }
      if (pide(i.value)) i.blur();
      else i.select();
    });
    const boton = (v) => {
      if (muro) {
        exa?.acaba();
        limpia();
        pista(true);
        di('Dibuja lo que quieras.<br>Con medio trazo ya empieza a imaginar.');
        return;
      }
      paseo.x = paseo.y = 0;
      encima = null;
      v ? verTodo() : cerca();
      if (!v && !ia && red.length) reposo = 0.3;
    };
    $('borra').addEventListener('click', () => {
      tocaVisitante();
      limpia();
      sec.querySelector('form input').value = '';
      pista(true);
      di('Dibuja lo que quieras.<br>Con medio trazo ya empieza a imaginar.');
    });
    $('otra').addEventListener('click', () => {
      tocaVisitante();
      if (muro) boton(false);
      else otra();
    });
    $('todo').addEventListener('click', () => {
      tocaVisitante();
      boton(lejosA === 0);
    });
    const tTodo = () => {
      const t = lejosA ? 'Volver' : 'Verlo todo';
      if ($('todo').textContent !== t) {
        $('todo').textContent = t;
        sec.classList.toggle('dibujo-lejos', !!lejosA);
      }
    };
    // ---------- panel ----------
    const INFO = RED_DIBUJO.info || {};
    $('panel').innerHTML =
      `<button type="button" class="dibujo-cierra">Cerrar</button><h2>Lo que está pensando</h2><ol></ol>
<p>Lo que más se dibuja, como una casa o una cara, cuenta 2,5 veces más. Eso lo hemos puesto a mano: aprendió de tantos graneros como casas.</p>
<label for="dibujo-temp">Imaginación</label><input id="dibujo-temp" type="range" min="0.2" max="1.4" step="0.02" value="0.62"><div class="dibujo-extremos"><span>Va a lo seguro</span><span>Delira</span></div>
<div class="dibujo-prueba"><h3>Ponla a prueba</h3><p>Sin memoria relee todo para poner cada punto. En el examen ve medio dibujo de otra persona, que nunca ha visto, y tiene que decir qué es.</p><button type="button" data-q="sin">Quítale la memoria</button><button type="button" data-q="examen">Examínala aquí</button></div>
<h3>Qué está pasando</h3>
<p>La red dibuja como tú: decide dónde va la punta del lápiz, un punto detrás de otro. No busca dibujos ni los copia. No tiene ninguno guardado.</p>
<p>De sus ideas favoritas empieza varios dibujos. A medias ya nota cuáles van mal y los deja. A los que acaba les pone nota, vuelve a mirar los ocho mejores como si no supiera qué son, y te enseña el que mejor queda y se entiende.</p>
<p>La luz azul del centro es su duda: los sitios a los que cree que puede ir la línea. Cuando se decide, la luz se recoge. Las células tuyas que se encienden son las que está mirando en ese momento.</p>
<dl><div><dt>Dibujos empezados en tu aparato</dt><dd data-c="im">0</dd></div><div><dt>Puntos decididos, uno a uno</dt><dd data-c="pu">0</dd></div><div><dt>Puntos por segundo que decide tu aparato</dt><dd data-c="ve">0</dd></div><div><dt>Números que tiene la red</dt><dd>${miles(INFO.numeros || 0)}</dd></div></dl>
<h3>Cómo se ha hecho</h3>
<p>${INFO.historia || ''}</p>${INFO.nota || ''}
<p class="dibujo-cred">Aprendió de <a href="https://github.com/googlecreativelab/quickdraw-dataset">Quick, Draw!</a>, garabatos de gente de todo el mundo reunidos por Google (licencia CC BY 4.0). La idea de una red que continúa dibujos es de Ha y Eck, <a href="https://arxiv.org/abs/1704.03477">sketch-rnn</a> (2017), y el tipo de red, de Vaswani y otros (2017). Son nuevos la red, su entrenamiento, el motor que la mueve en tu navegador y esta escena.</p>`;
    const ol = $('panel').querySelector('ol'),
      filas = [...Array(6)].map(() => {
        const l = document.createElement('li');
        l.innerHTML = '<span></span><i></i><em></em>';
        ol.appendChild(l);
        return l;
      });
    const cuentaPanel = () => {
      if ($('panel').hidden) return;
      const o = orden();
      filas.forEach((l, i) => {
        const c = o[i],
          p = prob[c];
        l.children[0].textContent = ES[c];
        l.children[1].style.transform = `scaleX(${Math.max(0.01, p).toFixed(3)})`;
        l.children[2].textContent = (p * 100).toFixed(p < 0.1 ? 1 : 0).replace('.', ',') + ' %';
      });
    };
    const cifras = () => {
      for (const d of $('panel').querySelectorAll('[data-c]'))
        d.textContent = miles(
          d.dataset.c === 'im'
            ? imaginados
            : d.dataset.c === 've'
              ? Math.round(mente.ritmo() / 100) * 100
              : tomadas,
        );
    };
    // dentro de la obra, estos dos mandos los pone la obra
    $('panel')
      .querySelector('.dibujo-prueba')
      .addEventListener('click', (e) => {
        const q = e.target.dataset.q;
        if (!q) return;
        abre(false);
        if (q === 'examen') examen();
        else {
          const si = !olvida;
          exa?.acaba();
          if (muro) limpia();
          tocaVisitante();
          quitaMemoria(si);
        }
      });
    const abre = (v) => {
      if (v) {
        const d = $('panel').querySelector('.dibujo-prueba');
        d.hidden = !!window.OBRA;
        d.querySelector('button').textContent = olvida
          ? 'Devuélvele la memoria'
          : 'Quítale la memoria';
      }
      $('panel').hidden = !v;
      sec.classList.toggle('dibujo-con-panel', v);
      $('b-dentro').setAttribute('aria-expanded', v);
      if (v) {
        cuentaPanel();
        cifras();
        $('panel').querySelector('.dibujo-cierra').focus({ preventScroll: true });
      } else $('b-dentro').focus({ preventScroll: true });
    };
    $('b-dentro').addEventListener('click', () => abre($('panel').hidden));
    $('panel')
      .querySelector('.dibujo-cierra')
      .addEventListener('click', () => abre(false));
    const corta = new AbortController();
    tirar.push(() => corta.abort());
    sec.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && !$('panel').hidden) abre(false);
      },
      { signal: corta.signal },
    );
    let tRango = 0;
    $('panel')
      .querySelector('input')
      .addEventListener('input', (e) => {
        temp = +e.target.value;
        clearTimeout(tRango);
        tRango = setTimeout(() => {
          if (red.length) {
            tocaVisitante();
            percibe(true);
          }
        }, 160);
      });
    let tr = 0;
    const alCambiarTam = () => {
      clearTimeout(tr);
      tr = setTimeout(() => {
        medidas();
        if (red.length && nE) reparte(lejosA ? NF : K, true);
        if (vivo) tTodo();
      }, 90);
    };
    addEventListener('resize', alCambiarTam, { signal: corta.signal });
    cv.addEventListener('webglcontextlost', (e) => e.preventDefault());
    cv.addEventListener('webglcontextrestored', () => rehaz(vivo ? { solo, alAcabar } : null), {
      signal: corta.signal,
    });

    let tInt = 0;
    const cambiaIntentos = (v) => {
      mente.intentos = Math.round(lim(v, 1, mente.ramas));
      clearTimeout(tInt);
      tInt = setTimeout(() => {
        exa?.acaba();
        if (muro) limpia();
        tocaVisitante();
        if (!red.length) {
          const q = redonda(DEMOS[0][0]);
          trazos.push(q);
          celulasDe(q);
        }
        lejosA = 0;
        forzada = -1;
        conMando = true;
        percibe(true);
        reposo = 0;
        di(
          mente.intentos > 7
            ? `Empieza ${cuantos(mente.intentos)} dibujos de su idea favorita.<br>Deja a medias los que van mal.`
            : mente.intentos > 1
              ? `Hace ${cuantos(mente.intentos)} dibujos de su idea favorita.<br>Enseña el que mejor nota se pone.`
              : 'Un solo intento por idea.<br>Entre sus ideas, enseña la que mejor le sale.',
        );
      }, 160);
    };
    // ---------- bucle y contrato ----------
    let vivo = 0,
      ta = 0,
      lentos = 0,
      muestras = 0,
      suma = 0,
      antes = 0,
      fijo30 = false;
    const bucle = (t) => {
      if (!vivo) return;
      const d = (t - ta) / 1000;
      ta = t;
      cuadro(lim(d, 0.001, 0.05));
      tTodo();
      if (d < 0.4 && !fijo30) {
        muestras++;
        suma += d;
        if (d > 0.026) lentos++;
        if (muestras > 50) {
          const m = suma / muestras;
          if (lentos > 28) {
            if (antes && m > antes * 0.92) {
              esc /= 0.78;
              fijo30 = true;
              medidas();
              tTodo();
            } else if (esc > 0.5) {
              antes = m;
              esc *= 0.78;
              medidas();
              tTodo();
            }
          }
          muestras = lentos = suma = 0;
        }
      }
      vivo = requestAnimationFrame(bucle);
    };
    await CALMA.listos(gl, [pHilo, pCel, pHalo, pFondo, pBaja, pSube, pFin]);
    await pausa();
    mideSec();
    await CALMA.aRatos(reparteHuecos());
    await pausa();
    medidas();
    cam.D = altoVisto() / FOV;
    encuadra();
    cam.x = meta.x;
    cam.y = meta.y;
    cam.D = meta.D;
    const deVentana = (x, y, z, r, b, c) => {
      const q = aVentana(x, y, z, c);
      return [q[0] + b.left, q[1] + b.top, Math.max(0.4, r * q[2])];
    };
    const listaCelulas = (cuales) => {
      const c = camara(),
        b = cv.getBoundingClientRect(),
        o = [],
        h = [];
      for (const q of cuales) {
        o.push(...deVentana(q[0], q[1], q[2], q[3], b, c));
        h.push(q[4]);
      }
      return { n: h.length, xyr: new Float32Array(o), tono: new Float32Array(h) };
    };
    let recibido = false;
    // Deja la pieza como nada más abrirse, sin restos de la visita anterior
    const deCero = () => {
      exa?.acaba();
      if (olvida) {
        olvida = false;
        mente.memoria(true);
      }
      midiendo = false;
      limpia();
      cel.length = 0;
      fundeAyer = 0;
      hoy.n = hoy.sub = ayer.n = ayer.sub = 0;
      for (const e of ents) {
        e.fun = 0;
        e.viejo = 0;
        e.c = -1;
        e.sit = null;
      }
      nE = 0;
      lejos = lejosA = 0;
      zoom = 1;
      paseo.x = paseo.y = 0;
      dedos.clear();
      pinza = null;
      onda = null;
      mano = false;
      demo = true;
      otraN = 0;
      peli = null;
      turno = aire = aireA = 0;
      encima = null;
      toque = null;
      trazando = false;
      primeraVez = true;
      vHalo = 0;
      hechos = 0;
      sec.classList.remove('dibujo-lista');
      pista(false);
      encuadra();
      cam.x = meta.x;
      cam.y = meta.y;
      cam.D = meta.D;
      cam.yaw = cam.pit = 0;
    };
    const api = {
      recibe() {
        deCero();
        const q = redonda(DEMOS[0][0]);
        trazos.push(q);
        celulasDe(q);
        for (const c of cel) {
          c.r = c.tr;
          c.act = 0;
        }
        recibido = true;
        red = fichas();
        subeTrazo();
        velo = 1;
        mueveTodo(0.001);
        pinta();
        return listaCelulas(cel.map((c) => [c.x, c.y, 2 * c.sem, c.r, c.h]));
      },
      entrega() {
        const l = cel.filter((c) => !c.muere).map((c) => [c.x, c.y, c.z + 2 * c.sem, c.r, c.h]);
        const es = ents
          .slice(0, nE)
          .filter((e) => e.c >= 0 && e.fun > 0.3)
          .sort((a, b) => a.k - b.k);
        for (const e of es) {
          for (const p of [...red, ...e.pts]) {
            if (l.length >= 6000) break;
            l.push([e.x + (p[0] - 128) * e.s, e.y + (128 - p[1]) * e.s, e.z, 4.3 * e.s, e.h]);
          }
        }
        return listaCelulas(l);
      },
      arranca(o = {}) {
        if (!o.sigue) {
          if (!recibido) deCero();
          recibido = false;
          solo = !!o.solo;
          alAcabar = o.alAcabar || null;
          avisado = false;
          velo = trazos.length ? 1 : 0;
          peli = pelicula();
          dormir = 0.01;
        }
        if (o.sigue && red.length && ents.some((e) => e.tf > 0 && !e.fin)) {
          percibe(true);
          if (!peli && !ia) reposo = 0;
        }
        if (!PRUEBA && !vivo) {
          ta = performance.now();
          vivo = requestAnimationFrame(bucle);
        }
      },
      sin(si) {
        exa?.acaba();
        if (si !== olvida) {
          if (muro) limpia();
          tocaVisitante();
        }
        quitaMemoria(si);
      },
      quitado: () => olvida,
      pulso: () => mente.pulso(),
      dentro(si) {
        if (si === $('panel').hidden) abre(si);
      },
      examen: (a) => examen(a),
      // trozos literales de lo que está corriendo, con un número que se puede tocar
      codigo: () => [
        {
          titulo: 'La red mira tu trazo',
          fichero: 'dibujo/fuente/motor/motor.c',
          texto: CODIGO_DIBUJO.motor,
          mando: {
            busca: 'memoria=1',
            min: 0,
            max: 1,
            paso: 1,
            valor: olvida ? 0 : 1,
            pon(v) {
              api.sin(!+v);
            },
          },
        },
        {
          titulo: 'Se pone nota antes de enseñarte nada',
          fichero: 'dibujo/fuente/pieza/p_mente_real.js y dibujo/fuente/motor/trabajador.js',
          texto: CODIGO_DIBUJO.juicio,
          mando: {
            busca: 'intentos=32',
            min: 1,
            max: mente.ramas,
            paso: 1,
            valor: mente.intentos,
            pon(v) {
              cambiaIntentos(+v);
            },
          },
        },
      ],
      para() {
        if (vivo) cancelAnimationFrame(vivo);
        vivo = 0;
        mente.para();
      },
      quita() {
        api.para();
        mente.mata();
        corta.abort();
        clearTimeout(tr);
        clearTimeout(tRango);
        clearTimeout(tInt);
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        sec.innerHTML = '';
        sec.classList.remove('dibujo-raiz', 'dibujo-lista', 'dibujo-con-panel', 'dibujo-lejos');
      },
    };
    if (PRUEBA)
      window.PRUEBA_DIBUJO = {
        avanza(s, h = 1 / 30) {
          for (let t = 0; t < s; t += h) cuadro(h);
          tTodo();
        },
        ocupada: () => mente.ocupada(),
        pide,
        trazo(p) {
          if (tocaVisitante()) limpia();
          empiezaTrazo(p[0]);
          for (const q of redonda(p)) sigueTrazo(q);
          acabaTrazo();
        },
        verTodo: () => boton(true),
        cerca: () => boton(false),
        elige: (n) => elige(ents.find((e) => ES[e.c] === n && e.v === 0)),
        abre,
        otra,
        set esc(v) {
          esc = v;
          medidas();
        },
        get estado() {
          return {
            T,
            nE,
            hechos,
            red: red.length,
            cel: cel.length,
            hoy: hoy.n,
            ia: ia && ES[ia.c],
            top: orden()
              .slice(0, 5)
              .map((c) => ES[c] + ' ' + prob[c].toFixed(2))
              .join(', '),
            D: cam.D,
            lejos,
          };
        },
        api,
      };

    // ---------- el examen, aquí y ahora ----------
    // 512 dibujos de otras personas que la red no ha visto. De cada uno ve la mitad, dice qué es y
    // lo termina. Primero con memoria y luego sin ella, el mismo tiempo.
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
                for (let k = 0; k < d.pts.length; k += 3)
                  pon(e, d.pts[k], d.pts[k + 1], d.pts[k + 2]);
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
    // un cuadro que pasa por todos los dibujos que hará falta más tarde, para que la tarjeta los
    // tenga hechos (calma.js). Deja las cuentas como estaban
    await CALMA.calienta(
      gl,
      () => {
        const a = [nE, nTru, nPin, fundeAyer, vHalo, velo, hoy.n, ayer.n];
        nE = nTru = nPin = fundeAyer = vHalo = hoy.n = ayer.n = 1;
        velo = 0;
        try {
          pinta();
        } finally {
          [nE, nTru, nPin, fundeAyer, vHalo, velo, hoy.n, ayer.n] = a;
          hoy.sub = ayer.sub = 0;
        }
      },
      () => !vivo,
    );
    await pausa();
    return api;
  }
  // Qué cree la red que es un dibujo a medias, calculado al preguntar, con un trabajador aparte.
  // trazos: [[x,y,x,y…]…] en 0..255; n: cuántos puntos ve.
  // El dibujo se encaja entero en la hoja y luego se corta, igual que en el examen
  let ojo = null;
  const mira = (trazos, n = 1e9) => {
    if (!ojo) {
      const url = URL.createObjectURL(
          new Blob(['(' + TRABAJADOR_DIBUJO + ')()'], { type: 'text/javascript' }),
        ),
        w = new Worker(url);
      ojo = { w, fila: [] };
      w.postMessage({ tipo: 'iniciar', pesos: RED_DIBUJO.datos, wasm: WASM_DIBUJO, ramas: 1 });
      w.onmessage = ({ data: d }) => {
        if (d.tipo === 'clases') ojo.fila.shift()(d.probs);
      };
    }
    const p = [];
    for (const t of trazos)
      for (let i = 0; i < t.length; i += 2) p.push([t[i], t[i + 1], i ? 0 : 1]);
    const X = p.map((q) => q[0]),
      Y = p.map((q) => q[1]),
      a = Math.min(...X),
      b = Math.min(...Y),
      c = Math.max(...X),
      d = Math.max(...Y),
      e = 170 / Math.max(c - a, d - b, 1),
      f = new Float32Array(3 * Math.min(n, p.length, 159));
    for (let i = 0; 3 * i < f.length; i++)
      f.set(
        [
          (X[i] - a) * e + 128 - ((c - a) * e) / 2,
          (Y[i] - b) * e + 128 - ((d - b) * e) / 2,
          p[i][2],
        ],
        3 * i,
      );
    return new Promise((si) => {
      ojo.fila.push((pr) =>
        si(
          [...pr.keys()]
            .sort((x, y) => pr[y] - pr[x])
            .slice(0, 3)
            .map((k) => ({ clase: k, nombre: RED_DIBUJO.ES[k], p: pr[k] })),
        ),
      );
      ojo.w.postMessage({ tipo: 'prefijo', v: 1, puntos: f });
    });
  };
  const quita = () => {
      mia++;
      montando = null;
      for (const f of deshaz.splice(0)) f();
      P?.quita();
      P = null;
    },
    pon = (s) =>
      (montando ??= (async () => {
        const yo = ++mia,
          tirar = (deshaz = [
            () => {
              s.innerHTML = '';
              s.classList.remove('dibujo-raiz', 'dibujo-lista', 'dibujo-con-panel', 'dibujo-lejos');
            },
          ]),
          pausa = async () => {
            if (CALMA.harta) await CALMA.cede();
            if (yo !== mia) throw 'fuera';
          };
        try {
          P = await monta(
            s,
            async (o) => {
              quita();
              if ((await pon(s)) !== false && o) P.arranca(o);
            },
            pausa,
            tirar,
          );
          tirar.length = 0;
        } catch (e) {
          for (const f of tirar.splice(0)) f();
          if (e !== 'fuera') throw e;
          return false;
        }
      })()); // si el aparato pierde la imagen y la recupera, se monta de nuevo
  window.PIEZAS.dibujo = {
    monta: pon,
    arranca(o) {
      P?.arranca(o);
    },
    para() {
      P?.para();
    },
    quita,
    recibe() {
      return P ? P.recibe() : { n: 0, xyr: new Float32Array(0), tono: new Float32Array(0) };
    },
    entrega() {
      return P ? P.entrega() : { n: 0, xyr: new Float32Array(0), tono: new Float32Array(0) };
    },
    pesos() {
      return pesosDibujo();
    },
    pesosAsi,
    // la ingeniería, a la vista: contrato en GUIA.md
    sin(si) {
      P?.sin(!!si);
    },
    quitado() {
      return !!P?.quitado();
    },
    pulso() {
      return P ? P.pulso() : { ops: 0, hilos: 0, dibujos: 0 };
    },
    codigo() {
      return P ? P.codigo() : [];
    },
    dentro(si) {
      P?.dentro(!!si);
    },
    mira,
    examen(avisa) {
      return P ? P.examen(avisa) : { fin: Promise.resolve(null), corta() {} };
    },
  };
})();
