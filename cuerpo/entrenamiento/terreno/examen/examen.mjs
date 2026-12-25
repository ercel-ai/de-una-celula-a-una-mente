// El examen del suelo roto, con el motor de la página: cuántos cuerpos cruzan. Cada cruce es un
// cuerpo sorteado, en un terreno que es solo suyo, al que se le pide que vaya recto 15 segundos.
//   node examen.mjs salida.json semilla n quien … [-- clases durezas patas]
//   n: cuántos cuerpos en cada casilla, de cuatro en cuatro
//   quien, tantos como se quiera. Todos pasan por los mismos cuerpos y los mismos terrenos:
//     red:pesos.bin:azar:prisa    una red. azar: el que se suma a sus gestos; prisa: los m/s que se
//                                 le piden
//     muda:pesos.bin:azar:prisa   la misma, con los mensajes entre piezas cortados
//     regla:numeros.txt           la fórmula con reflejos (../regla.h)
//     antes                       la marcha escrita a mano de antes, sin reflejos
//   clases: 0, llano; 1, bloques; 2, grietas; 3, piedras; 4, todo a la vez. Si no se dice, todas
//   durezas: de 0 a 1. Si no se dice, .2,.4,.6,.8,1. El llano no tiene
//   patas: cuántas se le sueltan por el camino; con 3, hasta quedarse en tres. Si no se dice, 0
//   H=2 delante: con dos hilos, en vez de cuatro
// La orden del examen de verdad está en ORDEN.txt. Los archivos se buscan donde se lanza, aquí y en
// ../../libre, que es donde está pub.bin.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { abreMotor, cuerpos, ruta as rutaLibre } from '../../libre/comun.mjs';

// se examina en el segundo lote del motor: el primero lleva cosas de la protagonista
const LOTE = 1;
const CRIATURAS = [0, 1, 2, 3]; // las que lleva un lote
const POR_PIEZA = 8; // lo que da el motor de cada una: x, y, z, orientación (4) y unión y apoyo
const POR_SEGUNDO = 30; // decisiones
const DURA = 15 * POR_SEGUNDO;
const META = 6; // metros que hay que avanzar para cruzar
const DE_PIE = 0.8; // y qué parte del tiempo, de pie

export const CLASES = ['llano', 'bloques', 'grietas', 'piedras', 'roto'];
const DUREZAS = [0.2, 0.4, 0.6, 0.8, 1];

/** Abre el motor de la página como lo usa la protagonista: solo el centro sabe el rumbo. */
export async function abre(archivo = rutaLibre('libre.wasm')) {
  const motor = await abreMotor(archivo);
  motor.ponRumbo(0);
  motor.ponNervio(1);
  return motor;
}

/** El mismo sorteo que en cuerpos.js: números de 0 a 1 a partir de una semilla. */
function sorteo(semilla) {
  return () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Qué patas pierde un cuerpo, en orden. Siempre le quedan tres. Es igual para todos. */
function lasQuePierde(nPatas, pierde, semilla) {
  const suerte = sorteo(semilla);
  const orden = [...Array(nPatas).keys()];
  for (let i = nPatas - 1; i > 0; i--) {
    const j = Math.floor(suerte() * (i + 1));
    [orden[i], orden[j]] = [orden[j], orden[i]];
  }
  return orden.slice(0, pierde === 3 ? nPatas - 3 : Math.min(pierde, nPatas - 3));
}

/**
 * El mayor ángulo sin ninguna pata, en grados. Por encima de 180, el cuerpo no puede estar quieto de
 * pie sobre las que le quedan.
 */
function mayorHueco(cuerpo, sueltas) {
  const VUELTA = 6.283185;
  const angulos = cuerpo.p
    .map((pata, i) => (sueltas.has(i) ? null : pata.ang))
    .filter((angulo) => angulo != null && isFinite(angulo))
    .map((angulo) => ((angulo % VUELTA) + VUELTA) % VUELTA)
    .sort((a, b) => a - b);
  let mayor = 0;
  angulos.forEach((angulo, i) => {
    const siguiente = i + 1 < angulos.length ? angulos[i + 1] : angulos[0] + VUELTA;
    mayor = Math.max(mayor, siguiente - angulo);
  });
  return Math.round(mayor * 57.2958);
}

/**
 * Cuatro cuerpos con las mismas patas, cada uno en su terreno. quien: ver leeQuien. pierde: cuántas
 * patas se les sueltan. Devuelve, de cada uno: sus patas (n), los metros que avanza (x), qué parte
 * del tiempo va de pie (pie), si cruza, qué parte del tiempo que apoya un pie lo arrastra (ar),
 * cuánto lo levanta a cada paso en llano, en metros (paso), y su mayor hueco entre patas.
 */
export function examinaCuatro(motor, quien, clase, dureza, semilla, pierde = 0) {
  const nPatas = 4 + (semilla % 3);
  const sortea1 = cuerpos.azar(semilla);
  const sinMedidas = cuerpos.forma({ c: 1, n: nPatas }, sortea1);
  const esRed = quien.tipo === 'red' || quien.tipo === 'muda';

  // ---------- montarlos ----------
  motor.ponRoto(LOTE, 1);
  const arbol = cuerpos.arbol(motor, LOTE, sinMedidas, semilla);
  motor.ponEdad(LOTE, 0);
  motor.ponNervio(quien.tipo === 'muda' ? 0 : 1);
  motor.ponRuido(LOTE, esRed ? quien.azar : 0);
  const examinados = CRIATURAS.map((k) => {
    const cuerpo = cuerpos.sortea(sinMedidas, sortea1);
    cuerpos.medidas(motor, LOTE, k, cuerpo);
    motor.pinta(clase, dureza, semilla * 4 + k);
    motor.alisa(0, 0, 0.7, 1.2); // sale de una plazoleta llana
    motor.ponSitio(LOTE, k, k);
    motor.mundo(LOTE, k, 0.9, 9.81);
    motor.coloca(LOTE, k, 0, 0, 0.6 * cuerpo.e, 0, 0);
    motor.olvida(LOTE, k);
    motor.ponRegla(LOTE, k, { regla: 1, antes: 2 }[quien.tipo] ?? 0);
    motor.ponVe(LOTE, k, -1);
    for (let parte = 0; parte <= arbol.np; parte++) {
      motor.meta(LOTE, k, parte, 1, 0, esRed ? quien.prisa : 1);
    }
    return cuerpo;
  });

  // ---------- lo que se apunta de cada uno ----------
  const porCriatura = motor.piezas() * POR_PIEZA;
  // la memoria del motor puede cambiar de sitio: se mira de nuevo en cada decisión
  const sale = () =>
    new Float32Array(motor.memory.buffer, motor.salida(), (LOTE + 1) * 4 * porCriatura);
  const centro = (k) => (LOTE * 4 + k) * porCriatura;
  const cuentas = CRIATURAS.map((k) => ({
    x: 0, // hasta dónde ha llegado
    desde: 0, // dónde empieza a contar
    empieza: 0, // y en qué decisión
    dePie: 0,
    apoyos: 0,
    arrastra: 0,
    levanta: 0, // metros, sumando los pasos
    pasos: 0,
    pie: [], // de cada pata, dónde tenía el pie y si apoyaba
    alto: [], // y lo más que lo ha levantado desde que no apoya
    caen: lasQuePierde(nPatas, pierde, semilla * 4 + k + 991),
    sueltas: new Set(),
  }));
  // a los 2 y a los 4 segundos; hasta quedarse en tres, una por segundo desde los 2. Los quince
  // segundos se cuentan desde que se suelta la última
  const cuando = pierde === 3 ? [60, 90, 120] : [60, 120];
  const { length: seSueltan } = cuentas[0].caen;
  const total = DURA + (seSueltan ? cuando[seSueltan - 1] : 0);

  /** Lo que hacen los pies de un cuerpo en esta decisión. */
  function miraPies(k, s) {
    const cuenta = cuentas[k];
    arbol.cad.forEach((cadera, i) => {
      if (cuenta.sueltas.has(i)) return;
      const pieza = cadera + 2;
      const p = centro(k) + pieza * POR_PIEZA;
      const [qx, qy, qz, qw] = s.subarray(p + 3, p + 7);
      const medio = motor.medio(LOTE, k, pieza);
      const x = s[p] + (1 - 2 * (qy * qy + qz * qz)) * medio;
      const apoya = s[p + 7] >= 2;
      const antes = cuenta.pie[i];
      if (apoya && antes?.apoya) {
        cuenta.apoyos++;
        cuenta.arrastra += (x - antes.x) * POR_SEGUNDO > 0.3; // m/s
      }
      cuenta.pie[i] = { x, apoya };
      if (clase) return;
      if (!apoya) {
        const grueso = motor.grueso(LOTE, k, pieza);
        const altura = s[p + 2] + 2 * (qx * qz - qw * qy) * medio - grueso;
        cuenta.alto[i] = Math.max(cuenta.alto[i] || 0, altura);
        return;
      }
      if (cuenta.alto[i] > 0.012) {
        cuenta.levanta += cuenta.alto[i];
        cuenta.pasos++;
      }
      cuenta.alto[i] = 0;
    });
  }

  // ---------- quince segundos ----------
  for (let t = 0; t < total; t++) {
    const cual = cuando.indexOf(t);
    for (const k of CRIATURAS) {
      const cuenta = cuentas[k];
      const pata = cual < 0 ? undefined : cuenta.caen[cual];
      if (pata === undefined) continue;
      motor.suelta(LOTE, k, arbol.cad[pata]);
      cuenta.sueltas.add(pata);
      cuenta.desde = cuenta.x = sale()[centro(k)];
      cuenta.dePie = 0;
      cuenta.empieza = t;
    }
    motor.tic(LOTE, LOTE + 1);
    const s = sale();
    for (const k of CRIATURAS) {
      const cuenta = cuentas[k];
      const c = centro(k);
      // si las cuentas del motor se disparan, rehace el cuerpo entero: se nota en que las patas
      // sueltas vuelven a estar unidas. Vale como que no cruza
      for (const i of cuenta.sueltas) {
        const unida = s[c + arbol.cad[i] * POR_PIEZA + 7] % 2 >= 0.5;
        if (unida && !cuenta.fallo) cuenta.fallo = t;
      }
      const haciaArriba = 1 - 2 * (s[c + 3] ** 2 + s[c + 4] ** 2); // 1, la espalda arriba
      if (Math.abs(s[c]) < 1e3) cuenta.x = Math.max(cuenta.x, s[c]);
      cuenta.dePie += haciaArriba > 0.3;
      miraPies(k, s);
    }
  }

  return cuentas.map((cuenta, k) => {
    const avanza = cuenta.x - cuenta.desde;
    const contadas = total - cuenta.empieza;
    const { fallo } = cuenta;
    return {
      n: nPatas,
      x: +avanza.toFixed(3),
      pie: +(cuenta.dePie / contadas).toFixed(3),
      cruza: !fallo && avanza >= META && cuenta.dePie >= DE_PIE * contadas ? 1 : 0,
      ...(fallo ? { fallo } : {}),
      ar: cuenta.apoyos ? +(cuenta.arrastra / cuenta.apoyos).toFixed(3) : 0,
      paso: cuenta.pasos ? +(cuenta.levanta / cuenta.pasos).toFixed(4) : 0,
      hueco: mayorHueco(examinados[k], cuenta.sueltas),
    };
  });
}

// ---------- quién se examina ----------
/** Un archivo que se nombra en una orden: donde se lanza, en esta carpeta o en ../../libre. */
export function busca(archivo) {
  const sitios = [
    path.resolve(archivo),
    fileURLToPath(new URL(archivo, import.meta.url)),
    rutaLibre(archivo),
  ];
  const sitio = sitios.find((s) => fs.existsSync(s));
  if (!sitio) throw new Error(`no está ${archivo}`);
  return sitio;
}

/** De 'red:pesos.bin:.05:1.9' a lo que hace falta para examinarla. */
export function leeQuien(nombre) {
  const [tipo, archivo, azar, prisa] = nombre.split(':');
  const numero = (valor, que) => {
    if (!valor || !isFinite(+valor)) throw new Error(`falta ${que} en ${nombre}`);
    return +valor;
  };
  if (tipo === 'red' || tipo === 'muda') {
    const [cuantoAzar, cuantaPrisa] = [numero(azar, 'azar'), numero(prisa, 'prisa')];
    return { nombre, tipo, red: busca(archivo), azar: cuantoAzar, prisa: cuantaPrisa };
  }
  if (tipo === 'regla') return { nombre, tipo, regla: busca(archivo) };
  if (tipo === 'antes') return { nombre, tipo };
  throw new Error(`no sé quién es ${nombre}`);
}

/** Los números de la fórmula, de un archivo de texto. */
export const leeNumeros = (archivo) =>
  fs.readFileSync(archivo, 'utf8').trim().split(/\s+/).map(Number);

/** Le pone al motor la red o los números de quien se examina. */
export function carga(motor, { red, regla }) {
  if (red) {
    const pesos = new Float32Array(motor.memory.buffer, motor.pesos(0), motor.npesos());
    pesos.set(new Float32Array(new Uint8Array(fs.readFileSync(red)).buffer, 0, pesos.length));
  }
  if (regla) {
    const numeros = leeNumeros(regla);
    const caben = motor.nregla();
    if (numeros.length !== caben) {
      throw new Error(`${regla}: ${numeros.length} números, hacen falta ${caben}`);
    }
    new Float32Array(motor.memory.buffer, motor.numerosRegla(0), caben).set(numeros);
  }
}

/** Las tareas de una casilla: de cuatro en cuatro cuerpos, cada una con su semilla. */
export function tareasDe(quien, clase, dureza, pierde, semilla, n) {
  const primera = semilla + clase * 1000 + Math.round(dureza * 10) * 100000;
  const tareas = [];
  for (let b = 0; b < n / 4; b++) {
    tareas.push({ quien, clase, dureza, pierde, semilla: primera + b });
  }
  return tareas;
}

/** Los cuatro resultados de una tarea, cada uno con la semilla de su terreno. */
export function haz(motor, { quien, clase, dureza, pierde, semilla }) {
  const cuatro = examinaCuatro(motor, quien, clase, dureza, semilla, pierde);
  return cuatro.map((uno, k) => ({ sem: semilla * 4 + k, ...uno }));
}

// ---------- un hilo: va haciendo las tareas que le mandan ----------
async function trabaja() {
  const motor = await abre();
  let cargado;
  parentPort.on('message', (tarea) => {
    if (tarea.quien.nombre !== cargado) carga(motor, tarea.quien);
    cargado = tarea.quien.nombre;
    parentPort.postMessage({ tarea, cuatro: haz(motor, tarea) });
  });
}

/** Reparte las tareas entre los hilos y llama a alAcabar con lo que da cada una. */
function reparte(tareas, hilos, alAcabar) {
  let siguiente = 0;
  let hechas = 0;
  return new Promise((termina, falla) => {
    for (let h = 0; h < hilos; h++) {
      const hilo = new Worker(fileURLToPath(import.meta.url));
      const manda = () => {
        if (siguiente < tareas.length) hilo.postMessage(tareas[siguiente++]);
        else hilo.terminate();
      };
      hilo.on('message', ({ tarea, cuatro }) => {
        alAcabar(tarea, cuatro);
        if (++hechas === tareas.length) termina();
        manda();
      });
      hilo.on('error', falla);
      manda();
    }
  });
}

/** Lo que se ve en la pantalla de una clase de suelo: todas sus durezas, en una línea. */
function linea(clase, casillas) {
  const media = (casos, que) => casos.reduce((suma, caso) => suma + que(caso), 0) / casos.length;
  const trozos = Object.keys(casillas)
    .sort()
    .map((dureza) => {
      const casos = casillas[dureza];
      const cruzan = String(casos.reduce((suma, { cruza }) => suma + cruza, 0)).padStart(3);
      const metros = media(casos, ({ x }) => x).toFixed(1);
      return `u${dureza}: ${cruzan}/${casos.length} ${metros}m`;
    });
  let andar = '';
  if (clase === 'llano') {
    const arrastra = (100 * media(casillas[0], ({ ar }) => ar)).toFixed(0);
    const paso = (100 * media(casillas[0], (caso) => caso.paso)).toFixed(1);
    andar = `arrastra ${arrastra} % paso ${paso} cm`;
  }
  return `  ${clase.padEnd(8)} ${trozos.join('  ')} ${andar}`;
}

async function principal() {
  const [salida, semilla, n, ...resto] = process.argv.slice(2);
  const corte = resto.includes('--') ? resto.indexOf('--') : resto.length;
  const examinados = resto.slice(0, corte).map(leeQuien);
  const lista = (texto, siNo) => texto?.split(',').map(Number) ?? siNo;
  const clases = lista(resto[corte + 1], [0, 1, 2, 3, 4]);
  const durezas = lista(resto[corte + 2], DUREZAS);
  const patas = lista(resto[corte + 3], [0]);

  // todo: [quién][cuántas pierde][clase][dureza], una lista de casos
  const todo = {};
  const tareas = [];
  for (const quien of examinados)
    for (const pierde of patas)
      for (const clase of clases)
        for (const dureza of clase ? durezas : [0]) {
          const porPatas = (todo[quien.nombre] ??= {});
          const porClase = (porPatas[pierde] ??= {});
          (porClase[CLASES[clase]] ??= {})[dureza] = [];
          tareas.push(...tareasDe(quien, clase, dureza, pierde, +semilla, +n));
        }
  await reparte(tareas, +(process.env.H || 4), ({ quien, pierde, clase, dureza }, cuatro) =>
    todo[quien.nombre][pierde][CLASES[clase]][dureza].push(...cuatro),
  );

  let disparadas = 0;
  for (const { nombre } of examinados)
    for (const pierde of patas) {
      const cuantas = pierde === 3 ? ', hasta quedarse en tres patas' : `, se le sueltan ${pierde}`;
      console.log(nombre + (pierde ? cuantas : ''));
      for (const clase of clases) {
        const casillas = todo[nombre][pierde][CLASES[clase]];
        for (const casos of Object.values(casillas)) {
          casos.sort((a, b) => a.sem - b.sem);
          disparadas += casos.filter(({ fallo }) => fallo).length;
        }
        console.log(linea(CLASES[clase], casillas));
      }
    }
  console.log('cuerpos con las cuentas disparadas:', disparadas);
  fs.writeFileSync(salida, JSON.stringify(todo));
  process.exit(0);
}

if (!isMainThread) await trabaja();
else if (process.argv[1] === fileURLToPath(import.meta.url)) await principal();
