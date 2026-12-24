// Lo que comparten los programas que usan la red con Node: cargarla, hacerla dibujar y leer los
// dibujos del examen. Se usa con require; no se lanza.
//
// MOTOR (variable de entorno): la carpeta del motor o un motor.js ya montado, como el de la primera
// red, que es de otro tamaño y solo funciona con el suyo. Sin decirlo, fuente/motor.
//
// Un punto es [x, y, empieza], en un lienzo de 256 de lado; empieza es 1 si el lápiz llega saltando
// y ahí empieza un trazo.
const fs = require('fs');

const MOTOR = process.env.MOTOR || __dirname + '/../../motor/';
const MAX_PUNTOS = 159; // los que lee la red

// ---------- cargar la red ----------

// Las clases del motor, sin la parte que habla con la página: en el fichero va detrás
const sinMensajes = (codigo) => codigo.split(/if ?\(typeof postMessage/)[0] + '\n';

function codigoDelMotor() {
  const lee = (fichero) => fs.readFileSync(fichero, 'utf8');
  if (!MOTOR.endsWith('.js'))
    return sinMensajes(lee(MOTOR + 'trabajador.js')) + lee(MOTOR + 'wasm.js');
  const montado = lee(MOTOR);
  const clases = montado.slice(montado.indexOf('class Motor{'));
  return sinMensajes(clases) + montado.match(/^const WASM_DIBUJO=.*$/m)[0];
}

// De un pesos.js: m, el motor listo para llevar `ramas` dibujos a la vez; R, lo que trae el fichero
// (R.ES son los nombres de las 256 cosas), y Motor, la clase
exports.abre = (pesos, ramas = 1) =>
  new Function(
    codigoDelMotor() +
      '\n' +
      fs.readFileSync(pesos, 'utf8') +
      `\n;return{m:new Motor(RED_DIBUJO.datos,WASM_DIBUJO,${ramas}),R:RED_DIBUJO,Motor}`,
  )();

// ---------- hacerla dibujar ----------

exports.TEMPERATURA = 0.62; // la de la página: con más, los dibujos salen más distintos

// Una semilla para cada número, repartidas aunque los números vayan seguidos
exports.semilla = (n) => (n * 2654435761) >>> 0;

// Le da a leer a la red el comienzo de un dibujo: desde ahí seguirán los que haga
exports.lee = (motor, puntos) => motor.prefijo(Float32Array.from(puntos.flat()));

// Da un punto a cada dibujo que el motor tiene a medias. Devuelve una lista, vacía si no queda
// ninguno. fin: 0, sigue; 1, ha levantado el lápiz y ha acabado; 2, no caben más puntos. Con fin 1
// no hay punto: en x viene la nota que se pone la red
exports.paso = (motor) => {
  const cuantos = motor.e.paso();
  const pasos = [];
  if (!cuantos) return pasos;
  const resultado = motor.f(3, 6 * cuantos); // la zona 3 del motor: seis números por rama
  for (let k = 0; k < 6 * cuantos; k += 6) {
    const [rama, x, y, empieza, logp, fin] = resultado.subarray(k, k + 6);
    pasos.push({ rama, x, y, empieza, logp, fin });
  }
  return pasos;
};

// Hace dibujos enteros, sin podas ni elegir. Cada encargo: clase, semilla y temp. De cada dibujo:
// puntos, los que añade; nota, la que se pone, o undefined si no ha acabado; logp, la suma de los
// logaritmos de lo probable que veía cada paso, y pasos, cuántos ha dado
exports.dibuja = (motor, encargos) => {
  const dibujos = encargos.map(() => ({ puntos: [], nota: undefined, logp: 0, pasos: 0 }));
  const enRama = new Map();
  let empezados = 0;
  for (;;) {
    while (empezados < encargos.length) {
      const rama = motor.nace(encargos[empezados]);
      if (rama < 0) break; // no hay sitio hasta que acabe alguno
      enRama.set(rama, dibujos[empezados++]);
    }
    const pasos = exports.paso(motor);
    if (!pasos.length) return dibujos;
    for (const { rama, x, y, empieza, logp, fin } of pasos) {
      const dibujo = enRama.get(rama);
      dibujo.logp += logp;
      dibujo.pasos++;
      if (fin === 1) dibujo.nota = x;
      else dibujo.puntos.push([x, y, empieza]);
    }
  }
};

// Hace entera una búsqueda de la página (la clase Busca de motor/trabajador.js, que dice qué son
// las opciones) y la devuelve acabada. Con podas = false deja terminar todos los dibujos
exports.busca = (motor, Motor, opciones, podas = true) => {
  const busca = new Motor.Busca(motor, opciones);
  while (busca.vivos.size) {
    const pasos = exports.paso(motor);
    if (!pasos.length) break;
    busca.puntos += pasos.length;
    for (const { rama, x, y, empieza, fin } of pasos) busca.recibe(rama, x, y, empieza, fin);
    if (podas) busca.criba();
  }
  return busca;
};

// Cuánto hay que pintar para que cuente como terminar un dibujo, en puntos del lienzo: menos cuanto
// más pintado esté ya. Cada regla pide una parte: la búsqueda de la página, 0,3
exports.umbral = (puntos) => {
  let pintado = 0;
  for (let i = 1; i < puntos.length; i++) {
    const [x, y, empieza] = puntos[i];
    if (!empieza) pintado += Math.hypot(x - puntos[i - 1][0], y - puntos[i - 1][1]);
  }
  return Math.min(150, Math.max(30, 190 - 0.4 * pintado));
};

// Lo que pintan unos puntos añadidos detrás de `ultimo`
exports.pintado = (ultimo, puntos) => {
  let largo = 0;
  let anterior = ultimo;
  for (const punto of puntos) {
    if (!punto[2]) largo += Math.hypot(punto[0] - anterior[0], punto[1] - anterior[1]);
    anterior = punto;
  }
  return largo;
};

// Con un decimal
exports.redondea = (puntos) =>
  puntos.map(([x, y, empieza]) => [+x.toFixed(1), +y.toFixed(1), empieza]);

// En trazos, cada uno x, y, x, y…, sin decimales
exports.trazos = (puntos) => {
  const trazos = [];
  for (const [x, y, empieza] of puntos) {
    if (empieza === 1 || !trazos.length) trazos.push([]);
    trazos[trazos.length - 1].push(Math.round(x), Math.round(y));
  }
  return trazos;
};

// ---------- elegir al azar qué dibujar ----------

// Un azar que se repite con la misma semilla: números de 0 a 1
exports.azar = (semilla) => {
  let g = semilla;
  return () => {
    g = (Math.imul(g, 1664525) + 1013904223) >>> 0;
    return g / 4294967296;
  };
};

// Una de las clases que la red ve en el comienzo: entre las ocho primeras, las que lleguen al 30 %
// de la favorita, cada una con su probabilidad
exports.sorteaClase = (probs, azar) => {
  const candidatas = [...probs.keys()]
    .sort((a, b) => probs[b] - probs[a])
    .slice(0, 8)
    .filter((c, _, ocho) => probs[c] > probs[ocho[0]] * 0.3);
  let suma = 0;
  for (const c of candidatas) suma += probs[c];
  let queda = azar() * suma;
  for (const c of candidatas) {
    queda -= probs[c];
    if (queda <= 0) return c;
  }
  return candidatas[0];
};

// ---------- los dibujos del examen ----------

// Un dibujo en bytes, X con x e y seguidas y P con la pluma, a los puntos que lee la red: centrado
// y a 170 de lado
exports.coloca = (X, P) => {
  const n = P.length;
  let izquierda = 1e9;
  let arriba = 1e9;
  let derecha = -1e9;
  let abajo = -1e9;
  for (let i = 0; i < n; i++) {
    izquierda = Math.min(izquierda, X[2 * i]);
    arriba = Math.min(arriba, X[2 * i + 1]);
    derecha = Math.max(derecha, X[2 * i]);
    abajo = Math.max(abajo, X[2 * i + 1]);
  }
  const escala = 170 / Math.max(derecha - izquierda, abajo - arriba, 1);
  const x0 = 6 + 0.5 * (244 - (derecha - izquierda) * escala);
  const y0 = 6 + 0.5 * (244 - (abajo - arriba) * escala);
  const puntos = [];
  for (let i = 0; i < n; i++)
    puntos.push([
      (X[2 * i] - izquierda) * escala + x0,
      (X[2 * i + 1] - arriba) * escala + y0,
      P[i] === 1 ? 1 : 0,
    ]);
  return puntos;
};

// Lo mismo con un dibujo de examen(), sin lo que no le cabe a la red
exports.puntos = (dibujo) => exports.coloca(dibujo.X, dibujo.P).slice(0, MAX_PUNTOS);

// Los dibujos apartados para el examen, 100 de cada clase, o los de otro fichero igual. De cada
// uno: c, la clase; X, los puntos, x e y de 0 a 255, y P, la pluma: 1 donde empieza un trazo.
// En el fichero, cada dibujo es: clase, número de puntos n, 2n bytes de X y n de P
exports.examen = (fichero = __dirname + '/../../../registros/examen/25600/examen25600.bin') => {
  const bytes = fs.readFileSync(fichero);
  const dibujos = [];
  for (let i = 0; i < bytes.length; ) {
    const n = bytes[i + 1];
    const pluma = i + 2 + 2 * n;
    dibujos.push({
      c: bytes[i],
      X: bytes.subarray(i + 2, pluma),
      P: bytes.subarray(pluma, pluma + n),
    });
    i = pluma + n;
  }
  return dibujos;
};

// Cuánto se lleva pintado en cada punto, sin contar los saltos
exports.largos = (puntos) => {
  let largo = 0;
  return puntos.map((punto, i) => {
    if (i && !punto[2])
      largo += Math.hypot(punto[0] - puntos[i - 1][0], punto[1] - puntos[i - 1][1]);
    return largo;
  });
};

// Con cuántos puntos se llega a esa parte de lo pintado, de 0 a 1
exports.hasta = (puntos, parte) => {
  const largos = exports.largos(puntos);
  return largos.findIndex((largo) => largo >= parte * largos[largos.length - 1] - 1e-6) + 1;
};

// Los casos de «terminar»: de cada clase, porClase dibujos a partir del número 20, y de ellos uno
// de cada `de`, desde `parte`. A cada uno se le deja el comienzo, esa fracción de lo pintado.
// i, su número en el examen; caso, el que lleva aquí; c, la clase
exports.comienzos = (parte, de, porClase, fraccion) => {
  const casos = [];
  exports.examen().forEach((dibujo, i) => {
    const puesto = (i % 100) - 20;
    if (puesto < 0 || puesto >= porClase) return;
    const caso = dibujo.c * porClase + puesto;
    if (caso % de !== parte) return;
    const puntos = exports.puntos(dibujo);
    const comienzo = puntos.slice(0, exports.hasta(puntos, fraccion));
    // un punto suelto no es un trazo: se le añade otro al lado
    if (comienzo.length < 2) comienzo.push([comienzo[0][0] + 1.5, comienzo[0][1] + 1, 0]);
    casos.push({ i, caso, c: dibujo.c, comienzo });
  });
  return casos;
};

exports.PARTES = [0.15, 0.25, 0.5, 0.75, 1]; // cuánto se le enseña del dibujo, de lo pintado

// El examen de un dibujo. Por cada parte, tres números: cuántas clases ve más probables que la
// buena, cuál le parece que es y con qué seguridad
exports.examina = (motor, dibujo) => {
  const puntos = exports.puntos(dibujo);
  exports.lee(motor, puntos);
  return exports.PARTES.flatMap((parte) => {
    const probs = motor.probs(exports.hasta(puntos, parte));
    const buena = probs[dibujo.c];
    let delante = 0;
    let dice = 0;
    for (let c = 0; c < 256; c++) {
      if (probs[c] > buena) delante++;
      if (probs[c] > probs[dice]) dice = c;
    }
    return [delante, dice, +probs[dice].toFixed(3)];
  });
};
