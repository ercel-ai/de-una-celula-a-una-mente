// Pone a cero números de la que anda y mira si sigue andando.
//   node apaga.mjs uno [desde hasta]  cada uno de los 8.690, solo, con 8 cuerpos (un cuarto de
//                                     hora con un núcleo; se puede partir)
//   node apaga.mjs confirma           los 40 peores, otra vez, con 96 cuerpos que no se habían usado
//   node apaga.mjs azar               varios a la vez, elegidos al azar: 24 sorteos de 8 cuerpos
//   node apaga.mjs cae                sin el 8.119, cuánto tarda en caerse el cuerpo de la página
// Escribe en pantalla, en JSON, una línea por medida. Los .json y .jsonl de esta carpeta
// salieron así.
import fs from 'node:fs';
import { RED, abre, azar, sin } from './mide.mjs';

const [que, desde = 0, hasta = RED.length] = process.argv.slice(2);
const { prueba, caida } = await abre();
const di = (x) => console.log(JSON.stringify(x));
const milesimas = (x) => +x.toFixed(3);

if (que === 'uno') {
  for (let i = +desde; i < +hasta; i++) {
    const { bien, v, pie } = prueba(sin(i), 50000, 2);
    di([i, bien, milesimas(v), milesimas(pie)]);
  }
} else if (que === 'confirma') {
  const todos = JSON.parse(fs.readFileSync(new URL('uno-a-uno.json', import.meta.url)));
  todos.sort((a, b) => a[1] - b[1] || a[2] - b[2]);
  di(prueba(RED, 31000000, 24));
  for (const [i, ...antes] of todos.slice(0, 40)) {
    const { bien, de, v, pie } = prueba(sin(i), 31000000, 24);
    const vale = milesimas(RED[i]);
    di({ i, n: i + 1, vale, bien, de, v: milesimas(v), pie: milesimas(pie), antes });
  }
} else if (que === 'azar') {
  const u = azar(77);
  for (const parte of [0.001, 0.002, 0.005, 0.01, 0.02, 0.05]) {
    const apagados = Math.round(parte * RED.length);
    const sorteos = [];
    for (let q = 0; q < 24; q++) {
      const orden = [...RED.keys()];
      for (let i = 0; i < apagados; i++) {
        const j = i + Math.floor(u() * (orden.length - i));
        [orden[i], orden[j]] = [orden[j], orden[i]];
      }
      sorteos.push(prueba(sin(...orden.slice(0, apagados)), 90000 + q * 13, 2).bien);
    }
    di({ apagados, bien: sorteos.reduce((a, b) => a + b), de: 192, sorteos });
  }
} else if (que === 'cae') {
  const tarda = Array.from({ length: 100 }, (_, vez) => caida(sin(8118), vez));
  const caen = tarda.filter((s) => s !== null).sort((a, b) => a - b);
  di({ caen: caen.length, de: 100, mediana: milesimas(caen[caen.length >> 1]) });
} else {
  console.error('node apaga.mjs uno|confirma|azar|cae');
  process.exitCode = 1;
}
