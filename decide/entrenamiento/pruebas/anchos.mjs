// comprueba que ni la voz ni los mandos se pisan ni se salen: node anchos.mjs
const { chromium } = await import('playwright');
import http from 'http';
import fs from 'fs';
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
  p = await b.newPage({ viewport: { width: 1280, height: 760 } });
p.on('pageerror', (e) => console.log('ERROR', e.message));
await p.goto(`http://localhost:${s.address().port}/?prueba=1&semilla=11`);
await p.waitForFunction('window.PRUEBA_DECIDE');
await p.evaluate('PRUEBA_DECIDE.listo');
await p.evaluate('PRUEBA_DECIDE.toma();PRUEBA_DECIDE.avanza(.5,1/30,8)');
for (const [w, h] of [
  [320, 568],
  [360, 640],
  [390, 844],
  [430, 932],
  [844, 390],
  [768, 1024],
  [900, 560],
  [1024, 768],
  [1280, 760],
  [1440, 900],
  [1920, 1080],
]) {
  await p.setViewportSize({ width: w, height: h });
  await p.waitForTimeout(200);
  console.log(
    w,
    h,
    await p.evaluate(
      `(()=>{const q=s=>document.querySelector(s),R=e=>e.getBoundingClientRect();const m=R(q('.decide-mandos')),f=[...document.querySelectorAll('.decide-fila button')].filter(b=>b.offsetParent).map(R);let peor='';for(const v of document.querySelectorAll('.decide-voz>p')){const g=document.createRange(),w=document.createTreeWalker(v,4);let r={left:1e9,right:0,top:1e9,bottom:0};while(w.nextNode()){g.selectNodeContents(w.currentNode);for(const c of g.getClientRects())r={left:Math.min(r.left,c.left),right:Math.max(r.right,c.right),top:Math.min(r.top,c.top),bottom:Math.max(r.bottom,c.bottom)}}const pisa=r.right>m.left+1&&r.bottom>m.top+1&&r.left<m.right;const sale=r.right>innerWidth||r.left<0;if(pisa||sale)peor+=v.dataset.de+(pisa?' pisa '+Math.round(r.bottom-m.top)+' alto, ':' sale ')+Math.round(r.right-m.left)+'; '}return 'filas de botones '+new Set(f.map(r=>Math.round(r.top))).size+' borde '+Math.round(innerWidth-Math.max(...f.map(r=>r.right)))+' | '+(peor||'bien')})()`,
    ),
  );
}
await b.close();
s.close();
