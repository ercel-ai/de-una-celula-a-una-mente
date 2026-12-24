// La última columna de «Así aprendió a dibujar»: los mismos seis encargos y la misma semilla que
// aprende.js, hoja en blanco, pero como en la página: empieza 48 dibujos, aparta los flojos por el
// camino, relee a los ocho mejores y se queda uno.
//
//   node elige48.js [salida]
//
// Lee aprende_crudo.json, junto a este fichero. PESOS (variable de entorno): sin decirlo, los de la
// página. Deja, en elige48.json o donde se diga: Q, los encargos; semilla; intentos; t, los trazos
// de cada dibujo, y notas.
const fs = require('fs');
const C = require('./comun.js');

const GUARDADO = JSON.parse(fs.readFileSync(__dirname + '/aprende_crudo.json'));
const { m, R, Motor } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js', 64);
const ENCARGOS = GUARDADO.Q;
const SEMILLA = GUARDADO.SE[0];
const INTENTOS = 48;

C.lee(m, []);

function dibuja(cosa, intentos) {
  m.e.trunca(1); // la hoja, otra vez en blanco
  const busca = C.busca(m, Motor, {
    clase: R.ES.indexOf(cosa),
    semilla: SEMILLA,
    temp: C.TEMPERATURA,
    n: intentos,
    desde: [128, 128],
    minimo: 45,
  });
  const mejor = busca.mejor();
  return {
    trazos: C.trazos(mejor.pts),
    nota: +mejor.nota.toFixed(3),
    hechos: busca.hechos.length,
    acabados: busca.hechos.filter((dibujo) => dibujo.nota > -8).length, // -8: no cabía entero
  };
}

// De control: con un solo intento tiene que salir el dibujo que ya estaba guardado
const ultimo = GUARDADO.o[GUARDADO.o.length - 1].t;
const primeros = ultimo.filter((_, i) => i % GUARDADO.SE.length === 0); // los de SEMILLA
const iguales = ENCARGOS.filter(
  (cosa, i) => JSON.stringify(dibuja(cosa, 1).trazos) === JSON.stringify(primeros[i]),
);
console.log('con un intento, igual que lo guardado:', iguales.length, 'de', ENCARGOS.length);

const antes = Date.now();
const dibujos = ENCARGOS.map((cosa) => dibuja(cosa, INTENTOS));
const milisegundos = Date.now() - antes;
dibujos.forEach(({ trazos, nota, hechos, acabados }, i) => {
  const cosa = ENCARGOS[i];
  console.log(cosa, 'nota', nota, 'terminados', acabados, 'de', hechos, 'trazos', trazos.length);
});
console.log(milisegundos, 'ms');
fs.writeFileSync(
  process.argv[2] || 'elige48.json',
  JSON.stringify({
    Q: ENCARGOS,
    semilla: SEMILLA,
    intentos: INTENTOS,
    t: dibujos.map((dibujo) => dibujo.trazos),
    notas: dibujos.map((dibujo) => dibujo.nota),
  }),
);
