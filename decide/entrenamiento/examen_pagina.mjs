// las 480 partidas del examen con lo que hay en la página (WebAssembly y pesos de 16 bits), no con el programa nativo
//   node examen_pagina.mjs semilla > medidas/pagina/semilla.csv
import fs from 'fs';
const sem = +process.argv[2];
const D = fs.existsSync('web/decide-pesos.js') ? 'web/' : '../';
const RED = new Function(fs.readFileSync(D + 'decide-pesos.js', 'utf8') + ';return RED_DECIDE')(),
  DE = new Function(fs.readFileSync(D + 'decide-motor.js', 'utf8') + ';return DECIDE_EXAMEN')();
const {
  instance: { exports: m },
} = await WebAssembly.instantiate(Buffer.from(DE, 'base64'));
{
  const f = RED.fotos.at(-1),
    b = Uint8Array.from(Buffer.from(f.b64, 'base64')),
    e = f.bits === 8 ? new Int8Array(b.buffer) : new Int16Array(b.buffer),
    d = new Float32Array(m.memory.buffer, m.pesos(), m.npesos());
  let o = 0;
  for (const [n, s] of f.bloques) {
    for (let j = 0; j < n; j++) d[o + j] = e[o + j] * s;
    o += n;
  }
}
console.log('semilla,mundo,partida,config,turnos,minimo');
for (let q = 0; q < 10; q++) {
  m.mundo(sem, q);
  if (!m.empieza()) throw 'no cabe';
  while (m.paso());
  for (let g = 0; g < 16; g++)
    for (const f of [1200, 0]) {
      const min = m.partida(g, f);
      let r = 0;
      while (!r) r = m.juega();
      console.log(
        [
          sem,
          q,
          g,
          'pagina:' + f,
          r === 1 ? new Int32Array(m.memory.buffer, m.sal(), 5)[4] : 0,
          min,
        ].join(),
      );
    }
}
