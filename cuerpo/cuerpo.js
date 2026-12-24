// «Cuerpo», la pieza que anda. Todo en un fichero: manada, escena, motor (C++ compilado), números
// entrenados, obrero y pieza.
// Las fuentes sueltas y el entrenador están en fuentes/ y entrenamiento/.
(() => {
  // ===== manada.js =====
  // La manada: cientos de criaturas dibujadas de una vez. Las posturas llegan de los obreros en una
  // textura
  // y la tarjeta gráfica dobla cada pata. Comparte cámara, bruma y suelo con la protagonista.
  function creaManada({ gl, prog, guarda, COMUN, pega, movil, NC }) {
    const NB = 19,
      ANCHO = NB * 2,
      MAXG = 4;
    let N = 0,
      tPose = null,
      tForma = null,
      forma = null,
      grupos = [],
      base = [];
    const POSE = `
      uniform highp sampler2D tPose, tForma;
      uniform vec4 mz, pa, pb;
      uniform float dummy;
      int fila, gru;
      float mm;
      vec4 fo, fp;
      void criatura(float id) {
        gru = int(id) / 65536;
        fila = (int(id) % 65536) / 8;
        fo = texelFetch(tForma, ivec2(0, fila), 0);
        fp = texelFetch(tForma, ivec2(1, fila), 0);
        mm = mz[gru];
      }
      void pieza(int j, out vec3 p, out vec4 q, out float f) {
        int a = fila + int(pa[gru]), b = fila + int(pb[gru]);
        vec4 A = texelFetch(tPose, ivec2(j * 2, a), 0),
             A1 = texelFetch(tPose, ivec2(j * 2 + 1, a), 0),
             B = texelFetch(tPose, ivec2(j * 2, b), 0),
             B1 = texelFetch(tPose, ivec2(j * 2 + 1, b), 0);
        float m = distance(A.xyz, B.xyz) > 1.5 ? 1. : mm;
        vec4 u = vec4(A.w, A1.xyz), v = vec4(B.w, B1.xyz);
        if (dot(u, v) < 0.) u = -u;
        q = normalize(mix(u, v, m));
        p = mix(A.xyz, B.xyz, m);
        f = B1.w;
      }
      vec3 ejeX(vec4 q) {
        return vec3(1. - 2. * (q.y * q.y + q.z * q.z), 2. * (q.x * q.y + q.w * q.z),
                    2. * (q.x * q.z - q.w * q.y));
      }
      vec3 ejeY(vec4 q) {
        return vec3(2. * (q.x * q.y - q.w * q.z), 1. - 2. * (q.x * q.x + q.z * q.z),
                    2. * (q.y * q.z + q.w * q.x));
      }
      // las que se cruzan entre la cámara y la protagonista se vuelven casi transparentes
      float aparta(vec3 p) {
        vec3 c = aVista(p), h = aVista(cor.xyz);
        float d = length(c.xy / max(-c.z, .1) - h.xy / max(-h.z, .1)) * max(-h.z, .1);
        float cer = 1. - smoothstep(7., 10., -h.z),
              del = 1. - smoothstep(-h.z - .25, -h.z + .35, -c.z);
        return mix(1., mix(1., smoothstep(.7, 1.9, d), del), cer);
      }
      // las de detrás y las del borde de arriba se oscurecen: siguen siendo macizas, pero no compiten
      float tras(vec3 p) {
        vec3 c = aVista(p), h = aVista(cor.xyz);
        vec4 q = aClip(c);
        float d = length(c.xy / max(-c.z, .1) - h.xy / max(-h.z, .1)) * max(-h.z, .1),
              cer = 1. - smoothstep(6., 9., -h.z), at = smoothstep(-h.z - .25, -h.z + .35, -c.z);
        return mix(1., mix(.20, 1., smoothstep(.5, 1.7, d)), cer * at) * mix(1., .62, cer) *
               mix(1., .16, smoothstep(.76, .95, q.y / q.w)) ${movil ? '' : '*mix(1.,.30,smoothstep(.84,.96,q.x/q.w)*(1.-smoothstep(.30,.55,abs(q.y/q.w))))'};
      }
      float cercania(vec3 p) {
        vec3 v = aVista(p);
        vec4 q = aClip(v);
        float w = -v.z, h = -aVista(cen.xyz).z;
        return ${movil ? 'smoothstep(-.36,-.02,q.y/q.w)' : 'smoothstep(-.72,-.38,q.y/q.w)'} * mix(smoothstep(.74, 1.08, w / max(h, .1)),
                             smoothstep(.42, .52, w / max(h, .1)), smoothstep(7., 10., h));
      }
      float niebla(float w) {
        return exp(-pow(max(0., w - cen.w + .4) / NIE, 2.) * .9);
      }`;
    const conNiebla = (s) => s.replace(/NIE/g, 'res.w');
    const malla = (lados, aros) => {
      const v = guarda('VertexArray', gl.createVertexArray()),
        b = guarda('Buffer', gl.createBuffer()),
        e = guarda('Buffer', gl.createBuffer());
      gl.bindVertexArray(v);
      const d = new Uint16Array(lados * (aros - 1) * 6);
      let o = 0;
      for (let j = 0; j < aros - 1; j++)
        for (let i = 0; i < lados; i++) {
          const a = j * (lados + 1) + i,
            c = a + lados + 1;
          d[o++] = a;
          d[o++] = a + 1;
          d[o++] = c;
          d[o++] = c;
          d[o++] = a + 1;
          d[o++] = c + 1;
        }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, e);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, d, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, 24000, gl.DYNAMIC_DRAW);
      gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(0, 1);
      gl.bindVertexArray(null);
      return { v, b, n: o, lados, aros, a: new Float32Array(6000), k: 0 };
    };
    const cerca = malla(movil ? 9 : 12, movil ? 18 : 24),
      lejos = malla(movil ? 5 : 6, movil ? 10 : 12),
      centros = malla(1, 2),
      pies = (() => {
        const v = guarda('VertexArray', gl.createVertexArray()),
          b = guarda('Buffer', gl.createBuffer());
        gl.bindVertexArray(v);
        gl.bindBuffer(gl.ARRAY_BUFFER, b);
        gl.bufferData(gl.ARRAY_BUFFER, 24000, gl.DYNAMIC_DRAW);
        gl.enableVertexAttribArray(0);
        gl.vertexAttribPointer(0, 1, gl.FLOAT, false, 0, 0);
        gl.bindVertexArray(null);
        return { v, b, a: new Float32Array(6000), k: 0 };
      })();
    // una pata entera: curva suave por la cadera, las dos rodillas y el pie
    const pPata = prog(
      conNiebla(`
        ${COMUN}${POSE}layout(location = 0) in float id;
        uniform vec2 tam;
        out vec3 nv, vp;
        out vec4 k;
        out float rp;
        out float fr;
        flat out float sem;
        void main() {
          int L1 = int(tam.x) + 1, i = gl_VertexID % L1, r = gl_VertexID / L1;
          criatura(id);
          int pata = int(id) % 8, j = 1 + pata * 3;
          vec3 a, b, c;
          vec4 qa, qb, qc;
          float fa, fb, fc;
          pieza(j, a, qa, fa);
          pieza(j + 1, b, qb, fb);
          pieza(j + 2, c, qc, fc);
          vec3 xa = ejeX(qa), xb = ejeX(qb), xc = ejeX(qc);
          vec3 H = a - xa * fo.y * .5, K = .5 * (a + xa * fo.y * .5 + b - xb * fo.z * .5),
               J = .5 * (b + xb * fo.z * .5 + c - xc * fo.w * .5), F = c + xc * fo.w * .5;
          vec3 M1 = mix(H, K, .62), M2 = mix(K, J, .42), M3 = mix(K, J, .58), M4 = mix(J, F, .40);
          float s = float(r) / (tam.y - 1.) * 3.02 - .02;
          vec3 P, T;
          float u = clamp(s, -.02, 3.);
          if (u < .62) {
            P = mix(H, K, u);
            T = K - H;
          } else if (u < 1.42) {
            float t = (u - .62) / .8;
            P = mix(mix(M1, K, t), mix(K, M2, t), t);
            T = mix(K - M1, M2 - K, t);
          } else if (u < 1.58) {
            P = mix(K, J, u - 1.);
            T = J - K;
          } else if (u < 2.40) {
            float t = (u - 1.58) / .82;
            P = mix(mix(M3, J, t), mix(J, M4, t), t);
            T = mix(J - M3, M4 - J, t);
          } else {
            P = mix(J, F, u - 2.);
            T = F - J;
          }
          float e = fp.x, R = mix(.070, .050, smoothstep(0., 1., u));
          R = mix(R, .041, smoothstep(1., 2., u));
          R = mix(R, .027, smoothstep(2., 2.6, u));
          R += .013 * exp(-pow((u - 2.90) / .13, 2.)) + .010 * exp(-pow((u - 1.) / .16, 2.)) +
               .007 * exp(-pow((u - 2.) / .14, 2.));
          R *= e;
          if (r == int(tam.y) - 1) {
            R = 0.;
            P += normalize(T) * .022 * e;
          }
          if (r == 0) {
            vec3 cc;
            vec4 cq;
            float cf;
            pieza(0, cc, cq, cf);
            if (fa >= .5 && distance(cc, H) < fo.x * 1.6) P = mix(H, cc, .45);
            R *= 1.25;
          }
          T = normalize(T);
          vec3 y =
              mix(ejeY(qa), mix(ejeY(qb), ejeY(qc), smoothstep(1.7, 2.3, u)), smoothstep(.7, 1.3, u));
          vec3 X = normalize(y - T * dot(y, T)), Y = cross(T, X);
          float an = float(i) / tam.x * 6.28318;
          vec3 n = X * cos(an) + Y * sin(an);
          if (R == 0.) n = T;
          vec3 v0 = aVista(P);
          float w = -v0.z, px = R * res.z / max(w, .1), g = max(1., .75 / max(px, .05));
          if (R > 0.) R *= g;
          vec3 p = P + n * R, v = aVista(p);
          nv = vec3(dot(n, gx.xyz), dot(n, gy.xyz), dot(n, gz.xyz));
          vp = v;
          rp = R * res.z / max(w, .1);
          sem = fp.z;
          vec3 pc;
          vec4 qc0;
          float fc0;
          pieza(0, pc, qc0, fc0);
          float vis = aparta(pc) * cercania(pc);
          fr = abs(dot(T, normalize(P - ojo.xyz)));
          k = vec4(u, float(i) / tam.x, smoothstep(.10, .45, vis) / g,
                   niebla(w) * tras(pc) * mix(.10, 1., vis));
          gl_Position = vis < .12 ? vec4(2, 2, 2, 1) : aClip(v);
        }`),
      `
        ${COMUN}uniform sampler2D tRuido;
        uniform float fino;
        in vec3 nv, vp;
        in vec4 k;
        in float rp;
        in float fr;
        flat in float sem;
        out vec4 o;
        float hh(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        void main() {
          vec3 n = normalize(nv), V = normalize(-vp);
          float c = max(0., dot(n, V)), x = sqrt(max(0., 1. - c * c)), px = (1. - x) * rp,
                dif = max(0., dot(n, LV));
          vec3 t = tinte(.18 + .42 * sem + .22 * k.x / 3.);
          float cel = 0., nuc = 0.;
          if (fino > .5 && rp > 5.) {
            vec2 g = vec2(k.x * 7.5, k.y * 7.), b = floor(g), f = g - b;
            float D1 = 9., D2 = 9.;
            vec2 q1 = f;
            for (int j = -1; j < 2; j++)
              for (int i = -1; i < 2; i++) {
                vec2 q = b + vec2(i, j);
                q.y = mod(q.y, 7.);
                vec2 d = vec2(i, j) + .5 + (vec2(hh(q + sem), hh(q.yx + sem + 3.)) - .5) * .7 - f;
                float D = dot(d, d);
                if (D < D1) {
                  D2 = D1;
                  D1 = D;
                  q1 = d;
                } else if (D < D2)
                  D2 = D;
              }
            float e = sqrt(D2) - sqrt(D1), ve = smoothstep(5., 14., rp);
            cel = (1. - smoothstep(0., .22, e)) * ve;
            nuc = (1. - smoothstep(.12, .24, length(q1))) * ve;
          }
          float pu = mix(1., .20, smoothstep(.45, .90, fr)),
                li = smoothstep(.62, 1., x) * (.35 + .85 * dif) * pu,
                es = pow(max(0., dot(reflect(-LV, n), V)), 36.) * pu;
          vec3 r =
              t * (.03 + .17 * dif * dif) * (1. - .5 * cel) + t * nuc * (.22 + .40 * dif) +
              t * cel * .10 +
              mix(vec3(.10, .34, 1.), vec3(.40, .80, 1.), dif) * (li * .62 + pow(x, 5.) * .16 * pu) +
              vec3(.8, .94, 1.) * es * .12;
          r *= .42 + .58 * tie.w;
          float B = k.w, a = smoothstep(0., 1.2, px + .35) * k.z * smoothstep(.0, .20, k.x);
          o = vec4((r * B + vec3(.0016, .0011, .0095) * (1. - B)) * a, a);
        }`,
    );
    // el centro: una célula grande, con un núcleo que mira hacia la luz
    const pCentro = prog(
      conNiebla(`
        ${COMUN}${POSE}layout(location = 0) in float id;
        out vec2 uv;
        flat out vec4 K;
        flat out vec3 nu;
        flat out float R;
        flat out float som;
        void main() {
          criatura(id);
          vec3 p;
          vec4 q;
          float f;
          pieza(0, p, q, f);
          R = fo.x * .98;
          vec3 v = aVista(p);
          float w = -v.z, px = R * res.z / max(w, .1);
          uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
          float ext = 1.35;
          v.xy += uv * R * ext;
          uv *= ext;
          v.z += R * .55;
          vec3 l = normalize(luz.xyz - p + vec3(0, 0, .2));
          nu = vec3(dot(l, gx.xyz), dot(l, gy.xyz), dot(l, gz.xyz));
          float vis = aparta(p) * cercania(p);
          K = vec4(px, fp.z, niebla(w), smoothstep(.10, .45, vis));
          som = tras(p) * mix(.10, 1., vis);
          gl_Position = vis < .12 ? vec4(2, 2, 2, 1) : aClip(v);
        }`),
      `
        ${COMUN}uniform sampler2D tRuido;
        in vec2 uv;
        flat in vec4 K;
        flat in vec3 nu;
        flat in float R;
        flat in float som;
        out vec4 o;
        void main() {
          float d = length(uv), aa = 1.4 / max(K.x, 1.);
          float halo = exp(-max(0., d - .35) * 4.6);
          float m = 1. - smoothstep(1. - aa, 1. + aa * .5, d);
          d = min(d, 1.);
          float z = sqrt(1. - d * d);
          vec3 n = vec3(uv, z);
          float dif = max(0., dot(n, LV)), rim = pow(d, 7.) * smoothstep(1., .97, d);
          vec2 c = uv - nu.xy * .34;
          float nd = length(c), ver = smoothstep(5., 30., K.x);
          float g = 1.;
          if (K.x > 12.) {
            vec2 q = uv * (.7 + .3 * d * d);
            g = mix(1., .45 + 1.05 * texture(tRuido, q * .21 + K.yy * vec2(3.1, 7.7) + tie.x * .004).r,
                    smoothstep(12., 40., K.x));
          }
          float t = (.8 + .2 * sin(tie.x * 1.3 + K.y * 40.)) * (.06 + .94 * tie.w);
          vec3 col = tinte(.10 + .30 * K.y) * (.02 + .09 * dif) * g * g +
                     vec3(.12, .40, 1.) * rim * (.45 + 1.0 * dif) +
                     mix(vec3(.10, .34, 1.), vec3(.35, .75, 1.), dif) * pow(d, 3.) * .11;
          col += vec3(.16, .50, 1.) * exp(-nd * nd * 9.) * .24 * t +
                 vec3(.62, .90, 1.) * exp(-nd * nd * mix(16., 60., ver)) * 1.25 * t;
          col += vec3(.85, .96, 1.) * pow(max(0., dot(reflect(-LV, n), vec3(0, 0, 1))), 40.) * .12;
          col *= .55 + .45 * tie.w;
          float B = K.z, lejos = pow(B, .55) * (.25 + .75 * tie.w);
          vec3 aire = vec3(.05, .20, .72) * halo * .10 * lejos * (1. - m);
          vec3 r = col * B + vec3(.0016, .0011, .0095) * (1. - B) +
                   vec3(.30, .66, 1.) * exp(-nd * nd * 22.) * max(0., lejos - B) * .9;
          o = vec4((r * m + aire) * som + vec3(.003, .010, .042) * m * (1. - som), m * .96) * K.w;
          if (m < .004) {
            if (halo < .02) discard;
            gl_FragDepth = 1.;
          } else
            gl_FragDepth = gl_FragCoord.z;
        }`,
    );
    // cada pie que apoya enciende las células que pisa
    const pPies = prog(
      `
        ${COMUN}${POSE.replace('NIE', '3.')}layout(location = 0) in float id;
        uniform float lado, dt;
        flat out vec2 f;
        void main() {
          criatura(id);
          vec3 c;
          vec4 q;
          float t;
          pieza(3 + (int(id) % 8) * 3, c, q, t);
          vec3 F = c + ejeX(q) * fo.w * .5;
          f = vec2(t >= 2. ? 1. : 0., dt);
          vec2 g = fract(F.xy / lado + .5);
          gl_Position = vec4(t >= 2. ? g * 2. - 1. : vec2(9), 0, 1);
          gl_PointSize = ${((NC / 24) * 0.62).toFixed(2)};
        }`,
      `
        flat in vec2 f;
        out vec4 o;
        void main() {
          vec2 d = gl_PointCoord * 2. - 1.;
          float r = dot(d, d);
          if (r > 1.) discard;
          float a = exp(-r * 4.5);
          o = vec4(a * .62, a * f.y * 2.6, 0, exp(-r * 7.) * .8);
        }`,
    );
    const texF = (w, h) => {
      const t = gl.createTexture();
      pega(0, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, w, h, 0, gl.RGBA, gl.FLOAT, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      return t;
    };
    const prepara = (m) => {
      N = 0;
      base = [];
      for (const g of m.grupos) {
        base.push(N);
        N += g.formas.length / 8;
      }
      if (!N) return false;
      tPose = texF(ANCHO, N * 2);
      tForma = texF(2, N);
      forma = new Float32Array(N * 8);
      m.grupos.forEach((g, i) => forma.set(g.formas, base[i] * 8));
      pega(0, tForma);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 2, N, gl.RGBA, gl.FLOAT, forma);
      grupos = m.grupos.map(() => ({ v: 0, par: 0 }));
      return true;
    };
    const mz = new Float32Array(4),
      pa = new Float32Array(4),
      pb = new Float32Array(4),
      orden = [];
    const pon = (p) => {
      gl.useProgram(p.p);
      gl.uniform4fv(p.u.mz, mz);
      gl.uniform4fv(p.u.pa, pa);
      gl.uniform4fv(p.u.pb, pb);
      gl.uniform1i(p.u.tPose, 9);
      gl.uniform1i(p.u.tForma, 10);
    };
    return {
      // sube posturas nuevas y elige qué se ve. ojo, g: cámara; foco: proyección
      prepara(m, ojo, g, foco, centro) {
        if (!m || !m.grupos.length || m.grupos.some((x) => !x || !x.B)) {
          cerca.k = lejos.k = centros.k = pies.k = 0;
          return;
        }
        if (!tPose && !prepara(m)) return;
        m.grupos.forEach((x, i) => {
          const e = grupos[i],
            n = x.formas.length / 8;
          if (e.v !== x.version) {
            pega(0, tPose);
            const d = x.primero * 4 * NB * 8,
              h = Math.min(n, x.n);
            if (!e.v) {
              gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, base[i], ANCHO, h, gl.RGBA, gl.FLOAT, x.B, d);
              gl.texSubImage2D(
                gl.TEXTURE_2D,
                0,
                0,
                N + base[i],
                ANCHO,
                h,
                gl.RGBA,
                gl.FLOAT,
                x.B,
                d,
              );
            } else {
              e.par ^= 1;
              gl.texSubImage2D(
                gl.TEXTURE_2D,
                0,
                0,
                e.par * N + base[i],
                ANCHO,
                h,
                gl.RGBA,
                gl.FLOAT,
                x.B,
                d,
              );
              if (x.version - e.v > 1)
                gl.texSubImage2D(
                  gl.TEXTURE_2D,
                  0,
                  0,
                  (e.par ^ 1) * N + base[i],
                  ANCHO,
                  h,
                  gl.RGBA,
                  gl.FLOAT,
                  x.A,
                  d,
                );
            }
            e.v = x.version;
          }
          mz[i] = Math.min(1, x.mez);
          pb[i] = e.par * N;
          pa[i] = (e.par ^ 1) * N;
        });
        cerca.k = lejos.k = centros.k = pies.k = 0;
        let no = 0;
        m.grupos.forEach((x, i) => {
          const h = Math.min(x.formas.length / 8, x.n),
            B = x.B,
            d = x.primero * 4 * NB * 8;
          for (let c = 0; c < h; c++) {
            const o = d + c * NB * 8,
              X = B[o] - ojo[0],
              Y = B[o + 1] - ojo[1],
              Z = B[o + 2] - ojo[2],
              w = -(X * g[6] + Y * g[7] + Z * g[8]),
              f = base[i] + c,
              L = forma[f * 8 + 5],
              id = i * 65536 + f * 8;
            const px = B[o] - centro[0],
              py = B[o + 1] - centro[1];
            if (px * px + py * py < 132 && pies.k + L < 5990)
              for (let l = 0; l < L; l++) pies.a[pies.k++] = id + l;
            if (w < 0.3) continue;
            const a = X * g[0] + Y * g[1] + Z * g[2],
              b = X * g[3] + Y * g[4] + Z * g[5];
            if (
              Math.abs(a) * foco[0] > w + 1.1 * foco[0] ||
              Math.abs(b * foco[1] + foco[2] * w) > w + 1.1 * foco[1]
            )
              continue;
            const q = orden[no] || (orden[no] = {});
            no++;
            q.w = w;
            q.id = id;
            q.L = L;
          }
        });
        const vis = orden.slice(0, no).sort((a, b) => b.w - a.w);
        const corte = foco[1] * 3.1;
        for (const q of vis) {
          centros.a[centros.k++] = q.id;
          const M = q.w < corte ? cerca : lejos;
          if (M.k + q.L < 5990) for (let l = 0; l < q.L; l++) M.a[M.k++] = q.id + l;
        }
        for (const M of [cerca, lejos, centros, pies])
          if (M.k) {
            gl.bindBuffer(gl.ARRAY_BUFFER, M.b);
            gl.bufferSubData(gl.ARRAY_BUFFER, 0, M.a, 0, M.k);
          }
        pega(9, tPose);
        pega(10, tForma);
      },
      pisa(lado, dt) {
        if (!pies.k) return;
        gl.blendFunc(gl.ONE, gl.ONE);
        pon(pPies);
        gl.uniform1f(pPies.u.lado, lado);
        gl.uniform1f(pPies.u.dt, dt);
        gl.bindVertexArray(pies.v);
        gl.drawArrays(gl.POINTS, 0, pies.k);
      },
      dibuja() {
        if (!centros.k) return;
        gl.enable(gl.DEPTH_TEST);
        gl.depthMask(true);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
        pon(pCentro);
        gl.bindVertexArray(centros.v);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, centros.k);
        gl.enable(gl.CULL_FACE);
        gl.cullFace(gl.BACK);
        pon(pPata);
        for (const M of [lejos, cerca])
          if (M.k) {
            gl.uniform2f(pPata.u.tam, M.lados, M.aros);
            gl.uniform1f(pPata.u.fino, M === cerca ? 1 : 0);
            gl.bindVertexArray(M.v);
            gl.drawElementsInstanced(gl.TRIANGLES, M.n, gl.UNSIGNED_SHORT, 0, M.k);
          }
        gl.disable(gl.CULL_FACE);
        gl.depthMask(false);
      },
      quita() {
        if (tPose) {
          gl.deleteTexture(tPose);
          gl.deleteTexture(tForma);
        }
      },
      get n() {
        return centros.k;
      },
    };
  }

  // ===== escena.js =====
  // «Cuerpo», visto al microscopio de campo oscuro: una gran célula con patas de células de
  // cristal,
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
    if (
      !gl.getExtension('EXT_color_buffer_float') &&
      !gl.getExtension('EXT_color_buffer_half_float')
    )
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
    // radio de la envoltura a lo largo de cada segmento, sin contar uniones (f: 0 junto al centro,
    // 1 en la punta)
    const VIS = [0.24, 0.082, 0.053, 0.034];
    const vientre = (tipo, f) =>
      tipo === 3
        ? 1 - 0.26 * suave(0.05, 0.62, f) + 0.46 * suave(0.7, 0.97, f)
        : 1 + (tipo === 1 ? 0.1 : 0.14) * Math.sin(Math.PI * lim(f, 0, 1));
    // reparte 24 células grandes (una por cada número de la memoria), relleno y gránulos dentro de
    // un segmento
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
                        ((((cz + r + p) % p) * p + ((cy + q + p) % p)) * p + ((cx + s + p) % p)) *
                        3,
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

    // Dónde está el centro de cada célula del suelo y cuánto empuja a sus vecinas (crece al
    // pisarla).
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

    // Curva de una pata: segmentos con las articulaciones redondeadas (la misma cuenta se hace en
    // JS para las células).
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

    // Célula de cristal: pared de luz, interior translúcido, núcleo, y la luz que se concentra en
    // el lado contrario.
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

    // Cilios: un vello de luz que late en ola alrededor del centro. Solo se ve de perfil, como en
    // el microscopio.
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
              1 /
              (Math.hypot(pv[k] * R - nu[0], pv[k + 1] * R - nu[1], pv[k + 2] * R - nu[2]) || 1),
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

  // ===== motor.js =====
  // El motor (física y red en C++) compilado para el navegador, y los dos trozos de red.h que se
  // enseñan en la página.
  const MOTOR_CUERPO =
    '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AEGcywJq/QkCACAq/QAEACIr/eYBICL95AEhIiAAQZjLAmr9CQIAICv95gEgI/3kASEjIABBlMsCav0JAgAgK/3mASAk/eQBISQgAEGQywJq/QkCACAr/eYBICX95AEhJSAAQYzLAmr9CQIAICv95gEgJv3kASEmIABBiMsCav0JAgAgK/3mASAn/eQBIScgAEGEywJq/QkCACAr/eYBICj95AEhKCAAQYDLAmr9CQIAICv95gEgKf3kASEpICpBEGohKiAdQYACaiIAIR0gAA0ACyAhICL9CwRwICEgI/0LBGAgISAk/QsEUCAhICX9CwRAICEgJv0LBDAgISAn/QsEICAhICj9CwQQICEgKf0LBAAgIEEgaiEgIB9BB0chACAfQQFqIR8gAA0AC0EAIR0DQCACQYCFAmogHUEEdGr9AAQAIStDAAAAACELQQAhAANAIAIgK/0LBCAgAkEgaiAAQQNxQQJ0cioCACALkiELIABBAWoiAEEERw0ACyAdQQJ0QZCPsocAaiIAIAAqAgAgC5I4AgAgHUEBaiIdQRpHDQALIB5BMCACQYCFAmpBGkGQ6LGHABCygICAAEEAIR9B5NKyhwAhIANAIAJBgP0BaiAfQQd0aiIh/QAEcCEiICH9AARgISMgIf0ABFAhJCAh/QAEQCElICH9AAQwISYgIf0ABCAhJyAh/QAEECEoICH9AAQAISkgAkGAhQJqIR1BACEqA0AgICAqaiIAQZzkAWr9CQIAIB39AAQAIiv95gEgIv3kASEiIABBmOQBav0JAgAgK/3mASAj/eQBISMgAEGU5AFq/QkCACAr/eYBICT95AEhJCAAQZDkAWr9CQIAICv95gEgJf3kASElIABBjOQBav0JAgAgK/3mASAm/eQBISYgAEGI5AFq/QkCACAr/eYBICf95AEhJyAAQYTkAWr9CQIAICv95gEgKP3kASEoIABBgOQBav0JAgAgK/3mASAp/eQBISkgHUEQaiEdICpBwAFqIipBgCdHDQALICEgIv0LBHAgISAj/QsEYCAhICT9CwRQICEgJf0LBEAgISAm/QsEMCAhICf9CwQgICEgKP0LBBAgISAp/QsEACAgQSBqISAgH0EFRyEAIB9BAWohHyAADQALQQAhHSAXQYAGbCEgA0AgAkGA/QFqIB1BBHQiAGoiKiAyIDIgMiAbICBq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Y29uc3QmLCBpbnQsIGZsb2F0IHZlY3Rvcls0XSBjb25zdCAoKikgWzMyXSwgZmxvYXQgdmVjdG9yWzRdIGNvbnN0KiwgZmxvYXQgdmVjdG9yWzRdIGNvbnN0ICgqKSBbMjRdLCBmbG9hdCB2ZWN0b3JbNF0gKCopIFsyNF0sIGZsb2F0IHZlY3Rvcls0XSAoKikgWzJdLCBQYXNvJikyRmdyYWQoZmxvYXQgdmVjdG9yWzRdIGNvbnN0KiwgaW50LCBmbG9hdCB2ZWN0b3JbNF0gY29uc3QqLCBpbnQsIGZsb2F0KikzSW11bHN1bWEoZmxvYXQgdmVjdG9yWzRdIGNvbnN0KiwgaW50LCBmbG9hdCBjb25zdCosIGludCwgZmxvYXQgdmVjdG9yWzRdKik0CHJvZGlsbGFzNQVyaXRtbzYDdGljNw9NdW5kbzo6cHJlbWlhKCk4EEN1ZXJwbzo6cGxhbm9zKCk5HUN1ZXJwbzo6c3VicGFzbyhmbG9hdCwgZmxvYXQpOgVsYW56YTsWTXVuZG86Om1ldGExKGludCwgaW50KQcSAQAPX19zdGFja19wb2ludGVyCRECAAcucm9kYXRhAQUuZGF0YQA4CXByb2R1Y2VycwEMcHJvY2Vzc2VkLWJ5AQxVYnVudHUgY2xhbmcRMTguMS4zICgxdWJ1bnR1MSkAQg90YXJnZXRfZmVhdHVyZXMEKwtidWxrLW1lbW9yeSsPbXV0YWJsZS1nbG9iYWxzKwhzaWduLWV4dCsHc2ltZDEyOA==';
  const CODIGO_CUERPO = {
    oye: 'static float NERVIO = 1.00f;  // 1: se oyen entre ellas. 0: mensajes cortados\n\n// Lo que oye una pieza: la memoria de la que la sujeta y la de las que cuelgan\n// de ella. Hacia dónde hay que ir solo lo sabe el centro: a las patas les tiene\n// que llegar por aquí, de tramo en tramo.\nstatic void escucha(int b, int L, const vf s[][MEM], const vf *unida,\n                    vf *arriba, vf *abajo) {\n  for (int k = 0; k < MEM; k++) arriba[k] = abajo[k] = F(0);\n  if (b > 0) {  // la que la sujeta\n    int p = padre(b);\n    for (int k = 0; k < MEM; k++) arriba[k] = s[p][k] * unida[b] * NERVIO;\n  }\n  if (b == 0) {  // el centro oye a todas sus patas\n    for (int i = 0; i < L; i++) {\n      int j = 1 + i * SEG;\n      vf m = unida[j] * ENTRE * NERVIO;\n      for (int k = 0; k < MEM; k++) abajo[k] += s[j][k] * m;\n    }\n  } else if (nivel(b) < SEG) {  // y cada tramo, al que le sigue\n    for (int k = 0; k < MEM; k++) abajo[k] = s[b + 1][k] * unida[b + 1] * NERVIO;\n  }\n}',
    piensa:
      '// Una decisión de una criatura. Todas sus piezas hacen esta misma cuenta con los\n// mismos 8690 números: 32 sentidos, su memoria y lo que oye; 48; 48; y salen\n// su memoria nueva y los dos ángulos que le pide al músculo.\nstatic void piensa(const Pesos &p, int L, const vf obs[][SENT], const vf *unida,\n                   const vf s[][MEM], vf s1[][MEM], vf mu[][2], Paso &z) {\n  float a[MEM];\n  ritmos(p, a);  // cada número de la memoria olvida a su propio ritmo\n  for (int b = 0; b < 1 + L * SEG; b++) {\n    vf *u = z.u[b];\n    copia(u, obs[b], SENT);\n    copia(u + SENT, s[b], MEM);\n    escucha(b, L, s, unida, u + SENT + MEM, u + SENT + 2 * MEM);\n    capa(u, ENT, p.W1[0], p.b1, H1, z.a1[b]);\n    activa(z.a1[b], H1, z.h1[b]);\n    capa(z.h1[b], H1, p.W2[0], p.b2, H2, z.a2[b]);\n    activa(z.a2[b], H2, z.h2[b]);\n    capa(z.h2[b], H2, p.Wo[0], p.bo, SAL, z.o[b]);\n    for (int k = 0; k < MEM; k++) {\n      z.c[b][k] = vtanh(z.o[b][k]);\n      s1[b][k] = s[b][k] + (z.c[b][k] - s[b][k]) * a[k];\n    }\n    copia(mu[b], z.o[b] + MEM, 2);\n  }\n}',
  };

  // ===== red.js =====
  // Los números entrenados, en varios momentos de su vida. t: decisiones vividas; r: cuánto probaba
  // al azar; g: aún se le decía a cada pieza hacia dónde ir.
  const RED_CUERPO = {
    n: 8690,
    tabla:
      '<table><tr><th scope="row">Con sus cinco patas</th><td>0,9 m/s</td></tr><tr><th scope="row">Recién perdida una</th><td>0,8 m/s</td></tr><tr><th scope="row">Recién perdidas dos</th><td>0,4 m/s</td></tr><tr><th scope="row">Si se le cortan los mensajes</th><td>0,0 m/s</td></tr><tr><th scope="row">Con los mensajes de otro cuerpo</th><td>0,0 m/s</td></tr><tr><th scope="row">Con las rodillas cruzadas</th><td>0,5 m/s</td></tr><tr><th scope="row">Rodillas cruzadas, tras volver a practicar</th><td>0,8 m/s</td></tr><tr><th scope="row">En colinas</th><td>0,3 m/s</td></tr><tr><th scope="row">En escalones</th><td>0,3 m/s</td></tr><tr><th scope="row">Desmontada entera, se vuelve a montar sin ayuda del programa</th><td>100 de 100</td></tr><tr><th scope="row">Lo mismo, con los mensajes cortados</th><td>ninguna de 100</td></tr><tr><th scope="row">Una pata arrancada vuelve sin ayuda del programa</th><td>100 de 100</td></tr><tr><th scope="row">Lo mismo, con los mensajes cortados</th><td>33 de 100</td></tr></table><p class="cuerpo-cred">Velocidades: se les pide 1 metro por segundo hacia un sitio y se mide cuánto avanzan hacia él. Es la media de 192 cuerpos sorteados que la red no había visto, en llano salvo donde se dice. Recién perdidas dos patas, 61 de los 192 casi se paran; en colinas, 64; en escalones, 77. Montarse: 100 intentos por caso, en llano y andando. Tarda unos 7 segundos, y la que más, 11. Sin ayuda quiere decir que nadie la empuja y que el imán que engancha alcanza siempre medio metro.</p>',
    hecho:
      '<p>1536 cuerpos practicaron a la vez durante 44 minutos, con cuatro núcleos de un procesador de servidor y sin tarjeta gráfica. Entre todos suman 37 días de práctica simulada, unos 35 minutos cada uno. La física, la red y el entrenamiento están escritos desde cero para esta pieza. Lo que ves al principio son catorce momentos guardados de ese entrenamiento, con sus números de verdad.</p>\n<p>Al practicar se le premia por ir hacia donde se le pide y a la velocidad pedida, llevar el cuerpo alto y derecho y levantar los pies al dar pasos. Se le resta por arrastrarlos, apoyar las rodillas, malgastar fuerza y alejarse de una postura de reposo elegida a mano. El orden de los pasos no se lo ha dibujado nadie. Un evaluador que ve el cuerpo entero le pone nota mientras aprende y luego se tira.</p>\n<p>En la primera versión a cada trozo se le decía hacia dónde ir. Para saber si los mensajes servían de algo entrenamos otra red sin ellos, y andaba parecido: 0,97 metros por segundo frente a 0,95. Sobraban. Así que lo cambiamos: ahora el rumbo solo lo sabe el centro. Primero aprenden a andar sabiéndolo todos. En el minuto 35 se les quita a las patas y se quedan quietas. Con unos 20 segundos más de entrenamiento vuelven a andar, ya con los mensajes. Para eso la red imita un rato a la que era antes; con esa práctica ya va a 0,95. Sin imitarse, con la misma, no da un paso.</p>\n<p>Practicó con patas de menos, patas sueltas, empujones, cuestas y hielo. Con las rodillas cruzadas, nunca. Al cruzarlas se queda en 0,5 metros por segundo, y lo que ves después es el entrenamiento que le hizo falta para mejorar, grabado y acelerado. Primero empeora, porque se le sube el azar para que pruebe cosas nuevas. Al aprenderlo olvida buena parte de lo anterior: cuando las descruzas, vuelve la red de antes.</p>\n<p>Lo que se le da hecho: el centro sabe hacia dónde está la luz y a qué velocidad ir, y el primer tramo de una pata suelta sabe hacia dónde está su cuerpo. Sus sentidos son perfectos, sin error ni retraso, y en cada gesto hay un poco de azar, el mismo con el que acabó de practicar. Si nadie mueve la luz, a los pocos segundos el cuerpo también va al encuentro de su pata y la espera. A medio metro se engancha con un imán simulado; aquí, pasados 9 segundos, alcanza más. Si una pata se atasca, el programa la lanza hacia su cuerpo; si se atasca un cuerpo, lo lanza al aire y le da la vuelta. En las medidas de arriba no se hace nada de eso. A las demás también se las ayuda: la que se queda atrás reaparece por delante, y la que se acerca demasiado a la protagonista es apartada.</p>',
    edades: [
      {
        t: 36864,
        r: 0.485,
        g: 1,
        k: [
          [4992, 0.0000141079],
          [48, 0.00000100511],
          [2304, 0.0000260007],
          [48, 0.00000152582],
          [1248, 0.0000117964],
          [26, 9.06429e-7],
          [24, 0.0000463306],
        ],
        b: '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',
      },
      {
        t: 147456,
        r: 0.454,
        g: 1,
        k: [
          [4992, 0.000014921],
          [48, 0.00000184766],
          [2304, 0.0000241438],
          [48, 0.00000175892],
          [1248, 0.0000127516],
          [26, 0.00000300706],
          [24, 0.0000498388],
        ],
        b: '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',
      },
      {
        t: 258048,
        r: 0.426,
        g: 1,
        k: [
          [4992, 0.0000154341],
          [48, 0.00000226094],
          [2304, 0.0000223448],
          [48, 0.00000245682],
          [1248, 0.0000119588],
          [26, 0.00000433036],
          [24, 0.0000581546],
        ],
        b: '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',
      },
      {
        t: 442368,
        r: 0.386,
        g: 1,
        k: [
          [4992, 0.0000200682],
          [48, 0.00000328354],
          [2304, 0.0000205276],
          [48, 0.00000489578],
          [1248, 0.0000144034],
          [26, 0.00000606222],
          [24, 0.0000724406],
        ],
        b: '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',
      },
      {
        t: 700416,
        r: 0.345,
        g: 1,
        k: [
          [4992, 0.0000231418],
          [48, 0.00000416437],
          [2304, 0.0000240611],
          [48, 0.00000586404],
          [1248, 0.0000157584],
          [26, 0.00000656151],
          [24, 0.0000744442],
        ],
        b: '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',
      },
      {
        t: 1105920,
        r: 0.325,
        g: 1,
        k: [
          [4992, 0.0000272916],
          [48, 0.00000534255],
          [2304, 0.0000263645],
          [48, 0.00000736911],
          [1248, 0.0000171562],
          [26, 0.00000589748],
          [24, 0.000081254],
        ],
        b: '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',
      },
      {
        t: 2211840,
        r: 0.301,
        g: 1,
        k: [
          [4992, 0.0000382438],
          [48, 0.00000701147],
          [2304, 0.0000267605],
          [48, 0.00000949924],
          [1248, 0.000018964],
          [26, 0.00000612333],
          [24, 0.000105262],
        ],
        b: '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',
      },
      {
        t: 3465216,
        r: 0.301,
        g: 1,
        k: [
          [4992, 0.000052115],
          [48, 0.00000786395],
          [2304, 0.0000269189],
          [48, 0.0000117315],
          [1248, 0.0000214641],
          [26, 0.0000085658],
          [24, 0.000109696],
        ],
        b: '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',
      },
      {
        t: 5455872,
        r: 0.301,
        g: 1,
        k: [
          [4992, 0.000091879],
          [48, 0.0000102993],
          [2304, 0.0000296231],
          [48, 0.0000146589],
          [1248, 0.0000297112],
          [26, 0.0000105555],
          [24, 0.000115547],
        ],
        b: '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',
      },
      {
        t: 10690560,
        r: 0.301,
        g: 1,
        k: [
          [4992, 0.000106879],
          [48, 0.0000150229],
          [2304, 0.0000367952],
          [48, 0.0000212507],
          [1248, 0.0000430843],
          [26, 0.0000178278],
          [24, 0.0000995612],
        ],
        b: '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',
      },
      {
        t: 16035840,
        r: 0.301,
        g: 1,
        k: [
          [4992, 0.00012868],
          [48, 0.0000200651],
          [2304, 0.0000439118],
          [48, 0.0000233494],
          [1248, 0.0000440968],
          [26, 0.0000233215],
          [24, 0.0000972128],
        ],
        b: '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',
      },
      {
        t: 37011456,
        r: 0.301,
        g: 1,
        k: [
          [4992, 0.000161469],
          [48, 0.0000317957],
          [2304, 0.000055683],
          [48, 0.0000298918],
          [1248, 0.0000599304],
          [26, 0.0000336091],
          [24, 0.000103146],
        ],
        b: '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',
      },
      {
        t: 64880640,
        r: 0.15,
        g: 1,
        k: [
          [4992, 0.000175317],
          [48, 0.0000405578],
          [2304, 0.0000624395],
          [48, 0.0000351375],
          [1248, 0.0000571444],
          [26, 0.0000408553],
          [24, 0.000109274],
        ],
        b: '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',
      },
      {
        t: 96030720,
        r: 0.15,
        k: [
          [4992, 0.000194688],
          [48, 0.0000370569],
          [2304, 0.0000734346],
          [48, 0.0000387054],
          [1248, 0.0000577911],
          [26, 0.0000370561],
          [24, 0.0000858488],
        ],
        b: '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',
      },
    ],
    cruz: [
      {
        t: 96399360,
        r: 0.389,
        k: [
          [4992, 0.000196662],
          [48, 0.0000379088],
          [2304, 0.0000702682],
          [48, 0.0000387857],
          [1248, 0.0000591385],
          [26, 0.0000395818],
          [24, 0.000089164],
        ],
        b: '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',
      },
      {
        t: 99864576,
        r: 0.273,
        k: [
          [4992, 0.000193625],
          [48, 0.0000378746],
          [2304, 0.000068497],
          [48, 0.0000402797],
          [1248, 0.0000572186],
          [26, 0.0000395505],
          [24, 0.0000854439],
        ],
        b: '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',
      },
      {
        t: 105431040,
        r: 0.273,
        k: [
          [4992, 0.000195579],
          [48, 0.0000367415],
          [2304, 0.0000770291],
          [48, 0.0000432725],
          [1248, 0.0000617928],
          [26, 0.0000391509],
          [24, 0.0000832721],
        ],
        b: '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',
      },
      {
        t: 113025024,
        r: 0.273,
        k: [
          [4992, 0.000199089],
          [48, 0.0000413243],
          [2304, 0.0000853749],
          [48, 0.0000465953],
          [1248, 0.0000635624],
          [26, 0.0000386673],
          [24, 0.0000790367],
        ],
        b: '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',
      },
      {
        t: 115052544,
        r: 0.212,
        k: [
          [4992, 0.000202089],
          [48, 0.0000424478],
          [2304, 0.0000854206],
          [48, 0.0000469714],
          [1248, 0.0000628077],
          [26, 0.0000384684],
          [24, 0.0000810244],
        ],
        b: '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',
      },
      {
        t: 119771136,
        r: 0.212,
        k: [
          [4992, 0.000199621],
          [48, 0.0000452866],
          [2304, 0.0000874323],
          [48, 0.0000486121],
          [1248, 0.0000623019],
          [26, 0.0000393257],
          [24, 0.0000860034],
        ],
        b: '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',
      },
      {
        t: 127033344,
        r: 0.165,
        k: [
          [4992, 0.000197938],
          [48, 0.000046899],
          [2304, 0.0000885965],
          [48, 0.0000512301],
          [1248, 0.0000607627],
          [26, 0.0000397918],
          [24, 0.0000840131],
        ],
        b: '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',
      },
      {
        t: 137023488,
        r: 0.165,
        k: [
          [4992, 0.000211812],
          [48, 0.0000489885],
          [2304, 0.000091972],
          [48, 0.0000534338],
          [1248, 0.0000620793],
          [26, 0.0000390295],
          [24, 0.0000777374],
        ],
        b: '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',
      },
    ],
  };

  // ===== obrero.js =====
  // El obrero: lleva la física y las redes en segundo plano, treinta decisiones por segundo. Se
  // crea desde un Blob.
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
      for (let i = 0; i < H.length; i++)
        H[i] = terrenoAnt[i] + (terrenoNuevo[i] - terrenoAnt[i]) * s;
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
        // sobre el hielo resbalan hasta ella: si llegan demasiado cerca, algo las aparta con
        // suavidad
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
    // con ayuda, a la que se atasca se la empuja y el imán alcanza más pasados 9 segundos. Sin
    // ella, como en el examen, nada de eso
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
      if (!quietas)
        for (let m = 0; m < NM; m++) mira(m, d + (m >> 2), m & 3, mv[m] > 0.25, mesc[m]);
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
          env: {
            sinf: Math.sin,
            cosf: Math.cos,
            expf: Math.exp,
            logf: Math.log,
            atan2f: Math.atan2,
          },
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

  // ===== examen.js =====
  // El examen en el aparato de quien mira: cuerpos sorteados en ese momento, el mismo motor y la
  // misma red que se ven en la pieza.
  // Es la prueba de «5 patas» y «sin mensajes» de entrenamiento/datos.mjs, con menos cuerpos: 6
  // segundos para arrancar y 10 midiendo.
  function EXAMINADOR() {
    const TAU = Math.PI * 2,
      NB = 19,
      L = 5,
      MIDE = 10,
      // aprueba quien avanza 5 metros en esos 10 segundos (se le pide 1 metro por segundo)
      META = 5;
    onmessage = async (e) => {
      try {
        const { wasm, red, azar, semilla, total, limite } = e.data,
          t0 = performance.now();
        const X = (
            await WebAssembly.instantiate(wasm, {
              env: {
                sinf: Math.sin,
                cosf: Math.cos,
                expf: Math.exp,
                logf: Math.log,
                atan2f: Math.atan2,
              },
            })
          ).instance.exports,
          B = X.memory.buffer;
        new Float32Array(B, X.pesos(0), X.npesos()).set(red);
        const sal = new Float32Array(B, X.salida(), NB * 32),
          lee = () => [0, 1, 2, 3].map((k) => sal[k * NB * 8]);
        const r = {
          con: { bien: 0, hechos: 0, total, media: 0, valores: [] },
          sin: { bien: 0, hechos: 0, total, media: 0, valores: [] },
        };
        for (let g = 0; g * 4 < total && (g < 3 || performance.now() - t0 < limite); g++)
          for (const [n, nervio] of [
            ['con', 1],
            ['sin', 0],
          ]) {
            let s = (semilla + g * 7919) | 0;
            const u = () => {
              s = (s + 0x6d2b79f5) | 0;
              let t = Math.imul(s ^ (s >>> 15), 1 | s);
              t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
              return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
            }; // los mismos cuerpos para las dos pruebas
            X.crea(0, L, 0, semilla + g, 0);
            X.ponRuido(0, azar);
            X.ponNervio(0, nervio);
            for (let k = 0; k < 4; k++) {
              X.mundo(0, k, 0.5 + 0.7 * u(), 9.81);
              const e = 0.85 + 0.3 * u(),
                a = u() * TAU;
              X.forma(
                0,
                k,
                e,
                0.24 * (0.88 + 0.24 * u()),
                0.3 * (0.82 + 0.38 * u()),
                0.3 * (0.82 + 0.38 * u()),
                0.28 * (0.82 + 0.38 * u()),
                0.85 + 0.35 * u(),
              );
              for (let i = 0; i < L; i++)
                X.angulo(0, k, i, a + ((i + (u() - 0.5) * 0.5) * TAU) / L);
              X.coloca(0, k, 0, 0, 0.6, 0, 0);
              X.olvida(0, k);
            }
            const anda = (t) => {
              for (let i = 0; i < t; i++) {
                for (let k = 0; k < 4; k++) for (let m = 0; m < 7; m++) X.meta(0, k, m, 1, 0, 1);
                X.tic(0, 1);
              }
            };
            anda(180);
            const a = lee();
            anda(MIDE * 30);
            const b = lee(),
              q = r[n];
            for (let k = 0; k < 4; k++) {
              const d = b[k] - a[k];
              q.hechos++;
              if (d >= META) q.bien++;
              q.valores.push(Math.round((d / MIDE) * 100) / 100);
            }
            q.media = Math.round((q.valores.reduce((x, y) => x + y) / q.hechos) * 100) / 100;
            postMessage({ q: 'va', r });
          }
        r.con.total = r.con.hechos;
        r.sin.total = r.sin.hechos;
        r.segundos = Math.round((performance.now() - t0) / 100) / 10;
        postMessage({ q: 'fin', r });
      } catch (x) {
        postMessage({ q: 'fallo', m: String(x) });
      }
    };
  }

  // ===== cuerpo.js =====
  // «Cuerpo»: cada trozo de la criatura lleva la misma red, y solo habla con los trozos que toca.
  // Aquí está la pieza: arranca a los obreros (física y redes), junta sus cuadros, cuenta la
  // historia y atiende al dedo.
  // La imagen está en escena.js; la física y la red, en obrero.js y motor.js; los números
  // entrenados, en red.js.
  window.PIEZAS = window.PIEZAS || {};
  window.PIEZAS.cuerpo = (() => {
    const Q = new URLSearchParams(location.search),
      PRUEBA = Q.has('prueba');
    const NB = 19,
      SEG = 3,
      MEM = 24,
      HOG = NB * 8,
      TAU = Math.PI * 2;
    const bin = (b) => Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
    const lim = (x, a, b) => (x < a ? a : x > b ? b : x),
      suave = (x) => {
        x = lim(x, 0, 1);
        return x * x * (3 - 2 * x);
      },
      num = (x, d = 0) =>
        x.toLocaleString('es-ES', { maximumFractionDigits: d, minimumFractionDigits: d });
    const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
    let sec,
      cv,
      esc,
      ob = [],
      vivo = false,
      raf = 0,
      ultimo = 0,
      T = 0,
      listo = null,
      modo = { solo: false },
      acabado = false,
      tocado = false;
    let edades = [],
      edad = 0,
      fase = '',
      tf = 0,
      L = 5,
      suelta = new Array(6).fill(-1),
      angs = [],
      cuadros = [],
      reloj = 0,
      rend = -1,
      mente = null,
      menteAnt = null,
      avisos = [],
      luz = [2.2, -1.2, 0.12],
      luzDe = 'auto',
      cam = {},
      camMeta = null,
      dedo = null,
      punteros = new Map(),
      pinza = 0,
      brasas = new Float32Array(NB),
      paso = [],
      rapidez = [],
      panel = false,
      nervio = 1,
      sonido = null,
      cuentas = {},
      auto = { t: 0, a: 0 },
      oper = [];
    const mudo = () => nervio < 0.35,
      habla = () => (nervio === 0 ? 'mudos' : mudo() ? 'apenas' : nervio < 0.75 ? 'medias' : '');
    const est = {
      t: 0,
      n: NB,
      tipo: new Uint8Array(NB),
      padre: new Int16Array(NB),
      pos: new Float32Array(NB * 3),
      quat: new Float32Array(NB * 4),
      largo: new Float32Array(NB),
      radio: new Float32Array(NB),
      vivo: new Float32Array(NB),
      mente: new Float32Array(NB * MEM),
      cambio: new Float32Array(NB),
      suelo: { N: 128, lado: 24, h: new Float32Array(128 * 128), version: 0, hielo: 0 },
      pisadas: [],
      luz: [2, 0, 0.1],
      centro: [0, 0, 0.35],
      roturas: [],
      dedo: null,
      manada: null,
      voz: 1,
      saludo: 0,
    };
    for (let j = 0; j < NB; j++) {
      const t = j ? 1 + ((j - 1) % 3) : 0;
      est.tipo[j] = t;
      est.largo[j] = [0, 0.3, 0.3, 0.28][t];
      est.radio[j] = [0.24, 0.062, 0.05, 0.038][t];
    }

    // ---------- texto ----------
    const HTML = `<canvas class="cuerpo-lienzo" tabindex="0" role="application" aria-label="Una criatura de células azules que anda hacia la luz, con muchas compañeras detrás. Arrástrale una pata para arrancársela. Con el teclado: A le arranca una pata, E las empuja a todas y las flechas mueven la luz."></canvas>
<nav class="cuerpo-arriba"><button type="button" data-b="sonido" aria-pressed="false">Sonido</button><button type="button" data-b="dentro" aria-expanded="false">Cómo funciona</button></nav>
<p class="cuerpo-pista" aria-hidden="true">Arráncale una pata</p>
<div class="cuerpo-pie"><div class="cuerpo-voz" aria-live="polite">
<p data-f="nace">Acaba de nacer.<br>Nadie le ha enseñado a andar.</p>
<p data-f="muchas">Practicaron <b>1536</b> a la vez.<br>Aprende uno, aprenden todos.</p>
<p data-f="anda">Solo el centro ve la luz.<br>Se lo cuenta a las patas.</p>
<p data-f="rota">Le falta una pata.<br>Cambia el paso ella sola.</p>
<p data-f="desmonta">La has desmontado entera.<br>Cada pata lleva la misma IA.</p>
<p data-f="sola">Desmontada entera.<br>Cada pata lleva la misma IA.</p>
<p data-f="vuelven">Cada una busca a su cuerpo.<br>Ya han vuelto <b class="cuerpo-van">0</b> de <b class="cuerpo-de">5</b>.</p>
<p data-f="entera">Está entera otra vez.<br>Ha tardado <b class="cuerpo-tardo"></b>.</p>
<p data-f="busca">La pata lleva la misma IA.<br>Va a buscar a su cuerpo.</p>
<p data-f="unida">Se han encontrado.<br>Vuelven a ser uno.</p>
<p data-f="tumbo">Los has empujado a todos.<br>Mira cómo se recuperan.</p>
<p data-f="mudos">Sin mensajes entre trozos.<br>Las patas no saben adónde ir.</p>
<p data-f="apenas">Casi no se oyen.<br>Las patas no saben adónde ir.</p>
<p data-f="medias">Se oyen a medias.<br>Les cuesta andar.</p>
<p data-f="oyen">Vuelven los mensajes.<br>Y vuelven a andar.</p>
<p data-f="hielo">Ahora pisan hielo.<br>Nadie se lo ha dicho.</p>
<p data-f="suelo">El suelo ha cambiado.<br>Solo notan el que pisan.</p>
<p data-f="cruce">Les has cruzado las rodillas.<br>Así no habían practicado nunca.</p>
<p data-f="otravez">Así volvieron a practicar.<br>Ya suman <b class="cuerpo-mas"></b> más.</p>
<p data-f="alreves">Andan con las rodillas al revés.<br>Lo han aprendido otra vez.</p>
<p data-f="edad">Así andaban con <b class="cuerpo-ed"></b><br>de práctica entre todos.</p>
</div>
<div class="cuerpo-mandos"><label for="cuerpo-edad"><span>Práctica</span><output class="cuerpo-ed" for="cuerpo-edad"></output></label><input id="cuerpo-edad" type="range" min="0" step="1" aria-label="Cuánta práctica llevan">
<div class="cuerpo-botones"><button type="button" data-b="desmonta">Desmontarla</button><button type="button" data-b="onda">Empujar</button><button type="button" data-b="suelo" aria-pressed="false">Colinas</button><button type="button" data-b="hielo" aria-pressed="false">Hielo</button><button type="button" data-b="cables" aria-pressed="false">Cruzar cables</button></div></div></div>
<section class="cuerpo-dentro" hidden aria-label="Cómo funciona"><button type="button" class="cuerpo-cerrar" data-b="cerrar">Cerrar</button>
<h2>Córtale los nervios</h2>
<p>Cada trozo del cuerpo ejecuta la misma red neuronal: <span class="cuerpo-np"></span> números. Hay <span class="cuerpo-copias"></span> copias en este cuerpo. Cada copia siente su postura, su velocidad, su esfuerzo y el suelo que tiene debajo. Sabe qué pieza es, cuánto mide, qué acaba de pedir a sus músculos y qué lleva enganchado. Lo demás se lo cuentan los trozos a los que está unida. Hacia dónde hay que ir solo lo sabe el centro: a las patas les llega de tramo en tramo. Y todas, el centro también, llevan la misma red.</p>
<button type="button" class="cuerpo-gordo" data-b="nervio" aria-pressed="false">Cortar los mensajes</button>
<h3>Quién pisa y cuándo</h3><canvas class="cuerpo-paso" role="img" aria-label="Apoyos de cada pata en los últimos seis segundos"></canvas>
<p class="cuerpo-pasot">Una línea por pata, encendida mientras pisa. Arranca una y mira cómo las demás se reparten el turno. Ahora avanza a <span class="cuerpo-vel">0,0</span> metros por segundo.</p>
<h3>Ponle otras patas</h3><div class="cuerpo-fila" role="group" aria-label="Número de patas"><button type="button" data-p="3">3</button><button type="button" data-p="4">4</button><button type="button" data-p="5" aria-pressed="true">5</button><button type="button" data-p="6">6</button><button type="button" data-g="1" aria-pressed="false">Gravedad de la Luna</button></div>
<h3>Qué se ha medido</h3><div class="cuerpo-tabla"></div>
<h3>Cómo se ha hecho</h3><div class="cuerpo-hecho"></div>
<p class="cuerpo-cred">La idea de repetir la misma red en cada pieza del cuerpo es de Pathak y otros (NeurIPS 2019) y de Huang, Mordatch y Pathak (ICML 2020). Imitar a una red que sabe más, para arreglarse con menos, de Lee y otros (Science Robotics, 2020). Hablar solo con los vecinos, como en la portada, de Mordvintsev y otros (Distill, 2020). Se entrena con PPO, un método que prueba, puntúa y corrige la red a pasos cortos, de Schulman y otros (2017), con muchas copias a la vez, como Rudin y otros (2021). La física sigue los pasos pequeños de Macklin y otros (2019) y las uniones blandas de Erin Catto (2024). Robots reales que se rehacen tras un golpe: Yim y otros (2007).</p></section>`;
    const $ = (s) => sec.querySelector(s),
      $$ = (s) => sec.querySelectorAll(s);
    const textoEdad = (t) => {
      const s = t / 30,
        d = s / 86400;
      if (s < 90) return num(s) + ' segundos';
      if (s < 5400) return num(s / 60) + ' minutos';
      if (d < 1.5) return num(s / 3600) + ' horas';
      if (d < 60) return num(d) + ' días';
      return num(d / 30.44, d / 30.44 < 10 ? 1 : 0) + ' meses';
    };
    function ponFase(f) {
      if (f === fase) return;
      fase = f;
      tf = 0;
      $$('.cuerpo-voz p').forEach((p) => p.classList.toggle('cuerpo-si', p.dataset.f === f));
    }
    // cada palabra entra un instante después de la anterior
    const palabras = () =>
      $$('.cuerpo-voz p').forEach((p) => {
        let i = 0;
        for (const n of [...p.childNodes]) {
          const pon = (x) => {
            x.classList.add('cuerpo-w');
            x.style.transitionDelay = (0.1 + i++ * 0.045).toFixed(3) + 's';
          };
          if (n.nodeType === 3) {
            const f = document.createDocumentFragment();
            n.data.split(/(\s+)/).forEach((w) => {
              if (!w.trim()) {
                f.append(w);
                return;
              }
              const s = document.createElement('span');
              s.textContent = w;
              pon(s);
              f.append(s);
            });
            n.replaceWith(f);
          } else if (n.tagName === 'B') pon(n);
        }
      });
    const pista = (si, x, y, t) => {
      const p = $('.cuerpo-pista');
      if (t) p.textContent = t;
      p.classList.toggle('cuerpo-si', si);
      if (si)
        p.style.transform = `translate(${lim(x, 90, cv.clientWidth - 90).toFixed(0)}px,${lim(y, 70, cv.clientHeight * 0.7).toFixed(0)}px) translate(-50%,-50%)`;
    };

    // ---------- obreros ----------
    const todos = (m) => ob.forEach((o) => o.postMessage(m)),
      uno = (m, t) => ob[0].postMessage(m, t || []);
    const CRUZ = RED_CUERPO.cruz || [],
      TODAS = [...RED_CUERPO.edades, ...CRUZ],
      BASE = RED_CUERPO.edades.length - 1;
    let cruzado = false;
    const tope = () => (cruzado ? BASE + CRUZ.length : BASE);
    const desempaca = () =>
      TODAS.map((e) => {
        const q = new Int16Array(bin(e.b).buffer),
          f = new Float32Array(q.length);
        let o = 0;
        for (const [n, k] of e.k) {
          for (let i = 0; i < n; i++) f[o + i] = q[o + i] * k;
          o += n;
        }
        return f;
      });
    function contrata() {
      const nuc = navigator.hardwareConcurrency || 4,
        movil = Math.min(innerWidth, innerHeight) < 600 || matchMedia('(pointer:coarse)').matches;
      const nO = movil ? (nuc >= 6 ? 2 : 1) : lim(nuc - 2, 1, 4);
      const total = +Q.get('n') || (movil ? (nuc >= 6 ? 260 : 180) : [320, 560, 800, 1000][nO - 1]);
      const url = URL.createObjectURL(
          new Blob(['(' + OBRERO + ')()'], { type: 'text/javascript' }),
        ),
        wasm = bin(MOTOR_CUERPO);
      if (!edades.length) edades = desempaca();
      let faltan = nO,
        manada = 0;
      const area = movil ? 2.0 : 1.75,
        radio = Math.sqrt(5.5 + total * area) + 1;
      est.manada = { grupos: [], radio };
      listo = new Promise((si) => {
        for (let n = 0; n < nO; n++) {
          const w = new Worker(url);
          w.onerror = (e) => {
            console.log('obrero', e.message);
            if (!cuadros.length) {
              roto = true;
              si();
            }
          };
          w.onmessage = (e) => {
            const m = e.data;
            if (m.q === 'fallo') {
              roto = true;
              si();
            } else if (m.q === 'listo') {
              est.manada.grupos[m.n] = {
                formas: m.formas,
                primero: m.primero,
                A: null,
                B: null,
                mez: 0,
                n: 0,
              };
              manada += m.manada;
              if (!--faltan) {
                cuentas.total = manada + 1;
                todos({ q: 'nervio', v: nervio });
                si();
              }
            } else if (m.q === 'cuadro') recibeCuadro(m, w);
          };
          ob.push(w);
          w.postMessage({
            q: 'crea',
            wasm,
            edades,
            guiadas: TODAS.map((e) => !!e.g),
            edad: 0,
            ruido: RED_CUERPO.edades[0].r,
            cfg: {
              prota: n === 0,
              numero: n,
              obreros: nO,
              manada: Math.round(total / nO / 4) * 4 - (n ? 0 : 4),
              semilla: 11 + n * 37,
              L: 5,
              area,
              radio,
              claro: movil ? 3.9 : 3.3,
              caidas: 0.5,
              tregua: 5,
              vuelve: 4.4,
              espera: 0.95,
              iman: 0.24,
              tiron: 0.3,
              vista: esc.cam.yaw,
              cx: 0,
              cy: 0,
            },
          });
        }
      });
      setTimeout(() => URL.revokeObjectURL(url), 4000);
      return listo;
    }
    function recibeCuadro(m, w) {
      const c = cuadros[m.n] || (cuadros[m.n] = {});
      if (c.A) w.postMessage({ q: 'devuelve', b: c.A }, [c.A.buffer]);
      c.A = c.B;
      c.tA = c.tB;
      c.B = m.b;
      c.tB = m.reloj;
      c.lotes = m.lotes;
      c.gasto = m.gasto;
      oper.push([m.t, m.n, m.ops, m.fis]);
      while (oper[0][0] < m.t - 1500) oper.shift();
      const g = est.manada.grupos[m.n];
      if (g) {
        g.A = c.A || c.B;
        g.B = c.B;
        g.n = (m.lotes - g.primero) * 4;
        g.salto = m.salto;
        g.nuevo = true;
        g.version = (g.version || 0) + 1;
      }
      if (m.mente) {
        menteAnt = mente || m.mente;
        mente = m.mente;
        suelta = m.suelta;
        L = m.L;
        angs = m.ang;
        est.tira = m.tira;
        for (const a of m.av) suceso(a);
        if (m.suelo) {
          est.suelo.h = m.suelo;
          est.suelo.version = m.version;
        }
        let f = 0;
        for (let i = 0; i < L; i++) if (mente[(3 + i * 3) * 28 + 25] > 4) f |= 1 << i;
        paso.push(f);
        if (paso.length > 180) paso.shift();
        if (cuadros[0].A) {
          const v = Math.hypot(c.B[0] - c.A[0], c.B[1] - c.A[1]) * 30;
          rapidez.push(v);
          if (rapidez.length > 45) rapidez.shift();
        }
      }
    }
    let arrancada = -1;
    const pies = [];
    function suceso(a) {
      if (a.q === 'pie') {
        const p = pies[a.pata] || 0;
        if (T - p > 0.22) {
          pies[a.pata] = T;
          est.pisadas.push({ x: a.p[0], y: a.p[1], z: a.p[2], f: a.f * 0.55 });
          suena('pie', a);
        }
      } else if (a.q === 'rotura') {
        est.roturas.push({ x: a.p[0], y: a.p[1], z: a.p[2], nx: a.n[0], ny: a.n[1], nz: a.n[2] });
        arrancada = a.pata;
        const j = 1 + a.pata * 3;
        brasas[j] = 1.5;
        brasas[j + 1] = 0.9;
        brasas[j + 2] = 0.6;
        brasas[0] = 1;
        for (let k = 0; k < L; k++)
          if (k !== a.pata) brasas[1 + k * 3] = Math.max(brasas[1 + k * 3], 0.8);
        if (desmon < 0) {
          ponFase('rota');
          suena('rotura', a);
        } else if (T - desmon < 1 && a.pata < 2) suena('rotura', a);
        cuentas.roturas = (cuentas.roturas || 0) + 1;
        if (navigator.vibrate && tocado)
          try {
            navigator.vibrate(30);
          } catch {}
      } else if (a.q === 'union') {
        const j = 1 + a.pata * 3;
        brasas[j] = 1.2;
        brasas[0] = 0.8;
        est.pisadas.push({ x: a.p[0], y: a.p[1], z: 0.02, f: 1 });
        if (desmon < 0) ponFase('unida');
        suena('union', a);
        cuentas.uniones = (cuentas.uniones || 0) + 1;
      }
    }

    // ---------- junta los cuadros ----------
    function mezcla(dt) {
      const c = cuadros[0];
      if (!c || !c.B) return false;
      const A = c.A || c.B,
        B = c.B,
        obj = c.tB - 1 / 30;
      if (rend < 0 || Math.abs(rend - obj) > 0.25) rend = obj;
      rend += dt;
      rend += (obj + 0.004 - rend) * Math.min(1, dt * 6);
      const m = c.A ? lim((rend - c.tA) / Math.max(1e-4, c.tB - c.tA), 0, 1.25) : 1;
      for (const g of est.manada.grupos) if (g) g.mez = m;
      for (let j = 0; j < NB; j++) {
        const q = j * 8,
          p = j * 3,
          r = j * 4,
          i = j ? ((j - 1) / 3) | 0 : 0,
          s = j ? suelta[i] : -1,
          existe = !j || s > -2;
        est.vivo[j] += ((existe ? 1 : 0) - est.vivo[j]) * Math.min(1, dt * 5);
        if (!existe) est.vivo[j] = 0;
        for (let k = 0; k < 3; k++) est.pos[p + k] = A[q + k] + (B[q + k] - A[q + k]) * m;
        let d = 0;
        for (let k = 3; k < 7; k++) d += A[q + k] * B[q + k];
        d = d < 0 ? -1 : 1;
        let l = 0;
        for (let k = 0; k < 4; k++) {
          const v = A[q + 3 + k] * d + (B[q + 3 + k] - A[q + 3 + k] * d) * m;
          est.quat[r + k] = v;
          l += v * v;
        }
        l = 1 / Math.sqrt(l);
        for (let k = 0; k < 4; k++) est.quat[r + k] *= l;
        const at = B[q + 7] % 2 >= 0.5;
        est.padre[j] = j === 0 || !at ? -1 : (j - 1) % 3 === 0 ? 0 : j - 1;
        if (mente) {
          const o = j * 28;
          for (let k = 0; k < MEM; k++)
            est.mente[j * MEM + k] =
              menteAnt[o + k] + (mente[o + k] - menteAnt[o + k]) * Math.min(1, m);
        }
        brasas[j] *= Math.exp(-dt * 0.9);
        est.cambio[j] = brasas[j];
      }
      return true;
    }

    // ---------- historia ----------
    let desmon = -1,
      ap = -1,
      // instante en que se desmontó entera; reloj del reaprendizaje; tiempo sin tocar la luz
      tMano = 0;
    // a qué frase se vuelve cuando acaba un suceso: la que sea verdad en ese momento
    const reposo = () =>
      habla() ||
      (ap >= 0
        ? 'otravez'
        : suelta.some((s) => s >= 0)
          ? desmon >= 0
            ? 'vuelven'
            : 'busca'
          : edad < tope()
            ? 'edad'
            : cruzado
              ? 'alreves'
              : 'anda');
    const pos = (j) => [est.pos[j * 3], est.pos[j * 3 + 1], est.pos[j * 3 + 2]];
    function ponEdad(i, deMano) {
      const F = tope();
      edad = i;
      if (deMano && ap >= 0) {
        ap = -1;
        camara(null);
      }
      todos({
        q: 'edad',
        v: i,
        ruido: i >= BASE ? TODAS[i].r : TODAS[i].r * (1 - (0.75 * i) / BASE),
      });
      const x = cruzado && i > BASE ? textoEdad(TODAS[i].t - TODAS[BASE].t) : '';
      $$('.cuerpo-ed').forEach((e) => (e.textContent = textoEdad(TODAS[i].t)));
      $('.cuerpo-mas').textContent = x || '0 segundos';
      $('#cuerpo-edad').value = i;
      $('#cuerpo-edad').setAttribute('aria-valuetext', textoEdad(TODAS[i].t));
      if (deMano && i < F) ponFase('edad');
      else if (deMano) ponFase(reposo());
    }
    const ponTramo = () => {
      const e = $('#cuerpo-edad');
      e.min = cruzado ? BASE : 0;
      e.max = tope();
    };
    const camara = (d, p, s = 1.6) => {
      camMeta = { d, p, s };
    };
    // cuánto oye cada trozo a sus vecinos, en todos los cuerpos a la vez: 1, todo; 0, mensajes
    // cortados
    function ponNervio(v) {
      v = lim(+v || 0, 0, 1);
      const antes = mudo(),
        habia = habla();
      if (v === nervio) return;
      nervio = v;
      todos({ q: 'nervio', v });
      const b = $('[data-b=nervio]');
      b.setAttribute('aria-pressed', mudo());
      b.textContent = mudo() ? 'Volver a unirlos' : 'Cortar los mensajes';
      if (mudo() && !antes) {
        for (let j = 0; j < NB; j++) brasas[j] = Math.max(brasas[j], j ? 1.05 : 0.7);
        suena('rotura');
      } else if (antes && !mudo()) {
        est.saludo = 1;
        suena('union');
      }
      if (habla()) ponFase(habla());
      else if (habia) ponFase(edad === tope() && ap < 0 ? 'oyen' : reposo());
    }
    // el encuadre abarca al cuerpo y a la pata que vuelve; si nadie toca, la cámara gira muy
    // despacio
    let mezS = 0,
      sepS = 0;
    const pun = [0, 0, 0],
      desv = [0, 0, 0];
    function encuadra(h, dt) {
      let f = -1;
      for (let i = 0; i < L; i++) if (suelta[i] >= 0 && (f < 0 || suelta[i] < suelta[f])) f = i;
      let s = 0;
      if (f >= 0) {
        let n = 0;
        pun[0] = pun[1] = pun[2] = 0;
        for (let i = 0; i < L; i++) {
          if (suelta[i] < 0) continue;
          const p = pos(1 + i * 3),
            e = Math.hypot(p[0] - h[0], p[1] - h[1]);
          if (e > 5.5) continue;
          n++;
          s = Math.max(s, e);
          for (let a = 0; a < 3; a++) pun[a] += p[a];
        }
        for (let a = 0; a < 3; a++) pun[a] = n ? pun[a] / n : h[a];
      }
      const abre = desmon >= 0 && T - desmon < 3.4;
      if (abre) s = Math.max(s, movilV() ? 2.5 : 3.3);
      const k = 1 - Math.exp(-Math.max(dt, est.real || 0) * (abre ? 3.4 : 1.8));
      mezS += ((s ? 0.5 : 0) - mezS) * k;
      sepS += (s - sepS) * k;
      {
        const D = esc.cam ? esc.cam.dist : cam.dist,
          tope = D * (movilV() ? 0.13 : 0.26);
        let u = Math.hypot(pun[0] - h[0], pun[1] - h[1]) * mezS,
          f = s ? mezS * Math.min(1, tope / Math.max(u, 1e-3)) : 0;
        for (let a = 0; a < 3; a++) {
          const v = (pun[a] - h[a]) * f;
          desv[a] += (v - desv[a]) * (1 - Math.exp(-Math.max(dt, est.real || 0) * 5));
          est.centro[a] = h[a] + desv[a];
        }
      }
      if (!camMeta && esc.cam && fase !== 'nace') {
        const v =
          cam.dist +
          (fase === 'tumbo' && tf < 3 ? (movilV() ? 0.7 : 1.1) : 0) +
          Math.max(0, sepS - 1) * (desmon >= 0 ? (movilV() ? 1.5 : 1.05) : 0.85);
        esc.cam.dist += (v - esc.cam.dist) * k;
      }
      // con el panel abierto en el móvil, ella sube a la franja que queda libre
      if (esc.cam) {
        const v = esc.cam.sube || 0;
        esc.cam.sube = v + ((panel && movilV() ? 0.3 : 0) - v) * (1 - Math.exp(-dt * 5));
      }
      if (!dedo && esc.cam) esc.cam.yaw += dt * (fase === 'muchas' ? 0.05 : 0.018);
    }
    function historia(dt) {
      tf += dt;
      if (desmon >= 0) {
        let v = 0;
        for (let i = 0; i < L; i++) if (suelta[i] === -1) v++;
        const c = v + '/' + L;
        if (c !== cuentas.van) {
          cuentas.van = c;
          $('.cuerpo-van').textContent = v;
          $('.cuerpo-de').textContent = L;
        }
        if (T - desmon > 1 && v === L) {
          $('.cuerpo-tardo').textContent = Math.round(T - desmon) + ' segundos';
          desmon = -1;
          ponFase('entera');
        }
      }
      const N = BASE,
        h = pos(0);
      const peli = modo.solo && !tocado;
      if (fase === 'nace' && tf > (peli ? 2.2 : 3.4)) {
        ponFase('muchas');
        camara(movilV() ? 15 : 12.5, movilV() ? 0.36 : 0.27, 0.75);
      } else if (fase === 'muchas') {
        const k = suave(lim(peli ? (tf - 0.7) / 4.3 : (tf - 1.2) / 6.2, 0, 1)),
          i = Math.round(k * N);
        if (i !== edad) ponEdad(i);
        if (tf > (peli ? 5.8 : 8.8)) {
          ponFase('anda');
          camara(null);
          sec.classList.add('cuerpo-lista');
        }
      } else if ((fase === 'desmonta' || fase === 'sola') && tf > 3.2 && desmon >= 0)
        ponFase(mudo() ? habla() : 'vuelven');
      else if (fase === 'rota' && tf > 3.6 && suelta.some((s) => s >= 0))
        ponFase(mudo() ? habla() : 'busca');
      else if (
        (fase === 'rota' ||
          fase === 'busca' ||
          fase === 'vuelven' ||
          fase === 'desmonta' ||
          fase === 'sola') &&
        desmon < 0 &&
        tf > 0.8 &&
        !suelta.some((s) => s >= 0)
      )
        ponFase(reposo());
      else if (
        (fase === 'unida' ||
          fase === 'entera' ||
          fase === 'tumbo' ||
          fase === 'hielo' ||
          fase === 'suelo' ||
          fase === 'oyen') &&
        tf > 5
      )
        ponFase(reposo());
      // cables cruzados: caen, y se les pone el entrenamiento de verdad que hizo falta para volver
      // a andar. Lleva su propio reloj: tocar otra cosa no lo corta
      if (ap >= 0) {
        ap += dt;
        if (ap > 4.6 && fase === 'cruce') {
          ponFase('otravez');
          camara(movilV() ? 10.5 : 7.8, movilV() ? 0.32 : 0.22, 0.8);
        }
        const i = BASE + Math.round(Math.pow(lim((ap - 5.4) / 8.4, 0, 1), 0.8) * CRUZ.length);
        if (i !== edad) ponEdad(i);
        if (ap > 15) {
          ap = -1;
          if (camMeta) camara(null);
          if (fase === 'otravez') ponFase(reposo());
        }
      }
      // la luz que se puso con el dedo o las flechas vuelve a pasear sola al rato
      if (luzDe === 'mano') {
        if (dedo || sobre) tMano = 0;
        else if ((tMano += dt) > 7) {
          luzDe = 'auto';
          auto.a = Math.atan2(luz[1] - h[1], luz[0] - h[0]);
        }
      }
      // la luz: la lleva el visitante o pasea sola
      if (luzDe === 'auto' || (fase === 'nace' && !tocado)) {
        auto.t += dt;
        auto.a += dt * 0.16;
        const r = 3.4;
        if (fase === 'nace') {
          luz[0] = h[0] + 1.6;
          luz[1] = h[1] - 0.8;
        } else {
          const a = auto.a + Math.sin(auto.t * 0.21) * 0.8,
            x = h[0] + Math.cos(a) * r,
            y = h[1] + Math.sin(a) * r;
          luz[0] += (x - luz[0]) * Math.min(1, dt * 1.2);
          luz[1] += (y - luz[1]) * Math.min(1, dt * 1.2);
        }
      }
      // la película corta los mensajes y los devuelve ella, también si alguien toca mientras tanto
      if (cuentas.corte === 1 && (tocado || (fase === 'mudos' && tf > 2.7))) {
        cuentas.corte = 2;
        ponNervio(1);
      }
      if (peli) {
        if (
          modo.azar
            ? fase === 'anda' && tf > 4.5 && !cuentas.sola
            : fase === 'oyen' && tf > 2.7 && !cuentas.sola
        ) {
          cuentas.sola = 1;
          desmon = T;
          ponFase('sola');
          uno({ q: 'desmonta', brio: movilV() ? 0.7 : 0.95 });
        } else if (!modo.azar && fase === 'anda' && tf > 1.8 && !cuentas.corte) {
          cuentas.corte = 1;
          ponNervio(0);
        }
        if (cuentas.sola && !acabado && ((fase === 'entera' && tf > 1.9) || T - T0 > 26)) {
          acabado = true;
          modo.alAcabar && modo.alAcabar();
        }
      }
      // la pista, encima de la pata más a mano
      const ver =
        fase === 'anda' && !cuentas.roturas && tf > 1.2 && !dedo && !(modo.solo && !tocado);
      if (ver) {
        const i = cual(),
          q = esc.proyecta(pos(2 + i * 3)),
          k = esc.proyecta(h),
          dx = q[0] - k[0],
          lado = Math.abs(dx) < 20 ? ladoP || 1 : Math.sign(dx),
          R = esc.proyecta([h[0], h[1], h[2] + 0.62]);
        ladoP = lado;
        pista(
          true,
          movilV() ? k[0] : k[0] + lado * (Math.abs(k[1] - R[1]) * 1.05 + 96),
          movilV() ? k[1] - Math.abs(k[1] - R[1]) * 0.55 - 38 : q[1] + 26,
          'Arráncale una pata',
        );
      } else pista(false);
    }
    let ladoP = 0,
      T0 = 0,
      sobre = null,
      roza = -1,
      tRoza = 0;
    // al pasar por encima de una pata, se enciende por donde se puede arrancar
    function rozar(dt) {
      if (!sobre || dedo || fase === 'nace' || fase === 'muchas' || fase === 'otravez') {
        roza = -1;
      } else if ((tRoza += dt) > 0.07) {
        tRoza = 0;
        const r = busca(sobre[0], sobre[1], false),
          i = r.b > 0 ? ((r.b - 1) / 3) | 0 : -1;
        if (i !== roza) {
          roza = i;
          cv.classList.toggle('cuerpo-roza', i >= 0);
        }
      }
      if (roza >= 0)
        for (let k = 0; k < 3; k++) {
          const j = 1 + roza * 3 + k,
            v = [0.62, 0.34, 0.18][k];
          if (brasas[j] < v) brasas[j] += (v - brasas[j]) * Math.min(1, dt * 9);
        }
    }
    const cual = () => {
      let m = 0,
        b = -1e9;
      for (let i = 0; i < L; i++) {
        if (suelta[i] !== -1) continue;
        const q = esc.proyecta(pos(2 + i * 3)),
          v = -q[2] * 400 + Math.abs(q[0] - cv.clientWidth / 2) * 0.4;
        if (v > b) {
          b = v;
          m = i;
        }
      }
      return m;
    };
    const movilV = () => cv.clientWidth / cv.clientHeight < 0.8;

    // ---------- cuadro ----------
    let tLuz = 0;
    function pinta(dt) {
      T += dt;
      est.t = T;
      if (!mezcla(dt)) return;
      historia(dt);
      const h = pos(0);
      encuadra(h, dt);
      rozar(dt);
      est.luz[0] = luz[0];
      est.luz[1] = luz[1];
      est.luz[2] = alturaSuelo(luz[0], luz[1]) + 0.14;
      if ((tLuz += dt) > 0.08) {
        tLuz = 0;
        {
          const { o } = esc.rayo(cv.clientWidth / 2, cv.clientHeight / 2);
          todos({
            q: 'luz',
            p: [luz[0], luz[1]],
            auto: luzDe === 'auto',
            ojo: [o[0], o[1]],
            lejos: esc.cam.dist,
          });
        }
        ob.forEach((o, i) => i && o.postMessage({ q: 'centro', p: [h[0], h[1]] }));
      }
      if (camMeta && esc.cam) {
        const c = esc.cam,
          k = Math.min(1, dt * camMeta.s),
          d = camMeta.d ?? cam.dist,
          p = camMeta.p ?? cam.pitch;
        c.dist += (d - c.dist) * k;
        c.pitch += (p - c.pitch) * k;
        if (camMeta.d == null && Math.abs(c.dist - d) < 0.03) camMeta = null;
      }
      est.suelo.hielo += ((cuentas.hielo ? 1 : 0) - est.suelo.hielo) * Math.min(1, dt * 2.5);
      if (dedo && dedo.b >= 0) {
        const j = dedo.b,
          r = est.quat.subarray(j * 4, j * 4 + 4),
          l = dedo.l,
          x = r[0],
          y = r[1],
          z = r[2],
          w = r[3],
          tx = 2 * (y * l[2] - z * l[1]),
          ty = 2 * (z * l[0] - x * l[2]),
          tz = 2 * (x * l[1] - y * l[0]);
        est.dedo = {
          x: est.pos[j * 3] + l[0] + w * tx + y * tz - z * ty,
          y: est.pos[j * 3 + 1] + l[1] + w * ty + z * tx - x * tz,
          z: est.pos[j * 3 + 2] + l[2] + w * tz + x * ty - y * tx,
          tira: est.tira || 0,
        };
      } else est.dedo = null;
      {
        const v = TODAS[edad].g ? 0 : nervio;
        est.voz += (v - est.voz) * (1 - Math.exp(-dt * (v < est.voz ? 9 : 4)));
      } // antes de aprender a hablarse no hay mensajes que ver
      esc.pinta(est, dt);
      est.saludo = 0;
      est.pisadas.length = 0;
      est.roturas.length = 0;
      if (panel) pintaPaso();
      cuentas.n = est.manada.grupos.reduce((s, g) => s + (g ? g.n : 0), 1);
    }
    const alturaSuelo = (x, y) => {
      const s = est.suelo,
        k = s.N / s.lado,
        u = (x + 12) * k,
        v = (y + 12) * k,
        i = Math.floor(u),
        j = Math.floor(v),
        a = u - i,
        b = v - j,
        m = s.N - 1,
        H = (p, q) => s.h[(q & m) * s.N + (p & m)];
      return (
        (H(i, j) * (1 - a) + H(i + 1, j) * a) * (1 - b) +
        (H(i, j + 1) * (1 - a) + H(i + 1, j + 1) * a) * b
      );
    };
    function bucle(t) {
      if (!vivo) return;
      raf = requestAnimationFrame(bucle);
      const real = t - ultimo,
        dt = Math.max(0.001, Math.min(0.07, real / 1000 || 0.016));
      ultimo = t;
      est.real = Math.min(1, Math.max(0, real / 1000));
      pinta(dt);
      est.real = 0;
      if (real > 0 && real < 1500) ajusta(real);
    }
    // si el aparato no llega a sesenta imágenes por segundo, baja la resolución; si bajarla no
    // ayuda, la devuelve
    const nit = { v: 1, m: 16, n: 0, t: 0, pasos: 0, antes: 0, quieto: false };
    function ajusta(ms) {
      nit.m += (Math.min(ms, 400) - nit.m) * (ms > 100 ? 0.3 : 0.09);
      nit.t += ms;
      if ((++nit.n < (nit.pasos ? 40 : 22) && (nit.t < 1600 || nit.n < 5)) || nit.quieto || PRUEBA)
        return;
      nit.n = nit.t = 0;
      if (nit.m > 20.5 && nit.v > 0.5) {
        if (nit.antes && nit.m > nit.antes * 0.94 && nit.v < 0.75) {
          nit.quieto = true;
          nit.v = movil_() ? 0.8 : 1;
        } else {
          nit.antes = nit.m;
          nit.pasos++;
          nit.v = Math.max(0.5, nit.v * lim(Math.sqrt(17 / nit.m), 0.62, 0.92));
        }
        esc.calidad(nit.v);
      }
    }
    const movil_ = () => Math.min(innerWidth, innerHeight) < 600;

    // ---------- quién pisa ----------
    function pintaPaso() {
      const c = $('.cuerpo-paso'),
        r = Math.min(2, devicePixelRatio || 1),
        w = (c.clientWidth * r) | 0,
        h = (c.clientHeight * r) | 0;
      if (c.width !== w) {
        c.width = w;
        c.height = h;
      }
      const g = c.getContext('2d');
      g.clearRect(0, 0, w, h);
      const al = h / L;
      for (let i = 0; i < L; i++) {
        const y = (i + 0.5) * al,
          s = suelta[i] >= 0;
        g.fillStyle = '#22306b';
        g.fillRect(0, y - r / 2, w, r);
        g.fillStyle = s ? '#ffb68a' : '#81d6f3';
        let a = -1;
        for (let k = 0; k <= paso.length; k++) {
          const p = k < paso.length && (paso[k] >> i) & 1;
          if (p && a < 0) a = k;
          if (!p && a >= 0) {
            const x = w - ((paso.length - a) * w) / 180,
              x1 = w - ((paso.length - k) * w) / 180;
            g.beginPath();
            g.roundRect(x, y - al * 0.2, Math.max(2, x1 - x - r), al * 0.4, al * 0.2);
            g.fill();
            a = -1;
          }
        }
      }
      if (rapidez.length)
        $('.cuerpo-vel').textContent = num(rapidez.reduce((a, b) => a + b, 0) / rapidez.length, 1);
    }

    // ---------- el dedo ----------
    const local = (e) => {
      const r = cv.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    function busca(x, y, toque) {
      const { o, d } = esc.rayo(x, y),
        tol = toque ? 0.22 : 0.15;
      let m = -1,
        mejor = 1e9,
        ml = null,
        mt = 0;
      // manda lo que está delante: una pata que cruza por encima del centro se agarra antes que el
      // centro
      const c0 = pos(0),
        v0 = [c0[0] - o[0], c0[1] - o[1], c0[2] - o[2]],
        t0 = v0[0] * d[0] + v0[1] * d[1] + v0[2] * d[2],
        p0 = Math.hypot(v0[0] - d[0] * t0, v0[1] - d[1] * t0, v0[2] - d[2] * t0),
        R0 = est.radio[0],
        tapa = p0 < R0 * 0.9 ? t0 - Math.sqrt(R0 * R0 - p0 * p0) : 1e9;
      if (p0 < R0 * 0.9) {
        m = 0;
        mejor = 0.12;
        ml = [0, 0, 0];
        mt = t0;
      }
      for (let j = 1; j < NB; j++) {
        if (est.vivo[j] < 0.5) continue;
        const p = pos(j),
          h = est.largo[j] / 2,
          q = est.quat.subarray(j * 4, j * 4 + 4),
          ex = [
            1 - 2 * (q[1] * q[1] + q[2] * q[2]),
            2 * (q[0] * q[1] + q[3] * q[2]),
            2 * (q[0] * q[2] - q[3] * q[1]),
          ];
        for (let s = -1; s <= 1; s += 0.25) {
          const v = [
              p[0] + ex[0] * h * s - o[0],
              p[1] + ex[1] * h * s - o[1],
              p[2] + ex[2] * h * s - o[2],
            ],
            t = v[0] * d[0] + v[1] * d[1] + v[2] * d[2];
          if (t < 0 || t > tapa + 0.12) continue;
          const w = Math.hypot(v[0] - d[0] * t, v[1] - d[1] * t, v[2] - d[2] * t) - est.radio[j];
          if (w < tol && w < mejor) {
            mejor = w;
            m = j;
            mt = t;
            ml = [h * s, 0, 0];
          }
        }
      }
      return { b: m, l: ml, t: mt, o, d };
    }
    const suelo = (x, y) => {
      const { o, d } = esc.rayo(x, y);
      if (d[2] > -0.02) return null;
      let t = -o[2] / d[2];
      for (let i = 0; i < 4; i++) t = (alturaSuelo(o[0] + d[0] * t, o[1] + d[1] * t) - o[2]) / d[2];
      return [o[0] + d[0] * t, o[1] + d[1] * t];
    };
    const llevaLuz = (x, y) => {
      const p = suelo(x, y);
      if (!p || !isFinite(p[0] + p[1])) return;
      const h = pos(0),
        D = Math.hypot(p[0] - h[0], p[1] - h[1]),
        k = Math.min(1, 9 / D);
      luz = [h[0] + (p[0] - h[0]) * k, h[1] + (p[1] - h[1]) * k, 0];
      luzDe = 'mano';
      tMano = 0;
    };
    function toca() {
      if (tocado) return;
      tocado = true;
      if (fase === 'nace' || fase === 'muchas') {
        ponEdad(BASE);
        ponFase('anda');
        camara(null);
        sec.classList.add('cuerpo-lista');
      }
    }
    const oye = {
      pointerdown(e) {
        if (e.button > 1 || !vivo || !mente) return;
        cv.focus({ preventScroll: true });
        const [x, y] = local(e);
        punteros.set(e.pointerId, [x, y]);
        try {
          cv.setPointerCapture(e.pointerId);
        } catch {}
        if (punteros.size === 2) {
          suelta1();
          pinza = sepa();
          return;
        }
        toca();
        const r = busca(x, y, e.pointerType !== 'mouse');
        dedo = {
          id: e.pointerId,
          b: r.b,
          l: r.l,
          x,
          y,
          x0: x,
          y0: y,
          yaw: esc.cam.yaw,
          pitch: esc.cam.pitch,
          movido: false,
          tipo: e.pointerType,
          prof: r.t,
        };
        if (r.b >= 0) {
          cv.classList.add('cuerpo-tira');
          plano(r);
          uno({ q: 'coge', b: r.b, l: r.l, t: meta3(x, y) });
        } else if (e.pointerType !== 'mouse') llevaLuz(x, y);
      },
      pointermove(e) {
        const [x, y] = local(e);
        if (punteros.has(e.pointerId)) punteros.set(e.pointerId, [x, y]);
        if (punteros.size === 2) {
          const s = sepa();
          esc.cam.dist = lim((esc.cam.dist * pinza) / s, 1.3, 24);
          cam.dist = esc.cam.dist;
          camMeta = null;
          pinza = s;
          return;
        }
        if (!dedo) {
          if (e.pointerType === 'mouse' && tocadoORaton()) {
            llevaLuz(x, y);
            sobre = [x, y];
          }
          return;
        }
        if (dedo.id !== e.pointerId) return;
        dedo.x = x;
        dedo.y = y;
        if (Math.hypot(x - dedo.x0, y - dedo.y0) > 5) dedo.movido = true;
        if (dedo.b >= 0) uno({ q: 'mueve', t: meta3(x, y) });
        else if (dedo.tipo === 'mouse') {
          if (dedo.movido) {
            esc.cam.yaw = dedo.yaw - (x - dedo.x0) * 0.006;
            esc.cam.pitch = lim(dedo.pitch + (y - dedo.y0) * 0.004, 0.06, 1.2);
            cam.pitch = esc.cam.pitch;
          }
        } else llevaLuz(x, y);
      },
      pointerup(e) {
        punteros.delete(e.pointerId);
        if (dedo && dedo.id === e.pointerId) {
          if (dedo.b < 0 && !dedo.movido && dedo.tipo === 'mouse') llevaLuz(dedo.x, dedo.y);
          suelta1();
        }
      },
      pointercancel(e) {
        oye.pointerup(e);
      },
      wheel(e) {
        e.preventDefault();
        toca();
        esc.cam.dist = lim(esc.cam.dist * Math.exp(e.deltaY * 0.0012), 1.3, 24);
        cam.dist = esc.cam.dist;
        camMeta = null;
      },
      pointerleave(e) {
        sobre = null;
        roza = -1;
        cv.classList.remove('cuerpo-roza');
        if (e.pointerType === 'mouse' && !dedo && luzDe === 'mano') {
          luzDe = 'auto';
          const h = pos(0);
          auto.a = Math.atan2(luz[1] - h[1], luz[0] - h[0]);
        }
      },
      keydown(e) {
        if (e.ctrlKey || e.metaKey || e.altKey) return;
        const k = e.key.toLowerCase();
        if (e.repeat && !k.startsWith('arrow')) {
          if (k === ' ') e.preventDefault();
          return;
        }
        if (k === 'a' || k === 'enter') {
          toca();
          uno({ q: 'arranca', i: cual() });
        } else if (k === 'e' || k === ' ') {
          e.preventDefault();
          accion.onda();
        } else if (k.startsWith('arrow')) {
          e.preventDefault();
          toca();
          const h = pos(0),
            y = esc.cam.yaw,
            m = { arrowup: [0, 1], arrowdown: [0, -1], arrowleft: [-1, 0], arrowright: [1, 0] }[k],
            { d } = esc.rayo(cv.clientWidth / 2, cv.clientHeight / 2),
            l = Math.hypot(d[0], d[1]) || 1,
            fx = d[0] / l,
            fy = d[1] / l;
          luz = [h[0] + (fx * m[1] + fy * m[0]) * 4, h[1] + (fy * m[1] - fx * m[0]) * 4, 0];
          luzDe = 'mano';
          tMano = 0;
        }
      },
    };
    const tocadoORaton = () => vivo && fase;
    const sepa = () => {
      const [a, b] = [...punteros.values()];
      return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1;
    };
    const suelta1 = () => {
      if (dedo && dedo.b >= 0) uno({ q: 'deja' });
      dedo = null;
      cv.classList.remove('cuerpo-tira');
    };
    let pl;
    const plano = (r) => {
        pl = r.t;
      },
      meta3 = (x, y) => {
        const { o, d } = esc.rayo(x, y),
          q = [0, 1, 2].map((k) => o[k] + d[k] * pl);
        q[2] = Math.max(alturaSuelo(q[0], q[1]) + 0.05, q[2]);
        return q;
      };
    const alSoltar = (e) => {
      if (punteros.has(e.pointerId)) oye.pointerup(e);
    };
    const accion = {
      desmonta() {
        toca();
        if ((desmon >= 0 && T - desmon < 3) || !L) return;
        camMeta = null;
        desmon = T;
        ponFase('desmonta');
        uno({ q: 'desmonta', brio: movilV() ? 0.7 : 0.95 });
      },
      onda() {
        toca();
        if (ap < 0) camMeta = null;
        const h = pos(0);
        todos({ q: 'onda', p: [h[0], h[1]], f: 4.2, R: 30 });
        for (let k = 0; k < 10; k++)
          est.pisadas.push({
            x: h[0] + Math.cos(k * 0.628) * 0.3,
            y: h[1] + Math.sin(k * 0.628) * 0.3,
            z: 0.02,
            f: 1,
          });
        ponFase('tumbo');
        suena('onda');
      },
      suelo(b) {
        toca();
        cuentas.suelo = ((cuentas.suelo || 0) + 1) % 3;
        const n = ['liso', 'colinas', 'escalones'][cuentas.suelo];
        b.setAttribute('aria-pressed', !!cuentas.suelo);
        b.textContent = ['Colinas', 'Colinas', 'Escalones'][cuentas.suelo];
        todos({ q: 'suelo', v: n });
        if (cuentas.suelo) ponFase('suelo');
        else if (fase === 'suelo') ponFase(reposo());
      },
      hielo(b) {
        toca();
        cuentas.hielo = !cuentas.hielo;
        b.setAttribute('aria-pressed', cuentas.hielo);
        todos({ q: 'hielo', v: cuentas.hielo });
        if (cuentas.hielo) ponFase('hielo');
        else if (fase === 'hielo') ponFase(reposo());
      },
      cables(b) {
        toca();
        cruzado = !cruzado;
        b.setAttribute('aria-pressed', cruzado);
        b.textContent = cruzado ? 'Descruzarlos' : 'Cruzar cables';
        ponTramo();
        todos({ q: 'cables', v: cruzado ? -1 : 1 });
        ponEdad(BASE);
        ap = cruzado ? 0 : -1;
        for (let i = 0; i < L; i++) {
          brasas[2 + i * 3] = 1.6;
          brasas[3 + i * 3] = 0.7;
        }
        suena('rotura');
        if (cruzado) {
          ponFase('cruce');
          const h = pos(0);
          for (let k = 0; k < 12; k++)
            est.pisadas.push({
              x: h[0] + Math.cos(k * 0.5236) * 0.35,
              y: h[1] + Math.sin(k * 0.5236) * 0.35,
              z: 0.02,
              f: 1,
            });
        } else {
          camara(null);
          ponFase(reposo());
        }
      },
      sonido(b) {
        const v = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', v);
        ponSonido(v);
      },
      dentro(b) {
        panel = !panel;
        $('.cuerpo-dentro').hidden = !panel;
        sec.classList.toggle('cuerpo-abierto', panel);
        $('[data-b=dentro]').setAttribute('aria-expanded', panel);
        if (panel) $('.cuerpo-cerrar').focus();
        else $('[data-b=dentro]').focus();
      },
      cerrar() {
        accion.dentro();
      },
      nervio() {
        const v = mudo() ? 1 : 0;
        elige();
        ponNervio(v);
      },
    };
    // quien mira decide sobre los mensajes: la película ya no los toca
    function elige() {
      if (cuentas.corte === 1) cuentas.corte = 2;
      if (fase) toca();
    }
    const pulsa = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.b) accion[b.dataset.b](b);
      if (b.dataset.p) {
        toca();
        suelta1();
        desmon = -1;
        $$('[data-p]').forEach((x) => x.setAttribute('aria-pressed', x === b));
        uno({ q: 'patas', v: +b.dataset.p });
        cuentas.roturas = cuentas.roturas || 0;
        $('.cuerpo-copias').textContent = 1 + 3 * b.dataset.p;
      }
      if (b.dataset.g) {
        const v = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', v);
        todos({ q: 'gravedad', v: v ? 1.62 : 9.81 });
      }
    };

    // ---------- sonido: cada pata es una nota; el paso es el ritmo ----------
    let ac = null,
      sal = null,
      tPie = 0;
    const NOTAS = [0, 3, 7, 10, 14, 17];
    function ponSonido(si) {
      if (si && !ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        sal = ac.createGain();
        sal.gain.value = 0.5;
        const r = ac.createConvolver(),
          n = (ac.sampleRate * 1.8) | 0,
          b = ac.createBuffer(2, n, ac.sampleRate);
        for (let c = 0; c < 2; c++) {
          const d = b.getChannelData(c);
          for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
        }
        r.buffer = b;
        const h = ac.createGain();
        h.gain.value = 0.22;
        sal.connect(ac.destination);
        sal.connect(r);
        r.connect(h);
        h.connect(ac.destination);
      }
      if (ac) si ? ac.resume() : ac.suspend();
      sonido = si;
    }
    function tono(f, v, d, tipo = 'sine', f2) {
      const t = ac.currentTime,
        o = ac.createOscillator(),
        g = ac.createGain();
      o.type = tipo;
      o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.006);
      g.gain.exponentialRampToValueAtTime(1e-4, t + d);
      o.connect(g);
      g.connect(sal);
      o.start(t);
      o.stop(t + d + 0.02);
    }
    function suena(q, a) {
      if (!sonido || !ac || ac.state !== 'running') return;
      if (q === 'pie') {
        if (ac.currentTime - tPie < 0.03) return;
        tPie = ac.currentTime;
        const f = 174.6 * Math.pow(2, NOTAS[a.pata] / 12);
        tono(f, 0.05 + 0.1 * a.f, 0.42);
        tono(f * 2.01, 0.02 * a.f, 0.18);
      } else if (q === 'rotura') {
        tono(320, 0.3, 0.5, 'triangle', 48);
        tono(900, 0.1, 0.22, 'sawtooth', 90);
      } else if (q === 'union') {
        [0, 7, 12].forEach((n, i) =>
          setTimeout(() => ac && tono(174.6 * Math.pow(2, n / 12), 0.14, 0.9), i * 90),
        );
      } else if (q === 'onda') tono(110, 0.5, 1.2, 'sine', 30);
    }

    // ---------- contrato ----------
    let limpia = true,
      roto = false;
    const sinPieza = () => {
      ob.forEach((o) => o.terminate());
      ob = [];
      if (esc) esc.quita();
      esc = null;
      sec.innerHTML =
        '<p class="cuerpo-sin">Tu navegador no puede ejecutar esta pieza.<br>Ábrela en un móvil u ordenador reciente.</p>';
    };
    const pausa = () => {
      suelta1();
      punteros.clear();
      vivo = false;
      cancelAnimationFrame(raf);
      todos({ q: 'para' });
      if (ac) ac.suspend();
    };
    const sigue = () => {
      if (vivo || !esc) return;
      vivo = true;
      ultimo = performance.now();
      rend = -1;
      if (sonido && ac) ac.resume();
      todos({ q: 'marcha' });
      raf = requestAnimationFrame(bucle);
    };
    function reinicia() {
      limpia = true;
      desmon = ap = -1;
      todos({ q: 'gravedad', v: 9.81 });
      $('[data-g]').setAttribute('aria-pressed', false);
      fase = '';
      tf = 0;
      tocado = false;
      acabado = false;
      luzDe = 'auto';
      dedo = null;
      punteros.clear();
      for (const k of ['roturas', 'uniones', 'sola', 'corte', 'suelo', 'hielo']) cuentas[k] = 0;
      $$('.cuerpo-voz p').forEach((p) => p.classList.remove('cuerpo-si'));
      sec.classList.remove('cuerpo-lista');
      if (panel) accion.dentro();
      $$('.cuerpo-mandos [aria-pressed]').forEach((b) => b.setAttribute('aria-pressed', false));
      $('[data-b=suelo]').textContent = 'Colinas';
      ponNervio(1);
      est.voz = 1;
      oper = [];
      fase = '';
      todos({ q: 'suelo', v: 'liso' });
      todos({ q: 'hielo', v: false });
      if (cruzado) {
        cruzado = false;
        todos({ q: 'cables', v: 1 });
      }
      $('[data-b=cables]').textContent = 'Cruzar cables';
      ponTramo();
      ponEdad(0);
      uno({ q: 'nace' });
      todos({ q: 'onda', p: [0, 0], f: 3, R: 60 });
      const p = cerca();
      esc.cam.dist = p[0];
      esc.cam.pitch = p[1];
      esc.cam.yaw = cam.yaw;
      camMeta = null;
      esc.cam.sube = 0;
      mezS = sepS = 0;
    }
    const cerca = () => (movilV() ? [4.4, 0.3] : [3.1, 0.2]);
    const pinCel = () => {
      // las células que se ven de verdad en este instante, y el núcleo hecho de células
      const x = [],
        c = esc.celulas(),
        d = c.d,
        mete = (p, R, t) => {
          const e = esc.proyecta(p),
            f = esc.proyecta([p[0], p[1], p[2] + R]);
          if (e[2] > 0.1 && isFinite(e[0] + e[1]))
            x.push(e[0], e[1], Math.max(0.6, Math.hypot(e[0] - f[0], e[1] - f[1])), t);
        };
      for (let i = 0; i < c.n; i++) {
        const o = i * 16;
        if (d[o + 11] > 0.05)
          mete([d[o], d[o + 1], d[o + 2]], d[o + 3], 0.35 + 0.5 * ((i * 0.618) % 1));
      }
      const h = pos(0),
        R = est.radio[0];
      for (let i = 0; i < 900; i++) {
        const z = 2 * ((i * 0.56984) % 1) - 1,
          a = i * 2.399963,
          q = Math.sqrt(1 - z * z),
          k = i < 620 ? 0.97 : 0.25 + 0.7 * ((i * 0.7548) % 1);
        mete(
          [h[0] + q * Math.cos(a) * R * k, h[1] + q * Math.sin(a) * R * k, h[2] + z * R * k],
          R * (i < 620 ? 0.052 : 0.075),
          0.55 + 0.4 * ((i * 0.414) % 1),
        );
      }
      mete(h, R * 0.42, 1);
      const n = x.length / 4;
      return {
        n,
        xyr: Float32Array.from({ length: n * 3 }, (_, i) => x[((i / 3) | 0) * 4 + (i % 3)]),
        tono: Float32Array.from({ length: n }, (_, i) => x[i * 4 + 3]),
      };
    };
    const api = {
      monta(s) {
        sec = s;
        roto = false;
        s.classList.add('cuerpo');
        s.innerHTML = HTML;
        cv = $('.cuerpo-lienzo');
        const movil = Math.min(innerWidth, innerHeight) < 600;
        try {
          esc = creaEscena(cv, { movil, quieto });
        } catch (e) {
          console.log('escena', e.message);
          esc = null;
        }
        if (!esc || typeof WebAssembly !== 'object') {
          sinPieza();
          return Promise.resolve(false);
        }
        esc.calidad(nit.v);
        s.onkeydown = (e) => {
          if (e.key === 'Escape' && panel) accion.dentro();
        };
        cv.addEventListener('webglcontextlost', (e) => e.preventDefault());
        cv.addEventListener('webglcontextrestored', () => {
          if (!esc) return;
          const c = { ...esc.cam };
          try {
            esc = creaEscena(cv, { movil, quieto });
            Object.assign(esc.cam, c);
            esc.calidad(nit.v);
          } catch {
            sinPieza();
          }
        });
        cam = { dist: movilV() ? 4.2 : 3.4, pitch: esc.cam.pitch, yaw: esc.cam.yaw };
        {
          const p = cerca();
          esc.cam.dist = p[0];
          esc.cam.pitch = p[1];
        }
        for (const k in oye)
          cv.addEventListener(k, oye[k], k === 'wheel' ? { passive: false } : undefined);
        addEventListener('pointerup', alSoltar);
        addEventListener('resize', tam);
        s.addEventListener('click', pulsa);
        const e = $('#cuerpo-edad');
        ponTramo();
        if (!CRUZ.length) $('[data-b=cables]').hidden = true;
        e.addEventListener('input', () => {
          toca();
          ponEdad(+e.value, true);
        });
        $('.cuerpo-np').textContent = num(RED_CUERPO.n);
        $('.cuerpo-copias').textContent = 16;
        $('.cuerpo-tabla').innerHTML = RED_CUERPO.tabla || '';
        $('.cuerpo-hecho').innerHTML = RED_CUERPO.hecho || '';
        palabras();
        const l = contrata();
        ponEdad(0);
        return l.then(() => {
          if (roto) {
            sinPieza();
            return false;
          }
          esc.tam();
          return true;
        });
      },
      // cada vez que arranca, la historia empieza desde el principio. Con azar:true se ve lo mismo
      // que se examina: nadie corta el cable por ti y a la que se atasca no se la empuja
      arranca(o = {}) {
        if (!esc) {
          if (o.solo && o.alAcabar) setTimeout(o.alAcabar, 2500);
          return;
        }
        modo = { solo: !!o.solo, azar: !!o.azar, alAcabar: o.alAcabar };
        if (!limpia || nervio !== 1) reinicia();
        limpia = false;
        acabado = false;
        T0 = T;
        listo.then(() => {
          todos({ q: 'ayuda', v: !modo.azar });
          todos({ q: 'nervio', v: nervio });
          ponFase('nace');
          sigue();
        });
      },
      para() {
        if (!esc) return;
        pausa();
        reinicia();
      },
      pausa() {
        if (esc) pausa();
      },
      sigue() {
        if (esc) listo.then(sigue);
      },
      quita() {
        api.para();
        ob.forEach((o) => o.terminate());
        ob = [];
        cuadros = [];
        mente = menteAnt = null;
        rend = -1;
        edad = 0;
        cuentas = {};
        cruzado = false;
        desmon = ap = -1;
        sobre = null;
        roza = -1;
        suelta = new Array(6).fill(-1);
        L = 5;
        est.vivo.fill(0);
        est.suelo.version = 0;
        est.suelo.h = new Float32Array(128 * 128);
        limpia = true;
        removeEventListener('pointerup', alSoltar);
        removeEventListener('resize', tam);
        if (esc) esc.quita();
        esc = null;
        if (ac) {
          ac.close();
          ac = null;
        }
        sec.removeEventListener('click', pulsa);
        sec.onkeydown = null;
        sec.innerHTML = '';
        sec.classList.remove('cuerpo', 'cuerpo-lista');
      },
      sonido: ponSonido,
      // la ingeniería a la vista: quitarle los mensajes, contar lo que calcula, enseñar el código
      // que corre y abrir el panel
      quitado() {
        return esc ? mudo() : false;
      }, // ¿tiene ahora mismo el cable cortado?
      sin(si) {
        if (!esc || (mudo() === !!si && cuentas.corte !== 1)) return;
        elige();
        ponNervio(si ? 0 : 1);
      },
      pulso() {
        const t = performance.timeOrigin + performance.now(),
          u = vivo ? oper.filter((x) => x[0] > t - 1000) : [];
        let red = 0,
          fisica = 0;
        const h = new Set();
        for (const x of u) {
          red += x[2];
          fisica += x[3];
          h.add(x[1]);
        }
        return { ops: red, hilos: h.size, fisica, cuerpos: vivo ? cuentas.n || 0 : 0 };
      },
      codigo() {
        const fichero = 'cuerpo/entrenamiento/red.h';
        return [
          {
            titulo: 'Lo que oye cada trozo',
            fichero,
            texto: CODIGO_CUERPO.oye,
            mando: {
              busca: '1.00',
              min: 0,
              max: 1,
              paso: 0.05,
              valor: nervio,
              pon(v) {
                if (!esc) return;
                elige();
                ponNervio(v);
              },
            },
          },
          { titulo: 'Lo que decide cada trozo', fichero, texto: CODIGO_CUERPO.piensa },
        ];
      },
      dentro(si) {
        if (esc && panel !== !!si) accion.dentro();
      },
      // repite el examen aquí mismo, en otro obrero, con 96 cuerpos sorteados en este momento. Si
      // el aparato va lento, para a los 15 segundos con los que lleve
      examen(
        avisa,
        { total = 96, semilla = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1 } = {},
      ) {
        let w = null,
          r = {
            con: { bien: 0, hechos: 0, total, media: 0, valores: [] },
            sin: { bien: 0, hechos: 0, total, media: 0, valores: [] },
          },
          acaba;
        const texto = () => ({
          ...r,
          semilla,
          pregunta: '¿Avanzan 5 metros en 10 segundos?',
          unidad: 'cuerpos',
          condiciones:
            'Cuerpos de cinco patas sorteados ahora mismo. Se les pide 1 metro por segundo, en llano. Sin mensajes es la misma red con los mensajes cortados.',
        });
        const fin = new Promise((si) => {
          acaba = (mas) => {
            if (w) w.terminate();
            w = null;
            si({ ...texto(), ...mas });
          };
          try {
            if (!edades.length) edades = desempaca();
            const u = URL.createObjectURL(
              new Blob(['(' + EXAMINADOR + ')()'], { type: 'text/javascript' }),
            );
            w = new Worker(u);
            w.onerror = () => acaba({ fallo: true });
            w.onmessage = (e) => {
              const m = e.data;
              if (m.q === 'fallo') return acaba({ fallo: true });
              r = m.r;
              if (m.q === 'fin') return acaba();
              try {
                avisa && avisa(texto());
              } catch {}
            };
            w.postMessage({
              wasm: bin(MOTOR_CUERPO),
              red: edades[BASE],
              azar: TODAS[BASE].r,
              semilla,
              total,
              limite: 15000,
            });
            setTimeout(() => URL.revokeObjectURL(u), 4000);
          } catch {
            acaba({ fallo: true });
          }
        });
        return {
          fin,
          corta() {
            acaba({ cortado: true });
          },
        };
      },
      recibe() {
        if (!cuadros[0] || !esc)
          return { n: 0, xyr: new Float32Array(0), tono: new Float32Array(0) };
        if (!limpia) reinicia();
        mezcla(0);
        for (let j = 0; j < NB; j++) est.vivo[j] = j && suelta[((j - 1) / 3) | 0] < -1 ? 0 : 1;
        pinta(0.001);
        return pinCel();
      },
      entrega() {
        return esc && cuadros[0]
          ? pinCel()
          : { n: 0, xyr: new Float32Array(0), tono: new Float32Array(0) };
      },
      pesos() {
        if (!edades.length) edades = desempaca();
        return [{ nombre: 'cuerpo', valores: edades[BASE] }];
      },
    };
    const tam = () => esc && esc.tam();
    if (PRUEBA)
      window.PRUEBA_CUERPO = {
        est,
        api,
        accion,
        get cuadros() {
          return cuadros;
        },
        get fase() {
          return fase;
        },
        get dedo() {
          return dedo;
        },
        get roza() {
          return roza;
        },
        busca,
        cuentas,
        get esc() {
          return esc;
        },
        uno,
        todos,
        ponEdad,
        ponFase,
        camara,
        async avanza(s, todo = 0) {
          const n = Math.round(s * 30);
          const t0 = cuadros[0]?.tB || 0;
          const v = vivo;
          vivo = false;
          cancelAnimationFrame(raf);
          todos({ q: 'para' });
          for (let i = 0; i < n; i += 3) {
            const k = Math.min(3, n - i),
              ant = ob.map((_, q) => cuadros[q]?.tB || 0);
            todos({ q: 'pasos', n: k });
            await new Promise((si) => {
              const m = () =>
                ob.every((_, q) => (cuadros[q]?.tB || 0) > ant[q] + (k - 0.5) / 30)
                  ? si()
                  : setTimeout(m, 1);
              m();
            });
            const e = esc.pinta;
            if (i + 3 < n && !todo) esc.pinta = () => {};
            pinta(k / 30);
            esc.pinta = e;
          }
          return [fase, edad, suelta.join(), cuadros.map((c) => c.gasto?.toFixed(1)).join()].join(
            ' ',
          );
        },
      };
    return api;
  })();
})();
