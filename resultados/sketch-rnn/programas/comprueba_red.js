// Lo que da el programa de Google, @magenta/sketch 0.2.0, con una de sus redes después de leer
// unos pasos, para comprobar que sketch_rnn.py hace la misma cuenta.
//
// node comprueba_red.js package/dist/magentasketch.js grandes/cat.gen.json google.json
// python3 sketch_rnn.py grandes/cat.gen.json google.json
const fs = require('fs');

const [ficheroPrograma, ficheroRed, salida] = process.argv.slice(2);
const CAMPANAS = 20;
const TEMPERATURA = 0.62;
// cuánto se mueve el lápiz en x y en y; después, si sigue, si se levanta y si se acaba
const PASOS = [
  [0, 0, 1, 0, 0],
  [12, -30, 1, 0, 0],
  [25, 4, 1, 0, 0],
  [-8, 40, 0, 1, 0],
  [60, -20, 1, 0, 0],
];

// Su programa está hecho para un navegador: aquí se le finge lo justo para que cargue
function cargaPrograma(fichero) {
  const nada = () => ({});
  const elemento = () => ({ getContext: () => null, style: {}, appendChild: nada });
  global.window = global;
  global.self = global;
  global.document = { createElement: elemento, body: elemento(), addEventListener: nada };
  const modulo = { exports: {} };
  const programa = new Function(
    'module',
    'exports',
    'window',
    'self',
    'global',
    fs.readFileSync(fichero, 'utf8'),
  );
  programa(modulo, modulo.exports, global, global, global);
  return modulo.exports.SketchRNN ? modulo.exports : global.ms || modulo.exports;
}

const { SketchRNN } = cargaPrograma(ficheroPrograma);
const [ficha, formas, pesos] = JSON.parse(fs.readFileSync(ficheroRed, 'utf8'));
const red = new SketchRNN('');
red.instantiateFromJSON(ficha, formas, pesos);
const estado = red.updateStrokes(PASOS, red.zeroState());
const prediccion = red.getPDF(estado, TEMPERATURA);
fs.writeFileSync(
  salida,
  JSON.stringify({
    pasos: PASOS,
    temperatura: TEMPERATURA,
    escala: red.scaleFactor, // entre cuánto divide los desplazamientos: la mitad de la de la ficha
    pi: [...prediccion.pi],
    mx: [...prediccion.muX],
    my: [...prediccion.muY],
    sx: [...prediccion.sigmaX],
    sy: [...prediccion.sigmaY].slice(0, CAMPANAS), // la biblioteca devuelve ahí números de más
    co: [...prediccion.corr],
    pen: [...prediccion.pen],
  }),
);
console.log('escala', red.scaleFactor, [...prediccion.pen]);
