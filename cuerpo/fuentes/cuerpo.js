// «Cuerpo»: cada trozo de la criatura lleva la misma red, y solo habla con los trozos que toca.
// Aquí está la pieza: arranca a los obreros (física y redes), junta sus cuadros, cuenta la historia
// y atiende al dedo.
// La imagen está en escena.js; la física y la red, en obrero.js y motor.js; los números entrenados,
// en red.js.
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
    const url = URL.createObjectURL(new Blob(['(' + OBRERO + ')()'], { type: 'text/javascript' })),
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
  // el encuadre abarca al cuerpo y a la pata que vuelve; si nadie toca, la cámara gira muy despacio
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
    // cables cruzados: caen, y se les pone el entrenamiento de verdad que hizo falta para volver a
    // andar. Lleva su propio reloj: tocar otra cosa no lo corta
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
    const ver = fase === 'anda' && !cuentas.roturas && tf > 1.2 && !dedo && !(modo.solo && !tocado);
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
  // si el aparato no llega a sesenta imágenes por segundo, baja la resolución; si bajarla no ayuda,
  // la devuelve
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
    // la ingeniería a la vista: quitarle los mensajes, contar lo que calcula, enseñar el código que
    // corre y abrir el panel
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
    // repite el examen aquí mismo, en otro obrero, con 96 cuerpos sorteados en este momento. Si el
    // aparato va lento, para a los 15 segundos con los que lleve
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
      if (!cuadros[0] || !esc) return { n: 0, xyr: new Float32Array(0), tono: new Float32Array(0) };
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
