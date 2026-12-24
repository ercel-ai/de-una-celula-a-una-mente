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
            gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, N + base[i], ANCHO, h, gl.RGBA, gl.FLOAT, x.B, d);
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
