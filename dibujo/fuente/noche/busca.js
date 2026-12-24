// Con el mismo trabajo, qué da mejores finales: hacer muchos intentos y quedarse con el mejor, o ir
// abandonando a medias los que prometen menos.
//
//   MOTOR=../motor2/ node busca.js comienzos.json salida.json pesos.js [comienzos=40]
//   SOLO=uno,poda64: solo esas maneras de buscar
//
// Lee los comienzos de arranques.py y deja una lista con el mejor final de cada búsqueda, dos por
// comienzo y manera: k, la manera; a, qué comienzo; s, cuál de las dos; c, la clase; b, los puntos
// del comienzo; p, los que añade, y q, la nota que se pone la red. mide_busca.py les pone la del
// maestro. Imprime cuántos puntos calcula cada búsqueda, de media, y cuánto tarda.
const C = require('../datosweb/comun.js');
const fs = require('fs');

const [entrada, salida, pesos] = process.argv.slice(2, 5);
// lo que va detrás del número de comienzos, un presupuesto de puntos, ya no se usa
const [maximo = 40, , temperatura = C.TEMPERATURA] = process.argv.slice(5).map(Number);
const { m: motor } = C.abre(pesos, 128);

// dibujos: cuántos empieza. etapas: [en qué punto se paran a mirar, cuántos siguen]. rellena: hasta
// cuántos se vuelve a llegar en cada etapa, repitiendo los que siguen con otro azar
const MANERAS = {
  uno: { dibujos: 1 },
  mejor8: { dibujos: 8 },
  mejor16: { dibujos: 16 },
  mejor32: { dibujos: 32 },
  mejor64: { dibujos: 64 },
  poda32: {
    dibujos: 32,
    etapas: [
      [6, 16],
      [14, 8],
    ],
  },
  poda64: {
    dibujos: 64,
    etapas: [
      [6, 32],
      [14, 16],
    ],
  },
  poda128: {
    dibujos: 128,
    etapas: [
      [5, 48],
      [12, 20],
    ],
  },
  rama32: {
    dibujos: 32,
    etapas: [
      [6, 8],
      [14, 8],
      [24, 8],
    ],
    rellena: [24, 20, 12],
  },
  rama64: {
    dibujos: 64,
    etapas: [
      [6, 16],
      [14, 12],
      [24, 8],
    ],
    rellena: [40, 32, 20],
  },
};

function busca(clase, semilla, { dibujos, etapas = [], rellena }) {
  const vivos = new Map(); // por rama
  const acabados = [];
  let calculados = 0;
  let punto = 0;
  let etapa = 0;
  let copias = 0;
  for (let i = 0; i < dibujos; i++) {
    const rama = motor.nace({ clase, semilla: (semilla + i * 40503) >>> 0, temp: temperatura });
    vivos.set(rama, { puntos: [] });
  }
  const acaba = (rama, nota) => {
    acabados.push({ ...vivos.get(rama), nota });
    vivos.delete(rama);
  };

  // Se quedan los que más prometen y, si toca, se vuelve a llenar con copias suyas
  function criba(siguen, hasta) {
    const mejores = [...vivos]
      .map(([rama, dibujo]) => ({ rama, dibujo, promete: motor.e.promete(rama) }))
      .sort((a, b) => b.promete - a.promete);
    for (const { rama } of mejores.splice(siguen)) {
      motor.e.mata(rama);
      vivos.delete(rama);
    }
    const faltan = mejores.length ? hasta - mejores.length : 0;
    for (let j = 0; j < faltan; j++) {
      const { rama, dibujo } = mejores[j % mejores.length];
      const copia = motor.e.bifurca(rama, (semilla + 7919 * ++copias) >>> 0);
      if (copia >= 0) vivos.set(copia, { puntos: dibujo.puntos.slice() });
    }
  }

  for (;;) {
    const pasos = C.paso(motor);
    if (!pasos.length) break;
    calculados += pasos.length;
    punto++;
    for (const { rama, x, y, empieza, fin } of pasos) {
      if (fin !== 1) vivos.get(rama).puntos.push([x, y, empieza]);
      if (fin) acaba(rama, fin === 1 ? x : -9); // el que no ha levantado el lápiz no tiene nota
    }
    if (etapa < etapas.length && punto === etapas[etapa][0]) {
      criba(etapas[etapa][1], rellena ? rellena[etapa] : 0);
      etapa++;
    }
  }
  const mejor = acabados.sort((a, b) => b.nota - a.nota)[0];
  return { calculados, puntos: mejor ? C.redondea(mejor.puntos) : [], nota: mejor?.nota ?? -9 };
}

const solo = process.env.SOLO?.split(',');
const maneras = Object.keys(MANERAS).filter((nombre) => !solo || solo.includes(nombre));
const cuentas = Object.fromEntries(
  maneras.map((nombre) => [nombre, { calculados: 0, ms: 0, veces: 0 }]),
);
const comienzos = JSON.parse(fs.readFileSync(entrada, 'utf8')).filter(({ b }) => b.length < 70);
const cuantos = Math.min(maximo, comienzos.length);
const finales = [];
for (let i = 0; i < cuantos; i++) {
  const comienzo = comienzos[(i * (comienzos.length / cuantos)) | 0].b;
  C.lee(motor, comienzo);
  const probs = motor.probs();
  const clase = probs.indexOf(Math.max(...probs));
  for (const manera of maneras)
    for (let s = 0; s < 2; s++) {
      const principio = performance.now();
      const mejor = busca(clase, C.semilla(i * 977 + s * 131071), MANERAS[manera]);
      const cuenta = cuentas[manera];
      cuenta.calculados += mejor.calculados;
      cuenta.ms += performance.now() - principio;
      cuenta.veces++;
      finales.push({
        k: manera,
        a: i,
        s,
        c: clase,
        b: comienzo,
        p: mejor.puntos,
        q: mejor.nota,
      });
    }
}
for (const [manera, { calculados, ms, veces }] of Object.entries(cuentas))
  if (veces)
    console.log(
      manera.padEnd(8),
      'puntos',
      (calculados / veces).toFixed(0),
      'ms',
      (ms / veces).toFixed(1),
    );
fs.writeFileSync(salida, JSON.stringify(finales));
