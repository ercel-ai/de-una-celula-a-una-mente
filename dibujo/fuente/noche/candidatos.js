// Todos los finales que acaba una búsqueda de 48, con lo que hace falta para probar reglas de
// elegir: la nota que se pone la red, cuánto reconoce ella el dibujo al releerlo sin saber qué
// quería dibujar, y cuánto lo reconoce la red de antes, que es otra red, con otros pesos.
//
//   node candidatos.js arr.json cand0.json parte de
//   PEDIDA=1: dibuja lo que era de verdad, y no lo que ve la red
//
// Lee los comienzos de arranques_ab.py: uno de cada `de`, desde `parte`. Los pesos y los motores,
// los de las rutas de abajo. Deja dos búsquedas por comienzo, menos las que lo dan por acabado:
// a y t, el nombre y el tipo del comienzo; s, cuál de las dos; c, la clase; b, los puntos del
// comienzo, y l, los finales: n, la nota; r, cuánto lo reconoce; v, cuánto lo reconoce la de antes
// y si es lo primero que le parece (0 si el dibujo no le cabe), y p, los puntos que añade.
// Los lee mide_k.py.
const C = require('../datosweb2/comun.js');
const fs = require('fs');

const [entrada, salida] = process.argv.slice(2, 4);
const [parte, de] = process.argv.slice(4).map(Number);
const MAX_PUNTOS = 150;

const { m: motor, Motor } = C.abre('trabajo/pieza2/pesos.js', 48);
const relee = redDeAntes();

function redDeAntes() {
  const lee = (fichero) => fs.readFileSync(fichero, 'utf8');
  const codigo = [
    lee('trabajo/motor_ok/trabajador.js').split('if(typeof postMessage')[0],
    lee('trabajo/motor_ok/wasm.js'),
    lee('trabajo/pieza/pesos.js'),
    ';return new Motor(RED_DIBUJO.datos,WASM_DIBUJO,1)',
  ];
  return new Function(codigo.join('\n'))();
}

const masProbable = (probs) => probs.indexOf(Math.max(...probs));

function loQueVeLaDeAntes(puntos, clase) {
  if (puntos.length >= MAX_PUNTOS) return 0;
  C.lee(relee, puntos);
  const probs = relee.probs();
  return [+probs[clase].toFixed(4), masProbable(probs) === clase ? 1 : 0];
}

const busquedas = [];
JSON.parse(fs.readFileSync(entrada)).forEach((comienzo, i) => {
  if (i % de !== parte) return;
  const puntos = comienzo.red;
  C.lee(motor, puntos);
  const pedida = comienzo.c >= 0 && process.env.PEDIDA;
  const clase = pedida ? comienzo.c : masProbable(motor.probs());
  for (let s = 0; s < 2; s++) {
    const busca = C.busca(motor, Motor, {
      clase,
      semilla: C.semilla(i * 977 + s * 131071),
      temp: C.TEMPERATURA,
      n: 48,
      desde: puntos.at(-1),
      minimo: C.umbral(puntos) * 0.3,
    });
    if (busca.acabado()) continue;
    const finales = busca.hechos.filter(({ nota }) => nota > -8);
    if (!finales.length) continue;
    busquedas.push({
      a: comienzo.n,
      t: comienzo.tipo,
      s,
      c: clase,
      b: puntos,
      l: finales.map(({ pts, nota }) => ({
        n: +nota.toFixed(3),
        r: +motor.reconoce(pts, clase).toFixed(4),
        v: loQueVeLaDeAntes(puntos.concat(pts), clase),
        p: C.redondea(pts),
      })),
    });
  }
});
fs.writeFileSync(salida, JSON.stringify(busquedas));
