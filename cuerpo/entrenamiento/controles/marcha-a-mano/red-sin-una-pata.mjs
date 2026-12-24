// La red de la obra y la misma con los mensajes cortados, cuando les acaban de quitar una pata, en
// 192 cuerpos: la prueba mideSinPatas() de datos.mjs. Desde entrenamiento/:
//   node controles/marcha-a-mano/red-sin-una-pata.mjs     escribe una_corre.mjs
//   node una_corre.mjs salida.json una                    mide y deja salida.json: con y sin ellos
// una_corre.mjs es datos.mjs con esa parte añadida al final. Lo medido está en
// red-sin-una-pata.json.
import fs from 'fs';

const PARTE = `
if (parte === 'una') {
  const cuerpos = { sorteados: true, lotes: MUCHOS };
  const con = await mideSinPatas(redFinal, 1, cuerpos);
  const sin = await mideSinPatas(redFinal, 1, { ...cuerpos, nervio: 0 });
  fs.writeFileSync(salida, JSON.stringify({ con, sin }));
  for (const medida of [con, sin]) {
    const andan = medida.valores.filter((v) => v >= 0.5).length;
    console.log(JSON.stringify({ ...medida, valores: undefined }), andan);
  }
}
`;
fs.writeFileSync('una_corre.mjs', fs.readFileSync('datos.mjs', 'utf8') + PARTE);
