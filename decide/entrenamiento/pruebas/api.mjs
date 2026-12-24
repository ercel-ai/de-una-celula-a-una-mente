// prueba lo que pide la obra: sin, pulso, codigo, dentro, con el Worker de verdad. node api.mjs
// ANCHO ALTO
const { chromium } = await import('playwright');
import http from 'http';
import fs from 'fs';
const [, , an = '900', al = '560', nom = 'api'] = process.argv;
const s = http
  .createServer((q, r) => {
    const f = 'web' + (q.url.split('?')[0] === '/' ? '/index.html' : q.url.split('?')[0]);
    if (!fs.existsSync(f)) {
      r.writeHead(404);
      return r.end();
    }
    r.writeHead(200, {
      'content-type': f.endsWith('.html')
        ? 'text/html'
        : f.endsWith('.css')
          ? 'text/css'
          : 'text/javascript',
    });
    r.end(fs.readFileSync(f));
  })
  .listen(0);
const b = await chromium.launch({
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  }),
  p = await b.newPage({
    viewport: { width: +an, height: +al },
    hasTouch: +an < 700,
    isMobile: +an < 700,
  });
p.on('pageerror', (e) => console.log('ERROR', e.message, (e.stack || '').slice(0, 400)));
await p.goto(`http://localhost:${s.address().port}/?semilla=11`);
const E = (c) => p.evaluate(c),
  D = 'PIEZAS.decide.';
const di = async (q) =>
  console.log(
    q.padEnd(26),
    JSON.stringify(await E(D + 'pulso()')),
    'sin:',
    await E(D + 'sin()'),
    '|',
    await E(`document.querySelector('.decide-voz .decide-si')?.innerText.replace(/\\n/g,' / ')`),
    '|',
    await E(
      `[...document.querySelectorAll('.decide-mandos output')].map(o=>o.textContent).join(' | ')`,
    ),
  );
await p.waitForTimeout(3500);
await di('al empezar');
await E(D + 'sin(true)');
await p.waitForTimeout(2600);
await di('sin imaginar');
await E(D + 'sin(false)');
await p.waitForTimeout(2500);
await di('devuelta');
const c = await E(
  D +
    'codigo().map(c=>({t:c.titulo,f:c.fichero,l:c.texto.split("\\n").length,a:Math.max(...c.texto.split("\\n").map(x=>x.length)),esta:c.mando?c.texto.includes(c.mando.busca):null,v:c.mando?.valor}))',
);
console.log(c);
await E(D + 'codigo()[0].mando.pon(40)');
await p.waitForTimeout(1800);
await di('con 40 futuros');
await E(D + 'codigo()[0].mando.pon(0)');
await p.waitForTimeout(1800);
await di('mando a cero');
await E(D + 'codigo()[0].mando.pon(1200)');
await p.waitForTimeout(1500);
await di('mando a 1200');
await E(D + 'dentro(true)');
await p.waitForTimeout(400);
console.log('panel', await E('!document.querySelector(".decide-dentro").hidden'));
await p.screenshot({ path: `fotos/${nom}-panel.png` });
await E(D + 'dentro(false)');
console.log('panel', await E('!document.querySelector(".decide-dentro").hidden'));
await E(D + 'para()');
await p.waitForTimeout(1300);
await di('parada');
await E(D + 'arranca({solo:true,alAcabar(){console.log("fin")}})');
await p.waitForTimeout(1500);
await di('otra vez');
await b.close();
s.close();
