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
  pulso() {
    return P ? P.pulso() : { ops: 0, hilos: 0 };
  },
  codigo() {
    return P ? P.codigo() : [];
  },
  dentro(si) {
    P?.dentro(!!si);
  },
};
