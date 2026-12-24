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
  for (const t of trazos) for (let i = 0; i < t.length; i += 2) p.push([t[i], t[i + 1], i ? 0 : 1]);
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
      [(X[i] - a) * e + 128 - ((c - a) * e) / 2, (Y[i] - b) * e + 128 - ((d - b) * e) / 2, p[i][2]],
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
window.PIEZAS.dibujo = {
  monta(s) {
    if (!P) P = monta(s);
  },
  arranca(o) {
    P?.arranca(o);
  },
  para() {
    P?.para();
  },
  quita() {
    P?.quita();
    P = null;
  },
  recibe() {
    return P ? P.recibe() : { n: 0, xyr: new Float32Array(0), tono: new Float32Array(0) };
  },
  entrega() {
    return P ? P.entrega() : { n: 0, xyr: new Float32Array(0), tono: new Float32Array(0) };
  },
  pesos() {
    return pesosDibujo();
  },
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
