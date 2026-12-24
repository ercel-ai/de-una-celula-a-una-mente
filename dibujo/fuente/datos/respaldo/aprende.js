// El mismo encargo a la red en ocho momentos de su entrenamiento: primer intento, misma semilla,
// hoja en blanco.
//
//   FOTOS='[["una",215],["otra",5073],["",17410637]]' node aprende.js [cosas] [semillas] [salida]
//
// FOTOS (variable de entorno): de cada momento, el nombre de sus pesos en trabajo/fotos2/, sin .js,
// y cuántos dibujos había visto; sin nombre, los de PESOS o, sin decirlo, los de la página. T: la
// temperatura (0.62). cosas y semillas, separadas por comas. Deja, en aprende_crudo.json o donde se
// diga: Q, las cosas; SE, las semillas, y o, de cada momento, dibujos, los que había visto, y t,
// los trazos de lo que hace con cada cosa y semilla, cada uno x, y, x, y…
const fs = require('fs');
const C = require('./comun.js');

const TEMPERATURA = process.env.T ? +process.env.T : C.TEMPERATURA;
const FOTOS = JSON.parse(process.env.FOTOS);
const PESOS = process.env.PESOS || __dirname + '/../../../pesos.js';
const COSAS = (process.argv[2] || 'gato,bicicleta,casa,pez,cara,jirafa').split(',');
const SEMILLAS = (process.argv[3] || '1').split(',').map(Number);

function dibuja(motor, clase, semilla) {
  motor.e.trunca(1); // la hoja, otra vez en blanco
  const [dibujo] = C.dibuja(motor, [{ clase, semilla, temp: TEMPERATURA }]);
  return C.trazos(dibujo.puntos);
}

const momentos = FOTOS.map(([foto, dibujos]) => {
  const { m, R } = C.abre(foto ? `trabajo/fotos2/${foto}.js` : PESOS, 1);
  C.lee(m, []);
  const t = COSAS.flatMap((cosa) =>
    SEMILLAS.map((semilla) => dibuja(m, R.ES.indexOf(cosa), semilla)),
  );
  return { dibujos, t };
});
fs.writeFileSync(
  process.argv[4] || 'aprende_crudo.json',
  JSON.stringify({ Q: COSAS, SE: SEMILLAS, o: momentos }),
);
console.log(
  momentos
    .map(({ dibujos, t }) => `${dibujos}: ${t.map((trazos) => trazos.length).join(' ')}`)
    .join('\n'),
);
