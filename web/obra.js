// El director: un solo plano continuo. Lleva las células de una pieza a la siguiente y dibuja el
// final.
// Orden: pequeñas utilidades, el vuelo, el final, la portada como pieza, el recorrido.
{
  const V = window.VIDA;
  if (V) {
    const { gl, prog, tex, liga, revela, FSCEL, PLENO, FOV } = V,
      $ = (id) => document.getElementById(id),
      raiz = document.documentElement;
    const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches,
      num = (n) => n.toLocaleString('es-ES', { useGrouping: 'always' }),
      sale = (x) => {
        x = Math.min(1, Math.max(0, x));
        return x * x * x * (x * (x * 6 - 15) + 10);
      };
    const CAM =
      'uniform vec3 ojo;uniform mat3 giro;uniform vec2 foco;vec4 pro(vec3 p){vec3 q=transpose(giro)*(p-ojo);return vec4(q.xy*foco,-q.z*.0001,-q.z);}';
    const pBase = prog(
      PLENO,
      'uniform vec2 res;out vec4 o;void main(){vec2 u=gl_FragCoord.xy/res*2.-1.;o=vec4(mix(vec3(.0045,.0026,.021),vec3(.0009,.0006,.006),smoothstep(.1,1.5,length(u*vec2(.8,1.)+vec2(0,-.1)))),1);}',
    );
    const base = () => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, V.hdr.f);
      gl.viewport(0, 0, V.RW, V.RH);
      gl.disable(gl.BLEND);
      gl.useProgram(pBase.p);
      gl.uniform2f(pBase.u.res, V.RW, V.RH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    // ---------- el vuelo entre piezas ----------
    const pVuelo = prog(
      `
        layout(location = 0) in vec4 a;
        layout(location = 1) in vec4 b;
        layout(location = 2) in vec4 c;
        uniform float k, t, dpr;
        uniform vec2 pant;
        out vec2 uv;
        flat out vec4 est, oc;
        flat out float act, px, fade, sem;
        out vec3 mundo;
        void main() {
          uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
          float e = clamp(k * 1.5 - c.y * .5, 0., 1.), s = e * e * e * (e * (e * 6. - 15.) + 10.),
                m = sin(3.14159 * s);
          vec2 d = b.xy - a.xy,
               p = mix(a.xy, b.xy, s) + vec2(-d.y, d.x) * .20 * m * (c.z - .5) * 2. +
                   vec2(cos(c.x * 40. + t * 1.3), sin(c.x * 57. + t * 1.1)) * m * pant.y * .07;
          p.y -= m * pant.y * .05 * c.x;
          float r = mix(a.z, b.z, s) * (1. + .7 * m * c.x);
          px = r * dpr;
          float ext = r * (1. + 2.5 / max(px, 1.));
          est = vec4(1, .5, mix(a.w, b.w, s), 0);
          oc = vec4(c.z - .5, c.x - .5, 0, 0) * 1.4;
          act = m * .55 * step(.55, c.z);
          fade = 1.;
          sem = c.x;
          mundo = vec3((p - pant * .5) * vec2(1, -1) / pant.y * 200., 0);
          vec2 q = p + uv * vec2(1, -1) * ext;
          uv *= ext / max(r, .01);
          gl_Position = vec4(q / pant * vec2(2, -2) + vec2(-1, 1), 0, 1);
          if (r < .05) gl_Position = vec4(2, 2, 2, 1);
        }`,
      FSCEL,
    );
    const vao = gl.createVertexArray(),
      bufs = [0, 1, 2].map(() => gl.createBuffer());
    let nVuelo = 0;
    const vaoCero = gl.getParameter(gl.VERTEX_ARRAY_BINDING);
    const cargaVuelo = (A, B) => {
      // cada columna de células va a su columna; si faltan, una se divide; si sobran, se funden
      const n = (nVuelo = Math.max(A.n, B.n, 1)),
        orden = (X, az) => {
          const i = [...Array(X.n).keys()],
            k = i.map((j) => X.xyr[j * 3] + (Math.random() - 0.5) * innerWidth * az);
          return i.sort((p, q) => k[p] - k[q]);
        },
        ia = orden(A, 0.12),
        ib = orden(B, 0.02),
        a = new Float32Array(n * 4),
        b = new Float32Array(n * 4),
        c = new Float32Array(n * 4);
      const pon = (d, X, o, i, nX, j) => {
        if (!nX) {
          d.set([innerWidth / 2, innerHeight / 2, 0, 0.5], i * 4);
          return;
        }
        const q = o[Math.min(nX - 1, Math.floor((j * nX) / n))];
        d.set([X.xyr[q * 3], X.xyr[q * 3 + 1], X.xyr[q * 3 + 2], X.tono[q]], i * 4);
      };
      for (let i = 0; i < n; i++) {
        pon(a, A, ia, i, A.n, i);
        pon(b, B, ib, i, B.n, i);
        c.set([Math.random(), Math.random(), Math.random(), 0], i * 4);
      }
      gl.bindVertexArray(vao);
      [a, b, c].forEach((d, i) => {
        gl.bindBuffer(gl.ARRAY_BUFFER, bufs[i]);
        gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW);
        gl.enableVertexAttribArray(i);
        gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 0, 0);
        gl.vertexAttribDivisor(i, 1);
      });
      gl.bindVertexArray(vaoCero);
    };
    let tVuelo = 0;
    const trazaVuelo = (k, t, luz) => {
      gl.enable(gl.BLEND);
      gl.blendColor(luz, luz, luz, luz);
      gl.blendFunc(luz < 1 ? gl.CONSTANT_COLOR : gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pVuelo.p);
      gl.bindVertexArray(vao);
      gl.uniform1f(pVuelo.u.k, k);
      gl.uniform1f(pVuelo.u.t, t);
      gl.uniform1f(pVuelo.u.dpr, V.RH / innerHeight);
      gl.uniform2f(pVuelo.u.pant, innerWidth, innerHeight);
      gl.uniform1f(pVuelo.u.desen, 0);
      gl.uniform1f(pVuelo.u.brasa, 1);
      gl.uniform3f(pVuelo.u.luz, 40 * Math.sin(t), 10, 20);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nVuelo);
      gl.bindVertexArray(vaoCero);
    };
    const pintaVuelo = (k, t) => {
      base();
      trazaVuelo(k, (tVuelo = t), 1);
      revela(t, 1);
    };

    // ---------- el final: todos los números a la vista ----------
    // lo que está escribiendo la red, al lado de sus números: cada célula, una esfera
    const pMini = prog(
      `
        uniform vec4 caja;
        out vec2 v;
        void main() {
          vec2 u = vec2(gl_VertexID & 1, gl_VertexID >> 1);
          v = vec2(u.x, 1. - u.y);
          gl_Position = vec4(caja.xy + (u * 2. - 1.) * caja.zw, 0, 1);
        }`,
      `
        in vec2 v;
        uniform sampler2D s, ent;
        uniform float luz, con;
        out vec4 o;
        float az(vec2 p) {
          return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
        }
        void main() {
          ivec2 T = textureSize(s, 0);
          vec2 g = v * vec2(T);
          ivec2 c = ivec2(floor(g));
          vec3 col = vec3(0);
          float w = length(vec2(dFdx(g.x), dFdy(g.y))), F = 0.;
          vec2 b = fract(g) - .5;
          for (int j = -1; j < 2; j++)
            for (int i = -1; i < 2; i++) {
              ivec2 q = c + ivec2(i, j);
              if (q.x < 0 || q.y < 0 || q.x >= T.x || q.y >= T.y) continue;
              if (con > 0.) {
                vec2 p = vec2(i, j),
                     k = mix(.5 * (.5 + b * p) * (.5 + b * p), .75 - b * b, equal(p, vec2(0)));
                F += k.x * k.y * smoothstep(.2, .8, texelFetch(ent, q, 0).r);
              }
              vec4 e = texelFetch(s, q, 0);
              float a = clamp(e.r, 0., 1.3), h = az(vec2(q) + .5),
                    r = .68 * smoothstep(.10, .85, a) * (.86 + .28 * h);
              if (r < .05) continue;
              vec2 d = (g - vec2(q) - .5 - (vec2(h, az(vec2(q) + 4.1)) - .5) * .3) / r;
              float l = length(d), m = 1. - smoothstep(1. - w / r, 1. + w / r * .3, l);
              if (m <= 0.) continue;
              float z = sqrt(max(0., 1. - l * l)), hu = clamp(e.b, 0., 1.) + (h - .5) * .16;
              vec3 n = vec3(d.x, -d.y, z);
              vec3 k = mix(vec3(.030, .055, .62), vec3(.055, .24, .93), smoothstep(0., .42, hu));
              k = mix(k, vec3(.22, .67, .90), smoothstep(.36, .80, hu));
              k = mix(k, vec3(.66, .90, 1.), .8 * smoothstep(.86, 1.15, hu));
              float dif = .25 + .9 * max(0., dot(n, normalize(vec3(-.45, .75, .62))));
              col = max(col, (k * dif * 1.5 + vec3(.16, .48, 1.) * pow(1. - z, 2.6) * .3) * m);
            }
          // con línea, el contorno de la palabra que sale con todos los números
          if (con > 0.) {
            float d = abs(F - .57) / max(1e-4, length(vec2(dFdx(F), dFdy(F))));
            col += vec3(.62, .86, 1.) * con * (1. - smoothstep(.7, 1.7, d)) * step(.02, F);
          }
          o = vec4(col * luz, 0);
        }`,
    );
    const NOMBRE = {
        crece: 'La que escribe',
        cuerpo: 'La que anda',
        dibujo: 'La que dibuja',
        decide: 'La que caza',
      },
      ANCHO = 2048;
    const pLuz = prog(
      `
        layout(location = 0) in vec2 q;
        layout(location = 1) in float w;
        uniform vec2 sitio, lado;
        uniform vec3 bola, dedo, elig;
        uniform float masa, relieve, alzado, niebla, nucleo, enc, suma, sentido, esf, R, t, alto,
            brillo, brilloE, gira;
        uniform vec4 onda;
        uniform vec3 tinte;
        uniform float logo, cultivo;
        uniform sampler2D placas, tejido;
        uniform int centro;
        ${CAM}flat out vec3 col;
        flat out float tam;
        uint hs(uint x) {
          x ^= x >> 16u;
          x *= 0x7feb352du;
          x ^= x >> 15u;
          x *= 0x846ca68bu;
          x ^= x >> 16u;
          return x;
        }
        float az(int i, uint s) {
          return float(hs(uint(i) * 747796405u + s * 2891336453u) >> 8u) / 16777216.;
        }
        void main() {
          int i = gl_VertexID;
          float m = abs(w);
          vec3 a = vec3(q + sitio, relieve * enc * (m * m * .8 + m * .3) * alzado);
          float h1 = az(i, 1u), h2 = az(i, 2u), h3 = az(i, 3u), h4 = az(i, 4u);
          float wv = 0.;
          if (onda.x > 0.) {
            vec2 qo = (a.xy - vec2(0., onda.y)) / onda.z;
            float dw = length(qo * vec2(1., .8)) + .05 * sin(qo.x * 9. + onda.w) +
                       .04 * sin(qo.y * 11. - onda.w * 1.3);
            wv = exp(-pow((fract(dw * 1.6 - onda.w * .34) - .5) * 5.4, 2.)) * onda.x;
            a.z += wv * onda.z * (.02 + .19 * pow(h3, 6.)) * (.35 + m);
          }
          float u = h1 * 2. - 1., f = h2 * 6.2831853 + gira;
          vec3 n = vec3(sqrt(1. - u * u) * cos(f), u, sqrt(1. - u * u) * sin(f));
          vec3 b = bola + (centro == 1 ? vec3(.20, .20, .62) * R + n * R * .26 * pow(h3, .4)
                                       : n * R * (h3 < .8 ? 1. - .012 * h4 : pow((h3 - .8) * 5., .4)));
          float e = clamp(esf * 1.7 - h4 * .7, 0., 1.);
          e = e * e * e * (e * (e * 6. - 15.) + 10.);
          // al final, la red de la portada vuelve a cultivar el símbolo de Ercel, y cada número va a un punto de sus placas cuando allí ya hay una célula viva
          vec4 pl = texelFetch(placas, ivec2(int(az(i, 5u) * 256.), int(az(i, 6u) * 256.)), 0);
          float l = clamp(logo * 1.6 - h2 * .6, 0., 1.);
          if (cultivo > 0.)
            l = min(l,
                    clamp(texture(tejido, (vec2(pl.x * .5 + .5, .5 - pl.y * .5) * 37. + 3.5) / 44.).r *
                                  1.5 -
                              h2 * .4,
                          0., 1.));
          l = l * l * l * (l * (l * 6. - 15.) + 10.);
          vec3 fl = bola + vec3(pl.xy * 1.12 * R, (h4 - .5) * R * .10 * pl.z);
          b = mix(b, fl, l) + n * l * (1. - l) * 4. * R * .22 * h3;
          vec3 p = mix(a, b, e);
          float g = e * (1. - e) * 4., an = g * 1.3;
          vec3 pb = p - bola;
          pb.xz = mix(pb.xz, mat2(cos(an), sin(an), -sin(an), cos(an)) * pb.xz, e);
          p = pb + bola + n * g * R * .35 * h3;
          float on = smoothstep(0., .12, enc * 1.12 - (.5 + sentido * q.y / lado.y) * .75 - h1 * .25),
                br = (.05 + 1.5 * m * m + .35 * m) * suma;
          br = mix(br, br * br * .42 + .010, masa);
          br *= 1. + .25 * sin(t * 1.7 + h2 * 40.);
          br *= 1. + onda.x * (wv * wv * (.75 + 2.2 * m + 9. * smoothstep(.90, 1., h3)) - .78);
          float dd = length(a.xy - dedo.xy) / max(dedo.z, .01), toque = (1. - e) * exp(-dd * dd);
          p.z += toque * dedo.z * .30 * (.35 + h3);
          br += toque * (.5 + 2.2 * m);
          vec3 c = w > 0. ? mix(vec3(.10, .38, .95), vec3(.42, .84, 1.), m)
                          : mix(vec3(.07, .12, .80), vec3(.40, .22, 1.), m);
          c = mix(c, tinte * (w > 0. ? .42 + m : .20 + .85 * m), .72);
          if (onda.x > 0.) c = mix(c, vec3(1., .62, .44), onda.x * wv * smoothstep(.93, 1., h3) * .85);
          vec3 vis = normalize(ojo - p);
          float fr = dot(n, vis), dif = .10 + .9 * max(0., dot(n, normalize(vec3(-.45, .75, .62)))),
                rim = pow(1. - abs(fr), 3.);
          vec3 nw = n + .55 * vec3(sin(n.y * 3.1 + t * .35), sin(n.z * 2.7 - t * .28),
                                   sin(n.x * 3.3 + t * .31));
          float ve = .5 + .5 * sin(nw.x * 4.2 + 2.1 * sin(nw.y * 3.6) + t * .2),
                ov = .5 + .5 * sin(nw.z * 5.1 + 1.7 * sin(nw.x * 4.4) - t * .17);
          vec3 ce =
              mix(mix(vec3(.10, .30, 1.), vec3(.36, .86, 1.), ve), vec3(.62, .34, 1.), ov * ov * .75);
          ce = mix(ce, vec3(1., .70, .52), pow(ve * ov, 3.) * .55) *
                   (.30 + 1.5 * pow(ve * (1. - .5 * ov), 1.6) + .25 * m) * (dif * .85 + .18) +
               vec3(.45, .82, 1.) * rim * 1.9;
          ce = mix(ce, tinte * (.25 + 1.3 * ve) * (dif * .9 + .2) + tinte * rim, .45);
          ce *= (fr < 0. ? .22 : 1.) * (.55 + m);
          if (centro == 1) ce = vec3(.55, .86, 1.) * (.35 + m) * nucleo * mix(1., .12, l);
          if (l > 0.)
            ce = mix(ce,
                     mix(vec3(.30, .78, 1.), vec3(.06, .26, 1.), clamp(pl.x * .5 + .5, 0., 1.)) *
                         (.35 + 1.1 * m + .5 * pl.w) * 2.3,
                     l * (centro == 1 ? .9 : 1.));
          bool este = elig.z > .5 && abs(q.x - elig.x) < .1 && abs(q.y - elig.y) < .1;
          float ds = length(ojo - p), nie = exp(-ds * niebla);
          vec3 k = mix(c * br * brillo * nie, ce * brilloE, e);
          if (este) k = vec3(9., 3.5, 1.6);
          vec4 pp = pro(p);
          gl_Position = pp;
          float z = mix(.40, .34, e) * foco.y / max(pp.w, .01) * alto;
          if (este) z = max(z * 2.2, 9.);
          tam = max(z, 1.6);
          gl_PointSize = min(tam, 300.);
          col = k * on * min(1., z * z / (tam * tam));
          if (on < .01 || pp.w < .1) gl_Position = vec4(2, 2, 2, 1);
        }`,
      `
        flat in vec3 col;
        flat in float tam;
        out vec4 o;
        void main() {
          vec2 u = gl_PointCoord * 2. - 1.;
          float d = length(u), a = 1. - smoothstep(1. - min(.9, 3. / tam), 1., d);
          if (tam > 6.) {
            float z = sqrt(max(0., 1. - d * d));
            a *= .35 + .65 * z + 1.2 * exp(-dot(u - vec2(-.3, -.35), u - vec2(-.3, -.35)) * 14.);
          }
          o = vec4(col * a, a);
        }`,
    );
    // 65.536 puntos repartidos por igual dentro de las placas del logotipo, sacados de su propio
    // dibujo
    const dPlacas = new Float32Array(256 * 256 * 4),
      tPlacas = tex(256, 256, gl.RGBA32F, gl.RGBA, gl.FLOAT);
    (async () => {
      const n = 512,
        c = document.createElement('canvas');
      c.width = c.height = n;
      const x = c.getContext('2d', { willReadFrequently: true }),
        d = dPlacas,
        t = document.querySelector('.globo path')?.getAttribute('d');
      if (t) {
        x.setTransform(n / 276, 0, 0, n / 276, (-826 * n) / 276, (-562 * n) / 276);
        x.fill(new Path2D(t));
      } else {
        x.arc(n / 2, n / 2, n / 2, 0, 7);
        x.fill();
      }
      const im = x.getImageData(0, 0, n, n).data,
        den = (i, j) => i >= 0 && j >= 0 && i < n && j < n && im[(j * n + i) * 4 + 3] > 127,
        den1 = [];
      for (let j = 0; j < n; j++) {
        if (CALMA.harta) await CALMA.cede();
        for (let i = 0; i < n; i++) if (den(i, j)) den1.push(j * n + i);
      }
      for (let k = 0; k < 65536; k++) {
        if (!(k & 511) && CALMA.harta) await CALMA.cede();
        const q = den1[(Math.random() * den1.length) | 0],
          i = q % n,
          j = (q / n) | 0;
        let b = 5;
        for (const r of [2, 4, 6, 9])
          if (!(den(i - r, j) && den(i + r, j) && den(i, j - r) && den(i, j + r))) {
            b = r < 3 ? 0 : r < 5 ? 1 : r < 7 ? 2 : 3;
            break;
          }
        d.set(
          [((i + Math.random()) / n) * 2 - 1, 1 - ((j + Math.random()) / n) * 2, 1, b < 2 ? 1 : 0],
          k * 4,
        );
      }
      await CALMA.cede();
      gl.bindTexture(gl.TEXTURE_2D, tPlacas);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, 256, 256, gl.RGBA, gl.FLOAT, d);
    })();
    const vaoLuz = gl.createVertexArray(),
      bLuz = gl.createBuffer(),
      GRANDE = 200000;
    gl.bindVertexArray(vaoLuz);
    gl.bindBuffer(gl.ARRAY_BUFFER, bLuz);
    gl.bufferData(gl.ARRAY_BUFFER, 64, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.SHORT, false, 8, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 1, gl.SHORT, true, 8, 4);
    gl.bindVertexArray(vaoCero);
    const TINTE = {
      crece: [0.34, 0.8, 1],
      cuerpo: [0.22, 0.46, 1],
      decide: [1, 0.55, 0.34],
      dibujo: [0.6, 0.4, 1],
    };
    // los números que sobran para escribir «ercel», barajados, y el que no puede faltar: los midió
    // poda/
    const UNO = window.UNO?.uno ?? -1,
      SOBRAN = (() => {
        if (!window.UNO) return [];
        const b = atob(window.UNO.sobran),
          l = [];
        for (let i = 0; i < b.length * 8; i++)
          if ((b.charCodeAt(i >> 3) >> (7 - (i % 8))) & 1) l.push(i);
        let s = 7;
        for (let i = l.length - 1; i > 0; i--) {
          s = (s * 16807) % 2147483647;
          const j = s % (i + 1);
          [l[i], l[j]] = [l[j], l[i]];
        }
        return l;
      })();
    const fin = {
      redes: [],
      N: 0,
      t: 0,
      dt: 0,
      paso: 0,
      R: 1,
      cam: { z: 1, y: 0, x: 0, yaw: 0, pit: 0 },
      gx: 0,
      gy: 0,
      elegido: null,
      dedo: [0, -1e5, 1],
      mx: 0,
      my: 0,
      clave: '',
      nie: 0.55,
      masa: 1,
      tope: Math.min(innerWidth, innerHeight) < 600 ? 420000 : 3e6,
      lentos: 0,
      // reparte cada red en el suelo: las pequeñas, en un cuadrado; las grandes, matriz a matriz,
      // como manzanas de una ciudad
      planta(q) {
        const n = q.trozos.reduce((a, v) => a + v.length, 0);
        if (n < GRANDE) {
          const v = new Float32Array(n);
          let o = 0;
          for (const x of q.trozos) {
            v.set(x, o);
            o += x.length;
          }
          const L = Math.ceil(Math.sqrt(n));
          return { n, ancho: L, fondo: L, bl: [{ v, w: L, x: 0, y: 0 }], baja: true };
        }
        const resto = [],
          g = [];
        for (const v of q.trozos) (v.length < 1500 ? resto : g).push(v);
        if (resto.length) {
          const v = new Float32Array(resto.reduce((a, x) => a + x.length, 0));
          let o = 0;
          for (const x of resto) {
            v.set(x, o);
            o += x.length;
          }
          g.push(v);
        }
        const bl = [],
          H = 24;
        let x = 0,
          y = 0,
          h = 0,
          W = 0;
        const TOPE = Math.sqrt(n) * 1.26;
        for (const v of g) {
          const d = [192, 256, 128, 96, 64].find((d) => v.length % d === 0 && v.length / d >= 32),
            m = d ? v.length / d : Math.ceil(Math.sqrt(v.length)),
            w = d ? Math.max(d, m) : m,
            al = Math.ceil(v.length / w);
          if (x && x + w > TOPE) {
            x = 0;
            y += h + H;
            h = 0;
          }
          bl.push({ v, w, x, y });
          x += w + H;
          h = Math.max(h, al);
          W = Math.max(W, x - H);
        }
        const fila = {};
        for (const b of bl) (fila[b.y] ??= []).push(b);
        for (const l of Object.values(fila)) {
          const u = l.at(-1),
            d = Math.floor((W - u.x - u.w) / 2);
          for (const b of l) b.x += d;
        }
        return { n, ancho: W, fondo: y + h, bl, baja: false };
      },
      async datos(l) {
        const clave = l.map((q) => q.nombre + q.trozos.reduce((a, v) => a + v.length, 0)).join(),
          pausa = () => CALMA.harta && CALMA.cede();
        if (clave === this.clave) return;
        const redes = [];
        let ini = 0,
          y = 0;
        for (const q of l) {
          await pausa();
          const p = this.planta(q);
          if (!p.n) continue;
          redes.push({
            ...p,
            nombre: q.nombre,
            ini,
            lado: p.fondo,
            x: 0,
            y: 0,
            alto: Math.min(26, p.fondo * 0.12),
            enc: 0,
            grande: p.n >= GRANDE,
          });
          ini += p.n;
        }
        // todas en el mismo suelo y a la misma escala: un número, una luz, siempre con la misma
        // separación
        {
          const ch = redes.filter((r) => !r.grande),
            al = Math.max(0, ...ch.map((r) => r.fondo)),
            an = ch.reduce((a, r) => a + r.ancho, 0) + 56 * Math.max(0, ch.length - 1);
          let x = -an / 2;
          for (const r of ch) {
            r.x = Math.round(x + r.ancho / 2);
            x += r.ancho + 56;
          }
          y = al * 0.5 + 70;
          for (const r of redes)
            if (r.grande) {
              r.y = Math.round(y + r.fondo * 0.5);
              y += r.fondo + 70;
            }
          this.fila = [an, al];
        }
        const buf = new ArrayBuffer(ini * 8),
          d = new Int16Array(buf);
        for (const r of redes) {
          let s = 0;
          for (const b of r.bl) {
            for (let i = 0; i < b.v.length; i++) s += b.v[i] * b.v[i];
            await pausa();
          }
          const media = Math.sqrt(s / r.n);
          const cx = r.ancho >> 1,
            cy = r.fondo >> 1,
            sg = r.baja ? -1 : 1;
          // orden barajado, para poder pintar menos luces en equipos lentos sin dejar huecos
          let P = Math.floor(r.n * 0.6180339887) | 1;
          const mcd = (a, b) => (b ? mcd(b, a % b) : a);
          while (mcd(P, r.n) > 1) P += 2;
          let k = 0;
          const ini4 = r.ini * 4;
          for (const b of r.bl) {
            let q = 0;
            for (const x of b.v) q += x * x;
            q = Math.sqrt(q / b.v.length);
            s = 32767 / ((r.grande ? Math.pow(q, 0.8) * Math.pow(media, 0.2) : media) * 2.6 || 1);
            for (let i = 0; i < b.v.length; i++, k++) {
              if (!(i & 8191)) await pausa();
              const c = i % b.w,
                f = (i - c) / b.w;
              let e = r.grande ? (k * P) % r.n : k;
              e = ini4 + e * 4;
              d[e] = b.x + c - cx;
              d[e + 1] = sg * (b.y + f - cy);
              d[e + 2] = Math.max(-32767, Math.min(32767, b.v[i] * s));
            }
          }
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, bLuz);
        gl.bufferData(gl.ARRAY_BUFFER, buf.byteLength, gl.STATIC_DRAW);
        for (let i = 0, L = 1 << 17; i < d.length; i += L) {
          await pausa();
          gl.bindBuffer(gl.ARRAY_BUFFER, bLuz);
          gl.bufferSubData(gl.ARRAY_BUFFER, i * 2, d, i, Math.min(L, d.length - i));
        }
        {
          const r = redes[0];
          if (r && !r.grande) r.d = d.slice(r.ini * 4, (r.ini + r.n) * 4);
        }
        this.clave = clave;
        this.redes = redes;
        this.N = ini;
        this.R = Math.max(...this.redes.map((r) => r.lado)) * 0.42;
        const f = this.redes.at(-1),
          b0 = this.fila[1] * 0.5;
        this.largo = f.y + f.lado * 0.5 + b0;
        this.medio = (f.y + f.lado * 0.5 - b0) / 2;
        this.anchura = Math.max(...this.redes.map((r) => r.ancho));
        this.bola = [0, this.medio, this.R * 1.6];
      },
      lejos(l) {
        const a = innerWidth / innerHeight;
        return (l * 1.12) / (FOV * Math.min(a * (a < 0.8 ? 1 : 0.62), a < 0.8 ? 0.62 : 0.74));
      },
      // cámara: de frente a la primera red, vuelo bajo sobre cada una, subida para verlas todas, y
      // la esfera
      meta() {
        const r = this.redes,
          n = r.length,
          k = Math.min(this.paso, n - 1),
          q = r[k],
          v = innerWidth / innerHeight < 0.8,
          u = Math.min(1, this.dt / 6);
        const caben = (w, h) => {
          const a = innerWidth / innerHeight;
          return (
            (1.12 * Math.max(w / (a * (a < 0.8 ? 0.86 : 0.8)), h / (a < 0.8 ? 0.46 : 0.56))) / FOV
          );
        };
        if (this.paso === 0 && V.mini) {
          const z = (q.lado * 1.12) / (FOV * (v ? 0.47 : 0.7)),
            b = (z * FOV) / 2,
            w = Math.min(1, this.dt / 7);
          return {
            z: v ? Math.max(z, (q.lado * 1.12) / (((FOV * innerWidth) / innerHeight) * 0.92)) : z,
            x: q.x - (v ? 0 : (0.4 * b * innerWidth) / innerHeight),
            y: q.y - b * (v ? -0.02 : 0.08),
            cz: 0,
            yaw: v ? 0 : -0.22 + 0.12 * w,
            pit: 0.1 + 0.1 * w,
          };
        }
        if (this.paso === 0 && this.dt < 1.5)
          return { z: this.lejos(q.lado), x: q.x, y: q.y - q.lado * 0.06, cz: 0, yaw: 0, pit: 0 };
        // las demás pequeñas, al lado de la primera y sin cambiar de escala
        if (this.paso && this.paso < n && !q.grande) {
          const x0 = r[0].x - r[0].ancho / 2,
            x1 = q.x + q.ancho / 2,
            al = Math.max(...r.slice(0, k + 1).map((e) => e.lado)),
            w = Math.min(1, this.dt / 3.4);
          return {
            z: caben(x1 - x0, al),
            x: (x0 + x1) / 2,
            y: q.y - al * (v ? 0.16 : 0.12),
            cz: 0,
            yaw: 0.1 - 0.16 * w,
            pit: 0.5 - 0.08 * w,
          };
        }
        if (this.paso < n && q.grande) {
          const w = Math.min(1, this.dt / 4.8),
            e = 0.35 * w + 0.65 * w * w * (3 - 2 * w);
          return {
            z: 78 + 46 * w,
            x: -q.ancho * 0.1 + q.ancho * 0.16 * w,
            y: q.y - q.fondo * 0.5 + 50 + q.fondo * 0.74 * e,
            cz: 4,
            yaw: 0.3 - 0.5 * w,
            pit: 1.3 - 0.09 * w,
          };
        }
        if (this.paso < n)
          return {
            z: q.lado * (v ? 1.05 : 0.74),
            x: q.x,
            y: q.y - q.lado * (0.12 - 0.2 * u),
            cz: q.lado * (v ? -0.1 : -0.03),
            yaw: 0.42 - 0.5 * u,
            pit: 1.12 - 0.1 * u,
          };
        if (this.paso === n) {
          const w = u * u * (3 - 2 * u);
          return {
            z: Math.max(this.largo * (v ? 1.7 : 1.6), this.anchura * (v ? 2.9 : 1.0)),
            x: v ? 0 : -this.anchura * 0.2,
            y: this.medio - this.largo * (v ? 0.21 : 0.13),
            cz: 0,
            yaw: -0.34 + 0.4 * w,
            pit: 0.92 - 0.16 * w,
          };
        }
        const b = this.bola;
        if (this.paso === n + 1)
          return {
            z: this.lejos(this.R * 2.1),
            x: 0,
            y: b[1] - this.R * 0.16,
            cz: b[2],
            yaw: 0,
            pit: 0,
          };
        if (this.paso === n + 2)
          return {
            z: this.lejos(this.R * (v ? 3.1 : 2.5)),
            x: v ? 0 : -this.R * 0.95,
            y: b[1] - this.R * (v ? 0.62 : 0.22),
            cz: b[2],
            yaw: v ? 0 : 0.12,
            pit: 0,
          };
        return {
          z: this.R * 9.6,
          x: -this.R * 0.24,
          y: b[1] - this.R * 0.4,
          cz: b[2],
          yaw: 0,
          pit: 0,
        };
      },
      camara() {
        const c = this.cam,
          a = c.yaw + this.gx - this.mx * 0.1,
          b = c.pit + this.gy - this.my * 0.06,
          ca = Math.cos(a),
          sa = Math.sin(a),
          cb = Math.cos(b),
          sb = Math.sin(b),
          g = [ca, 0, -sa, sa * sb, cb, ca * sb, sa * cb, -sb, ca * cb];
        return {
          g,
          ojo: [c.x + g[6] * c.z, c.y + g[7] * c.z, c.cz + g[8] * c.z],
          foco: [2 / FOV / (innerWidth / innerHeight), 2 / FOV],
        };
      },
      salta() {
        Object.assign(this.cam, this.meta());
      },
      pantalla(p, c = this.camara()) {
        const d = [0, 1, 2].map((i) => p[i] - c.ojo[i]),
          q = [0, 1, 2].map(
            (i) => c.g[i * 3] * d[0] + c.g[i * 3 + 1] * d[1] + c.g[i * 3 + 2] * d[2],
          );
        return [
          (((q[0] * c.foco[0]) / -q[2] + 1) / 2) * innerWidth,
          ((1 - (q[1] * c.foco[1]) / -q[2]) / 2) * innerHeight,
          ((0.4 * c.foco[1]) / -q[2]) * innerHeight * 0.5,
        ];
      },
      punto(j, k) {
        const r = this.redes[k],
          L = r.lado,
          c = L >> 1;
        return [r.x + (j % L) - c, r.y + c - Math.floor(j / L), 0];
      },
      recibe() {
        this.cultiva = this.rasgado = false;
        this.paso = 0;
        this.limpia();
        this.sin = 0;
        this.vuelve = false;
        this.cola = new Set();
        this.off = new Set();
        if (V.mini) {
          this.enciende();
          V.mini.abre();
        }
        this.gx = this.gy = 0;
        this.esf = 0;
        this.logo = 0;
        this.rel = 0;
        this.dt = 0;
        this.redes.forEach((r, i) => (r.enc = i ? 0 : 1));
        this.salta();
        const r = this.redes[0],
          n = Math.min(6000, r.n),
          xyr = new Float32Array(n * 3),
          tono = new Float32Array(n),
          c = this.camara();
        for (let i = 0; i < n; i++) {
          const j = Math.floor((i * r.n) / n);
          xyr.set(this.pantalla(this.punto(j, 0), c), i * 3);
          tono[i] = r.bl[0].v[j] > 0 ? 0.8 : 0.15;
        }
        return { n, xyr, tono };
      },
      limpia() {
        this.fase = this.hechos = this.prueba = 0;
        this.uno = null;
        this.lupa = this.pide = this.freno = this.nace = this.enLupa = false;
        this.espera = this.con = 0;
      },
      // el nombre de cada red, a sus pies. Desde lejos, las tres pequeñas no caben y llevan uno
      // para todas
      rotula() {
        let c = this.rot;
        if (!c) {
          c = this.rot = document.createElement('div');
          c.id = 'fin-rot';
          c.setAttribute('aria-hidden', 'true');
          $('fin-voz').after(c);
        }
        const n = this.redes.length,
          p = this.paso,
          l = [];
        if (p > 0 && p < n && !this.redes[p].grande)
          for (let i = 0; i <= p; i++) {
            const r = this.redes[i];
            l.push([NOMBRE[r.nombre], num(r.n), [r.x, r.y - r.fondo * 0.5, 0], r.enc, 14]);
          }
        if (p === n && n > 1) {
          const ch = this.redes.filter((r) => !r.grande),
            g = this.redes.find((r) => r.grande),
            e = sale((this.dt - 1.2) / 1.4);
          if (ch.length)
            l.push([
              ch.length > 1 ? 'Las otras tres' : NOMBRE[ch[0].nombre],
              num(ch.reduce((a, r) => a + r.n, 0)),
              [0, -this.fila[1] * 0.5, 0],
              e,
              10,
            ]);
          if (g) l.push([NOMBRE[g.nombre], num(g.n), [0, g.y + g.fondo * 0.5, 0], e, -1]);
        }
        while (c.children.length < 4) c.append(document.createElement('p'));
        [...c.children].forEach((e, i) => {
          const q = l[i];
          if (!q) {
            e.style.opacity = 0;
            return;
          }
          const t = q[0] + '<b>' + q[1] + '</b>';
          if (e.dataset.h !== t) {
            e.dataset.h = t;
            e.innerHTML = t;
          }
          const s = this.pantalla(q[2]);
          e.style.opacity = Math.max(0, Math.min(1, q[3] * 2 - 0.6));
          e.style.transform = `translate(${s[0].toFixed(1)}px,${Math.max(q[4] < 0 ? (innerWidth < 700 ? 104 : 92) : 0, s[1] + q[4]).toFixed(1)}px) translate(-50%,${q[4] < 0 ? '-130%' : '0'})`;
        });
      },
      dice(h) {
        const e = $('fin-voz');
        if (e.dataset.h === h) return;
        e.dataset.h = h;
        delete e.dataset.sin;
        e.classList.remove('ve');
        setTimeout(
          () => {
            if (e.dataset.h !== h) return;
            e.innerHTML = h;
            V.palabras(e);
            requestAnimationFrame(() => requestAnimationFrame(() => e.classList.add('ve')));
          },
          e.innerHTML ? 320 : 0,
        );
      },
      // lo que queda del nombre al apagarle números: 0, midiendo; 1, aún escribe; 2, escribe mal;
      // 3, se le ha olvidado
      diceSin() {
        const e = $('fin-voz'),
          l = [
            this.prueba === 1 ? 'a ver qué escribe.' : '',
            this.fase ? 'aún escribe, aunque peor.' : 'aún escribe. Apágale más.',
            'ya escribe mal.',
            'se le olvida escribir.',
          ][this.olvida || 0],
          n = num(this.sin),
          de = !!this.fase;
        if (!e.dataset.sin || this.deEsos !== de) {
          this.deEsos = de;
          this.dice(
            'Sin <b><span class="cu">' +
              n +
              '</span></b> de ' +
              (this.fase ? 'los que usa' : 'sus números') +
              ',<br><span class="l2">&nbsp;</span>',
          );
          e.dataset.sin = '-';
          setTimeout(() => {
            if (this.sin && e.dataset.sin) this.diceSin();
          }, 340);
          return;
        }
        const b = e.querySelector('.cu');
        let q = e.querySelector('.l2');
        if (!b || !q) return;
        b.textContent = n;
        if (e.dataset.sin === (l || '-')) return;
        e.dataset.sin = l || '-';
        q = q.closest('.pal') || q;
        const s = document.createElement('span');
        s.className = 'l2 aun';
        s.innerHTML = l || '&nbsp;';
        V.palabras(s);
        q.replaceWith(s);
        requestAnimationFrame(() => requestAnimationFrame(() => s.classList.remove('aun')));
      },
      texto() {
        const r = this.redes,
          s = $('sigue');
        if (s) s.textContent = this.paso === r.length + 2 ? 'Otra vez' : 'Seguir';
        if (this.elegido) return;
        if (!this.paso && V.mini) {
          if (this.uno !== null)
            return this.dice(
              this.uno < 2.9
                ? 'Sin uno solo, este,<br>no sale «ercel».'
                : 'Sin él se queda frenada.<br>Ese freno lo inventó ella.',
            );
          if (this.freno) return this.dice('Se lo devolvemos<br>y vuelve a escribir.');
          if (this.sin) return this.diceSin();
          if (this.pide)
            return this.dice(
              this.solo
                ? `Se los devolvemos.<br>Ahora uno solo: el <b>${num(UNO + 1)}</b>.`
                : `Ahora apágale uno solo:<br>el <b>${num(UNO + 1)}</b>.`,
            );
        }
        if (this.paso < r.length) {
          const q = r[this.paso];
          this.dice(
            this.paso
              ? `${NOMBRE[q.nombre]}.<br><b>${num(q.n)}</b> números.`
              : V.mini
                ? this.vuelve
                  ? 'Se los devolvemos<br>y vuelve a saber.'
                  : `Escribe con estos <b>${num(q.n)}</b> números.<br>Apágale unos cuantos.`
                : `Todo lo que sabe ${NOMBRE[q.nombre].toLowerCase()}:<br><b>${num(q.n)}</b> números. Toca uno.`,
          );
        } else if (this.paso === r.length)
          this.dice(
            r.length > 1
              ? `Estas cuatro, a la misma escala.<br>Suman <b>${num(this.N)}</b> números.`
              : 'Todo lo que ha aprendido está<br>en estos números.',
          );
        else if (this.paso === r.length + 1)
          this.dice(
            r.length > 1
              ? 'Todas juntas ocupan<br>lo que una foto del móvil.'
              : 'Ocupa menos<br>que una foto.',
          );
        else if (this.paso === r.length + 2 && V.simbolo && this.dt < 4.6 && !quieto)
          this.dice('La que escribe va encendiendo<br>esos números, célula a célula.');
        else if (this.paso === r.length + 2)
          this.dice(
            '<svg class="firma" viewBox="1145 562 531 276" role="img" aria-label="ercel"><use href="#rotulo"/></svg><br>Cuatro inteligencias artificiales.<br>Entrenadas desde cero.<br>Examínalas tú en «Los datos».',
          );
        else this.dice('');
      },
      arranca({ solo, alAcabar } = {}) {
        this.solo = solo;
        this.fin1 = alAcabar;
        this.t = this.dt = 0;
        this.elegido = null;
        this.limpia();
        this.texto();
        V.turno = (dt) => this.cuadro(dt);
      },
      avanza() {
        this.elegido = null;
        if (this.off?.size) this.enciende();
        if (this.paso < this.redes.length + 2) {
          this.paso++;
          V.sonar.acorde(
            [
              [110, 220, 329.6],
              [123.5, 246.9, 370],
              [138.6, 277.2, 415.3],
              [164.8, 329.6, 493.9],
              [110, 165, 220, 330, 440],
              [55, 110, 164.8, 220, 277.2, 329.6],
            ][Math.min(5, this.paso > this.redes.length ? 5 : this.paso)],
            0.045,
            6,
          );
          this.dt = 0;
          this.gx *= 0.4;
          this.gy *= 0.4;
          this.texto();
          return true;
        }
        return false;
      },
      dura() {
        const n = this.redes.length;
        return this.paso < n
          ? this.redes[this.paso].grande
            ? 4.8
            : this.paso
              ? 2.7
              : V.mini
                ? 22.8
                : 6.2
          : this.paso === n
            ? 5
            : this.paso === n + 1
              ? 4.4
              : this.paso === n + 2
                ? Infinity
                : 2.6;
      },
      cuadro(dt) {
        this.t += dt;
        this.dt += dt;
        const n = this.redes.length;
        if ((this.solo || this.paso === n + 3) && this.dt > this.dura()) {
          if (this.paso === n + 3) {
            const f = this.fin1;
            this.fin1 = null;
            f?.();
            return;
          }
          if (this.paso === n + 2) {
            this.paso++;
            this.dt = 0;
            this.texto();
          } else this.avanza();
        }
        const m = this.meta(),
          c = this.cam,
          f = 1 - Math.exp(-dt * (this.paso === n + 3 ? 2.4 : 1.5));
        if (c.cz === undefined) c.cz = m.cz;
        for (const k of ['x', 'y', 'cz', 'yaw', 'pit']) c[k] += (m[k] - c[k]) * f;
        c.z = Math.exp(Math.log(c.z) + (Math.log(m.z) - Math.log(c.z)) * f);
        if (this.paso > n) {
          this.gx *= 1 - f * 0.6;
          this.gy *= 1 - f * 0.6;
        }
        this.redes.forEach((r, i) => {
          if (i <= this.paso) r.enc = Math.min(1, r.enc + dt / (r.grande ? 4 : 1.8));
        });
        this.mx += (pun.x - this.mx) * (1 - Math.exp(-dt * 3));
        this.my += (pun.y - this.my) * (1 - Math.exp(-dt * 3));
        if (pun.hay && this.paso <= n) {
          const q = this.camara(),
            x = pun.x / q.foco[0],
            y = -pun.y / q.foco[1],
            g = q.g,
            ry = [0, 1, 2].map((i) => g[i] * x + g[3 + i] * y - g[6 + i]),
            s = -q.ojo[2] / ry[2];
          if (s > 0 && s < 1e5) {
            const f = 1 - Math.exp(-dt * 9),
              d = this.dedo,
              w = [q.ojo[0] + ry[0] * s, q.ojo[1] + ry[1] * s];
            if (d[1] < -9e4) {
              d[0] = w[0];
              d[1] = w[1];
            }
            d[0] += (w[0] - d[0]) * f;
            d[1] += (w[1] - d[1]) * f;
            d[2] = this.cam.z * 0.07;
          }
        }
        {
          const g = this.redes[Math.min(this.paso, n - 1)].grande;
          this.nie += ((g ? 0.34 : this.paso >= n ? 0.15 : 0.55) - this.nie) * f;
          this.masa += ((this.paso >= n ? 0.45 : 1) - this.masa) * f;
          this.onda =
            (this.onda || 0) +
            ((this.paso === n ? 1 : 0) - (this.onda || 0)) * (1 - Math.exp(-dt * 2));
        }
        // si el equipo no llega, menos luces
        if (dt > 0.045 && !V.mudo) {
          if (++this.lentos > 24 && this.tope > 150000) {
            this.tope = Math.min(this.tope, this.N) * 0.6;
            this.lentos = 0;
          }
        } else if (this.lentos > 0) this.lentos -= 0.25;
        if (this.paso === n + 2 && V.simbolo) {
          if (this.dt >= 4.6 && this.dt - dt < 4.6) this.texto();
          const s = this.dt > 6.4 && !this.rasgado;
          if (s) {
            const q = this.pantalla(this.bola);
            const r = ((1.12 * this.R * this.camara().foco[1]) / this.cam.z) * innerHeight * 0.5;
            $('pista').style.left = q[0] + 'px';
            $('pista').style.top = (innerWidth < 700 ? q[1] - r - 30 : q[1]) + 'px';
          }
          raiz.classList.toggle('pista', s);
        } else raiz.classList.remove('pista');
        if (this.t > 1.1) this.rel = Math.min(1, this.rel + dt / 2.6);
        this.esf = Math.min(1, Math.max(0, (this.esf || 0) + (this.paso > n ? dt / 4.2 : -dt / 2)));
        this.logo = Math.min(
          1,
          Math.max(
            0,
            (this.logo || 0) + (this.paso === n + 2 && this.esf > 0.75 ? dt / 3.2 : -dt / 1.5),
          ),
        );
        if (V.simbolo) {
          if (this.logo > 0 && !this.cultiva) {
            this.cultiva = true;
            V.simbolo.abre();
          } else if (!this.logo) this.cultiva = false;
          if (this.cultiva) V.simbolo.anda(dt);
        }
        if (!this.paso && V.mini) this.escribe(dt);
        this.rotula();
        this.ponLupa();
        this.ponLinea();
        if (!V.mudo) this.pinta();
      },
      pinta() {
        const c = this.camara(),
          u = pLuz.u,
          n = this.redes.length,
          k = this.paso === n + 3 ? sale(this.dt / 2.6) : 0,
          ve = this.redes.map((r, i) =>
            r.enc > 0 && (this.paso >= n || !r.grande || Math.abs(i - this.paso) < 2)
              ? Math.floor(r.grande ? Math.min(r.n, this.tope) : r.n)
              : 0,
          ),
          total = Math.max(
            1,
            ve.reduce((a, b) => a + b, 0),
          );
        // las células que llegan se vuelven números poco a poco
        const llega = sale(Math.min(1, this.t / 1.2));
        base();
        if (llega < 1 && nVuelo) trazaVuelo(1, tVuelo + this.t, 1 - llega);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(pLuz.p);
        gl.bindVertexArray(vaoLuz);
        gl.uniform3fv(u.bola, this.bola);
        gl.uniform4f(u.onda, this.onda || 0, this.medio, this.anchura, this.dt);
        gl.uniform3fv(u.dedo, this.dedo);
        gl.uniform1f(u.relieve, sale(this.rel));
        gl.uniform1f(u.niebla, (this.nie / this.cam.z) * Math.sin(Math.max(0, this.cam.pit)));
        gl.uniform1f(u.esf, this.esf || 0);
        gl.uniform1f(u.logo, this.logo || 0);
        liga(pLuz, 'placas', 3, tPlacas);
        gl.uniform1f(u.cultivo, this.cultiva ? 1 : 0);
        liga(pLuz, 'tejido', 4, this.cultiva ? V.simbolo.vivo : tPlacas);
        gl.uniform1f(u.R, this.R);
        gl.uniform1f(u.t, this.t);
        gl.uniform1f(u.alto, V.RH);
        gl.uniform1f(u.gira, this.t * 0.12);
        gl.uniform1f(u.nucleo, Math.min(14, Math.max(0.1, (total * 0.13) / this.redes[0].n)));
        const rp = ((this.R * c.foco[1]) / this.cam.z) * V.RH * 0.5,
          tp = Math.max(1.6, ((0.34 * c.foco[1]) / this.cam.z) * V.RH);
        gl.uniform1f(
          u.brillo,
          (this.paso ? 1.6 : 1.3) *
            (1 + 1.1 * (this.onda || 0)) *
            Math.min(2.6, Math.max(1, 2.6 / (((0.4 * c.foco[1]) / this.cam.z) * V.RH))),
        );
        gl.uniform1f(
          u.brilloE,
          Math.min(
            18,
            (0.98 * rp * rp * 4) /
              (total * Math.min(tp * tp, (((0.34 * c.foco[1]) / this.cam.z) * V.RH) ** 2)),
          ) *
            (1 + 5 * k * k * k),
        );
        gl.uniform3fv(u.ojo, c.ojo);
        gl.uniformMatrix3fv(u.giro, false, c.g);
        gl.uniform2fv(u.foco, c.foco);
        this.redes.forEach((r, i) => {
          if (!ve[i]) return;
          const e = this.elegido;
          gl.uniform2f(u.sitio, r.x, r.y);
          gl.uniform3fv(u.tinte, TINTE[r.nombre] || TINTE.crece);
          gl.uniform2f(u.lado, r.ancho, r.fondo);
          gl.uniform1f(u.alzado, r.alto);
          gl.uniform1f(u.masa, r.grande ? this.masa : 0);
          gl.uniform1f(u.enc, r.enc);
          gl.uniform1f(u.suma, Math.sqrt(r.n / ve[i]) * llega);
          gl.uniform1f(u.sentido, r.baja ? -1 : 1);
          gl.uniform1i(u.centro, i === 0 && n > 1 ? 1 : 0);
          gl.uniform3f(u.elig, e ? e.x : 0, e ? e.y : 0, e && e.k === i ? 1 : 0);
          gl.drawArrays(gl.POINTS, r.ini, ve[i]);
        });
        gl.bindVertexArray(vaoCero);
        this.pintaMini();
        revela(this.t, 1);
      },
      // apagar números de la primera red: los que caen bajo el dedo se quedan a cero, en la
      // pantalla y en la cuenta
      suelo(cx, cy) {
        const c = this.camara(),
          x = ((cx / innerWidth) * 2 - 1) / c.foco[0],
          y = (1 - (cy / innerHeight) * 2) / c.foco[1],
          g = c.g,
          r = [0, 1, 2].map((i) => g[i] * x + g[3 + i] * y - g[6 + i]),
          s = -c.ojo[2] / r[2];
        return [c.ojo[0] + r[0] * s, c.ojo[1] + r[1] * s];
      },
      borra(x0, y0, x1, y1) {
        const r = this.redes[0],
          R = 4.2,
          n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 2));
        let si = false;
        for (let k = 0; k <= n; k++) {
          const X = x0 + ((x1 - x0) * k) / n - r.x + (r.ancho >> 1),
            Y = (r.fondo >> 1) - (y0 + ((y1 - y0) * k) / n - r.y);
          for (let j = Math.ceil(Y - R); j <= Y + R; j++)
            for (let i = Math.ceil(X - R); i <= X + R; i++) {
              if (i < 0 || j < 0 || i >= r.ancho || (i - X) ** 2 + (j - Y) ** 2 > R * R) continue;
              const q = j * r.ancho + i;
              if (q >= r.n) continue;
              si = true;
              if (!this.off.has(q)) this.cola.add(q);
            }
        }
        if (si) this.quieto0 = 0;
        return si;
      },
      aplica() {
        if (!this.cola?.size) return;
        const r = this.redes[0],
          l = [...this.cola].sort((a, b) => a - b);
        this.cola.clear();
        if (this.uno === null) this.pide = this.freno = false;
        gl.bindBuffer(gl.ARRAY_BUFFER, bLuz);
        if (l.length > 60) {
          const p = r.d.slice();
          for (const q of this.off) p[q * 4 + 2] = 0;
          for (const q of l) p[q * 4 + 2] = 0;
          gl.bufferSubData(gl.ARRAY_BUFFER, r.ini * 8, p);
        } else
          for (let i = 0; i < l.length; ) {
            let j = i;
            while (l[j + 1] === l[j] + 1) j++;
            const p = r.d.slice(l[i] * 4, (l[j] + 1) * 4);
            for (let k = 2; k < p.length; k += 4) p[k] = 0;
            gl.bufferSubData(gl.ARRAY_BUFFER, (r.ini + l[i]) * 8, p);
            i = j + 1;
          }
        if (!this.off.size) V.sonar.herida?.();
        for (const q of l) this.off.add(q);
        V.mini.apaga(l);
        this.sin = this.off.size;
        this.prueba = 0;
        if (this.olvida === 1) this.olvida = 0;
        this.vuelve = false;
        this.elegido = null;
        this.texto();
      },
      apagaUno() {
        if (this.off.size) this.enciende();
        this.cola.add(UNO);
        this.freno = this.pide = false;
        this.lupa = true;
        this.uno = 0;
        this.hechos++;
      },
      enciende() {
        const r = this.redes[0];
        this.uno = null;
        if (this.off?.size && r?.d) {
          gl.bindBuffer(gl.ARRAY_BUFFER, bLuz);
          gl.bufferSubData(gl.ARRAY_BUFFER, r.ini * 8, r.d);
        }
        this.off = new Set();
        this.cola = new Set();
        this.sin = this.olvida = this.prueba = 0;
        V.mini?.devuelve();
      },
      // la película: 1, se apagan los que sobran y la palabra vuelve a empezar desde sus primeras
      // células; 3, vuelven todos; 4, se apaga el que no puede faltar
      guion() {
        const t = this.dt;
        if (!this.fase && t > 3.4) {
          this.fase = 1;
          this.ya = 0;
        }
        if (this.fase === 1) {
          const l = SOBRAN,
            h = Math.ceil(l.length * Math.min(1, (t - 3.4) / 1.2));
          while (this.ya < h) this.cola.add(l[this.ya++]);
          if (h === l.length) {
            this.fase = 2;
            this.nace = true;
          }
        } else if (this.fase === 2) {
          if (!this.olvida && !this.nace && V.mini.paso >= 80) {
            this.olvida = 1;
            this.texto();
          }
          if (t > 10.2) {
            this.fase = 3;
            this.enciende();
            V.mini.siembra();
            this.pide = this.lupa = true;
            this.texto();
          }
        } else if (this.fase === 3 && t > 12.9) {
          this.fase = 4;
          this.apagaUno();
        }
      },
      escribe(dt) {
        if (this.solo && SOBRAN.length) this.guion();
        else this.fase = 0;
        this.aplica();
        if (this.nace && !this.cola.size) {
          this.nace = false;
          V.mini.siembra();
        }
        // sin el que no puede faltar: se apaga lo escrito y, sembrada otra vez, no nace nada. Luego
        // se le devuelve
        if (this.uno !== null && this.sin === 1) {
          const a = this.uno;
          this.uno += dt;
          if (a < 1.3 && this.uno >= 1.3) V.mini.siembra();
          if (a < 2.9 && this.uno >= 2.9) this.texto();
          if (this.uno > (this.solo ? 5.4 : 5.9)) {
            this.enciende();
            V.mini.siembra();
            this.freno = true;
            this.texto();
          }
        }
        const q = V.mini.queda();
        if (this.off.size && this.uno === null && !this.fase) {
          this.quieto0 = (this.quieto0 || 0) + dt;
          const k = this.olvida || 0;
          let j = k;
          // la palabra ya hecha no prueba nada, porque sin red se queda como estaba: si no se rompe
          // sola, se siembra otra vez y se juzga lo que nace
          if (this.prueba === 1) {
            if (q != null && V.mini.paso >= 100) {
              j = q < 0.45 ? 3 : q < 0.62 ? 2 : 1;
              this.prueba = 2;
            }
          } else if (q != null && q < 0.62) j = q < 0.45 ? 3 : Math.max(k, 2);
          else if (!k && !this.prueba && this.quieto0 > 0.9) {
            this.prueba = 1;
            V.mini.siembra();
            this.texto();
          }
          if (j !== k) {
            this.olvida = j;
            this.quieto0 = 0;
            this.texto();
          }
          if (j && this.quieto0 > (j > 1 ? 3.2 : 6)) {
            this.enciende();
            if (j > 1) {
              V.mini.siembra();
              this.vuelve = true;
            }
            this.texto();
            if (!this.hechos) this.espera = j > 1 ? 4 : 1.5;
          }
        }
        // a quien le ha apagado unos cuantos se le enseña cuál basta
        if (
          !this.solo &&
          !this.off.size &&
          this.espera > 0 &&
          (this.espera -= dt) <= 0 &&
          UNO >= 0
        ) {
          this.pide = this.lupa = true;
          this.vuelve = false;
          this.texto();
        }
        V.mini.anda(dt);
        // la línea: mientras se compara, y con el que no puede faltar, hasta que la palabra vuelve
        // a llenarla
        {
          const s =
            V.mini.entera &&
            (this.uno !== null
              ? this.uno > 1.5
              : this.off.size
                ? !!this.olvida
                : this.freno && V.mini.paso < 76)
              ? 1
              : 0;
          this.con = Math.max(0, Math.min(1, (this.con || 0) + (s ? dt / 0.5 : -dt / 0.6)));
        }
      },
      ponLinea() {
        let e = this.elCon;
        const ve = !this.paso && this.con > 0.4;
        if (!e) {
          if (!ve) return;
          e = this.elCon = document.createElement('p');
          e.id = 'fin-con';
          e.setAttribute('aria-hidden', 'true');
          e.textContent = 'En línea, como sale con todos';
          $('fin-voz').after(e);
        }
        e.classList.toggle('ve', ve);
        if (ve) {
          const a = innerWidth / innerHeight,
            v = a < 0.8,
            W = v ? 0.9 : 0.44,
            H = (W * a * 40) / 94;
          e.style.transform = `translate(${(((1 + (v ? 0 : -0.47) - W * 0.925) * innerWidth) / 2).toFixed(1)}px,${(((1 - (v ? 0.6 : 0.1) - H * 0.5) * innerHeight) / 2).toFixed(1)}px) translateY(-100%)`;
        }
      },
      pintaMini() {
        if (!V.mini || this.paso || this.t < 0.05) return;
        const v = innerWidth / innerHeight < 0.8,
          W = v ? 0.9 : 0.44,
          H = (((W * innerWidth) / innerHeight) * 40) / 94,
          luz = sale(this.t / 0.8);
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.ONE, gl.ONE);
        gl.useProgram(pMini.p);
        gl.uniform4f(pMini.u.caja, v ? 0 : -0.47, v ? 0.6 : 0.1, W, H);
        gl.uniform1f(pMini.u.luz, luz);
        gl.uniform1f(pMini.u.con, V.mini.entera ? this.con || 0 : 0);
        liga(pMini, 's', 0, V.mini.tela);
        liga(pMini, 'ent', 1, V.mini.entera || V.mini.tela);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      },
      // en el símbolo ya cultivado, el dedo arranca células de verdad: la red las rehace y los
      // números vuelven
      celula(cx, cy) {
        const c = this.camara(),
          x = ((cx / innerWidth) * 2 - 1) / c.foco[0],
          y = (1 - (cy / innerHeight) * 2) / c.foco[1],
          g = c.g,
          r = [0, 1, 2].map((i) => g[i] * x + g[3 + i] * y - g[6 + i]),
          s = (this.bola[2] - c.ojo[2]) / r[2],
          q = 1.12 * this.R;
        return [
          (((c.ojo[0] + r[0] * s - this.bola[0]) / q) * 0.5 + 0.5) * 37 + 3.5,
          (0.5 - ((c.ojo[1] + r[1] * s - this.bola[1]) / q) * 0.5) * 37 + 3.5,
        ];
      },
      rasga(x0, y0, x1, y1) {
        if (this.paso === 0 && V.mini) {
          if (x0 === x1 && y0 === y1)
            this.enLupa =
              !!this.lupa && Math.hypot(x1 - this.sitioUno[0], y1 - this.sitioUno[1]) < 34;
          if (this.enLupa) {
            if (x0 === x1 && y0 === y1 && this.uno === null) this.apagaUno();
            return true;
          }
          if (this.uno !== null) {
            this.enciende();
            V.mini.siembra();
            this.texto();
          }
          this.espera = 0;
          const a = this.suelo(x0, y0),
            b = this.suelo(x1, y1);
          return this.borra(...a, ...b);
        }
        if (!this.cultiva || this.paso !== this.redes.length + 2) return false;
        const a = this.celula(x0, y0),
          b = this.celula(x1, y1);
        if (b[0] < -4 || b[0] > 48 || b[1] < -4 || b[1] > 48) return false;
        V.simbolo.hiere(...a, ...b);
        if (!this.rasgado) {
          this.rasgado = true;
          V.sonar.herida?.();
        }
        return true;
      },
      ponLupa() {
        let e = this.elLupa;
        const ve = !this.paso && !!this.lupa;
        if (!e) {
          if (!ve) return;
          e = this.elLupa = document.createElement('div');
          e.id = 'fin-uno';
          e.setAttribute('aria-hidden', 'true');
          e.innerHTML = '<i></i><b>' + num(UNO + 1) + '</b>';
          $('fin-voz').after(e);
        }
        e.classList.toggle('ve', ve);
        e.classList.toggle('no', this.off?.has(UNO));
        e.classList.toggle('pide', ve && this.pide && !this.solo);
        if (ve) {
          const s = this.pantalla(this.punto(UNO, 0));
          this.sitioUno = s;
          e.style.transform = `translate(${s[0].toFixed(1)}px,${s[1].toFixed(1)}px)`;
        }
      },
      // tocar una luz dice qué número es
      toca(cx, cy) {
        if (this.paso > this.redes.length) return;
        const c = this.camara(),
          x = ((cx / innerWidth) * 2 - 1) / c.foco[0],
          y = (1 - (cy / innerHeight) * 2) / c.foco[1],
          g = c.g,
          r = [0, 1, 2].map((i) => g[i] * x + g[3 + i] * y - g[6 + i]),
          s = -c.ojo[2] / r[2];
        if (s > 0)
          for (let k = 0; k < Math.min(this.paso + 1, this.redes.length); k++) {
            const q = this.redes[k],
              X = Math.round(c.ojo[0] + r[0] * s - q.x),
              Y = Math.round(c.ojo[1] + r[1] * s - q.y);
            let o = 0;
            for (const b of q.bl) {
              const px = X + (q.ancho >> 1) - b.x,
                py = (q.baja ? -Y : Y) + (q.fondo >> 1) - b.y,
                j = py * b.w + px;
              if (px >= 0 && px < b.w && py >= 0 && j < b.v.length) {
                this.elegido = { k, x: X, y: Y };
                this.dice(
                  `${NOMBRE[q.nombre]}, número ${num(o + j + 1)}.<br>Vale <b>${b.v[j].toLocaleString('es-ES', { maximumFractionDigits: 4 })}</b>.`,
                );
                return;
              }
              o += b.v.length;
            }
          }
        if (this.elegido) {
          this.elegido = null;
          this.texto();
        }
      },
    };

    // ---------- la portada, como una pieza más ----------
    // el examen de la portada: crece, se le arranca un trozo y se la deja sola 1.900 pasos. Con la
    // red entera y con la que nunca se rompió
    const examenCrece = (avisa) => {
      const us = RED.usadas,
        q = RED.bloques.slice(0, 3).map((b) => b[0]),
        z = new Int16Array(Uint8Array.from(atob(SIN_AVERIAS.b), (c) => c.charCodeAt(0)).buffer),
        sin = new Float32Array(RED.bloques.reduce((a, b) => a + b[0], 0));
      let o = 0;
      q.forEach((n, i) => {
        for (let j = 0; j < n; j++) sin[o + j] = z[o + j] * SIN_AVERIAS.e[i];
        o += n;
      });
      us.forEach((l, k) => {
        for (let j = 0; j < RED.H; j++)
          sin[o + l * RED.H + j] = z[o + k * RED.H + j] * SIN_AVERIAS.e[3];
      });
      const cv = document.createElement('canvas'),
        L = 44;
      cv.width = L * 18;
      cv.height = 0;
      cv.style.width = '100%';
      cv.setAttribute('role', 'img');
      cv.setAttribute(
        'aria-label',
        'Las letras del examen al acabar: arriba, con su ingeniería; debajo, sin ella',
      );
      const x = cv.getContext('2d');
      let total = 0,
        hechos = [];
      const pinta = (d, cx, cy) => {
          const m = x.createImageData(40, 40);
          for (let k = 0; k < 1600; k++) {
            const h = d.tono[k] / 255;
            m.data.set([67 + h * 62, 133 + h * 81, 245 - h * 2, d.alfa[k]], k * 4);
          }
          x.putImageData(m, cx, cy);
        },
        todo = () => {
          const f = Math.max(1, Math.ceil(total / 18));
          if (cv.height !== f * L * 2 + 8 * (f - 1)) cv.height = f * L * 2 + 8 * (f - 1);
          hechos.forEach((c, i) => {
            const X = (i % 18) * L,
              Y = Math.floor(i / 18) * (L * 2 + 8);
            pinta(c.con, X, Y);
            pinta(c.sin, X, Y + L);
          });
        };
      const e = ESCRIBE_EXAMEN.examen(
        (r) => {
          total = r.con.total;
          hechos.push({ con: r.caso.con.dibujos.final, sin: r.caso.sin.dibujos.final });
          todo();
          avisa?.(r);
        },
        { pesosCon: RED, pesosSin: sin, objetivos: ESCRIBE_OBJETIVOS, medida: 'lee' },
      );
      return { ...e, lienzo: cv };
    };
    const crece = {
      get examen() {
        return window.SIN_AVERIAS && window.ESCRIBE_EXAMEN && window.ESCRIBE_OBJETIVOS
          ? examenCrece
          : null;
      },
      codigo: () => V.codigo(),
      sin: (si) => V.sin(si),
      quitado: () => V.quitado(),
      pulso: () => V.pulso(),
      arranca({ solo, alAcabar } = {}) {
        this.solo = solo;
        this.fin1 = alAcabar;
        this.t = this.rato = 0;
        this.hecho = this.turno = 0;
        V.turno = null;
      },
      entrega: V.entrega,
      pesos: V.pesos,
      // turno: 1, se le invita a romperla; 2, la ha roto quien mira, y la película sigue sola
      // cuando se cura
      suya(e) {
        if (!V.listo() || this.hecho > 1 || e.type !== 'pointerdown' || !V.toca(e)) return false;
        this.turno = 2;
        return true;
      },
      // si nadie toca, una mano invisible corta la primera letra; luego nacen dos redes, una sobre
      // otra, y el mismo corte cae sobre las dos; y el verso
      vigila(dt) {
        const ya = performance.now();
        if (!V.mudo) dt = Math.min(0.16, (ya - (this.ya || ya)) / 1000);
        this.ya = ya;
        if (V.listo()) this.rato += dt;
        this.rotula();
        if (!this.solo || !this.fin1 || !V.listo()) return;
        const antes = this.t;
        this.t += dt;
        const corta = (t0, d, n) => {
            const k = (this.t - t0) / d;
            if (k >= 0 && k < 1) V.mano(...V.corteEn(k, n), true);
            else if (k >= 1 && (antes - t0) / d < 1) V.mano(0, 0, false);
          },
          A = 7.6,
          B = A + 7.2,
          C = B + 3.8,
          F = C + 7.4;
        if (this.hecho === 0) {
          if (antes <= 3.7 && this.t > 3.7 && !V.curando()) {
            this.turno ||= 1;
            V.invita();
          }
          if (this.turno === 2 && this.t < A && V.curando()) {
            this.hecho = 1;
            this.t = A + 0.8;
          } else {
            corta(A, 0.7);
            if (this.t > A + 0.8) this.hecho = 1;
          }
        } else if (this.hecho === 1) {
          if (V.curando() || V.resiembra()) this.t = Math.min(this.t, A + 4.4);
          if (this.t > B && !V.aprendiendo()) {
            if (V.haySin() && !V.quitado()) V.duo();
            else this.t = F;
            this.hecho = 2;
          }
        } else if (this.hecho === 2) {
          if (this.t < C && (!V.enDuo() || V.creciendo())) this.t = Math.min(this.t, C - 1.1);
          for (let n = 0; n < 4; n++) corta(C + [0, 0.42, 1.1, 1.52][n], 0.3, n);
          if (this.t > C + 1.9) this.hecho = 3;
        } else if (this.hecho === 3) {
          if (this.t > F) {
            V.mano(0, 0, false);
            V.verso();
            this.hecho = 4;
            this.t = 0;
          }
        } else if ((this.t > 6.6 && !V.creciendo()) || this.t > 14) {
          const f = this.fin1;
          this.fin1 = null;
          f();
        }
      },
      // qué red es cada línea del dúo
      rotula() {
        let e = this.rot;
        if (!e) {
          e = this.rot = document.createElement('div');
          e.id = 'duo-rot';
          e.setAttribute('aria-hidden', 'true');
          e.innerHTML = '<p>La que practicó curarse</p><p>La que solo practicó crecer</p>';
          $('fin-voz').after(e);
        }
        const l = V.lineas();
        e.classList.toggle('ve', !!l && V.listo());
        if (l)
          l.forEach(
            (q, i) =>
              (e.children[i].style.transform =
                `translate(${Math.max(innerWidth < 700 ? 18 : 28, q[0]).toFixed(1)}px,${Math.max(innerWidth < 700 ? (innerHeight > 640 ? 96 : 78) : 0, q[1]).toFixed(1)}px) translateY(-100%)`),
          );
      },
    };

    // ---------- el recorrido ----------
    const P = window.PIEZAS || {},
      ACTOS = ['crece', 'cuerpo', 'dibujo', 'decide', 'final'].filter(
        (n) => n === 'crece' || n === 'final' || P[n],
      ),
      pieza = (n) => (n === 'crece' ? crece : n === 'final' ? fin : P[n]);
    const secs = {};
    let act = 'crece',
      solo = !quieto,
      yendo = false,
      montadas = new Map(),
      fijo = false,
      guardados = {},
      pequeno = Math.min(innerWidth, innerHeight) < 600;
    raiz.dataset.acto = 'crece';
    for (const n of ACTOS)
      if (P[n]) {
        const s = document.createElement('section');
        s.className = 'pieza';
        s.id = 'pz-' + n;
        s.setAttribute('aria-label', NOMBRE[n]);
        document.body.insertBefore(s, $('ruta'));
        secs[n] = s;
      }
    // cada pieza se prepara aparte; si una tarda o falla, la obra sigue sin ella
    const espera = (p, ms) =>
        CALMA.corre(
          Promise.race([
            Promise.resolve(p).catch(() => false),
            new Promise((r) => setTimeout(r, ms, false)),
          ]),
        ),
      pedida = {},
      leyendo = {};
    const monta = (n) => {
      if (!secs[n]) return Promise.resolve(true);
      pedida[n] = performance.now();
      if (!montadas.has(n)) {
        let p;
        try {
          p = Promise.resolve(P[n].monta(secs[n])).then(
            (v) => v !== false,
            () => false,
          );
        } catch (e) {
          p = Promise.resolve(false);
        }
        montadas.set(n, p);
      }
      return montadas.get(n);
    };
    // se guardan sus números y se quita, en un rato tranquilo y solo si nadie la ha vuelto a pedir
    const suelta1 = async (n) => {
      if (!montadas.has(n)) return;
      const v = pedida[n];
      await pesosDe(n);
      await CALMA.cede();
      if (!montadas.has(n) || pedida[n] !== v) return;
      montadas.delete(n);
      try {
        P[n].quita();
      } catch (e) {}
    };
    // los números de cada una, para el final. Si la pieza sabe leerlos a trozos (pesosAsi), mejor
    const pesosDe = (n) =>
      guardados[n]
        ? Promise.resolve(guardados[n])
        : (leyendo[n] ??= (async () => {
            const l = [];
            try {
              const p = pieza(n),
                q = (await (p.pesosAsi ? p.pesosAsi() : p.pesos?.())) || [];
              for (const x of q)
                if (x.valores?.length) {
                  if (CALMA.harta) await CALMA.cede();
                  l.push({
                    nombre: n,
                    valores: p.pesosAsi || n === 'crece' ? x.valores : x.valores.slice(),
                  });
                }
            } catch (e) {}
            if (l.length) guardados[n] = l;
            delete leyendo[n];
            return l;
          })());
    const hoja = () => raiz.classList.contains('hoja'),
      sigue = () => ACTOS[(ACTOS.indexOf(act) + 1) % ACTOS.length];
    const marca = () => {
      raiz.dataset.acto = act;
      if ($('sigue')) $('sigue').textContent = 'Seguir';
      document
        .querySelectorAll('#ruta [data-n]')
        .forEach((b) => b.setAttribute('aria-current', b.dataset.n === act));
      const c = $('cual');
      if (c) c.textContent = act === 'final' ? '' : NOMBRE[act];
    };
    let juntando = null;
    const datosFin = () =>
      (juntando ??= (async () => {
        try {
          const l = [];
          for (const n of ACTOS)
            if (n !== 'final') {
              const t = (await pesosDe(n)).map((q) => q.valores);
              if (t.length) l.push({ nombre: n, trozos: t });
            }
          const cu = (q) => q.trozos.reduce((a, v) => a + v.length, 0);
          l.sort((a, b) => (cu(a) >= GRANDE) - (cu(b) >= GRANDE));
          await fin.datos(l);
        } finally {
          juntando = null;
        }
      })());
    // la siguiente se prepara mientras esta se deja ver, con calma: así al pasar ya está hecha
    const adelanta = (n) =>
      setTimeout(
        async () => {
          if (act !== n || yendo || hoja()) return;
          const s = sigue();
          if (secs[s]) monta(s);
          else if (s === 'final') {
            for (const m of ACTOS) if (m !== 'final' && !(await pesosDe(m)).length) return;
            if (act === n) datosFin();
          }
        },
        n === 'decide' ? 2500 : pequeno ? 9000 : 4000,
      );
    // los programas del vuelo y del final, preparados en la portada
    let listaObra = null;
    const preparaObra = () =>
      (listaObra ??= (async () => {
        await CALMA.listos(gl, [pBase, pVuelo, pLuz, pMini]);
        const u = { n: 1, xyr: [0, 0, 0], tono: [0] };
        if (!nVuelo) cargaVuelo(u, u);
        await CALMA.calienta(gl, () => {
          base();
          trazaVuelo(0, 0, 1);
          trazaVuelo(0, 0, 0.5);
          gl.blendFunc(gl.ONE, gl.ONE);
          gl.useProgram(pLuz.p);
          liga(pLuz, 'placas', 3, tPlacas);
          liga(pLuz, 'tejido', 4, tPlacas);
          gl.bindVertexArray(vaoLuz);
          gl.drawArrays(gl.POINTS, 0, 4);
          gl.bindVertexArray(vaoCero);
        });
      })().catch(() => {}));
    const ve = async (n, corte) => {
      if (yendo || (n === act && !corte)) return;
      yendo = true;
      if (act === 'final' && n !== 'final' && V.mini?.n) fin.enciende();
      solo = crece.solo = fin.solo = !quieto && !fijo;
      const de = act,
        desde = secs[de];
      // antes de salir, la siguiente tiene que estar lista; mientras, se sigue viendo la actual
      let B = null;
      const cuadro1 = () => CALMA.prueba || CALMA.cuadros(1);
      if (n !== 'crece') await espera(preparaObra(), 2000);
      if (n === 'final') {
        for (const m of ACTOS)
          if (secs[m] && !(await CALMA.corre(pesosDe(m))).length) await espera(monta(m), 20000);
        await CALMA.corre(datosFin());
        await cuadro1();
        try {
          B = fin.recibe();
        } catch (e) {}
        await cuadro1();
      } else if (secs[n]) {
        raiz.classList.add('cargando');
        const ok = await espera(monta(n), 20000);
        for (let i = 0; ok && i < 20; i++) {
          let q = null;
          try {
            q = P[n].recibe?.();
          } catch (e) {
            break;
          }
          if (!P[n].recibe || q?.n) {
            B = q;
            await cuadro1();
            break;
          }
          if (i === 0) P[n].sigue?.();
          await new Promise((r) => setTimeout(r, 80));
        }
        raiz.classList.remove('cargando');
        if (!ok) {
          const l = ACTOS.indexOf(n);
          yendo = false;
          return ve(ACTOS[l + 1] || 'final');
        }
      }
      let A = null;
      if (!corte)
        try {
          A = pieza(de).entrega?.();
        } catch (e) {}
      raiz.classList.remove('lista', 'pista', 'fin-de-acto');
      act = n;
      marca();
      $('dentro').hidden = true;
      raiz.classList.remove('con-panel');
      fin.dice(innerWidth > 700 && !quieto && n !== 'crece' && NOMBRE[n] ? NOMBRE[n] + '.' : '');
      const deja = () => {
        if (secs[de]) {
          P[de].para();
          desde.classList.remove('ve');
        }
      };
      for (const k of ACTOS) delete quita.dataset[k];
      if (n === 'crece') {
        deja();
        V.reinicia();
        crece.arranca({ solo, alAcabar: pasa });
        yendo = false;
        return;
      }
      const D = quieto ? 0.6 : 2.6;
      B = B && B.n ? B : null;
      punta(n, B);
      A = A && A.n ? A : B;
      const nada = { n: 0, xyr: [], tono: [] };
      cargaVuelo(A || nada, B || A || nada);
      pintaVuelo(0, V.T);
      deja();
      V.sonar.aire(D * 1.1);
      let k = 0,
        t = 0;
      V.turno = (dt) => {
        t += dt;
        k = Math.min(1, t / D);
        if (!V.mudo) pintaVuelo(k, V.T + t);
        if (k > 0.84) fin.dice('');
        if (k >= 1) {
          if (n !== 'final') {
            secs[n].classList.add('ve');
            V.turno = () => {};
            if (oye) ponOido(n);
          }
          pieza(n).arranca({ solo, otro: n === 'cuerpo', alAcabar: pasa });
          yendo = false;
          adelanta(n);
          if (pequeno)
            setTimeout(() => {
              if (act === n && !yendo)
                for (const m of [...montadas.keys()]) if (m !== n && m !== sigue()) suelta1(m);
            }, 1500);
        }
      };
    };
    const punta = (n, B) => {
      let x = innerWidth / 2,
        y = innerHeight * 0.45;
      if (n === 'dibujo' && B) {
        x = -1;
        for (let i = 0; i < B.n; i++)
          if (B.xyr[i * 3] > x) {
            x = B.xyr[i * 3];
            y = B.xyr[i * 3 + 1];
          }
      }
      raiz.style.setProperty('--px', x.toFixed(0) + 'px');
      raiz.style.setProperty('--py', y.toFixed(0) + 'px');
      if (n === 'dibujo') {
        const h = $('papel');
        h.style.transition = 'none';
        h.offsetWidth;
        h.style.transition = '';
      }
    };
    const pasa = (o) => {
      if (hoja()) return;
      if (o?.sigue === false) solo = crece.solo = fin.solo = false;
      if (solo || o?.sigue) ve(sigue());
      else raiz.classList.add('fin-de-acto');
    };
    // en cuanto alguien toca, manda él; al pasar a la siguiente, la película vuelve a contarse sola
    const suelta = (e) => {
      if (
        (!e.isTrusted && !e.detail?.prueba) ||
        e.target.closest?.('#ruta,#b-sonido') ||
        /^(Arrow|Tab|Shift|Meta|Control|Alt)/.test(e.key || '')
      )
        return;
      if (act === 'crece' && solo && crece.suya(e)) return;
      solo = crece.solo = fin.solo = false;
    };
    addEventListener('keydown', (e) => {
      if (e.defaultPrevented || e.target.matches?.('input') || hoja()) return;
      if (e.key === 'ArrowRight') $('sigue').click();
      if (e.key === 'ArrowLeft' && act !== 'crece') ve(ACTOS[ACTOS.indexOf(act) - 1]);
    });
    for (const k of ['pointerdown', 'keydown', 'wheel'])
      addEventListener(k, suelta, { capture: true, passive: true });
    // quien toca lleva el mando; si lo suelta y pasan 45 segundos sin mover nada, la película sigue
    // sola
    let calma = performance.now();
    for (const k of ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchmove'])
      addEventListener(
        k,
        (e) => {
          if (e.isTrusted) calma = performance.now();
        },
        { capture: true, passive: true },
      );
    setInterval(() => {
      if (
        solo ||
        quieto ||
        fijo ||
        yendo ||
        hoja() ||
        P[act]?.ocupada?.() ||
        document.hidden ||
        performance.now() - calma < 45e3 ||
        document.activeElement?.matches?.('input,textarea') ||
        raiz.classList.contains('con-panel') ||
        document.querySelector('.pieza.ve :is(section,.dibujo-panel):not([hidden])') ||
        !$('dentro').hidden ||
        (!$('ruta').offsetParent && getComputedStyle($('ruta')).visibility === 'hidden')
      )
        return;
      if (act === 'crece' || act === 'final') {
        solo = crece.solo = fin.solo = true;
        if (raiz.classList.contains('fin-de-acto')) ve(sigue());
      } else ve(sigue());
    }, 1000);
    $('ruta').innerHTML =
      '<b id="cual"></b>' +
      ACTOS.map(
        (n) =>
          `<button type="button" data-n="${n}" aria-label="${n === 'final' ? 'Todas juntas' : NOMBRE[n]}"><i></i><span>${n === 'final' ? 'Todas juntas' : NOMBRE[n]}</span></button>`,
      ).join('') +
      '<button type="button" id="sigue">Seguir</button>';
    $('ruta').addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      if (hoja()) {
        window.RESPALDO?.ve(
          window.RESPALDO.ESC.findIndex((s) =>
            b.dataset.n === 'final' ? s.id === 'cierre' : s.ia === b.dataset.n,
          ),
          true,
        );
        return;
      }
      if (b.id === 'sigue') {
        if (act === 'final') {
          if (fin.avanza()) return;
          fin.paso = fin.redes.length + 3;
          fin.dt = 0;
          fin.fin1 ??= () => ve('crece');
          fin.texto();
          return;
        }
        if (act === 'crece' && !V.enVerso()) {
          if (V.sabe() || V.aprendiendo() || !V.aprende()) V.verso();
          return;
        }
        ve(sigue());
      } else ve(b.dataset.n);
    });
    // una sola cabecera para toda la obra: el sonido y «Cómo funciona» mandan en la pieza que se ve
    let oye = false;
    const boton = (n, t) =>
        secs[n] && [...secs[n].querySelectorAll('button')].find((b) => b.textContent.trim() === t),
      ponOido = (n) => {
        if (P[n]?.sonido) P[n].sonido(oye);
      };
    document.addEventListener(
      'click',
      (e) => {
        const b = e.target.closest?.('button');
        if (b?.id === 'b-dentro' && act !== 'crece') {
          e.stopPropagation();
          boton(act, 'Cómo funciona')?.click();
        } else if (b?.id === 'b-sonido') {
          try {
            navigator.audioSession && (navigator.audioSession.type = 'playback');
          } catch {}
          const C = window.AudioContext || window.webkitAudioContext,
            A = (window.AUDIO ??= {});
          if (C)
            ['cuerpo', 'decide'].forEach((n, i) => {
              const f = () => (A[n] ??= new C()).resume();
              /* donde se puede, los que no se oyen aún se abren después: abrir los tres a la vez daba un tirón */ window.chrome &&
              n !== act
                ? setTimeout(f, 300 + 300 * i)
                : f();
            });
          setTimeout(() => {
            oye = b.getAttribute('aria-pressed') === 'true';
            ponOido(act);
          });
        }
      },
      true,
    );
    const pun = { x: 0, y: 0, hay: false };
    addEventListener('pointermove', (e) => {
      pun.x = (e.clientX / innerWidth) * 2 - 1;
      pun.y = (e.clientY / innerHeight) * 2 - 1;
      pun.hay = e.pointerType !== 'touch';
    });
    // alejarse del todo con la rueda lleva a lo siguiente: la obra se recorre tirando hacia fuera
    let tiron = 0,
      tirT = 0,
      antesT = 0;
    const TIRA = 360;
    addEventListener(
      'wheel',
      (e) => {
        if ($('dentro').contains(e.target) || yendo || hoja()) return;
        if (act === 'crece' && (!V.listo() || V.zoom() > 1.02 || e.deltaY < 0)) {
          tiron = 0;
          return;
        }
        tiron = Math.max(
          0,
          tiron +
            Math.max(-80, Math.min(80, e.deltaY * (e.deltaMode ? 18 : 1))) *
              (act === 'cuerpo' ? 0.4 : 1),
        );
        tirT = 1;
        if (tiron > TIRA) {
          tiron = 0;
          $('sigue').click();
        }
      },
      { passive: true },
    );
    const anima = (t) => {
      tiron *= Math.pow(0.18, Math.min(0.1, (t - antesT) / 1000 || 0));
      antesT = t;
      if (tiron < 1) tiron = 0;
      raiz.style.setProperty('--tiron', Math.min(1, tiron / TIRA).toFixed(3));
      V.tiron = Math.min(1, tiron / TIRA);
      requestAnimationFrame(anima);
    };
    requestAnimationFrame(anima);
    // lo que se está calculando ahora mismo, y el interruptor que le quita a cada IA su decisión de
    // ingeniería
    const QUITA = {
      crece: ['Practicó curarse', 'Solo practicó crecer'],
      cuerpo: ['Sus piezas se hablan', 'Les hemos cortado el cable'],
      dibujo: ['Se acuerda de lo que lleva dibujado', 'Sin memoria: relee todo en cada punto'],
      decide: ['Imagina antes de moverse', 'No imagina: se mueve por instinto'],
    };
    const quita = $('quita'),
      lnz = $('directo').querySelector('canvas'),
      lx = lnz.getContext('2d'),
      cifra = $('directo').querySelector('b'),
      hist = new Float32Array(56);
    let visto = 0;
    const grande = (v) =>
      v >= 1e9
        ? (v / 1e9).toLocaleString('es-ES', { maximumFractionDigits: 1 }) + ' mil millones de'
        : v >= 1.5e6
          ? num(Math.round(v / 1e6)) + ' millones de'
          : v >= 1e6
            ? '1 millón de'
            : num(Math.round(v / 1e3)) + ' mil';
    const quitada = (n) => {
      const p = pieza(n);
      try {
        return !!(p.quitado ? p.quitado() : n === 'decide' ? p.sin() : quita.dataset[n]);
      } catch (e) {
        return false;
      }
    };
    const ult = new Array(10).fill(0);
    let iu = 0;
    const pulsos = () => {
      let q = null;
      try {
        q = pieza(act).pulso?.();
      } catch (e) {}
      const v = document.hidden ? 0 : q?.ops || 0;
      ult[iu++ % 10] = v;
      visto = ult.reduce((a, b) => a + b) / 10;
      hist.copyWithin(0, 1);
      hist[55] = visto;
      const m = Math.max(1, ...hist);
      cifra.textContent = visto
        ? grande(visto)
        : act === 'crece' && V.duermen()
          ? 'Se han dormido: 0 multiplicaciones'
          : 'En espera';
      $('directo').classList.toggle('quieta', !visto);
      lx.clearRect(0, 0, 112, 32);
      lx.strokeStyle = '#81d6f3';
      lx.lineWidth = 3;
      lx.beginPath();
      hist.forEach((h, i) => lx.lineTo(i * 2, 29 - (h / m) * 25));
      lx.stroke();
      const p = pieza(act),
        ok =
          !!p.sin &&
          (act !== 'crece' || V.haySin()) &&
          !!QUITA[act] &&
          (act === 'crece' || !!$('pz-' + act)?.classList.contains('ve'));
      quita.hidden = !ok || (act === 'crece' && !!V.enDuo());
      if (ok) {
        const s = quitada(act);
        if (quita.getAttribute('aria-checked') !== String(s) || quita.dataset.n !== act) {
          quita.dataset.n = act;
          quita.setAttribute('aria-checked', s);
          quita.lastChild.textContent = QUITA[act][s ? 1 : 0];
          quita.setAttribute('aria-label', QUITA[act][s ? 1 : 0]);
        }
        const v = 0,
          l = QUITA[act][s ? 1 : 0] + (v ? `, paso ${num(v)}` : '');
        if (quita.lastChild.textContent !== l) quita.lastChild.textContent = l;
      }
    };
    setInterval(pulsos, 250);
    const quitale = (n, si) => {
      const p = pieza(n);
      if (!p.sin) return;
      if (si) quita.dataset[n] = 1;
      else delete quita.dataset[n];
      p.sin(si);
      if (n === act) pulsos();
    };
    quita.addEventListener('click', () =>
      quitale(act, quita.getAttribute('aria-checked') !== 'true'),
    );
    // tocar y girar en el final
    const cv = $('lienzo');
    let arr = null;
    cv.addEventListener('pointerdown', (e) => {
      if (act !== 'final' || yendo) return;
      arr = [e.clientX, e.clientY, 0, fin.rasga(e.clientX, e.clientY, e.clientX, e.clientY)];
    });
    addEventListener('pointermove', (e) => {
      if (!arr) return;
      const dx = e.clientX - arr[0],
        dy = e.clientY - arr[1];
      if (arr[3]) {
        fin.rasga(arr[0], arr[1], e.clientX, e.clientY);
        arr[0] = e.clientX;
        arr[1] = e.clientY;
        return;
      }
      arr = [e.clientX, e.clientY, arr[2] + Math.hypot(dx, dy)];
      if (arr[2] > 6) {
        fin.gx -= dx * 0.005;
        fin.gy = Math.max(-1.2, Math.min(1.2, fin.gy - dy * 0.005));
      }
    });
    addEventListener('pointerup', (e) => {
      if (arr && !arr[3] && arr[2] <= 6) fin.toca(e.clientX, e.clientY);
      arr = null;
    });
    marca();
    crece.arranca({ solo, alAcabar: pasa });
    fin.fin1 = null;
    // la segunda se prepara desde la portada, también cuando quien mira ya la ha tocado y la
    // película no corre
    V.cadaCuadro = (dt) => {
      if (act === 'crece' && !yendo && !hoja()) {
        crece.vigila(dt);
        const s = sigue();
        if (secs[s] && !montadas.has(s) && V.listo() && (crece.t > 1.2 || crece.rato > 4)) {
          montadas.set(
            s,
            preparaObra().then(() => {
              montadas.delete(s);
              return monta(s);
            }),
          );
        }
      }
    };
    const alFin = fin.arranca.bind(fin);
    fin.arranca = (o) => alFin({ ...o, alAcabar: () => ve('crece') });
    // lo que usa el respaldo (respaldo.js): poner una pieza sin vuelo y volver a la obra desde sus
    // luces
    const borraFin = () => {
        fin.dice('');
        raiz.classList.remove('pista', 'fin-de-acto');
      },
      reanuda = (n) => {
        act = n;
        marca();
        borraFin();
        solo = crece.solo = fin.solo = !quieto && !fijo;
        if (n === 'crece') {
          crece.arranca({ solo: false, alAcabar: pasa });
          solo = fin.solo = false;
        } else {
          solo = crece.solo = fin.solo = false;
          adelanta(n);
        }
      };
    const vuelveDe = async (n, X) => {
      if (yendo) return;
      yendo = true;
      await espera(Promise.all([monta(n), preparaObra()]), 20000);
      act = n;
      marca();
      borraFin();
      solo = crece.solo = fin.solo = !quieto && !fijo;
      let B = null;
      if (n !== 'crece')
        for (let i = 0; i < 20; i++) {
          try {
            B = P[n].recibe?.();
          } catch (e) {
            break;
          }
          if (B?.n) break;
          await new Promise((r) => setTimeout(r, 80));
        }
      else
        try {
          B = V.entrega();
        } catch (e) {}
      punta(n, B && B.n ? B : null);
      cargaVuelo(X, B && B.n ? B : X);
      let t = 0;
      V.sonar.aire(1.8);
      V.turno = (dt) => {
        t += dt;
        const k = Math.min(1, t / 1.7);
        if (!V.mudo) pintaVuelo(k, V.T + t);
        if (k < 1) return;
        yendo = false;
        if (n === 'crece') {
          V.turno = null;
          V.conMarca();
          crece.arranca({ solo: false, alAcabar: pasa });
          solo = fin.solo = false;
          return;
        }
        secs[n].classList.add('ve');
        V.turno = () => {};
        if (oye) ponOido(n);
        P[n].arranca({ solo, otro: n === 'cuerpo', alAcabar: pasa });
        adelanta(n);
      };
    };
    // en un móvil, bajando la hoja, solo se queda en memoria la pieza que se ve
    const alivia = (q) => {
      if (pequeno) for (const m of [...montadas.keys()]) if (!q.includes(m)) suelta1(m);
    };
    window.OBRA = {
      abre() {
        if (V.mini?.n) fin.enciende();
      },
      alivia,
      quitale,
      quitada,
      QUITA,
      placas: dPlacas,
      NOMBRE,
      ve,
      fin,
      crece,
      secs,
      P,
      pieza,
      monta,
      espera,
      base,
      reanuda,
      vuelveDe,
      pon: (n) => {
        act = n;
        marca();
      },
      get yendo() {
        return yendo;
      },
      get act() {
        return act;
      },
      set solo(v) {
        fijo = !v;
        solo = crece.solo = fin.solo = v;
      },
      ACTOS,
    };
  }
}
