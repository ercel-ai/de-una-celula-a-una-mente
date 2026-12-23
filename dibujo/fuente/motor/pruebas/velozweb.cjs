// La misma medida que veloz.cjs, dentro de un Web Worker en Chromium
const { chromium } = require('/opt/node22/lib/node_modules/playwright'),
  fs = require('fs'),
  { red, wasm, R, Denso } = require('./nodo.cjs');
const [, , pes, vers = 'relajado,madd,dot16,mul16,float', N = '32', seg = '2'] = process.argv;
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage();
  p.on('console', (m) => console.log(m.text()));
  p.on('pageerror', (e) => console.log('ERROR', e.message));
  const fu = fs.readFileSync(R + '/trabajador.js', 'utf8');
  await p.addScriptTag({
    content: fs.readFileSync(pes, 'utf8').replace('const RED_DIBUJO', 'var RED_DIBUJO'),
  });
  const mide = (async () => {
    onmessage = async ({ data: d }) => {
      for (const v of Object.keys(d.w)) {
        const m =
            v === 'float'
              ? new Denso({ cfg: d.pesos.cfg, denso: d.denso }, [d.w[v]], d.N)
              : new Motor(d.pesos, [d.w[v]], d.N),
          p = [];
        for (let i = 0; i < 19; i++)
          p.push(
            128 + 70 * Math.cos((i / 18) * 6.283),
            128 + 70 * Math.sin((i / 18) * 6.283),
            i ? 0 : 1,
          );
        m.prefijo(Float32Array.from(p));
        let s = 0,
          f = 0,
          fin = 0,
          pas = 0,
          T = [];
        const go = (ms) => {
          f = fin = pas = 0;
          T = [];
          const t0 = performance.now();
          let t = t0;
          while (t - t0 < ms) {
            while (m.nace({ clase: s % 256, semilla: s, temp: 1, minp: 0.02 }) >= 0) s++;
            const B = m.e.paso();
            f += B;
            pas++;
            const S = m.f(3, 6 * B);
            for (let b = 5; b < 6 * B; b += 6) if (S[b]) fin++;
            const u = performance.now();
            T.push(u - t);
            t = u;
          }
          return performance.now() - t0;
        };
        go(700);
        const ms = go(d.seg * 1000);
        T.sort((a, b) => a - b);
        const med = (f) => {
          const T = [];
          for (let k = 0; k < 100; k++) {
            const a = performance.now();
            f(k);
            T.push(performance.now() - a);
          }
          T.sort((a, b) => a - b);
          return T[50].toFixed(2);
        };
        const q = med(() => {
            m.e.trunca(1);
            m.e.prefijo(1, 21, -1, 1);
          }),
          u = med(() => {
            m.e.trunca(20);
            m.e.prefijo(20, 21, -1, 1);
          });
        m.e.mapaclases(4);
        m.e.mapacero();
        const w = med((k) => m.e.mapasuma(k & 3, 0.25));
        console.log(
          `${v.padEnd(9)} N=${d.N} ${((f / ms) * 1000) | 0} fichas/s (${((d.N / T[(T.length / 10) | 0]) * 1000) | 0} sin ruido), ${((fin / ms) * 1000) | 0} dibujos/s, paso mediana ${T[T.length >> 1].toFixed(2)} máx ${T[T.length - 1].toFixed(1)} ms | prefijo de 20: ${q} ms, 1 más: ${u} ms, mapa ${w} ms/clase | ${(m.e.memory.buffer.byteLength / 1048576).toFixed(1)} MB`,
        );
      }
      postMessage(1);
    };
  }).toString();
  await p.evaluate(
    async ([src, ws, N, seg]) => {
      const W = new Worker(URL.createObjectURL(new Blob([src])));
      const w = {};
      for (const k in ws) w[k] = Uint8Array.from(atob(ws[k]), (c) => c.charCodeAt(0));
      await new Promise((r) => {
        W.onmessage = r;
        W.onerror = (e) => {
          console.log(e.message);
          r();
        };
        const wd = RED_DIBUJO.pesos();
        W.postMessage({
          pesos: RED_DIBUJO.datos,
          denso: Object.entries(wd).map(([n, x]) => [n, x, RED_DIBUJO.formas[n][0]]),
          w,
          N,
          seg,
        });
      });
    },
    [
      fu.replace('if(typeof postMessage==="function"', 'if(0&&typeof postMessage==="function"') +
        ';' +
        Denso +
        ';(' +
        mide +
        ')()',
      Object.fromEntries(vers.split(',').map((v) => [v, wasm(v).toString('base64')])),
      +N,
      +seg,
    ],
  );
  await b.close();
})();
