// Cuánto tarda en rehacerse, con el mismo obrero que corre en la página. Va andando tras una luz
// que pasea.
//   node montaje.mjs prueba=arma|vuelta [opciones]
//     prueba=arma    la desmonta entera; prueba=vuelta le arranca una pata
//     casos=100      cuántas veces, desde el caso ini=0
//     limite=30      segundos que tiene
//     clase=largo    con otro cuerpo: los de CLASES en cuerpos.js. Si no, el de cinco patas
//     ayuda=0        sin las ayudas de la página
//     mudo=1         con los mensajes cortados
//     apaga=1        sin la red de las patas sueltas
//     lejos=1        con la luz muy lejos: el cuerpo se va
//     brio=.95       con cuánta fuerza salen las patas al desmontarla
//     despues=1      mira cómo queda: cuántas patas le tocan a cada centro, a qué velocidad anda
//                    los cinco segundos siguientes, contra los cinco de antes, y cuántas acaban
//                    panza arriba, y siguen así medio minuto y un minuto después
//     sigue=1        con despues=1, cuenta además las que andan despacio, antes y después
//     sal=x.json     guarda lo de cada caso
//   RED=cadena/nueva.bin, delante: con la red de los cuerpos de varios centros y un solo centro que
//   ve la luz, uno distinto en cada caso. Con ve=0, siempre el primero. Ver obr.mjs
import fs from 'node:fs';
import { obrero, otraRed } from './obr.mjs';

const opcion = { casos: 100, brio: 0.95, ayuda: 1 };
for (const dicho of process.argv.slice(2)) {
  const [nombre, valor] = dicho.split('=');
  opcion[nombre] = isNaN(+valor) ? valor : +valor;
}
const entera = opcion.prueba === 'arma';
const limite = opcion.limite || (entera ? 30 : 40);
const CUADROS = 30; // por segundo
const NO = 99; // no lo consiguió

const media = (v) => +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2);
const cuantos = (v, cumple) => v.filter(cumple).length;

async function prueba(caso) {
  globalThis.cola = [];
  const manda = await obrero({ manada: 4, semilla: caso });
  let cuadro, arbol; // lo último que ha contestado
  let tiempo, uniones, ultima; // segundos, patas que se han unido y cuándo lo hizo la última
  const aCero = () => (tiempo = uniones = ultima = 0);
  const escucha = () => {
    for (const m of cola) {
      if (m.q === 'fallo') throw m.m;
      if (m.q !== 'cuadro') continue;
      cuadro = m;
      if (m.arbol) arbol = m.arbol;
      tiempo += 1 / CUADROS;
      for (const aviso of m.av)
        if (aviso.q === 'union') {
          uniones++;
          ultima = tiempo;
        }
    }
    cola.length = 0;
  };
  aCero();
  escucha();

  // La luz da vueltas a su alrededor, con curvas, y ella la sigue
  let giro = caso * 2.4;
  let vaiven = caso * 1.7;
  const luz = [2, 0];
  const anda = async (cuadros) => {
    for (let k = 0; k < cuadros; k += 3) {
      vaiven += 0.1;
      giro += 0.016;
      const [x, y] = cuadro ? cuadro.ella : [0, 0];
      const angulo = giro + Math.sin(vaiven * 0.21) * 0.8;
      if (opcion.lejos) {
        luz[0] = 500 * Math.cos(caso * 2.4);
        luz[1] = 500 * Math.sin(caso * 2.4);
      } else {
        luz[0] += (x + 3.4 * Math.cos(angulo) - luz[0]) * 0.12;
        luz[1] += (y + 3.4 * Math.sin(angulo) - luz[1]) * 0.12;
      }
      await manda({ q: 'luz', p: luz.slice(), auto: !opcion.lejos });
      await manda({ q: 'pasos', n: 3 });
      escucha();
    }
  };
  const recorre = async (cuadros) => {
    const [x, y] = cuadro.ella;
    await anda(cuadros);
    return Math.hypot(cuadro.ella[0] - x, cuadro.ella[1] - y);
  };
  // a cuántos metros por segundo anda los cinco siguientes, sumando de medio en medio
  const velocidad = async () => {
    let metros = 0;
    for (let k = 0; k < 10; k++) metros += await recorre(CUADROS / 2);
    return metros / 5;
  };
  const patasDeCadaCentro = () => {
    const patas = arbol.cen.map(() => 0);
    for (const cadera of arbol.cad) {
      let pieza = arbol.pad[cadera];
      while (arbol.niv[pieza]) pieza = arbol.pad[pieza];
      patas[arbol.cen.indexOf(pieza)]++;
    }
    return patas;
  };
  // hacia dónde mira la espalda, de media entre sus centros: 1, arriba del todo; -1, abajo
  const espalda = () => {
    const { ella } = cuadro;
    const deUno = (c) => 1 - 2 * (ella[c * 8 + 3] ** 2 + ella[c * 8 + 4] ** 2);
    return arbol.cen.reduce((suma, c) => suma + deUno(c), 0) / arbol.cen.length;
  };

  await manda({ q: 'ayuda', v: !!opcion.ayuda });
  if (!entera) {
    const patas = 4 + (caso % 3);
    if (patas !== 5) await manda({ q: 'cuerpo', que: 'patas', v: patas - 5 });
  }
  if (opcion.clase) await manda({ q: 'cuerpo', que: 'clase', v: opcion.clase, semilla: caso * 77 });
  if (opcion.clase && otraRed && opcion.ve !== 0) {
    await manda({ q: 'pasos', n: 1 });
    escucha();
    await manda({ q: 've', b: arbol.cen[caso % arbol.cen.length], num: cuadro.num });
  }
  await anda(150 + ((caso * 7) % 60));
  const patas = cuadro.suelta.length;
  const medida = { caso, patas, andaba: await recorre(CUADROS) };
  if (opcion.despues) {
    medida.antes = await velocidad();
    medida.reparto = [patasDeCadaCentro()];
  }

  aCero();
  if (entera) await manda({ q: 'desmonta', brio: opcion.brio });
  else await manda({ q: 'arranca', i: caso % patas });
  if (opcion.mudo) await manda({ q: 'nervio', v: 0 });
  if (opcion.apaga)
    for (let i = 0; i < patas; i++)
      if (entera || i === caso % patas) await manda({ q: 'apaga', i, v: 1 });
  const faltan = entera ? patas : 1;
  while (tiempo < limite - 0.01 && uniones < faltan) await anda(3);
  medida.rehecha = uniones >= faltan;
  medida.tarda = medida.rehecha && ultima <= limite ? +ultima.toFixed(1) : NO;
  if (!opcion.despues || !medida.rehecha) return medida;

  await anda(CUADROS);
  medida.luego = await velocidad();
  medida.reparto.push(patasDeCadaCentro());
  // Si acaba panza arriba, se mira otra vez al medio minuto y al minuto. Con sigue=1, contados
  // desde aquí; sin él, el minuto se cuenta desde que se rehizo, y a la que se ha levantado no se
  // la espera
  medida.espalda = [espalda()];
  for (const segundos of opcion.sigue ? [30, 30] : [30, 24]) {
    const sigue = medida.espalda.at(opcion.sigue ? 0 : -1) < 0;
    if (!sigue) break;
    await anda(segundos * CUADROS);
    medida.espalda.push(espalda());
  }
  return medida;
}

const todas = [];
const primero = opcion.ini || 0;
for (let i = primero; i < primero + opcion.casos; i++) todas.push(await prueba(i));
const tiempos = todas
  .map((r) => r.tarda)
  .filter((x) => x < NO)
  .sort((a, b) => a - b);
const bien = tiempos.length; // cuántas lo consiguen
const sale = {
  ...opcion,
  limite,
  bien,
  total: opcion.casos,
  mediana: +(bien ? (tiempos[(bien - 1) >> 1] + tiempos[bien >> 1]) / 2 : 0).toFixed(1),
  min: tiempos[0],
  max: tiempos[bien - 1],
  en9: cuantos(tiempos, (x) => x <= 9),
  patas: todas[0].patas,
  andaba: media(todas.map((r) => r.andaba)),
};
const rehechas = todas.filter((r) => r.espalda);
if (opcion.despues) {
  const LENTA = 0.3; // metros por segundo
  sale.velAntes = media(rehechas.map((r) => r.antes));
  sale.velDespues = media(rehechas.map((r) => r.luego));
  if (opcion.sigue) {
    sale.lentasAntes = cuantos(rehechas, (r) => r.antes < LENTA);
    sale.lentasDespues = cuantos(rehechas, (r) => r.luego < LENTA);
  }
  const panzaArriba = (vez) => cuantos(rehechas, (r) => r.espalda[vez] < 0);
  sale.mismoReparto = cuantos(rehechas, ({ reparto: [antes, luego] }) => `${antes}` === `${luego}`);
  sale.panzaArriba = panzaArriba(0);
  if (opcion.sigue)
    sale.algunCentroSinPatas = cuantos(rehechas, ({ reparto }) => reparto[1].includes(0));
  sale.panzaMedioMinuto = panzaArriba(1);
  sale.panzaMinuto = panzaArriba(2);
}
if (opcion.sal)
  fs.writeFileSync(
    opcion.sal,
    JSON.stringify({
      T: todas.map((r) => r.tarda), // lo que tarda cada una, en segundos; 99, no lo consigue
      // y de las que lo consiguen: velocidad antes y después; qué caso es y cómo tiene la
      // espalda, también a los 30 y 60 segundos si acaba panza arriba; y las patas de cada
      // centro, antes y después
      A: rehechas.map((r) => r.antes),
      D: rehechas.map((r) => r.luego),
      Z: rehechas.map((r) => [r.caso, ...r.espalda.map((z) => +z.toFixed(2))]),
      R: rehechas.map((r) => r.reparto),
    }),
  );
console.log(JSON.stringify(sale));
process.exit(0);
