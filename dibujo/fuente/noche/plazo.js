// Cuánto tarda la página en terminar sus búsquedas con pocos hilos: node plazo.js <carpeta>
// <núcleos que dice tener> <móvil 0/1> [arranques]
const { chromium } = require('playwright'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
(async () => {
  const [, , dir, nuc, mov, N = '12'] = process.argv;
  const A = JSON.parse(fs.readFileSync(__dirname + '/arr.json'))
    .filter((a) => a.tipo === 'persona')
    .slice(0, +N);
  const s = http
    .createServer((q, r) => {
      const u = q.url.split('?')[0],
        f = path.join(dir, u === '/' ? 'index.html' : u);
      fs.readFile(f, (e, d) => {
        r.writeHead(e ? 404 : 200, {
          'content-type':
            { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[
              path.extname(f)
            ] || 'x/y',
        });
        r.end(d);
      });
    })
    .listen(0);
  const b = await chromium.launch(),
    c = await b.newContext({
      viewport: mov === '1' ? { width: 390, height: 660 } : { width: 1280, height: 800 },
      hasTouch: mov === '1',
      isMobile: mov === '1',
    }),
    p = await c.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message.slice(0, 300)));
  await p.addInitScript((n) => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => n });
    window.REG = [];
    const W = Worker;
    window.Worker = class extends W {
      constructor(u) {
        super(u);
        REG.w = (REG.w || 0) + 1;
        this.addEventListener('message', ({ data: d }) => {
          for (const h of d.hallados || []) {
            const t = REG.at(-1);
            t && t.h.push([Math.round(performance.now() - t.t), h.intentos, h.empezo]);
          }
        });
      }
      postMessage(d) {
        if (d.tipo === 'imagina' && d.trabajos.some((t) => t.n)) {
          let t = REG.at(-1);
          if (!t || performance.now() - t.t > 60)
            REG.push((t = { t: performance.now(), h: [], p: 0 }));
          t.p += d.trabajos.filter((x) => x.n).length;
        }
        super.postMessage(d);
      }
    };
  }, +nuc);
  await p.goto(`http://localhost:${s.address().port}/?prueba=1`);
  await p.waitForTimeout(1200);
  const T = [],
    I = [];
  let cort = 0,
    tot = 0;
  for (const a of A) {
    const r = await p.evaluate(async (red) => {
      REG.length = 0;
      const l = [];
      let t = [];
      for (const q of red) {
        if (q[2] && t.length) {
          l.push(t);
          t = [];
        }
        t.push([q[0], q[1]]);
      }
      l.push(t);
      for (const t of l) PRUEBA_DIBUJO.trazo(t);
      const d = (ms) => new Promise((f) => setTimeout(f, ms));
      await d(60);
      const t0 = performance.now();
      while (performance.now() - t0 < 9000) {
        await d(20);
        if (REG.length && !PRUEBA_DIBUJO.ocupada()) break;
      }
      return REG.at(-1);
    }, a.red);
    if (!r || !r.h.length) {
      console.log('sin búsquedas', a.n);
      continue;
    }
    T.push(Math.max(...r.h.map((h) => h[0])));
    I.push(...r.h.filter((h) => h[2] >= 8).map((h) => h[1] / h[2]));
    tot += r.p;
    cort += r.p - r.h.length;
  }
  T.sort((a, b) => a - b);
  console.log(
    `núcleos ${nuc} móvil ${mov}: última búsqueda, mediana ${T[T.length >> 1]} ms, la peor ${T.at(-1)}; búsquedas ${tot}, sin terminar ${cort}; intentos por cada uno empezado, media ${(I.reduce((a, b) => a + b, 0) / I.length).toFixed(2)} mínimo ${Math.min(...I).toFixed(2)}`,
  );
  await b.close();
  s.close();
})().catch((e) => {
  console.log('FALLO', e.message);
  process.exit(1);
});
