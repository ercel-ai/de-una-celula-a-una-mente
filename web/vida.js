// Autómata celular neuronal: cada celda de la rejilla ejecuta la misma red (RED, en red.js).
// Orden del fichero: utilidades, shaders de la red, shaders de la imagen, texto, bucle, controles.
{
  const $ = (id) => document.getElementById(id),
    raiz = document.documentElement,
    Q = new URLSearchParams(location.search);
  const cv = $('lienzo'),
    gl = cv.getContext('webgl2', {
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
    });
  const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const flota =
    gl &&
    (gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  if (!gl || !flota) {
    $('sin').hidden = false;
    document.querySelector('main').hidden = true;
  } else arrancar();

  function arrancar() {
    const nv = document.querySelectorAll('#n-vivas,.n-vivas');
    // ---------- la red ----------
    const H = RED.H,
      S = RED.S,
      bytes = CALMA.abre(RED.b64),
      crudo = new Float32Array(bytes.length / 2);
    {
      const q = new Int16Array(bytes.buffer);
      let o = 0;
      for (const [n, e] of RED.bloques) {
        for (let i = 0; i < n; i++) crudo[o + i] = q[o + i] * e;
        o += n;
      }
    }
    // el símbolo de la marca son nueve placas: nueve formas más, cada una con su célula, sus 128
    // números y su sitio (placas.js)
    const PL = window.PLACAS,
      NG = RED.letras.length + (PL ? 9 : 0),
      abrePl = (r) => {
        const q = new Int16Array(Uint8Array.from(atob(r.b), (c) => c.charCodeAt(0)).buffer);
        return Float32Array.from(q, (x) => x * r.e);
      };
    const nW1 = 48 * H,
      nB = H,
      nW2 = H * 16,
      W1 = crudo.slice(0, nW1),
      B1 = crudo.slice(nW1, nW1 + nB),
      W2 = crudo.slice(nW1 + nB, nW1 + nB + nW2),
      G = new Float32Array(NG * H);
    G.set(crudo.subarray(nW1 + nB + nW2));
    if (PL) G.set(abrePl(PL.con), (NG - 9) * H);
    const NP = nW1 + nB + nW2,
      genes = [...RED.letras];
    document
      .querySelectorAll('.n-pesos')
      .forEach((e) => (e.textContent = NP.toLocaleString('es-ES', { useGrouping: 'always' })));

    // ---------- utilidades GL ----------
    // los programas se piden todos a la vez y se rematan cuando la tarjeta los tiene (calma.js):
    // nadie espera parado
    const CAB =
        '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp usampler2D;\n',
      prog = (v, f, alta) => CALMA.programa(gl, CAB + v, CAB + f, alta);
    const tex = (w, h, i, f, t, d = null, fil = gl.NEAREST) => {
      const x = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texImage2D(gl.TEXTURE_2D, 0, i, w, h, 0, f, t, d);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, k, fil);
      for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T])
        gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE);
      x.clase = i;
      return x;
    };
    const fbo = (...ts) => {
      const f = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      ts.forEach((t, i) =>
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0),
      );
      gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i));
      f.clase = ts.map((t) => t.clase).join('+');
      return f;
    };
    const liga = (p, n, u, t) => {
      gl.activeTexture(gl.TEXTURE0 + u);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.uniform1i(p.u[n], u);
    };
    gl.bindVertexArray(gl.createVertexArray());
    const PLENO =
      'void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}';

    // ---------- shaders de la red ----------
    const VIGILIA = 90,
      // pasos que pasa despierta una célula recién nacida, o que nota un salto así en su luz
      SALTO = 0.3;
    const HV = H / 4,
      SALIDA = [0, 1, 2, 3].map((i) => `layout(location=${i}) out vec4 o${i};`).join(''),
      ENTRA = 'uniform sampler2D x0,x1,x2,x3;';
    // lo que hace cada célula en cada paso. Es el texto que se enseña en el respaldo: el mismo que
    // se compila
    const CELULA = `
      // si ni ella ni sus ocho vecinas están vivas, muere
      if (viva <= .10 || ge.b == 0u) {
        o0 = o1 = o2 = o3 = vec4(0);
        return;
      }
      // si se le ha acabado la vigilia, duerme: se queda como está
      if (vigilia > 0u && texelFetch(reloj, c, 0).r == 0u) return;
      // la mitad de las veces descansa: nadie marca el compás
      if ((h3(uvec3(c.yx, azar + 7u)) & 1u) == 0u) return;
      // la red: lo que ve pasa por ${H} neuronas y sale lo que decide cambiar
      int l = int(ge.r);
      vec4 d0 = vec4(0), d1 = d0, d2 = d0, d3 = d0;
      for (int k = 0; k < ${HV}; k++) {
        vec4 h = texelFetch(sesgo, ivec2(k, l), 0);
        for (int j = 0; j < 6; j++)
          h += wa[k * 6 + j] * y[j] + wb[k * 6 + j] * y[6 + j];
        h = max(h, 0.);
        d0 += w2[k * 4] * h;
        d1 += w2[k * 4 + 1] * h;
        d2 += w2[k * 4 + 2] * h;
        d3 += w2[k * 4 + 3] * h;
      }
      o0 += d0;
      o1 += d1;
      o2 += d2;
      o3 += d3;`;
    // el reloj de cada célula, también tal como se compila. Es una regla escrita a mano: no la ha
    // aprendido la red
    const RELOJ = `
      // recién nacida, o su luz acaba de dar un salto: ${VIGILIA} pasos despierta.
      // nadie le avisa de una herida: la nota ella
      if (nace || abs(luz - antes) > ${SALTO}) {
        o = uvec4(vigilia);
        return;
      }
      // se queda con lo suyo o con lo de la vecina más despierta, menos uno
      uint mio = texelFetch(reloj, c, 0).r;
      uint v = max(mio, vecina > 0u ? vecina - 1u : 0u);
      // y en cada paso le queda uno menos. A cero, duerme
      o = uvec4(v > 0u ? v - 1u : 0u);`;
    const RELOJ_GLSL = `uniform sampler2D x0,a0;uniform highp usampler2D gen,reloj;uniform int paso;uniform uint vigilia;uniform bool golpe;out uvec4 o;
void main(){ivec2 c=ivec2(gl_FragCoord.xy),t=textureSize(reloj,0);uvec4 ge=texelFetch(gen,c,0);bool nace=int(ge.g)>0&&int(ge.g)==paso;float luz=texelFetch(x0,c,0).r,antes=texelFetch(a0,c,0).r;uint vecina=0u;
 for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ivec2 q=c+ivec2(i,j);if(q.x<0||q.y<0||q.x>=t.x||q.y>=t.y||texelFetch(gen,q,0).b!=ge.b)continue;vecina=max(vecina,texelFetch(reloj,q,0).r);}
if(golpe&&abs(luz-antes)<=${SALTO}){o=uvec4(texelFetch(reloj,c,0).r);return;}
${RELOJ}
}`;
    const PASO_GLSL = `${ENTRA}uniform sampler2D sesgo;uniform highp usampler2D gen,reloj;uniform uint vigilia;uniform int paso;uniform uint azar;uniform float corte;${SALIDA}
layout(std140) uniform A{mat4 wa[${6 * HV}];};layout(std140) uniform B{mat4 wb[${6 * HV}];};layout(std140) uniform D{mat4 w2[${H}];};
uint h3(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;return v.x+v.y;}
void main(){ivec2 c=ivec2(gl_FragCoord.xy),t=textureSize(x0,0);uvec4 ge=texelFetch(gen,c,0);
 if(int(ge.g)>0&&int(ge.g)==paso){o0=o1=o2=o3=vec4(1);return;}
 float az=float(h3(uvec3(c,azar))&1023u)/1023.;
 if(corte>-1.&&float(c.x)/float(t.x)+az*.25<corte){o0=o1=o2=o3=vec4(0);return;}
 vec4 y[12];for(int i=0;i<12;i++)y[i]=vec4(0);float viva=0.;
 for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ivec2 q=c+ivec2(i,j);if(q.x<0||q.y<0||q.x>=t.x||q.y>=t.y||texelFetch(gen,q,0).b!=ge.b)continue;
  vec4 a=texelFetch(x0,q,0),b=texelFetch(x1,q,0),d=texelFetch(x2,q,0),e=texelFetch(x3,q,0);viva=max(viva,a.r);
  float gx=float(i)*(j==0?.25:.125),gy=float(j)*(i==0?.25:.125);
  if(i==0&&j==0){y[0]=a;y[1]=b;y[2]=d;y[3]=e;}
  y[4]+=gx*a;y[5]+=gx*b;y[6]+=gx*d;y[7]+=gx*e;y[8]+=gy*a;y[9]+=gy*b;y[10]+=gy*d;y[11]+=gy*e;}
 o0=y[0];o1=y[1];o2=y[2];o3=y[3];
${CELULA}
}`;
    const VIDA_GLSL = `${ENTRA}uniform highp usampler2D gen;${SALIDA}
void main(){ivec2 c=ivec2(gl_FragCoord.xy),t=textureSize(x0,0);float v=0.;uint pa=texelFetch(gen,c,0).b;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++){ivec2 q=c+ivec2(i,j);if(q.x<0||q.y<0||q.x>=t.x||q.y>=t.y||texelFetch(gen,q,0).b!=pa)continue;v=max(v,texelFetch(x0,q,0).r);}
 float k=v>.10?1.:0.;o0=clamp(texelFetch(x0,c,0),-64.,64.)*k;o1=clamp(texelFetch(x1,c,0),-64.,64.)*k;o2=clamp(texelFetch(x2,c,0),-64.,64.)*k;o3=clamp(texelFetch(x3,c,0),-64.,64.)*k;}`;
    const bloques = (p) =>
      ['A', 'B', 'D'].forEach((n, i) =>
        gl.uniformBlockBinding(p, gl.getUniformBlockIndex(p, n), i),
      );
    let pPaso = prog(PLENO, PASO_GLSL, bloques),
      pVida = prog(PLENO, VIDA_GLSL),
      umbral = 0.1;
    const CORTE =
      'uniform vec4 br;uniform float rad;float dentro(vec2 p){vec2 a=br.xy,b=br.zw,d=b-a;float k=clamp(dot(p-a,d)/max(dot(d,d),1e-4),0.,1.);return length(p-a-d*k)-rad;}float az(vec2 p){return fract(sin(dot(p,vec2(12.9,78.2)))*43758.5);}';
    const pHerida = prog(
      PLENO,
      `
        ${ENTRA}${SALIDA}${CORTE}void main() {
          ivec2 c = ivec2(gl_FragCoord.xy);
          float k = dentro(vec2(c) + .5) + az(vec2(c)) * 1.4 < 0. ? 0. : 1.;
          o0 = texelFetch(x0, c, 0) * k;
          o1 = texelFetch(x1, c, 0) * k;
          o2 = texelFetch(x2, c, 0) * k;
          o3 = texelFetch(x3, c, 0) * k;
        }`,
    );
    const pReloj = prog(PLENO, RELOJ_GLSL);
    const pResto = prog(
      PLENO,
      `
        uniform sampler2D x0, rs;
        uniform float dt, barre;
        ${CORTE}out vec4 o;
        void main() {
          ivec2 c = ivec2(gl_FragCoord.xy);
          vec2 p = vec2(c) + .5;
          vec4 r = texelFetch(rs, c, 0);
          r.a = max(0., r.a - dt);
          float a = texelFetch(x0, c, 0).r;
          bool toca = rad > 0. && dentro(p) + az(vec2(c)) * 1.4 < 0.;
          if (toca && a > .25) {
            vec2 d = br.zw - br.xy;
            float l = length(d);
            d = l > .01 ? d / l : vec2(0);
            float g = az(vec2(c) + 3.) * 6.283;
            r = vec4(d * (.6 + az(vec2(c) + 9.)) * 1.2 +
                         vec2(cos(g), sin(g)) * (.35 + .65 * az(vec2(c) + 5.)),
                     texelFetch(x0, c, 0).b, 1.);
          }
          o = r;
        }`,
    );

    // ---------- shaders de la imagen ----------
    const CAM =
      'uniform vec3 ojo;uniform mat3 giro;uniform vec2 foco;uniform float cerca;vec4 pro(vec3 p){vec3 q=transpose(giro)*(p-ojo);return vec4(q.xy*foco,-q.z*.0001,-q.z);}';
    const FSCEL = `
      in vec2 uv;
      flat in vec4 est, oc;
      flat in float act, px, fade, sem;
      in vec3 mundo;
      uniform float t, desen;
      uniform vec3 luz;
      uniform float brasa;
      out vec4 o;
      float h2(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float rui(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + 1.), f.x),
                   f.y);
      }
      float fbm(vec2 p) {
        float s = 0., a = .5;
        for (int i = 0; i < 5; i++) {
          s += a * rui(p);
          p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1;
          a *= .5;
        }
        return s;
      }
      void main() {
        float d = length(uv), w = max(1.6 / max(px, 1.), desen);
        float m = 1. - smoothstep(1. - w, 1. + w * .4, d);
        if (m <= .003) discard;
        vec3 n = vec3(uv, sqrt(max(0., 1. - d * d)));
        float gran = smoothstep(14., 90., px);
        float hu = clamp(est.b, 0., 1.) + .13 * tanh(oc.z) + (sem - .5) * .16;
        vec3 c = mix(vec3(.030, .055, .62), vec3(.055, .24, .93), smoothstep(0., .42, hu));
        c = mix(c, vec3(.22, .67, .90), smoothstep(.36, .80, hu));
        c = mix(c, vec3(.66, .90, 1.), .8 * smoothstep(.86, 1.15, hu));
        c = mix(c, vec3(.30, .12, .95), .45 * smoothstep(.2, 1.1, tanh(oc.w)));
        if (gran > 0.) {
          float g = fbm(n.xy * 2.6 / (.6 + n.z) + vec2(t * .05, sem * 30.)),
                g2 = fbm(n.xy * 7. / (.7 + n.z) - vec2(t * .09, 0));
          c *= mix(1., .35 + 1.15 * g + .5 * g2 * g2, gran);
        }
        vec2 nu = uv - .20 * vec2(tanh(oc.x) + .25 * sin(t * .7), tanh(oc.y) + .25 * cos(t * .53));
        float nd = length(nu), nuc = 1. - smoothstep(.30, .44, nd);
        float ver = smoothstep(4., 14., px);
        vec3 L = normalize(vec3(-.45, .75, .62));
        float dif = .16 + .84 * max(0., dot(n, L)), rim = pow(1. - n.z, 2.6),
              esp = pow(max(0., dot(reflect(-L, n), vec3(0, 0, 1))), 36.);
        c = mix(c, c * .22, nuc * ver * .8);
        vec3 col = c * dif * 1.05;
        col += vec3(.42, .80, 1.) * nuc * ver * pow(max(0., 1. - nd / .44), 2.2) * (.7 + 1.6 * gran);
        vec3 q = luz - mundo;
        float dl = dot(q, q);
        col += c * vec3(1.5, 1.7, 1.8) * max(0., dot(n, normalize(q))) * 70. / (80. + dl);
        col += vec3(.16, .48, 1.) * rim * (.22 + .75 * gran) +
               vec3(.8, .94, 1.) * esp * (.28 + .5 * gran);
        float a = clamp(act * brasa, 0., 1.7) * (1. - .70 * gran);
        col += mix(vec3(1., .30, .10), vec3(1., .78, .55), clamp(a - .35, 0., 1.)) * a *
               (.35 + .65 * n.z) * 1.25;
        col *= 1. + .55 * (1. - smoothstep(1., 3., px));
        o = vec4(col * fade * m, m * fade);
      }`;
    const pCel = prog(
      `
        ${ENTRA}uniform highp usampler2D reloj;
        uniform uint vigilia;
        flat out float des;
        uniform sampler2D a0, a1, rs;
        uniform float mez, t, alto;
        uniform vec4 rat;
        uniform int modo;
        uniform vec3 madre;
        ${CAM}
        out vec2 uv;
        flat out vec4 est, oc;
        flat out float act, px, fade, sem;
        out vec3 mundo;
        float az(vec2 p) {
          return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
        }
        void main() {
          ivec2 T = textureSize(x0, 0), c = ivec2(gl_InstanceID % T.x, gl_InstanceID / T.x);
          uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
          vec4 b0 = texelFetch(x0, c, 0), b1 = texelFetch(x1, c, 0), p0 = texelFetch(a0, c, 0),
               p1 = texelFetch(a1, c, 0);
          vec4 e = mix(p0, b0, mez), f = mix(p1, b1, mez);
          float s = az(vec2(c) + .5), v;
          if (madre.z > 0. && ivec2(madre.xy) == c) {
            e = max(e, vec4(.95, 1., 1., 1.) * madre.z);
            f = mix(f, vec4(1.), madre.z);
          }
          v = clamp(e.r, 0., 1.35);
          sem = s;
          est = e;
          oc = f;
          act = length(vec3(b0.r - p0.r, b0.b - p0.b, b1.x - p1.x));
          fade = 1.;
          des = vigilia == 0u ? 1. : clamp(float(texelFetch(reloj, c, 0).r) / 34., 0., 1.);
          vec2 j = vec2(az(vec2(c) + 1.7), az(vec2(c) + 4.1)) - .5;
          float th = t * .9 + s * 6.283;
          vec3 p = vec3(vec2(c) + .5 - vec2(T) * .5, 0.);
          p.y = -p.y;
          p.xy += j * .34 + .07 * vec2(cos(th), sin(th * 1.3)) + .10 * vec2(tanh(f.x), tanh(f.y));
          p.z = clamp(e.g, -.2, 1.3) * 3.4 + .5 * tanh(f.z) + .12 * sin(th * .7);
          {
            vec2 dr = p.xy - rat.xy;
            float g = exp(-dot(dr, dr) / (rat.w * rat.w)) * rat.z;
            p.xy += normalize(dr + 1e-3) * g * rat.w * .22;
            p.z += g * rat.w * .55 * (.5 + s);
          }
          float r = .66 * mix(smoothstep(.06, .85, v), smoothstep(.38, .80, v), .75) * (.86 + .28 * s) *
                    (1. + .10 * tanh(f.w));
          if (modo == 1) {
            vec4 q = texelFetch(rs, c, 0);
            float k = 1. - q.a;
            fade = q.a;
            act = 1.6 * q.a;
            est = vec4(1, .8, q.z, 0);
            p.xy += vec2(q.x, -q.y) * (1. - pow(1. - k, 3.)) * 13.;
            p.z = 3. + k * 16. * (.3 + s);
            r = .6 * (.5 + .6 * s) * smoothstep(0., .35, q.a);
          }
          vec4 q = pro(p);
          px = r * foco.y / max(q.w, .01) * alto * .5;
          mundo = p;
          if (r < .02 || q.w < .2) {
            gl_Position = vec4(2, 2, 2, 1);
            return;
          }
          vec3 dx = giro[0], dy = giro[1];
          float ext = r * (1. + 2.5 / max(px, 1.));
          mundo = p + (dx * uv.x + dy * uv.y) * ext;
          uv *= ext / r;
          gl_Position = pro(mundo);
        }`,
      FSCEL.replace('void main(){', 'flat in float des;void main(){').replace(
        'o=vec4(col*fade*m',
        'col*=mix(.66+.10*sin(t*1.15-(mundo.x*.8+mundo.y*.5)*.045),1.12,des);o=vec4(col*fade*m',
      ),
    );
    const pFondo = prog(
      PLENO,
      `
        uniform vec3 ojo;
        uniform mat3 giro;
        uniform vec2 foco, res, T;
        uniform vec3 luz;
        uniform float t;
        out vec4 o;
        float h2(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
        }
        void main() {
          vec2 u = gl_FragCoord.xy / res * 2. - 1.;
          vec3 r = giro * vec3(u / foco, -1.);
          float k = -ojo.z / r.z;
          vec3 p = ojo + r * k;
          vec3 c = mix(vec3(.0045, .0026, .021), vec3(.0009, .0006, .006),
                       smoothstep(.1, 1.5, length(u * vec2(.8, 1.) + vec2(0, -.1))));
          vec2 g = p.xy + vec2(T) * .5, f = fract(g) - .5;
          float dl = dot(p.xy - luz.xy, p.xy - luz.xy), px = fwidth(g.x);
          dl += (luz.z - 13.) * 60.;
          float en = step(0., g.x) * step(0., g.y) * step(g.x, T.x) * step(g.y, T.y);
          float pt = (1. - smoothstep(.05, .05 + px * 1.2, length(f))) * (1. - smoothstep(.12, .5, px));
          c += vec3(.10, .22, .60) * pt * (.10 + .55 * exp(-dl / 220.)) * (.6 + .4 * h2(floor(g)));
          c += vec3(.004, .010, .042) * exp(-dl / 900.);
          o = vec4(c, 1);
        }`,
    );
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
        uniform float t, velo, brillo;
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
                   texture(b, u).rgb * vec3(.42, .47, .58) * brillo;
          x *= 1. - .55 * smoothstep(.35, .95, length(c * vec2(1., .9)));
          x = aces(x * 1.12);
          x = pow(x, vec3(1. / 2.2));
          x += (h2(gl_FragCoord.xy + fract(t) * 61.) - .5) * .028;
          o = vec4(x * velo, 1);
        }`,
    );

    // ---------- pesos en la tarjeta ----------
    const ubo = (i) => {
        const b = gl.createBuffer();
        gl.bindBufferBase(gl.UNIFORM_BUFFER, i, b);
        return b;
      },
      uA = ubo(0),
      uB = ubo(1),
      uD = ubo(2);
    let dos = 0,
      otra = null; // dos: fila donde empieza la otra red
    const sube = () => {
        otra = null;
        tSes = mete([uA, uB, uD], W1, B1, W2, G, tSes);
      },
      mete = (us, W1, B1, W2, G, vieja) => {
        const a = new Float32Array(6 * HV * 16),
          b = new Float32Array(6 * HV * 16),
          d = new Float32Array(H * 16);
        for (let k = 0; k < HV; k++) {
          for (let j = 0; j < 12; j++) {
            const m = j < 6 ? a : b,
              o = (k * 6 + (j % 6)) * 16;
            for (let q = 0; q < 4; q++)
              for (let r = 0; r < 4; r++) m[o + q * 4 + r] = W1[(j * 4 + q) * H + k * 4 + r];
          }
          for (let s = 0; s < 4; s++)
            for (let q = 0; q < 4; q++)
              for (let r = 0; r < 4; r++)
                d[(k * 4 + s) * 16 + q * 4 + r] = W2[(k * 4 + q) * 16 + s * 4 + r];
        }
        for (const [u, x] of [
          [us[0], a],
          [us[1], b],
          [us[2], d],
        ]) {
          gl.bindBuffer(gl.UNIFORM_BUFFER, u);
          gl.bufferData(gl.UNIFORM_BUFFER, x, gl.DYNAMIC_DRAW);
        }
        const s = new Float32Array(NG * H);
        for (let l = 0; l < NG; l++)
          for (let k = 0; k < H; k++) s[l * H + k] = B1[k] + G[l * H + k];
        if (vieja) gl.deleteTexture(vieja);
        return tex(HV, NG, gl.RGBA32F, gl.RGBA, gl.FLOAT, s);
      };
    let tSes = null;
    sube();
    const abreSin = () => {
      const q = new Int16Array(Uint8Array.from(atob(SIN_AVERIAS.b), (c) => c.charCodeAt(0)).buffer),
        n = [nW1, nB, nW2],
        r = [];
      let o = 0;
      n.forEach((m, i) => {
        r.push(Float32Array.from(q.subarray(o, o + m), (x) => x * SIN_AVERIAS.e[i]));
        o += m;
      });
      const g = new Float32Array(NG * H);
      RED.usadas.forEach((l, z) => {
        for (let j = 0; j < H; j++) g[l * H + j] = q[o + z * H + j] * SIN_AVERIAS.e[3];
      });
      if (PL?.sin) g.set(abrePl(PL.sin), (NG - 9) * H);
      r.push(g);
      return r;
    };
    const ponOtra = () => {
        if (!otra) {
          const u = [0, 1, 2].map(() => gl.createBuffer());
          otra = { u, s: mete(u, ...abreSin(), null) };
        }
        return otra;
      },
      ata = (us) => us.forEach((b, i) => gl.bindBufferBase(gl.UNIFORM_BUFFER, i, b));
    // cambia el umbral de vida en el propio código y lo vuelve a compilar
    const ponUmbral = (v) => {
      umbral = v;
      const t = v.toFixed(2).replace(/^0/, '');
      for (const q of [pPaso, pVida]) gl.deleteProgram(q.p);
      pPaso = prog(PLENO, PASO_GLSL.replace('viva<=.10', 'viva<=' + t), bloques);
      pVida = prog(PLENO, VIDA_GLSL.replace('v>.10', 'v>' + t));
    };

    // ---------- rejilla y texto ----------
    let W,
      A,
      est = [],
      resto = [],
      rel = [],
      cuenta,
      tGen,
      vertical;
    let duerme = true,
      desde = -1,
      brote = 0,
      // desde: el paso en el que se contó que no quedaba ninguna despierta; -1, quedan o no se sabe
      // aún
      tanda = 0;
    const ponReloj = (v) => {
      for (const x of rel) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, x.f);
        gl.viewport(0, 0, W, A);
        gl.clearBufferuiv(gl.COLOR, 0, [v, v, v, v]);
      }
    };
    const nuevoEstado = () => {
      const t = [0, 1, 2, 3].map(() => tex(W, A, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT));
      const f = fbo(...t);
      gl.clearBufferfv(gl.COLOR, 0, [0, 0, 0, 0]);
      gl.viewport(0, 0, W, A);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      return { t, f };
    };
    // el verso: miles de redes a la vez escriben a Calderón («La vida es sueño», 1635)
    const VERSO = [
      '¿QUÉ ES LA VIDA?',
      'UN FRENESÍ',
      '¿QUÉ ES LA VIDA?',
      'UNA ILUSIÓN',
      'UNA SOMBRA',
      'UNA FICCIÓN',
      'Y EL MAYOR BIEN',
      'ES PEQUEÑO',
      'QUE TODA LA VIDA',
      'ES SUEÑO',
      'Y LOS SUEÑOS',
      'SUEÑOS SON',
    ];
    const versos = () => {
      const V = esc < 0.6 ? VERSO.slice(0, 6) : VERSO;
      return vertical
        ? V
        : V.reduce((l, v, i) => (i % 2 ? (l[l.length - 1] += ' ' + v) : l.push(v), l), []);
    }; // en un aparato justo de fuerza, la primera mitad
    let dims = null,
      talla = 1,
      pide = 0; // las palabras largas crecen en una rejilla mayor
    const rejilla = () => {
      for (const x of resto) {
        gl.deleteTexture(x.t);
        gl.deleteFramebuffer(x.f);
      }
      if (cuenta) {
        gl.deleteTexture(cuenta.t);
        gl.deleteFramebuffer(cuenta.f);
        if (cuenta.b) gl.deleteBuffer(cuenta.b);
      }
      vertical = innerWidth / innerHeight < 0.8;
      if (dims) [W, A] = dims;
      else {
        W = Math.max(Math.round((vertical ? 116 : 212) * talla), pide);
        A = Math.round((vertical ? 164 : 112) * talla);
      }
      for (const e of est) {
        e.t.forEach((x) => gl.deleteTexture(x));
        gl.deleteFramebuffer(e.f);
      }
      est = [0, 1, 2, 3].map(nuevoEstado);
      for (const x of rel) {
        gl.deleteTexture(x.t);
        gl.deleteFramebuffer(x.f);
      }
      rel = [0, 1].map(() => {
        const t = tex(W, A, gl.R8UI, gl.RED_INTEGER, gl.UNSIGNED_BYTE);
        return { t, f: fbo(t) };
      });
      ponReloj(0);
      resto = [0, 1].map(() => {
        const t = tex(W, A, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
        const f = fbo(t);
        gl.clear(gl.COLOR_BUFFER_BIT);
        return { t, f };
      });
      const c = tex(W, A, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE);
      cuenta = { t: c, f: fbo(c), b: null, s: null };
      ia = 0;
      ib = 1;
    };
    let ia = 0,
      ib = 1; // est[ib]: ahora; est[ia]: el paso anterior; los otros dos, de trabajo
    const HUECO = 4,
      PASO = 39;
    // la marca: el símbolo (⊕) y el nombre en minúscula. Las redes de prueba que no conocen las
    // placas escriben solo el nombre
    const MARCA = genes.includes('⊕') ? '⊕ercel' : 'ERCEL',
      NOMBRE = 'ercel',
      VIEJO = 'ERCEL',
      aire = (c) => HUECO + (c === '⊕' ? 3 : 0);
    // una letra puede llevar encima una marca (tilde de la eñe o acento), que es otra pieza con su
    // propia semilla
    const GANCHO = 26; // fila de la letra donde acaba el gancho de «?»; debajo va el punto
    const trozos = (c) => {
      if (c === '?' || c === '¿') return { b: c, m: '.', abajo: c === '?' };
      if (c === '.') return { b: '.', m: '' };
      const n = c.normalize('NFD');
      return { b: n[0], m: n.includes('\u0303') ? '˜' : n.includes('\u0301') ? '´' : '' };
    };
    // «ercel» no son cinco letras puestas en fila: lleva el espaciado de la marca, y cada célula es
    // de la letra que tiene más cerca
    const ROT = window.ROTULO,
      esRot = (s) => !!ROT && s.endsWith(NOMBRE);
    const ancho = (s) =>
      esRot(s)
        ? ROT.w - 2 * ROT.m + (s[0] === '⊕' ? RED.w[genes.indexOf('⊕')] + aire('⊕') : 0)
        : [...s].reduce(
            (a, c) => a + (c === ' ' ? 14 : RED.w[genes.indexOf(trozos(c).b)] + aire(c)),
            -HUECO,
          );
    const limpia = (s) =>
      [...s.toUpperCase().normalize('NFC')]
        .map((c) =>
          /[A-ZÑÁÉÍÓÚ ¿?]/.test(c)
            ? c
            : /[A-Z]/.test(c.normalize('NFD')[0])
              ? c.normalize('NFD')[0]
              : '',
        )
        .join('')
        .replace(/\s+/g, ' ')
        .trim();
    const parte = (txt) => {
      // reparte el texto en líneas que quepan
      const max = W - 8,
        cab = Math.floor((A - 6) / PASO),
        pal = txt.split(' ').filter(Boolean);
      if (txt === MARCA) return vertical && txt[0] === '⊕' ? ['⊕', txt.slice(1)] : [txt];
      if (!vertical && pal.length > 1 && pal.length <= cab && pal.every((p) => ancho(p) <= max))
        return pal;
      const l = [];
      for (const p of pal) {
        if (ancho(p) <= max) {
          l.push(p);
          continue;
        }
        const k = Math.ceil(ancho(p) / max),
          n = Math.ceil(p.length / k);
        let r = [...p],
          q = [];
        for (const c of r) {
          if (q.length >= n || ancho(q.join('') + c) > max) {
            l.push(q.join(''));
            q = [];
          }
          q.push(c);
        }
        if (q.length) l.push(q.join(''));
      }
      return l;
    };
    // el tejido que hace falta: que ninguna palabra se corte por los lados ni se parta sin
    // necesidad, y que quepan todas las líneas
    const mide1 = (txt) => {
      const a = vertical ? 116 : 212,
        b = vertical ? 164 : 112,
        tope = vertical ? 9 : 14,
        w = W,
        h = A,
        q = Math.min(
          vertical ? 290 : 440,
          Math.max(
            0,
            ...(txt === MARCA ? parte(txt) : txt.split(' ').filter(Boolean)).map((p) => {
              const k = Math.ceil([...p].length / tope);
              return Math.ceil((ancho(p) / k) * (k > 1 ? 1.14 : 1)) + 12;
            }),
          ),
        );
      let r = [2.2, q];
      for (const t of [1, 1.25, 1.5, 1.8, 2.2]) {
        W = Math.max(Math.round(a * t), q);
        A = Math.round(b * t);
        if (parte(txt).length <= Math.floor((A - 6) / PASO)) {
          r = [t, q];
          break;
        }
      }
      W = w;
      A = h;
      return r;
    };
    const ajusta = (txt) => {
      const [t, q] = mide1(txt);
      if (t !== talla || q !== pide || dims) {
        talla = t;
        pide = q;
        dims = null;
        rejilla();
      }
    };
    let cria = 0;
    const nacen = () => {
      cria++;
      ponReloj(0);
      desde = -1;
      tanda++;
      brote = Math.max(0, ...semillas.map((s) => s[2])) + 8;
    };
    const ponRotulo = (d, X, Y, par, desde, ritmo) => {
      for (let y = 0; y < ROT.h; y++)
        for (let x = 0; x < ROT.w; x++) {
          const e = +ROT.sitio[y * ROT.w + x],
            u = X + x,
            v = Y + y;
          if (!e || u < 0 || u >= W || v < 0 || v >= A) continue;
          const o = (v * W + u) * 4;
          if (d[o + 2]) continue;
          d[o] = genes.indexOf(ROT.letras[e - 1]);
          d[o + 2] = par + e;
        }
      ROT.sem.forEach(([sy, sx], i) => {
        const u = X + sx,
          v = Y + sy,
          p = Math.min(250, desde + Math.round(i * ritmo));
        if (u < 0 || v < 0 || u >= W || v >= A) return;
        d[(v * W + u) * 4 + 1] = p;
        semillas.push([u, v, p]);
        letras1.push([u, v]);
      });
    };
    let semillas = [],
      letras1 = [],
      centro1 = [0, 0],
      caja = [1, 1];
    // el símbolo: cada placa solo ve su parcela y nace de su célula, una detrás de otra
    const ponPlacas = (d, X, Y, a, b, f1, par, desde, ritmo) => {
      const n9 = PL.n;
      for (let y = 0; y < n9; y++)
        for (let x = 0; x < n9; x++) {
          const e = +PL.sitio[y * n9 + x],
            u = X + x,
            v = Y + y;
          if (!e || u < a || u >= b || v < 0 || v >= A || v > f1) continue;
          const o = (v * W + u) * 4;
          d[o] = NG - 10 + e;
          d[o + 2] = par + e;
        }
      PL.sem.forEach(([sy, sx], i) => {
        const u = X + sx,
          v = Y + sy,
          p = Math.min(250, desde + Math.round(PL.orden[i] * ritmo));
        d[(v * W + u) * 4 + 1] = p;
        semillas.push([u, v, p]);
      });
      semillas.sort((p, q) => p[2] - q[2]);
    };
    const siembra = (txt, desde, ritmo) => {
      const l = Array.isArray(txt) ? txt : parte(txt),
        d = new Uint8Array(W * A * 4);
      semillas = [];
      letras1 = [];
      let k = 0,
        par = 0;
      const marca = /[ÑÁÉÍÓÚ]/,
        sube = [0];
      for (let i = 1; i < l.length; i++)
        sube[i] =
          sube[i - 1] +
          PASO +
          (Array.isArray(txt) || (marca.test(l[i]) && l.length * (PASO + 7) < A + 16) ? 7 : 0);
      const marcado = txt === MARCA && txt[0] === '⊕',
        alto = marcado ? (l.length > 1 ? 58 : 31) : sube[l.length - 1] + 26;
      let y0 = Math.round((A - alto) / 2) - 8,
        mx = 0;
      // cada celda recibe la letra de la semilla más cercana de su línea
      l.forEach((s, i) => {
        const a = ancho(s);
        mx = Math.max(mx, a);
        let x = (W - a) / 2;
        if (esRot(s)) {
          const con = s[0] === '⊕',
            Y = y0 + sube[i];
          if (con) {
            const w = RED.w[genes.indexOf('⊕')],
              ox = Math.round(x + w / 2 - S / 2);
            ponPlacas(d, ox - PL.o, Y + 4 - PL.o, 0, W, A, par, desde, ritmo * 0.22);
            par += 9;
            letras1.push([ox - PL.o + PL.n / 2, Y + 4 - PL.o + PL.n / 2]);
            k++;
            x += w + aire('⊕');
          }
          ponRotulo(d, Math.round(x) - ROT.m, Y, par, desde + Math.round(k * ritmo), ritmo);
          par += 5;
          k += 5;
          return;
        }
        const sitio = [];
        for (const c of s) {
          if (c === ' ') {
            x += 14;
            continue;
          }
          const t = trozos(c),
            g = genes.indexOf(t.b),
            w = RED.w[g],
            ox = Math.round(x + w / 2 - S / 2);
          sitio.push({
            g,
            x0: x - HUECO / 2,
            x1: x + w + HUECO / 2,
            ox,
            oy: y0 + sube[i] + (marcado && c === '⊕' && l.length === 1 ? 4 : 0),
            m: t.m ? genes.indexOf(t.m) : -1,
            ab: t.abajo,
            pt: t.m === '.',
            mx: Math.round(x + w / 2),
          });
          x += w + aire(c);
        }
        const f0 = i === 0 ? 0 : y0 + sube[i],
          f1 = i === l.length - 1 ? A : y0 + sube[i] + PASO;
        sitio.forEach((q, n) => {
          const a = n ? Math.round(q.x0) : 0,
            b = n === sitio.length - 1 ? W : Math.round(q.x1);
          if (PL && genes[q.g] === '⊕') {
            ponPlacas(d, q.ox - PL.o, q.oy - PL.o, a, b, f1, par, desde, ritmo * 0.22);
            par += 9;
            letras1.push([q.ox - PL.o + PL.n / 2, q.oy - PL.o + PL.n / 2]);
            k++;
            return;
          }
          par += 2;
          for (
            let y = Math.max(
              0,
              q.m >= 0 && !q.pt ? f0 - (i && sube[i] - sube[i - 1] > PASO ? 7 : 4) : f0,
            );
            y < Math.min(A, f1, q.oy + S);
            y++
          )
            for (let x = Math.max(a, q.ox); x < Math.min(b, q.ox + S); x++) {
              const e =
                  q.m >= 0 &&
                  (q.pt ? (q.ab ? y >= q.oy + GANCHO : y < q.oy + 42 - GANCHO) : y < q.oy + 6),
                o = (y * W + x) * 4;
              if (!e && y < q.oy) continue;
              d[o] = e ? q.m : q.g;
              d[o + 2] = e ? par : par - 1;
            }
          const sx = q.ox + RED.sem[q.g][1],
            sy = q.oy + RED.sem[q.g][0],
            p = Math.min(250, desde + Math.round(k * ritmo));
          if (sx >= 0 && sy >= 0 && sx < W && sy < A) {
            d[(sy * W + sx) * 4 + 1] = p;
            semillas.push([sx, sy, p]);
            letras1.push([sx, sy]);
          }
          if (q.m >= 0) {
            const x = q.mx - 20 + RED.sem[q.m][1],
              y = q.oy + (q.pt ? (q.ab ? 10 : -10) + (q.ab ? 0 : 1) : -17) + RED.sem[q.m][0];
            if (y >= 0) d[(y * W + x) * 4 + 1] = Math.min(250, p + 6);
          }
          k++;
        });
      });
      if (tGen) gl.deleteTexture(tGen);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      tGen = tex(W, A, gl.RGBA8UI, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, d);
      nacen();
      const s = semillas[0] || [W / 2, A / 2];
      centro1 = [s[0] + 0.5 - W / 2, A / 2 - s[1] - 0.5];
      caja = [mx, marcado ? (l.length > 1 ? 74 : 38) : alto];
      return semillas.length ? semillas[semillas.length - 1][2] : 0;
    };

    // ---------- pasos de la red ----------
    let paso = 0,
      pasos = 0,
      ops = 0,
      vivas = 0,
      vecindad = 0,
      corte = -2;
    const pul = { t: 0, o: 0, v: 0, ya: 0 };
    const libres = () => [0, 1, 2, 3].filter((i) => i !== ia && i !== ib);
    const ligaEst = (p, e) => {
      for (let i = 0; i < 4; i++) liga(p, 'x' + i, i, e.t[i]);
    };
    const unPaso = () => {
      paso++;
      if (duerme && desde >= 0 && paso > desde + 2 && corte < -1) return;
      pasos++;
      ops += vecindad * 0.5 * (nW1 + nW2);
      const [u, v] = libres();
      if (dos && dos < A) ponOtra();
      gl.disable(gl.BLEND);
      gl.viewport(0, 0, W, A);
      gl.useProgram(pPaso.p);
      ligaEst(pPaso, est[ib]);
      liga(pPaso, 'sesgo', 4, tSes);
      liga(pPaso, 'gen', 5, tGen);
      liga(pPaso, 'reloj', 6, rel[0].t);
      gl.uniform1ui(pPaso.u.vigilia, duerme ? VIGILIA : 0);
      gl.uniform1i(pPaso.u.paso, paso);
      gl.uniform1ui(pPaso.u.azar, (Math.random() * 4294967295) >>> 0);
      gl.uniform1f(pPaso.u.corte, corte);
      gl.bindFramebuffer(gl.FRAMEBUFFER, est[u].f);
      if (dos && dos < A) {
        const B = ponOtra();
        gl.useProgram(pPaso.p);
        gl.bindFramebuffer(gl.FRAMEBUFFER, est[u].f);
        gl.enable(gl.SCISSOR_TEST);
        gl.scissor(0, 0, W, dos);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        ata(B.u);
        liga(pPaso, 'sesgo', 4, B.s);
        gl.scissor(0, dos, W, A - dos);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        ata([uA, uB, uD]);
        gl.disable(gl.SCISSOR_TEST);
      } else gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.useProgram(pVida.p);
      ligaEst(pVida, est[u]);
      liga(pVida, 'gen', 5, tGen);
      gl.bindFramebuffer(gl.FRAMEBUFFER, est[v].f);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      ia = ib;
      ib = v;
      nota(ib, ia);
    };
    // el reloj de cada célula: compara la luz que tiene con la que tenía
    const nota = (ahora, antes, golpe = 0) => {
      gl.useProgram(pReloj.p);
      gl.uniform1i(pReloj.u.golpe, golpe);
      liga(pReloj, 'x0', 0, est[ahora].t[0]);
      liga(pReloj, 'a0', 1, est[antes].t[0]);
      liga(pReloj, 'gen', 5, tGen);
      liga(pReloj, 'reloj', 6, rel[0].t);
      gl.uniform1i(pReloj.u.paso, paso);
      gl.uniform1ui(pReloj.u.vigilia, VIGILIA);
      gl.bindFramebuffer(gl.FRAMEBUFFER, rel[1].f);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      rel.reverse();
    };
    // todas despiertas otra vez: al cambiar un número de la red
    const despierta = () => {
      ponReloj(VIGILIA);
      desde = -1;
      tanda++;
    };
    const hiere = (x0, y0, x1, y1, r, dt) => {
      gl.disable(gl.BLEND);
      gl.viewport(0, 0, W, A);
      gl.useProgram(pResto.p);
      liga(pResto, 'x0', 0, est[ib].t[0]);
      liga(pResto, 'rs', 1, resto[0].t);
      gl.uniform1f(pResto.u.dt, dt);
      gl.uniform1f(pResto.u.rad, r);
      gl.uniform4f(pResto.u.br, x0, y0, x1, y1);
      gl.bindFramebuffer(gl.FRAMEBUFFER, resto[1].f);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      resto.reverse();
      if (r > 0) {
        const sana = ib;
        gl.useProgram(pHerida.p);
        gl.uniform4f(pHerida.u.br, x0, y0, x1, y1);
        gl.uniform1f(pHerida.u.rad, r);
        for (const k of ['a', 'b']) {
          const [u] = libres();
          const i = k === 'a' ? ia : ib;
          ligaEst(pHerida, est[i]);
          gl.bindFramebuffer(gl.FRAMEBUFFER, est[u].f);
          gl.drawArrays(gl.TRIANGLES, 0, 3);
          if (k === 'a') ia = u;
          else ib = u;
        }
        nota(ib, sana, 1);
        desde = -1;
        tanda++;
      }
    };
    // cuenta las células vivas sin frenar la tarjeta
    const pCuenta = prog(
        PLENO,
        `
          uniform sampler2D x0;
          uniform highp usampler2D reloj;
          uniform uint vigilia;
          out vec4 o;
          void main() {
            ivec2 c = ivec2(gl_FragCoord.xy);
            vec4 a = texelFetch(x0, c, 0);
            o = vec4(a.r, a.g * .5, a.b * .7, vigilia == 0u || texelFetch(reloj, c, 0).r > 0u ? 1. : 0.);
          }`,
      ),
      datos = () => new Uint8Array(W * A * 4);
    let mapa = null;
    const contar = () => {
      const c = cuenta;
      if (c.s) {
        const e = gl.clientWaitSync(c.s, 0, 0);
        if (e === gl.TIMEOUT_EXPIRED || CALMA.arde) return;
        gl.deleteSync(c.s);
        c.s = null;
        if (!mapa || mapa.length !== W * A * 4) mapa = datos();
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, c.b);
        gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, mapa);
        gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
        let v = 0,
          q = 0;
        for (let i = 0; i < mapa.length; i += 4) {
          if (mapa[i] > 25) v++;
          if (mapa[i] > 2) q++;
        }
        vivas = v;
        let nv = 0,
          nd = 0; // echan cuentas las que tienen a alguien vivo al lado, ellas incluidas
        const fila = W * 4;
        for (let y = 0; y < A; y++)
          for (let x = 0; x < W; x++) {
            let h = 0;
            if (mapa[y * fila + x * 4 + 3] < 128) continue;
            nd++;
            for (let j = -1; j < 2 && !h; j++) {
              const b = y + j;
              if (b < 0 || b >= A) continue;
              for (let i = -1; i < 2; i++) {
                const a = x + i;
                if (a >= 0 && a < W && mapa[b * fila + a * 4] > 25) {
                  h = 1;
                  break;
                }
              }
            }
            nv += h;
          }
        vecindad = nv;
        if (c.k === tanda && c.p > brote) desde = nd ? -1 : desde < 0 ? c.p : desde;
        return;
      }
      gl.disable(gl.BLEND);
      gl.viewport(0, 0, W, A);
      gl.useProgram(pCuenta.p);
      liga(pCuenta, 'x0', 0, est[ib].t[0]);
      liga(pCuenta, 'reloj', 6, rel[0].t);
      gl.uniform1ui(pCuenta.u.vigilia, duerme ? VIGILIA : 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, c.f);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      c.p = paso;
      c.k = tanda;
      c.b ??= gl.createBuffer();
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, c.b);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, W * A * 4, gl.STREAM_READ);
      gl.readPixels(0, 0, W, A, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      c.s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
    };

    // ---------- cámara e imagen ----------
    let RW = 0,
      RH = 0,
      hdr,
      niv = [],
      esc = 1;
    const medidas = () => {
      const d =
          Math.min(devicePixelRatio || 1, 2, Math.sqrt(5.2e6 / (innerWidth * innerHeight))) * esc,
        w = Math.round(innerWidth * d),
        h = Math.round(innerHeight * d);
      if (w === RW && h === RH) return;
      RW = cv.width = w;
      RH = cv.height = h;
      for (const n of [hdr, ...niv])
        if (n) {
          gl.deleteTexture(n.t);
          gl.deleteFramebuffer(n.f);
        }
      const mk = (w, h) => {
        w = Math.max(2, w | 0);
        h = Math.max(2, h | 0);
        const t = tex(w, h, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR);
        return { t, f: fbo(t), w, h };
      };
      hdr = mk(w, h);
      niv = [];
      let a = w / 2,
        b = h / 2;
      for (let i = 0; i < 6; i++) {
        niv.push(mk(a, b));
        a /= 2;
        b /= 2;
      }
    };
    const cam = { x: 0, y: 0, z: 200, yaw: 0, pit: 0, des: 0 },
      FOV = 0.62; // tangente de medio ángulo vertical = FOV/2
    // zona de pantalla que deja libre el panel abierto
    const claro = () => {
      const t = performance.now();
      if (t - (claro.t ?? -1e9) < 250) return claro.z;
      claro.t = t;
      claro.z = { w: 1, h: 1, dx: 0, dy: 0 };
      const q = document.getElementById('r-vivo-crece'),
        a = q?.querySelector('.txt')?.getBoundingClientRect().bottom,
        b = q?.querySelector('.cod')?.getBoundingClientRect().top;
      if (a > 0 && b - a > 70 && b < innerHeight)
        claro.z = {
          w: 1,
          h: Math.min(1, ((b - a) * 1.2) / innerHeight),
          dx: 0,
          dy: 1 - (a + b) / innerHeight || 0.001,
        };
      return claro.z;
    }; // en el móvil, el hueco entre el texto y el código
    const libre = () => {
      if (raiz.classList.contains('r-vivo'))
        return innerWidth > 700 ? { w: 0.52, h: 1, dx: -0.4, dy: -0.16 } : claro();
      if ($('dentro').hidden) return { w: 1, h: 1, dx: 0, dy: 0 };
      const p = $('dentro').getBoundingClientRect();
      return p.width < innerWidth * 0.9
        ? { w: 1 - p.width / innerWidth, h: 1, dx: p.width / innerWidth, dy: 0 }
        : { w: 1, h: 1 - p.height / innerHeight, dx: 0, dy: p.height / innerHeight };
    };
    const lejos = (z) => {
      const asp = RW / RH,
        m = vertical ? 1.18 : 1.18,
        hz = z.dy
          ? 0.8
          : vertical
            ? Math.min(0.565, Math.max(0.34, 1 - 385 / innerHeight))
            : innerWidth > 700
              ? 0.585
              : 0.66;
      return Math.max(
        (Math.max(caja[0], vertical ? 84 : 128) * m) / (FOV * asp * z.w),
        (Math.max(caja[1], 40) + 8) / (FOV * hz * z.h),
      );
    };
    const alturaTexto = () =>
      vertical
        ? Math.min(0.21, Math.max(0.09, 110 / innerHeight))
        : innerWidth > 700
          ? 0.066
          : 0.045; // sube el tejido para dejar sitio al texto
    const raton = { x: 0, y: 0, wx: 0, wy: -200, act: false, ax: 0, ay: 0, hay: false };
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
        D = cam.z;
      return {
        g,
        ojo: [cam.x + g[6] * D, cam.y + g[7] * D, g[8] * D],
        foco: [2 / FOV / (RW / RH), 2 / FOV],
      };
    };
    const aMundo = (cx, cy) => {
      const c = camara(),
        u = ((cx / innerWidth) * 2 - 1) / c.foco[0],
        v = (1 - (cy / innerHeight) * 2) / c.foco[1],
        g = c.g,
        r = [g[0] * u + g[3] * v - g[6], g[1] * u + g[4] * v - g[7], g[2] * u + g[5] * v - g[8]],
        k = (1.5 - c.ojo[2]) / r[2];
      return [c.ojo[0] + r[0] * k, c.ojo[1] + r[1] * k];
    };
    const empuje = { x: 0, y: -999, f: 0, r: 7 };
    const pinta = (t, mez, velo) => {
      const c = camara(),
        uc = (p) => {
          gl.uniform3fv(p.u.ojo, c.ojo);
          gl.uniformMatrix3fv(p.u.giro, false, c.g);
          gl.uniform2fv(p.u.foco, c.foco);
        },
        luz = [raton.wx, raton.wy, 13 + Math.max(0, 90 - cam.z) * 1.6 * (modo === 'vivo' ? 0 : 1)];
      gl.bindFramebuffer(gl.FRAMEBUFFER, hdr.f);
      gl.viewport(0, 0, RW, RH);
      gl.disable(gl.BLEND);
      gl.useProgram(pFondo.p);
      uc(pFondo);
      gl.uniform2f(pFondo.u.res, RW, RH);
      gl.uniform2f(pFondo.u.T, W, A);
      gl.uniform3fv(pFondo.u.luz, luz);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pCel.p);
      uc(pCel);
      ligaEst(pCel, est[ib]);
      liga(pCel, 'a0', 4, est[ia].t[0]);
      liga(pCel, 'a1', 5, est[ia].t[1]);
      liga(pCel, 'rs', 6, resto[0].t);
      liga(pCel, 'reloj', 7, rel[0].t);
      gl.uniform1ui(pCel.u.vigilia, duerme && modo !== 'una' ? VIGILIA : 0);
      {
        const m = semillas[0] || [0, 0];
        gl.uniform3f(
          pCel.u.madre,
          m[0],
          m[1],
          modo === 'una'
            ? 1
            : modo === 'vuelo' && palabra !== VERSO
              ? Math.max(0, 1 - Math.max(0, tModo - 2) / 1.5)
              : 0,
        );
      }
      gl.uniform1f(pCel.u.mez, mez);
      gl.uniform1f(pCel.u.t, t);
      gl.uniform1f(pCel.u.alto, RH);
      gl.uniform1f(pCel.u.desen, cam.des);
      gl.uniform1f(
        pCel.u.brasa,
        modo === 'una' ? 0 : modo === 'vuelo' ? 0.75 * Math.min(1, tModo / 1.5) : 0.85,
      );
      gl.uniform3fv(pCel.u.luz, luz);
      gl.uniform4f(pCel.u.rat, empuje.x, empuje.y, empuje.f, empuje.r);
      gl.uniform1i(pCel.u.modo, 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, W * A);
      if (restos > 0) {
        gl.uniform1i(pCel.u.modo, 1);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, W * A);
      }
      revela(t, velo);
    };
    const revela = (t, velo, brillo = 1) => {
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
      gl.uniform1f(pFin.u.t, t);
      gl.uniform1f(pFin.u.velo, velo);
      gl.uniform1f(pFin.u.brillo, brillo);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    let restos = 0,
      mutados = 0,
      espera = 0;

    // ---------- guion ----------
    let ponEdad = null,
      leccion = null,
      // la lección: nace sin saber y se la ve aprender con sus números reales de cada momento
      visto = false;
    const aprende = () => {
      if (!ponEdad) return false;
      if (sinEs) ponSin(false);
      const n = ponEdad.N,
        mejor = [0, 1, 2, 3, 5, n].filter((x, i, l) => x <= n && l.indexOf(x) === i);
      leccion = { t: 0, i: 0, k: mejor };
      cola = VIEJO;
      corte = -0.3;
      modo = 'vivo';
      curado = false;
      herido = 0;
      lupa.a = 1;
      raiz.classList.remove('pista');
      return true;
    };
    const fase = (f) => {
      raiz.dataset.fase = f;
    };
    const suave = (x) => {
      x = Math.min(1, Math.max(0, x));
      return x * x * x * (x * (x * 6 - 15) + 10);
    };
    let sinEs = false,
      Gcon = null,
      vuelve = false;
    let T = 0,
      modo = 'una',
      tModo = 0,
      ultima = 0,
      resid = 0,
      frac = 0,
      herido = 0,
      foto = null,
      zona = null,
      tarda = 0,
      curado = false,
      escrito = false,
      palabra = MARCA,
      cola = null,
      cierra = 0;
    const DUR = { una: 3.5, vuelo: 6, verso: 7 };
    const empieza = () => {
      ajusta(MARCA);
      paso = 0;
      corte = -2;
      ultima = siembra(MARCA, 1, quieto ? 0 : 6.5);
      modo = quieto ? 'vivo' : 'una';
      tModo = 0;
      fase(quieto ? 'nombre' : 'una');
      if (quieto) {
        for (let i = 0; i < 140; i++) unPaso();
        raiz.classList.add('lista');
      } else unPaso();
    };
    const duo = () => {
      if (sinEs) ponSin(false);
      if (leccion) {
        leccion = null;
        ponEdad(ponEdad.N);
      }
      cola = DUO;
      corte = -0.3;
      modo = 'vivo';
      curado = false;
      herido = 0;
      lupa.a = 1;
      raiz.classList.remove('pista');
    };
    const verso = () => {
      if (sinEs) ponSin(false);
      if (leccion) {
        leccion = null;
        ponEdad(ponEdad.N);
      }
      cola = VERSO;
      corte = -0.3;
      modo = 'vivo';
      curado = false;
      herido = 0;
      lupa.a = 1;
      raiz.classList.remove('pista');
    };
    const escribe = (t, tal) => {
      otraVez = leccion = null;
      vuelve = false;
      raiz.classList.remove('pista');
      if (t === VERSO) return verso();
      if (t !== MARCA && t !== NOMBRE) t = limpia(t);
      if (t === VIEJO && !tal) t = MARCA;
      if (!t) return;
      cola = t;
      corte = -0.3;
      modo = 'vivo';
      curado = false;
      lupa.a = 1;
    };
    const DUO = ['ercel', 'ercel'];
    const cultiva = (ritmo) => {
      // prepara una rejilla a la medida y siembra
      dos = 0;
      if (palabra === DUO) {
        dims = [Math.round(ancho(NOMBRE) + 16), 2 * PASO + 34];
        rejilla();
        const u = siembra(DUO, 2, ritmo);
        dos = Math.round(
          (Math.min(...semillas.map((s) => s[1])) + Math.max(...semillas.map((s) => s[1]))) / 2,
        );
        return u;
      }
      if (palabra === VERSO) {
        const l = versos();
        dims = [Math.round(Math.max(...l.map(ancho)) + 14), l.length * (PASO + 7) + 14];
        rejilla();
        return siembra(l, 2, quieto ? 0 : 225 / VERSO.join('').replace(/ /g, '').length);
      }
      ajusta(palabra);
      return siembra(palabra, 2, ritmo);
    };
    // de las células que había o hay en el sitio de la herida, cuántas están en las dos fotos
    const VE = 112,
      peor = (y, o, y2, o2, m = 0) => Math.min(o ? y / o : 1, o2 ? y2 / o2 - m : 1),
      parecido = () => {
        if (!foto || !mapa || foto.length !== mapa.length) return 1;
        let y = 0,
          o = 0,
          y2 = 0,
          o2 = 0;
        for (let j = Math.max(0, (zona[1] - 2) | 0); j < Math.min(A, zona[3] + 3); j++)
          for (let i = Math.max(0, (zona[0] - 2) | 0); i < Math.min(W, zona[2] + 3); i++) {
            const k = (j * W + i) * 4,
              a = foto[k] > 25,
              b = mapa[k] > 25,
              c = foto[k] > VE,
              d = mapa[k] > VE;
            if (a && b) y++;
            if (a || b) o++;
            if (c && d) y2++;
            if (c || d) o2++;
          }
        return (VIDA.rehecho = peor(y, o, y2, o2));
      };
    // y cada letra, contra la recién escrita: cada herida deja cicatriz, y muchas seguidas la
    // deshacen. Manda la letra peor la foto de la recién escrita se hace sola, al acabar de crecer
    // y antes de que nadie la toque; vale para esa siembra y ninguna otra
    let recien = null,
      gasto = 0,
      deTanda = -1,
      rota = -1,
      verde = -1,
      otraVez = null;
    const queda = () => {
        if (verde === cria) return 0.6;
        if (!recien || deTanda !== cria || !mapa || recien.length !== mapa.length) return 1;
        const n = letras1.length,
          y = new Uint32Array(n),
          o = new Uint32Array(n),
          y2 = new Uint32Array(n),
          o2 = new Uint32Array(n);
        for (let k = 0, i = 0; k < mapa.length; k += 4, i++) {
          const a = recien[k] > 25,
            b = mapa[k] > 25,
            c = recien[k] > VE,
            e = mapa[k] > VE;
          if (!a && !b) continue;
          const X = i % W,
            Y = (i - X) / W;
          let m = 0,
            d = 1e9;
          for (let j = 0; j < n; j++) {
            const q = (letras1[j][0] - X) ** 2 + (letras1[j][1] - Y) ** 2;
            if (q < d) {
              d = q;
              m = j;
            }
          }
          o[m]++;
          if (a && b) y[m]++;
          if (c || e) o2[m]++;
          if (c && e) y2[m]++;
        }
        let p = 1;
        for (let j = 0; j < n; j++) if (o[j]) p = Math.min(p, peor(y[j], o[j], y2[j], o2[j], 0.06));
        VIDA.quedas = [...y].map((v, j) => [v / o[j], y2[j] / o2[j]]);
        return (VIDA.queda = p);
      },
      // volver a sembrar sin que nadie haya escrito nada: al acabar no se dice «tu palabra»
      siembraOtra = (t, f) => {
        escribe(t);
        otraVez = f;
      };
    const guion = (dt) => {
      tModo += dt;
      if (cola || leccion || sinEs || mutados || modo !== 'vivo') ((recien = null), (gasto = 0));
      else if (
        rota !== cria &&
        deTanda !== cria &&
        !herido &&
        mapa &&
        paso > ultima + 140 &&
        palabra !== DUO &&
        palabra !== VERSO
      )
        ((recien = mapa.slice()), (deTanda = cria));
      if (gasto > 0 && !herido && (gasto -= dt) <= 0) {
        gasto = 0;
        if (modo === 'vivo' && !cola && palabra !== VERSO) siembraOtra(palabra, 'otra');
      }
      if (modo === 'una') {
        if (tModo > DUR.una) {
          modo = 'vuelo';
          tModo = 0;
          fase('copia');
        }
      } else if (modo === 'vuelo' && palabra === VERSO) {
        if (tModo > 3) fase('verso');
        if (tModo > DUR.verso) {
          modo = 'vivo';
          tModo = 0;
          raiz.classList.add('lista');
        }
      } else if (modo === 'vuelo') {
        if (tModo > DUR.vuelo && paso > ultima + 46) {
          modo = 'vivo';
          tModo = 0;
          fase('nombre');
          setTimeout(() => {
            if (
              !herido &&
              !curado &&
              modo === 'vivo' &&
              !leccion &&
              !cola &&
              palabra !== VERSO &&
              raiz.dataset.fase === 'nombre'
            )
              muestraPista();
          }, 2600);
          setTimeout(() => raiz.classList.add('lista'), 9000);
        }
      } else if (herido > 0 && !sinEs) {
        herido -= dt;
        // no se dice que se ha rehecho hasta que el sitio de la herida vuelve a parecerse a la foto
        // de antes
        const p = herido <= 0 ? parecido() : 1;
        if (herido <= 0 && p < 0.88 && tarda < 3 && palabra !== DUO) {
          herido = 0.12;
          tarda += 0.12;
        }
        if (herido <= 0) {
          const g = mutados || palabra === DUO || palabra === VERSO ? 1 : queda(),
            f = mutados
              ? 'mutante'
              : p < 0.7 || g < 0.68
                ? 'parte'
                : p < 0.88 || g < 0.8
                  ? 'casi'
                  : 'curada';
          if (palabra === DUO) fase('duo2');
          else if (f !== 'curada' || !VIDA.callada) fase(f);
          raiz.classList.add('lista');
          herido = 0;
          curado = true;
          if (!raton.peli && !VIDA.callada && g < 0.55) {
            fase('gastada');
            gasto = 2.6;
          }
        }
      }
      if (cola) {
        corte += dt * 2.1;
        if (corte > 1.35) {
          const t = cola;
          cola = null;
          corte = -2;
          paso = 0;
          palabra = t;
          if (leccion) ponEdad(leccion.k[0], false);
          ultima = cultiva(leccion || quieto || t === DUO ? 0 : 4);
          if (t === DUO) {
            escrito = true;
            fase('duo');
            return;
          }
          if (leccion) {
            fase('aprende');
            escrito = true;
            return;
          }
          escrito = true;
          if (t === VERSO) {
            sonar.acorde([110, 164.8, 220, 277.2], 0.05, 9);
            fase('sube');
            if (!quieto) {
              modo = 'vuelo';
              tModo = 0;
            } else fase('verso');
          } else cierra = 1;
        }
      }
      if (leccion && !cola) {
        const l = leccion,
          // cada intento nace otra vez de una célula, con los números que tenía en ese momento
          fin = l.i === l.k.length - 1;
        if (l.t > 1.75 && !fin) {
          corte = -0.3 + (l.t - 1.75) * 4;
          if (l.t > 2.16) {
            l.i++;
            l.t = 0;
            corte = -2;
            paso = 0;
            ponEdad(l.k[l.i], !$('dentro').hidden);
            ultima = cultiva(0);
          }
        }
        l.t += dt;
        if (fin && l.t > 1.9) {
          leccion = null;
          visto = true;
          fase('sabe');
        }
      }
      if (espera > 0) {
        espera -= dt;
        if (espera <= 0 && mutados) {
          const k = vivas / Math.max(1, antesMut);
          $('mut-t').textContent =
            k > 1.25
              ? 'Ya no sabe cuándo parar.'
              : k < 0.6
                ? 'Se le ha olvidado cómo seguir viva.'
                : 'Ha aguantado. Cámbiale otro.';
        }
      }
      if (sinEs && !cola && paso > 8 && raiz.dataset.fase !== 'sin') fase('sin');
      if ((palabra === VERSO) !== raiz.classList.contains('en-verso'))
        raiz.classList.toggle('en-verso');
      if (palabra === VERSO && modo === 'vivo' && raiz.dataset.fase === 'verso' && VIDA.reposan())
        fase('dormidas');
      if (cierra && paso > ultima + 48) {
        cierra = 0;
        if (!sinEs) fase(mutados ? 'mutante' : vuelve ? 'con' : otraVez || 'palabra');
        otraVez = null;
      }
    };
    const ritmo = () =>
      modo === 'una'
        ? 0
        : VIDA.callada && herido > 0
          ? 19
          : palabra === DUO && !cola
            ? herido > 0 || curado
              ? 26
              : paso < ultima + 70
                ? 34
                : 14
            : (sinEs || vuelve) && !cola && paso < ultima + 60
              ? 34
              : leccion && !cola
                ? 36
                : palabra === VERSO && !cola
                  ? modo === 'vuelo' && tModo < 4
                    ? 6 + 6 * tModo
                    : paso < ultima + 50
                      ? 30
                      : herido > 0
                        ? 19
                        : 9
                  : modo === 'vuelo'
                    ? 5 + 24 * suave(tModo / 4.5)
                    : cola
                      ? 14
                      : paso < ultima + 60 || herido > 0
                        ? 19
                        : 11;
    const camaraPaso = (dt) => {
      const z = libre(),
        ancha = innerWidth > 700;
      let L = lejos(z) * (ancha ? 1.06 : 1);
      const bx = (((z.dx + (ancha ? 0.028 : 0)) * L * FOV * RW) / RH) * 0.5,
        base = quieto ? 0 : 1,
        ax = raton.hay ? raton.x : 0,
        ay = raton.hay ? raton.y : 0,
        yx =
          base *
          (raton.hay
            ? ax * 0.24 + 0.035 * Math.sin(T * 0.23)
            : (palabra === VERSO ? -0.13 : -0.26) * Math.sin(T * 0.24 + 0.6)),
        px =
          base *
          (raton.hay
            ? -ay * 0.14 + 0.05 + 0.025 * Math.sin(T * 0.31)
            : palabra === VERSO
              ? 0.06 + 0.05 * Math.sin(T * 0.31)
              : 0.1 + 0.1 * Math.sin(T * 0.31));
      let k =
        modo === 'una'
          ? 0
          : modo === 'vuelo'
            ? suave(tModo / (palabra === VERSO ? DUR.verso : DUR.vuelo))
            : 1;
      const cy = z.dy ? -z.dy * L * FOV * 0.5 - L * FOV * 0.012 : -alturaTexto() * L * FOV;
      if (modo === 'una' || modo === 'vuelo') {
        const z0 = 5.6 - 0.5 * Math.min(1, T / 2.4),
          zz = Math.exp(Math.log(z0) * (1 - k) + Math.log(L) * k),
          q = Math.pow(Math.max(0, (zz - z0) / (L - z0)), 1.35);
        cam.z = zz + 3.4 * (1 - q);
        cam.x = centro1[0] * (1 - q);
        cam.y = (centro1[1] + (vertical ? -0.3 : -0.16)) * (1 - q) + cy * q;
        cam.yaw = yx * k + (1 - k) * 0.0 - 0.42 * Math.sin(k * 3.14) * (vertical ? 0.6 : 1);
        cam.pit = px * k + 0.3 * Math.sin(k * 3.14) * (vertical ? 0.6 : 1);
        cam.des = 0.05 * (1 - k);
      } else {
        L *= 1 + 0.16 * (VIDA.tiron || 0);
        const f = 1 - Math.exp(-dt * 2.6),
          fz = 1 - Math.exp(-dt * 6);
        lupa.z += (lupa.a - lupa.z) * fz;
        const q = 1 / lupa.z,
          dz = L * q + 3 * (1 - q),
          fr = lupa.z > 1.02 ? fz : f;
        cam.z += (dz - cam.z) * fr;
        cam.x += (bx * q + lupa.x * (1 - q) - cam.x) * fr;
        cam.y += (cy * q + lupa.y * (1 - q) - cam.y) * fr;
        cam.yaw += (yx - cam.yaw) * f;
        cam.pit += (px - cam.pit) * f;
        cam.des = 0;
      }
    };
    const lupa = { z: 1, a: 1, x: 0, y: 0 };
    const muestraPista = () => {
      const m = PL && palabra === MARCA,
        s = letras1[m ? 0 : Math.min(2, letras1.length - 1)];
      if (!s) return;
      const q = aPantalla(s[0] + 0.5 - W / 2, A / 2 - s[1] - 0.5 - (m ? 24 : 0));
      $('pista').style.left = Math.min(innerWidth - 110, Math.max(110, q[0])) + 'px';
      $('pista').style.top = q[1] + 'px';
      raiz.classList.add('pista');
    };
    const aPantalla = (x, y) => {
      const c = camara(),
        d = [x - c.ojo[0], y - c.ojo[1], 1.5 - c.ojo[2]],
        g = c.g,
        q = [0, 1, 2].map((i) => g[i * 3] * d[0] + g[i * 3 + 1] * d[1] + g[i * 3 + 2] * d[2]);
      return [
        (((q[0] * c.foco[0]) / -q[2] + 1) / 2) * innerWidth,
        ((1 - (q[1] * c.foco[1]) / -q[2]) / 2) * innerHeight,
      ];
    };
    let velo = 0,
      cron = 0,
      mudo = false; // mudo: en las pruebas, avanzar sin dibujar
    const cuadro = (dt) => {
      T += dt;
      VIDA.cadaCuadro?.(dt);
      guion(dt);
      resid += dt * ritmo();
      let n = 0;
      while (resid >= 1) {
        resid--;
        if (n++ < 4) unPaso();
      }
      frac = resid;
      camaraPaso(dt);
      if (!raton.hay && modo === 'vivo') {
        const k = Math.min(1, dt * 2);
        raton.wx += (Math.sin(T * 0.42) * caja[0] * 0.5 - raton.wx) * k;
        raton.wy += (Math.sin(T * 0.29) * caja[1] * 0.35 - raton.wy) * k;
      }
      if (raton.hay) {
        const m = aMundo(raton.cx, raton.cy);
        raton.wx += (m[0] - raton.wx) * Math.min(1, dt * 14);
        raton.wy += (m[1] - raton.wy) * Math.min(1, dt * 14);
      }
      {
        const e = empuje,
          m = raton.hay && modo === 'vivo' ? aMundo(raton.cx, raton.cy) : null;
        e.r = Math.max(2.2, cam.z * 0.04);
        if (m) {
          const k = 1 - Math.exp(-dt * 10),
            v = Math.hypot(m[0] - e.x, m[1] - e.y) / e.r;
          e.x += (m[0] - e.x) * k;
          e.y += (m[1] - e.y) * k;
          e.f += (Math.min(1, 0.45 + v * 0.8) - e.f) * (1 - Math.exp(-dt * 5));
        } else e.f *= Math.exp(-dt * 3);
      }
      let r = 0,
        q = [0, 0, 0, 0];
      if (raton.act || raton.toque) {
        raton.toque = false;
        const m = aMundo(raton.cx, raton.cy),
          a = [m[0] + W / 2, A / 2 - m[1]];
        q = [raton.ax ?? a[0], raton.ay ?? a[1], ...a];
        raton.ax = a[0];
        raton.ay = a[1];
        r =
          ((vertical ? 4.6 : 5.2) * Math.max(1, (caja[0] / (vertical ? 100 : 190)) * 0.8)) /
          Math.pow(lupa.z, 0.55);
        restos = 1.3;
        if (vivas && toca(a) && !sinEs) {
          if (!herido) {
            if (!VIDA.callada && palabra !== DUO && (!raton.peli || raiz.dataset.fase === 'rompe'))
              fase('hueco');
            sonar.herida();
            gasto = 0;
            foto = mapa && mapa.slice();
            if (rota !== cria && deTanda !== cria) {
              if (paso > ultima + 60) ((recien = foto), (deTanda = cria));
              else if (!sinEs && !leccion) verde = cria;
            }
            rota = cria;
            zona = [W, A, 0, 0];
            tarda = 0;
          }
          if (zona)
            zona = [
              Math.min(zona[0], q[0] - r, q[2] - r),
              Math.min(zona[1], q[1] - r, q[3] - r),
              Math.max(zona[2], q[0] + r, q[2] + r),
              Math.max(zona[3], q[1] + r, q[3] + r),
            ];
          herido = palabra === DUO ? 1.5 : 3.1;
          raiz.classList.remove('pista');
        }
      }
      if (r || restos > 0) {
        hiere(...q, r, dt / 1.1);
        restos -= dt;
      }
      velo = Math.min(1, velo + dt / 1.2);
      if (!mudo) pinta(T, modo === 'una' ? 1 : suave(frac), velo);
      {
        const y = performance.now();
        pul.ya = y;
        if (y - pul.t > 400) {
          pul.v = pul.t ? ((ops - pul.o) / (y - pul.t)) * 1e3 : 0;
          pul.t = y;
          pul.o = ops;
        }
      }
      cron += dt;
      if (cron > 0.12) {
        cron = 0;
        contar();
        for (const e of nv)
          e.textContent = vivas.toLocaleString('es-ES', { useGrouping: 'always' });
        if (!$('dentro').hidden) {
          $('d-vivas').textContent = vivas.toLocaleString('es-ES', { useGrouping: 'always' });
          $('d-pasos').textContent = pasos.toLocaleString('es-ES', { useGrouping: 'always' });
          $('d-ops').textContent =
            ops > 1e9
              ? (ops / 1e9).toLocaleString('es-ES', { maximumFractionDigits: 1 }) + ' mil millones'
              : Math.round(ops / 1e6).toLocaleString('es-ES', { useGrouping: 'always' }) +
                ' millones';
        }
        sonar.vida(vivas);
      }
    };
    const toca = (a) => {
      if (!mapa) return true;
      for (let y = -3; y <= 3; y += 1)
        for (let x = -3; x <= 3; x += 1) {
          const i = Math.round(a[0] + x),
            j = Math.round(a[1] + y);
          if (i >= 0 && j >= 0 && i < W && j < A && mapa[(j * W + i) * 4] > 25) return true;
        }
      return false;
    };

    // ---------- ADN: cambiar un número ----------
    let antesMut = 0;
    const orig = [W1.slice(), B1.slice(), W2.slice()],
      cp = $('pesos'),
      cx = cp.getContext('2d');
    const CW = 192,
      CHh = Math.ceil(NP / CW);
    cp.width = CW;
    cp.height = CHh;
    const cual = (i) =>
        i < nW1 ? [W1, i, 0] : i < nW1 + nB ? [B1, i - nW1, 1] : [W2, i - nW1 - nB, 2],
      marcas = new Set();
    const dibujaADN = () => {
      const im = cx.createImageData(CW, CHh);
      for (let i = 0; i < NP; i++) {
        const [a, j, b] = cual(i),
          v = Math.tanh(a[j] * (b === 2 ? 14 : 3)),
          p = v > 0 ? v : -v,
          c = marcas.has(i) ? [255, 130, 80] : v > 0 ? [129, 214, 243] : [67, 90, 245];
        const k = marcas.has(i) ? 1 : 0.08 + 0.92 * p;
        im.data.set([10 + (c[0] - 10) * k, 4 + (c[1] - 4) * k, 35 + (c[2] - 35) * k, 255], i * 4);
      }
      cx.putImageData(im, 0, 0);
    };
    const muta = (i) => {
      const [a, j, b] = cual(i);
      const esc = b === 2 ? 0.16 : b === 1 ? 1.2 : 0.9;
      a[j] = a[j] > 0 ? -esc - a[j] * 2 : esc - a[j] * 2;
      marcas.add(i);
      mutados = marcas.size;
      antesMut = vivas;
      espera = 3.2;
      sube();
      despierta();
      dibujaADN();
      $('mut-t').textContent = 'Mira qué hacen las demás con eso.';
      $('n-mut').textContent = mutados;
      $('b-sanar').hidden = false;
      fase('mutante');
    };
    cp.addEventListener('click', (e) => {
      const r = cp.getBoundingClientRect(),
        i =
          Math.floor(((e.clientY - r.top) / r.height) * CHh) * CW +
          Math.floor(((e.clientX - r.left) / r.width) * CW);
      if (i >= 0 && i < NP) muta(i);
    });
    $('b-azar').addEventListener('click', () => muta((Math.random() * NP) | 0));
    $('b-sanar').addEventListener('click', () => {
      W1.set(orig[0]);
      B1.set(orig[1]);
      W2.set(orig[2]);
      marcas.clear();
      mutados = 0;
      sube();
      dibujaADN();
      $('b-sanar').hidden = true;
      escribe(palabra === DUO ? MARCA : palabra);
    });
    CALMA.cede().then(dibujaADN);
    // ---------- rebobinar el aprendizaje: la misma red en varios momentos de su entrenamiento
    // ----------
    if (typeof HITOS !== 'undefined' && HITOS.length > 1) {
      const us = RED.usadas,
        abre1 = (h) => {
          const q = new Int16Array(Uint8Array.from(atob(h.b), (c) => c.charCodeAt(0)).buffer),
            n = [nW1, nB, nW2, us.length * H],
            r = [];
          let o = 0;
          n.forEach((m, i) => {
            r.push(Float32Array.from(q.subarray(o, o + m), (x) => x * h.e[i]));
            o += m;
          });
          return r;
        };
      const cache = [],
        da = (i) => (cache[i] ??= abre1(HITOS[i])),
        ed = $('edad'),
        N = HITOS.length - 1;
      let espera1 = 0;
      const Gfin = G.slice();
      $('edad-c').hidden = false;
      ed.max = N;
      ed.value = N;
      const dice = () => {
        const x = +ed.value,
          i = Math.min(N - 1, Math.floor(x)),
          k = x - i,
          v = Math.exp(Math.log(HITOS[i].v) * (1 - k) + Math.log(HITOS[i + 1].v) * k);
        const q = v < 1000 ? Math.round(v / 10) * 10 : Math.round(v / 100) * 100,
          n = q.toLocaleString('es-ES', { useGrouping: 'always' });
        $('n-edad').textContent = n + ' vueltas';
        $('edad-t').textContent =
          x >= N
            ? `Ahora mismo: ${HITOS[N].v.toLocaleString('es-ES', { useGrouping: 'always' })} vueltas de prueba y error.`
            : `En la vuelta ${n} de ${HITOS[N].v.toLocaleString('es-ES', { useGrouping: 'always' })}.`;
      };
      // pone la red como estaba en ese momento; entre dos momentos guardados, mezcla los números de
      // ambos
      ponEdad = (x, mira = true) => {
        const i = Math.min(N - 1, Math.floor(x)),
          k = x - i,
          a = da(i),
          b = da(i + 1),
          mz = (d, p, q) => {
            for (let j = 0; j < d.length; j++) d[j] = p[j] * (1 - k) + q[j] * k;
          };
        if (x >= N) {
          W1.set(orig[0]);
          B1.set(orig[1]);
          W2.set(orig[2]);
          G.set(Gfin);
        } else {
          mz(W1, a[0], b[0]);
          mz(B1, a[1], b[1]);
          mz(W2, a[2], b[2]);
          us.forEach((l, z) => {
            for (let j = 0; j < H; j++)
              G[l * H + j] = a[3][z * H + j] * (1 - k) + b[3][z * H + j] * k;
          });
        }
        sube();
        ed.value = x;
        if (mira) dibujaADN();
        dice();
      };
      ponEdad.N = N;
      ed.addEventListener('input', () => {
        marcas.clear();
        mutados = 0;
        leccion = null;
        ponEdad(+ed.value);
        clearTimeout(espera1);
        espera1 = setTimeout(
          () =>
            escribe(
              palabra === VERSO ||
                palabra === DUO ||
                palabra === MARCA ||
                palabra === NOMBRE ||
                palabra === VIEJO
                ? +ed.value >= N
                  ? MARCA
                  : VIEJO
                : palabra,
              +ed.value < N,
            ),
          220,
        );
      });
      $('b-sanar').addEventListener('click', () => {
        ed.value = N;
        G.set(Gfin);
        sube();
        dice();
      });
      dice();
    }

    // ---------- quitar la ingeniería: la misma red, el mismo tiempo de entrenamiento, pero sin
    // romperla nunca ----------
    const ponSin = (si) => {
      if (typeof SIN_AVERIAS === 'undefined' || si === sinEs) return;
      sinEs = si;
      const us = RED.usadas;
      if (leccion) {
        leccion = null;
        ponEdad?.(ponEdad.N);
      }
      if (si) {
        const q = new Int16Array(
          Uint8Array.from(atob(SIN_AVERIAS.b), (c) => c.charCodeAt(0)).buffer,
        );
        let o = 0;
        [W1, B1, W2].forEach((d, i) => {
          for (let j = 0; j < d.length; j++) d[j] = q[o + j] * SIN_AVERIAS.e[i];
          o += d.length;
        });
        Gcon ??= G.slice();
        us.forEach((l, z) => {
          for (let j = 0; j < H; j++) G[l * H + j] = q[o + z * H + j] * SIN_AVERIAS.e[3];
        });
        if (PL?.sin) G.set(abrePl(PL.sin), (NG - 9) * H);
      } else {
        W1.set(orig[0]);
        B1.set(orig[1]);
        W2.set(orig[2]);
        if (Gcon) G.set(Gcon);
      }
      marcas.clear();
      mutados = 0;
      $('b-sanar').hidden = true;
      sube();
      dibujaADN();
      const t =
        palabra === VERSO ||
        palabra === DUO ||
        (palabra === NOMBRE && !(vertical && raiz.classList.contains('r-vivo')))
          ? MARCA
          : palabra;
      escribe(t);
      vuelve = !si;
      fase('');
    };
    // ---------- sonido (solo si se pide) ----------
    const sonar = {
      ctx: null,
      on: false,
      ant: 0,
      vida(v) {
        const d = v - this.ant;
        this.ant = v;
        if (!this.on || Math.abs(d) < 6) return;
        const n = Math.min(4, (1 + Math.abs(d) / 70) | 0);
        for (let i = 0; i < n; i++)
          this.nota(
            [220, 277.2, 329.6, 415.3, 440, 554.4, 659.3, 830.6][(Math.random() * 8) | 0] *
              (d > 0 ? 1 : 0.5),
            0.05 * Math.random() + i * 0.03,
            0.022 + 0.02 * Math.random(),
            0.5,
          );
      },
      nota(f, en, g, dur) {
        const c = this.ctx,
          o = c.createOscillator(),
          v = c.createGain(),
          p = c.createStereoPanner(),
          t = c.currentTime + en;
        o.type = 'sine';
        o.frequency.value = f * (1 + (Math.random() - 0.5) * 0.004);
        p.pan.value = Math.random() * 1.4 - 0.7;
        v.gain.setValueAtTime(0, t);
        v.gain.linearRampToValueAtTime(g, t + 0.008);
        v.gain.exponentialRampToValueAtTime(1e-4, t + dur);
        o.connect(v).connect(p).connect(this.sal);
        o.start(t);
        o.stop(t + dur + 0.05);
      },
      // aire que pasa: ruido filtrado que sube y baja
      aire(dur = 2.6, g = 0.16) {
        if (!this.on) return;
        const c = this.ctx,
          t = c.currentTime,
          n = (c.sampleRate * dur) | 0,
          b = c.createBuffer(1, n, c.sampleRate),
          d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        const s = c.createBufferSource(),
          f = c.createBiquadFilter(),
          v = c.createGain();
        s.buffer = b;
        f.type = 'bandpass';
        f.Q.value = 1.1;
        f.frequency.setValueAtTime(180, t);
        f.frequency.exponentialRampToValueAtTime(1500, t + dur * 0.5);
        f.frequency.exponentialRampToValueAtTime(240, t + dur);
        v.gain.setValueAtTime(0, t);
        v.gain.linearRampToValueAtTime(g, t + dur * 0.45);
        v.gain.linearRampToValueAtTime(0, t + dur);
        s.connect(f).connect(v).connect(this.sal);
        s.start();
      },
      acorde(notas, g = 0.05, dur = 5) {
        if (!this.on) return;
        notas.forEach((f, i) => this.larga(f, i * 0.14, g, dur));
      },
      larga(f, en, g, dur) {
        const c = this.ctx,
          o = c.createOscillator(),
          o2 = c.createOscillator(),
          v = c.createGain(),
          t = c.currentTime + en;
        o.type = 'sine';
        o2.type = 'triangle';
        o.frequency.value = f;
        o2.frequency.value = f * 2.003;
        const w = c.createGain();
        w.gain.value = 0.12;
        v.gain.setValueAtTime(0, t);
        v.gain.linearRampToValueAtTime(g, t + dur * 0.3);
        v.gain.exponentialRampToValueAtTime(1e-4, t + dur);
        o.connect(v);
        o2.connect(w).connect(v);
        v.connect(this.sal);
        o.start(t);
        o2.start(t);
        o.stop(t + dur + 0.1);
        o2.stop(t + dur + 0.1);
      },
      herida() {
        if (!this.on) return;
        this.nota(55, 0, 0.35, 0.9);
        this.nota(82.4, 0.02, 0.16, 0.6);
      },
      pon() {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        if (!this.ctx) {
          const c = (this.ctx = new C()),
            d = c.createDelay(1),
            r = c.createGain(),
            m = (this.sal = c.createGain());
          d.delayTime.value = 0.27;
          r.gain.value = 0.42;
          m.connect(c.destination);
          m.connect(d);
          d.connect(r).connect(d);
          r.connect(c.destination);
          for (const [f, g] of [
            [55, 0.05],
            [110.3, 0.022],
            [164.8, 0.012],
          ]) {
            const o = c.createOscillator(),
              v = c.createGain();
            o.frequency.value = f;
            v.gain.value = 0;
            v.gain.linearRampToValueAtTime(g, c.currentTime + 3);
            o.connect(v).connect(m);
            o.start();
          }
        }
        this.on = !this.on;
        this.on ? this.ctx.resume() : this.ctx.suspend();
        $('b-sonido').setAttribute('aria-pressed', this.on);
      },
    };

    // ---------- controles ----------
    // acercarse: rueda en el ordenador, dos dedos en el móvil. El punto bajo el cursor se queda
    // quieto.
    const acerca = (k, cx, cy) => {
      if (modo !== 'vivo' || VIDA.turno) return;
      const m = aMundo(cx, cy),
        v = lupa.a;
      lupa.a = Math.min(22 * Math.max(1, W / 212), Math.max(1, v * k));
      if (lupa.a <= 1.001) {
        lupa.a = 1;
        return;
      }
      const z = libre(),
        L = lejos(z),
        b = [
          ((z.dx * L * FOV * RW) / RH) * 0.5,
          z.dy ? -z.dy * L * FOV * 0.5 : -alturaTexto() * L * FOV,
        ],
        q0 = 1 / v,
        q1 = 1 / lupa.a,
        c = [b[0] * q0 + lupa.x * (1 - q0), b[1] * q0 + lupa.y * (1 - q0)],
        n = [m[0] - ((m[0] - c[0]) * v) / lupa.a, m[1] - ((m[1] - c[1]) * v) / lupa.a];
      lupa.x = Math.max(-W / 2, Math.min(W / 2, (n[0] - b[0] * q1) / (1 - q1)));
      lupa.y = Math.max(-A / 2, Math.min(A / 2, (n[1] - b[1] * q1) / (1 - q1)));
    };
    cv.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        acerca(
          Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 18 : 1))) * 0.0035),
          e.clientX,
          e.clientY,
        );
      },
      { passive: false },
    );
    const dedos = new Map();
    let pinza = 0;
    const mide = () => {
      const [a, b] = [...dedos.values()];
      return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    };
    cv.addEventListener('pointerdown', (e) => {
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      if (dedos.size === 2) {
        raton.act = raton.toque = false;
        pinza = mide()[0];
      }
    });
    addEventListener('pointermove', (e) => {
      if (!dedos.has(e.pointerId)) return;
      dedos.set(e.pointerId, [e.clientX, e.clientY]);
      if (dedos.size === 2) {
        const [d, x, y] = mide();
        if (pinza) acerca(d / pinza, x, y);
        pinza = d;
      }
    });
    for (const k of ['pointerup', 'pointercancel'])
      addEventListener(k, (e) => {
        dedos.delete(e.pointerId);
        if (dedos.size < 2) pinza = 0;
      });
    const mueve = (e) => {
      raton.hay = true;
      raton.cx = e.clientX;
      raton.cy = e.clientY;
      raton.x = (e.clientX / innerWidth) * 2 - 1;
      raton.y = (e.clientY / innerHeight) * 2 - 1;
    };
    cv.addEventListener('pointerdown', (e) => {
      if (VIDA.turno) return;
      mueve(e);
      if (dedos.size > 1) return;
      raton.act = raton.toque = true;
      raton.ax = raton.ay = undefined;
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {}
    });
    addEventListener('pointermove', mueve);
    // el aro que sigue al puntero, con inercia, del tamaño de lo que arranca
    const mano = $('mano'),
      am = { x: 0, y: 0, e: 1 };
    cv.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse' && (e.clientX || e.clientY)) {
        am.x = e.clientX;
        am.y = e.clientY;
        mano.classList.add('ve');
      }
    });
    cv.addEventListener('pointerleave', () => mano.classList.remove('ve'));
    const aro = (dt) => {
      if (!raton.hay) return;
      const k = 1 - Math.exp(-dt * 22),
        vx = raton.cx - am.x,
        vy = raton.cy - am.y;
      am.x += vx * k;
      am.y += vy * k;
      am.e += ((raton.act ? 0.72 : 1) - am.e) * (1 - Math.exp(-dt * 14));
      const v = Math.min(0.45, Math.hypot(vx, vy) / 190),
        g = Math.atan2(vy, vx);
      mano.style.transform = `translate(${am.x}px,${am.y}px) rotate(${g}rad) scale(${am.e * (1 + v)},${am.e * (1 - v * 0.6)}) rotate(${-g}rad)`;
      mano.classList.toggle('pulsa', raton.act);
    };
    for (const k of ['pointerup', 'pointercancel', 'blur'])
      addEventListener(k, (e) => {
        raton.act = false;
        if (e.pointerType === 'touch') raton.hay = false;
      });
    $('f').addEventListener('submit', (e) => {
      e.preventDefault();
      escribe($('palabra').value);
      $('palabra').blur();
    });
    $('b-sonido').addEventListener('click', () => sonar.pon());
    const abre = (v) => {
      $('dentro').hidden = !v;
      raiz.classList.toggle('con-panel', v);
      $('b-dentro').setAttribute('aria-expanded', v);
      v ? $('b-cerrar').focus() : $('b-dentro').focus();
    };
    $('b-dentro').addEventListener('click', () => abre($('dentro').hidden));
    $('b-cerrar').addEventListener('click', () => abre(false));
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !$('dentro').hidden) abre(false);
    });
    let tr = 0;
    addEventListener('resize', () => {
      clearTimeout(tr);
      tr = setTimeout(() => {
        const v = vertical;
        medidas();
        if (innerWidth / innerHeight < 0.8 !== v && !document.activeElement?.matches?.('input')) {
          vertical = !v;
          talla = 0;
          paso = 0;
          corte = -2;
          cola = null;
          modo = 'vivo';
          ultima = cultiva(3);
        }
      }, 120);
    });
    cv.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (navigator.onLine) location.reload();
      else addEventListener('online', () => location.reload(), { once: true });
    });

    // ---------- lo que usa el director (obra.js) ----------
    // en el final, la misma red vuelve a cultivar el símbolo en una rejilla pequeña; la textura
    // dice dónde hay ya una célula viva, sin parpadeos
    const pTejido =
      PL &&
      prog(
        PLENO,
        'uniform sampler2D x0,a;uniform float k;out vec4 o;void main(){ivec2 c=ivec2(gl_FragCoord.xy);float v=0.;for(int j=-1;j<2;j++)for(int i=-1;i<2;i++)v=max(v,smoothstep(.3,.7,texelFetch(x0,clamp(c+ivec2(i,j),ivec2(0),textureSize(x0,0)-1),0).r));o=vec4(mix(texelFetch(a,c,0).r,v,k));}',
      );
    const simbolo = PL
      ? {
          n: PL.n,
          o: PL.o,
          t: null,
          resto: 0,
          telas() {
            this.t ??= [0, 1].map(() => {
              const t = tex(PL.n, PL.n, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null, gl.LINEAR);
              return { t, f: fbo(t) };
            });
          },
          abre() {
            if (sinEs) {
              sinEs = false;
              W1.set(orig[0]);
              B1.set(orig[1]);
              W2.set(orig[2]);
              if (Gcon) G.set(Gcon);
              sube();
            }
            leccion = cola = null;
            dims = [PL.n, PL.n];
            rejilla();
            const d = new Uint8Array(W * A * 4);
            semillas = [];
            ponPlacas(d, 0, 0, 0, W, A, 0, 2, 1.5);
            if (tGen) gl.deleteTexture(tGen);
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
            tGen = tex(W, A, gl.RGBA8UI, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, d);
            nacen();
            corte = -2;
            paso = 0;
            this.resto = 0;
            this.telas();
            for (const x of this.t) {
              gl.bindFramebuffer(gl.FRAMEBUFFER, x.f);
              gl.viewport(0, 0, W, A);
              gl.clearColor(0, 0, 0, 0);
              gl.clear(gl.COLOR_BUFFER_BIT);
            }
          },
          anda(dt) {
            this.resto += dt * (paso < 12 ? 6 : paso < 90 ? 17 : 10);
            let n = 0;
            while (this.resto >= 1) {
              this.resto--;
              if (n++ < 3) unPaso();
            }
            gl.disable(gl.BLEND);
            gl.viewport(0, 0, W, A);
            gl.useProgram(pTejido.p);
            liga(pTejido, 'x0', 0, est[ib].t[0]);
            liga(pTejido, 'a', 1, this.t[0].t);
            gl.uniform1f(pTejido.u.k, 1 - Math.exp(-dt * 3.2));
            this.pon();
            this.t.reverse();
          },
          pon() {
            gl.bindFramebuffer(gl.FRAMEBUFFER, this.t[1].f);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          },
          hiere: (x0, y0, x1, y1) => hiere(x0, y0, x1, y1, 3.4, 0),
          get vivo() {
            return this.t[0].t;
          },
          get paso() {
            return paso;
          },
        }
      : null;
    // en el final también, la red escribe «ercel» al lado de sus números. Apagar uno es ponerlo a
    // cero de verdad: lo nota la siguiente cuenta de cada célula
    const Gor = G.slice(),
      pMez = prog(
        PLENO,
        'uniform sampler2D x0,a;uniform float k;out vec4 o;void main(){ivec2 c=ivec2(gl_FragCoord.xy);o=mix(texelFetch(a,c,0),clamp(texelFetch(x0,c,0),-4.,4.),k);}',
      );
    const filaG = (RED.usadas || [...Array(29).keys()]).concat(
      PL ? [...Array(9).keys()].map((i) => NG - 9 + i) : [],
    );
    const SANA = ((h) => {
      const v = new Uint8Array(h.length * 4);
      for (let i = 0; i < v.length; i++) v[i] = (parseInt(h[i >> 2], 16) >> (3 - (i % 4))) & 1;
      return v;
    })(
      '000000000000000000000300000000000000000000001e0000000000000000000000780000000000000000000003e0000000000000000000000780000000000000000000001f0000000000000000000000f80000000000000000000003e0000000000000000000000f80000000000000000000003e0000000000000000000000f80000000000000000000003e0000000000000000000000f80007f0039fe00fc001fe03e000fff01fffc1ffe03ffe0f8007fff07fffcfffd1fff83e003fffc1fffeffffcffff0f801ffff87fff7ffff7fffe3e007f07e1fc39ff7f9fc1f8f803f00fc7f00fe01cfc03f3f00fc01f1f803f0003f007dfc07fa07c7c00f8000fe01f3e01fffff1f807e0007ffffcf803ffffc7c01f8000fffff3e00fffff1f007f0003ffffef803ffffc7c01fc000fffff3e00fd8001f803f00d3e2000fc03f00007e00fc03cfc0003e007c0081f803f00f9f0030f801fc3f87e007f07f7f1ff3e003fffe9f801ffffcffffef8007fffa7e003ffff1ffffbe000fffe9f8007fffc3fffcf8001fff27c0007ffe07ffd3e0001fc00f00007fc007f80f80000000700000000000001c00000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000',
    );
    const mini = ROT
      ? {
          resto: 0,
          sabe: false,
          vez: 0,
          queda() {
            const c = cuenta,
              ha = c.s,
              m = this.m;
            contar();
            if (!ha && c.s) this.m = [this.vez, paso, this.n];
            if (
              !ha ||
              c.s ||
              !m ||
              m[0] !== this.vez ||
              m[2] !== this.n ||
              !mapa ||
              mapa.length !== SANA.length * 4
            )
              return null;
            let n = 0,
              u = 0;
            for (let i = 0; i < SANA.length; i++) {
              const v = mapa[i * 4] > 25;
              if (v && SANA[i]) n++;
              if (v || SANA[i]) u++;
            }
            const q = n / u;
            if (q > 0.8 || m[1] > 96) this.sabe = true;
            return this.sabe ? q : null;
          },
          t: null,
          n: 0,
          siembra() {
            const d = new Uint8Array(W * A * 4);
            semillas = [];
            letras1 = [];
            dos = 0;
            ponRotulo(d, 0, 0, 0, 2, 2);
            if (tGen) gl.deleteTexture(tGen);
            gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
            tGen = tex(W, A, gl.RGBA8UI, gl.RGBA_INTEGER, gl.UNSIGNED_BYTE, d);
            nacen();
            corte = -2;
            paso = 0;
            this.resto = 0;
            this.sabe = false;
            this.pura = !this.n;
            this.vez++;
            for (const e of est) {
              gl.bindFramebuffer(gl.FRAMEBUFFER, e.f);
              gl.viewport(0, 0, W, A);
              gl.clearColor(0, 0, 0, 0);
              gl.clear(gl.COLOR_BUFFER_BIT);
            }
          },
          abre() {
            sinEs = false;
            leccion = cola = null;
            this.devuelve();
            dims = [ROT.w, ROT.h];
            rejilla();
            if (this.t)
              for (const x of this.t) {
                gl.deleteTexture(x.t);
                gl.deleteFramebuffer(x.f);
              }
            this.t = [0, 1].map(() => {
              const t = tex(W, A, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT);
              const f = fbo(t);
              gl.viewport(0, 0, W, A);
              gl.clearColor(0, 0, 0, 0);
              gl.clear(gl.COLOR_BUFFER_BIT);
              return { t, f };
            });
            if (this.s) {
              gl.deleteTexture(this.s.t);
              gl.deleteFramebuffer(this.s.f);
              this.s = null;
            }
            // la palabra entera, para dibujar su contorno: al principio, la guardada para medir; en
            // cuanto crece una con todos los números, esa
            {
              const d = new Float32Array(W * A * 4);
              for (let i = 0; i < W * A; i++)
                d[i * 4] = [0, 1, -1, W, -W].every((k) => SANA[i + k]) ? 1 : 0;
              const t = tex(W, A, gl.RGBA16F, gl.RGBA, gl.FLOAT, d);
              this.s = { t, f: fbo(t) };
            }
            this.hay = false;
            this.siembra();
          },
          anda(dt) {
            this.resto += dt * (paso < 70 || this.n ? 32 : 16);
            let n = 0;
            while (this.resto >= 1) {
              this.resto--;
              if (n++ < 4) unPaso();
            }
            gl.disable(gl.BLEND);
            gl.viewport(0, 0, W, A);
            gl.useProgram(pMez.p);
            liga(pMez, 'x0', 0, est[ib].t[0]);
            liga(pMez, 'a', 1, this.t[0].t);
            gl.uniform1f(pMez.u.k, 1 - Math.exp(-dt * 22));
            gl.bindFramebuffer(gl.FRAMEBUFFER, this.t[1].f);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            this.t.reverse();
            if (!this.hay && this.pura && !this.n && paso >= 88) this.foto();
          },
          foto() {
            this.hay = true;
            const g = this.s;
            gl.disable(gl.BLEND);
            gl.viewport(0, 0, W, A);
            gl.useProgram(pMez.p);
            liga(pMez, 'x0', 0, this.t[0].t);
            liga(pMez, 'a', 1, this.t[0].t);
            gl.uniform1f(pMez.u.k, 1);
            gl.bindFramebuffer(gl.FRAMEBUFFER, g.f);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
          },
          apaga(l) {
            if (this.pura && !this.n && paso >= 88 && this.t) this.foto();
            this.pura = false;
            for (const i of l) {
              if (i < NP) {
                const [a, j] = cual(i);
                a[j] = 0;
              } else G[filaG[((i - NP) / H) | 0] * H + ((i - NP) % H)] = 0;
            }
            this.n += l.length;
            sube();
            despierta();
          },
          devuelve() {
            this.n = 0;
            W1.set(orig[0]);
            B1.set(orig[1]);
            W2.set(orig[2]);
            G.set(Gor);
            sube();
          },
          get tela() {
            return this.t?.[0].t;
          },
          get entera() {
            return this.hay ? this.s?.t : null;
          },
          get paso() {
            return paso;
          },
        }
      : null;
    const entrega = () => {
      const l = [];
      if (mapa)
        for (let y = 0; y < A; y++)
          for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 4;
            if (mapa[i] > 90) l.push([x, y, mapa[i + 2] / 255 / 0.7]);
          }
      const pasoL = Math.max(1, l.length / 6000),
        n = Math.floor(l.length / pasoL),
        xyr = new Float32Array(n * 3),
        tono = new Float32Array(n),
        c = camara(),
        g = c.g;
      for (let k = 0; k < n; k++) {
        const [x, y, h] = l[Math.floor(k * pasoL)],
          d = [x + 0.5 - W / 2 - c.ojo[0], A / 2 - y - 0.5 - c.ojo[1], 1.7 - c.ojo[2]],
          q = [0, 1, 2].map((i) => g[i * 3] * d[0] + g[i * 3 + 1] * d[1] + g[i * 3 + 2] * d[2]);
        xyr[k * 3] = (((q[0] * c.foco[0]) / -q[2] + 1) / 2) * innerWidth;
        xyr[k * 3 + 1] = ((1 - (q[1] * c.foco[1]) / -q[2]) / 2) * innerHeight;
        xyr[k * 3 + 2] = ((0.66 * c.foco[1]) / -q[2]) * innerHeight * 0.5;
        tono[k] = h;
      }
      return { n, xyr, tono };
    };
    // cada frase entra palabra a palabra
    const palabras = (e) => {
      let i = 0;
      const v = (n) => {
        for (const h of [...n.childNodes]) {
          if (h.nodeType === 3) {
            const f = document.createDocumentFragment();
            for (const t of h.textContent.split(/(\s+)/)) {
              if (!t.trim()) {
                f.append(t);
                continue;
              }
              const a = document.createElement('span'),
                b = document.createElement('span');
              a.className = 'pal';
              b.textContent = t;
              b.style.setProperty('--i', i++);
              a.append(b);
              f.append(a);
            }
            h.replaceWith(f);
          } else if (h.nodeType === 1 && h.tagName !== 'BR') {
            if (h.id || h.className) {
              const a = document.createElement('span');
              a.className = 'pal';
              h.replaceWith(a);
              h.style.setProperty('--i', i++);
              h.classList.add('ent');
              a.append(h);
            } else v(h);
          }
        }
      };
      v(e);
    };
    document.querySelectorAll('#voz p').forEach(palabras);
    window.VIDA = {
      soloLetras() {
        if (ROT && dims && dims[0] === ROT.w && dims[1] === ROT.h && !leccion) {
          mini?.devuelve();
          siembraOtra(vertical ? NOMBRE : MARCA, 'nombre');
        } else if (
          ((vertical && (palabra === MARCA || palabra === VERSO)) || palabra === DUO) &&
          !leccion
        )
          siembraOtra(NOMBRE, 'nombre');
      },
      conMarca() {
        const m = ROT && dims && dims[0] === ROT.w && dims[1] === ROT.h;
        if ((palabra === NOMBRE || palabra === DUO || m) && !leccion) {
          if (m) mini?.devuelve();
          siembraOtra(MARCA, 'nombre');
        }
      },
      vueltasIguales: () =>
        (sinEs || vuelve) && !cola && modo === 'vivo' && palabra !== VERSO ? paso : 0,
      codigo: () => [
        {
          titulo: 'Lo que hace cada célula en cada paso',
          fichero: 'web/vida.js',
          texto:
            CELULA +
            '\n\n// ---- y su reloj, aparte: esta regla la escribimos nosotros, no la ha aprendido la red\n' +
            RELOJ,
          mando: {
            busca: '.10',
            min: 0,
            max: 0.6,
            paso: 0.02,
            valor: umbral,
            pon: ponUmbral,
            siembra: () => escribe(palabra === VERSO || palabra === DUO ? MARCA : palabra),
          },
        },
      ],
      sin: ponSin,
      quitado: () => sinEs,
      haySin: () => typeof SIN_AVERIAS !== 'undefined',
      pulso: () => ({ ops: performance.now() - pul.ya < 700 ? pul.v : 0, hilos: 1 }),
      aprende,
      sabe: () => visto,
      aprendiendo: () => !!leccion,
      sonar: { aire: (...a) => sonar.aire(...a), acorde: (...a) => sonar.acorde(...a) },
      palabras,
      zoom: () => lupa.a,
      verso,
      enVerso: () => palabra === VERSO || cola === VERSO,
      sigueVerso: () => modo === 'vuelo',
      creciendo: () => !!cola || paso < ultima + 50,
      resiembra: () => gasto > 0 || !!otraVez,
      duermen: () =>
        duerme && desde >= 0 && paso > desde + 2 && corte < -1 && !cola && modo !== 'una',
      reposan: () => duerme && corte < -1 && !cola && paso > brote + 80 && vecindad < vivas * 0.08,
      curando: () => herido > 0 && !sinEs,
      simbolo,
      mini,
      gl,
      prog,
      tex,
      fbo,
      liga,
      revela,
      FSCEL,
      PLENO,
      FOV,
      turno: null,
      get RW() {
        return RW;
      },
      get RH() {
        return RH;
      },
      get hdr() {
        return hdr;
      },
      get T() {
        return T;
      },
      get mudo() {
        return mudo;
      },
      entrega,
      fase,
      pesos: () => [
        {
          nombre: 'crece',
          valores: Float32Array.from([
            ...orig[0],
            ...orig[1],
            ...orig[2],
            ...(RED.usadas || [...Array(29).keys()])
              .concat(PL ? [...Array(9).keys()].map((i) => NG - 9 + i) : [])
              .flatMap((l) => [...G.subarray(l * H, (l + 1) * H)]),
          ]),
        },
      ],
      tocado: () => herido > 0 || curado || escrito || mutados > 0,
      listo: () => modo === 'vivo',
      reinicia() {
        mini?.devuelve();
        this.callada = false;
        visto = false;
        vuelve = false;
        if (umbral !== 0.1) ponUmbral(0.1);
        if (sinEs) {
          sinEs = false;
          W1.set(orig[0]);
          B1.set(orig[1]);
          W2.set(orig[2]);
          if (Gcon) G.set(Gcon);
          sube();
          dibujaADN();
        }
        if (leccion) {
          leccion = null;
          ponEdad(ponEdad.N);
        }
        lupa.z = lupa.a = 1;
        palabra = MARCA;
        cola = null;
        herido = gasto = 0;
        recien = otraVez = null;
        curado = escrito = false;
        for (const e of est) {
          gl.bindFramebuffer(gl.FRAMEBUFFER, e.f);
          gl.clearColor(0, 0, 0, 0);
          gl.clear(gl.COLOR_BUFFER_BIT);
        }
        raiz.classList.remove('lista', 'pista');
        T = 0;
        raton.hay = false;
        raton.wx = 0;
        raton.wy = -200;
        resid = 0;
        empieza();
      },
      // por dónde pasa el corte de la película: cruza la primera pieza de lado a lado
      corteEn: (k, n = 0) => {
        const p = (l, x0, y0, x1, y1) =>
          aPantalla(l[0] + x0 + (x1 - x0) * k - W / 2, A / 2 - l[1] - y0 - (y1 - y0) * k);
        if (palabra === DUO) {
          const l = letras1[[1, 6, 4, 9][n]] || letras1[0];
          return n < 2 ? p(l, -3.5, -6, 9.5, 9) : p(l, -7, 3, 6, -7);
        }
        const l = letras1[palabra === MARCA && PL ? 5 : 4] || letras1[0] || [W / 2, A / 2];
        return p(l, -7, 2, 11, -9);
      },
      invita() {
        fase('rompe');
        muestraPista();
      },
      toca: (e) => e.target === cv,
      duo,
      enDuo: () => palabra === DUO && !cola,
      lineas: () =>
        palabra === DUO && !cola && letras1.length > 5
          ? [0, 5].map((i) => aPantalla(letras1[i][0] - W / 2 - 9, A / 2 - letras1[i][1] + 17))
          : null,
      // una mano que no es del visitante
      mano(x, y, si) {
        raton.peli = si;
        if (si) {
          if (!raton.act) {
            raton.ax = raton.ay = undefined;
          }
          raton.act = true;
          raton.cx = x;
          raton.cy = y;
        } else raton.act = false;
      },
    };

    // ---------- bucle ----------
    let ta = performance.now(),
      lentos = 0,
      muestras = 0,
      suma = 0,
      antes = 0,
      fija = false;
    const bucle = (t) => {
      const d = (t - ta) / 1000;
      ta = t;
      if (!document.hidden) {
        aro(Math.min(0.05, d));
        (VIDA.turno || cuadro)(Math.min(0.05, Math.max(0.001, d)));
        /* bajar la resolución solo si sirve: si el fotograma tarda lo mismo, se devuelve y no se toca más */ if (
          d < 0.4 &&
          !fija &&
          (!VIDA.turno || VIDA.turno.length)
        ) {
          muestras++;
          suma += d;
          if (d > 0.026) lentos++;
          if (muestras > 50) {
            const m = suma / muestras;
            if (lentos > 28) {
              if (antes && m > antes * 0.92) {
                esc /= 0.75;
                fija = true;
                medidas();
              } else if (esc > 0.45) {
                antes = m;
                esc *= 0.75;
                medidas();
              }
            }
            muestras = lentos = suma = 0;
          }
        }
      }
      requestAnimationFrame(bucle);
    };
    // en las pruebas todo está desde el principio. Fuera de ellas, la primera célula espera a que
    // la tarjeta lo tenga todo hecho, también lo que hará falta más tarde (la herida, la cuenta)
    if (Q.has('prueba')) {
      rejilla();
      medidas();
      empieza();
      window.PRUEBA = {
        cam,
        raton,
        libre,
        lupa,
        acerca,
        avanza(s, h = 1 / 30) {
          const n = Math.max(1, Math.round(s / h));
          for (let i = 0; i < n; i++) {
            mudo = i < n - 1;
            (VIDA.turno || cuadro)(h);
          }
          mudo = false;
          gl.finish();
        },
        escribe,
        muta,
        get vivas() {
          return vivas;
        },
        get paso() {
          return paso;
        },
        get modo() {
          return modo;
        },
        aPantalla,
        medidas,
        set esc(v) {
          esc = v;
          medidas();
        },
      };
    } else
      (async () => {
        await CALMA.listos(gl, [
          pPaso,
          pVida,
          pReloj,
          pFondo,
          pCel,
          pBaja,
          pSube,
          pFin,
          pCuenta,
          pResto,
          pHerida,
          pTejido,
          pMez,
        ]);
        await CALMA.cede();
        rejilla();
        await CALMA.cede();
        medidas();
        ajusta(MARCA);
        siembra(MARCA, 1, 0);
        await CALMA.calienta(
          gl,
          () => {
            unPaso();
            hiere(-9, -9, -9, -9, 1, 0);
            pinta(0, 1, 0);
            gl.useProgram(pCuenta.p);
            liga(pCuenta, 'x0', 0, est[ib].t[0]);
            liga(pCuenta, 'reloj', 6, rel[0].t);
            gl.bindFramebuffer(gl.FRAMEBUFFER, cuenta.f);
            gl.drawArrays(gl.TRIANGLES, 0, 3);
            if (simbolo) {
              simbolo.telas();
              gl.useProgram(pTejido.p);
              liga(pTejido, 'x0', 0, est[ib].t[0]);
              liga(pTejido, 'a', 1, simbolo.t[0].t);
              simbolo.pon();
            }
          },
          undefined,
          1,
        );
        pasos = ops = 0;
        empieza();
        ta = performance.now();
        requestAnimationFrame(bucle);
      })();
  }
}
