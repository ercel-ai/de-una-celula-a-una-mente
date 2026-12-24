// El mismo examen que examen.js con otros dibujos: los descartados, que el juego de Google no
// reconoció.
//
//   node exdesc.js parte de dibujos.bin salida.json
//
// dibujos.bin va como el fichero del examen (examen() en comun.js); el de los descartados está en
// registros/examen/descartados/desc.bin. Lo que deja es igual que lo de examen.js; lo lee hazde.py.
const fs = require('fs');
const C = require('./comun.js');

const [parte, de] = process.argv.slice(2).map(Number);
const { m } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js');

const sale = [];
C.examen(process.argv[4]).forEach((dibujo, i) => {
  if (i % de === parte) sale.push([i, dibujo.c, ...C.examina(m, dibujo)]);
});
fs.writeFileSync(process.argv[5], JSON.stringify(sale));
