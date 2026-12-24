// Los 1.024 finales del primer trazo de la película, como los hace la página: qué nota se pone la
// red en cada uno y cuál gana.
//
//   node notas1024.js [semillas=8] [salida] [trazos=1]
//
// Corta de dibujo.js las piezas que usa la página, buscándolas por su texto exacto. El dibujo.js de
// ahora lleva otros espacios y con él falla: hay que darle en PIEZA uno de antes. PIEZA y PESOS
// (variables de entorno): otro dibujo.js y otros pesos.
// Escribe un resumen por semilla y deja, en notas1024.json o donde se diga, los 1.024 de la
// primera: red, el comienzo; ES, los nombres, y L, de cada final: c, la clase; v, cuál de los
// cuatro de esa clase; k, el puesto de la clase, o 999; busca, cuántos dibujos empezó su búsqueda,
// o 0; nota; gana, lo que vale para la página, y pts, los puntos.
const fs = require('fs');
const C = require('./comun.js');

const { m, R, Motor } = C.abre(process.env.PESOS || __dirname + '/../../../pesos.js', 64);
const ES = R.ES;
const RAMAS = 64;
const PAGINA = fs.readFileSync(process.env.PIEZA || __dirname + '/../../../dibujo.js', 'utf8');
const SEMILLAS = +process.argv[2] || 8;
const SALIDA = process.argv[3] || 'notas1024.json';
const TRAZOS = +process.argv[4] || 1;

// ---------- lo que se toma de la página ----------

const trozo = (desde, hasta) => {
  const principio = PAGINA.indexOf(desde);
  return PAGINA.slice(principio, PAGINA.indexOf(hasta, principio));
};
// Cómo coloca el dibujo en la hoja, el trazo de la película, cómo lo redondea y cómo lo pasa a
// puntos de la red
const PIEZAS = `
let hoja={x:128,y:128,k:1},trazos=[];
const aRed=p=>[(p[0]-hoja.x)*hoja.k+128,(p[1]-hoja.y)*hoja.k+128];
${trozo('const ajustaHoja', '// Curva que')}
${trozo('const curva=', '\n\n// ---------- la mente')}
${trozo('const DEMOS=', 'function* traza')}
${trozo('const FRECUENTE', 'const OIDO')}
${trozo('const umbral', 'const orden')}
return {
  fichas: () => fichas(),
  pon: (n) => { trazos = DEMOS[0].slice(0, n).map(redonda) },
  intuye,
  umbral,
}`;
const limita = (x, minimo, maximo) => (x < minimo ? minimo : x > maximo ? maximo : x);
const pagina = new Function('ES', 'lim', PIEZAS)(ES, limita);

// ---------- el comienzo ----------

pagina.pon(TRAZOS);
const comienzo = pagina.fichas();
const ultimo = comienzo[comienzo.length - 1];
const minimo = pagina.umbral(comienzo) * 0.3; // lo que hay que pintar para que valga
C.lee(m, comienzo);
const cree = pagina.intuye([...m.probs()]); // la probabilidad de cada clase, según la página
const favoritas = [...cree.keys()].sort((a, b) => cree[b] - cree[a]);
const nueve = favoritas.slice(0, 9).map((c) => ES[c] + ' ' + cree[c].toFixed(2));
console.log('cree:', nueve.join(', '));

// ---------- los 1.024 finales ----------

// Cuatro por clase, de la más probable a la menos
function encargos(vuelta) {
  const base = Math.imul(1 + vuelta * 7919, 2654435761);
  return favoritas.flatMap((c, puesto) =>
    [0, 1, 2, 3].map((v) => ({
      c,
      v,
      k: v ? 999 : puesto,
      semilla: (base + c * 131 + v * 17) >>> 0,
      repetido: 0,
      busca: 0,
    })),
  );
}

// El primero de cada una de las nueve favoritas se elige entre varios
function busca(encargo) {
  const parte = encargo.k < 1 ? 1 : encargo.k < 3 ? 0.5 : 0.25;
  encargo.busca = Math.ceil(32 * parte);
  const mejor = C.busca(m, Motor, {
    clase: encargo.c,
    semilla: encargo.semilla,
    temp: C.TEMPERATURA,
    n: encargo.busca,
    desde: ultimo,
    minimo,
  }).mejor();
  encargo.pts = mejor.pts;
  encargo.nota = mejor.nota;
  encargo.ya = !!mejor.acabado;
}

// Los demás se dibujan una vez, y hasta tres más si pintan demasiado poco
function dibuja(cola) {
  const enRama = new Map();
  while (cola.length || enRama.size) {
    while (cola.length && enRama.size < RAMAS) {
      const encargo = cola[0];
      const temp = C.TEMPERATURA * (encargo.v ? 1.15 : 1);
      const rama = m.nace({ clase: encargo.c, semilla: encargo.semilla, temp });
      if (rama < 0) break;
      cola.shift();
      encargo.pts = [];
      enRama.set(rama, encargo);
    }
    const pasos = C.paso(m);
    if (!pasos.length) break;
    for (const { rama, x, y, empieza, fin } of pasos) {
      const encargo = enRama.get(rama);
      if (!encargo) continue;
      if (fin !== 1) encargo.pts.push([x, y, empieza]);
      if (!fin) continue;
      enRama.delete(rama);
      encargo.nota = fin === 1 ? x : -8; // -8: no cabía entero
      if (C.pintado(ultimo, encargo.pts) < minimo && encargo.repetido < 3) {
        encargo.repetido++;
        encargo.semilla = (encargo.semilla + encargo.repetido * 7717) >>> 0;
        cola.push(encargo);
      }
    }
  }
}

// Lo que vale un final para la página: lo probable de su clase, su nota y que añada bastante
function valor({ c, nota, ya, pts }) {
  const bastante = C.pintado(ultimo, pts) > pagina.umbral(comienzo) * 0.45 ? 1 : 0.3;
  return Math.pow(cree[c], 0.75) * Math.exp(0.8 * Math.max(-3, nota)) * (ya ? 0.6 : bastante);
}

function finales(vuelta) {
  const lista = encargos(vuelta);
  lista.filter((encargo) => encargo.k < 9).forEach(busca);
  dibuja(lista.filter((encargo) => !encargo.busca));
  for (const encargo of lista) encargo.gana = valor(encargo);
  return lista;
}

// ---------- el resumen ----------

function resume(vuelta, lista) {
  const notas = lista
    .filter((final) => !final.busca)
    .map((final) => final.nota)
    .sort((a, b) => a - b);
  const reparto = (parte) => notas[Math.floor(parte * (notas.length - 1))].toFixed(2);
  const primeros = (clave, cuantos) =>
    [...lista]
      .sort((a, b) => b[clave] - a[clave])
      .slice(0, cuantos)
      .map((final) => ES[final.c] + ' ' + final.nota.toFixed(1))
      .join(', ');
  console.log(
    `azar ${vuelta}: notas 5 % ${reparto(0.05)}, 25 % ${reparto(0.25)}, mitad ${reparto(0.5)}, ` +
      `75 % ${reparto(0.75)}, 95 % ${reparto(0.95)}; ` +
      `de 0,8 o más ${notas.filter((nota) => nota >= 0.8).length}; ` +
      `mejor nota: ${primeros('nota', 4)}; gana en la página: ${primeros('gana', 3)}`,
  );
}

const todos = [];
for (let vuelta = 0; vuelta < SEMILLAS; vuelta++) {
  todos.push(finales(vuelta));
  resume(vuelta, todos[vuelta]);
}
const L = todos[0].map(({ c, v, k, busca, nota, gana, pts }) => ({
  c,
  v,
  k,
  busca,
  nota: +nota.toFixed(3),
  gana,
  pts: C.redondea(pts),
}));
fs.writeFileSync(SALIDA, JSON.stringify({ red: comienzo, ES, L }));
