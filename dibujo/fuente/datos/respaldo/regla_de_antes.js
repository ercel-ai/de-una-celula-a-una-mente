// Los mismos casos que intentos.js, pero eligiendo como la primera red: 64 dibujos sin nota propia,
// se releen a ciegas y gana el que mejor se reconoce.
//
//   node regla_de_antes.js parte de [por clase=4] [fracción=.25]
//
// Con MOTOR=…/registros/primera-red/motor.js y PESOS=…/registros/primera-red/pesos.js hace lo mismo
// con aquella; sin su motor sale mal y no avisa.
// Deja antes-<parte>.json donde se lance: una lista de { i, su número en el examen; c, la clase; b,
// el comienzo; o, por cada dibujo, [lo que vale según la regla, la media por paso de los logaritmos
// de lo probable que lo veía la red, los puntos que añade] }. Lo lee juez_np.py --junta.
const fs = require('fs');
const C = require('./comun.js');

const [parte, de, porClase = 4, fraccion = 0.25] = process.argv.slice(2).map(Number);
const PESOS = process.env.PESOS || __dirname + '/../../../pesos.js';
const { m: dibujante } = C.abre(PESOS, 32);
const { m: lectora } = C.abre(PESOS, 1); // la misma red, para releer lo dibujado
const DIBUJOS = 64;
const MAX_PUNTOS = 150; // uno más largo no se relee y vale cero

// Lo que vale un final: lo que se le reconoce la clase, y algo menos si añade poco
function valor(clase, comienzo, final) {
  const entero = comienzo.concat(final);
  if (!final.length || entero.length > MAX_PUNTOS) return 0;
  C.lee(lectora, entero);
  const pintado = C.pintado(comienzo[comienzo.length - 1], final);
  const probs = lectora.probs();
  return probs[clase] * (0.2 + 0.8 * Math.min(1, pintado / C.umbral(comienzo)));
}

const sale = C.comienzos(parte, de, porClase, fraccion).map(({ i, caso, c, comienzo }) => {
  C.lee(dibujante, comienzo);
  const encargos = Array.from({ length: DIBUJOS }, (_, vez) => ({
    clase: c,
    semilla: C.semilla(caso * 64 + vez),
    temp: C.TEMPERATURA,
  }));
  const finales = C.dibuja(dibujante, encargos).map((dibujo) => {
    const puntos = C.redondea(dibujo.puntos);
    return [valor(c, comienzo, puntos), dibujo.logp / dibujo.pasos, puntos];
  });
  return { i, c, b: comienzo, o: finales };
});
fs.writeFileSync(`antes-${parte}.json`, JSON.stringify(sale));
