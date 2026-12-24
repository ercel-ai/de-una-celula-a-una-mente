// Las 480 partidas del examen con lo que hay en la página (WebAssembly y pesos de 16 bits), no
// con el programa nativo. 160 por semilla: diez mundos y dieciséis partidas en cada uno. Cada
// partida se juega dos veces seguidas: imaginando 1200 futuros y sin imaginar.
//   node examen_pagina.mjs 424201 > medidas/pagina/424201-partidas.csv
// y lo mismo con las semillas 424202 y 424203.
// Usa los decide-*.js recién hechos en web/ o, si no están, los de la página.
import fs from 'fs';
const semilla = +process.argv[2];
const carpeta = fs.existsSync('web/decide-pesos.js') ? 'web/' : '../';
// lo que vale la constante que define un .js de la página
const leeConstante = (fichero, nombre) =>
  new Function(`${fs.readFileSync(carpeta + fichero, 'utf8')};return ${nombre}`)();
const red = leeConstante('decide-pesos.js', 'RED_DECIDE');
const wasm = Buffer.from(leeConstante('decide-motor.js', 'DECIDE_EXAMEN'), 'base64');
const {
  instance: { exports: motor },
} = await WebAssembly.instantiate(wasm);

// Escribe en la memoria del motor los pesos de una foto: cada bloque, enteros por su escala
function cargaPesos(foto) {
  const bytes = Uint8Array.from(Buffer.from(foto.b64, 'base64'));
  const enteros = foto.bits === 8 ? new Int8Array(bytes.buffer) : new Int16Array(bytes.buffer);
  const pesos = new Float32Array(motor.memory.buffer, motor.pesos(), motor.npesos());
  let desde = 0;
  for (const [n, escala] of foto.bloques) {
    for (let j = 0; j < n; j++) pesos[desde + j] = enteros[desde + j] * escala;
    desde += n;
  }
}

// Juega una partida entera. Devuelve los turnos que tarda en cazarla o 0 si se escapa, y los que
// bastaban jugando perfecto
function juegaPartida(partida, futuros) {
  const minimo = motor.partida(partida, futuros);
  let resultado = 0; // 0, sigue; 1, cazada; otra cosa, se escapa
  while (!resultado) resultado = motor.juega();
  const turnos = resultado === 1 ? new Int32Array(motor.memory.buffer, motor.sal(), 5)[4] : 0;
  return { turnos, minimo };
}

cargaPesos(red.fotos.at(-1));
console.log('semilla,mundo,partida,config,turnos,minimo');
for (let mundo = 0; mundo < 10; mundo++) {
  motor.mundo(semilla, mundo);
  if (!motor.empieza()) throw 'no cabe';
  while (motor.paso());
  for (let partida = 0; partida < 16; partida++)
    for (const futuros of [1200, 0]) {
      const { turnos, minimo } = juegaPartida(partida, futuros);
      console.log([semilla, mundo, partida, `pagina:${futuros}`, turnos, minimo].join());
    }
}
