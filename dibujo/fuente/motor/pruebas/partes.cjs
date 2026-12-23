// Reparto del tiempo por partes, en un trabajador de Chromium (necesita el módulo compilado con -DPRUEBA)
const { chromium } = require('/opt/node22/lib/node_modules/playwright'),
  fs = require('fs'),
  { wasm, R } = require('./nodo.cjs');
const [, , pes, vers] = process.argv;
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
    onmessage = ({ data: d }) => {
      for (const v in d.w) {
        const m = new Motor(d.pesos, [d.w[v]], 32),
          e = m.e;
        const med = (f, k, n = 60) => {
          for (let i = 0; i < 30; i++) f(k);
          const T = [];
          for (let i = 0; i < n; i++) {
            const a = performance.now();
            f(k);
            T.push(performance.now() - a);
          }
          T.sort((a, b) => a - b);
          return (T[0] / k) * 1000;
        };
        const o = [];
        const MA = [
          ['qkv', 6, 576 * 192],
          ['o', 7, 192 * 192],
          ['a', 8, 576 * 192],
          ['b', 9, 576 * 192],
          ['xx', 2, 513 * 192],
        ];
        let tot = 0;
        for (const [n, id, w] of MA) {
          const t = med((k) => e.solomat(id, 32, k), 30);
          if (n !== 'xx') tot += 6 * t;
          else tot += 2 * t;
          o.push(`${n} ${t.toFixed(0)}us ${((w * 32) / t / 1000).toFixed(0)}G`);
        }
        o.push(`| matrices por paso ${tot.toFixed(0)}us`);
        for (const [P, n] of [
          [0, 0],
          [20, 0],
          [20, 20],
          [20, 60],
          [0, 60],
        ])
          o.push(`tronco P${P} n${n} ${med((k) => e.solotronco(32, P, n, k), 2).toFixed(0)}us`);
        m.prefijo(
          new Float32Array(57).map((_, i) => (i % 3 == 2 ? +(i == 2) : 60 + 40 * Math.sin(i))),
        );
        let s = 0;
        const T = [],
          T2 = [];
        for (let i = 0; i < 900; i++) {
          let q = 0;
          while (m.nace({ clase: s % 256, semilla: s }) >= 0) {
            s++;
            q++;
          }
          const a = performance.now();
          const B = e.paso();
          if (i > 300) T.push(((performance.now() - a) / B) * 32);
        }
        T.sort((a, b) => a - b);
        o.push(
          `PASO med ${(T[300] * 1000).toFixed(0)} p10 ${(T[60] * 1000).toFixed(0)}us media-bajos ${((T.slice(0, 300).reduce((a, b) => a + b) / 300) * 1000).toFixed(0)}us`,
        );
        o.push(
          `entra ${med((k) => e.soloentra(32, k), 5).toFixed(0)}us elige x64 ${(64 * med((k) => e.soloelige(k), 200)).toFixed(0)}us`,
        );
        console.log(v, o.join(', '));
      }
      postMessage(1);
    };
  }).toString();
  await p.evaluate(
    async ([src, ws]) => {
      const W = new Worker(URL.createObjectURL(new Blob([src])));
      const w = {};
      for (const k in ws) w[k] = Uint8Array.from(atob(ws[k]), (c) => c.charCodeAt(0));
      await new Promise((r) => {
        W.onmessage = r;
        W.onerror = (e) => {
          console.log(e.message);
          r();
        };
        W.postMessage({ pesos: RED_DIBUJO.datos, w });
      });
    },
    [
      fu.replace('if(typeof postMessage==="function"', 'if(0&&typeof postMessage==="function"') +
        ';(' +
        mide +
        ')()',
      Object.fromEntries(vers.split(',').map((v) => [v, wasm(v).toString('base64')])),
    ],
  );
  await b.close();
})();
