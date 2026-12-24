// Si las búsquedas de la página acaban a tiempo en un aparato con pocos núcleos. Le dibuja unos
// cuantos comienzos en un navegador y mira cuándo llega la última respuesta.
//
//   node plazo.js <carpeta de la pieza> <núcleos que dice tener> <móvil: 0 o 1> [comienzos=12]
//
// Hace falta playwright y su Chromium. Los comienzos son los primeros de personas de arr.json
// (arranques_ab.py), que tiene que estar junto a este fichero. Imprime la mediana y lo peor, en
// milisegundos, cuántas búsquedas se quedan sin terminar y cuántos dibujos acaban por cada uno que
// empiezan.
const { chromium } = require('playwright');
const fs = require('fs');
const http = require('http');
const path = require('path');

const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const ESPERA = 9000; // ms que se le dan a cada comienzo

const [, , carpeta, nucleos, movil, cuantos = '12'] = process.argv;
const esMovil = movil === '1';

function sirve(peticion, respuesta) {
  const [ruta] = peticion.url.split('?');
  const fichero = path.join(carpeta, ruta === '/' ? 'index.html' : ruta);
  fs.readFile(fichero, (fallo, datos) => {
    const tipo = TIPOS[path.extname(fichero)] || 'x/y';
    respuesta.writeHead(fallo ? 404 : 200, { 'content-type': tipo });
    respuesta.end(datos);
  });
}

// Corre dentro de la página, antes que ella. Miente sobre los núcleos y se pone delante de sus
// trabajadores para apuntar en REG cada encargo: t, cuándo se pidió; p, cuántas búsquedas, y h, las
// respuestas: a los cuántos ms, cuántos dibujos acabó y con cuántos empezó
function espia(nucleos) {
  Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => nucleos });
  window.REG = [];
  const Trabajador = Worker;
  window.Worker = class extends Trabajador {
    constructor(codigo) {
      super(codigo);
      this.addEventListener('message', ({ data }) => {
        const encargo = REG.at(-1);
        for (const hallado of data.hallados || [])
          encargo?.h.push([
            Math.round(performance.now() - encargo.t),
            hallado.intentos,
            hallado.empezo,
          ]);
      });
    }
    postMessage(mensaje) {
      const busquedas =
        mensaje.tipo === 'imagina' ? mensaje.trabajos.filter((trabajo) => trabajo.n).length : 0;
      if (busquedas) {
        // lo que se pide en los mismos 60 ms es un solo encargo, repartido entre trabajadores
        let encargo = REG.at(-1);
        if (!encargo || performance.now() - encargo.t > 60)
          REG.push((encargo = { t: performance.now(), h: [], p: 0 }));
        encargo.p += busquedas;
      }
      super.postMessage(mensaje);
    }
  };
}

// También dentro de la página: hace el dibujo, espera a que acabe y devuelve lo apuntado
async function dibujaYEspera({ red, espera }) {
  const descansa = (ms) => new Promise((sigue) => setTimeout(sigue, ms));
  REG.length = 0;
  const trazos = [];
  for (const [x, y, empieza] of red) {
    if (empieza || !trazos.length) trazos.push([]);
    trazos.at(-1).push([x, y]);
  }
  for (const trazo of trazos) PRUEBA_DIBUJO.trazo(trazo);
  await descansa(60);
  const principio = performance.now();
  while (performance.now() - principio < espera) {
    await descansa(20);
    if (REG.length && !PRUEBA_DIBUJO.ocupada()) break;
  }
  return REG.at(-1);
}

async function mide(pagina, comienzos) {
  const tardan = []; // ms hasta la última respuesta de cada comienzo
  const rinden = []; // dibujos acabados por cada uno empezado
  let pedidas = 0;
  let sinTerminar = 0;
  for (const { n, red } of comienzos) {
    const encargo = await pagina.evaluate(dibujaYEspera, { red, espera: ESPERA });
    if (!encargo || !encargo.h.length) {
      console.log('sin búsquedas', n);
      continue;
    }
    tardan.push(Math.max(...encargo.h.map(([ms]) => ms)));
    for (const [, intentos, empezo] of encargo.h) if (empezo >= 8) rinden.push(intentos / empezo);
    pedidas += encargo.p;
    sinTerminar += encargo.p - encargo.h.length;
  }
  tardan.sort((a, b) => a - b);
  const media = rinden.reduce((a, b) => a + b, 0) / rinden.length;
  console.log(
    `núcleos ${nucleos} móvil ${movil}: última búsqueda, ` +
      `mediana ${tardan[tardan.length >> 1]} ms, ` +
      `la peor ${tardan.at(-1)}; búsquedas ${pedidas}, sin terminar ${sinTerminar}; ` +
      `intentos por cada uno empezado, media ${media.toFixed(2)} ` +
      `mínimo ${Math.min(...rinden).toFixed(2)}`,
  );
}

async function main() {
  const comienzos = JSON.parse(fs.readFileSync(__dirname + '/arr.json'))
    .filter(({ tipo }) => tipo === 'persona')
    .slice(0, +cuantos);
  const servidor = http.createServer(sirve).listen(0);
  const navegador = await chromium.launch();
  const contexto = await navegador.newContext({
    viewport: esMovil ? { width: 390, height: 660 } : { width: 1280, height: 800 },
    hasTouch: esMovil,
    isMobile: esMovil,
  });
  const pagina = await contexto.newPage();
  pagina.on('pageerror', (e) => console.log('ERROR', e.message.slice(0, 300)));
  await pagina.addInitScript(espia, +nucleos);
  await pagina.goto(`http://localhost:${servidor.address().port}/?prueba=1`);
  await pagina.waitForTimeout(1200);
  await mide(pagina, comienzos);
  await navegador.close();
  servidor.close();
}

main().catch((e) => {
  console.log('FALLO', e.message);
  process.exit(1);
});
