// Cuánto duran los primeros pasos tras iniciar (el navegador empieza con el compilador rápido y malo)
const { chromium } = require('/opt/node22/lib/node_modules/playwright'),
  fs = require('fs'),
  R = __dirname + '/..';
(async () => {
  const b = await chromium.launch(),
    p = await b.newPage();
  p.on('console', (m) => console.log(m.text()));
  await p.setContent(
    '<script>' +
      fs.readFileSync(R + '/pesos.js', 'utf8') +
      '</script><script>' +
      fs.readFileSync(R + '/wasm.js', 'utf8') +
      '</script>',
  );
  const src =
    fs
      .readFileSync(R + '/trabajador.js', 'utf8')
      .replace('if(typeof postMessage==="function"', 'if(0&&typeof postMessage==="function"') +
    `;onmessage=({data:d})=>{const a=performance.now();const m=new Motor(d.p,d.w,32);const o=["iniciar "+(performance.now()-a).toFixed(0)+" ms (memoria "+m.e.memory.buffer.byteLength/1e6+" MB)"];const T=[];let s=0;const t0=performance.now();for(let i=0;i<150;i++){while(m.nace({clase:s%256,semilla:s})>=0)s++;const x=performance.now();m.e.paso();T.push([x-t0,performance.now()-x]);}o.push(T.filter((_,i)=>i<12||i%12==0).map(t=>t[0].toFixed(0)+":"+t[1].toFixed(1)).join(" "));postMessage(o.join("\\n"));}`;
  await p.evaluate(async (src) => {
    const w = new Worker(URL.createObjectURL(new Blob([src])));
    w.postMessage({ p: RED_DIBUJO.datos, w: WASM_DIBUJO });
    await new Promise(
      (r) =>
        (w.onmessage = (e) => {
          console.log(e.data);
          r();
        }),
    );
  }, src);
  await b.close();
})();
