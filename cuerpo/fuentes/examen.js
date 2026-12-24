// El examen en el aparato de quien mira: cuerpos sorteados en ese momento, el mismo motor y la
// misma red que se ven en la pieza.
// Es la prueba de «5 patas» y «sin mensajes» de entrenamiento/datos.mjs, con menos cuerpos: 6
// segundos para arrancar y 10 midiendo.
function EXAMINADOR() {
  const TAU = Math.PI * 2,
    NB = 19,
    L = 5,
    MIDE = 10,
    META = 5; // aprueba quien avanza 5 metros en esos 10 segundos (se le pide 1 metro por segundo)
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
            for (let i = 0; i < L; i++) X.angulo(0, k, i, a + ((i + (u() - 0.5) * 0.5) * TAU) / L);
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
