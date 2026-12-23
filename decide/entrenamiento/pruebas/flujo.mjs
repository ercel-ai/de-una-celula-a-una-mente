// recorre lo que puede hacer el visitante: node flujo.mjs ANCHO ALTO nombre
const { chromium } = await import('playwright');
import http from 'http';
import fs from 'fs';
const [, , an = '1280', al = '800', nom = 'u'] = process.argv;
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
await p.goto(`http://localhost:${s.address().port}/?prueba=1&semilla=${process.env.SEM || 11}`);
await p.waitForFunction('window.PRUEBA_DECIDE');
await p.evaluate('PRUEBA_DECIDE.listo');
let i = 0;
for (const x of fs.readdirSync('fotos')) if (x.startsWith(nom + '-')) fs.unlinkSync('fotos/' + x);
const foto = async (q) => {
  await p.waitForTimeout(500);
  await p.screenshot({ path: `fotos/${nom}-${String(i++).padStart(2, '0')}.png` });
  console.log(
    i - 1,
    q,
    await p.evaluate(
      '(({modo,k,ahora,valor,finPrev,peor,sabia,duracion})=>[modo,k,+ahora.toFixed(1),+valor.toFixed(1),+finPrev.toFixed(1),peor?.d?.toFixed(1),sabia,duracion].join(" "))(PRUEBA_DECIDE.e)',
    ),
    await p.evaluate(
      `document.querySelector('.decide-voz .decide-si')?.innerText.replace(/\\n/g,' / ')`,
    ),
  );
};
const av = (t, js = '') =>
  p.evaluate(`(async()=>{${js};await PRUEBA_DECIDE.avanza(${t},1/30,${process.env.MS || 12})})()`);
const huye = async (t) => {
  for (let j = 0; j < t / 0.2; j++) await av(0.2, 'PRUEBA_DECIDE.huye()');
};
await av(1.5);
await huye(4);
await foto('huyendo');
await p.click('.decide-cuerpo');
await huye(1.2);
await foto('sin un cuerpo');
await huye(3);
await foto('sigue sin un cuerpo');
await p.click('.decide-cuerpo');
await huye(1);
await foto('devuelto');
await p.click('.decide-para');
await av(4);
await foto('parado');
await p.click('.decide-para');
for (let j = 0; j < 60; j++) {
  await av(0.2, 'PRUEBA_DECIDE.ataca()');
  const e = await p.evaluate('document.querySelector(".decide-voz .decide-si")?.dataset.de');
  if (e === 'fallo') {
    await av(0.35);
    await foto('fallo');
    break;
  }
  if (await p.evaluate('PRUEBA_DECIDE.e.modo!=="juego"')) break;
}
for (let j = 0; j < 60; j++) {
  if (await p.evaluate('PRUEBA_DECIDE.e.modo==="fin"')) break;
  await av(0.2, 'PRUEBA_DECIDE.ataca()');
}
await av(0.25);
await foto('caza');
await av(3.2);
await foto('fin');
if (await p.evaluate('!document.querySelector(".decide-vuelve").hidden')) {
  await p.click('.decide-vuelve');
  await av(1);
  await foto('vuelta');
} else await av(5);
await av(1, 'PRUEBA_DECIDE.toma()');
const q = await p.evaluate(
  `(()=>{const e=PRUEBA_DECIDE.e;let b=0,m=0;for(let i=0;i<e.N;i++){const d=Math.min(e.D[i][e.P],...e.HH.map(h=>e.D[i][h]));if(d>m){m=d;b=i}}return PRUEBA_DECIDE.pro(e.px[b],e.py[b],.3)})()`,
);
await p.mouse.click(q[0], q[1]);
await av(0.5);
await foto('muro');
await p.click('.decide-como');
await av(0.1);
await foto('como');
await b.close();
s.close();
