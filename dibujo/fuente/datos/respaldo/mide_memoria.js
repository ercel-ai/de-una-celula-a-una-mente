// Lo que gana la red con su memoria: dibujos por segundo con ella y sin ella, cinco veces
// alternadas, un hilo y la máquina sola. Se queda con la mediana.
//
//   node mide_memoria.js > memoria5.txt
//
// PESOS (variable de entorno): sin decirlo, los de la página. Lo que escribe lo lee hazde.py.
const C = require('./comun.js');

const { m } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js', 24);
// un dibujo empezado, de dos trazos, como los da comun.js
const COMIENZO = [
  [44, 158, 1],
  [82, 100, 0],
  [146, 102, 0],
  [186, 138, 0],
  [214, 112, 0],
  [84, 99, 1],
  [80, 62, 0],
  [104, 93, 0],
];
m.prefijo(Float32Array.from(COMIENZO.flat()));

// Termina el comienzo tantas veces. Lee lo que deja el motor sin comun.js, para medir solo la red.
// dib: dibujos por segundo; ops: miles de millones de multiplicaciones por segundo
const corre = (cuantos) => {
  let empezados = 0;
  let acabados = 0;
  const antes = performance.now();
  m.e.multiplicaciones(); // pone la cuenta a cero
  for (;;) {
    while (
      empezados < cuantos &&
      m.nace({ clase: (empezados * 37) % 256, semilla: empezados + 1, temp: 0.62 }) >= 0
    )
      empezados++;
    const ramas = m.e.paso();
    if (!ramas) break;
    const pasos = m.f(3, 6 * ramas);
    for (let fin = 5; fin < 6 * ramas; fin += 6) if (pasos[fin]) acabados++;
  }
  const segundos = (performance.now() - antes) / 1000;
  return { dib: acabados / segundos, ops: m.e.multiplicaciones() / segundos / 1e9 };
};

const medidas = { con: [], sin: [] };
corre(500); // para que el motor esté ya compilado
for (let i = 0; i < 5; i++) {
  m.e.recuerda(1);
  medidas.con.push(corre(3000));
  m.e.recuerda(0);
  medidas.sin.push(corre(96));
  m.e.recuerda(1);
}

const mediana = (lista, clave) => lista.map((medida) => medida[clave]).sort((a, b) => a - b)[2];
for (const [nombre, lista] of Object.entries(medidas))
  console.log(
    nombre,
    'dibujos/s',
    lista.map((medida) => medida.dib.toFixed(1)).join(' '),
    'mediana',
    mediana(lista, 'dib').toFixed(1),
    '| miles de millones de multiplicaciones/s, mediana',
    mediana(lista, 'ops').toFixed(1),
    '|',
    m.version,
  );
