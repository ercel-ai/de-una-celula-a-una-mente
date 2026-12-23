// la red de la obra y la misma con los mensajes cortados, cuando les acaban de quitar una pata: 192 cuerpos, el protocolo «rompe» de datos.mjs
import fs from 'fs';
let s = fs.readFileSync('datos.mjs', 'utf8');
const i = s.indexOf('const res={}'),
  j = s.indexOf('const FA=JSON');
s =
  s.slice(0, i) +
  "const F=lee('centro/run2/fin_fin.bin').w,o={azarFormas:true,r:48};const a=await rompe(F,1,o),b=await rompe(F,1,{...o,nervio:0});fs.writeFileSync(salida,JSON.stringify({con:a,sin:b}));for(const x of [a,b])console.log(JSON.stringify({...x,valores:undefined}),x.valores.filter(v=>v>=.5).length)";
fs.writeFileSync('una_corre.mjs', s);
