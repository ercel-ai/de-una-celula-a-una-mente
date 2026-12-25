// «Decide»: una red neuronal con tres cuerpos persigue al visitante. Lo que crece hacia arriba son
// los futuros que imagina.
// Orden del fichero: motor (corre en un Worker), utilidades, imagen, mundo, partida, texto y
// controles, lo que pide el director.
// El cerebro y la búsqueda están en decide-motor.js (WebAssembly, fuente en motor.cpp) y sus
// números en decide-pesos.js.
(() => {
  window.PIEZAS = window.PIEZAS || {};

  // ---------- motor: recibe lo que pasa y no deja de imaginar ----------
  function crearMotor(sale) {
    let G,
      responde = (d, t) => sale(G === undefined ? d : { ...d, g: G }, t);
    let m = null,
      mem,
      fotos = [],
      N = 0,
      k = 0,
      tipo = 0,
      H = [0, 0, 0],
      P = 0,
      fut = 1200,
      vivo = false,
      quieto = false,
      total = 0,
      ultimas = 0,
      suenyos = [],
      nuevos = [],
      ultimo = 0,
      cambio = false,
      temp = 0.55,
      maxS = 70,
      principal = null,
      tejido = false,
      num = 0,
      tSu = 0,
      tTo = 1,
      finales = 0,
      gasta = 0,
      rinde = 0,
      ajenas = 0;
    const vista = (T, p, n) => new T(mem.buffer, p, n);
    const pesos = (i) => {
      const f = fotos[i],
        q = Uint8Array.from(atob(f.b64), (c) => c.charCodeAt(0)),
        e = f.bits === 8 ? new Int8Array(q.buffer) : new Int16Array(q.buffer),
        d = vista(Float32Array, m.pesos(), m.npesos());
      let o = 0;
      for (const [n, s] of f.bloques) {
        for (let j = 0; j < n; j++) d[o + j] = e[o + j] * s;
        o += n;
      }
      m.cambiapesos();
    };
    // futuros por decisión; con el tiempo parado sigue sin límite. A menos futuros, menos caminos
    // largos dibujados
    const limita = () => m.futuros(quieto && fut >= 1200 ? 1e9 : fut),
      largos = () => Math.min(maxS, Math.max(2, Math.round(fut / 13)));
    const base = () => {
      m.pon(H[0], H[1], H[2], P, tipo);
      ultimas = 0;
      principal = null;
      tejido = false;
      cambio = true;
    };
    // un futuro largo sigue en pie mientras lo que ocurre coincida con lo que decía
    const poda = () => {
      suenyos = suenyos.filter((s) => {
        const i = (k - s.k) * 4;
        if (i < 0 || i / 4 > s.n) return false;
        const c = s.c;
        return (
          c[i + 3] === P &&
          (tipo === 1 || (c[i] === H[0] && c[i + 1] === H[1] && c[i + 2] === H[2]))
        );
      });
      if (!suenyos.includes(principal)) principal = null;
      tejido = false;
    };
    const suenya = (largo, t) => {
      const h0 = H.slice(),
        n = m.suenya(largo, t),
        [fin, busca] = vista(Int32Array, m.sal(), 2);
      finales++;
      return {
        id: ++num,
        k,
        tipo,
        n,
        fin,
        busca,
        h0,
        c: vista(Uint8Array, m.camino(), (n + 1) * 4).slice(),
      };
    };
    let ev0 = 0;
    const veces = () => {
      const s = m.simulaciones(),
        d = s - ultimas,
        e = m.evaluaciones() - ev0;
      ultimas = s;
      ev0 += e;
      if (d > 0) total += Math.min(d, Math.round(e));
    }; // solo cuentan los que llegan a una situación nueva
    // sin imaginar no hay futuros que contar: solo la pasada con la que decide y los turnos que
    // calcula
    const solaVe = (f) =>
      fut
        ? {}
        : { valor: f ? 0 : m.valor(), ops: m.operaciones() - ajenas, total: total + finales };
    // el sitio donde más futuros en pie acaban en caza; y de los que acaban ahí, el que dura lo que
    // la búsqueda calcula. No cambia de sitio por poco
    const donde = (s) => (s.fin ? s.c[s.n * 4 + 3] : -1),
      nota = (s) => Math.abs(s.k + s.n - k - m.valor());
    const envia = () => {
      if (!tejido) {
        tejido = true;
        m.calculacampo(0, 1);
      }
      if (!suenyos.length) suenyos.push(suenya(56, 0.3));
      const van = {};
      let sitio = -1;
      for (const s of suenyos) {
        const d = donde(s);
        if (d >= 0 && (van[d] = (van[d] || 0) + 1) > (van[sitio] || 0)) sitio = d;
      }
      if (principal && (van[donde(principal)] || 0) * 1.4 >= (van[sitio] || 0) && sitio >= 0)
        sitio = donde(principal);
      let b = null,
        q = 1e9;
      for (const s of suenyos)
        if (donde(s) === sitio) {
          const v = nota(s);
          if (v < q) {
            q = v;
            b = s;
          }
        }
      if (!principal || donde(principal) !== sitio || nota(principal) > q + 9) principal = b;
      const nt = m.calculaflujo(0.006),
        fl = vista(Uint8Array, m.tramos(), nt * 8).slice(),
        campo = vista(Float32Array, m.campo(), N).slice(),
        ch = [];
      for (const s of suenyos) if (s.fin) ch.push(s.k + s.n, s.c[s.n * 4 + 3]);
      veces();
      responde(
        {
          t: 'pensado',
          k,
          tipo,
          valor: m.valor(),
          sims: m.simulaciones(),
          total: total + finales,
          finales,
          ops: m.operaciones() - ajenas,
          ritmo: gasta > 50 ? rinde / gasta : 0,
          nt,
          fl,
          campo,
          ch,
          prof: m.profundidad(),
          largos: suenyos.length,
          principal,
          nuevos,
        },
        [fl.buffer, campo.buffer],
      );
      nuevos = [];
    };
    return {
      async recibe(d) {
        if (d.t === 'inicio') {
          const { instance } = await WebAssembly.instantiate(
            Uint8Array.from(atob(d.wasm), (c) => c.charCodeAt(0)),
          );
          m = instance.exports;
          mem = m.memory;
          fotos = d.fotos;
          m.semilla(d.semilla);
          pesos(d.edad);
          maxS = d.largos || 70;
          responde({ t: 'listo' });
          return;
        }
        if (!m) return;
        if (d.t === 'mundo') {
          G = d.g;
          if (d.fut !== undefined) fut = d.fut;
          limita();
          vista(Uint8Array, m.libre(), d.libre.length).set(d.libre);
          m.gemela(d.gemela ? 1 : 0);
          N = m.mundo(d.W, d.H);
          m.olvida();
          if (!N) {
            responde({ t: 'roto' });
            return;
          }
          H = d.h;
          P = d.p;
          k = d.k;
          tipo = d.tipo;
          if (d.meta) {
            m.pon(H[0], H[1], H[2], P, 0);
            m.calculacampo(0, 1);
            const c = vista(Float32Array, m.campo(), N);
            let b = 1e9;
            for (let i = 0; i < N; i++) {
              const v = Math.abs(c[i] - d.meta) + (d.cerca[i] ? 99 : 0);
              if (v < b) {
                b = v;
                P = i;
              }
            }
            m.olvida();
            responde({ t: 'sitio', p: P });
          }
          base();
          suenyos = [];
          nuevos = [];
          vivo = !!d.vivo;
        } else if (d.t === 'pesos') {
          pesos(d.i);
          base();
          suenyos = [];
        } else if (d.t === 'futuros') {
          veces();
          fut = d.n;
          limita();
          m.olvida();
          base();
          suenyos = [];
          nuevos = [];
        } else if (d.t === 'quieto') {
          quieto = d.v;
          limita();
        } else if (d.t === 'vivo') vivo = d.v;
        else if (d.t === 'presa') {
          veces();
          let p = d.p;
          // cuando nadie juega, la presa la lleva la misma red. Si a las cazadoras se les quita la
          // imaginación, a ella no: así huye de verdad. Lo suyo no entra en las cuentas
          const aparte = p < 0 && !fut;
          if (aparte) {
            const o = m.operaciones();
            m.futuros(300);
            m.piensa(300);
            p = m.eligepresa();
            limita();
            ajenas += m.operaciones() - o;
            ev0 = m.evaluaciones();
          } else if (p < 0) p = m.eligepresa();
          const f = m.muevepresa(p);
          P = p;
          k++;
          tipo = tipo === 0 ? 1 : 0;
          if (aparte) m.pon(H[0], H[1], H[2], P, tipo);
          ultimas = m.simulaciones();
          poda();
          cambio = true;
          responde({ t: 'presa', p, k, fin: f, ...solaVe(f) });
          if (f) vivo = false;
        } else if (d.t === 'ellas') {
          veces();
          const f = m.mueveellas(),
            s = vista(Int32Array, m.sal(), 3);
          H = [s[0], s[1], s[2]];
          tipo = 2;
          ultimas = m.simulaciones();
          poda();
          cambio = true;
          responde({ t: 'ellas', h: H.slice(), k, fin: f, ...solaVe(f) });
          if (f) vivo = false;
        }
      },
      turno(ms, ya) {
        // un rato de pensar: la mayor parte, buscar; el resto, seguir futuros hasta el final
        if (!m || !N || !vivo || !fut) return false;
        const t0 = ya();
        let hecho = false;
        do {
          hecho = false;
          const a = ya();
          {
            const n = m.simulaciones();
            if (m.cabe() && m.piensa(24) > n) {
              hecho = true;
              rinde += m.simulaciones() - n;
              gasta += ya() - a;
            }
          }
          const b = ya();
          tTo += b - a;
          if (
            (suenyos.length < largos() || (quieto && fut >= 1200)) &&
            (tSu < tTo * (quieto ? 1.2 : 0.5) || !hecho) &&
            nuevos.length < 40
          ) {
            const s = suenya(56, temp);
            suenyos.push(s);
            nuevos.push(s);
            if (suenyos.length > maxS * 2) suenyos.shift();
            tSu += ya() - b;
            hecho = true;
          }
          if (tTo > 400) {
            tTo *= 0.5;
            tSu *= 0.5;
          }
        } while (hecho && ya() - t0 < ms);
        const a = ya();
        if (a - ultimo > (cambio ? 20 : 70)) {
          ultimo = a;
          cambio = false;
          envia();
        }
        return hecho;
      },
    };
  }
  // ---------- motor de los mundos grandes: seis cuerpos, hasta mil sitios
  // (entrenamiento/grande/webg.cpp) ----------
  function crearGrande(sale) {
    let m = null,
      mem,
      g = 0,
      K = 6,
      N = 0;
    const v = (T, p, n) => new T(mem.buffer, p, n),
      lee = () => {
        const s = v(Int32Array, m.sal(), K + 2);
        return { h: [...s.subarray(0, K)], p: s[K], tipo: s[K + 1] };
      },
      terreno = () => v(Uint8Array, m.terreno(), N).slice();
    return {
      async recibe(d) {
        if (d.t === 'inicio') {
          const { instance } = await WebAssembly.instantiate(
            Uint8Array.from(atob(d.wasm), (c) => c.charCodeAt(0)),
          );
          m = instance.exports;
          m.__wasm_call_ctors();
          mem = m.memory;
          const q = new Int16Array(Uint8Array.from(atob(d.b64), (c) => c.charCodeAt(0)).buffer),
            w = v(Float32Array, m.pesos(), m.npesos());
          let o = 0;
          for (const [n, s] of d.bloques) {
            for (let j = 0; j < n; j++) w[o + j] = q[o + j] * s;
            o += n;
          }
          sale({ t: 'glisto' });
          return;
        }
        if (!m) return;
        if (d.t === 'mundo') {
          g = d.g;
          K = d.K;
          v(Uint8Array, m.libre(), d.libre.length).set(d.libre);
          N = m.mundo(d.W, d.H, K, d.vel);
          if (!N) return;
          m.salida(d.semilla);
          m.pon(0);
          sale({ t: 'gsale', g, ...lee(), te: terreno() });
        }
        // un mundo nuevo, sorteado como los del examen
        else if (d.t === 'sortea') {
          g = d.g;
          K = d.K;
          N = m.inventa(d.semilla, d.W, d.H, K, d.vel);
          m.salida(d.semilla);
          m.pon(0);
          sale({
            t: 'gsale',
            g,
            libre: v(Uint8Array, m.libre(), d.W * d.H).slice(),
            ...lee(),
            te: terreno(),
          });
        }
        // una jugada: la luz, un paso; ellas, uno cada tres. Las dos partes imaginan con la misma
        // red, salvo que a ellas las mueva la regla escrita a mano
        else if (d.t === 'paso' && d.g === g) {
          const ella = lee().tipo === 1,
            mano = ella && d.regla;
          if (!mano) m.empieza();
          const sims = mano ? 0 : m.piensa(ella ? d.f : d.q),
            valor = mano ? 0 : m.valor(),
            n = ella && sims ? m.calculaflujo(0.002) : 0,
            fl = n ? v(Uint8Array, m.tramos(), n * 12).slice() : null,
            fin = mano ? m.regla(0.6, 256) : ella ? m.mueveellas() : m.muevepresa(-1);
          sale(
            {
              t: 'gpaso',
              g,
              ella,
              sims,
              valor,
              n,
              fl,
              fin,
              ops: m.operaciones(),
              ...lee(),
              te: terreno(),
            },
            fl ? [fl.buffer] : [],
          );
        }
      },
    };
  }
  const TRABAJOG = `const m=(${crearGrande.toString()})((d,t)=>postMessage(d,t||[]));onmessage=e=>m.recibe(e.data).catch(()=>postMessage({t:'groto'}))`;
  const INICIOG = () => ({
    t: 'inicio',
    wasm: DECIDE_GRANDE.wasm,
    b64: DECIDE_GRANDE.b64,
    bloques: DECIDE_GRANDE.bloques,
  });
  // una partida entera en el aparato de quien mira, con el mismo motor del examen: sortea el mundo
  // y la salida y la juega paso a paso, dos minutos como mucho
  function partidaGrande(semilla, regla, avisa) {
    let w = null,
      ids = [],
      n = 0;
    const corta = () => {
        w?.terminate();
        w = null;
      },
      falla = () => {
        if (w) {
          corta();
          avisa({ t: 'falla' });
        }
      },
      paso = () => w?.postMessage({ t: 'paso', g: 1, f: 1200, q: 400, regla }),
      cel = (d) => [...d.h, d.p].map((i) => ids[i]),
      u = URL.createObjectURL(new Blob([TRABAJOG], { type: 'text/javascript' }));
    try {
      w = new Worker(u);
      w.onerror = falla;
      w.onmessage = ({ data: d }) => {
        if (!w) return;
        if (d.t === 'glisto')
          w.postMessage({ t: 'sortea', g: 1, semilla, W: 30, H: 18, K: 6, vel: 3 });
        else if (d.t === 'groto') falla();
        else if (d.t === 'gsale') {
          d.libre.forEach((l, i) => {
            if (l) ids.push(i);
          });
          avisa({ t: 'sale', libre: d.libre, e: cel(d) });
          paso();
        } else if (d.t === 'gpaso') {
          if (!d.ella) n++;
          const fin = !!d.fin || n >= 600;
          avisa({ t: 'paso', e: cel(d), caza: !!d.fin, fin });
          if (fin) corta();
          else paso();
        }
      };
      w.postMessage(INICIOG());
    } catch {
      w ??= { terminate() {} };
      setTimeout(falla);
    }
    URL.revokeObjectURL(u);
    return { corta };
  }
  const TRABAJO = `
const motor=(${crearMotor.toString()})((d,t)=>postMessage(d,t||[]));const can=new MessageChannel();let en=false;const ya=()=>performance.now();
const sigue=()=>{if(!en){en=true;can.port2.postMessage(0)}};can.port1.onmessage=()=>{en=false;if(motor.turno(7,ya))sigue();else setTimeout(sigue,30)};
onmessage=async e=>{try{await motor.recibe(e.data)}catch(x){postMessage({t:'roto',e:String(x)})}sigue()};`;

  // ---------- aspecto común de las células (comun/celula.glsl.js) ----------
  const CELULA = `

    float ce_h(vec2 p) {
      return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
    }
    float ce_r(vec2 p) {
      vec2 i = floor(p), f = fract(p);
      f = f * f * (3. - 2. * f);
      return mix(mix(ce_h(i), ce_h(i + vec2(1, 0)), f.x),
                 mix(ce_h(i + vec2(0, 1)), ce_h(i + 1.), f.x), f.y);
    }
    float ce_f(vec2 p) {
      float s = 0., a = .5;
      for (int i = 0; i < 4; i++) {
        s += a * ce_r(p);
        p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.1;
        a *= .5;
      }
      return s;
    }
    vec4 celula(vec2 uv, float px, float sem, float hu, float act, vec4 rasgo, float t) {
      float d = length(uv), w = 1.6 / max(px, 1.), m = 1. - smoothstep(1. - w, 1. + w * .4, d);
      if (m <= .003) return vec4(0);
      vec3 n = vec3(uv, sqrt(max(0., 1. - d * d)));
      float gran = smoothstep(14., 90., px), ver = smoothstep(4., 14., px);
      hu = clamp(hu, 0., 1.2) + .13 * tanh(rasgo.z) + (sem - .5) * .16;
      vec3 c = mix(vec3(.030, .055, .62), vec3(.055, .24, .93), smoothstep(0., .42, hu));
      c = mix(c, vec3(.22, .67, .90), smoothstep(.36, .80, hu));
      c = mix(c, vec3(.66, .90, 1.), .8 * smoothstep(.86, 1.15, hu));
      c = mix(c, vec3(.30, .12, .95), .45 * smoothstep(.2, 1.1, tanh(rasgo.w)));
      if (gran > 0.) {
        float g = ce_f(n.xy * 2.6 / (.6 + n.z) + vec2(t * .05, sem * 30.)),
              g2 = ce_f(n.xy * 7. / (.7 + n.z) - vec2(t * .09, 0));
        c *= mix(1., .35 + 1.15 * g + .5 * g2 * g2, gran);
      }
      vec2 nu = uv - .20 * vec2(tanh(rasgo.x) + .25 * sin(t * .7 + sem * 9.),
                                tanh(rasgo.y) + .25 * cos(t * .53 + sem * 7.));
      float nd = length(nu), nuc = 1. - smoothstep(.30, .44, nd);
      vec3 L = normalize(vec3(-.45, .75, .62));
      float dif = .16 + .84 * max(0., dot(n, L)), rim = pow(1. - n.z, 2.6),
            esp = pow(max(0., dot(reflect(-L, n), vec3(0, 0, 1))), 36.);
      c = mix(c, c * .22, nuc * ver * .8);
      vec3 col = c * dif * 1.05 + vec3(.42, .80, 1.) * nuc * ver *
                                      pow(max(0., 1. - nd / .44), 2.2) * (.7 + 1.6 * gran);
      col += vec3(.16, .48, 1.) * rim * (.22 + .75 * gran) +
             vec3(.8, .94, 1.) * esp * (.28 + .5 * gran);
      float a = clamp(act, 0., 1.7);
      col = mix(col, col * vec3(.55, .35, .3), min(1., a) * .7);
      col += mix(vec3(1., .30, .10), vec3(1., .78, .55), clamp(a - .35, 0., 1.)) * a *
             (.35 + .65 * n.z) * 1.25;
      return vec4(col * m, m);
    }`;
  const PLENO =
    'void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0,1);}';
  const VCEL = `
    layout(location = 0) in vec4 a;
    layout(location = 1) in vec4 b;
    uniform vec3 ojo;
    uniform mat3 giro;
    uniform vec2 foco, desp;
    uniform float alto;
    out vec2 uv;
    flat out vec4 dat;
    flat out float px, sem;
    out vec3 mundo;
    void main() {
      uv = vec2(gl_VertexID & 1, gl_VertexID >> 1) * 2. - 1.;
      vec3 p = a.xyz;
      float r = a.w;
      dat = b;
      sem = fract(b.w);
      vec3 q = transpose(giro) * (p - ojo);
      px = r * foco.y / max(-q.z, .01) * alto * .5;
      if (r <= .001 || -q.z < .3) {
        gl_Position = vec4(2, 2, 2, 1);
        return;
      }
      float ext = 1. + 2.5 / max(px, 1.);
      uv *= ext;
      vec2 v = uv * r;
      mundo = p + giro[0] * v.x + giro[1] * v.y;
      q.xy += v;
      gl_Position = vec4(q.xy * foco + desp * -q.z, -q.z * .001, -q.z);
    }`;
  // dat: tono, actividad (brasa), luz, semilla
  const FCEL = `
    in vec2 uv;
    flat in vec4 dat;
    flat in float px, sem;
    in vec3 mundo;
    uniform float t;
    uniform mat3 giro;
    uniform vec3 brasa;
    uniform vec3 ellas[6];
    uniform float fb;
    out vec4 o;
    ${CELULA}
    void main() {
      vec4 ra = vec4(sin(sem * 91.), cos(sem * 57.), sin(sem * 33.), sin(sem * 71.) * .8) * .9;
      vec4 c = celula(uv, px, sem, dat.x, dat.y, ra, t);
      if (c.a <= .003) discard;
      float l = dat.z;
      vec3 col = c.rgb * l * mix(vec3(1.), vec3(1.08, .50, .24), smoothstep(.15, .6, dat.y));
      float d2 = dot(uv, uv);
      vec3 n = giro * vec3(uv, sqrt(max(0., 1. - min(1., d2))));
      if (dat.y < .8) {
        vec3 q = brasa - mundo;
        float k = dot(q, q);
        col += vec3(1., .42, .16) * max(0., dot(n, normalize(q))) * fb * 2.1 / (1.1 + k * k * .55) *
               c.a;
        for (int i = 0; i < 6; i++) {
          q = ellas[i] - mundo;
          k = dot(q, q);
          col +=
              vec3(.25, .62, .95) * max(0., dot(n, normalize(q))) * 1.15 / (1. + k * k * .6) * c.a;
        }
      }
      o = vec4(col, c.a * min(1., .35 + l));
    }`;
  // hilo de luz entre dos momentos
  const VHILO = `
    layout(location = 0) in vec4 a;
    layout(location = 1) in vec4 b;
    layout(location = 2) in vec4 c;
    uniform vec3 ojo;
    uniform mat3 giro;
    uniform vec2 foco, desp;
    uniform float alto;
    out vec2 uv;
    flat out vec4 col;
    out float s;
    void main() {
      vec2 k = vec2(gl_VertexID & 1, (gl_VertexID >> 1) * 2 - 1);
      vec3 p = transpose(giro) * (a.xyz - ojo), q = transpose(giro) * (b.xyz - ojo);
      float asp = foco.y / foco.x;
      vec2 A = p.xy * foco / -p.z, B = q.xy * foco / -q.z, d = (B - A) * vec2(asp, 1.);
      float l = max(length(d), 1e-5);
      d /= l;
      vec3 r = mix(p, q, k.x);
      float gr = max(a.w * foco.y / -r.z, 2.6 / alto);
      vec2 n = vec2(-d.y, d.x) * k.y * gr + d * (k.x * 2. - 1.) * gr * .12;
      uv = vec2(k.x, k.y);
      s = k.x;
      col = c;
      col.a *= min(1., a.w * foco.y / -r.z / gr * 1.6);
      if (r.z > -.3) {
        gl_Position = vec4(2, 2, 2, 1);
        return;
      }
      gl_Position = vec4(mix(A, B, k.x) + desp + n / vec2(asp, 1.), 0., 1.);
    }`;
  const FHILO = `
    in vec2 uv;
    flat in vec4 col;
    in float s;
    uniform float t;
    out vec4 o;
    void main() {
      float d = abs(uv.y);
      float g = exp(-d * d * 5.) * .55 + exp(-d * d * 38.);
      o = vec4(col.rgb * g * col.a, 0.);
    }`;
  // una hebra es el camino imaginado de un cuerpo: geometría fija en tiempo absoluto; nacer, crecer
  // y morir lo hace la tarjeta
  const VHEB = `
    layout(location = 0) in vec4 a;
    layout(location = 1) in vec4 b;
    uniform sampler2D est;
    uniform vec3 ojo;
    uniform mat3 giro;
    uniform vec2 foco, desp;
    uniform float alto, ahora, T, zs, lej, vista, brillo;
    out vec4 col;
    out vec2 uv;
    out vec2 sup;
    void main() {
      vec2 k = vec2(gl_VertexID & 1, (gl_VertexID >> 1) * 2 - 1);
      uv = k;
      col = vec4(0);
      sup = vec2(0);
      int id = int(a.w);
      vec4 e = texelFetch(est, ivec2(id, 0), 0), l = texelFetch(est, ivec2(id, 1), 0);
      gl_Position = vec4(2, 2, 2, 1);
      float vida = T - e.x, tope = vida * (38. + l.z * 34.) + .4, s0 = a.z - ahora,
            s1 = b.z - ahora;
      if (e.z <= 0. || s1 < .001 || s0 > tope || b.z <= a.z) return;
      float mu = e.y > 0. ? T - e.y : 0.;
      if (mu > .7) return;
      float f = clamp(-s0 / (s1 - s0), 0., 1.), g = clamp((tope - s0) / (s1 - s0), 0., 1.);
      vec3 A = mix(a.xyz, b.xyz, f), B = mix(a.xyz, b.xyz, g);
      s0 = max(s0, 0.);
      s1 = max(B.z - ahora, s0);
      vec2 d0 = l.xy * smoothstep(0., 4., s0) +
                .07 * vec2(sin(T * .8 + s0 * .23 + l.z * 40.), cos(T * .7 + s0 * .19 + l.z * 70.)) *
                    smoothstep(0., 6., s0),
           d1 = l.xy * smoothstep(0., 4., s1) +
                .07 * vec2(sin(T * .8 + s1 * .23 + l.z * 40.), cos(T * .7 + s1 * .19 + l.z * 70.)) *
                    smoothstep(0., 6., s1);
      A.xy += d0 * (1. + mu * 5.);
      B.xy += d1 * (1. + mu * 5.);
      A.z = .35 + lej * (1. - exp(-s0 * zs / lej)) + mu * 1.2;
      B.z = .35 + lej * (1. - exp(-s1 * zs / lej)) + mu * 1.2;
      vec3 p = transpose(giro) * (A - ojo), q = transpose(giro) * (B - ojo);
      if (p.z > -.3 || q.z > -.3) return;
      float asp = foco.y / foco.x;
      vec2 P = p.xy * foco / -p.z, Q = q.xy * foco / -q.z, d = (Q - P) * vec2(asp, 1.);
      float len = max(length(d), 1e-5);
      d /= len;
      float s = mix(s0, s1, k.x);
      sup = vec2(s + ahora - b.w, s + ahora);
      float an = .055 + .03 * e.z, gr0 = an * foco.y / -mix(p.z, q.z, k.x),
            gr = max(gr0, 2.4 / alto);
      vec2 n = vec2(-d.y, d.x) * k.y * gr;
      float br = e.z * min(1., gr0 / gr * 1.5) * (.10 + .90 * smoothstep(0., 4.5, s)) *
                 exp(-s / vista) * exp(-mu * 7.) * smoothstep(0., .12, vida);
      br += e.z * .8 * exp(-(tope - s) * (tope - s) * .10) * exp(-vida * 2.);
      col = vec4(mix(vec3(.16, .55, 1.), vec3(1., .36, .13), l.w), br * brillo);
      gl_Position = vec4(mix(P, Q, k.x) + desp + n / vec2(asp, 1.), 0., 1.);
    }`;
  const FHEB = `
    in vec4 col;
    in vec2 uv;
    in vec2 sup;
    out vec4 o;
    void main() {
      float d = abs(uv.y), m = smoothstep(-.6, .6, sup.x),
            g = smoothstep(.30, .75, .5 + .5 * cos(sup.y * 6.2832));
      o = vec4(col.rgb * (exp(-d * d * 5.) * .5 + exp(-d * d * 40.)) * col.a *
                   mix(1.05, .10 + .95 * g, m),
               0.);
    }`;
  const FFONDO = `
    uniform vec2 res;
    uniform float t;
    out vec4 o;
    void main() {
      vec2 u = gl_FragCoord.xy / res * 2. - 1.;
      o = vec4(mix(vec3(.0045, .0026, .021), vec3(.0009, .0006, .006),
                   smoothstep(.1, 1.5, length(u * vec2(.8, 1.) + vec2(0, -.1)))),
               1);
    }`;
  const FBAJA = `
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
    }`;
  const FSUBE = `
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
    }`;
  const FFIN = `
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
    }`;

  // ---------- «Cómo funciona» ----------
  // medidas del examen grande (medir.cpp y datos.py): las mismas que hay en datos.js
  const MEDIDO = {
    con: 479,
    sola: 38,
    azar: 0,
    regla: 464,
    reglaseg: '17,9',
    mano: 440,
    guia: 462,
    pag: 476,
    pagsola: 41,
    otras: [473, 480, 480],
    otrassola: [38, 67, 106],
    sinterreno: [409, 415, 398],
    uno: 447,
    unoseg: '22,3',
    corta: 266,
    ciegas: 0,
    otros: 477,
    rectas: 0,
    de: 480,
    segundos: '14,4',
    minimo: '8,1',
    error: '0,8',
    siempre: '1,2',
    dos: 29,
    mundos: 30,
    sitios: 91,
    millones: 140,
  };
  const GRANDE = typeof DECIDE_GRANDE !== 'undefined' && DECIDE_GRANDE.medido;
  const DEM = (x) => x + ' de ' + MEDIDO.de,
    LISTA = (a) => a.slice(0, -1).join(', ') + ' y ' + a[a.length - 1];
  const EXAMEN = {
    filas: [
      ['Imaginando 1.200 futuros antes de cada movimiento', DEM(MEDIDO.con)],
      ['Tres repeticiones: redes entrenadas desde cero con la misma receta', LISTA(MEDIDO.otras)],
      [
        'Tres más, sin darles calculado el terreno que le queda a la presa',
        LISTA(MEDIDO.sinterreno),
      ],
      [
        'Una buena regla escrita a mano, sin red ni imaginación: cerrarle el terreno',
        DEM(MEDIDO.regla),
      ],
      ['Una regla parecida, imaginando 1.200 futuros', DEM(MEDIDO.mano)],
      ['Lo mismo, y la regla dice también qué jugadas mirar primero', DEM(MEDIDO.guia)],
      [
        'La red mirando un solo paso, con las tres a la vez: el mismo trato que la regla',
        DEM(MEDIDO.uno),
      ],
      [
        'La red sola, sin imaginar: cada cuerpo elige por su cuenta. En las tres repeticiones, ' +
          LISTA(MEDIDO.otrassola),
        DEM(MEDIDO.sola),
      ],
      [
        'Fuerza bruta: imaginar 1.200 futuros a ciegas, sin red ni regla para valorar',
        DEM(MEDIDO.ciegas ?? MEDIDO.azar),
      ],
      ['Tres que van directos a por ella', DEM(MEDIDO.rectas)],
      [
        'Lo que tarda de media. Con la regla a mano, ' +
          MEDIDO.reglaseg +
          '; la red mirando un paso, ' +
          MEDIDO.unoseg +
          '. El mínimo posible es ' +
          MEDIDO.minimo,
        MEDIDO.segundos + ' s',
      ],
      [
        'Su error al calcular cuánto quedaría si los dos jugaran perfecto. Diciendo siempre lo mismo sería de ' +
          MEDIDO.siempre,
        MEDIDO.error + ' s',
      ],
    ],
    nota:
      'Partidas ganadas a una presa que juega perfecto, con la solución exacta, en ' +
      MEDIDO.mundos +
      ' mundos nuevos de hasta 158 sitios y con un minuto de límite.' +
      (MEDIDO.otros != null
        ? ' En otros 30 mundos, después y en otra máquina, ' + MEDIDO.otros + '.'
        : '') +
      ' Está medido con un programa aparte, no con esta página. Tal como corre en esta página gana ' +
      MEDIDO.pag +
      ', y ' +
      MEDIDO.pagsola +
      ' sin imaginar. Alguna repetición ganó más; no hemos cambiado de red, porque escogerla mirando el examen sería hacer trampa. No se ha medido contra personas.',
  };
  const cuenta = (F, es) => {
    const X = EXAMEN,
      u = F[F.length - 1];
    return `<h2>Aprendió a cazar jugando contra sí misma</h2>
<p>En el mundo pequeño, una sola red neuronal mueve los tres cuerpos azules y también imagina lo que harás tú. Son 48.800 números. Empezaron al azar y nadie le ha enseñado una sola jugada: ha disputado ${es(u.partidas)} partidas contra sí misma, en mundos distintos: 34 minutos en cuatro núcleos y sin tarjeta gráfica.</p>
<p>La IA corre entera en tu aparato. No hay un servidor que piense por ella, y sus jugadas se calculan ahora. Lo único grabado es la partida de la regla en el mundo grande.</p>
<h3>Qué estás viendo</h3>
<p>El tejido es el mundo. Donde brilla más de lo que brilla tu sitio, la red cree que aguantarías más.</p>
<p>En la película, la luz la mueve la misma red. En el examen no: ahí la presa juega perfecto.</p>
<p>Hacia arriba va el tiempo. Cada hebra es el camino de un cuerpo en un futuro que acaba de imaginar: en hielo los suyos, en naranja lo que ella haría en tu lugar. Si haces otra cosa, esas hebras mueren. El principio de cada una, en línea continua, lo ha buscado jugada a jugada: más o menos el primer segundo, o menos si tu aparato va lento. A trazos va el resto: cómo cree la red que seguiríais los dos. El anillo es el sitio donde más de esos futuros acaban en caza. Lo rehace en cada jugada, y está más cerrado cuanto más suele acertar a esa distancia. Las cuatro líneas gruesas son uno de los que acaban ahí. Se dibuja solo una parte de los que imagina.</p>
<p>Antes de mover, busca: elige una jugada, imagina la respuesta, la valora y vuelve a empezar, hasta 1.200 veces, gastando el tiempo en lo que promete. Es el método de AlphaZero, con tres cuerpos que mueven a la vez.</p>
<h3>Por qué tres cuerpos</h3>
<p>Corres el doble que ella. Hemos resuelto el duelo entero en los ${MEDIDO.mundos} mundos del examen, unos ${MEDIDO.millones} millones de situaciones de media. Tres cuerpos que jueguen perfecto te cogen siempre. Con dos, en ${MEDIDO.dos} de los ${MEDIDO.mundos} te escapas desde más del ${MEDIDO.sitios} % de las posiciones, si mueves tú primero. Quítale uno y lo verás.</p>
${X.filas ? `<h3>El examen, en mundos que no conocía</h3><dl>${X.filas.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl><p>${X.nota || ''}</p>` : ''}
<p><button type="button" class="decide-examina">Repetir el examen en tu aparato</button></p>
<div class="decide-tuyo" aria-live="polite" hidden><p></p></div>
${
  GRANDE
    ? `<h3>El mundo grande</h3>
<p>Ahí juega otra red, de 79.378 números, entrenada desde cero en unas cuatro horas de cuatro núcleos. Mueve a los seis cuerpos y también a la luz, que corre el triple. No hay solución exacta con la que compararla. En ${GRANDE.de} partidas de dos minutos caza ${GRANDE.gana}; nuestra mejor regla, contra la misma luz, ${GRANDE.regla}. La salida que ves está elegida: la regla no la caza y la red sí, en menos de 25 segundos, para que quepa en la escena. En el examen, solo la red caza en 52 salidas y solo la regla en 14, y la red tarda 44 segundos de media. Aquí todo va a más del doble de velocidad: el rótulo cuenta segundos de partida. La partida de la regla va grabada; la de la red se juega ahora, en tu aparato.</p>
`
    : ''
}<h3>Qué se le da hecho</h3>
<p>Las reglas, las distancias, quién llega antes a cada sitio, el terreno que le queda a la presa antes de que la corten, la forma del mundo alrededor de cada sitio y que volver a una posición ya vista es perder el tiempo. Qué jugada hacer con todo eso, no.</p>
<p>El terreno ayuda. Lo probamos con siete redes entrenadas desde cero. Con ese dato, cuatro ganan ${LISTA([MEDIDO.con, ...MEDIDO.otras])}; sin él, tres ganan ${LISTA(MEDIDO.sinterreno)}. Hubo otra antes, sin él, que ganó ${MEDIDO.corta}: se había entrenado menos y no cuenta.</p>
<p>Sus números no se entrenaron con la solución exacta. Sirvió para examinarla y, antes de empezar, para probar qué información darle.</p>
<p class="decide-cred">Enseñar el pensamiento de una máquina mientras juega es idea de Martin Wattenberg y Marek Walczak, en <a href="https://www.bewitched.com/chess.html" target="_blank" rel="noopener">Thinking Machine</a> (2004). La búsqueda con red propia viene de AlphaZero (Silver y otros, 2018). El juego de policías y ladrones es de Nowakowski, Winkler y Quilliot; Aigner y Fromme demostraron en 1984 que, a igual velocidad, tres bastan en un grafo plano. Una presa más rápida que sus cazadores: Fomin, Golovach, Kratochvíl, Nisse y Suchan, 2010.</p>`;
  };

  const suave = (x) => {
      x = Math.min(1, Math.max(0, x));
      return x * x * x * (x * (x * 6 - 15) + 10);
    },
    mez = (a, b, k) => a + (b - a) * k,
    lim = (x, a, b) => Math.min(b, Math.max(a, x));
  const es = (x, d = 0) =>
    x.toLocaleString('es-ES', {
      minimumFractionDigits: d,
      maximumFractionDigits: d,
      useGrouping: 'always',
    });
  const nada = () => ({ n: 0, xyr: new Float32Array(0), tono: new Float32Array(0) });

  // se monta a ratos (calma.js), como la que dibuja: pausa() cede el hilo cuando toca y corta si ya
  // no hace falta; en tirar queda cómo deshacer lo hecho hasta ahí
  async function monta(sec, rehaz, pausa, tirar) {
    const Q = new URLSearchParams(location.search),
      PRUEBA = Q.has('prueba'),
      calmado = matchMedia('(prefers-reduced-motion:reduce)').matches;
    sec.classList.remove('decide-rota');
    sec.classList.add('decide');
    sec.innerHTML = `<canvas class="decide-lienzo" aria-hidden="true"></canvas>
<p class="decide-dicho" aria-live="polite"></p>
<div class="decide-voz" aria-hidden="true">
<p data-de="huye">La luz naranja corre el doble.<br>Una IA mueve las tres azules.</p>
<p data-de="una">Sin imaginar, cada una por su cuenta,<br>casi siempre se les escapa.</p>
<p data-de="uno">La IA imagina el futuro:<br>por dónde huirá y dónde la cogerá.</p>
<p data-de="mil">En cada paso imagina 1.200 futuros.<br>A trazos, lo que ya solo supone.</p>
<p data-de="examen">En su examen la presa juega perfecto.<br>La caza <b>${MEDIDO.pag}</b> de ${MEDIDO.de} veces.</p>
<p data-de="tu">La luz naranja eres tú.<br>${matchMedia('(pointer:coarse)').matches ? 'Arrastra el dedo' : 'Mueve el ratón'} para huir.</p>
<p data-de="grande1">Otra red, con seis cuerpos.<br>Aquí la presa corre el triple.</p>
<p data-de="regla1">Este mundo no sabemos resolverlo.${matchMedia('(max-width:700px)').matches ? ' ' : '<br>'}Primero juega una regla escrita a mano.</p>
<p data-de="regla2">En dos minutos no la coge.<br>Elegimos una salida en la que falla.</p>
<p data-de="red1">Misma salida, ahora otra red.<br>Ella mueve a la presa las dos veces.</p>
<p data-de="red2">${GRANDE ? `La red caza <b>${GRANDE.gana}</b> de ${GRANDE.de}.<br>La regla, <b>${GRANDE.regla}</b>.` : ''}</p>
<p data-de="ramas">Cada rama, un paso que piensa:<br>suyo o de la presa.</p>
<p data-de="red3">${GRANDE ? `Mirando un solo paso, la red<br>caza <b>36</b>. Imaginando, <b>${GRANDE.gana}</b>.` : ''}</p>
<p data-de="grande2">No podemos calcularlo entero:<br>son miles de billones de casos.</p>
<p data-de="grande3">${GRANDE ? `La red también mueve la presa.<br>Caza <b>${GRANDE.gana}</b> de ${GRANDE.de}; nuestra regla, <b>${GRANDE.regla}</b>.` : ''}</p>
<p data-de="grande4">${GRANDE ? `Sin imaginar, caza <b>1</b> de ${GRANDE.de}.<br>Imaginando, <b>${GRANDE.gana}</b>.` : ''}</p>
<p data-de="ahora">Ahora huye tú.<br>¿Cuántos segundos aguantas?</p>
<p data-de="llevas">Llevas <b class="decide-b decide-llevas">0</b> segundo<i style="font-style:normal">s</i>.<br><i class="decide-esp" style="font-style:normal">La IA te espera en el anillo.</i></p>
<p data-de="otra">Has aguantado <b class="decide-b decide-dur">0</b> segundos.<br>${matchMedia('(pointer:coarse)').matches ? 'Toca' : 'Haz clic'} y prueba otra vez.</p>
<p data-de="otrasab">Has aguantado <b class="decide-b decide-dur">0</b> segundos.<br>Lo calculó en el segundo <b class="decide-sab">0</b>. ${matchMedia('(pointer:coarse)').matches ? 'Toca' : 'Haz clic'} y prueba otra vez.</p>
<p data-de="futuros"><b class="decide-tot">0</b> futuros imaginados.<br>A trazos, lo que ya solo supone.</p>
<p data-de="mente">Corres el doble que ella.<br>Para cogerte tiene que adelantarse.</p>
<p data-de="preve">El anillo: donde cree que la cogerá.<br>Cuanto más cerrado, más suele acertar.</p>
<p data-de="juego">La luz naranja eres tú. Huye.<br>El anillo es donde ahora cree que te cogerá.</p>
<p data-de="anillo"><b class="decide-tot">0</b> futuros imaginados.<br>Llévale la contraria.</p>
<p data-de="fallo">Ahí has perdido <b class="decide-b decide-menos">0</b> segundos.<span class="decide-queda"></span></p>
<p data-de="bien">Eso no lo esperaba.<br>Tiene que volver a pensarlo todo.</p>
<p data-de="parado">Has parado el tiempo. Ella sigue pensando:<br><b class="decide-tot">0</b> futuros imaginados.</p>
<p data-de="cazado">Te ha cazado en <b class="decide-b decide-dur">0</b> segundos.<br>Lo calculó en el segundo <b class="decide-sab">0</b>.</p>
<p data-de="cazadosin">Te ha cazado en <b class="decide-b decide-dur">0</b> segundos.<br>La partida entera, desde fuera.</p>
<p data-de="cazadosola">Te ha cazado en <b class="decide-b decide-dur">0</b> segundos.<br>Lo aprendió sola, en <b class="decide-tp">0</b> partidas.</p>
<p data-de="cazadomas">Te ha cazado en <b class="decide-b decide-dur">0</b> segundos.<br>Es tu mejor huida.</p>
<p data-de="cazadomenos">Te ha cazado en <b class="decide-b decide-dur">0</b> segundos.<br>Tu mejor huida: <b class="decide-b decide-rec">0</b>.</p>
<p data-de="cazadaa">Cazada en <b class="decide-b decide-dur">0</b> segundos.<br>Lo calculó en el segundo <b class="decide-sab">0</b>.</p>
<p data-de="cazadasin">Cazada en <b class="decide-b decide-dur">0</b> segundos.<br>Nadie le enseñó cómo se hace.</p>
<p data-de="cazadoya">Te ha cazado en <b class="decide-b decide-dur">0</b> segundos.<br>Lo calculó antes de que te movieras.</p>
<p data-de="cazadaya">Cazada en <b class="decide-b decide-dur">0</b> segundos.<br>Lo calculó antes de empezar.</p>
<p data-de="vuelta">Aquí te equivocaste.<br>Prueba otra cosa.</p>
<p data-de="libre">Has aguantado <b class="decide-b decide-dur">0</b> segundos.<br>Esta vez no ha encontrado cómo.</p>
<p data-de="ganas"><b class="decide-b decide-dur">0</b> segundos y no te ha cogido.<br>${matchMedia('(pointer:coarse)').matches ? 'Toca' : 'Haz clic'} y prueba otra vez.</p>
<p data-de="libre2">Has aguantado <b class="decide-b decide-dur">0</b> segundos.<br>Con dos cuerpos no le llega.</p>
<p data-de="apaga">Le has quitado un cuerpo.<br>Con dos, casi siempre puedes escapar.</p>
<p data-de="dos">Dos cuerpos, la misma inteligencia.<br>Ahora le falta una pared.</p>
<p data-de="enciende">Vuelven a ser tres.<br>Otra vez puede rodearte.</p>
<p data-de="cero">Una red como ella, antes de su primera partida.<br>Imagina, pero no entiende nada.</p>
<p data-de="edad">Aquí llevaba <b class="decide-par">0</b> partidas<br>jugadas contra sí misma.</p>
<p data-de="sin">Sin imaginar, va por instinto.<br>En el examen, contra una presa perfecta,<br>así cazó ${MEDIDO.pagsola} de ${MEDIDO.de} veces.</p>
<p data-de="con">Vuelve a imaginar: 1.200 futuros por jugada.<br>En el examen, contra una presa perfecta,<br>así cazó ${MEDIDO.pag} de ${MEDIDO.de} veces.</p>
<p data-de="sinx">Sin imaginar, va por instinto.<br>Hace lo primero que le sale.</p>
<p data-de="conx">Vuelve a imaginar:<br>1.200 futuros antes de cada jugada.</p>
<p data-de="quieto">Has parado el tiempo.<br>Arrastra para verla desde otro lado.</p>
<p data-de="huyo">Se le ha escapado: 45 segundos.<br>Así no sabe cerrarle el paso.</p>
<p data-de="cazadacon">Cazada en <b class="decide-b decide-trs">0</b> segundos<br>desde que empezó a imaginar.</p>
<p data-de="cazadapor">Cogida en <b class="decide-b decide-dur">0</b> segundos.<br>Y sin imaginar nada.</p>
<p data-de="libre3">Has aguantado <b class="decide-b decide-dur">0</b> segundos.<br>Sin imaginar no sabe cerrarte el paso.</p>
<p data-de="poco">Solo imagina <b class="decide-tope">0</b> futuros antes de moverse.<br>Es más fácil escapar.</p>
<p data-de="muro">Le has cambiado el mundo.<br>Nunca había visto este. Vuelve a pensar.</p>
</div>
<p class="decide-aviso">Este navegador no deja pensar a la red.<br>Prueba con otro.</p>
<p class="decide-pista">Tócala y huye</p>
<p class="decide-num" aria-hidden="true"></p>
${'<span class="decide-eti" aria-hidden="true"></span>'.repeat(3)}<span class="decide-eti decide-presa" aria-hidden="true"></span>${'<span class="decide-eti decide-ella" aria-hidden="true"></span>'.repeat(3)}
<nav class="decide-arriba"><button type="button" class="decide-oido" aria-pressed="false">Sonido</button><button type="button" class="decide-como" aria-expanded="false">Cómo funciona</button></nav>
<div class="decide-mandos">
<div><label for="decide-edad">Partidas que ha jugado: <output class="decide-o1"></output></label><input id="decide-edad" type="range" min="0" step="1"></div>
<div><label for="decide-tope">Futuros por decisión: <output class="decide-o2"></output></label><input id="decide-tope" type="range" min="0" max="7" step="1" value="7"></div>
<div class="decide-fila"><button type="button" class="decide-para" aria-pressed="false">Parar el tiempo</button><button type="button" class="decide-vuelve" hidden>Volver a tu error</button><button type="button" class="decide-ima">Sin imaginar</button><button type="button" class="decide-cuerpo">Quitarle un cuerpo</button><button type="button" class="decide-otro">Otro mundo</button></div>
</div>
<section class="decide-dentro" hidden aria-label="Cómo funciona"><button type="button" class="decide-cierra">Cerrar</button><div class="decide-texto"></div></section>`;
    const $ = (s) => sec.querySelector(s),
      $$ = (s) => sec.querySelectorAll(s),
      cv = $('canvas');
    for (const p of $$('.decide-voz p'))
      p.innerHTML = p.innerHTML
        .split('<br>')
        .map((f) => `<span>${f}</span>`)
        .join('');
    const gl = cv.getContext('webgl2', {
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
      }),
      flota =
        gl &&
        (gl.getExtension('EXT_color_buffer_float') ||
          gl.getExtension('EXT_color_buffer_half_float'));
    if (!gl || !flota) {
      sec.innerHTML =
        '<p class="decide-sin">Tu navegador no puede ejecutar esta pieza. Ábrela en un móvil u ordenador reciente.</p>';
      return {
        arranca(o) {
          o?.alAcabar?.();
        },
        para() {},
        quita() {
          sec.replaceChildren();
        },
        sin: () => false,
        futuros: () => 1200,
        recibe: nada,
        entrega: nada,
      };
    }
    tirar.push(() => gl.getExtension('WEBGL_lose_context')?.loseContext());
    await pausa();

    // ---------- tarjeta gráfica ----------
    const CAB =
      '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n';
    // se piden todos juntos y se rematan al final, cuando la tarjeta los tiene
    const prog = (v, f) => CALMA.programa(gl, CAB + v, CAB + f);
    const tex = (w, h) => {
      const x = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, x);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, w, h, 0, gl.RGBA, gl.HALF_FLOAT, null);
      for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
        gl.texParameteri(gl.TEXTURE_2D, k, gl.LINEAR);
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
    const pCel = prog(VCEL, FCEL),
      pHilo = prog(VHILO, FHILO),
      pHeb = prog(VHEB, FHEB),
      pFondo = prog(PLENO, FFONDO),
      pBaja = prog(PLENO, FBAJA),
      pSube = prog(PLENO, FSUBE),
      pFin = prog(PLENO, FFIN);
    const MAXH = 12000,
      dh = new Float32Array(MAXH * 12),
      vacio = gl.createVertexArray(),
      MAXI = 22000,
      datos = new Float32Array(MAXI * 8);
    let ni = 0,
      nh = 0,
      calor = true;
    await pausa();
    const vaoH = gl.createVertexArray(),
      bufH = gl.createBuffer();
    gl.bindVertexArray(vaoH);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufH);
    gl.bufferData(gl.ARRAY_BUFFER, dh.byteLength, gl.DYNAMIC_DRAW);
    for (const i of [0, 1, 2]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    const hilo = (x0, y0, z0, x1, y1, z1, g, l, r, v, a) => {
      if (nh >= MAXH) return;
      const o = nh++ * 12;
      dh[o] = x0;
      dh[o + 1] = y0;
      dh[o + 2] = z0;
      dh[o + 3] = g;
      dh[o + 4] = x1;
      dh[o + 5] = y1;
      dh[o + 6] = z1;
      dh[o + 8] = r;
      dh[o + 9] = v;
      dh[o + 10] = a;
      dh[o + 11] = l;
    };
    const vao = gl.createVertexArray(),
      bufer = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufer);
    gl.bufferData(gl.ARRAY_BUFFER, datos.byteLength, gl.DYNAMIC_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    const pon = (x, y, z, r, tono, act, luz, sem) => {
      if (ni >= MAXI) return;
      const o = ni++ * 8;
      datos[o] = x;
      datos[o + 1] = y;
      datos[o + 2] = z;
      datos[o + 3] = r;
      datos[o + 4] = tono;
      datos[o + 5] = act;
      datos[o + 6] = luz;
      datos[o + 7] = sem;
    };
    let RW = 0,
      RH = 0,
      CW = 1,
      CH = 1,
      hdr,
      niv = [],
      esc = 1;
    const medidas = () => {
      const r = sec.getBoundingClientRect();
      CW = Math.max(1, r.width);
      CH = Math.max(1, r.height);
      const d = Math.min(devicePixelRatio || 1, 2) * esc,
        w = Math.max(8, Math.round(CW * d)),
        h = Math.max(8, Math.round(CH * d));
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
        const t = tex(w, h);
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
    await pausa();

    await pausa();
    // ---------- mundo ----------
    const VX = [
      [
        [1, 0],
        [0, -1],
        [-1, -1],
        [-1, 0],
        [-1, 1],
        [0, 1],
      ],
      [
        [1, 0],
        [1, -1],
        [0, -1],
        [-1, 0],
        [0, 1],
        [1, 1],
      ],
    ]; // mismo orden que en motor.cpp
    let W = 18,
      A = 11,
      libre = new Uint8Array(0),
      cel = [],
      id = [],
      vec = [],
      D = [],
      N = 0,
      px = [],
      py = []; // casillas vivas numeradas como en el motor
    const sitio = (c) => [
      (c % W) + (((c / W) | 0) & 1 ? 0.5 : 0) - W / 2 + 0.25,
      (A / 2 - 0.5 - ((c / W) | 0)) * 0.866,
    ];
    const vecino = (c, k) => {
      const y = (c / W) | 0,
        [dx, dy] = VX[y & 1][k],
        a = (c % W) + dx,
        b = y + dy;
      return a < 0 || b < 0 || a >= W || b >= A ? -1 : b * W + a;
    };
    const arma = (l, gr) => {
      const ce = [],
        i2 = new Int16Array(W * A).fill(-1);
      for (let c = 0; c < W * A; c++)
        if (l[c]) {
          i2[c] = ce.length;
          ce.push(c);
        }
      const n = ce.length,
        ve = ce.map((c) => {
          const r = [i2[c]];
          for (let k = 0; k < 6; k++) {
            const v = vecino(c, k);
            if (v >= 0 && l[v]) r.push(i2[v]);
          }
          return r;
        }),
        d = [];
      for (let s = 0; s < (gr ? 1 : n); s++) {
        const q = [s],
          e = new Uint8Array(n).fill(255);
        e[s] = 0;
        for (let i = 0; i < q.length; i++)
          for (const v of ve[q[i]])
            if (e[v] === 255) {
              e[v] = e[q[i]] + 1;
              q.push(v);
            }
        if (q.length < n) return null;
        d.push(e);
      }
      return { l, ce, i2, ve, d, n };
    };
    const usa = (m) => {
      libre = m.l;
      cel = m.ce;
      id = m.i2;
      vec = m.ve;
      D = m.d;
      N = m.n;
      px = cel.map((c) => sitio(c)[0]);
      py = cel.map((c) => sitio(c)[1]);
    };
    const azar = (() => {
      let s = Q.get('semilla') | 0 || (PRUEBA ? 7 : (Math.random() * 2 ** 31) | 0);
      return {
        f() {
          s = (s + 0x6d2b79f5) | 0;
          let t = Math.imul(s ^ (s >>> 15), 1 | s);
          t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
          return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        },
        k(n) {
          return (this.f() * n) | 0;
        },
      };
    })();
    const genera = (gr) => {
      for (;;) {
        const l = new Uint8Array(W * A).fill(1),
          isla = new Int16Array(W * A).fill(-1);
        for (let c = 0; c < W * A; c++) {
          const x = (((c % W) + 0.5) / W) * 2 - 1,
            y = ((((c / W) | 0) + 0.5) / A) * 2 - 1;
          if (x ** 4 + y ** 4 > 1.28) l[c] = 0;
        }
        const obj = (0.27 + 0.1 * azar.f()) * W * A;
        let k = 0,
          mu = 0;
        for (let t = 0; t < (gr ? 6000 : 1500) && mu < obj; t++) {
          const L = 3 + azar.k(9),
            gr = azar.k(4) === 0;
          let c = azar.k(W * A),
            d = azar.k(6);
          const s = [];
          const vale = (x) => {
            if (x < 0 || !l[x]) return false;
            const r = (x / W) | 0,
              q = x % W;
            if (!r || !q || r === A - 1 || q === W - 1 || (isla[x] >= 0 && isla[x] !== k))
              return false;
            for (let j = 0; j < 6; j++) {
              const y = vecino(x, j);
              if (y >= 0 && isla[y] >= 0 && isla[y] !== k) return false;
            }
            return true;
          };
          for (let i = 0; i < L; i++) {
            if (!vale(c)) break;
            s.push(c);
            if (gr) {
              const y = vecino(c, (d + 1) % 6);
              if (vale(y)) s.push(y);
            }
            const g = azar.k(10);
            if (g < 2) d = (d + 1) % 6;
            else if (g < 4) d = (d + 5) % 6;
            c = vecino(c, d);
          }
          if (s.length < 3) continue;
          for (const x of s)
            if (isla[x] !== k) {
              isla[x] = k;
              mu++;
            }
          k++;
        }
        for (let c = 0; c < W * A; c++) if (isla[c] >= 0) l[c] = 0;
        const m = arma(l, gr);
        if (m && m.n > (gr ? 350 : 95) && m.n < (gr ? 430 : 1025)) return m;
      }
    };

    // ---------- tejido: una malla tres veces más fina que las casillas, con peso ----------
    const FX = [],
      FY = [],
      CER = [],
      SF = 1 / 3;
    {
      const n = Math.ceil(18.6 / SF),
        m = Math.ceil(18.6 / SF);
      for (let b = -m; b <= m; b++)
        for (let a = -n; a <= n; a++) {
          const x = (a + (b & 1 ? 0.5 : 0)) * SF,
            y = b * SF * 0.866;
          FX.push(x);
          FY.push(y);
        }
    }
    const F1 = FX.length;
    {
      const S = 0.4,
        n = Math.ceil(16.5 / S),
        m = Math.ceil(16.5 / S / 0.866);
      for (let b = -m; b <= m; b++)
        for (let a = -n; a <= n; a++) {
          FX.push((a + (b & 1 ? 0.5 : 0)) * S);
          FY.push(b * S * 0.866);
        }
    }
    let malla = 0;
    const FT = FX.length,
      ruido = (i) => {
        const x = Math.sin(i * 127.1 + 3.7) * 43758.5453;
        return x - Math.floor(x);
      };
    const fo = new Float32Array(FT * 3),
      fv = new Float32Array(FT * 3),
      fr = new Float32Array(FT),
      fm = new Float32Array(FT),
      fa = new Float32Array(FT),
      fw = new Float32Array(FT * 3),
      fi = new Int16Array(FT * 3);
    let ACT = []; // desplazamiento, velocidad, radio, radio deseado, cuándo cambia
    const teje = (x0, y0, v) => {
      // tras cambiar el mundo: qué células viven y de qué casillas toman la luz
      ACT = [];
      for (let i = 0; i < FT; i++) {
        const x = FX[i],
          y = FY[i];
        if (i >= F1 !== !!malla || Math.abs(x) > W / 2 + 1.2 || Math.abs(y) > A * 0.433 + 1.2) {
          fm[i] = 0;
          fa[i] = v ? T + Math.hypot(x - x0, y - y0) / v : 0;
          if (fr[i] > 0.002) ACT.push(i);
          continue;
        }
        const b0 = Math.round(A / 2 - 0.5 - y / 0.866);
        let s = 0,
          l = 0;
        const c3 = [];
        for (let b = b0 - 2; b <= b0 + 2; b++) {
          const yy = (A / 2 - 0.5 - b) * 0.866,
            a0 = Math.round(x + W / 2 - 0.25 - (b & 1 ? 0.5 : 0));
          for (let a = a0 - 2; a <= a0 + 2; a++) {
            const xx = a + (b & 1 ? 0.5 : 0) - W / 2 + 0.25,
              d = (xx - x) ** 2 + (yy - y) ** 2;
            if (d >= 1.1) continue;
            const w = (1.1 - d) ** 2;
            s += w;
            if (a >= 0 && b >= 0 && a < W && b < A && libre[b * W + a]) {
              l += w;
              c3.push([w, id[b * W + a]]);
            }
          }
        }
        const q = lim((l / s - 0.45) / 0.17, 0, 1);
        fm[i] = q > 0 ? (malla ? 0.2 : 0.166) * (0.82 + 0.3 * ruido(i)) * (0.45 + 0.55 * q) : 0;
        if (q > 0) {
          c3.sort((p, q) => q[0] - p[0]);
          let t = 0;
          for (let j = 0; j < 3; j++) t += c3[j]?.[0] || 0;
          for (let j = 0; j < 3; j++) {
            fw[i * 3 + j] = (c3[j]?.[0] || 0) / t;
            fi[i * 3 + j] = c3[j]?.[1] || 0;
          }
        }
        if (v === 0) fr[i] = fm[i];
        fa[i] = T + (v ? Math.hypot(x - x0, y - y0) / v : 0) + 0.12 * ruido(i + 9);
        ACT.push(i);
      }
    };
    const ondas = [];
    const onda = (x, y, f, v = 7) => {
      ondas.push({ x, y, f, v, t: T });
      if (ondas.length > 7) ondas.shift();
    };
    const pm = { x: 0, y: 0, f: 0 },
      anillo = { x: 0, y: 0, vx: 0, vy: 0, f: 0, c: 1, ox: 0, oy: 0, of: 0, t: 0, z: 0 };

    // ---------- partida ----------
    const PASO = 0.2,
      DEL = 0.45,
      TD = 512; // segundos por paso; las cazadoras responden medio paso después
    const VIVAS = new Map();
    let flujoAnt = new Set();
    let techo = 40,
      campo = new Float32Array(TD),
      campoM = new Float32Array(TD),
      luzC = new Float32Array(TD),
      chispas = [],
      hist = [],
      suelto = [],
      guias = [],
      instantes = [],
      estela = null;
    let pelicula = null,
      desde = 0,
      mejorH = 0,
      modo = 'nada',
      k = 0,
      ahora = 0,
      P = 0,
      HH = [0, 0, 0],
      ultimaPresa = null,
      ultimasEllas = [null, null, null],
      visP = [0, 0],
      visH = [
        [0, 0],
        [0, 0],
        [0, 0],
      ],
      pedido = 0,
      espera = 0,
      tFin = 0,
      cap = null,
      registro = [],
      duracion = 0,
      sabia = -1,
      tot = 0,
      sims = 0,
      valor = 0,
      finPrev = 0,
      auto = true,
      tocado = 0,
      ultimoToque = -99,
      puntero = null,
      teclas = {},
      T = 0,
      Tm = 0,
      velo = 0,
      parado = false,
      orbita = { y: 0, i: 0, a: 0 },
      ultFallo = -9,
      textoFijo = 0,
      edad = 0,
      nEdad = 0,
      fut = 1200,
      ensayo = 0,
      suerte = false,
      vSola = 0,
      tCon = -1,
      mente = 1,
      limpio = true,
      penso = false,
      tSin = -1,
      alLlegar = null,
      rota = false,
      sigueLuego = false,
      opsT = 0,
      totT = 0,
      solo = null,
      encendido = false,
      mueveTot = 0,
      guion = 0,
      ritmo = 1,
      lento = 0,
      primera = true,
      partidas = 0,
      apagada = false,
      peor = null,
      cercaF = 0,
      finales = 0,
      turno = 0,
      tTurno = 0,
      luego = null,
      gran = null,
      KC = 3;
    // la presentación, por pasos: 1 aparecen, 2 persigue sin imaginar, 3 se para el tiempo y crece
    // un futuro, 4 crecen los demás, 5 caza imaginando. 0: juega el visitante
    let acto = 0,
      tActo = 0,
      vela = 1,
      brillo = 1,
      lazo = 1,
      unico = null,
      tUnico = 0,
      reserva = [],
      sueltos = 0,
      marco = null;
    const quieta = () => acto === 3 || acto === 4;
    const luzH = [0, 0, 0],
      sombra = { x: 0, y: 0, f: 0 };
    let luzP = 0;
    const FOTOS = RED_DECIDE.fotos,
      TOPES = [0, 10, 25, 50, 100, 200, 400, 1200];
    nEdad = FOTOS.length;
    edad = nEdad - 1;
    // la red y los cuerpos con los que se hizo el examen
    const medida = () => edad === nEdad - 1 && !apagada;
    let w = null,
      directo = null,
      gen = 0;
    const manda = (d, t) => {
      if (d.t === 'mundo') d.g = ++gen;
      if (directo) return directo.recibe(d);
      w?.postMessage(d, t || []);
    };
    // lo que ha calculado de verdad en el último segundo
    const latidos = [];
    let rapidez = 0;
    const apunta = (d) => {
      if (d.ritmo) rapidez = d.ritmo;
      if (d.ops === undefined) return;
      const t = performance.now();
      if (d.ops > opsT) latidos.push([t, d.ops - opsT, Math.max(0, (d.total ?? totT) - totT)]);
      opsT = d.ops;
      if (d.total !== undefined) totT = d.total;
      while (latidos.length && t - latidos[0][0] > 1000) latidos.shift();
    };
    const pulso = () => {
      const t = performance.now();
      while (latidos.length && t - latidos[0][0] > 1000) latidos.shift();
      let ops = 0,
        futuros = 0;
      for (const l of latidos) {
        ops += l[1];
        futuros += l[2];
      }
      return {
        ops,
        hilos: ops ? 1 : 0,
        futuros,
        cabrian: Math.round((rapidez * 2000 * PASO) / 10) * 10 || null,
      };
    };
    const llega = (d) => {
      apunta(d);
      if (d.g !== undefined && d.g !== gen) return;
      if (d.valor !== undefined && !fut) vSola = d.valor;
      if (d.t === 'listo') {
        encendido = true;
        if (corre || PRUEBA) nuevo(visto ? 2 : 1);
      } else if (d.t === 'roto') {
        rota = true;
        sec.classList.add('decide-rota');
        const f = solo;
        solo = pelicula = null;
        if (corre) f?.();
      } else if (d.t === 'sitio') {
        if (k === 0 && ahora < 0.5 && modo === 'juego') {
          P = d.p;
          visP = [px[P], py[P]];
          sat[3].length = cola[3].length = 0;
        }
      } else if (d.t === 'presa') {
        pedido = 0;
        if (alLlegar)
          setTimeout(() => {
            const f = alLlegar;
            alLlegar = null;
            f?.();
          });
        const de = P;
        P = d.p;
        k = d.k;
        ultimaPresa = { e: 1, s: k - 1, d: 1, a: de, b: P };
        hist.push(ultimaPresa);
        if (de !== P) suena('presa');
        descarta(1);
        if (d.fin) caza(true);
      } else if (d.t === 'ellas') {
        pedido = 0;
        if (alLlegar)
          setTimeout(() => {
            const f = alLlegar;
            alLlegar = null;
            f?.();
          });
        const s = k - 1 + DEL;
        for (let i = 0; i < (apagada ? 2 : 3); i++) {
          const h = { e: 0, s, d: 2, a: HH[i], b: d.h[i], i };
          ultimasEllas[i] = h;
          hist.push(h);
        }
        HH = d.h;
        suena('ellas');
        descarta(0);
        if (d.fin) caza(false);
      } else if (d.t === 'pensado') {
        if ((modo !== 'juego' && modo !== 'cayendo') || d.k < k - 1 || !fut) return;
        tot = d.total;
        sims = d.sims;
        valor = d.valor;
        finales = d.finales;
        campoM.set(d.campo);
        {
          const o = Float32Array.from(d.campo).sort();
          techo = o[Math.floor(o.length * 0.95)];
        }
        // lo que el árbol está mirando ahora mismo, paso a paso
        const V = new Float32Array(d.fl.buffer, 0, d.nt * 2),
          K = new Uint32Array(d.fl.buffer, 0, d.nt * 2);
        for (const v of VIVAS.values()) v.m = 0;
        for (let i = 0; i < d.nt; i++) {
          const q = K[i * 2 + 1],
            e = q >>> 24,
            pr = (q >>> 16) & 255,
            de = (q >>> 8) & 255,
            a = q & 255,
            t = d.k + pr,
            c = e * 2 ** 28 + t * 65536 + ((de << 8) | a);
          const o = VIVAS.get(c);
          if (o) o.m = V[i * 2];
          else VIVAS.set(c, { e, t, de, a, m: V[i * 2], v: 0 });
        }
        const m = new Map();
        for (let i = 0; i < d.ch.length; i += 2) {
          const c = d.ch[i] * TD + d.ch[i + 1];
          m.set(c, (m.get(c) || 0) + 1);
        }
        chispas = [...m].map(([c, n]) => ({
          t: (c / TD) | 0,
          n: c % TD,
          w: n / Math.max(1, d.largos),
        }));
        if (acto === 1 || acto === 3 || reserva.length) {
          reserva.push(...d.nuevos);
          if (reserva.length > 300) reserva.splice(0, reserva.length - 300);
        } else
          for (const s of d.nuevos) {
            siembra(s);
            suena('gota', s);
          }
        if (quieta() && unico);
        else if (!guias.length || guias[0].id !== d.principal.id || !guias[0].m) {
          for (const g of guias) g.m = 0;
          guias.unshift({
            id: d.principal.id,
            k: d.principal.k,
            tipo: d.principal.tipo,
            n: d.principal.n,
            fin: d.principal.fin,
            busca: d.principal.busca,
            c: d.principal.c,
            P: [0, 1, 2, 3].map((b) => curva(camino(d.principal, b), b)),
            m: 1,
            v: 0,
          });
          guias.length = Math.min(guias.length, 4);
        }
        finPrev = d.k + valor + DEL + 1;
        if (modo === 'juego' && !parado) registro.push([ahora, finPrev]);
      }
    };
    // ---------- hebras ----------
    await pausa();
    const MOV = CW < 700,
      NHEB = MOV ? 240 : 640,
      SEG = MOV ? 72 : 112,
      hb = new Float32Array(SEG * 8),
      est = new Float32Array(NHEB * 8),
      hs = new Array(NHEB).fill(null);
    let sigH = 0,
      maxH = 0,
      sucio = true;
    const vaoE = gl.createVertexArray(),
      bufE = gl.createBuffer();
    gl.bindVertexArray(vaoE);
    gl.bindBuffer(gl.ARRAY_BUFFER, bufE);
    gl.bufferData(gl.ARRAY_BUFFER, NHEB * SEG * 32, gl.DYNAMIC_DRAW);
    for (const i of [0, 1]) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    const texE = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, NHEB, 2, 0, gl.RGBA, gl.FLOAT, est);
    for (const q of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER])
      gl.texParameteri(gl.TEXTURE_2D, q, gl.NEAREST);
    // los puntos por los que pasa un cuerpo en un futuro: [x, y, momento]
    const camino = (s, b) => {
      const r = [],
        c = s.c;
      if (b === 3) {
        for (let i = 0; i <= s.n; i++) r.push([px[c[i * 4 + 3]], py[c[i * 4 + 3]], s.k + i]);
        return r;
      }
      const u = ultimasEllas[b];
      if (s.tipo === 0) r.push([px[s.h0[b]], py[s.h0[b]], s.k + DEL]);
      else {
        const o = s.tipo === 2 && u ? u.a : s.h0[b];
        r.push([px[o], py[o], s.k - 1 + DEL]);
      }
      for (let i = s.tipo === 0 ? 1 : 0; i <= s.n; i += 2)
        r.push([px[c[i * 4 + b]], py[c[i * 4 + b]], s.k + i + 1 + DEL]);
      return r;
    };
    const curva = (p0, b) => {
      let p = p0;
      for (let v = 0; v < 5; v++) {
        const q = p;
        p = q.map((a, i) => {
          if (i < (v < 2 ? 1 : 3) || i >= q.length - 1) return a;
          const c = q[i - 1],
            d = q[i + 1];
          return [a[0] * 0.5 + (c[0] + d[0]) * 0.25, a[1] * 0.5 + (c[1] + d[1]) * 0.25, a[2]];
        });
      }
      const m = b === 3 ? 2 : 4,
        r = [p[0]];
      for (let i = 0; i + 1 < p.length; i++) {
        const a = p[Math.max(0, i - 1)],
          q = p[i],
          s = p[i + 1],
          d = p[Math.min(p.length - 1, i + 2)];
        for (let j = 1; j <= m; j++) {
          const t = j / m,
            t2 = t * t,
            t3 = t2 * t,
            f = (z) =>
              0.5 *
              (2 * q[z] +
                (s[z] - a[z]) * t +
                (2 * a[z] - 5 * q[z] + 4 * s[z] - d[z]) * t2 +
                (3 * q[z] - a[z] - 3 * s[z] + d[z]) * t3);
          r.push([f(0), f(1), mez(q[2], s[2], t)]);
        }
      }
      return r;
    };
    const mata = (i) => {
      if (hs[i]) {
        hs[i] = null;
        est[i * 4 + 1] = T;
        sucio = true;
      }
    };
    const siembra = (s) => {
      for (let b = 0; b < 4; b++) {
        if (b === 2 && apagada) continue;
        const c = curva(camino(s, b), b);
        if (c.length < 3) continue;
        const i = sigH;
        sigH = (sigH + 1) % NHEB;
        maxH = Math.max(maxH, i + 1);
        mata((i + 24) % NHEB);
        hb.fill(0);
        const n = Math.min(SEG, c.length - 1);
        for (let j = 0; j < n; j++) {
          const o = j * 8;
          hb[o] = c[j][0];
          hb[o + 1] = c[j][1];
          hb[o + 2] = c[j][2];
          hb[o + 3] = i;
          hb[o + 4] = c[j + 1][0];
          hb[o + 5] = c[j + 1][1];
          hb[o + 6] = c[j + 1][2];
          hb[o + 7] = s.k + (s.busca || 0) + 0.5;
        }
        gl.bindBuffer(gl.ARRAY_BUFFER, bufE);
        gl.bufferSubData(gl.ARRAY_BUFFER, i * SEG * 32, hb);
        const g = azar.f() * 6.283,
          r = 0.06 + 0.2 * Math.sqrt(azar.f());
        hs[i] = { b, k: s.k, n: s.n, c: s.c, l: 1, busca: s.busca };
        est[i * 4] = T + azar.f() * 0.09;
        est[i * 4 + 1] = 0;
        est[i * 4 + 2] = b === 3 ? 0.5 : 0.36;
        est[i * 4 + 3] = 0;
        const o = (NHEB + i) * 4;
        est[o] = Math.cos(g) * r;
        est[o + 1] = Math.sin(g) * r;
        est[o + 2] = azar.f();
        est[o + 3] = b === 3 ? 1 : 0;
        sucio = true;
      }
    };
    // una hebra muere cuando su cuerpo hace otra cosa, y se apaga un poco si lo que falla es el
    // resto
    const descarta = (e) => {
      for (let i = 0; i < NHEB; i++) {
        const h = hs[i];
        if (!h) continue;
        const j = (k - h.k) * 4;
        if (k - h.k >= h.n || j < 0) {
          mata(i);
          continue;
        }
        if (h.b === 3 ? e === 1 && h.c[j + 3] !== P : e === 0 && h.c[j + h.b] !== HH[h.b]) mata(i);
        else if (
          h.l &&
          (e ? h.c[j + 3] !== P : h.c[j] !== HH[0] || h.c[j + 1] !== HH[1] || h.c[j + 2] !== HH[2])
        ) {
          h.l = 0;
          est[i * 4 + 2] *= 0.6;
          sucio = true;
        }
      }
    };
    const limpia = () => {
      reserva = [];
      for (let i = 0; i < NHEB; i++) mata(i);
      for (const v of VIVAS.values()) v.m = 0;
      for (const g of guias) g.m = 0;
      chispas = [];
    };

    // ---------- sonido: el corazón late según los segundos que ella cree que te quedan; cada
    // futuro imaginado es una gota de cristal ----------
    let ac = null,
      sal = null,
      filtro = null,
      fondo = null,
      oido = false,
      tLat = 0,
      tGota = 0;
    const NOTA = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24, 27];
    const ponSonido = (si) => {
      if (si && !ac) {
        const C = window.AudioContext || window.webkitAudioContext;
        if (!C) return;
        ac = window.AUDIO?.decide || new C();
        const g = (v) => {
            const q = ac.createGain();
            q.gain.value = v;
            return q;
          },
          com = ac.createDynamicsCompressor(),
          n = (ac.sampleRate * 2.6) | 0,
          b = ac.createBuffer(2, n, ac.sampleRate),
          r = ac.createConvolver(),
          h = g(0.34);
        for (let c = 0; c < 2; c++) {
          const d = b.getChannelData(c);
          for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.8);
        }
        r.buffer = b;
        sal = g(0.6);
        filtro = ac.createBiquadFilter();
        filtro.type = 'lowpass';
        filtro.frequency.value = 12000;
        filtro.Q.value = 0.6;
        sal.connect(filtro);
        filtro.connect(com);
        filtro.connect(r);
        r.connect(h);
        h.connect(com);
        com.connect(ac.destination);
        fondo = g(0);
        const l = ac.createBiquadFilter();
        l.type = 'lowpass';
        l.frequency.value = 170;
        for (const [f, v] of [
          [55, 0.5],
          [55.35, 0.5],
          [82.6, 0.22],
        ]) {
          const o = ac.createOscillator(),
            q = g(v);
          o.type = 'sawtooth';
          o.frequency.value = f;
          o.connect(q);
          q.connect(l);
          o.start();
        }
        l.connect(fondo);
        fondo.connect(sal);
      }
      if (ac) (si ? ac.resume() : ac.suspend())?.catch?.(() => {});
      oido = !!si && !!ac;
      $('.decide-oido').setAttribute('aria-pressed', oido);
    };
    const tono = (f, v, d, { tipo = 'sine', a = 0.005, f2 = 0, en = 0, x = 0 } = {}) => {
      const t = ac.currentTime + en,
        o = ac.createOscillator(),
        g = ac.createGain();
      o.type = tipo;
      o.frequency.setValueAtTime(f, t);
      if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + a);
      g.gain.exponentialRampToValueAtTime(1e-4, t + d);
      o.connect(g);
      if (ac.createStereoPanner && x) {
        const p = ac.createStereoPanner();
        p.pan.value = lim(x, -0.8, 0.8);
        g.connect(p);
        p.connect(sal);
      } else g.connect(sal);
      o.start(t);
      o.stop(t + d + 0.03);
    };
    const suena = (q, d) => {
      if (!oido || !ac || ac.state !== 'running' || !corre) return;
      const t = ac.currentTime,
        A3 = 220;
      if (q === 'gota') {
        if (t - tGota < 0.05) return;
        tGota = t;
        const n = NOTA[lim(Math.round(d.n / 6), 0, NOTA.length - 1)],
          x = (px[d.c[d.n * 4 + 3]] / W) * 1.6,
          f = A3 * 4 * 2 ** (n / 12);
        tono(f, 0.024, 0.5, { x, en: Math.random() * 0.03 });
        tono(f * 2.76, 0.006, 0.18, { x });
      } else if (q === 'paso')
        tono(A3 * 2 * 2 ** ([0, 3, 7, 10][Math.round((d - 0.1) / 0.35)] / 12), 0.05, 0.7, {
          a: 0.02,
        });
      else if (q === 'presa') tono(520, 0.022, 0.09, { tipo: 'triangle', f2: 640, x: visP[0] / W });
      else if (q === 'ellas')
        for (let i = 0; i < (apagada ? 2 : 3); i++)
          tono((A3 / 2) * [1, 1.189, 1.498][i], 0.05, 0.26, {
            tipo: 'triangle',
            en: i * 0.035,
            x: visH[i][0] / W,
          });
      else if (q === 'fallo') {
        tono(392, 0.12, 1.1, { f2: 98, tipo: 'triangle' });
        tono(49, 0.3, 1.1);
      } else if (q === 'caza') {
        tono(96, 0.8, 1.7, { f2: 27 });
        tono(300, 0.12, 0.5, { tipo: 'sawtooth', f2: 40 });
        for (let i = 0; i < 12; i++)
          tono(A3 * 8 * 2 ** (-NOTA[i % 8] / 12), 0.03, 0.7, {
            en: 0.02 + i * 0.045,
            x: Math.random() * 1.4 - 0.7,
          });
        [0, 7, 10, 14].forEach((n, i) =>
          tono((A3 / 2) * 2 ** (n / 12), 0.06, 4.6, { a: 0.9, en: 0.8 + i * 0.22 }),
        );
      } else if (q === 'libre')
        [0, 4, 7, 11, 14].forEach((n, i) =>
          tono(A3 * 2 ** (n / 12), 0.08, 3, { a: 0.05, en: i * 0.11 }),
        );
      else if (q === 'quita') {
        tono(330, 0.12, 0.8, { f2: 110 });
        tono(82, 0.25, 0.7, { f2: 41 });
      } else if (q === 'pone')
        [0, 7, 12].forEach((n, i) => tono(A3 * 2 ** (n / 12), 0.09, 0.9, { en: i * 0.08 }));
      else if (q === 'muro') tono(160, 0.22, 0.35, { f2: 320 });
    };
    // una vez por fotograma: el pulso y el aire
    const ausculta = (dt) => {
      if (!oido || !ac || ac.state !== 'running') return;
      const t = ac.currentTime,
        vive = modo === 'juego' && espera <= 0 && finPrev > 0,
        seg = (finPrev - ahora) * PASO,
        ap = lim(1 - seg / 15, 0, 1);
      filtro.frequency.setTargetAtTime(parado ? 1500 : lento > 0 ? 600 : 12000, t, 0.12);
      fondo.gain.setTargetAtTime(
        modo === 'juego' || modo === 'cayendo' ? (parado ? 0.16 : 0.05 + 0.13 * ap * ap) : 0.03,
        t,
        0.35,
      );
      if (!vive || parado) return;
      tLat -= dt * (lento > 0 ? 0.35 : 1);
      if (tLat <= 0) {
        const i = mez(1.05, 0.36, ap);
        tLat = i;
        const v = 0.1 + 0.5 * ap * ap;
        tono(62, v, 0.2, { f2: 38 });
        tono(54, v * 0.6, 0.18, { f2: 34, en: i * 0.26 });
      }
    };

    const empieza = () => {
      hist = [];
      estela = null;
      registro = [];
      instantes = [];
      peor = null;
      acto = 0;
      unico = marco = null;
      ultimaPresa = null;
      ultimasEllas = [null, null, null];
      limpia();
      cap = null;
      pedido = 0;
      finPrev = 0;
      sabia = -1;
      lento = 0;
      ritmo = 1;
      ultK = -1;
      ultFallo = -99;
      ultValor = 0;
    };
    const nuevo = (primero, p0 = -1) => {
      if (primero !== 2) usa(genera());
      let h, p;
      const c0 = azar.k(N);
      h = [c0, vec[c0][azar.k(vec[c0].length)], vec[c0][azar.k(vec[c0].length)]];
      if (auto)
        for (let i = 1; i < 3; i++) {
          let q = c0,
            m = -1;
          for (let j = 0; j < 5; j++) {
            const c = azar.k(N),
              d = Math.min(9, ...h.slice(0, i).map((a) => D[a][c]));
            if (d > m) {
              m = d;
              q = c;
            }
          }
          h[i] = q;
        }
      const ds = D[c0],
        mx = Math.max(...ds),
        obj = auto ? Math.min(mx, 9) : mx;
      let b = -1e9;
      for (let i = 0; i < N; i++) {
        const v = -Math.abs(ds[i] - obj) * 1.5 + azar.f() * 2 + vec[i].length * 0.3;
        if (v > b) {
          b = v;
          p = i;
        }
      }
      if (suerte && p0 < 0) {
        h = [azar.k(N), azar.k(N), azar.k(N)];
        do p = azar.k(N);
        while (h.some((q) => D[q][p] < 3));
      } // salida al azar, sin elegir nada
      if (p0 >= 0) {
        p = p0;
        let c1 = 0,
          m = -1;
        for (let i = 0; i < N; i++) {
          const v = D[p0][i] + azar.f() * 1.5;
          if (v > m) {
            m = v;
            c1 = i;
          }
        }
        h = [c1, vec[c1][azar.k(vec[c1].length)], vec[c1][azar.k(vec[c1].length)]];
      }
      if (ensayo === 2) fija(1200);
      const guiada = auto && fut === 1200 && medida();
      ensayo = guiada && !suerte && !document.documentElement.classList.contains('hoja') ? 2 : 0;
      tCon = tSin = -1;
      limpio = fut === 1200 && medida();
      penso = false;
      alLlegar = null;
      if (ensayo) {
        tSin = 0;
        fija(0);
      }
      empieza();
      acto = ensayo || (guiada && suerte) ? 1 : 0;
      if (pelicula && !acto) preparaG();
      tActo = 0;
      if (apagada) {
        h[2] = h[1];
      }
      P = p;
      HH = h;
      k = 0;
      ahora = 0;
      visP = [px[P], py[P]];
      visH = h.map((i) => [px[i], py[i]]);
      luzP = 0;
      luzH.fill(0);
      if (apagada) sombra.f = 0;
      for (const s of sat) s.length = 0;
      espera = p0 >= 0 ? 1 : guiada ? (suerte ? 4 : pelicula ? 3.9 : 1.5) : primero ? 2.1 : 1.5;
      Tm = 0;
      teje(visP[0], visP[1], primero === 2 ? 0 : primera ? 9 : 26);
      if (!primero || p0 >= 0) onda(visP[0], visP[1], p0 >= 0 ? 1.1 : 0.6, 13);
      campo.fill(0);
      luzC.fill(0);
      modo = 'juego';
      boton();
      textoFijo = 0;
      manda({
        t: 'mundo',
        W,
        H: A,
        libre,
        h,
        p,
        k: 0,
        tipo: 0,
        vivo: corre || PRUEBA,
        fut,
        gemela: apagada,
        meta: auto && !suerte ? 40 : 0,
        cerca: ds.map((_, i) => Math.min(...h.map((q) => D[q][i])) < 3),
      });
    };
    // se para el tiempo: primero un futuro entero, luego todos los demás, y sigue
    const congela = () => {
      if (pelicula) preparaG();
      acto = 3;
      tActo = tUnico = 0;
      unico = null;
      sueltos = 0;
      if (ensayo === 2) {
        ensayo = 3;
        tCon = ahora;
        fija(1200);
      }
      limpia();
      registro = [];
      previo = [];
      ultValor = 0;
      ultK = -1;
      espera = 1;
      orbita.a = 0;
      encara([]);
    };
    const descongela = () => {
      if (unico?.fin) numS = numV = Math.max(1, Math.round((unico.k + unico.n - ahora) * PASO));
      if (quieta()) espera = 0;
      acto = 5;
      reserva = [];
      lento = calmado ? 0 : 0.8;
      suena('pone');
      for (const h of visH) onda(h[0], h[1], 1.1, 9);
    };
    const sinActo = () => {
      if (quieta()) espera = 0;
      acto = 0;
      for (const s of reserva) siembra(s);
      reserva = [];
    };
    const presenta = (dt) => {
      tActo += dt;
      if (acto === 3) {
        if (!unico) {
          const g = guias.find((g) => g.m);
          if (g && tActo > 0.45 && ((g.fin && sims > 300) || tActo > 2)) {
            unico = g;
            g.v = 1;
            tUnico = 0;
            encara(g.P);
          } else if (tActo > 5) descongela();
          return;
        }
        const a = tUnico;
        tUnico += dt;
        for (const x of [0.1, 0.45, 0.8, 1.15]) if (a < x && tUnico >= x) suena('paso', x);
        if (a < CRECE && tUnico >= CRECE && unico.fin) {
          suena('pone');
          const [x, y] = llegada(unico);
          for (let i = 0; i < 34; i++) {
            const a = azar.f() * 6.283,
              b = azar.f() * 3 - 1.5,
              v = 0.8 + azar.f() * 2.2;
            suelto.push({
              x,
              y,
              z: 0.42 + altura(unico.k + unico.n - ahora),
              vx: Math.cos(a) * Math.cos(b) * v,
              vy: Math.sin(a) * Math.cos(b) * v,
              vz: Math.sin(b) * v + 1,
              r: 0.03 + 0.07 * azar.f(),
              l: 1,
              q: 0.4 + azar.f() * 0.5,
            });
          }
        }
        if (a < CRECE + CAE && tUnico >= CRECE + CAE) {
          const [x, y] = llegada(unico);
          onda(x, y, 1.3, 9);
          suena('ellas');
        }
        if (tUnico > CRECE + CAE + (pelicula ? 1.5 : 0.85)) {
          acto = 4;
          tActo = 0;
        }
      } else {
        const n = Math.min(NHEB / 4 - 8, 2 ** (tActo * (pelicula ? 3.4 : 4.6))) + tActo * 3;
        while (sueltos < n && reserva.length) {
          const s = reserva.shift();
          siembra(s);
          suena('gota', s);
          sueltos++;
        }
        if (tActo > (pelicula ? 4.5 : 2.6)) descongela();
      }
    };
    const CRECE = 1.6,
      CAE = 0.65,
      llegada = (g) => [px[g.c[g.n * 4 + 3]], py[g.c[g.n * 4 + 3]]];
    // cuánto se ve ya del futuro que está creciendo, en pasos
    const crecido = (g) =>
      acto === 1 || acto === 2
        ? 0
        : acto !== 3
          ? 1e9
          : g !== unico
            ? 0
            : tUnico >= CRECE
              ? 1e9
              : (g.k + g.n - ahora + 1) * suave(tUnico / CRECE);
    // cuántos futuros imagina antes de moverse. 0: solo la red, por instinto
    const fija = (n) => {
      if (n === fut) return;
      fut = n;
      manda({ t: 'futuros', n });
      pinta2();
      boton();
    };
    const imagina = (n) => {
      const era = fut;
      n = lim(Math.round(n), 0, 1200);
      if (n === era) return;
      fija(n);
      limpio = false;
      limpia();
      registro = [];
      ultValor = 0;
      ultK = -1;
      previo = [];
      if (modo !== 'juego') return;
      if (!n) {
        tSin = ahora;
        tCon = -1;
        campoM.fill(0);
        finPrev = 0;
        vSola = 0;
        suena('quita');
        for (const h of visH) onda(h[0], h[1], -0.7, 9);
        di(medida() ? 'sin' : 'sinx', ensayo === 2 ? 9 : 5);
      } else if (!era) {
        tCon = ahora;
        suena('pone');
        lento = calmado ? 0 : 0.8;
        for (const h of visH) onda(h[0], h[1], 1.1, 9);
        if (n === 1200) di(medida() ? 'con' : 'conx', 3.6);
      }
      if (n && n < 1200) {
        $('.decide-tope').textContent = es(n);
        di('poco', 4);
      } else if (n && era) textoFijo = 0;
    };
    const caza = (suicida) => {
      cap = { x: px[P], y: py[P], t: suicida ? k : k - 1 + DEL + 2 };
      modo = 'cayendo';
    };
    const elige = () => {
      // hacia dónde va la luz naranja: el visitante señala un sitio y ella corre por el camino más
      // corto
      let obj = null;
      const tx = (teclas.ArrowRight || teclas.d ? 1 : 0) - (teclas.ArrowLeft || teclas.a ? 1 : 0),
        ty = (teclas.ArrowUp || teclas.w ? 1 : 0) - (teclas.ArrowDown || teclas.s ? 1 : 0);
      if (tx || ty) {
        let b = -1e9,
          r = P;
        for (const v of vec[P]) {
          const s = (px[v] - px[P]) * tx + (py[v] - py[P]) * ty - (v === P ? 0.3 : 0);
          if (s > b) {
            b = s;
            r = v;
          }
        }
        return r;
      }
      if (auto || !puntero) return auto ? -1 : P;
      obj = aMundo(puntero[0], puntero[1]);
      let o = 0,
        b = 1e9;
      for (let i = 0; i < N; i++) {
        const q = (px[i] - obj[0]) ** 2 + (py[i] - obj[1]) ** 2;
        if (q < b) {
          b = q;
          o = i;
        }
      }
      let r = P,
        m = 1e9;
      for (const v of vec[P]) {
        const s = D[o][v] * 10 + Math.hypot(px[v] - obj[0], py[v] - obj[1]);
        if (s < m) {
          m = s;
          r = v;
        }
      }
      return r;
    };
    const avanzaPartida = (dt) => {
      lento = Math.max(0, lento - dt);
      ritmo += ((lento > 0 ? 0.16 : 1) - ritmo) * (1 - Math.exp(-dt * (lento > 0 ? 14 : 4)));
      const dp = (dt * ritmo) / PASO;
      if (turno === 1) {
        tTurno += dt;
        if (tTurno > (calmado ? 9 : 7) && $('.decide-dentro').hidden) {
          auto = true;
          espera = 4;
          acabaTurno(true);
        }
        return;
      }
      if (turno === 2) {
        const s = Math.floor(ahora * PASO);
        escribe($('.decide-llevas'), es(s));
        $('.decide-llevas+i').hidden = s === 1;
        escribe(
          $('.decide-esp'),
          fut ? 'La IA te espera en el anillo.' : 'Sin imaginar, va por instinto.',
        );
      }
      if (modo === 'juego' && encendido) {
        if (parado) return;
        if (quieta()) return presenta(dt);
        if (espera > 0) {
          espera -= dt;
          if (espera <= 0 && acto === 1) {
            if (suerte) congela();
            else acto = 2;
          }
          return;
        }
        if (pedido) {
          if (
            ahora < k + (pedido === 2 ? DEL + 0.3 : 0) - 0.001 ||
            (pedido === 2 && ahora < k - 0.02)
          )
            ahora = Math.min(k - 0.001, ahora + dp);
          return;
        }
        // en la presentación persigue sin imaginar, se ve que no llega, y empieza a imaginar cuando
        // la caza que queda es corta
        if (
          acto === 2 &&
          ((ahora >= (pelicula ? 22 : 20) && vSola > 14 && vSola < 28) ||
            ahora >= 28 ||
            (ahora >= (pelicula ? 16 : 11) && vSola < 10))
        )
          return congela();
        ahora += dp;
        if (fut && ahora > 1) penso = true;
        if (k % 2 === 1 && ultimasEllas[0]?.s !== k - 1 + DEL && ahora >= k - 1 + DEL) {
          pedido = 2;
          manda({ t: 'ellas' });
        } else if (ahora >= k) {
          pedido = 1;
          instantes.push({
            k,
            P,
            HH: HH.slice(),
            up: ultimaPresa,
            ue: ultimasEllas.slice(),
            nh: hist.length,
            pr: finPrev,
          });
          manda({ t: 'presa', p: elige() });
        }
        if (ahora * PASO >= 45) escapa();
      } else if (modo === 'cayendo') {
        const falta = cap.t - ahora;
        ahora += (dt / PASO) * (falta < 2.4 ? 0.45 : 1);
        if (ahora >= cap.t) {
          modo = 'fin';
          tFin = 0;
          duracion = cap.t * PASO;
          estalla();
          primera = false;
          partidas++;
          // «lo sabía»: primer instante desde el que ya no se equivocó en más de segundo y medio
          sabia = -1;
          for (let i = registro.length - 1; i >= 0; i--) {
            if (Math.abs(registro[i][1] - cap.t) * PASO > 1.5) break;
            sabia = Math.max(0, registro[i][0] * PASO);
          }
          estela = null;
          manda({ t: 'vivo', v: false });
          limpia();
          const s = sabia >= 0 && sabia < duracion - 3;
          if (!s) sabia = -1;
          $$('.decide-dur').forEach((e) => (e.textContent = es(duracion, 1)));
          $$('.decide-sab').forEach((e) => (e.textContent = es(Math.max(0, sabia), 1)));
          let fr = 'caza' + (!s ? 'dasin' : sabia <= 0 ? 'daya' : 'daa');
          if (!auto) {
            const antes = mejorH;
            if (limpio && duracion > mejorH) mejorH = duracion;
            $('.decide-rec').textContent = es(antes, 1);
            fr =
              'cazado' +
              (s
                ? sabia <= 0
                  ? 'ya'
                  : ''
                : !antes || !limpio
                  ? edad === nEdad - 1
                    ? 'sola'
                    : 'sin'
                  : duracion > antes
                    ? 'mas'
                    : 'menos');
          }
          if (!fut && !penso) fr = 'cazadapor';
          else if (fut && tCon >= 0 && (tCon - tSin) * PASO >= 3 && (cap.t - tCon) * PASO >= 2) {
            fr = 'cazadacon';
            $('.decide-trs').textContent = es((cap.t - tCon) * PASO, 1);
          }
          if (turno === 2) {
            turno = 3;
            fr = s && sabia > 0 ? 'otrasab' : 'otra';
          }
          if (!auto || !acto) di(fr, 9);
          boton();
        }
      } else if (modo === 'fin') {
        tFin += dt;
        if (tFin > (auto ? (solo ? 5.5 : 4.8) : peor ? 9 : 7)) {
          if (turno === 3) {
            if ($('.decide-dentro').hidden) acabaTurno(true);
            return;
          }
          if (solo && auto) {
            if (
              luego === null &&
              !apagada &&
              fut === 1200 &&
              medida() &&
              !document.documentElement.classList.contains('hoja')
            )
              return gListo ? abreG() : invita();
            const f = solo;
            solo = pelicula = null;
            queueMicrotask(f);
          }
          nuevo(0);
        }
      } else if (modo === 'libre') {
        tFin += dt;
        if (tFin > 6.5) {
          if (turno === 3) {
            if ($('.decide-dentro').hidden) acabaTurno(true);
            return;
          }
          nuevo(0);
        }
      }
    };
    const escapa = () => {
      suena('libre');
      modo = 'libre';
      tFin = 0;
      if (turno === 2) turno = 3;
      duracion = ahora * PASO;
      primera = false;
      estela = null;
      manda({ t: 'vivo', v: false });
      limpia();
      onda(visP[0], visP[1], 1.4, 9);
      $$('.decide-dur').forEach((e) => (e.textContent = es(duracion, 0)));
      di(auto ? 'huyo' : turno === 3 ? 'ganas' : !fut ? 'libre3' : apagada ? 'libre2' : 'libre', 7);
      boton();
    };
    const estalla = () => {
      suena('caza');
      if (!auto && MOV) navigator.vibrate?.([30, 40, 90]);
      onda(cap.x, cap.y, 2.6, 10);
      for (let i = 0; i < 130; i++) {
        const a = azar.f() * 6.283,
          b = azar.f() * 1.5,
          v = 1.2 + azar.f() * 6;
        suelto.push({
          x: cap.x,
          y: cap.y,
          z: 0.4,
          vx: Math.cos(a) * Math.cos(b) * v,
          vy: Math.sin(a) * Math.cos(b) * v,
          vz: Math.sin(b) * v * 1.3,
          r: 0.04 + 0.13 * azar.f() ** 2,
          l: 1,
          q: 0.6 + azar.f() * 1.2,
        });
      }
    };
    // vuelve al momento en que el visitante perdió más tiempo y deja seguir desde ahí
    const olvida = () => {
      previo = [];
      ultValor = 0;
      ultK = -1;
      finPrev = 0;
      instantes = [];
      peor = null;
    };
    const vuelve = () => {
      if (modo !== 'fin' || !peor) return;
      const s = peor;
      if (tCon > s.k) tCon = tSin = -1;
      estela = null;
      hist.length = s.nh;
      registro = [];
      limpia();
      instantes = instantes.filter((q) => q.k < s.k);
      peor = null;
      P = s.P;
      HH = s.HH.slice();
      if (apagada) HH[2] = HH[1];
      limpio = false;
      k = s.k;
      ahora = s.k - 0.001;
      ultimaPresa = s.up;
      ultimasEllas = s.ue.slice();
      cap = null;
      pedido = 0;
      finPrev = fut ? s.pr : 0;
      sabia = -1;
      ultK = -1;
      ultValor = 0;
      ultFallo = ahora;
      espera = 1.5;
      auto = false;
      ultimoToque = T + 3;
      onda(px[P], py[P], 1, 9);
      manda({
        t: 'mundo',
        W,
        H: A,
        libre,
        h: HH,
        p: P,
        k,
        tipo: k % 2 === 1 ? 2 : 0,
        vivo: true,
        fut,
        gemela: apagada,
      });
      modo = 'juego';
      di('vuelta', 3.2);
      boton();
    };
    // quitarle un cuerpo: el tercero pasa a ser gemelo del segundo y deja de aportar nada
    const apaga = (i) => {
      if (modo !== 'juego') {
        apagada = !apagada;
        solo = null;
        ultimoToque = T;
        boton();
        return;
      } // tras la caza, vale para la partida siguiente
      if (pedido) {
        alLlegar = () => apaga(i);
        return;
      }
      sinActo();
      limpio = false;
      solo = null;
      ultimoToque = T;
      suena(apagada ? 'pone' : 'quita');
      if (!apagada) {
        for (const v of [HH, visH, ultimasEllas, luzH, sat]) {
          const q = v[i];
          v[i] = v[2];
          v[2] = q;
        }
        Object.assign(sombra, { x: visH[2][0], y: visH[2][1], f: 1 });
        onda(sombra.x, sombra.y, 1.2, 8);
        apagada = true;
        HH[2] = HH[1];
        ultimasEllas[2] = ultimasEllas[1] && { ...ultimasEllas[1], i: 2 };
        luzH[2] = 0;
      } else {
        apagada = false;
        visH[2] = visH[1].slice();
        sat[2].length = 0;
        luzH[2] = 0;
        sombra.f = 0;
        onda(visH[1][0], visH[1][1], 1.2, 8);
      }
      limpia();
      registro = [];
      olvida();
      const ti = k % 2 === 1 ? (ultimasEllas[0]?.s === k - 1 + DEL ? 2 : 1) : 0;
      manda({
        t: 'mundo',
        W,
        H: A,
        libre,
        h: HH,
        p: P,
        k,
        tipo: ti,
        vivo: true,
        fut,
        gemela: apagada,
      });
      di(apagada ? 'apaga' : 'enciende', 4.5);
      boton();
    };

    // ---------- cámara ----------
    const FOV = 0.36,
      cam = {
        yaw: 0,
        inc: 0.62,
        x: 0,
        y: 0,
        z: 0,
        dist: 26,
        des: 0,
        alto: 0,
        zs: 0.62,
        lej: 10,
        vista: 20,
      };
    const ejes = () => {
      const a = cam.yaw,
        b = cam.inc,
        ca = Math.cos(a),
        sa = Math.sin(a),
        cb = Math.cos(b),
        sb = Math.sin(b);
      return [ca, sa, 0, -sa * cb, ca * cb, sb, sa * sb, -ca * sb, cb];
    };
    const vistaC = () => {
      const g = ejes(),
        d = cam.dist;
      return {
        g,
        ojo: [cam.x + g[6] * d, cam.y + g[7] * d, cam.z + g[8] * d],
        foco: [2 / FOV / (RW / RH), 2 / FOV],
        desp: [0, cam.des],
      };
    };
    const pro = (x, y, z, c = vistaC()) => {
      const d = [x - c.ojo[0], y - c.ojo[1], z - c.ojo[2]],
        g = c.g,
        q = [0, 1, 2].map((i) => g[i * 3] * d[0] + g[i * 3 + 1] * d[1] + g[i * 3 + 2] * d[2]),
        v = -q[2];
      return [
        (((q[0] * c.foco[0]) / v + c.desp[0] + 1) / 2) * CW,
        ((1 - ((q[1] * c.foco[1]) / v + c.desp[1])) / 2) * CH,
        (c.foco[1] / v) * CH * 0.5,
      ];
    };
    const aMundo = (cx, cy) => {
      const c = vistaC(),
        u = ((cx / CW) * 2 - 1 - c.desp[0]) / c.foco[0],
        v = (1 - (cy / CH) * 2 - c.desp[1]) / c.foco[1],
        g = c.g,
        r = [g[0] * u + g[3] * v - g[6], g[1] * u + g[4] * v - g[7], g[2] * u + g[5] * v - g[8]],
        q = (0.3 - c.ojo[2]) / r[2];
      return [c.ojo[0] + r[0] * q, c.ojo[1] + r[1] * q];
    };
    const encaja = (inc, yaw, m) => {
      // distancia y desplazamiento para que el tejido quepa entre los márgenes m (arriba, abajo,
      // lados) en fracción de pantalla
      const g0 = { ...cam };
      cam.inc = inc;
      cam.yaw = yaw;
      cam.x = cam.y = cam.z = 0;
      cam.des = 0;
      let a = 6,
        b = 260,
        y0 = 0,
        y1 = 1;
      const bx = W / 2 + 0.1,
        by = (A / 2) * 0.866 + 0.1;
      for (let i = 0; i < 22; i++) {
        cam.dist = (a + b) / 2;
        const c = vistaC();
        let l = 1e9,
          r = -1e9;
        y0 = 1e9;
        y1 = -1e9;
        for (const [x, y] of [
          [-bx, -by],
          [bx, -by],
          [-bx, by],
          [bx, by],
        ]) {
          const q = pro(x, y, 0, c);
          l = Math.min(l, q[0] / CW);
          r = Math.max(r, q[0] / CW);
          y0 = Math.min(y0, q[1] / CH);
          y1 = Math.max(y1, q[1] / CH);
        }
        if (r - l > 1 - 2 * m[2] || y1 - y0 > 1 - m[0] - m[1]) a = cam.dist;
        else b = cam.dist;
      }
      const d = b,
        cen = (y0 + y1) / 2,
        obj = (m[0] + 1 - m[1]) / 2;
      Object.assign(cam, g0);
      return { dist: d, des: (cen - obj) * 2 };
    };
    let planos = {};
    const encuadra = () => {
      sec.style.setProperty('--decide-alto', $('.decide-mandos').offsetHeight + 'px');
      const v = CW / CH < 0.8;
      const alto = (CH - $('.decide-mandos').offsetTop) / CH;
      planos = {
        juego: encaja(
          v ? 0.52 : 0.7,
          0,
          v ? [Math.max(0.15, 138 / CH), 0.2, 0.05] : [0.22, 0.13, 0.05],
        ),
        mando: encaja(
          v ? 0.52 : 0.7,
          0,
          v ? [Math.max(0.13, 138 / CH), alto + 0.1, 0.06] : [0.19, alto + 0.035, 0.07],
        ),
        v,
      };
    };
    const medio = (i) => (visP[i] * 2 + visH[0][i] + visH[1][i] + visH[2][i]) / 5;
    const contempla = () => parado || (modo === 'juego' && quieta());
    // dónde poner la cámara para que quepan los cuatro cuerpos y el futuro entero, dejando sitio a
    // la frase
    const encara = (P) => {
      const v = planos.v,
        g0 = { ...cam },
        n = unico ? unico.k + unico.n - ahora : 28,
        lej = 17,
        zs = (v ? 0.62 : 0.47) * lim(34 / Math.max(14, n), 0.8, 1.5),
        pts = [visP, ...visH].map((p) => [p[0], p[1], 0]);
      for (const l of P)
        for (let i = 0; i < l.length; i += 4)
          if (l[i][2] > ahora) pts.push([l[i][0], l[i][1], l[i][2] - ahora]);
      if (!P.length) for (const p of pts.slice()) pts.push([p[0], p[1], n]);
      if (unico) pts.push([...llegada(unico), 0]);
      const m = [
          v ? 0.15 : 0.13,
          1 - lim($('.decide-voz').offsetTop / CH, 0.5, 0.86) + 0.02,
          v ? 0.1 : 0.14,
        ],
        inc = v ? 0.98 : 0.96,
        yaw = marco?.yaw ?? lim(-visP[0] / W, -0.3, 0.3) * 0.8;
      Object.assign(cam, { lej, zs, inc, yaw, z: 0, des: 0, x: medio(0), y: medio(1) });
      let d = 26;
      for (let r = 0; r < 3; r++) {
        let a = 8,
          b = 150,
          q;
        for (let i = 0; i < 18; i++) {
          cam.dist = (a + b) / 2;
          const k = vistaC();
          let l = 1e9,
            r = -1e9,
            y0 = 1e9,
            y1 = -1e9;
          for (const p of pts) {
            const z = pro(p[0], p[1], 0.42 + altura(p[2]), k);
            l = Math.min(l, z[0] / CW);
            r = Math.max(r, z[0] / CW);
            y0 = Math.min(y0, z[1] / CH);
            y1 = Math.max(y1, z[1] / CH);
          }
          q = [l, r, y0, y1];
          if (r - l > 1 - 2 * m[2] || y1 - y0 > 1 - m[0] - m[1]) a = cam.dist;
          else b = cam.dist;
        }
        d = b;
        const f = (((q[0] + q[1]) / 2 - 0.5) * 2 * d) / vistaC().foco[0],
          g = ejes();
        cam.x += g[0] * f;
        cam.y += g[1] * f;
        cam.des += ((q[2] + q[3]) / 2 - (m[0] + 1 - m[1]) / 2) * 2;
      }
      marco = { inc, yaw, dist: d, des: cam.des, x: cam.x, y: cam.y, z: 0, lej, zs, vista: 44 };
      Object.assign(cam, g0);
    };
    let quietoYa = false;
    const mueveCamara = (dt) => {
      const cq = contempla();
      if (cq !== quietoYa) {
        quietoYa = cq;
        manda({ t: 'quieto', v: cq });
      }
      const v = planos.v,
        j = auto ? planos.juego : planos.mando;
      let o = {
          inc: v ? 0.52 : 0.7,
          yaw: 0.05 * Math.sin(T * 0.17),
          dist: j.dist,
          des: j.des,
          x: 0,
          y: 0,
          z: 0,
          lej: v ? 5.4 : 5.6,
          vista: 19,
        },
        vel = 3.4;
      if (modo === 'juego' || modo === 'cayendo') {
        if (!calmado) {
          o.yaw -= lim(visP[0] / W, -0.5, 0.5) * (v ? 0.05 : 0.13);
          o.x = visP[0] * (v ? 0.02 : 0.06);
          o.y = visP[1] * 0.05;
        }
        cercaF +=
          ((lento > 0 ? 1 : modo === 'cayendo' ? 0.8 : 0) - cercaF) * (1 - Math.exp(-dt * 5));
        if (!calmado) {
          o.dist *= 1 - 0.3 * cercaF;
          o.x += (visP[0] - o.x) * 0.62 * cercaF;
          o.y += (visP[1] - o.y) * 0.62 * cercaF;
          o.inc += 0.12 * cercaF;
        }
      } else cercaF *= 1 - dt * 2;
      if (quieta() && marco && !parado) {
        orbita.a += dt;
        o = {
          ...marco,
          yaw: marco.yaw + (calmado ? 0 : 0.05 * Math.min(4, orbita.a) * (marco.yaw > 0 ? -1 : 1)),
        };
        vel = 2.6;
      } else if (contempla()) {
        orbita.a += dt;
        const alza = finPrev ? lim(38 / Math.max(18, finPrev - ahora), 1, 1.2) : 1;
        o = {
          inc: lim((v ? 1.06 : 1.16) + orbita.i, 0.25, 1.45),
          yaw: orbita.y + (orbita.t ? 0 : orbita.a * 0.15),
          dist: j.dist * (v ? 1.3 : auto ? 1.42 : 1.5),
          des: v ? (auto ? -0.26 : 0.04) : auto ? -0.44 : -0.22,
          x: medio(0) * (v ? 0.8 : 0.4),
          y: medio(1) * (v ? 0.8 : 0.4),
          z: 5,
          lej: 17 * alza,
          zs: 0.62 * alza,
          vista: 44,
        };
        vel = parado ? 3.2 : 1.7;
      } else if (!parado) orbita = { y: cam.yaw, i: 0, a: 0, t: 0 };
      if (gran) {
        o.zs = 0.26;
        vel = gran.t < 3 ? 1.9 : 3;
        o.yaw =
          0.05 * Math.sin(T * 0.17) -
          (calmado ? 0 : lim(visP[0] / W, -0.5, 0.5) * (v ? 0.05 : 0.1));
        if (!calmado) {
          o.x = visP[0] * 0.03;
          o.y = visP[1] * 0.03;
        }
      }
      if (modo === 'fin' && deFrente()) {
        vel = 2;
      } else if (modo === 'fin' || modo === 'libre') {
        const q = suave((tFin - 0.3) / 2.4);
        o = {
          inc: mez(o.inc, v ? 1.12 : 1.2, q),
          yaw: o.yaw + q * (0.35 + tFin * 0.13),
          dist: mez(
            j.dist * 0.8,
            j.dist * (v ? 1.5 : 1.3) * lim(0.72 + duracion * 0.028, 0.8, 1),
            q,
          ),
          des: mez(j.des, v ? (auto ? 0.02 : 0.2) : auto ? -0.02 : 0.16, q),
          x: mez(cap ? cap.x * 0.5 : 0, 0, q),
          y: mez(cap ? cap.y * 0.5 : 0, 0, q),
          z: mez(0, -3.4, q),
          lej: 9.5,
          vista: 20,
        };
        vel = 4.4;
      }
      if (acto === 5 && modo === 'juego' && ahora - tCon < 9) vel = 5.4;
      o.zs ??= 0.62;
      const f = 1 - Math.exp(-dt * vel);
      for (const n of ['inc', 'yaw', 'dist', 'des', 'x', 'y', 'z', 'lej', 'zs', 'vista'])
        cam[n] += (o[n] - cam[n]) * f;
    };

    // ---------- rótulos pegados a lo que nombran ----------
    const etis = [...$$('.decide-eti')];
    let teT = -9,
      teC = [0, 0];
    const topeCab = (x) => {
      if (T - teT > 0.5 || T < teT) {
        teT = T;
        const r = cv.getBoundingClientRect(),
          v = (e) => {
            const b = e && getComputedStyle(e).visibility !== 'hidden' && e.getBoundingClientRect();
            return b && b.width ? b : null;
          },
          h = v(document.querySelector('body>header')),
          q = v(document.getElementById('quita')),
          d = v(document.getElementById('directo'));
        teC = [
          Math.max(h ? h.bottom - r.top : 0, d ? d.bottom - r.top : 0, 14) + 4,
          q ? q.right - r.left + 12 : 0,
          q ? q.bottom - r.top - 6 : 0,
        ];
      }
      return Math.max(teC[0], x < teC[1] ? teC[2] : 0);
    };
    const rotulo = (i, txt, x, y, z, ve, izq) => {
      const e = etis[i],
        q = ve && pro(x, y, z);
      if (
        ve &&
        ((i < 2 && q[1] < 62) ||
          (i < 3 && izq < 2 && tapa(q[0] + (izq ? -e.offsetWidth - 14 : 14), q[1], e.offsetWidth)))
      )
        ve = false;
      e.classList.toggle('decide-si', !!ve);
      if (!ve) return;
      if (e.textContent !== txt) e.textContent = txt;
      const w = e.offsetWidth;
      if (izq === 3) {
        const y = q[1] + q[2] * 0.95 + 4,
          a = tapa(q[0] - w / 2, y + 12, w),
          X = lim(q[0] - w / 2, 8, CW - w - 8),
          Y = a ? q[1] - q[2] * 0.95 - 28 : y;
        if (cajaN && X < cajaN[2] && X + w > cajaN[0] && Y < cajaN[3] && Y + 20 > cajaN[1]) {
          e.classList.remove('decide-si');
          return;
        }
        e.style.transform = `translate(${lim(q[0] - w / 2, 8, CW - w - 8).toFixed(1)}px,${(a ? q[1] - q[2] * 0.95 - 28 : y).toFixed(1)}px)`;
        return;
      }
      if (i > 2 || izq === 2) {
        if (i > 3) {
          const a = cerca.some(
            ([x, y]) =>
              Math.abs(x - q[0]) < w * 0.5 + 30 && Math.abs(y - q[1] - q[2] * 1.05 - 14) < 24,
          );
          if (a) {
            e.classList.remove('decide-si');
            return;
          }
          cerca.push([q[0], q[1] + q[2] * 1.05 + 14]);
        } else if (i === 3)
          cerca = [
            [q[0], q[1] - q[2] * 1.05 - 14],
            [q[0], q[1]],
          ];
        const X = lim(q[0] - w / 2, 8, CW - w - 8),
          te = topeCab(X),
          ar = q[1] - q[2] * 1.05 - 24,
          ab = q[1] + q[2] * 1.05 + 4;
        e.style.transform = `translate(${X.toFixed(1)}px,${(izq && ar >= te ? ar : Math.max(te, ab)).toFixed(1)}px)`;
        return;
      }
      const tope = CW - w - (CW > 700 ? 76 : 12);
      e.style.transform = `translate(${lim(izq ? q[0] - w - 14 : i === 2 && q[0] + 14 > tope ? q[0] - 1.6 * q[2] - w - 14 : q[0] + 14, 12, tope).toFixed(1)}px,${(q[1] - 10).toFixed(1)}px)`;
    };
    let verT = 0,
      cerca = [],
      cajaT = -9,
      caja = null;
    const tapa = (x, y, w) => {
      if (T - cajaT > 0.2) {
        cajaT = T;
        const p = $('.decide-voz .decide-si'),
          r = cv.getBoundingClientRect(),
          b = p && p.getBoundingClientRect();
        caja = b && [b.left - r.left, b.top - r.top, b.right - r.left, b.bottom - r.top];
      }
      return !!caja && x < caja[2] && x + w > caja[0] && y + 14 > caja[1] && y - 14 < caja[3];
    };
    // ---------- dibujo ----------
    const deFrente = () => auto && acto === 5;
    const altura = (t) =>
      t >= 0
        ? cam.lej * (1 - Math.exp((-t * cam.zs) / cam.lej))
        : -((modo === 'fin' && !deFrente()) || modo === 'libre'
            ? lim((tFin - 0.3) / 1.6, 0, 1)
            : 0) *
          7.6 *
          (-t / Math.max(12, cap ? cap.t : ahora));
    const centro = (h, t) => {
      const q = lim((t - h.s) / h.d, 0, 1);
      return [mez(px[h.a], px[h.b], q), mez(py[h.a], py[h.b], q)];
    };
    const r1 = $('#decide-edad'),
      r2 = $('#decide-tope'),
      sat = [[], [], [], []],
      cola = [[], [], [], []];
    let tCola = 0;
    // de cada cien veces que el anillo dice que faltan 0, 1, 2… 8 segundos, cuántas acierta: medido
    // contra la presa perfecta, contando también las que se le escapan. Esa parte de él se dibuja
    // cerrada; cuando ya la tiene, entero
    const ACIERTA = [0.9, 0.79, 0.58, 0.41, 0.27, 0.23, 0.18, 0.16, 0.16],
      firme = (s) => {
        const q = lim(s, 0, 7.999),
          i = q | 0;
        return mez(ACIERTA[i], ACIERTA[i + 1], q - i);
      };
    const fisica = (dt) => {
      // el tejido cede bajo los cuerpos, se aparta del puntero y transmite los golpes
      const h = Math.min(dt, 1 / 30),
        q = puntero && !parado && !baja ? aMundo(puntero[0], puntero[1]) : null,
        sf = 1 - Math.exp(-dt * 7);
      if (q) {
        pm.x += (q[0] - pm.x) * sf;
        pm.y += (q[1] - pm.y) * sf;
      }
      pm.f += ((q && T - pm.t < 2.5 ? 1 : 0) - pm.f) * (1 - Math.exp(-dt * 4));
      const g = guias.find((g) => g.m && g.fin);
      if ((g && modo === 'juego') || modo === 'cayendo' || (modo === 'fin' && cap)) {
        const [x, y] = modo !== 'juego' ? [cap.x, cap.y] : llegada(g);
        if (anillo.f < 0.05) {
          anillo.x = x;
          anillo.y = y;
        }
        anillo.vx += ((x - anillo.x) * 70 - anillo.vx * 12) * h;
        anillo.vy += ((y - anillo.y) * 70 - anillo.vy * 12) * h;
        anillo.x += anillo.vx * h;
        anillo.y += anillo.vy * h;
        if (g) anillo.t = g.k + g.n;
      }
      anillo.c +=
        ((modo === 'juego' && g ? firme((g.k + g.n - ahora) * PASO) : 1) - anillo.c) *
        (1 - Math.exp(-dt * 5));
      anillo.f +=
        ((((g || modo === 'fin') &&
          ((modo === 'fin' && deFrente()) || modo === 'juego') &&
          (modo === 'fin' || espera <= 0 || acto === 4 || (acto === 3 && tUnico >= CRECE + CAE))) ||
        modo === 'cayendo'
          ? 1
          : 0) -
          anillo.f) *
        (1 - Math.exp(-dt * 5));
      const cu = [];
      for (let i = 0; i < KC; i++)
        if (luzH[i] > 0.02) cu.push([visH[i][0], visH[i][1], -0.36 * luzH[i], 0.62]);
      if (sombra.f > 0.02) cu.push([sombra.x, sombra.y, -0.5 * sombra.f, 0.5]);
      if (luzP > 0.02 && modo !== 'fin') cu.push([visP[0], visP[1], -0.3 * luzP, 0.5]);
      for (let i = ondas.length - 1; i >= 0; i--) if (T - ondas[i].t > 3.2) ondas.splice(i, 1);
      for (const i of ACT) {
        const x = FX[i],
          y = FY[i],
          o = i * 3;
        let tx = 0,
          ty = 0,
          tz = 0;
        for (const c of cu) {
          const dx = x - c[0],
            dy = y - c[1],
            d = dx * dx + dy * dy;
          if (d < 4) {
            const e = Math.exp(-d / c[3]);
            tz += c[2] * e;
            tx += dx * e * 0.22;
            ty += dy * e * 0.22;
          }
        }
        if (pm.f > 0.02) {
          const dx = x - pm.x,
            dy = y - pm.y,
            d = dx * dx + dy * dy;
          if (d < 9) {
            const e = Math.exp(-d / 1.5) * pm.f;
            tz += 0.4 * e;
            tx += dx * e * 0.2;
            ty += dy * e * 0.2;
          }
        }
        let gz = 0;
        for (const w of ondas) {
          const d = Math.hypot(x - w.x, y - w.y),
            r = (T - w.t) * w.v,
            e = (d - r) * 1.5;
          if (e > -3 && e < 3) gz += w.f * Math.exp(-e * e - (T - w.t) * 1.1) * 34;
        }
        fv[o] += ((tx - fo[o]) * 90 - fv[o] * 10) * h;
        fv[o + 1] += ((ty - fo[o + 1]) * 90 - fv[o + 1] * 10) * h;
        fv[o + 2] += ((tz - fo[o + 2]) * 90 - fv[o + 2] * 8 + gz) * h;
        fo[o] += fv[o] * h;
        fo[o + 1] += fv[o + 1] * h;
        fo[o + 2] += fv[o + 2] * h;
        if (T >= fa[i]) fr[i] += (fm[i] - fr[i]) * (1 - Math.exp(-dt * 6));
      }
      // cortejo de cada cuerpo: células con su propia inercia
      for (let b = 0; b <= KC; b++) {
        const c = b < KC ? visH[b] : visP,
          s = sat[b],
          n = b < KC ? 11 : 7;
        if (!s.length)
          for (let j = 0; j < n; j++) s.push({ x: c[0], y: c[1], z: 0.4, vx: 0, vy: 0, vz: 0 });
        for (let j = 0; j < n; j++) {
          const p = s[j],
            a = (j / n) * 6.283 + T * (1.3 + 0.25 * b) * (j % 2 ? 1 : -0.7),
            r = (b < KC ? 0.5 : 0.42) + 0.12 * Math.sin(T * 1.9 + j * 2.3 + b),
            X = c[0] + Math.cos(a) * r,
            Y = c[1] + Math.sin(a) * r,
            Z = 0.42 + 0.26 * Math.sin(a * 2 + T * 1.7 + j);
          const kk = 70 + ((j * 37) % 60);
          p.vx += ((X - p.x) * kk - p.vx * 11) * h;
          p.vy += ((Y - p.y) * kk - p.vy * 11) * h;
          p.vz += ((Z - p.z) * kk - p.vz * 11) * h;
          p.x += p.vx * h;
          p.y += p.vy * h;
          p.z += p.vz * h;
        }
      }
      tCola += dt * ritmo;
      if (tCola > 0.028) {
        tCola = 0;
        for (let b = 0; b <= KC; b++) {
          const c = b < KC ? visH[b] : visP;
          cola[b].unshift([c[0], c[1]]);
          if (cola[b].length > (b < KC ? 16 : 20)) cola[b].pop();
        }
      }
    };
    const compone = (dt) => {
      ni = nh = 0;
      const fin = modo === 'fin' || modo === 'libre',
        qf = fin ? suave((tFin - 0.3) / 1.8) : 0,
        t = ahora;
      // el pasado, por debajo del tejido: la partida entera
      if (fin) {
        if (!estela)
          estela = [0, 1, 2, 3].map((b) => {
            const l = hist.filter((h) => (b === 3 ? h.e : !h.e && h.i === b));
            return l.length
              ? curva(
                  [
                    [px[l[0].a], py[l[0].a], Math.max(0, l[0].s)],
                    ...l.map((h) => [px[h.b], py[h.b], Math.min(t, h.s + h.d)]),
                  ],
                  b,
                )
              : [];
          });
        for (let b = 0; b < 4; b++) {
          const c = estela[b],
            e = b === 3;
          for (let j = 0; j + 1 < c.length; j++) {
            const a = c[j],
              d = c[j + 1],
              z0 = altura(a[2] - t) - 0.35 * qf,
              z1 = altura(d[2] - t) - 0.35 * qf,
              on = Math.exp(-((((((a[2] * 0.05 - T * 0.5) % 1) + 1) % 1) - 0.5) ** 2) * 60);
            hilo(
              a[0],
              a[1],
              z0,
              d[0],
              d[1],
              z1,
              0.09,
              (0.35 + 0.9 * on) * qf,
              e ? 1 : 0.16,
              e ? 0.36 : 0.55,
              e ? 0.13 : 1,
            );
            for (let i = 0; i < 2; i++) {
              const q = (i + 0.5) / 2;
              pon(
                mez(a[0], d[0], q),
                mez(a[1], d[1], q),
                mez(z0, z1, q),
                (e ? 0.155 : 0.135) * qf * (0.8 + 0.3 * ruido(j * 2 + i + b * 99)),
                0.9,
                e ? 1.0 : 0,
                0.95 + 0.9 * on,
                (i * 0.37 + j * 0.13) % 1,
              );
            }
          }
        }
        if (sabia >= 0 && modo === 'fin' && !deFrente()) {
          const s = sabia / PASO,
            z = altura(s - t) - 0.35 * qf;
          const c = estela[3].find((q) => q[2] >= s) || [cap.x, cap.y];
          for (let i = 0; i < 26; i++) {
            const a = (i / 26) * 6.283 + T * 0.5;
            pon(
              c[0] + Math.cos(a) * 0.8,
              c[1] + Math.sin(a) * 0.8,
              z,
              0.075 * qf,
              1.15,
              0,
              2.2,
              i / 26,
            );
          }
        }
      }
      const nBajo = ni;
      // el tejido, encendido por lo que la red cree que aguantarías en cada sitio comparado con
      // donde estás
      const ref = campoM[P] || 20,
        rng = Math.max(24, techo - ref + 10);
      if (gran)
        for (let i = 0; i < N; i++) {
          const e = gran.te?.[i] ?? 255,
            o = e === 255 || gran.caza ? 0.13 : lim(0.74 - 0.013 * e, 0.38, 0.74);
          luzC[i] += (o - luzC[i]) * Math.min(1, dt * 7);
        }
      else
        for (let i = 0; i < N; i++) {
          campo[i] += (campoM[i] - campo[i]) * Math.min(1, dt * 8);
          const q = lim((campo[i] - ref + 10) / rng, 0, 1) ** 1.5,
            o = fin || !campoM[P] ? 0.16 : acto ? 0.16 + 0.2 * q * q : q * q * (3 - 2 * q);
          luzC[i] += (o - luzC[i]) * Math.min(1, dt * 7);
        }
      const ap = fin ? 1 - 0.4 * qf : contempla() ? 0.62 : 1,
        ra = 0.66 + 0.07 * Math.sin(T * 5),
        at = anillo.f * (0.4 + 0.6 * anillo.c);
      let vivo = false;
      for (const i of ACT) {
        const r = fr[i];
        if (r < 0.004) continue;
        const o = i * 3,
          l = luzC[fi[o]] * fw[o] + luzC[fi[o + 1]] * fw[o + 1] + luzC[fi[o + 2]] * fw[o + 2],
          x = FX[i],
          y = FY[i],
          sm = (i * 0.6180339) % 1;
        let ac = 0;
        if (at > 0.02) {
          const d = Math.hypot(x - anillo.x, y - anillo.y);
          if (d < 1.6) {
            const e = (d - ra) / 0.17;
            ac = 0.3 * at * Math.exp(-e * e);
          }
        }
        const lz = fo[o + 2] * 0.55;
        pon(
          x + fo[o],
          y + fo[o + 1],
          -0.12 + fo[o + 2] + 0.035 * Math.sin(T * 1.1 + x * 0.8 + y * 0.6),
          r * (1 + 0.05 * Math.sin(T * 1.3 + i * 2.1)),
          0.08 + 0.58 * l + Math.max(0, lz) * 0.5,
          ac,
          (0.13 + 0.5 * l * l + 0.16 * l + Math.max(0, lz) * 0.9 + ac * 0.9) * ap,
          sm,
        );
      }
      if (gran?.r) {
        const r = gran.r,
          n = Math.min(r.n, ahora);
        for (let i = 0; i < n; i++) {
          const a = r.P[i],
            b = r.P[i + 1];
          if (a === b) continue;
          const q = Math.min(1, n - i),
            e = Math.exp(-(n - i) / 16);
          hilo(
            px[a],
            py[a],
            0.22,
            mez(px[a], px[b], q),
            mez(py[a], py[b], q),
            0.22,
            0.06 + 0.05 * e,
            0.15 + 0.55 * e,
            1,
            0.36,
            0.13,
          );
        }
      }
      const nTej = ni;
      mente += (((fut && !gran?.r) || fin ? 1 : 0) - mente) * (1 - Math.exp(-dt * 4));
      // los cuerpos
      const br = [visP[0], visP[1], 0.5],
        latido = 1 + 0.05 * Math.sin(T * 5.2);
      for (let i = 0; i < KC; i++) {
        const e = 1 - Math.exp(-dt * 3.2);
        luzH[i] +=
          ((i === 2 && apagada
            ? 0
            : Tm > (acto === 1 || acto === 2 ? 0.95 + 0.2 * i : 0.5) || modo !== 'juego'
              ? 1
              : 0) -
            luzH[i]) *
          e;
      }
      luzP +=
        ((Tm > (acto === 1 ? 0.1 : 0.25) && modo !== 'fin' && !(gran && (gran.caza || !gran.va))
          ? 1
          : 0) -
          luzP) *
        (1 - Math.exp(-dt * (modo === 'fin' ? 9 : 3.6)));
      for (let b = 0; b <= KC; b++) {
        const f = b < KC ? luzH[b] * (fin ? 1 - qf * 0.3 : 1) : luzP;
        if (f < 0.02) continue;
        const q = cola[b];
        for (let j = 1; j < q.length; j++) {
          const e = (1 - j / q.length) ** 1.6;
          pon(
            q[j][0],
            q[j][1],
            0.3,
            (b < KC ? 0.23 : 0.27) * e * f,
            0.7,
            b < KC ? 0 : 0.9,
            (b < KC ? 0.55 : 0.9) * e * f,
            (j * 0.37) % 1,
          );
        }
        const c = b < KC ? visH[b] : visP,
          s = sat[b];
        pon(
          c[0],
          c[1],
          0.45,
          (b < KC ? 0.56 : 0.6 * latido) * f,
          0.98,
          b < KC ? 0 : 0.92,
          (b < KC ? 0.5 + 0.42 * mente : 1.05) * f,
          0.12 + b * 0.21,
        );
        for (let j = 0; j < s.length; j++)
          pon(
            s[j].x,
            s[j].y,
            s[j].z,
            (0.1 + 0.05 * ((j * 7) % 3)) * f,
            0.9,
            b < KC ? 0 : 0.9,
            0.72 * f,
            (j * 0.29 + b * 0.17) % 1,
          );
      }
      if (sombra.f > 0.02) {
        pon(sombra.x, sombra.y, 0.12, 0.5 * sombra.f, 0.05, 0, 0.16, 0.5);
        for (let j = 0; j < 8; j++)
          pon(
            sombra.x + Math.cos(j * 0.785) * 0.55,
            sombra.y + Math.sin(j * 0.785) * 0.55,
            0.0,
            0.12,
            0.05,
            0,
            0.12,
            j / 8,
          );
      }
      // el hilo que une a los tres: son la misma red
      lazo += ((acto || gran ? 0 : mente) - lazo) * (1 - Math.exp(-dt * 5));
      for (let i = 0; i < 3; i++) {
        const a = visH[i],
          b = visH[(i + 1) % 3],
          f = Math.min(luzH[i], luzH[(i + 1) % 3]) * (fin ? 1 - qf : 1) * lazo;
        if (f < 0.05) continue;
        const d = Math.hypot(a[0] - b[0], a[1] - b[1]),
          n = 8,
          al = 0.4 + d * 0.1;
        let u = null;
        for (let j = 0; j <= n; j++) {
          const q = j / n,
            s = [mez(a[0], b[0], q), mez(a[1], b[1], q), 0.45 + al * 4 * q * (1 - q)];
          if (u) hilo(...u, ...s, 0.045, 0.3 * f, 0.4, 0.75, 1);
          u = s;
        }
        for (let j = 0; j < 3; j++) {
          const q = (T * 0.42 + i * 0.33 + j / 3) % 1;
          pon(
            mez(a[0], b[0], q),
            mez(a[1], b[1], q),
            0.45 + al * 4 * q * (1 - q),
            0.07 * f * Math.sin(q * 3.1416),
            1.1,
            0,
            2.4 * f,
            q,
          );
        }
      }
      // lo que está calculando el árbol ahora mismo: hilos nítidos pegados a los cuerpos
      vela += ((acto === 5 ? 0.3 : acto ? 0 : 1) - vela) * (1 - Math.exp(-dt * 5));
      brillo +=
        ((acto === 5
          ? 0.2
          : acto === 4 && tActo > (pelicula ? 3.8 : 1.95)
            ? 0.06
            : acto
              ? 1
              : 0.8) -
          brillo) *
        (1 -
          Math.exp(
            -dt * (acto === 5 ? 2.2 : acto === 4 && tActo > (pelicula ? 3.8 : 1.95) ? 6 : 5),
          ));
      if (anillo.f > 0.03) {
        const r = 0.98 + 0.05 * Math.sin(T * 5);
        for (const [z, g, q] of [
          [0.2, 0.055, 1.25],
          [0.2, 0.17, 0.32],
        ])
          for (let j = 0; j < 36; j++) {
            const v = ((j / 3) | 0) * 3,
              a = ((v + (j - v) * anillo.c) / 36) * 6.2832 + T * 0.12,
              b = ((v + (j - v + 1) * anillo.c) / 36) * 6.2832 + T * 0.12;
            hilo(
              anillo.x + Math.cos(a) * r,
              anillo.y + Math.sin(a) * r,
              z,
              anillo.x + Math.cos(b) * r,
              anillo.y + Math.sin(b) * r,
              z,
              g,
              q * anillo.f,
              1,
              0.8,
              0.58,
            );
          }
      }
      const suma = 1 - Math.exp(-dt * 9),
        fl = (T * 1.3) % 1,
        horiz = Math.min(cam.vista * 1.6, 60),
        GX = gran ? 1.9 : 1;
      for (const [c, o] of VIVAS) {
        o.v += (o.m - o.v) * suma;
        const v = acto ? 0 : o.v * vela;
        if (v < 0.003) {
          if (o.m === 0 && o.v < 0.003) VIVAS.delete(c);
          continue;
        }
        if (o.de >= N || o.a >= N) continue;
        const e = o.e,
          s0 = o.du ? o.t : e ? o.t : o.t - 1 + DEL,
          du = o.du || (e ? 1 : 2);
        if (s0 + du <= t) continue;
        const f0 = Math.max(0, (t - s0) / du),
          a0 = s0 + f0 * du - t,
          a1 = s0 + du - t;
        if (a0 > horiz) continue;
        const p = Math.pow(v, 0.45),
          x0 = px[o.de],
          y0 = py[o.de],
          x1 = px[o.a],
          y1 = py[o.a],
          q0 = Math.min(1, a0 * 1.4 + 0.2) * Math.exp(-a0 / cam.vista);
        hilo(
          mez(x0, x1, f0),
          mez(y0, y1, f0),
          0.4 + altura(a0),
          x1,
          y1,
          0.4 + altura(a1),
          (0.045 + 0.1 * p) * GX,
          (0.03 + 0.62 * p) * q0 * GX,
          e ? 1 : 0.2,
          e ? 0.38 : 0.6,
          e ? 0.14 : 1,
        );
        if (gran && v > 0.02 && !(o.de === o.a))
          pon(
            x1,
            y1,
            0.4 + altura(a1),
            0.1 + 0.3 * p,
            0.98,
            e ? 0.95 : 0,
            (0.35 + 1.5 * p) * q0,
            (o.a * 0.137) % 1,
          );
        if (v > 0.09) {
          for (let b = 0; b < 2; b++) {
            const q = (b + fl) / 2,
              s = s0 + q * du - t;
            if (s < 0.15 || s > horiz) continue;
            pon(
              mez(x0, x1, q),
              mez(y0, y1, q),
              0.4 + altura(s),
              0.15 * p * Math.min(1, s),
              0.98,
              e ? 0.95 : 0,
              (0.3 + 1.2 * p) * Math.exp(-s / cam.vista),
              (o.de * 0.137 + b * 0.31) % 1,
            );
          }
        }
      }
      // la escala del tiempo: a qué altura quedan cinco y diez segundos
      verT += ((parado && modo === 'juego' ? 1 : 0) - verT) * (1 - Math.exp(-dt * 3));
      if (verT > 0.02) {
        const cu = [visP, ...visH.slice(0, apagada ? 2 : 3)],
          cx = cu.reduce((a, c) => a + c[0], 0) / cu.length,
          cy = cu.reduce((a, c) => a + c[1], 0) / cu.length,
          R = 1.8 + Math.max(...cu.map((c) => Math.hypot(c[0] - cx, c[1] - cy)));
        for (const [i, sg] of [
          [0, 5],
          [1, 10],
        ]) {
          const z = 0.42 + altura(sg / PASO);
          let u = null;
          for (let j = 0; j <= 64; j++) {
            const a = (j / 64) * 6.2832,
              q = [cx + Math.cos(a) * R, cy + Math.sin(a) * R, z];
            if (u) hilo(...u, ...q, 0.03, 0.2 * verT, 0.35, 0.65, 1);
            u = q;
          }
          rotulo(
            i,
            `dentro de ${sg} segundos`,
            cx + Math.cos(cam.yaw) * R,
            cy + Math.sin(cam.yaw) * R,
            z,
            verT > 0.4 && contempla(),
          );
        }
      } else {
        if (modo !== 'fin' || tFin < 1.6) rotulo(0);
        rotulo(1);
      }
      // el futuro que da por hecho: cuatro líneas gruesas hasta el sitio donde te cogerá
      const cerquita = acto === 5 ? lim((finPrev - t) * PASO - 1.2, 0, 1) : 1;
      for (let u = guias.length - 1; u >= 0; u--) {
        const g = guias[u],
          hasta = t + crecido(g);
        if (hasta <= t) continue;
        g.v += (g.m - g.v) * (1 - Math.exp(-dt * (g.m ? 6 : 9)));
        if (!g.m && g.v < 0.02) {
          guias.splice(u, 1);
          continue;
        }
        for (let b = 0; b < 4; b++) {
          if (b === 2 && apagada) continue;
          const c = g.P[b],
            e = b === 3;
          for (let j = 0; j + 1 < c.length; j++) {
            const a = c[j],
              d = c[j + 1];
            if (d[2] <= t) continue;
            if (a[2] >= hasta) break;
            const f = Math.max(0, (t - a[2]) / (d[2] - a[2])),
              h = Math.min(1, (hasta - a[2]) / (d[2] - a[2])),
              s0 = Math.max(a[2], t) - t,
              s1 = mez(a[2], d[2], h) - t,
              on = Math.exp(-((((((s0 * 0.09 - T * 0.9) % 1) + 1) % 1) - 0.5) ** 2) * 26);
            if (j % 2 === 0 || a[2] < g.k + (g.busca || 0) + 0.5)
              hilo(
                mez(a[0], d[0], f),
                mez(a[1], d[1], f),
                0.42 + altura(s0),
                mez(a[0], d[0], h),
                mez(a[1], d[1], h),
                0.42 + altura(s1),
                e ? 0.12 : 0.1,
                cerquita *
                  g.v *
                  (0.45 + 0.75 * on) *
                  Math.min(1, 0.25 + s0 * 0.25) *
                  Math.exp(-s0 / (cam.vista * 1.7)),
                e ? 1 : 0.42,
                e ? 0.45 : 0.8,
                e ? 0.18 : 1,
              );
            if (h < 1 || (hasta < 1e8 && j + 2 === c.length)) {
              const x = mez(a[0], d[0], h),
                y = mez(a[1], d[1], h),
                z = 0.42 + altura(s1);
              pon(x, y, z, e ? 0.44 : 0.4, 0.98, e ? 0.95 : 0, 1.5, 0.12 + b * 0.21);
              for (let i = 0; i < 5; i++) {
                const w = i * 1.257 + T * 3;
                pon(
                  x + Math.cos(w) * 0.42,
                  y + Math.sin(w) * 0.42,
                  z + 0.2 * Math.sin(w * 2),
                  0.12,
                  0.9,
                  e ? 0.9 : 0,
                  0.8,
                  (i * 0.29 + b * 0.17) % 1,
                );
              }
            }
          }
        }
        if (g.fin && hasta > 1e8 && turno !== 1 && (turno || tTurno < 6.9)) {
          const s = g.k + g.n - t,
            x = px[g.c[g.n * 4 + 3]],
            y = py[g.c[g.n * 4 + 3]];
          if (s > 0) {
            const z = 0.42 + altura(s),
              cae = acto === 3 ? lim((tUnico - CRECE) / CAE, 0, 1) ** 2 : 1;
            if (cae > 0 && cae < 1) pon(x, y, mez(z, 0.3, cae), 0.26, 1, 1.3, 2.4, 0.4);
            pon(
              x,
              y,
              z,
              0.34 * cerquita * g.v * (1 + 0.12 * Math.sin(T * 6)),
              1,
              1.5,
              2.2 * g.v,
              0.3,
            );
            hilo(
              x,
              y,
              mez(z, 0.1, cae),
              x,
              y,
              z,
              0.05,
              (quieta() ? 0.42 : 0.2) * g.v,
              1,
              0.42,
              0.16,
            );
          }
        }
      }
      for (const c of chispas) {
        const s = c.t - t;
        if (s < 0 || s > horiz) continue;
        const p = vela * Math.pow(c.w, 0.5) * Math.exp(-s / cam.vista / 1.6);
        pon(px[c.n], py[c.n], 0.42 + altura(s), 0.34 * p, 1.1, 1.5, 1.9 * p, (c.n * 0.17) % 1);
      }
      for (let i = suelto.length - 1; i >= 0; i--) {
        const s = suelto[i];
        s.l -= dt / s.q / 1.6;
        if (s.l <= 0) {
          suelto.splice(i, 1);
          continue;
        }
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        s.vx *= 1 - dt * 1.6;
        s.vy *= 1 - dt * 1.6;
        s.vz -= dt * 4;
        if (s.z < 0 && s.vz < 0) {
          s.z = 0;
          s.vz *= -0.45;
        }
        pon(s.x, s.y, s.z, s.r * Math.min(1, s.l * 2), 0.9, 1.4 * s.l, 1.6 * s.l, (i * 0.13) % 1);
      }
      return { nBajo, nTej, br };
    };
    const pinta = (dt) => {
      const n = compone(dt),
        c = vistaC();
      if (sucio) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, texE);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, NHEB, 2, gl.RGBA, gl.FLOAT, est);
        sucio = false;
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER, hdr.f);
      gl.viewport(0, 0, RW, RH);
      gl.disable(gl.BLEND);
      gl.disable(gl.DEPTH_TEST);
      gl.bindVertexArray(vacio);
      gl.useProgram(pFondo.p);
      gl.uniform2f(pFondo.u.res, RW, RH);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, datos, 0, ni * 8);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pCel.p);
      const u = pCel.u,
        ojos = (p) => {
          gl.uniform3fv(p.ojo, c.ojo);
          gl.uniformMatrix3fv(p.giro, false, c.g);
          gl.uniform2fv(p.foco, c.foco);
          gl.uniform2fv(p.desp, c.desp);
          gl.uniform1f(p.alto, RH);
        };
      ojos(u);
      gl.uniform1f(u.t, T);
      gl.uniform3f(u.brasa, n.br[0], n.br[1], 0.9);
      gl.uniform1f(u.fb, luzP);
      gl.uniform3fv(
        u.ellas,
        [0, 1, 2, 3, 4, 5].flatMap((i) =>
          luzH[i] > 0.05 ? [visH[i][0], visH[i][1], 0.9] : [99, 99, 9],
        ),
      );
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n.nTej);
      gl.blendFunc(gl.ONE, gl.ONE);
      if (maxH || calor) {
        gl.bindVertexArray(vaoE);
        gl.useProgram(pHeb.p);
        const h = pHeb.u;
        ojos(h);
        liga(pHeb, 'est', 0, texE);
        gl.uniform1f(h.ahora, ahora);
        gl.uniform1f(h.T, T);
        gl.uniform1f(h.zs, cam.zs);
        gl.uniform1f(h.lej, cam.lej);
        gl.uniform1f(h.vista, cam.vista);
        gl.uniform1f(h.brillo, brillo);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, maxH * SEG);
      }
      if (nh || calor) {
        gl.bindVertexArray(vaoH);
        gl.bindBuffer(gl.ARRAY_BUFFER, bufH);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, dh, 0, nh * 12);
        gl.useProgram(pHilo.p);
        ojos(pHilo.u);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nh);
      }
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(pCel.p);
      gl.bindVertexArray(vao);
      {
        const o = n.nTej * 32;
        gl.bindBuffer(gl.ARRAY_BUFFER, bufer);
        for (const i of [0, 1]) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, o + i * 16);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, ni - n.nTej);
        for (const i of [0, 1]) gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16);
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

    // ---------- texto ----------
    let fraseActual = '';
    const escribe = (e, t) => {
        if (e.textContent !== t) e.textContent = t;
      },
      dicho = $('.decide-dicho');
    const di = (f, seg = 0) => {
      textoFijo = seg;
      if (f === fraseActual) return;
      fraseActual = f;
      document.documentElement.classList.toggle('juega-regla', /^regla/.test(f));
      $$('.decide-voz p').forEach((p) => {
        const si = p.dataset.de === f;
        p.classList.toggle('decide-si', si);
        if (si) dicho.textContent = [...p.children].map((x) => x.textContent).join(' ');
      });
    };
    let ultValor = 0,
      ultK = -1,
      previo = [],
      numS = 0,
      numV = 0,
      numL = 1,
      cajaN = null;
    const eNum = $('.decide-num');
    const habla = (dt) => {
      textoFijo -= dt;
      const seg = Math.max(0, (finPrev - ahora) * PASO);
      // cuántos segundos cree que te quedan, pegado a la luz
      const pel = acto === 5 && anillo.t > ahora,
        segN = pel ? (anillo.t - ahora) * PASO : seg;
      if (finPrev) numS += (segN - numS) * (1 - Math.exp(-dt * 7));
      if (numV - numS > 0.62 || numS - numV > (pel ? 1.2 : 0.62)) numV = Math.round(numS);
      const ve =
        modo === 'juego' &&
        espera <= 0 &&
        !quieta() &&
        !parado &&
        finPrev > 0 &&
        seg < 19.5 &&
        !lento &&
        !tapa(...((q) => [q[0], q[1] - 20])(pro(visP[0], visP[1], 0.5)), 46);
      eNum.classList.toggle('decide-si', ve);
      if (modo === 'juego') {
        const q = pro(visP[0], visP[1], 0.5);
        const w = eNum.offsetWidth + 14,
          an = pro(anillo.x, anillo.y, 0.2),
          choca =
            anillo.f > 0.3 &&
            an[0] > q[0] &&
            an[0] - an[2] < q[0] + q[2] + w &&
            Math.abs(an[1] - q[1]) < an[2] + 16 &&
            q[0] - q[2] - w > 8,
          izq = q[0] + q[2] + w > CW || choca;
        numL += ((izq ? -1 : 1) - numL) * (1 - Math.exp(-dt * 6));
        let nx = q[0] + q[2] * 0.95 * numL - (1 - numL) * 0.5 * (w - 14),
          ny = q[1] - q[2] * 0.9;
        if (pel && an[0] + an[2] + 12 + w < CW) {
          nx = an[0] + an[2] + 12;
          ny = an[1] - 18;
        }
        cajaN = ve ? [nx - 8, ny - 6, nx + w, ny + 36] : null;
        eNum.style.transform = `translate(${nx.toFixed(1)}px,${ny.toFixed(1)}px)`;
        if (ve)
          escribe(
            eNum,
            numV < 1
              ? 'ya'
              : acto === 5
                ? (ahora - tCon < 9 ? 'la coge en ' : 'en ') + es(numV) + ' s'
                : turno === 2
                  ? `te da ${es(numV)} s más`
                  : es(numV) + ' s',
          );
      }
      {
        const t = es(Math.round(tot));
        $$('.decide-tot').forEach((e) => escribe(e, t));
      }
      if (modo === 'juego' && !parado && finPrev && espera <= 0 && k !== ultK) {
        if (ultK < 0 || k < ultK) previo = [];
        if (ultValor && ultK >= 0) previo.push([ultK, ultValor]);
        if (previo.length > 8) previo.shift();
        if (ultK >= 0 && !auto) {
          let mx = null,
            mn = null;
          for (const q of previo)
            if (q[0] >= k - 7) {
              if (!mx || q[1] > mx[1]) mx = q;
              if (q[0] >= k - 4 && (!mn || q[1] < mn[1])) mn = q;
            }
          const cae = mx ? (mx[1] - finPrev) * PASO : 0,
            sube = mn ? (finPrev - mn[1]) * PASO : 0,
            a = mx && instantes.find((q) => q.k === mx[0]);
          if (a && cae > 1.1 && (!peor || cae > peor.d)) peor = { ...a, d: cae };
          if (!turno && k > 5 && ahora - ultFallo > 45) {
            if (cae > 1.7) {
              $('.decide-menos').textContent = es(Math.round(cae));
              const q = Math.round(seg);
              $('.decide-queda').innerHTML =
                q < 1
                  ? 'Ya te tiene.'
                  : `Calcula que te queda${q > 1 ? 'n' : ''} <b class="decide-b">${es(q)}</b>.`;
              di('fallo', 2.2);
              lento = calmado ? 0 : 0.95;
              ultFallo = ahora;
              suena('fallo');
            } else if (sube > 2.2) {
              di('bien', 2.2);
              ultFallo = ahora;
            }
          }
        }
        ultK = k;
      }
      if (modo === 'juego' && finPrev) ultValor = finPrev;
      if (modo === 'fin' && auto && (tCon >= 0 || suerte) && medida() && fut === 1200 && tFin > 0.5)
        return di('examen');
      if (textoFijo > 0 || gran) return;
      if (turno && turno < 3 && modo === 'juego' && !parado)
        return di(turno === 1 ? 'ahora' : 'llevas', 1e9);
      if (parado) return di(fut >= 1200 ? 'parado' : 'quieto');
      if (modo === 'fin' || modo === 'libre') return;
      if (acto && (modo === 'juego' || modo === 'cayendo'))
        return di(
          acto === 3
            ? 'uno'
            : acto === 4
              ? 'mil'
              : acto === 5
                ? 'preve'
                : suerte || ahora < (pelicula ? 2 : 7)
                  ? pelicula
                    ? 'huye'
                    : 'tu'
                  : 'una',
        );
      if (!fut) return di(medida() ? 'sin' : 'sinx');
      if (auto) {
        guion += dt;
        const g = guion % 24;
        di(g < 9 ? 'mente' : g < 16 ? 'futuros' : apagada ? 'dos' : 'tu');
      } else di(apagada ? 'dos' : ahora < 26 ? 'juego' : 'anillo');
    };
    const pista = () => {
      {
        const ve = (acto === 1 || acto === 2) && modo === 'juego' && !parado,
          b =
            (modo === 'cayendo' && cap.t - ahora < 0.4) ||
            (modo === 'fin' && (tFin < 1.3 || deFrente()));
        if (gran?.dos) {
          const s = Math.floor((gran.caza ? gran.tf : ahora) * PASO),
            l = s < 60 ? `${s} s` : `${(s / 60) | 0} min${s % 60 ? ` ${s % 60} s` : ''}`;
          gran.caza
            ? rotulo(3, `cazada en ${l}`, cap.x, cap.y, 0.45, true, 1)
            : rotulo(3, `huye ${l}`, visP[0], visP[1], 0.45, gran.va && luzP > 0.5 && s > 0, 1);
        } else if (b) rotulo(3, 'cazada', cap.x, cap.y, 0.45, auto, 1);
        else if (quieta()) rotulo(3, 'ahora', visP[0], visP[1], 0.45, tUnico > 0.2, 1);
        else
          rotulo(
            3,
            acto === 2 &&
              ahora > 11 &&
              Math.min(...visH.map((h) => Math.hypot(h[0] - visP[0], h[1] - visP[1]))) > 2.1
              ? 'se escapa'
              : pelicula
                ? 'huye'
                : 'tú',
            visP[0],
            visP[1],
            0.45,
            ve && luzP > 0.5,
            1,
          );
        for (let i = 0; i < 3; i++)
          rotulo(4 + i, 'caza', visH[i][0], visH[i][1], 0.45, ve && luzH[i] > 0.6 && ahora < 13);
      }
      if (acto === 3 && unico && tUnico > 0.12 && tUnico < CRECE) {
        const r = Math.min(crecido(unico), unico.k + unico.n - ahora),
          l = unico.P[3],
          u = ahora + r,
          a = l.find((q) => q[2] >= u) || l.at(-1);
        return rotulo(
          2,
          `en ${Math.max(1, Math.round(r * PASO))} s`,
          a[0],
          a[1],
          0.42 + altura(r),
          r * PASO > 0.5,
          2,
        );
      }
      if (quieta() && unico?.fin && (acto === 4 ? tActo < 0.7 : tUnico >= CRECE)) {
        const [x, y] = llegada(unico),
          s = Math.max(1, Math.round((unico.k + unico.n - ahora) * PASO));
        return rotulo(
          2,
          `ahora cree que aquí, en ${s} s`,
          x,
          y,
          0.42 + altura(unico.k + unico.n - ahora),
          1,
          2,
        );
      }
      if (modo === 'fin' && deFrente() && tFin > 1.4) {
        const d = estela?.[3];
        if (d?.length > 6) {
          const m = d[(d.length * 0.35) | 0];
          return rotulo(
            0,
            'por aquí huyó',
            m[0],
            m[1],
            0,
            Math.hypot(m[0] - cap.x, m[1] - cap.y) > 2.5,
            0,
          );
        }
      }
      const fi = modo === 'fin' && sabia >= 0 && tFin > 1.7 && !deFrente();
      if (fi) {
        const s = sabia / PASO,
          c = estela?.[3]?.find((q) => q[2] >= s) || [cap.x, cap.y],
          d = estela?.[3]?.[0];
        if (d) {
          const u = altura(d[2] - ahora) - 0.35;
          rotulo(
            0,
            'el camino que hizo',
            d[0],
            d[1],
            u,
            Math.abs(pro(d[0], d[1], u)[1] - pro(c[0], c[1], altura(s - ahora) - 0.35)[1]) > 34,
            0,
          );
        }
        rotulo(
          2,
          'desde aquí ya acertaba',
          c[0] + Math.cos(cam.yaw) * 0.8,
          c[1] + Math.sin(cam.yaw) * 0.8,
          altura(s - ahora) - 0.35,
          1,
          0,
        );
      } else
        rotulo(
          2,
          auto ? 'ahora cree que aquí' : 'ahora cree que aquí',
          anillo.x,
          anillo.y,
          0.2,
          modo === 'juego' &&
            anillo.f > 0.6 &&
            espera <= 0 &&
            ((q) => q[0] > 14 && q[0] < CW - 14)(pro(anillo.x, anillo.y, 0.2)) &&
            !parado &&
            !(
              CW <= 700 &&
              acto === 5 &&
              ahora - tCon < 9.6 &&
              eNum.classList.contains('decide-si')
            ) &&
            (acto === 5 || (!lento && partidas < 3 && ahora < 40)) &&
            Math.hypot(anillo.x - visP[0], anillo.y - visP[1]) > (acto === 5 ? 3.5 : 1.7),
          3,
        );
      const e = $('.decide-pista'),
        llamada =
          turno === 1
            ? `Eres esta luz: ${matchMedia('(pointer:coarse)').matches ? 'arrástrala' : 'mueve el ratón'}`
            : (e.dataset.dice ??= e.textContent),
        v =
          turno === 1 ? tTurno > 0.5 : auto && modo === 'juego' && espera <= 0 && !parado && !solo;
      e.classList.toggle('decide-si', v);
      if (v) {
        escribe(e, llamada);
        const q = pro(visP[0], visP[1], 0.5),
          w = Math.max(90, e.offsetWidth / 2 + 10);
        e.style.left = lim(q[0], w, CW - w - (CW > 700 ? 150 : 0)) + 'px';
        const y = q[1] + q[2] * 1.3 + 26,
          m = CH - (planos.v ? 190 : 150);
        e.style.top = (y > m ? q[1] - q[2] * 1.3 - 30 : y) + 'px';
      }
    };
    const boton = () => {
      $('.decide-mandos').inert = !!gran || !!turno;
      sec.classList.toggle('decide-manda', !auto && !turno);
      $('.decide-vuelve').hidden = !(modo === 'fin' && peor && !auto);
      $('.decide-para').hidden = !$('.decide-vuelve').hidden;
      $('.decide-para').style.visibility = modo === 'fin' || modo === 'libre' ? 'hidden' : '';
      const m = CW <= 700;
      $('.decide-cuerpo').textContent = apagada
        ? m
          ? 'Tres cuerpos'
          : 'Devolvérselo'
        : m
          ? 'Dos cuerpos'
          : 'Quitarle un cuerpo';
      $('.decide-vuelve').textContent = m ? 'Deshacer' : 'Volver a tu error';
      $('.decide-ima').textContent = fut ? 'Sin imaginar' : 'Que imagine';
      $('.decide-para').textContent = parado ? 'Seguir' : m ? 'Parar' : 'Parar el tiempo';
    };

    // ---------- bucle ----------
    const cuadro = (dt, mudo) => {
      T += dt;
      Tm += dt;
      velo = Math.min(1, velo + dt / 0.35);
      if (gran) avanzaG(dt);
      else avanzaPartida(dt);
      const sig = (v, o, f) => {
          v[0] += (o[0] - v[0]) * f;
          v[1] += (o[1] - v[1]) * f;
        },
        f = 1 - Math.exp(-dt * 19 * Math.max(0.35, ritmo));
      sig(visP, ultimaPresa ? centro(ultimaPresa, ahora) : [px[P], py[P]], f);
      for (let i = 0; i < KC; i++)
        sig(visH[i], ultimasEllas[i] ? centro(ultimasEllas[i], ahora) : [px[HH[i]], py[HH[i]]], f);
      if (
        (!auto || (pelicula && !solo)) &&
        T - ultimoToque > 11 &&
        !baja &&
        !parado &&
        modo === 'juego' &&
        turno !== 1 &&
        $('.decide-dentro').hidden
      ) {
        if (turno === 2) {
          auto = true;
          ultimoToque = T;
          acabaTurno(true);
          boton();
          return;
        }
        const hoja = document.documentElement.classList.contains('hoja');
        auto = true;
        if (!hoja) solo = pelicula;
        desde = T;
        real = 0;
        guion = 0;
        if (!fut && ensayo !== 2 && !hoja) imagina(1200);
        boton();
      }
      if (solo && corre && modo === 'juego' && (T - desde > 34 || real > 48)) {
        const f = solo;
        solo = pelicula = null;
        queueMicrotask(f);
      }
      mueveCamara(dt);
      fisica(dt);
      habla(dt);
      ausculta(dt);
      pista();
      if (N) {
        if (mudo) compone(dt);
        else pinta(dt);
      }
    };
    let raf = 0,
      ta = 0,
      real = 0,
      lentos = 0,
      muestras = 0,
      corre = false;
    const bucle = (t) => {
      if (!corre) return;
      const d = (t - ta) / 1000;
      ta = t;
      if (!document.hidden) {
        real += Math.min(d, 0.5);
        if (d < 0.4) {
          muestras++;
          if (d > 0.026) lentos++;
          if (muestras > 50) {
            if (lentos > 28 && esc > 0.45) {
              esc *= 0.78;
              medidas();
            }
            muestras = lentos = 0;
          }
        }
        cuadro(lim(d, 0.001, 0.05));
      }
      raf = requestAnimationFrame(bucle);
    };

    // ---------- el mundo grande ----------
    // Aparece al final de la caza de la película: el tejido crece, a los tres cuerpos se les suman
    // otros tres y la luz corre el triple que ellos.
    // La partida se juega en directo, pero la salida es una de las que caben en la escena
    // (entrenamiento/grande/elige.mjs).
    const GR = { K: 6, V: 3, W: 30, A: 18, PASO: 0.085, FE: 1200, FP: 400, med: GRANDE };
    let wg = null,
      gListo = false,
      opsG = 0,
      gGen = 0,
      directoG = null;
    const mandaG = (d) => (directoG ? directoG.recibe(d) : wg?.postMessage(d));
    const llegaG = (d) => {
      if (d.t === 'glisto') {
        gListo = true;
        opsG = 0;
        return;
      }
      if (d.t === 'gpaso') {
        latidos.push([performance.now(), d.ops - opsG, d.sims]);
        opsG = d.ops;
      }
      if (d.t === 'groto') {
        gListo = false;
        wg?.terminate();
        wg = null;
        if (gran) salG();
        return;
      }
      if (!gran || d.g !== gGen) return;
      if (d.t === 'gsale') {
        P = d.p;
        HH = d.h;
        visP = [px[P], py[P]];
        sat[KC].length = cola[KC].length = 0;
        for (let i = 3; i < KC; i++) {
          visH[i] = [px[HH[i]], py[HH[i]]];
          sat[i].length = cola[i].length = 0;
        }
        gran.te = gran.r ? null : d.te;
        gran.te0 = d.te;
        gran.va = true;
        teje(visP[0], visP[1], 24);
        onda(visP[0], visP[1], 1.6, 16);
        pideG();
      } else if (d.t === 'gpaso') {
        gran.cola.push(d);
        gran.pide--;
        if (!d.fin) pideG();
      }
    };
    const pideG = () => {
      while (gran.pide + gran.cola.length < 4) {
        gran.pide++;
        mandaG({ t: 'paso', g: gGen, f: fut ? GR.FE : 0, q: GR.FP });
      }
    };
    const preparaG = () => {
      if (wg || directoG || gListo || typeof DECIDE_GRANDE === 'undefined' || !GR.med) return;
      const d = INICIOG();
      if (PRUEBA) {
        directoG = crearGrande(llegaG);
        return directoG.recibe(d);
      }
      const u = URL.createObjectURL(new Blob([TRABAJOG], { type: 'text/javascript' }));
      try {
        wg = new Worker(u);
        wg.onmessage = (e) => llegaG(e.data);
        wg.onerror = () => llegaG({ t: 'groto' });
        mandaG(d);
      } catch {
        wg = null;
      }
      URL.revokeObjectURL(u);
    };
    const abreG = () => {
      const v = planos.v;
      gran = {
        t: 0,
        ahora: 0,
        k: 0,
        cola: [],
        pide: 0,
        va: false,
        f: solo,
        antes: [W, A],
        caza: null,
        tCaza: 0,
        n: 0,
        te: null,
        r: null,
        dos: false,
      };
      solo = pelicula = null;
      empieza();
      VIVAS.clear();
      guias = [];
      chispas = [];
      [W, A] = v ? [GR.A, GR.W] : [GR.W, GR.A];
      const pe = DECIDE_GRANDE.peli?.[v ? 'v' : 'h'],
        q = pe?.length && pe[azar.k(pe.length)];
      usa(q ? arma(Uint8Array.from(q.c, Number), true) : genera(true));
      KC = GR.K;
      sat.splice(3, 0, [], [], []);
      cola.splice(3, 0, [], [], []);
      while (HH.length < KC) HH.push(HH[HH.length - 1]);
      while (visH.length < KC) visH.push(visH[visH.length - 1].slice());
      while (luzH.length < KC) luzH.push(0);
      HH = HH.map(() => 0);
      ultimasEllas = Array(KC).fill(null);
      if (q?.r && fut) {
        const u = new Uint16Array(Uint8Array.from(atob(q.r), (c) => c.charCodeAt(0)).buffer);
        gran.dos = true;
        gran.r = { P: u.subarray(0, q.n), E: u.subarray(q.n), n: q.n - 1, t: 0, a: 0, f: 0, q: 0 };
      }
      modo = 'gran';
      campo.fill(0);
      campoM.fill(0);
      luzC.fill(0);
      malla = 1;
      encuadra();
      boton();
      di(gran.r ? 'regla1' : 'grande1', 1e9);
      mandaG({
        t: 'mundo',
        g: ++gGen,
        W,
        H: A,
        libre,
        K: GR.K,
        vel: GR.V,
        semilla: q ? q.s : azar.k(1e9),
      });
    };
    const cierraG = () => {
      if (!gran) return null;
      const f = gran.f;
      [W, A] = gran.antes;
      gran = null;
      gGen++;
      KC = 3;
      malla = 0;
      sat.splice(3, 3);
      cola.splice(3, 3);
      visH.length = luzH.length = 3;
      HH = [0, 0, 0];
      ultimasEllas = [null, null, null];
      ultimaPresa = null;
      cap = null;
      VIVAS.clear();
      encuadra();
      return f;
    };
    // la partida de la regla: seis segundos a su paso, el resto de los dos minutos en tres, y
    // vuelta a la salida por el mismo camino
    const avanzaR = (dt) => {
      const o = gran,
        r = o.r;
      r.t += dt;
      r.q += dt;
      if (r.f === 0) {
        if (r.t > 1.6)
          r.a = Math.min(r.n, r.a + dt * mez(1 / GR.PASO, 235, suave((r.t - 4.4) / 1.1)));
        if (calmado && r.t > 5) r.a = r.n;
        if (r.a >= r.n) {
          r.f = 1;
          r.q = 0;
          di('regla2', 1e9);
        }
      } else if (r.f === 1) {
        if (r.q > (calmado ? 3.4 : 2.3) && $('.decide-dentro').hidden) {
          r.f = 2;
          r.q = 0;
        }
      } else {
        r.a = calmado ? 0 : r.n * (1 - suave(r.q / 1.2));
        if (r.q >= 1.2 || calmado) {
          o.r = null;
          o.te = o.te0;
          o.t = 0;
          ahora = 0;
          P = r.P[0];
          HH = [...r.E.subarray(0, KC)];
          ultimaPresa = null;
          ultimasEllas = Array(KC).fill(null);
          onda(px[P], py[P], 1.6, 16);
          suena('pone');
          di('red1', 1e9);
          return;
        }
      }
      const a = (ahora = r.a),
        i = Math.min(r.n - 1, a | 0),
        j = Math.min(r.E.length / KC - 1, ((a + 0.5) / GR.V) | 0);
      if (r.f === 0 && r.t < 5.2 && r.P[i + 1] !== P && i !== r.i) suena('presa');
      r.i = i;
      P = r.P[i + 1];
      ultimaPresa = { e: 1, s: i, d: 1, a: r.P[i], b: P };
      HH = [...r.E.subarray(j * KC, j * KC + KC)];
      for (let q = 0; q < KC; q++)
        ultimasEllas[q] = j
          ? { e: 0, s: GR.V * j - 0.5, d: 3, a: r.E[(j - 1) * KC + q], b: HH[q], i: q }
          : null;
    };
    const avanzaG = (dt) => {
      const o = gran;
      o.t += dt;
      if (!o.va) {
        if (o.t > 6) salG();
        return;
      }
      if (o.r) return avanzaR(dt);
      const lee1 = calmado ? 6 : 4.6,
        lee2 = calmado ? 6 : 5; // lo que se tarda en leer cada frase
      if (!o.caza && o.t > (o.dos ? 0.5 : 1.7)) {
        const d = o.cola[0];
        if (o.ahora < o.k || d || o.fin) o.ahora += dt / GR.PASO;
        if (!o.fin && o.ahora >= o.k && !d) o.ahora = o.k;
        while (!o.fin && o.cola.length && o.ahora >= (o.cola[0].ella ? o.k - 1 : o.k)) {
          const d = o.cola.shift(),
            de = P;
          o.te = d.te;
          o.n += d.sims;
          if (d.ella) {
            const s = o.k - 0.5;
            for (let i = 0; i < KC; i++)
              ultimasEllas[i] = { e: 0, s, d: 3, a: HH[i], b: d.h[i], i };
            HH = d.h;
            suena('ellas');
            for (const v of VIVAS.values()) v.m = 0;
            if (d.fl) {
              const V = new Float32Array(d.fl.buffer, 0, d.n * 3),
                U = new Uint32Array(d.fl.buffer, 0, d.n * 3);
              for (let i = 0; i < d.n; i++) {
                const a = U[i * 3 + 1],
                  b = U[i * 3 + 2],
                  q = a >>> 16,
                  luz = q === GR.K ? 1 : 0,
                  t = o.k + (a & 65535) + (luz ? 0 : -0.5),
                  c =
                    q * 2 ** 40 +
                    (a & 65535) * 2 ** 20 +
                    o.k * 2 ** 43 +
                    (b >>> 16) * 1024 +
                    (b & 1023);
                VIVAS.set(c, {
                  e: luz,
                  t,
                  du: luz ? 1 : 3,
                  de: b >>> 16,
                  a: b & 65535,
                  m: V[i * 3],
                  v: 0,
                });
              }
            }
          } else {
            P = d.p;
            ultimaPresa = { e: 1, s: o.k, d: 1, a: de, b: P };
            if (de !== P) suena('presa');
            o.k++;
          }
          if (d.fin) {
            o.fin = true;
            o.tf = d.ella ? o.k + 2.2 : o.k;
            for (const v of VIVAS.values()) v.m = 0;
          } else pideG();
        }
        if (o.fin && o.ahora >= o.tf) {
          o.caza = true;
          cap = { x: px[P], y: py[P], t: 0 };
          luzP = 0;
          estalla();
        }
      }
      ahora = o.ahora;
      if (o.caza) o.tCaza += dt;
      if (o.dos) {
        const f0 = !!fut;
        if (o.tr && o.fu !== f0) o.tr = f0 ? 0 : Math.min(o.tr, 1.4);
        if (o.fu !== f0) {
          if (o.fu !== undefined) o.tc = o.t;
          o.fu = f0;
        } // si se apaga o se enciende la imaginación a mitad, la frase cambia con ella y da tiempo a leerla
        if (o.t > 4.2 && !o.caza && !o.tr) {
          if (fut) {
            o.ram = true;
            di('ramas', 1e9);
          } else if (o.ram) di('grande4', 1e9);
        }
        if (
          o.t > (calmado ? 6 : 4.4) &&
          ((o.caza && o.tCaza > 0.9) || o.t > 13) &&
          o.t - (o.tc ?? -9) > 2.8
        ) {
          const f3 = calmado ? 5 : 3.6;
          di(fut ? ((o.tr || 0) > f3 ? 'red3' : 'red2') : 'grande4', 1e9);
          o.tr = (o.tr || 0) + dt;
          if (o.tr > (fut ? 2 * f3 + 0.2 : calmado ? 7 : 5.2) && $('.decide-dentro').hidden) salG();
        }
        return;
      }
      if (o.t > lee1 + lee2 && (o.caza || o.t > 17)) {
        di(fut ? 'grande3' : 'grande4', 1e9);
        o.tr = (o.tr || 0) + dt;
        if (o.tr > (calmado ? 7 : 5.2) && $('.decide-dentro').hidden) salG();
      } else if (o.t > lee1) di('grande2', 1e9);
    };
    const salG = () => {
      solo = cierraG();
      invita(true);
    };

    // ---------- controles ----------
    const invita = (otro) => {
      luego = solo;
      solo = pelicula = null;
      auto = false;
      nuevo(otro ? 0 : 2);
      turno = 1;
      tTurno = 0;
      mueveTot = 0;
      puntero = null;
      espera = 1e9;
      di('ahora', 1e9);
      boton();
      if (document.activeElement === document.body || document.activeElement?.closest('#ruta'))
        sec.focus({ preventScroll: true });
    };
    const acabaTurno = (si) => {
      const f = luego;
      turno = 0;
      luego = null;
      ultimoToque = T;
      if (si) {
        textoFijo = 3;
        tFin = 2;
      } else boton();
      if (f) queueMicrotask(() => f({ sigue: si }));
    };
    const renace = () => {
      let p = P;
      if (puntero) {
        const o = aMundo(puntero[0], puntero[1]);
        let m = 1e9;
        for (let i = 0; i < N; i++) {
          const v = (px[i] - o[0]) ** 2 + (py[i] - o[1]) ** 2;
          if (v < m) {
            m = v;
            p = i;
          }
        }
      }
      nuevo(2, p);
    };
    const toma = (si) => {
      ultimoToque = T;
      if (gran) return;
      if (turno === 1) {
        turno = 2;
        espera = 0.35;
        di('llevas', 1e9);
        suena('pone');
        onda(visP[0], visP[1], 1.4, 11);
        boton();
        return;
      }
      if (turno === 3) return;
      solo = null;
      if (auto) {
        auto = false;
        guion = 0;
        if (ensayo === 2) {
          ensayo = 0;
          fija(1200);
          tCon = tSin = -1;
          limpio = false;
          textoFijo = 0;
        }
        sinActo();
        if (espera > 0.6) espera = 0.6;
        if (si && modo === 'juego' && encendido && !parado) renace();
        if (modo === 'fin' || modo === 'libre') tFin = Math.max(tFin, 3.6);
        boton();
      }
    };
    const donde = (e) => {
      const r = cv.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    let baja = null;
    cv.addEventListener('pointerdown', (e) => {
      if (gran) return salG();
      const otra = turno === 3;
      if (otra) {
        if (tFin < 0.7) return;
        acabaTurno(false);
        tFin = 9;
      }
      puntero = donde(e);
      pm.t = T;
      baja = { p: puntero, t: T, m: otra ? 99 : 0 };
      try {
        cv.setPointerCapture(e.pointerId);
      } catch {}
      if (parado) {
        orbita.t = 1;
        return;
      }
      if (e.pointerType !== 'mouse' || turno === 1) toma(1);
    });
    cv.addEventListener('pointermove', (e) => {
      const p = donde(e),
        a = puntero;
      puntero = p;
      pm.t = T;
      if (baja) {
        baja.m += a ? Math.hypot(p[0] - a[0], p[1] - a[1]) : 0;
      }
      if (parado) {
        if (baja && a) {
          orbita.y -= (p[0] - a[0]) * 0.006;
          orbita.i -= (p[1] - a[1]) * 0.004;
        }
        return;
      }
      if (e.pointerType === 'mouse') {
        if (a) mueveTot += Math.hypot(p[0] - a[0], p[1] - a[1]);
        if (turno === 1 ? mueveTot > 60 : !auto || mueveTot > 220) toma(1);
      } else if (baja) toma(1);
    });
    const suelta = (e) => {
      const dedo = e.pointerType !== 'mouse',
        // con el dedo, un toque corto es para huir; cambiar el mundo, dejándolo puesto
        rato = baja ? T - baja.t : 0;
      if (
        baja &&
        e.type === 'pointerup' &&
        !parado &&
        baja.m < 9 &&
        (dedo ? rato < 1.5 : rato < 0.35) &&
        modo === 'juego' &&
        !turno
      ) {
        const q = baja.p;
        let b = -1,
          m = 30;
        for (let i = 0; i < 3; i++) {
          const s = pro(visH[i][0], visH[i][1], 0.45),
            d = Math.hypot(s[0] - q[0], s[1] - q[1]);
          if (d < Math.max(m, s[2] * 0.7) && !(i === 2 && apagada)) {
            m = d;
            b = i;
          }
        }
        if (b >= 0 && !apagada && (!dedo || rato < 0.45)) apaga(b);
        else if (!dedo || rato >= 0.45) cambiaCasilla(q);
      }
      baja = null;
      orbita.t = 0;
    };
    for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, suelta);
    const cambiaCasilla = (p) => {
      // un toque hace crecer un trozo de tejido o lo quita
      const m = aMundo(p[0], p[1]);
      let c = -1,
        b = 0.42;
      for (let i = 0; i < W * A; i++) {
        const [x, y] = sitio(i),
          q = (x - m[0]) ** 2 + (y - m[1]) ** 2;
        if (q < b) {
          b = q;
          c = i;
        }
      }
      if (
        c < 0 ||
        (libre[c] &&
          (id[c] === P ||
            HH.includes(id[c]) ||
            [ultimaPresa, ...ultimasEllas].some((h) => h && (cel[h.a] === c || cel[h.b] === c))))
      )
        return;
      const l = libre.slice();
      l[c] ^= 1;
      const n = arma(l);
      if (!n || n.n < 60 || n.n > 250 || pedido) return;
      sinActo();
      const vieja = cel.slice(),
        dif = (i) => n.i2[vieja[i]],
        h = HH.map(dif),
        q = dif(P);
      const mapa = (i) => ({ ...i, a: dif(i.a), b: dif(i.b) });
      const cC = new Float32Array(TD),
        lC = new Float32Array(TD);
      n.ce.forEach((ce, i) => {
        const o = id[ce];
        if (o >= 0) {
          cC[i] = campo[o];
          lC[i] = luzC[o];
        }
      });
      limpia();
      guias = [];
      VIVAS.clear();
      ultimaPresa = ultimaPresa && mapa(ultimaPresa);
      ultimasEllas = ultimasEllas.map((h) => h && mapa(h));
      hist = hist.map(mapa).filter((h) => h.a >= 0 && h.b >= 0);
      instantes = [];
      peor = null;
      usa(n);
      HH = h;
      P = q;
      campo = cC;
      luzC = lC;
      campoM = cC.slice();
      const [x, y] = sitio(c);
      teje(x, y, 14);
      onda(x, y, 1.1, 8);
      const ti = k % 2 === 1 ? (ultimasEllas[0]?.s === k - 1 + DEL ? 2 : 1) : 0;
      manda({
        t: 'mundo',
        W,
        H: A,
        libre,
        h: HH,
        p: P,
        k,
        tipo: ti,
        vivo: true,
        fut,
        gemela: apagada,
      });
      registro = [];
      suena('muro');
      di('muro', 2.8);
    };
    const para = (v) => {
      parado = v;
      orbita = { y: cam.yaw, i: 0, a: 0, t: 0 };
      $('.decide-para').setAttribute('aria-pressed', v);
      boton();
      textoFijo = 0;
      ultimoToque = T;
      solo = null;
    };
    $('.decide-para').addEventListener('click', () => {
      if (modo === 'juego') {
        sinActo();
        if (auto && espera > 0) espera = 0.6;
        para(!parado);
      }
    });
    $('.decide-otro').addEventListener('click', () => {
      if (parado) para(false);
      solo = null;
      nuevo(0);
      boton();
    });
    const alterna = (si) => {
      if (parado) para(false);
      sinActo();
      ultimoToque = T;
      tTurno = 0;
      solo = null;
      ensayo = 0;
      imagina(si ? 0 : 1200);
    };
    $('.decide-ima').addEventListener('click', () => alterna(!!fut));
    $('.decide-cuerpo').addEventListener('click', () => {
      if (parado) para(false);
      apaga(2);
    });
    $('.decide-vuelve').addEventListener('click', vuelve);
    r1.max = nEdad - 1;
    r1.value = edad;
    const pinta1 = () => {
        r1.style.setProperty('--decide-v', (edad / (nEdad - 1)) * 100 + '%');
        $('.decide-o1').textContent = es(FOTOS[edad].partidas);
        r1.setAttribute('aria-valuetext', es(FOTOS[edad].partidas) + ' partidas');
      },
      pinta2 = () => {
        let i = TOPES.findIndex((x) => x >= fut);
        if (i < 0) i = TOPES.length - 1;
        r2.value = i;
        r2.style.setProperty('--decide-v', (i / (TOPES.length - 1)) * 100 + '%');
        const t = fut ? es(fut) : 'ninguno';
        $('.decide-o2').textContent = t;
        r2.setAttribute('aria-valuetext', t);
      };
    pinta1();
    pinta2();
    const ponEdad = (i) => {
      olvida();
      edad = i;
      r1.value = i;
      pinta1();
      limpio = false;
      manda({ t: 'pesos', i });
    };
    r1.addEventListener('input', () => {
      ponEdad(+r1.value);
      limpia();
      registro = [];
      solo = null;
      $('.decide-par').textContent = es(FOTOS[edad].partidas);
      di(FOTOS[edad].partidas === 0 && fut ? 'cero' : 'edad', 4);
    });
    r2.addEventListener('input', () => {
      sinActo();
      solo = null;
      ensayo = 0;
      imagina(TOPES[+r2.value]);
    });
    const abre = (v) => {
      if (!v) {
        prueba?.corta();
        tTurno = 0;
        ultimoToque = T;
        if (turno === 3) tFin = Math.min(tFin, 2);
        if (gran?.tr) gran.tr = 0;
      }
      $('.decide-dentro').hidden = !v;
      $('.decide-como').setAttribute('aria-expanded', v);
      (v ? $('.decide-cierra') : $('.decide-como')).focus({ preventScroll: true });
    };
    $('.decide-como').addEventListener('click', () => abre($('.decide-dentro').hidden));
    $('.decide-cierra').addEventListener('click', () => abre(false));
    $('.decide-oido').addEventListener('click', () => ponSonido(!oido));
    const corta = new AbortController(),
      oye = { signal: corta.signal };
    tirar.push(() => {
      corta.abort();
      w?.terminate();
      wg?.terminate();
    });
    sec.tabIndex = -1;
    sec.addEventListener(
      'pointermove',
      () => {
        ultimoToque = T;
      },
      oye,
    );
    sec.addEventListener(
      'focusin',
      (e) => {
        if (e.target.closest('.decide-mandos')) toma();
      },
      oye,
    );
    sec.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Escape' && !$('.decide-dentro').hidden) return abre(false);
        if (e.target.closest('input,.decide-dentro')) return;
        if (
          turno === 3 &&
          !e.target.matches('button') &&
          /^( |Enter|Arrow.*|[wasd])$/i.test(e.key)
        ) {
          e.preventDefault();
          if (!e.repeat && tFin > 0.7) {
            acabaTurno(false);
            tFin = 9;
          }
          return;
        }
        if (e.key === ' ' && !e.target.matches('button')) {
          e.preventDefault();
          if (modo === 'juego' && !turno) para(!parado);
          return;
        }
        const n = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        if (/^(Arrow|[wasd]$)/.test(n)) {
          e.preventDefault();
          teclas[n] = 1;
          puntero = null;
          toma(1);
        }
      },
      oye,
    );
    sec.addEventListener(
      'keyup',
      (e) => {
        const n = e.key.length === 1 ? e.key.toLowerCase() : e.key;
        delete teclas[n];
      },
      oye,
    );
    addEventListener(
      'blur',
      () => {
        teclas = {};
      },
      oye,
    );
    $('.decide-texto').innerHTML = cuenta(FOTOS, es);
    $('.decide-tp').textContent = es(FOTOS[nEdad - 1].partidas);
    await pausa();
    // repite el examen aquí mismo; mientras dura, la obra espera quieta para dejarle los núcleos
    let prueba = null;
    const reanuda = () => {
      if (!sigueLuego || corre || !w) return;
      sigueLuego = false;
      corre = true;
      ta = performance.now();
      if (oido) ac?.resume();
      manda({ t: 'vivo', v: modo === 'juego' });
      raf = requestAnimationFrame(bucle);
    };
    const examina = () => {
      if (prueba) return prueba.corta();
      const b = $('.decide-examina'),
        z = $('.decide-tuyo'),
        t = z.firstElementChild;
      z.querySelector('canvas')?.remove();
      z.hidden = false;
      t.textContent = 'Inventa mundos nuevos, los resuelve enteros y juega cada partida dos veces.';
      const seguia = corre;
      detiene();
      sigueLuego = seguia;
      try {
        prueba = examen();
      } catch {
        t.textContent = 'Este navegador no deja repetirlo.';
        return reanuda();
      }
      b.textContent = 'Dejarlo';
      z.append(prueba.lienzo);
      b.scrollIntoView({ block: 'start', behavior: calmado ? 'auto' : 'smooth' });
      prueba.fin.then((r) => {
        prueba = null;
        b.textContent = 'Repetirlo con otros mundos';
        const n = r.con.hechos,
          q = r.con.cortadas;
        t.textContent = n
          ? `En ${n === 1 ? 'un mundo nuevo' : n + ' mundos nuevos'}, imaginando ha cazado ${r.con.bien} de ${n}. Sin imaginar, ${r.sin.bien} de ${n}. Ha tardado ${es(r.segundos)} segundos en tu aparato.${q && r.motivo === 'dejado' ? ` ${q === 1 ? 'Otra se ha quedado a medias y no cuenta' : `Otras ${q} se han quedado a medias y no cuentan`}.` : q ? ` ${q === 1 ? 'Otra partida no ha dado tiempo a acabarla y no cuenta' : `Otras ${q} no ha dado tiempo a acabarlas y no cuentan`}.` : ''}`
          : {
              dejado: 'Lo has dejado antes de acabar la primera partida.',
              memoria: 'Este aparato no tiene memoria libre para resolver los mundos.',
              navegador: 'Este navegador no deja repetirlo.',
            }[r.motivo] || 'No le ha dado tiempo a acabar ninguna partida.';
        reanuda();
      });
    };
    $('.decide-examina').addEventListener('click', examina);
    let tr = 0;
    const alCambiar = () => {
      clearTimeout(tr);
      tr = setTimeout(() => {
        medidas();
        const v = CW / CH < 0.8;
        if (v !== W < A && N) {
          if (gran) {
            gran.antes = v ? [11, 18] : [18, 11];
            return salG();
          }
          [W, A] = v ? [11, 18] : [18, 11];
          if (turno) {
            solo = luego;
            invita(true);
          } else if (encendido) nuevo(true);
        }
        boton();
        encuadra();
      }, 120);
    };
    addEventListener('resize', alCambiar, oye);
    cv.addEventListener('webglcontextlost', (e) => e.preventDefault(), oye);
    cv.addEventListener(
      'webglcontextrestored',
      () => {
        const f = solo || gran?.f || luego;
        rehaz(corre || sigueLuego ? { solo: !!f, alAcabar: f || undefined, azar: suerte } : null);
      },
      oye,
    );

    // ---------- arranque ----------
    await CALMA.listos(gl, [pCel, pHilo, pHeb, pFondo, pBaja, pSube, pFin]);
    await pausa();
    medidas();
    if (CW / CH < 0.8) {
      W = 11;
      A = 18;
    }
    await pausa();
    usa(genera());
    await pausa();
    encuadra();
    const planta = () => {
      const j = planos.juego;
      Object.assign(cam, {
        dist: j.dist,
        des: j.des,
        inc: planos.v ? 0.52 : 0.7,
        yaw: 0,
        x: 0,
        y: 0,
        z: 0,
        lej: 5.6,
      });
    };
    planta();
    await pausa();
    const inicio = {
      t: 'inicio',
      wasm: DECIDE_MOTOR,
      fotos: FOTOS,
      semilla: azar.k(1e9),
      edad,
      largos: MOV ? 34 : 90,
    };
    if (PRUEBA) {
      directo = crearMotor(llega);
    } else {
      const u = URL.createObjectURL(new Blob([TRABAJO], { type: 'text/javascript' }));
      try {
        w = new Worker(u);
        w.onmessage = (e) => llega(e.data);
        w.onerror = () => llega({ t: 'roto' });
      } catch {
        setTimeout(() => llega({ t: 'roto' }));
      }
      URL.revokeObjectURL(u);
    }
    let previsto = false,
      visto = false;
    const listo = manda(inicio);
    const lee = (d) => {
      const n = Math.min(6000, d.length),
        xyr = new Float32Array(n * 3),
        tono = new Float32Array(n),
        c = vistaC(),
        r = cv.getBoundingClientRect(),
        m = d.length / Math.max(1, n);
      for (let i = 0; i < n; i++) {
        const q = d[Math.floor(i * m)],
          s = pro(q[0], q[1], q[2], c);
        xyr[i * 3] = s[0] + r.left;
        xyr[i * 3 + 1] = s[1] + r.top;
        xyr[i * 3 + 2] = q[3] * s[2];
        tono[i] = lim(q[4], 0, 1);
      }
      return { n, xyr, tono };
    };
    const detiene = () => {
      corre = false;
      teclas = {};
      ac?.suspend();
      cancelAnimationFrame(raf);
      manda({ t: 'vivo', v: false });
    };
    const yo = {
      arranca(o = {}) {
        if (corre || prueba) yo.para();
        cierraG();
        if (rota) return void o.alAcabar?.();
        corre = true;
        suerte = !!o.azar;
        desde = T;
        real = 0;
        if (oido) ac.resume();
        ta = performance.now();
        turno = tTurno = 0;
        luego = null;
        solo = pelicula = o.solo && o.alAcabar ? o.alAcabar : null;
        guion = 0;
        primera = true;
        auto = true;
        tot = 0;
        if (parado) para(false);
        apagada = false;
        teclas = {};
        ensayo = 0;
        fija(1200);
        if (edad !== nEdad - 1) ponEdad(nEdad - 1);
        medidas();
        encuadra();
        planta();
        if (encendido) nuevo(previsto ? 2 : 1);
        boton();
        visto = previsto;
        velo = visto ? 1 : 0;
        previsto = false;
        cuadro(0.001);
        if (!PRUEBA) raf = requestAnimationFrame(bucle);
      },
      sonido: ponSonido,
      pulso,
      dentro: abre,
      ocupada: () => !!(gran || turno),
      sin(si) {
        if (si === undefined) return !fut;
        if (!!si === !fut && ensayo !== 2) return;
        if (auto && espera > 0) espera = 0;
        alterna(!!si);
      },
      futuros(n) {
        if (n === undefined) return fut;
        sinActo();
        ultimoToque = T;
        solo = null;
        ensayo = 0;
        if (auto && espera > 0) espera = 0;
        imagina(n);
      },
      para() {
        sigueLuego = false;
        prueba?.corta();
        detiene();
      },
      quita() {
        yo.para();
        ac?.close();
        ac = null;
        oido = false;
        corta.abort();
        clearTimeout(tr);
        w?.terminate();
        wg?.terminate();
        w = directo = wg = directoG = null;
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        sec.replaceChildren();
        sec.classList.remove('decide', 'decide-manda', 'decide-rota');
      },
      recibe: () => {
        if (gran) {
          cierraG();
          usa(genera());
        }
        medidas();
        encuadra();
        planta();
        previsto = true;
        fr.fill(0);
        const l = [];
        teje(0, 0, 0);
        for (const i of ACT) if (fr[i] > 0.02) l.push([FX[i], FY[i], -0.12, fr[i], 0.2]);
        return lee(l);
      },
      entrega: () => {
        compone(0.001);
        const l = [];
        for (let i = 0; i < ni; i++) {
          const o = i * 8;
          l.push([datos[o], datos[o + 1], datos[o + 2], datos[o + 3], datos[o + 4]]);
        }
        return lee(l);
      },
    };
    if (PRUEBA)
      window.PRUEBA_DECIDE = {
        paso: (h) => cuadro(h, true),
        ataca() {
          toma(1);
          const q = pro(px[HH[0]], py[HH[0]], 0.4);
          puntero = [q[0], q[1]];
        },
        huye() {
          toma(1);
          let b = -1,
            m = 0;
          for (let i = 0; i < N; i++) {
            const d = Math.min(...HH.map((h) => D[h][i] * 2)) - D[P][i];
            if (d > b) {
              b = d;
              m = i;
            }
          }
          const q = pro(px[m], py[m], 0.4);
          puntero = [q[0], q[1]];
        },
        async avanza(s, h = 1 / 30, ms = 26) {
          const n = Math.max(1, Math.round(s / h));
          for (let i = 0; i < n; i++) {
            directo.turno(ms, () => performance.now());
            cuadro(h, i < n - 1);
          }
          gl.finish();
        },
        listo,
        toma,
        para,
        di,
        cambiaCasilla,
        apaga,
        vuelve,
        pro,
        medidas,
        encuadra,
        cam,
        imagina,
        pulso,
        get gran() {
          return gran;
        },
        abreG,
        salG,
        preparaG,
        get e() {
          return {
            acto,
            anillo,
            cap,
            unico,
            guia: guias.find((g) => g.m),
            tActo,
            tUnico,
            modo,
            medida: medida(),
            limpio,
            fut,
            ensayo,
            tCon,
            vSola,
            auto,
            k,
            ahora,
            tot,
            sims,
            valor,
            finPrev,
            auto,
            N,
            ni,
            lista: VIVAS.size,
            hebras: hs.filter(Boolean).length,
            buscado: hs.filter((h) => h && h.b === 3).map((h) => [h.busca, h.n]),
            sabia,
            duracion,
            P,
            HH,
            px,
            py,
            vec,
            D,
            espera,
            peor,
          };
        },
        set puntero(p) {
          puntero = p;
          pm.t = T;
        },
        set auto(v) {
          auto = v;
          ultimoToque = T;
        },
        set esc(v) {
          esc = v;
          medidas();
        },
        manda,
      };
    // un dibujo de cada clase, en pequeño, antes de que se vea: así la tarjeta lo tiene todo hecho
    // al llegar
    await CALMA.calienta(
      gl,
      () => pinta(0),
      () => !corre,
    );
    calor = false;
    await pausa();
    return yo;
  }

  // ---------- el examen, en el aparato de quien mira ----------
  // Cada Worker inventa un mundo, lo resuelve entero (examen_web.cpp y resuelve.h) y juega la misma
  // partida dos veces contra la presa perfecta: imaginando 1.200 futuros por decisión y sin
  // imaginar ninguno.
  const EXAMINA = `let m;onmessage=async e=>{try{await hace(e)}catch{postMessage({t:'falta'})}};const hace=async({data:d})=>{if(d.wasm){m=(await WebAssembly.instantiate(d.wasm,{})).instance.exports;new Float32Array(m.memory.buffer,m.pesos(),m.npesos()).set(d.pesos);postMessage({t:'dame'});return}
const q=d.q;m.mundo(d.semilla,q);const W=m.ancho(),H=m.alto(),pos=()=>[...new Int32Array(m.memory.buffer,m.sal(),4)];postMessage({t:'mundo',q,W,H,libre:new Uint8Array(m.memory.buffer,m.libre(),W*H).slice()});
if(!m.empieza())throw 0;while(m.paso());
for(const con of [0,1]){const minimo=m.partida(0,con?1200:0);let r=0,tr=[pos()],a=performance.now();while(!r){r=m.juega();tr.push(pos());const b=performance.now();if(con&&(b-a>60||r)){a=b;postMessage({t:'mueve',q,con,tr});tr=[]}}if(!con)postMessage({t:'mueve',q,con,tr});
postMessage({t:'acaba',q,con,bien:r===1,turnos:new Int32Array(m.memory.buffer,m.sal(),5)[4],minimo})}postMessage({t:'dame'})};`;
  function examen(avisa, op = {}) {
    const movil = matchMedia('(pointer:coarse)').matches,
      nucleos = navigator.hardwareConcurrency || 4,
      obreros = op.obreros || Math.max(1, Math.min(movil ? 2 : 4, nucleos - 1)),
      semilla = (op.semilla ?? Math.random() * 2 ** 31) | 0,
      tope = (op.segundos || 20) * 1000,
      t0 = performance.now();
    let total = op.total || (movil ? 6 : obreros > 3 ? 24 : obreros * 6),
      dados = 0,
      fuera = false,
      raf = 0,
      resuelve;
    const P = [],
      w = [],
      vacia = () => ({ bien: 0, hechos: 0, total }),
      con = vacia(),
      sin = vacia();
    let tiempo = 0;
    const hay = () => ({ con: { ...con }, sin: { ...sin }, semilla }),
      fin = new Promise((r) => (resuelve = r));
    const cola = [],
      cierra = (motivo) => {
        if (fuera) return;
        fuera = true;
        clearTimeout(reloj);
        for (const x of w) x.terminate();
        con.cortadas = P.filter((p) => p && !p.con.r).length;
        con.total = sin.total = con.hechos;
        lienzo.setAttribute(
          'aria-label',
          `Imaginando ha cazado ${con.bien} de ${con.total}. Sin imaginar, ${sin.bien} de ${sin.total}.`,
        );
        resuelve({
          ...hay(),
          pregunta: '¿Caza a quien huye jugando perfecto?',
          unidad: 'partidas ganadas',
          mundos: con.hechos,
          motivo,
          segundos: Math.round((performance.now() - t0) / 100) / 10,
          media: con.bien ? Math.round((tiempo / con.bien) * 2) / 10 : null,
        });
      };
    // el tiempo manda: pasado el tope no empieza ningún mundo más, y a la vez y media se corta lo
    // que quede
    const reloj = setTimeout(() => cierra('tiempo'), tope * 1.5);
    const reparte = (x) => {
      if (fuera || x.roto) return;
      const queda = performance.now() - t0 < tope * 0.85 || (con.hechos < 1 && dados <= obreros);
      x.q = -1;
      if (queda && (cola.length || dados < total)) {
        x.libre = false;
        x.postMessage({ semilla, q: (x.q = cola.length ? cola.shift() : dados++) });
      } else {
        x.libre = true;
        acaba();
      }
    };
    const acaba = () => {
      if (w.length && w.every((y) => y.libre))
        cierra(w.every((y) => y.roto) ? 'memoria' : 'acabado');
    };
    // el que se queda sin memoria se aparta; su mundo lo juega otro
    const aparta = (x) => {
      if (fuera || x.roto) return;
      x.roto = x.libre = true;
      x.terminate();
      if (x.q >= 0) {
        P[x.q] = undefined;
        cola.push(x.q);
        const y = w.find((y) => y.libre && !y.roto);
        if (y) return reparte(y);
      }
      acaba();
    };
    const llega = (x, d) => {
      if (fuera) return;
      if (d.t === 'dame') reparte(x);
      else if (d.t === 'falta') aparta(x);
      else if (d.t === 'mundo') {
        P[d.q] = {
          W: d.W,
          H: d.H,
          libre: d.libre,
          con: { tr: [], k: 0, r: 0 },
          sin: { tr: [], k: 0, r: 0 },
        };
      } else if (P[d.q]) {
        const p = P[d.q][d.con ? 'con' : 'sin'];
        if (d.t === 'mueve') p.tr.push(...d.tr);
        else {
          p.r = d.bien ? 1 : 2;
          if (!d.con) return;
          const c = con;
          con.hechos++;
          sin.hechos++;
          if (P[d.q].sin.r === 1) sin.bien++;
          if (d.bien) {
            con.bien++;
            tiempo += d.turnos;
          }
          // con lo que ha tardado en las primeras, cuántas caben en el tiempo que queda
          if (c.hechos <= obreros) {
            const va = performance.now() - t0,
              caben = Math.max(
                dados,
                c.hechos +
                  Math.floor(((tope - va) / (va / Math.max(1, c.hechos / obreros))) * obreros),
              );
            if (caben < total) total = con.total = sin.total = caben;
          }
          avisa?.(hay());
        }
      }
    };
    // las partidas, en pequeño: arriba imaginando, abajo sin imaginar
    const lienzo = document.createElement('canvas'),
      g = lienzo.getContext('2d');
    lienzo.style.cssText = 'display:block;width:100%;height:auto';
    lienzo.setAttribute('role', 'img');
    lienzo.setAttribute('aria-label', 'Partidas del examen jugándose en este aparato');
    let letra = '';
    let ta = 0;
    const pinta = (t) => {
      const dt = Math.min(0.05, (t - ta) / 1000);
      ta = t;
      raf = 0;
      const an = lienzo.clientWidth;
      if (!lienzo.isConnected && fuera) return;
      raf = requestAnimationFrame(pinta);
      if (!an) return;
      letra = letra || getComputedStyle(lienzo).fontFamily;
      const d = Math.min(2, devicePixelRatio || 1),
        col =
          an < 520
            ? Math.min(6, Math.ceil(total / 2))
            : innerHeight <= 820
              ? Math.min(12, Math.max(8, total))
              : Math.min(12, Math.max(6, Math.ceil(total / 2))),
        fil = Math.ceil(total / col),
        hu = an < 520 ? 6 : 10,
        ca = (an - hu * (col - 1)) / col,
        mar = ca * 0.05,
        rot = an < 520 ? 26 : 34,
        sep = an < 520 ? 18 : 26,
        al = 2 * (rot + fil * ca + (fil - 1) * hu) + sep,
        X = Math.round(an * d),
        Y = Math.round(al * d);
      if (lienzo.width !== X || lienzo.height !== Y) {
        lienzo.width = X;
        lienzo.height = Y;
      }
      g.setTransform(d, 0, 0, d, 0, 0);
      g.clearRect(0, 0, an, al);
      let quietas = true;
      for (const [j, cual, rotulo] of [
        [0, 'con', 'Imaginando'],
        [1, 'sin', 'Sin imaginar'],
      ]) {
        const y0 = j * (rot + fil * ca + (fil - 1) * hu + sep);
        let vistas = 0,
          bien = 0;
        for (let q = 0; q < total; q++) {
          const p = P[q],
            x = (q % col) * (ca + hu),
            y = y0 + rot + ((q / col) | 0) * (ca + hu);
          if (!p) {
            g.fillStyle = '#ffffff08';
            g.beginPath();
            g.arc(x + ca / 2, y + ca / 2, 1.5, 0, 7);
            g.fill();
            continue;
          }
          const o = p[cual],
            u = o.tr.length - 1,
            falta = u - o.k;
          if (falta > 0) {
            quietas = false;
            o.k = Math.min(u, o.k + dt * (cual === 'sin' ? 170 : Math.max(16, falta * 2.2)));
          }
          const hecho = o.r && o.k >= u;
          if (hecho && (p.con.r || !fuera)) {
            vistas++;
            if (o.r === 1) bien++;
          }
          o.f = Math.min(1, (o.f || 0) + (hecho ? dt * 2.2 : 0));
          if (hecho && o.f < 1) quietas = false;
          const s = Math.min((ca - 2 * mar) / (p.W + 0.5), (ca - 2 * mar) / (p.H * 0.866 + 0.2)),
            ox = x + (ca - s * (p.W + 0.5)) / 2,
            oy = y + (ca - s * (p.H * 0.866 + 0.13)) / 2,
            cx = (c) => ox + s * ((c % p.W) + (((c / p.W) | 0) & 1 ? 1 : 0.5)),
            cy = (c) => oy + s * (0.5 + 0.866 * ((c / p.W) | 0));
          const caza = o.r === 1 ? o.f : 0,
            huye = o.r === 2 ? o.f : 0;
          g.fillStyle = caza
            ? `rgb(${mez(30, 74, caza) | 0},${mez(44, 150, caza) | 0},${mez(150, 232, caza) | 0})`
            : huye
              ? `rgb(${mez(30, 34, huye) | 0},${mez(44, 28, huye) | 0},${mez(150, 66, huye) | 0})`
              : '#1e2c96';
          g.beginPath();
          for (let c = 0; c < p.libre.length; c++)
            if (p.libre[c]) {
              const a = cx(c),
                b = cy(c);
              g.moveTo(a + s * 0.4, b);
              g.arc(a, b, s * 0.4, 0, 7);
            }
          g.fill();
          if (u < 0) continue;
          const k = Math.floor(o.k),
            e = o.tr[k],
            f = o.tr[Math.min(u, k + 1)],
            r = o.k - k;
          for (let b = 0; b < 4; b++) {
            const esP = b === 3,
              col2 = esP ? '255,166,96' : '190,236,255';
            g.lineWidth = s * 0.42;
            g.lineCap = g.lineJoin = 'round';
            g.strokeStyle = `rgba(${col2},${esP ? 0.55 : 0.4})`;
            g.beginPath();
            for (let i = Math.max(0, k - (esP ? 16 : 22)); i <= k; i++) {
              const c = o.tr[i][b];
              g.lineTo(cx(c), cy(c));
            }
            const px = mez(cx(e[b]), cx(f[b]), r),
              py = mez(cy(e[b]), cy(f[b]), r);
            g.lineTo(px, py);
            g.stroke();
            const R = s * (esP ? 0.95 : 0.85) * (esP && caza ? 1 - 0.6 * caza : 1);
            g.fillStyle = `rgba(${col2},.22)`;
            g.beginPath();
            g.arc(px, py, R * 1.6, 0, 7);
            g.fill();
            g.fillStyle = esP ? '#ffb878' : '#dff6ff';
            g.beginPath();
            g.arc(px, py, R, 0, 7);
            g.fill();
          }
        }
        g.textBaseline = 'alphabetic';
        g.font = `600 ${an < 520 ? 15 : 18}px ${letra}`;
        g.fillStyle = '#eaf4ff';
        g.textAlign = 'left';
        g.fillText(rotulo, 0, y0 + (an < 520 ? 14 : 18));
        g.textAlign = 'right';
        g.fillStyle = j ? '#ffb878' : '#9fe0ff';
        g.fillText(vistas ? `caza ${bien} de ${vistas}` : '', an, y0 + (an < 520 ? 14 : 18));
      }
      if (fuera && quietas) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };
    raf = requestAnimationFrame((t) => {
      ta = t;
      pinta(t);
    });
    const url = URL.createObjectURL(new Blob([EXAMINA], { type: 'text/javascript' })),
      wasm = CALMA.abre(DECIDE_EXAMEN),
      num = pesos()[0].valores;
    for (let i = 0; i < Math.min(obreros, total); i++) {
      let x;
      try {
        x = new Worker(url);
      } catch {
        break;
      }
      w.push(x);
      x.onmessage = (e) => llega(x, e.data);
      x.onerror = () => aparta(x);
      x.q = -1;
      x.postMessage({ wasm: wasm.buffer.slice(0), pesos: num });
    }
    fin.finally(() => URL.revokeObjectURL(url));
    if (!w.length) cierra('navegador');
    return { fin, corta: () => cierra('dejado'), lienzo, semilla };
  }

  const pesos = () => {
    const f = RED_DECIDE.fotos[RED_DECIDE.fotos.length - 1],
      q = CALMA.abre(f.b64),
      e = f.bits === 8 ? new Int8Array(q.buffer) : new Int16Array(q.buffer),
      v = new Float32Array(e.length);
    let o = 0;
    for (const [n, s] of f.bloques) {
      for (let i = 0; i < n; i++) v[o + i] = e[o + i] * s;
      o += n;
    }
    return [{ nombre: 'decide', valores: v }];
  };
  let vivo = null,
    montando = null,
    mia = 0,
    deshaz = []; // el código que se enseña es el que se compiló: exporta.py lo copia de las fuentes
  const codigo = () => [
    {
      titulo: 'Imaginar antes de moverse',
      fichero: 'decide/entrenamiento/arbol.h',
      texto: DECIDE_CODIGO.busqueda,
      mando: {
        busca: 'FUTUROS = 1200',
        min: 0,
        max: 1200,
        paso: 10,
        valor: vivo ? vivo.futuros() : 1200,
        pon(n) {
          vivo?.futuros(n);
        },
      },
    },
    {
      titulo: 'La red que valora cada futuro',
      fichero: 'decide/entrenamiento/cerebro.h',
      texto: DECIDE_CODIGO.red,
    },
  ];
  const quita = () => {
      mia++;
      montando = null;
      for (const f of deshaz.splice(0)) f();
      vivo?.quita();
      vivo = null;
    },
    pon = (s) =>
      (montando ??= (async () => {
        const yo = ++mia,
          tirar = (deshaz = [
            () => {
              s.replaceChildren();
              s.classList.remove('decide', 'decide-manda', 'decide-rota');
            },
          ]),
          pausa = async () => {
            if (CALMA.harta) await CALMA.cede();
            if (yo !== mia) throw 'fuera';
          };
        try {
          vivo = await monta(
            s,
            async (o) => {
              quita();
              if ((await pon(s)) !== false && o) vivo.arranca(o);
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
  window.PIEZAS.decide = {
    partidaGrande,
    sin(si) {
      return vivo?.sin(si);
    },
    quitado() {
      return !!vivo?.sin();
    },
    ocupada() {
      return !!vivo?.ocupada();
    },
    examen,
    pulso() {
      return vivo?.pulso?.() || { ops: 0, hilos: 0, futuros: 0 };
    },
    codigo,
    dentro(si) {
      vivo?.dentro?.(si);
    },
    monta: pon,
    arranca(o) {
      vivo?.arranca(o);
    },
    para() {
      vivo?.para();
    },
    sonido(v) {
      vivo?.sonido?.(v);
    },
    quita,
    recibe() {
      return vivo?.recibe() || nada();
    },
    entrega() {
      return vivo?.entrega() || nada();
    },
    pesos,
  };
})();
