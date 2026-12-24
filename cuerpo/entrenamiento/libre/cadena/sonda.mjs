// Lo que cada centro cree sobre hacia dónde está la luz, leído de su memoria (24 números) con
// una cuenta lineal.
//   node sonda.mjs [pesos.bin] [semilla] [salida.json]
// 1. Se ajusta la cuenta con cuerpos de uno a tres centros, al menos segundo y medio después de
//    cada cambio de rumbo.
// 2. Se mira, en cuerpos y semillas que no ha visto, cuánto se equivoca y cuánto tarda cada
//    centro en enterarse, según a cuántos centros está del que ve la luz.
import fs from 'node:fs';
import { abreMotor, cuerpos, ruta } from '../comun.mjs';

const [red = ruta('cadena/nueva.bin'), semilla = '900000', salida] = process.argv.slice(2);
const MEM = 24; // números de la memoria de cada pieza
const POR_PIEZA = 8; // lo que da el motor de cada pieza: x, y, z, orientación (4) y unión
const POR_MENTE = 28; // y de lo que piensa: su memoria y cuatro números más
const POR_SEGUNDO = 30; // decisiones

const motor = await abreMotor(ruta('libre.wasm'), red);
const nPiezas = motor.piezas();
const { buffer } = motor.memory;
const sale = new Float32Array(buffer, motor.salida(), nPiezas * POR_PIEZA);
const mente = new Float32Array(buffer, motor.memoria(), nPiezas * POR_MENTE);
motor.ponNervio(1);
motor.ponRumbo(0);
motor.ponRuido(0, 0.15);
motor.ponEdad(0, 0);

// a cuántos centros está cada uno del que ve la luz
function saltosDesde(ve, centros) {
  const saltos = centros.map(() => null);
  saltos[ve] = 0;
  const porMirar = [ve];
  while (porMirar.length) {
    const a = porMirar.shift();
    centros.forEach((_, b) => {
      const seTocan = centros[b].de === a || centros[a].de === b;
      if (!seTocan || saltos[b] != null) return;
      saltos[b] = saltos[a] + 1;
      porMirar.push(b);
    });
  }
  return saltos;
}

// el rumbo (x, y), visto desde un centro con esa orientación. Los dos primeros ejes
const enSusEjes = ([x, y, z, w], [rx, ry]) => [
  (1 - 2 * (y * y + z * z)) * rx + 2 * (x * y + w * z) * ry,
  2 * (x * y - w * z) * rx + (1 - 2 * (x * x + z * z)) * ry,
];

/**
 * Un cuerpo de esa clase, andando 'decisiones' con un rumbo que cambia cada 'entreCambios'. En
 * cada una, y por cada centro, llama a mira con: saltos, a cuántos centros está del que ve la luz;
 * memoria, la suya; rumbo, el que se pide, en sus ejes; segundos, desde el último cambio; y giro,
 * de cuánto fue.
 */
function corre(clase, semillaCuerpo, decisiones, entreCambios, mira) {
  const azar = cuerpos.azar(semillaCuerpo);
  const forma = cuerpos.forma(clase, azar);
  const arbol = cuerpos.arbol(motor, 0, forma, semillaCuerpo);
  const cuerpo = cuerpos.sortea(forma, azar);
  const ve = Math.floor(azar() * cuerpo.c.length);
  motor.ponVistas(0, 1);
  for (let k = 0; k < 4; k++) {
    cuerpos.medidas(motor, 0, k, cuerpo);
    motor.mundo(0, k, 0.9, 9.81);
    motor.coloca(0, k, 0, k * 400, 0.62 * cuerpo.e, azar() * 6.28, 0);
    motor.olvida(0, k);
    motor.ponVe(0, k, ve);
  }
  const saltos = saltosDesde(ve, cuerpo.c);
  const otraRapidez = () => 0.7 + 0.45 * azar(); // metros por segundo

  let angulo = azar() * 6.28;
  let giro = 0;
  let cambio = 0; // en qué decisión fue el último
  let rapidez = otraRapidez();
  for (let t = 0; t < decisiones; t++) {
    if (t && t % entreCambios === 0) {
      const nuevo = angulo + (azar() < 0.5 ? -1 : 1) * (1 + azar() * 1.8);
      giro = nuevo - angulo;
      angulo = nuevo;
      cambio = t;
      rapidez = otraRapidez();
    }
    for (let parte = 0; parte <= arbol.np; parte++)
      motor.meta(0, 0, parte, Math.cos(angulo), Math.sin(angulo), rapidez);
    // cómo están los centros al decidir, no después
    const orientaciones = arbol.cen.map((pieza) =>
      Array.from(sale.subarray(pieza * POR_PIEZA + 3, pieza * POR_PIEZA + 7)),
    );
    motor.tic(0, 1);
    if (t < 2 * POR_SEGUNDO) continue; // mientras arranca
    const rumbo = [Math.cos(angulo) * rapidez, Math.sin(angulo) * rapidez];
    arbol.cen.forEach((pieza, i) => {
      mira({
        saltos: saltos[i],
        memoria: mente.subarray(pieza * POR_MENTE, pieza * POR_MENTE + MEM),
        rumbo: enSusEjes(orientaciones[i], rumbo),
        segundos: (t - cambio) / POR_SEGUNDO,
        giro,
      });
    });
  }
}

// ---------- 1. ajustar la cuenta ----------
// Mínimos cuadrados con un poco de freno: rumbo ≈ cuenta · (memoria, 1), en cada eje
const TERMINOS = MEM + 1;
const productos = Array.from({ length: TERMINOS }, () => new Float64Array(TERMINOS));
const conRumbo = [new Float64Array(TERMINOS), new Float64Array(TERMINOS)];
const terminos = new Float64Array(TERMINOS);
let puntos = 0;
const DE_AJUSTE = [
  ...['cinco', 'seis', { n: 4 }, 'dos', 'tres'],
  ...[
    { c: 2, n: 6 },
    { c: 3, n: 7 },
    { c: 2, n: 8 },
  ],
];
for (let i = 0; i < 64; i++)
  corre(
    DE_AJUSTE[i % DE_AJUSTE.length],
    +semilla + i * 7919,
    18 * POR_SEGUNDO,
    2.5 * POR_SEGUNDO,
    ({ memoria, rumbo, segundos }) => {
      if (segundos < 1.5) return;
      terminos.set(memoria);
      terminos[MEM] = 1;
      for (let a = 0; a < TERMINOS; a++) {
        for (let b = 0; b < TERMINOS; b++) productos[a][b] += terminos[a] * terminos[b];
        conRumbo[0][a] += terminos[a] * rumbo[0];
        conRumbo[1][a] += terminos[a] * rumbo[1];
      }
      puntos++;
    },
  );

// Resuelve (productos + freno) · x = derecha por eliminación de Gauss-Jordan
function resuelve(derecha) {
  const freno = 1e-3 * puntos;
  const filas = productos.map((fila, i) => [
    ...fila.map((v, j) => v + (i === j ? freno : 0)),
    derecha[i],
  ]);
  for (let i = 0; i < TERMINOS; i++) {
    let mayor = i;
    for (let j = i; j < TERMINOS; j++)
      if (Math.abs(filas[j][i]) > Math.abs(filas[mayor][i])) mayor = j;
    [filas[i], filas[mayor]] = [filas[mayor], filas[i]];
    for (let j = 0; j < TERMINOS; j++) {
      if (j === i) continue;
      const veces = filas[j][i] / filas[i][i];
      for (let l = i; l <= TERMINOS; l++) filas[j][l] -= veces * filas[i][l];
    }
  }
  return filas.map((fila, i) => fila[TERMINOS] / fila[i]);
}
const cuenta = conRumbo.map(resuelve);
// hacia dónde cree un centro que hay que ir, en sus ejes
const loQueCree = (memoria) =>
  cuenta.map((pesos) => {
    let suma = pesos[MEM];
    for (let j = 0; j < MEM; j++) suma += pesos[j] * memoria[j];
    return suma;
  });

// ---------- 2. el examen ----------
const mediana = (v) => (v?.length ? v.slice().sort((a, b) => a - b)[v.length >> 1] : null);
const enGrados = (a) => (a == null ? null : +((a * 180) / Math.PI).toFixed(0));
// por saltos: cuánto se equivocan (radianes) cuando ya han pasado dos segundos del cambio, y, si
// el cambio fue grande, en cada decisión de esos dos segundos
const asentados = {};
const enterandose = {};
for (const clase of ['dos', 'tres', 'ciempies', 'largo'])
  for (let i = 0; i < 12; i++)
    corre(
      clase,
      +semilla + 5e6 + i * 7919,
      30 * POR_SEGUNDO,
      4 * POR_SEGUNDO,
      ({ saltos, memoria, rumbo, segundos, giro }) => {
        const cree = loQueCree(memoria);
        const error = Math.abs(
          cuerpos.vuelta(Math.atan2(cree[1], cree[0]) - Math.atan2(rumbo[1], rumbo[0])),
        );
        if (segundos >= 2) (asentados[saltos] ??= []).push(error);
        else if (Math.abs(cuerpos.vuelta(giro)) > 1) {
          const decision = Math.round(segundos * POR_SEGUNDO);
          ((enterandose[saltos] ??= [])[decision] ??= []).push(error);
        }
      },
    );

console.log('puntos de ajuste', puntos);
for (const saltos in asentados) {
  const errores = asentados[saltos];
  const cerca = errores.filter((e) => e < Math.PI / 4).length / errores.length;
  const tras = enterandose[saltos].filter((_, decision) => decision % 3 === 0).slice(0, 16);
  console.log(
    `a ${saltos} centros: error asentado, mediana ${enGrados(mediana(errores))} grados;`,
    `dentro de 45: ${(cerca * 100).toFixed(0)}%`,
    `| error tras el cambio, cada 0,1 s: ${tras.map((e) => enGrados(mediana(e))).join(' ')}`,
  );
}
if (salida)
  fs.writeFileSync(
    salida,
    JSON.stringify({ W: cuenta.map((pesos) => pesos.map((v) => +v.toFixed(4))) }),
  );
