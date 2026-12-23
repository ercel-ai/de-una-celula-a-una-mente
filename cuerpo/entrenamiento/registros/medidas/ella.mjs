// la protagonista, con los cables cruzados: node ella.mjs semilla0 cuántas
import fs from 'fs';const D='./';const [,,s0=0,N=6]=process.argv;
(0,eval)(fs.readFileSync(D+'cuerpo/obrero.js','utf8')+';globalThis.OB=OBRERO');(0,eval)(fs.readFileSync(D+'cuerpo/red.js','utf8').replace('const RED_CUERPO','globalThis.RED'));
const T=[...RED.edades,...RED.cruz],B=RED.edades.length-1,ed=T.map(e=>{const q=new Int16Array(Uint8Array.from(Buffer.from(e.b,'base64')).buffer),f=new Float32Array(q.length);let o=0;for(const [n,k] of e.k){for(let i=0;i<n;i++)f[o+i]=q[o+i]*k;o+=n}return f});
let u;globalThis.postMessage=m=>{if(m.q==='cuadro')u=m};const wasm=fs.readFileSync(D+'motor/cuerpo.wasm');
for(let i=+s0;i<+s0+ +N;i++){(0,eval)('('+OB+')()');const di=d=>globalThis.onmessage({data:d});await di({q:'crea',wasm,edades:ed,edad:B,ruido:0,cfg:{prota:true,numero:0,obreros:1,manada:0,semilla:11+i*37,L:5,area:2.6,radio:9,claro:3.1,caidas:.5,tregua:5,vuelve:4.4,espera:.95,iman:.24,tiron:.3,cx:0,cy:0}});
 let a=i*2.4;const v=(s)=>{const x=u.b[0],y=u.b[1];di({q:'luz',p:[x+3*Math.cos(a),y+3*Math.sin(a)],auto:true});di({q:'pasos',n:Math.round(s*30)});a+=.2;return (Math.hypot(u.b[0]-x,u.b[1]-y)/s).toFixed(1)};const l=[];
 di({q:'pasos',n:i*7});for(let k=0;k<4;k++)l.push(v(1));l.push('X');di({q:'cables',v:-1});for(let k=0;k<4;k++)l.push(v(1.15));l.push('|');for(let k=1;k<=RED.cruz.length;k++){di({q:'edad',v:B+k,ruido:T[B+k].r});l.push(v(1))}l.push('|');for(let k=0;k<7;k++)l.push(v(1.5));console.log(i,l.join(' '))}
process.exit(0)
