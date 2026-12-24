// Comprobaciones de la página suelta: examen entero, sin memoria, volver a la pestaña, pedir una
// idea, verlo todo
const { chromium } = require('playwright'),
  http = require('http'),
  fs = require('fs'),
  path = require('path');
const dir = path.resolve(__dirname, '../pieza2');
(async () => {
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
        if (u === '/dibujo.js')
          d = String(d)
            .replace("tanda('con',casos,9000)", "tanda('con',casos,250000)")
            .replace("tanda('sin',casos,ms)", "tanda('sin',casos,4000)");
        r.end(d);
      });
    })
    .listen(0);
  const b = await chromium.launch({
      args: [
        '--use-gl=angle',
        '--use-angle=swiftshader',
        '--enable-unsafe-swiftshader',
        '--ignore-gpu-blocklist',
      ],
    }),
    x = await b.newContext({ viewport: { width: 900, height: 600 } }),
    p = await x.newPage();
  p.on('pageerror', (e) => console.log('ERROR', e.message.slice(0, 300)));
  p.on('console', (m) => {
    if (!/Driver|preload/.test(m.text())) console.log('consola', m.text().slice(0, 200));
  });
  await p.goto(`http://localhost:${s.address().port}/?prueba=1`);
  await p.waitForTimeout(3000);
  const est = () =>
    p.evaluate(() => {
      const e = PRUEBA_DIBUJO.estado;
      return [
        e.ia,
        e.hechos,
        e.nE,
        document.querySelector('.dibujo-voz .dibujo-si')?.innerText.replace('\n', ' / '),
      ].join(' | ');
    });
  const va = async (t) => {
    for (let i = 0; i < t * 4; i++) {
      await p.evaluate(() => PRUEBA_DIBUJO.avanza(0.25, 1 / 16));
      await p.waitForTimeout(60);
    }
  };
  const tr = (l) =>
    p.evaluate(async (l) => {
      for (const t of l) PRUEBA_DIBUJO.trazo(t);
    }, l);
  await tr([
    [
      [70, 120],
      [128, 60],
      [186, 120],
    ],
    [
      [80, 115],
      [80, 190],
      [176, 190],
      [176, 115],
    ],
  ]);
  await va(3.5);
  console.log('casa:', await est());
  await p.evaluate(() => PRUEBA_DIBUJO.pide('una jirafa'));
  await va(5.0);
  console.log('pide jirafa:', await est());
  await p.evaluate(() => PRUEBA_DIBUJO.otra());
  await va(3.5);
  console.log('otra idea:', await est());
  await p.evaluate(() => PRUEBA_DIBUJO.verTodo());
  await va(6.0);
  console.log('verlo todo:', await est());
  await p.evaluate(() => PRUEBA_DIBUJO.cerca());
  await p.waitForTimeout(1500);
  // otra pestaña delante y vuelta
  const q = await x.newPage();
  await q.goto('about:blank');
  await q.bringToFront();
  await p.waitForTimeout(1500);
  await p.bringToFront();
  await q.close();
  await p.waitForTimeout(1200);
  await p.evaluate(() =>
    [...document.querySelectorAll('button')].find((b) => /Borrar/.test(b.textContent))?.click(),
  );
  await tr([
    [
      [60, 128],
      [90, 70],
      [150, 60],
      [195, 110],
      [180, 180],
      [110, 195],
      [62, 150],
      [60, 128],
    ],
  ]);
  await va(3.5);
  console.log('tras volver, círculo:', await est());
  const M = await p.evaluate(() => {
    const a = PRUEBA_DIBUJO.api;
    return Object.keys(a).join(' ');
  });
  console.log(M);
  await p.evaluate(() => PRUEBA_DIBUJO.api.sin(true));
  await p.waitForTimeout(300);
  await tr([
    [
      [100, 110],
      [110, 104],
    ],
  ]);
  await va(14.0);
  console.log('sin memoria:', await est());
  await p.evaluate(() => PRUEBA_DIBUJO.api.sin(false));
  const r = await p.evaluate(async () =>
    JSON.stringify(await PRUEBA_DIBUJO.api.examen(() => {}).fin),
  );
  console.log(r);
  await b.close();
  s.close();
})().catch((e) => {
  console.log('FALLO', e.message);
  process.exit(1);
});
