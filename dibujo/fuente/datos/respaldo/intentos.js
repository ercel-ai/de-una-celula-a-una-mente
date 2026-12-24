// Termina dibujos que la red no ha visto a partir de su primera cuarta parte, como lo hace la
// página: con su búsqueda, empezando 1, 4, 16, 32, 48 y 64 dibujos. Guarda el que enseñaría y la
// nota que se puso.
//
//   node intentos.js parte de [por clase=4] [fracción=.25]
//
// Hace uno de cada `de` casos, desde `parte`: así se reparte entre varios procesos. Lee los dibujos
// del examen (comun.js) y PESOS (variable de entorno; sin decirlo, los de la página). Deja
// in<parte>.json donde se lance: una lista de { i, su número en el examen; c, la clase; b, el
// comienzo; o, uno por cada número de intentos: [nota, 1 si lo acabó, los puntos que añade, los que
// calculó] }.
const fs = require('fs');
const C = require('./comun.js');

const [parte, de, porClase = 4, fraccion = 0.25] = process.argv.slice(2).map(Number);
const { m, Motor } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js', 64);
const INTENTOS = [1, 4, 16, 32, 48, 64];

function termina(clase, comienzo, intentos, semilla) {
  const busca = C.busca(m, Motor, {
    clase,
    semilla,
    temp: C.TEMPERATURA,
    n: intentos,
    desde: comienzo[comienzo.length - 1],
    minimo: C.umbral(comienzo) * 0.3,
  });
  const mejor = busca.mejor();
  return [+mejor.nota.toFixed(4), mejor.acabado ? 1 : 0, C.redondea(mejor.pts), busca.puntos];
}

const sale = C.comienzos(parte, de, porClase, fraccion).map(({ i, caso, c, comienzo }) => {
  C.lee(m, comienzo);
  const finales = INTENTOS.map((intentos, puesto) =>
    termina(c, comienzo, intentos, C.semilla(caso * 64 + puesto * 9 + 1)),
  );
  return { i, c, b: comienzo, o: finales };
});
fs.writeFileSync(`in${parte}.json`, JSON.stringify(sale));
