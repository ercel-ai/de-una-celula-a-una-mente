// La carrera del final de la película, sin dibujarla: el obrero de la página tal cual (física,
// redes, montarse sola, suelo roto y la fórmula al lado), con las mismas órdenes que le da ella.
//   node repite.mjs salida.json [cuántas] [desde]      si no se dice, 384 desde la 300000
//   node repite.mjs --antes salida.json [cuántas] [desde]                 192 desde la 5000
//   node repite.mjs --formula=otra.txt salida.json     con otros números en la fórmula: ../formulas/
//   node repite.mjs --cortes=cortes.json salida.json   y a qué segundo habría cortado la página
// Lo que salió es carrera.json, con sus cortes en carrera-cortes.json, y, con --antes,
// carrera-antes.json. Tardan de uno a cuatro minutos.
//
// Cada una: anda un rato, se desmonta, se vuelve a montar y se pone de pie. Se rompe el suelo y
// ella se queda quieta mientras pierde dos patas. Entonces sale a su lado la fórmula, a la misma
// altura y con las mismas tres, y las dos tienen 15 segundos para avanzar 6 metros.
//
// Con --antes, la salida que hubo hasta la versión 35 de la página: la fórmula ya estaba allí, y
// las dos echaban a andar mientras perdían las patas. Los 15 segundos empezaban al soltarse la
// última.
//
// La página, si ninguna ha llegado, corta a partir de los 8 segundos en cuanto pasan 3,5 sin que
// entre las dos avancen más de 20 centímetros. Aquí no se corta, pero se cuenta también cuántas
// habrían llegado con ese corte.
import fs from 'node:fs';
import { desempaca, formula, huella, motores, obrero, redes } from './pagina.mjs';

const POR_SEGUNDO = 30; // decisiones. La página las pide de tres en tres
const DE_GOLPE = 3;
const META = 6; // metros
const PRISA = 1.9; // m/s que se le piden a las dos en la carrera. Los pone el obrero
const SUELO = { clase: 1, dureza: 0.8 }; // bloques

const [opciones, sueltas] = [true, false].map((si) =>
  process.argv.slice(2).filter((x) => x.startsWith('--') === si),
);
const ANTES = opciones.includes('--antes');
const OTRA_FORMULA = opciones.find((x) => x.startsWith('--formula='))?.slice('--formula='.length);
const CORTES = opciones.find((x) => x.startsWith('--cortes='))?.slice('--cortes='.length);
const [salida, cuantas = ANTES ? 192 : 384, desde = ANTES ? 5000 : 300000] = sueltas;
const AL_LADO = ANTES ? 1.7 : 2.4; // a cuántos metros de ella sale la fórmula

// Lo que mide la escena. La manada corre en otro motor, pero gasta del mismo azar con el que se
// sortea qué patas pierden las dos: por eso todo lo suyo tiene que ser lo de las carreras que se
// guardaron. Las de antes se grabaron de un móvil con una manada de 24; las de ahora, de un
// ordenador con 276. Al repetirlas solo van cuatro.
const ESCENA = ANTES
  ? { area: 2, radio: Math.sqrt(5.5 + 24 * 2) + 1, claro: 3.9 }
  : { area: 1.75, radio: 32.392674304684526, claro: 3.3 };

const { edades, cruz = [], lejos, rota } = redes();
const todas = [...edades, ...cruz, lejos, rota];
const pesos = todas.map(desempaca);
const BASE = edades.length - 1; // la red de siempre
const OTRA = BASE + cruz.length + 1; // la de los cuerpos de varios centros
const ROTA = todas.length - 1; // la del suelo roto
const REGLA = OTRA_FORMULA
  ? fs.readFileSync(OTRA_FORMULA, 'utf8').trim().split(/\s+/).map(Number)
  : formula();
const deLaPagina = motores();
const creaObrero = new Function(
  'postMessage',
  'performance',
  'setTimeout',
  'clearTimeout',
  `let onmessage;${obrero()};OBRERO();return (data) => onmessage({ data });`,
);

function sorteo(semilla) {
  return () => {
    semilla = (semilla + 0x6d2b79f5) | 0;
    let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** 1, con la espalda hacia arriba; -1, panza arriba. */
const haciaArriba = (cuerpo) => 1 - 2 * (cuerpo[3] ** 2 + cuerpo[4] ** 2);
const redondea = (x, decimales = 1) => +x.toFixed(decimales);

async function carrera(semilla) {
  const suerte = sorteo(semilla * 7919 + 13);
  let cuadro = null; // lo último que ha contado el obrero: dónde está ella, la fórmula, sus patas
  const manda = creaObrero(
    (mensaje) => {
      if (mensaje.q === 'cuadro') cuadro = mensaje;
      else if (mensaje.q === 'fallo') console.log(mensaje);
    },
    { now: () => 0, timeOrigin: 0 },
    () => 0,
    () => 0,
  );

  // Lo mismo que le manda la página
  await manda({
    q: 'crea',
    wasm: deLaPagina.wasm.slice(0),
    libre: deLaPagina.libre.slice(0),
    edades: pesos.map((p) => new Float32Array(p)),
    guiadas: todas.map(({ g }) => !!g),
    regla: REGLA,
    edad: 0,
    ruido: edades[0].r,
    cfg: {
      ...{ prota: true, numero: 0, obreros: 1, manada: 4, semilla: 11 + semilla * 101 },
      ...{ ...ESCENA, caidas: 0.5, tregua: 5 },
      ...{ vuelve: 4.4, espera: 0.95, iman: 0.24, tiron: 0.3, vista: -1.05, cx: 0, cy: 0 },
      ...{ base: BASE, otra: OTRA, rota: ROTA },
    },
  });

  /** Deja pasar unas decisiones, con la luz donde diga 'luz', o hasta que 'para' diga que sí. */
  function pasan(decisiones, luz, para = () => false) {
    for (let i = 0; i < decisiones; i += DE_GOLPE) {
      const [x, y] = cuadro ? cuadro.ella : [0, 0];
      manda({ q: 'luz', p: luz(x, y), auto: true, ojo: [x - 5, y - 3], lejos: 5.5 });
      manda({ q: 'pasos', n: DE_GOLPE });
      if (para()) return i;
    }
    return decisiones;
  }

  // ---------- anda, se desmonta y se vuelve a montar ----------
  manda({ q: 'gravedad', v: 9.81 });
  manda({ q: 'rival', v: 0 });
  manda({ q: 'nace' });
  manda({ q: 'edad', v: BASE, ruido: edades[BASE].r });
  let angulo = suerte() * 6.28;
  const daVueltas = (x, y) => {
    angulo += 0.03;
    return [x + 3 * Math.cos(angulo), y + 3 * Math.sin(angulo)];
  };
  pasan(60 + Math.floor(suerte() * 20) * 3, daVueltas);
  // con cuánta fuerza salen las patas: como en el ordenador y como en el móvil
  manda({ q: 'desmonta', brio: semilla % 2 ? 0.95 : 0.7 });
  const entera = () => cuadro.suelta.slice(0, 5).every((desdeCuando) => desdeCuando === -1);
  const montarse = pasan(40 * POR_SEGUNDO, daVueltas, entera) / POR_SEGUNDO;
  pasan(84, daVueltas);

  // ---------- no empieza hasta que lleva un segundo de pie ----------
  let dePie = 0;
  const deEspera = pasan(14 * POR_SEGUNDO, daVueltas, () => {
    dePie = haciaArriba(cuadro.ella) > 0.6 ? dePie + 0.1 : 0;
    return dePie >= 1;
  });
  const antes = {
    sem: semilla,
    espera: redondea(deEspera / POR_SEGUNDO),
    tm: redondea(montarse), // lo que tarda en montarse
  };
  if (dePie < 1) return { ...antes, no: 1, ella: 0, otra: 0 };

  // ---------- cambia de red ----------
  manda({ q: 'edad', v: ROTA, ruido: rota.r });
  let caeA = 0; // décimas que pasa volcada, todavía en llano
  if (!ANTES) {
    pasan(45, daVueltas, () => {
      caeA += haciaArriba(cuadro.ella) < 0.3;
      return false;
    });
    dePie = 0;
    pasan(8 * POR_SEGUNDO, daVueltas, () => {
      dePie = haciaArriba(cuadro.ella) > 0.6 ? dePie + 0.1 : 0;
      return dePie >= 0.6;
    });
  }

  // ---------- se rompe el suelo, y pierden dos patas ----------
  const [x, y] = cuadro.ella;
  const rumbo = suerte() * 6.283;
  const [rx, ry] = [Math.cos(rumbo), Math.sin(rumbo)];
  const alLado = [-ry * AL_LADO, rx * AL_LADO]; // dónde sale la fórmula
  const semillaSuelo = 7 + Math.floor(suerte() * 90);
  const llanos = [
    [x, y],
    [x + alLado[0], y + alLado[1]],
  ];
  const recta = (px, py) => [px + 5 * rx, py + 5 * ry];
  let caeB = 0; // décimas que pasa volcada desde que pierde la segunda pata hasta que sale
  if (!ANTES) manda({ q: 'quietas', v: true });
  manda({ q: 'suelo', v: 'roto', ...SUELO, semilla: semillaSuelo, llanos });
  if (ANTES) manda({ q: 'rival', v: 1, d: alLado });
  pasan(ANTES ? 72 : 60, recta);
  manda({ q: 'quita' });
  pasan(30, recta);
  manda({ q: 'quita' });
  if (!ANTES) {
    pasan(24, recta, () => {
      caeB += haciaArriba(cuadro.ella) < 0.3;
      return false;
    });
    manda({ q: 'rival', v: 1, d: alLado });
    manda({ q: 'quietas', v: false });
  }
  pasan(3, recta);

  // ---------- quince segundos ----------
  const avance = (cuerpo) => cuerpo[0] * rx + cuerpo[1] * ry;
  const ella = { empieza: avance(cuadro.ella), llega: 0, dePie: 0, maximo: 0 };
  const otra = { empieza: avance(cuadro.rival), llega: 0, dePie: 0, maximo: 0 };
  const quieta = []; // al llegar se para. Cada medio segundo: cómo de recta está y cuánto se ha ido
  let meta = null; // dónde estaba al llegar
  let avisada = false;
  const camino = []; // una vez por segundo: lo que lleva avanzado, a qué altura va y cómo de recta
  let [t, veces, juntas, desdeQue, seCorta] = [0, 0, 0, 0, 0];
  pasan(15 * POR_SEGUNDO, recta, () => {
    t += 0.1;
    veces++;
    for (const [una, cuerpo] of [
      [ella, cuadro.ella],
      [otra, cuadro.rival],
    ]) {
      const lleva = avance(cuerpo) - una.empieza;
      una.dePie += haciaArriba(cuerpo) > 0.3;
      if (!una.llega && lleva >= META) una.llega = t;
      una.maximo = Math.max(una.maximo, lleva);
    }
    if (!ANTES && ella.llega) {
      meta ??= [cuadro.ella[0], cuadro.ella[1]];
      const hace = t - ella.llega;
      if (!avisada && hace > 0.25) {
        avisada = true;
        manda({ q: 'llega' });
      }
      const decimas = Math.round(hace * 10);
      if (decimas % 5 === 0 && decimas <= 70) {
        const seHaIdo = Math.hypot(cuadro.ella[0] - meta[0], cuadro.ella[1] - meta[1]);
        const recta = redondea(haciaArriba(cuadro.ella), 2);
        quieta.push([redondea(decimas / 10), recta, redondea(seHaIdo)]);
      }
    }
    // el corte de la página: ver arriba
    if (ella.maximo + otra.maximo > juntas + 0.2) {
      juntas = ella.maximo + otra.maximo;
      desdeQue = t;
    }
    const ninguna = !ella.llega && !otra.llega;
    if (!seCorta && ninguna && t > 8 && t - desdeQue > 3.5) seCorta = t;
    if (veces % 10 === 0) {
      const lleva = redondea(avance(cuadro.ella) - ella.empieza);
      const altura = redondea(cuadro.ella[2], 2);
      camino.push([lleva, altura, redondea(haciaArriba(cuadro.ella))].join('/'));
    }
    return false;
  });
  const alSalir = ANTES
    ? {}
    : {
        ...{ ups: quieta, caeA, caeB },
        da: redondea(ella.empieza - avance([x, y]), 2), // lo que se ha adelantado cada una de donde
        db: redondea(otra.empieza - avance(llanos[1]), 2), // se rompió el suelo: salen a la par
      };
  const cuenta = {
    ...alSalir,
    ...antes,
    ella: redondea(ella.llega), // a los cuántos segundos llega; 0, no llega
    otra: redondea(otra.llega),
    pa: redondea(ella.dePie / veces, 2), // qué parte del tiempo va de pie
    pb: redondea(otra.dePie / veces, 2),
    fa: redondea(avance(cuadro.ella) - ella.empieza), // metros que avanza en los quince segundos
    fb: redondea(avance(cuadro.rival) - otra.empieza),
    tr: ella.llega ? undefined : camino.join(' '),
  };
  return Object.defineProperty(cuenta, 'seCorta', { value: seCorta }); // va aparte, en --cortes
}

const carreras = [];
for (let i = 0; i < +cuantas; i++) carreras.push(await carrera(+desde + i));

const cuantasCon = (si) => carreras.filter(si).length;
console.log(
  `de ${carreras.length} carreras, sin salir ${cuantasCon(({ no }) => no)}.`,
  `Llega ella ${cuantasCon(({ ella }) => ella)} y la fórmula ${cuantasCon(({ otra }) => otra)};`,
  `solo ella ${cuantasCon(({ ella, otra }) => ella && !otra)}`,
  `y solo la fórmula ${cuantasCon(({ ella, otra }) => otra && !ella)}`,
);
console.log(
  `con el corte de la página: se cortan ${cuantasCon(({ seCorta }) => seCorta)}; llega ella`,
  `${cuantasCon(({ ella, seCorta }) => ella && !(seCorta && seCorta < ella))} y la fórmula`,
  `${cuantasCon(({ otra, seCorta }) => otra && !(seCorta && seCorta < otra))}`,
);
if (salida) {
  const guarda = {
    red: huella(pesos[ROTA]),
    base: huella(pesos[BASE]),
    regla: huella(new Float32Array(REGLA)),
    azar: rota.r,
    prisa: PRISA,
    desde: +desde,
    carreras,
  };
  fs.writeFileSync(salida, JSON.stringify(guarda));
}
if (CORTES) {
  // uno por carrera, por el mismo orden; 0, no se corta
  const cortes = carreras.map(({ seCorta }) => redondea(seCorta ?? 0));
  fs.writeFileSync(CORTES, `${JSON.stringify({ desde: +desde, cortes })}\n`);
}
process.exit(0);
