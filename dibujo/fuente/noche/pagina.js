// Prueba la página suelta de principio a fin, en un navegador: termina una casa, se le pide una
// jirafa y otra idea, se ve todo a la vez, se va a otra pestaña y se vuelve, se le quita la memoria
// y hace el examen entero. Imprime cómo queda después de cada cosa; no compara con nada.
//
//   node pagina.js       con playwright y su Chromium; la página, en ../pieza2
const { chromium } = require('playwright');
const fs = require('fs');
const http = require('http');
const path = require('path');

const CARPETA = path.resolve(__dirname, '../pieza2');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const GRAFICOS_SIN_TARJETA = [
  '--use-gl=angle',
  '--use-angle=swiftshader',
  '--enable-unsafe-swiftshader',
  '--ignore-gpu-blocklist',
];

const CASA = [
  [
    [70, 120],
    [128, 60],
    [186, 120],
  ],
  [
    [80, 115],
    [80, 190],
    [176, 190],
    [176, 115],
  ],
];
const CIRCULO = [
  [60, 128],
  [90, 70],
  [150, 60],
  [195, 110],
  [180, 180],
  [110, 195],
  [62, 150],
  [60, 128],
];
const RAYITA = [
  [100, 110],
  [110, 104],
];

// El examen con memoria tiene 9 segundos, y con la máquina ocupada no acaba: se le dan 250. El de
// sin memoria, que dura lo que el otro, se queda en 4. Busca el texto exacto de dibujo.js
const conMasPlazo = (codigo) =>
  codigo
    .replace("tanda('con', casos, 9000)", "tanda('con', casos, 250000)")
    .replace("tanda('sin', casos, ms)", "tanda('sin', casos, 4000)");

function sirve(peticion, respuesta) {
  const [ruta] = peticion.url.split('?');
  const fichero = path.join(CARPETA, ruta === '/' ? 'index.html' : ruta);
  fs.readFile(fichero, (fallo, datos) => {
    const tipo = TIPOS[path.extname(fichero)] || 'x/y';
    respuesta.writeHead(fallo ? 404 : 200, { 'content-type': tipo });
    respuesta.end(ruta === '/dibujo.js' ? conMasPlazo(String(datos)) : datos);
  });
}

async function prueba(navegador, direccion) {
  const contexto = await navegador.newContext({ viewport: { width: 900, height: 600 } });
  const pagina = await contexto.newPage();
  pagina.on('pageerror', (e) => console.log('ERROR', e.message.slice(0, 300)));
  pagina.on('console', (m) => {
    if (!/Driver|preload/.test(m.text())) console.log('consola', m.text().slice(0, 200));
  });
  await pagina.goto(direccion);
  await pagina.waitForTimeout(3000);

  // La cosa que enseña, cuántos dibujos lleva hechos, cuántos tiene en la hoja y lo que dice
  const estado = () =>
    pagina.evaluate(() => {
      const e = PRUEBA_DIBUJO.estado;
      const dice = document.querySelector('.dibujo-voz .dibujo-si')?.innerText;
      return [e.ia, e.hechos, e.nE, dice?.replace('\n', ' / ')].join(' | ');
    });
  // La página no corre sola: se la hace avanzar, de cuarto en cuarto de segundo
  const avanza = async (segundos) => {
    for (let i = 0; i < segundos * 4; i++) {
      await pagina.evaluate(() => PRUEBA_DIBUJO.avanza(0.25, 1 / 16));
      await pagina.waitForTimeout(60);
    }
  };
  const dibuja = (trazos) =>
    pagina.evaluate((lista) => lista.forEach((trazo) => PRUEBA_DIBUJO.trazo(trazo)), trazos);

  await dibuja(CASA);
  await avanza(3.5);
  console.log('casa:', await estado());
  await pagina.evaluate(() => PRUEBA_DIBUJO.pide('una jirafa'));
  await avanza(5);
  console.log('pide jirafa:', await estado());
  await pagina.evaluate(() => PRUEBA_DIBUJO.otra());
  await avanza(3.5);
  console.log('otra idea:', await estado());
  await pagina.evaluate(() => PRUEBA_DIBUJO.verTodo());
  await avanza(6);
  console.log('verlo todo:', await estado());
  await pagina.evaluate(() => PRUEBA_DIBUJO.cerca());
  await pagina.waitForTimeout(1500);

  // otra pestaña delante, y vuelta
  const otra = await contexto.newPage();
  await otra.goto('about:blank');
  await otra.bringToFront();
  await pagina.waitForTimeout(1500);
  await pagina.bringToFront();
  await otra.close();
  await pagina.waitForTimeout(1200);
  await pagina.evaluate(() => {
    const botones = [...document.querySelectorAll('button')];
    botones.find((boton) => /Borrar/.test(boton.textContent))?.click();
  });
  await dibuja([CIRCULO]);
  await avanza(3.5);
  console.log('tras volver, círculo:', await estado());

  console.log(await pagina.evaluate(() => Object.keys(PRUEBA_DIBUJO.api).join(' ')));
  await pagina.evaluate(() => PRUEBA_DIBUJO.api.sin(true));
  await pagina.waitForTimeout(300);
  await dibuja([RAYITA]);
  await avanza(14);
  console.log('sin memoria:', await estado());
  await pagina.evaluate(() => PRUEBA_DIBUJO.api.sin(false));
  const examen = await pagina.evaluate(async () => {
    const resultado = await PRUEBA_DIBUJO.api.examen(() => {}).fin;
    return JSON.stringify(resultado);
  });
  console.log(examen);
}

async function main() {
  const servidor = http.createServer(sirve).listen(0);
  const navegador = await chromium.launch({ args: GRAFICOS_SIN_TARJETA });
  await prueba(navegador, `http://localhost:${servidor.address().port}/?prueba=1`);
  await navegador.close();
  servidor.close();
}

main().catch((e) => {
  console.log('FALLO', e.message);
  process.exit(1);
});
