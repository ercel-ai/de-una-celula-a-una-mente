// Trabajador que imagina dibujos: se crea desde un Blob y habla por mensajes (ver LEEME.md)
class Motor {
  constructor(datos, wasm, ramas = 32) {
    // wasm: base64 de las cuatro versiones, separadas por comas (o una lista de módulos sueltos)
    const c = datos.cfg;
    if (c.nc !== 256 || c.ctx !== 160) throw Error('los pesos no casan con el motor');
    this.d = c.d;
    this.mlp = c.mlp;
    const [e, v] = Motor.elige(
      typeof wasm === 'string' ? wasm.split(',').map(Motor.bytes) : [].concat(wasm),
    );
    this.e = e;
    this.version = v;
    this.N = Math.max(1, Math.min(256, ramas | 0));
    e.inicia(this.N);
    this.pesos(datos);
    this.e.lista();
    this.n = 0;
    this.recuerda = true;
    this.puntos = new Float32Array(480);
    this.e.prefijo(0, 1, -1, 1);
  }
  // Las versiones dan los mismos bits; cambia la velocidad. Con SIMD relajado: producto escalar i8
  // (VNNI o ARM) o vpmaddubsw (x86 sin VNNI).
  // Sin él: i16x8.mul en ARM y dot_i16x8 en x86, que se distinguen por el signo del NaN que fabrica
  // la máquina.
  static elige(W) {
    const abre = (w) => new WebAssembly.Instance(new WebAssembly.Module(w)).exports;
    if (W.length < 4) return [abre(W[0]), 'suelta'];
    if (WebAssembly.validate(W[0])) {
      const e = abre(W[0]);
      return e.huella() === 2 ? [abre(W[1]), 'madd'] : [e, 'relajado'];
    }
    if (!WebAssembly.validate(W[2])) throw Error('este navegador no admite WebAssembly SIMD');
    const f = new Float32Array(1);
    f[0] = Infinity;
    f[0] = f[0] - f[0];
    return new Uint8Array(f.buffer)[3] === 255 ? [abre(W[2]), 'dot16'] : [abre(W[3]), 'mul16'];
  }
  static bytes(s) {
    const b = atob(s),
      u = new Uint8Array(b.length);
    for (let i = 0; i < u.length; i++) u[i] = b.charCodeAt(i);
    return u;
  }
  // vistas de la memoria del motor (no crece después de iniciar)
  f(i, n) {
    return new Float32Array(this.e.memory.buffer, this.e.buf(i), n);
  }
  en(p, n) {
    return new Float32Array(this.e.memory.buffer, p, n);
  }
  // dónde va cada matriz: [número, primera fila]
  static sitio(n) {
    const f = {
      'ent.weight': [0, 0],
      'hc.weight': [1, 0],
      'ax.weight': [2, 0],
      'rx.weight': [2, 256],
      'ay.weight': [3, 0],
      'ry.weight': [3, 256],
      'mx.weight': [5, 0],
    }[n];
    if (f) return f;
    const m = /^bl\.(\d+)\.(qkv|o|a|b)\.weight$/.exec(n);
    return m && [6 + 4 * m[1] + ['qkv', 'o', 'a', 'b'].indexOf(m[2]), 0];
  }
  vector(n, v) {
    let m,
      e = this.e;
    if ((m = /^bl\.(\d+)\.n([12])\.g$/.exec(n)))
      this.en(e.ganancia(+m[1], m[2] - 1), v.length).set(v);
    else if ((m = /^bl\.(\d+)\.t$/.exec(n))) this.f(11, 16)[+m[1]] = v[0];
    else if ((m = /^(hc|ax|ay|rx|ry)\.bias$/.exec(n))) {
      const [i, f] = Motor.sitio(m[1] + '.weight');
      this.en(e.sesgo(i) + 4 * f, v.length).set(v);
    } else {
      const k = {
        'nf.g': 10,
        'hp.weight': 12,
        'hp.bias': 13,
        'ep.weight': 14,
        'ex.weight': 16,
        'hq.weight': 17,
        'hq.bias': 18,
      }[n];
      if (k === undefined) throw Error('tensor desconocido: ' + n);
      this.f(k, v.length).set(v);
    }
  }
  pesos(D) {
    const e = this.e,
      F = new Float32Array(Motor.bytes(D.f).buffer),
      v = {},
      T = new Int8Array(128);
    let o = 0;
    'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
      .split('')
      .forEach((c, i) => (T[c.charCodeAt(0)] = i - 31));
    for (const [n, ...s] of D.fm) {
      const k = s.reduce((a, b) => a * b, 1);
      v[n] = F.subarray(o, (o += k));
      if (!n.endsWith('.esc')) this.vector(n, v[n]);
    }
    const t = e.buf(4),
      I = new Int8Array(e.memory.buffer, t, this.mlp * this.d),
      E = this.en(t + this.mlp * this.d * 4, this.mlp),
      q = D.q;
    let p = 0;
    for (const [n, f, c] of D.qm) {
      const s = v[n + '.esc'];
      if (n === 'ec.weight') {
        const w = this.f(9, f * c);
        for (let i = 0; i < f; i++)
          for (let j = 0; j < c; j++) w[i * c + j] = T[q.charCodeAt(p++)] * s[i];
        continue;
      }
      for (let i = 0, k = f * c; i < k; i++) I[i] = T[q.charCodeAt(p++)];
      E.set(s);
      const [id, f0] = Motor.sitio(n);
      e.carga(id, f0, f);
    }
  }
  // Fija el prefijo (x,y,pluma seguidos). Solo procesa desde el primer punto que cambia. Devuelve
  // cuántas fichas ha recalculado
  prefijo(p) {
    const n = Math.min(159, (p.length / 3) | 0),
      v = this.puntos;
    let i = 0;
    while (
      i < n &&
      i < this.n &&
      v[3 * i] === p[3 * i] &&
      v[3 * i + 1] === p[3 * i + 1] &&
      (v[3 * i + 2] !== 0) === (p[3 * i + 2] !== 0)
    )
      i++;
    v.set(p.subarray ? p.subarray(0, 3 * n) : p.slice(0, 3 * n));
    this.f(0, 480).set(v);
    if (!this.recuerda) {
      this.e.prefijo(0, n + 1, -1, 1);
      this.n = n;
      return n + 1;
    }
    this.e.trunca(i + 1);
    if (i < n) this.e.prefijo(i + 1, n + 1, -1, 1);
    this.n = n;
    return n - i;
  }
  // Sin memoria, cada punto obliga a releer el trazo y todo lo dibujado. Se puede quitar y devolver
  // a mitad de un dibujo: los bits son los mismos
  memoria(si) {
    this.recuerda = si;
    this.e.recuerda(si ? 1 : 0);
  }
  probs(i = this.n) {
    return this.en(this.e.buf(1) + i * 1024, 256);
  } // clases vistas tras la ficha i
  // cuánto reconoce una cosa en el dibujo entero (tu trazo más estos puntos) quien no sabe qué se
  // quería dibujar
  reconoce(p, c) {
    const n = Math.min(p.length, 159 - this.n);
    this.f(0, 480).set(p.slice(0, n).flat(), 3 * this.n);
    return this.probs(this.e.mira(n))[c];
  }
  nace(t) {
    return this.e.nace(
      t.clase ?? -1,
      (t.semilla ?? 0) >>> 0,
      t.temp ?? 1,
      t.minp ?? 0.02,
      t.topp ?? 1,
      t.centro ? 1 : 0,
      t.max ?? 160,
    );
  }
  atencion(i, n) {
    const k = this.e.atencion(i, n);
    return this.en(this.e.atenciondonde(), k).slice();
  }
}
//[ver busca
// Busca el mejor final para una idea. Empieza varios dibujos a la vez y, a medias,
// la red dice qué nota espera de cada uno: abandona los que prometen menos
// y sigue por varios caminos desde los que prometen más.
// Si la mitad levanta el lápiz sin añadir nada, es que tu dibujo ya está acabado.
const CRIBAS = [
  [6, 0.25, 0.62],
  [14, 0.19, 0.5],
  [24, 0.12, 0.31],
]; // en qué punto; qué parte de los del principio sigue; hasta qué parte se vuelve a llenar
class Busca {
  constructor(m, t) {
    this.m = m;
    this.t = t;
    this.vivos = new Map();
    this.hechos = [];
    this.hijos = this.puntos = this.pasos = this.k = this.nada = 0;
    for (let i = 0; i < t.n; i++) {
      const h = m.nace({ ...t, semilla: t.semilla + i * 40503 });
      if (h >= 0) this.vivos.set(h, []);
    }
  }
  // cada paso da un punto a cada dibujo; al levantar el lápiz, llega la nota que se pone la red
  recibe(h, x, y, pluma, fin) {
    const p = this.vivos.get(h);
    if (fin !== 1) p.push([x, y, pluma]);
    if (!fin) return;
    this.vivos.delete(h);
    if (!p.length) {
      this.nada++;
      this.ya = x;
    }
    this.hechos.push({ pts: p, nota: fin !== 1 ? -8 : this.vale(p) ? x : -9 });
  }
  criba() {
    const c = CRIBAS[this.k],
      n = this.t.n;
    if (!c || n < 8 || ++this.pasos < c[0]) return;
    this.k++;
    const e = this.m.e,
      l = [...this.vivos]
        .map(([h, p]) => ({ h, p, promete: e.promete(h) }))
        .sort((a, b) => b.promete - a.promete);
    for (const d of l.splice(Math.ceil(n * c[1]))) {
      e.mata(d.h);
      this.vivos.delete(d.h);
      this.hechos.push({ pts: d.p, nota: -10 });
    }
    for (let i = l.length, j = 0; l.length && i < n * c[2]; i++) {
      const d = l[j++ % l.length],
        h = e.bifurca(d.h, (this.t.semilla + 7919 * ++this.hijos) >>> 0);
      if (h < 0) break;
      this.vivos.set(h, d.p.slice());
    }
  }
  // true si ya no hay nada que buscar
  acabado() {
    return this.t.n >= 8 && this.nada * 2 >= this.t.n;
  }
  // A los ocho con mejor nota los vuelve a mirar enteros, sin saber qué quería dibujar.
  // Pierden los que ni ella misma reconoce, por bonitos que sean.
  mejor() {
    const m = this.m,
      c = this.t.clase,
      resta = (r) => 0.8 * Math.log(r + 0.05);
    if (this.acabado()) return { pts: [], nota: this.ya + resta(m.probs()[c]), acabado: true };
    const l = [...this.hechos].sort((a, b) => b.nota - a.nota).slice(0, 8);
    for (const d of l) if (d.nota > -8) d.nota += resta(m.reconoce(d.pts, c));
    return l.reduce((a, b) => (b.nota > a.nota ? b : a));
  }
  //]
  // sin añadir casi nada no vale, por buena nota que se ponga
  vale(p) {
    let l = 0,
      a = this.t.desde;
    for (const b of p) {
      if (!b[2]) l += Math.hypot(b[0] - a[0], b[1] - a[1]);
      a = b;
    }
    return l > this.t.minimo;
  }
}
Motor.Busca = Busca;
if (typeof postMessage === 'function' && typeof document === 'undefined')
  (() => {
    const TAJO = 6,
      CADA = 16,
      ahora = () => performance.now();
    let m = null,
      v = 0,
      cola = [],
      pos = 0,
      hueco = [],
      buscas = [],
      porId = new Map(),
      mapas = [],
      anda = false,
      ult = 0,
      fich = 0,
      t0 = 0;
    // todo lo que sale lleva la cuenta de multiplicaciones y dibujos hechos desde el mensaje
    // anterior
    let acabados = 0,
      exa = null,
      caso = null;
    const envia = (o, t) => {
      if (m) o.ops = m.e.multiplicaciones();
      o.acabados = acabados;
      acabados = 0;
      postMessage(o, t || []);
    };
    let P = new Float32Array(5 * 4096),
      np = 0,
      fines = [],
      aten = [],
      halla = [];
    const canal = new MessageChannel();
    canal.port1.onmessage = tajada;
    const arranca = () => {
      if (!anda) {
        anda = true;
        t0 = ahora();
        fich = 0;
        canal.port2.postMessage(0);
      }
    };
    function vacia() {
      ult = ahora();
      if (!np && !fines.length && !aten.length && !halla.length) {
        if (anda) envia({ tipo: 'cuenta', v });
        return;
      }
      const d = P.slice(0, np);
      np = 0;
      const o = { tipo: 'puntos', v, datos: d, fines };
      if (aten.length) o.atenciones = aten;
      if (halla.length) o.hallados = halla;
      fines = [];
      aten = [];
      halla = [];
      envia(o, [d.buffer]);
    }
    function olvida() {
      if (caso) {
        for (let i = 0; i < m.N; i++) m.e.mata(i);
        caso = null;
      }
      if (m)
        for (let i = 0; i < m.N; i++)
          if (hueco[i]) {
            m.e.mata(i);
            hueco[i] = null;
          }
      cola = [];
      pos = 0;
      buscas = [];
      exa = null;
      porId.clear();
      mapas = [];
      np = 0;
      fines = [];
      aten = [];
      halla = [];
    }
    function paso() {
      while (pos < cola.length) {
        const t = cola[pos];
        if (t.fuera) {
          pos++;
          continue;
        }
        if (t.n) {
          t.n = Math.min(t.n, m.N);
          if (hueco.reduce((s, h) => s + !h, 0) < t.n) break;
          const b = new Busca(m, t);
          b.hasta = t.hasta;
          buscas.push(b);
          for (const h of b.vivos.keys()) hueco[h] = b;
          pos++;
          continue;
        }
        const i = m.nace(t);
        if (i < 0) break;
        hueco[i] = t;
        t.i = i;
        t.n = 0;
        t.lp = 0;
        pos++;
      }
      if (pos >= cola.length && pos) {
        cola = [];
        pos = 0;
      }
      const B = m.e.paso();
      if (!B) return false;
      fich += B;
      const S = m.f(3, 6 * B);
      if (np + 5 * B > P.length) {
        const q = new Float32Array(P.length * 2);
        q.set(P);
        P = q;
      }
      for (let b = 0; b < 6 * B; b += 6) {
        const i = S[b],
          t = hueco[i],
          f = S[b + 5];
        if (t.vivos) {
          t.puntos++;
          t.recibe(i, S[b + 1], S[b + 2], S[b + 3], f);
          if (f) {
            acabados++;
            hueco[i] = null;
          }
          continue;
        }
        t.lp += S[b + 4];
        if (f !== 1) {
          P[np] = t.id;
          P[np + 1] = S[b + 1];
          P[np + 2] = S[b + 2];
          P[np + 3] = S[b + 3];
          P[np + 4] = S[b + 4];
          np += 5;
          t.n++;
        }
        if (t.atencion)
          aten.push({
            id: t.id,
            punto: f === 1 ? -1 : t.n - 1,
            pesos: (t.at = m.atencion(i, t.n + (f === 1 ? 1 : 0))),
          });
        if (f) {
          acabados++;
          fines.push({
            id: t.id,
            motivo: f === 1 ? 'pluma' : 'largo',
            n: t.n,
            logp: t.lp,
            nota: f === 1 ? S[b + 1] : -9,
          });
          hueco[i] = null;
          porId.delete(t.id);
        }
      }
      for (const b of buscas) {
        const antes = [...b.vivos.keys()];
        b.criba();
        for (const h of antes) if (!b.vivos.has(h)) hueco[h] = null;
        for (const h of b.vivos.keys()) hueco[h] = b;
        if (
          b.vivos.size &&
          !b.acabado() &&
          !(ahora() > b.hasta && b.hechos.some((d) => d.nota > -9))
        )
          continue; // si se acaba el plazo, el mejor de los que ya ha terminado
        for (const h of b.vivos.keys()) {
          m.e.mata(h);
          hueco[h] = null;
        }
        b.fuera = true;
        porId.delete(b.t.id);
        const j = b.mejor();
        halla.push({
          id: b.t.id,
          pts: j.pts,
          nota: j.nota,
          acabado: j.acabado,
          intentos: b.hechos.length + b.vivos.size,
          puntos: b.puntos,
          empezo: b.t.n,
          otros: b.hechos
            .filter((d) => d !== j && d.nota > -10 && d.pts.length > 2)
            .slice(0, 4)
            .map((d) => d.pts),
        });
      }
      if (halla.length) buscas = buscas.filter((b) => !b.fuera);
      return true;
    }
    // un mapa se calcula clase a clase para poder ceder el turno entre medias
    function mapa() {
      const q = mapas[0],
        e = m.e;
      if (!q.listo) {
        q.listo = true;
        q.fin = 0;
        q.k = 0;
        const acaba = () => {
          mapas.shift();
          envia({ tipo: 'mapa', v, pedido: q.pedido, datos: null, fin: 1 });
        };
        if (q.id !== undefined) {
          const t = porId.get(q.id);
          if (!t || t.i === undefined || !e.maparama(t.i)) return acaba();
          q.p = [1];
        } else {
          const pr = m.probs();
          let c = q.clases;
          if (!c) {
            c = [...pr.keys()]
              .sort((a, b) => pr[b] - pr[a])
              .slice(0, Math.max(1, Math.min(8, q.k0)));
          }
          c = c.slice(0, 8);
          q.p = c.map((x) => (x < 0 ? 1 : pr[x]));
          const s = q.p.reduce((a, b) => a + b, 0) || 1;
          q.p = q.p.map((x) => x / s);
          q.c = c;
          new Int32Array(e.memory.buffer, e.buf(8), 8).set(c);
          e.mapaclases(c.length);
        }
        e.mapacero();
      }
      q.fin += q.p[q.k] * e.mapasuma(q.k, q.p[q.k]);
      if (++q.k < q.p.length) return;
      const d = m.f(2, 4096).slice();
      mapas.shift();
      envia({ tipo: 'mapa', v, pedido: q.pedido, id: q.id, clases: q.c, datos: d, fin: q.fin }, [
        d.buffer,
      ]);
    }
    // Examen: le llega medio dibujo de otra persona. Dice qué es y lo termina de tantas maneras
    // como ramas tiene. Un paso cada vez, para poder ceder el turno
    function examina() {
      if (!caso) {
        const q = exa.shift();
        if (!q) {
          exa = null;
          return;
        }
        m.prefijo(q.puntos);
        const pr = m.probs();
        let c = 0;
        for (let i = 1; i < 256; i++) if (pr[i] > pr[c]) c = i;
        caso = { id: q.id, dice: c, seguro: pr[c], pts: [] };
        for (let i = 0; i < m.N; i++) {
          const h = m.nace({ clase: c, semilla: q.id * 64 + i, temp: 0.62 });
          if (!i) caso.i0 = h;
        }
        return;
      }
      const B = m.e.paso();
      if (!B) {
        const o = { tipo: 'examinado', v, ...caso };
        caso = null;
        envia(o);
        return;
      }
      const S = m.f(3, 6 * B);
      for (let b = 0; b < 6 * B; b += 6) {
        if (S[b + 5]) acabados++;
        if (S[b] === caso.i0 && S[b + 5] !== 1) caso.pts.push(S[b + 1], S[b + 2], S[b + 3]);
      }
    }
    function tajada() {
      const a = ahora();
      let hay = true;
      try {
        do {
          if (exa) examina();
          else if (mapas.length) mapa();
          else if (!paso()) {
            hay = false;
            break;
          }
        } while (ahora() - a < TAJO);
      } catch (x) {
        hay = false;
        olvida();
        envia({ tipo: 'error', mensaje: String((x && x.message) || x) });
      }
      if (!hay || ahora() - ult >= CADA) vacia();
      if (hay) canal.port2.postMessage(0);
      else {
        anda = false;
        envia({ tipo: 'libre', v, fichas: fich, ms: ahora() - t0 });
      }
    }
    const HAZ = {
      iniciar(d) {
        const a = ahora();
        m = new Motor(d.pesos, d.wasm, d.ramas);
        hueco = Array(m.N).fill(null);
        envia({
          tipo: 'listo',
          ramas: m.N,
          version: m.version,
          memoria: m.e.memory.buffer.byteLength,
          ms: ahora() - a,
        });
      },
      prefijo(d) {
        const a = ahora();
        olvida();
        v = d.v ?? v + 1;
        const nuevas = m.prefijo(d.puntos || []),
          pr = m.probs().slice(),
          o = { tipo: 'clases', v, n: m.n, nuevas, probs: pr };
        if (d.todas) o.todas = m.en(m.e.buf(1), 256 * (m.n + 1)).slice();
        if (d.atencion) o.atencion = m.atencion(-1, m.n + 1);
        o.ms = ahora() - a;
        envia(o, [pr.buffer]);
      },
      imagina(d) {
        for (const t of d.trabajos) {
          const c = { ...t };
          if (c.plazo) c.hasta = ahora() + c.plazo;
          cola.push(c);
          porId.set(c.id, c);
        }
        arranca();
      },
      cancela(d) {
        if (!d.ids) olvida();
        else
          for (const id of d.ids) {
            const t = porId.get(id);
            if (!t) continue;
            t.fuera = true;
            if (t.i !== undefined) {
              m.e.mata(t.i);
              hueco[t.i] = null;
            }
            porId.delete(id);
          }
      },
      examen(d) {
        olvida();
        v = d.v;
        exa = d.lista;
        arranca();
      },
      memoria(d) {
        m.memoria(!!d.si);
      },
      mapa(d) {
        mapas.push({ pedido: d.pedido, id: d.id, clases: d.clases, k0: d.k ?? 4 });
        arranca();
      },
      atencion(d) {
        const t = porId.get(d.id);
        envia({ tipo: 'atencion', v, id: d.id, pesos: t && t.n ? m.atencion(t.i, t.n) : null });
      },
    };
    onmessage = ({ data: d }) => {
      try {
        if (!HAZ[d.tipo]) throw Error('mensaje desconocido: ' + d.tipo);
        if (!m && d.tipo !== 'iniciar') throw Error('falta iniciar');
        HAZ[d.tipo](d);
      } catch (x) {
        envia({ tipo: 'error', mensaje: String((x && x.message) || x), de: d.tipo });
      }
    };
  })();
