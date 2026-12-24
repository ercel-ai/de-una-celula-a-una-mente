// El examen de la red: todas las medidas de la hoja de datos de la página, con el mismo motor que
// corre en ella.
//   node datos.mjs salida.json [parte]
//     parte: curva, cruzadas, controles, examen, suelos, corta, posturas o pasos. Sin ella, todas
//   node datos.mjs salida.json ensayos nombre:pesos:nervio[:rumbo],...
//     otras redes: pesos, el fichero sin su .bin, en ensayos/run/ si no se dice otra carpeta;
//     nervio y rumbo, como en abre()
// Lee, desde la carpeta en la que se lanza, cuerpo.wasm, controles/ajeno.wasm, RED.json y los
// pesos que este dice. Deja salida.json, con una clave por medida, y va diciendo cada una.
//
// Casi todas las medidas son velocidades: a cada cuerpo se le pide ir a 1 m/s, siempre hacia +x, y
// se mide cuánto avanza hacia ahí.
import fs from 'fs';

const [, , salida, parte] = process.argv;

const CRIATURAS = 4; // en cada lote: el motor las mueve de cuatro en cuatro
const PIEZAS = 19; // las que guarda por criatura: el centro y seis patas de tres
const POR_PIEZA = 8; // números que da de cada una: posición (3), orientación (4) y unida o apoyada
const PESOS = 8690; // números de la red
const TICS = 30; // decisiones por segundo
const POCOS = 12; // lotes: 48 cuerpos
const MUCHOS = 48; // lotes: 192 cuerpos
const VUELTA = Math.PI * 2;

// El azar de cada gesto con el que acabó de practicar cada red. Se examina con él, y así va
// también en la página. OJO: controles/marcha-18/examina.sh busca estas dos líneas para quitarlo
const AZAR = 0.15; // la red final
const AZAR_CRUZADAS = 0.165; // la que practicó con las rodillas cruzadas

// ---------- el motor y los pesos ----------
const funciones = {
  sinf: Math.sin,
  cosf: Math.cos,
  expf: Math.exp,
  logf: Math.log,
  atan2f: Math.atan2,
};
const compilado = await WebAssembly.compile(fs.readFileSync('cuerpo.wasm'));
// el del control: cada pieza oye los mensajes de otro cuerpo
const compiladoAjeno = fs.existsSync('controles/ajeno.wasm')
  ? await WebAssembly.compile(fs.readFileSync('controles/ajeno.wasm'))
  : null;

// Un fichero de pesos: los de la red, delante, y cuántas decisiones había practicado, al final
function leeRed(fichero) {
  const b = fs.readFileSync(fichero);
  return {
    pesos: new Float32Array(b.buffer, b.byteOffset, PESOS),
    decisiones: b.readDoubleLE(b.length - 8),
  };
}

// Números al azar de 0 a 1, siempre los mismos con la misma semilla
const sorteo = (semilla) => () => {
  semilla = (semilla + 0x6d2b79f5) | 0;
  let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// ---------- los terrenos ----------
const CASILLAS = 128; // por lado
const LADO = 24; // metros, y se repite
// la altura, en metros, de cada punto
const TERRENOS = {
  colinas: (x, y) =>
    0.55 * Math.sin((x * VUELTA) / 12 + 0.6) * Math.sin((y * VUELTA) / 12) +
    0.22 * Math.sin((x * VUELTA) / 6 + 2) * Math.sin((y * VUELTA) / 8 + 1) +
    0.1 * Math.sin((x * VUELTA) / 3 + 1) * Math.sin((y * VUELTA) / 3),
  escalones: (x, y) => {
    const altura =
      0.62 * Math.sin((x * VUELTA) / 12 + 0.6) * Math.sin((y * VUELTA) / 12) +
      0.25 * Math.sin((x * VUELTA) / 8 + 2) * Math.sin((y * VUELTA) / 6 + 1);
    return Math.round(altura / 0.11) * 0.11;
  },
};
function ponTerreno(motor, altura) {
  const alturas = new Float32Array(motor.memory.buffer, motor.suelo(), CASILLAS * CASILLAS);
  for (let j = 0; j < CASILLAS; j++)
    for (let i = 0; i < CASILLAS; i++)
      alturas[j * CASILLAS + i] = altura((i * LADO) / CASILLAS, (j * LADO) / CASILLAS);
}

// ---------- los cuerpos ----------
// Largo de los tres tramos de una pata, del centro al pie, en metros
const TRAMOS = [0.3, 0.3, 0.28];
// Qué número lleva en el motor cada tramo de una pata, del centro al pie. El centro es el 0
const cadera = (pata) => 1 + pata * 3;
const rodilla = (pata) => 2 + pata * 3;
const pie = (pata) => 3 + pata * 3;

// Le da sus medidas, como las pide forma() en web.cpp, a la criatura k de un lote. El orden de los
// sorteos no se puede cambiar
function sorteaCuerpo(motor, azar, lote, k, patas) {
  const tamano = 0.85 + 0.3 * azar();
  const primera = azar() * VUELTA; // hacia dónde va la primera pata
  const radioDelCentro = 0.24 * (0.88 + 0.24 * azar());
  const largos = TRAMOS.map((largo) => largo * (0.82 + 0.38 * azar()));
  const fuerza = 0.85 + 0.35 * azar();
  motor.forma(lote, k, tamano, radioDelCentro, ...largos, fuerza);
  for (let i = 0; i < patas; i++) {
    const sitio = i + (azar() - 0.5) * 0.5;
    motor.angulo(lote, k, i, primera + (sitio * VUELTA) / patas);
  }
}
// El de la página, con las patas repartidas por igual y girado de otra manera en cada criatura
function cuerpoDeLaPagina(motor, lote, k, patas) {
  motor.forma(lote, k, 1, 0.24, ...TRAMOS, 1);
  for (let i = 0; i < patas; i++)
    motor.angulo(lote, k, i, (i * 6.2832) / patas + 0.3 + lote * 0.2 + k * 0.35);
}

// Prepara cuatro cuerpos por lote, quietos en el aire, con la red que se le da. Opciones:
//   lotes      cuántos
//   patas      de cada cuerpo, de 1 a 6
//   sorteados  cada cuerpo con su tamaño (de 0,85 a 1,15), largo de cada tramo (de 0,82 a 1,2),
//              centro, sitio de cada pata, fuerza (de 0,85 a 1,2) y roce con el suelo (de 0,5 a
//              1,2). El peso sale de las medidas. Son los márgenes con los que practicó, con
//              semillas que no vio. Sin sorteados, todos son el de la página
//   roce       con el suelo, el mismo para todos. Sin él, el sorteado o, en el de la página, 0,9
//   gravedad   en m/s²
//   rodillas   1, bien; -1, cruzadas
//   ruido      cuánto azar se suma a cada gesto
//   nervio     cuánto llega de los mensajes entre piezas: 1, todo; 0, nada
//   rumbo      1, a todas las piezas se les dice hacia dónde ir; 0, solo al centro
//   suelo      un terreno de TERRENOS. Sin él, llano
//   alturasAlAzar  en cada cuerpo, el terreno es entre nada y todo de alto
//   volcada    empieza de lado o boca abajo
//   ajenos     cada pieza oye los mensajes de otro cuerpo
async function abre(
  red,
  {
    lotes = POCOS,
    patas = 5,
    sorteados,
    roce,
    gravedad = 9.81,
    rodillas = 1,
    ruido = AZAR,
    nervio = 1,
    rumbo = 0,
    suelo,
    alturasAlAzar,
    volcada,
    ajenos,
  } = {},
) {
  const instancia = await WebAssembly.instantiate(ajenos ? compiladoAjeno : compilado, {
    env: funciones,
  });
  const motor = instancia.exports;
  new Float32Array(motor.memory.buffer, motor.pesos(0), PESOS).set(red);
  const azar = sorteo(90210 + patas * 101);
  motor.ponRumbo(rumbo);
  for (let lote = 0; lote < lotes; lote++) {
    motor.crea(lote, patas, 0, 1 + lote * 7, 0);
    motor.ponRuido(lote, ruido);
    motor.ponNervio(lote, nervio);
  }
  if (suelo) ponTerreno(motor, TERRENOS[suelo]);

  const cadaCuerpo = (haz) => {
    for (let lote = 0; lote < lotes; lote++) for (let k = 0; k < CRIATURAS; k++) haz(lote, k);
  };
  cadaCuerpo((lote, k) => {
    const roceSorteado = 0.5 + 0.7 * azar(); // se sortea siempre, aunque no se use
    motor.mundo(lote, k, roce ?? (sorteados ? roceSorteado : 0.9), gravedad);
    if (alturasAlAzar) motor.relieve(lote, k, azar());
    if (sorteados) sorteaCuerpo(motor, azar, lote, k, patas);
    else cuerpoDeLaPagina(motor, lote, k, patas);
    // en un terreno, repartidos por él; en llano, todos en el mismo sitio: no se tocan entre sí
    const x = suelo ? ((lote % 12) - 6) * 2 : 0;
    const y = suelo ? (k - 1.5) * 5 + ((lote / 12) | 0) * 1.3 : 0;
    const altura = (suelo ? motor.alturaDe(lote, k, x, y) : 0) + 0.6;
    // hacia dónde mira y cuánto está vencida hacia un lado, en radianes
    const mira = volcada ? lote : 0;
    const vuelta = volcada ? 1.2 + ((lote * CRIATURAS + k) % 7) * 0.6 : 0;
    motor.coloca(lote, k, x, y, altura, mira, vuelta);
    motor.olvida(lote, k);
  });
  motor.rodillas(rodillas);

  // lo que da el motor para dibujar: POR_PIEZA números de cada pieza de cada criatura
  const piezas = () =>
    new Float32Array(motor.memory.buffer, motor.salida(), PIEZAS * POR_PIEZA * CRIATURAS * lotes);
  return {
    motor,
    patas,
    lotes,
    cadaCuerpo,
    piezas,
    // Deja pasar unos tics. A cada cuerpo se le pide ir a 1 m/s hacia +x, y a las patas sueltas, a
    // 0,45. Si se da cadaTic, se le llama después de cada uno con su número
    anda(tics, cadaTic) {
      for (let i = 0; i < tics; i++) {
        cadaCuerpo((lote, k) => {
          motor.meta(lote, k, 0, 1, 0, 1);
          for (let suelta = 1; suelta <= 6; suelta++) motor.meta(lote, k, suelta, 1, 0, 0.45);
        });
        motor.tic(0, lotes);
        if (cadaTic) cadaTic(i);
      }
    },
    // Dónde está el centro de cada cuerpo, en metros, con z desde el suelo; y hacia dónde mira su
    // espalda: 1, arriba del todo; -1, abajo
    centros() {
      const p = piezas();
      const todos = [];
      cadaCuerpo((lote, k) => {
        const o = (lote * CRIATURAS + k) * PIEZAS * POR_PIEZA;
        const [x, y, z, giroX, giroY] = p.subarray(o, o + 5);
        const sueloAhi = suelo ? motor.alturaDe(lote, k, x, y) : 0;
        todos.push({ x, y, z: z - sueloAhi, espalda: 1 - 2 * (giroX ** 2 + giroY ** 2) });
      });
      return todos;
    },
    ponNervio(valor) {
      for (let lote = 0; lote < lotes; lote++) motor.ponNervio(lote, valor);
    },
    // Le arranca unas cuantas patas a cada cuerpo
    arranca(cuantas) {
      cadaCuerpo((lote, k) => {
        for (const pata of lasQuePierde(lote, k, cuantas, patas))
          motor.suelta(lote, k, cadera(pata));
      });
    },
  };
}

// Qué patas se le arrancan a cada cuerpo: la primera cambia de uno a otro; las demás van seguidas
// o, en las criaturas impares del lote, una sí y otra no
const lasQuePierde = (lote, criatura, cuantas, patas) =>
  Array.from({ length: cuantas }, (_, i) => {
    const salto = criatura % 2 ? 2 : 1;
    return (lote + criatura + i * salto) % patas;
  });

// ---------- las cuentas ----------
const dosDecimales = (x) => Math.round(x * 100) / 100;
const tresDecimales = (x) => Math.round(x * 1000) / 1000;
const media = (v) => v.reduce((a, b) => a + b) / v.length;

// Lo que se guarda de unas velocidades. parados: las de menos de 0,2 m/s. mas: otras claves
function resume(velocidades, mas = {}) {
  const enOrden = [...velocidades].sort((a, b) => a - b);
  const n = enOrden.length;
  const percentil = (p) => dosDecimales(enOrden[Math.min(n - 1, Math.round(p * (n - 1)))]);
  return {
    media: dosDecimales(media(enOrden)),
    mediana: percentil(0.5),
    min: dosDecimales(enOrden[0]),
    max: dosDecimales(enOrden[n - 1]),
    p10: percentil(0.1),
    p90: percentil(0.9),
    casos: n,
    parados: enOrden.filter((v) => v < 0.2).length,
    ...mas,
    valores: velocidades.map(dosDecimales),
  };
}
// a cuántos metros por segundo ha avanzado cada cuerpo entre dos centros()
const velocidades = (antes, luego, segundos) => luego.map((c, i) => (c.x - antes[i].x) / segundos);

// ---------- las pruebas ----------
// Todas reciben los pesos de una red y las opciones de abre().

// Andar: 6 segundos para arrancar y 10 midiendo. caida: qué parte de ese tiempo están por el
// suelo, con el centro a menos de 25 centímetros o el cuerpo vencido más de 72 grados
async function mideAndar(red, opciones = {}) {
  const c = await abre(red, opciones);
  c.anda(6 * TICS);
  const antes = c.centros();
  const tics = 10 * TICS;
  let caidas = 0;
  c.anda(tics, () => {
    for (const { z, espalda } of c.centros()) if (z < 0.25 || espalda < 0.3) caidas++;
  });
  const luego = c.centros();
  const caida = tresDecimales(caidas / tics / luego.length);
  return resume(velocidades(antes, luego, 10), { caida });
}

// Perder patas: anda 10 segundos, se le arrancan y se mide de los 2 a los 10 segundos siguientes
async function mideSinPatas(red, cuantas, opciones = {}) {
  const c = await abre(red, opciones);
  c.anda(10 * TICS);
  c.arranca(cuantas);
  c.anda(2 * TICS);
  const antes = c.centros();
  c.anda(8 * TICS);
  return resume(velocidades(antes, c.centros(), 8));
}

// Se cortan los mensajes en marcha a los 6 segundos y se devuelven a los 9. Cada medio segundo:
// el segundo que es, la velocidad media y la altura media del centro
async function mideCorte(red) {
  const c = await abre(red, { sorteados: true, lotes: MUCHOS });
  const curva = [];
  let antes = c.centros();
  for (let tic = 0; tic < 16 * TICS; tic++) {
    if (tic === 6 * TICS) c.ponNervio(0);
    if (tic === 9 * TICS) c.ponNervio(1);
    c.anda(1);
    if ((tic + 1) % (TICS / 2) === 0) {
      const ahora = c.centros();
      const velocidad = media(velocidades(antes, ahora, 0.5));
      const altura = ahora.reduce((suma, centro) => suma + centro.z, 0) / ahora.length;
      curva.push([(tic + 1) / TICS, velocidad, altura].map(dosDecimales));
      antes = ahora;
    }
  }
  return curva;
}

// Se bajan los mensajes en marcha a los 6 segundos y se mide de los 2 a los 12 siguientes
async function mideConNervio(red, nervio) {
  const c = await abre(red, { sorteados: true, lotes: MUCHOS });
  c.anda(6 * TICS);
  c.ponNervio(nervio);
  c.anda(2 * TICS);
  const antes = c.centros();
  c.anda(10 * TICS);
  return resume(velocidades(antes, c.centros(), 10));
}

// La pata suelta: se le arrancan las cinco a cada cuerpo de la página y se mide cada una, por su
// tramo de en medio, de los 2 a los 10 segundos
async function midePataSuelta(red, nervio = 1, rumbo = 0) {
  const c = await abre(red, { nervio, rumbo });
  c.cadaCuerpo((lote, k) => {
    for (let i = 0; i < 5; i++) c.motor.suelta(lote, k, cadera(i));
  });
  c.anda(2 * TICS);
  const dondeEstan = () => {
    const p = c.piezas();
    const x = [];
    for (let cuerpo = 0; cuerpo < c.lotes * CRIATURAS; cuerpo++)
      for (let i = 0; i < 5; i++) x.push(p[(cuerpo * PIEZAS + rodilla(i)) * POR_PIEZA]);
    return x;
  };
  const antes = dondeEstan();
  c.anda(8 * TICS);
  return resume(dondeEstan().map((x, i) => (x - antes[i]) / 8));
}

// ---------- lo que se guarda ----------
const medidas = {};
// Apunta una medida, la dice sin los valores de cada cuerpo y vuelve a escribir el fichero
function guarda(nombre, medida) {
  medidas[nombre] = medida;
  const sinValores = (clave, valor) => (clave === 'valores' ? undefined : valor);
  console.log(nombre, JSON.stringify(medida, sinValores).slice(0, 300));
  fs.writeFileSync(salida, JSON.stringify(medidas));
}

// ---------- las redes ----------
// RED.json dice qué ficheros son, por qué fases pasaron y en qué minutos
const RED = JSON.parse(fs.readFileSync('RED.json'));
const redFinal = leeRed(RED.final).pesos;
const pesosOFinal = (fichero) => (fs.existsSync(fichero) ? leeRed(fichero).pesos : redFinal);
const redCruzadas = pesosOFinal(RED.cruz); // la que practicó con las rodillas cruzadas
const redCallada = pesosOFinal(RED.calla); // la que nunca pudo hablarse
const sinCarpeta = (fichero) => fichero.split('/').pop();

// En qué minuto del entrenamiento se llegó a tantos millones de decisiones. tabla: [millones,
// minuto] de cada cambio de fase; entre dos, en proporción
function minutoDe(tabla, millones) {
  for (let i = 1; i < tabla.length; i++)
    if (millones <= tabla[i][0] || i === tabla.length - 1) {
      const [desde, hasta] = [tabla[i - 1], tabla[i]];
      const falta = (hasta[0] - millones) / (hasta[0] - desde[0]);
      return dosDecimales(hasta[1] - falta * (hasta[1] - desde[1]));
    }
}

// ---------- las posturas ----------
// Las articulaciones de un cuerpo, en centímetros enteros y seguidas: el centro y, de cada pata,
// cadera, rodilla, tobillo y pie. piezas: lo que da el motor
function articulaciones(piezas, cuerpo, patas) {
  const puntos = [];
  const apunta = (...punto) => puntos.push(...punto.map((metros) => Math.round(metros * 100)));
  const delCentro = cuerpo * PIEZAS * POR_PIEZA;
  apunta(...piezas.subarray(delCentro, delCentro + 3));
  for (let i = 0; i < patas; i++)
    for (let tramo = 0; tramo < 3; tramo++) {
      const o = delCentro + (cadera(i) + tramo) * POR_PIEZA;
      const medio = piezas.subarray(o, o + 3);
      const [x, y, z, w] = piezas.subarray(o + 3, o + 7); // su orientación, un cuaternión
      // hacia dónde apunta el tramo, y de ahí sus dos puntas
      const eje = [1 - 2 * (y * y + z * z), 2 * (x * y + w * z), 2 * (x * z - w * y)];
      const mitad = TRAMOS[tramo] / 2;
      if (tramo === 0) apunta(...eje.map((e, n) => medio[n] - e * mitad));
      apunta(...eje.map((e, n) => medio[n] + e * mitad));
    }
  return puntos;
}
const CADA_CUADRO = 4; // tics
const CUADROS_POR_SEGUNDO = TICS / CADA_CUADRO;

// ---------- cada parte ----------
const PARTES = {
  // los pesos guardados a lo largo del entrenamiento
  async curva() {
    const puntos = [];
    for (const { f, rumbo, nervio } of RED.curva) {
      const { pesos, decisiones } = leeRed(f);
      const andar = await mideAndar(pesos, { rumbo, nervio });
      const sinUna = await mideSinPatas(pesos, 1, { rumbo, nervio });
      const suelta = await midePataSuelta(pesos, nervio, rumbo);
      puntos.push({
        fichero: sinCarpeta(f),
        tics: decisiones,
        min: minutoDe(RED.base, decisiones / 1e6),
        parte: rumbo ? 1 : 2,
        v: andar.media,
        p10: andar.p10,
        p90: andar.p90,
        parados: andar.parados,
        caida: andar.caida,
        sinuna: sinUna.media,
        suelta: suelta.media,
      });
      console.log(JSON.stringify(puntos.at(-1)));
    }
    guarda('curva', puntos);
  },

  // lo mismo, mientras practicaba con las rodillas cruzadas
  async cruzadas() {
    const puntos = [];
    for (const f of RED.curvaCruz.filter((fichero) => fs.existsSync(fichero))) {
      const { pesos, decisiones } = leeRed(f);
      const andar = await mideAndar(pesos, { rodillas: -1, ruido: AZAR_CRUZADAS });
      puntos.push({
        fichero: sinCarpeta(f),
        tics: decisiones,
        min: minutoDe(RED.baseCruz, decisiones / 1e6),
        v: andar.media,
        p10: andar.p10,
        p90: andar.p90,
      });
      console.log(JSON.stringify(puntos.at(-1)));
    }
    guarda('cruzadas', puntos);
  },

  async controles() {
    const mide = async (nombre, red, opciones) =>
      guarda(nombre, await mideAndar(red, { sorteados: true, lotes: MUCHOS, ...opciones }));
    const cuestas = { suelo: 'colinas', alturasAlAzar: true };
    await mide('ajenos', redFinal, { ajenos: true });
    await mide('sin', redFinal, { nervio: 0 });
    await mide('mezcla', redFinal, cuestas);
    await mide('mezcla_sin', redFinal, { ...cuestas, nervio: 0 });
    // la que nunca pudo hablarse: la misma primera parte y las mismas decisiones después, sin
    // mensajes
    await mide('calla', redCallada, { nervio: 0 });
    const sinMensajes = { sorteados: true, lotes: MUCHOS, nervio: 0 };
    guarda('calla_una', await mideSinPatas(redCallada, 1, sinMensajes));
    // la red de las rodillas cruzadas, con las rodillas bien; y con seis patas
    await mide('cruz_vuelta', redCruzadas, { ruido: AZAR_CRUZADAS });
    await mide('cruz6', redCruzadas, { patas: 6, rodillas: -1, ruido: AZAR_CRUZADAS });
    // los mismos cuerpos con distinto roce
    for (const roce of [0.16, 0.3, 0.5, 0.8, 1.2]) await mide('roce_' + roce, redFinal, { roce });
  },

  async examen() {
    const cuerpos = { sorteados: true, lotes: MUCHOS };
    const mide = async (nombre, red, opciones) =>
      guarda('sorteados_' + nombre, await mideAndar(red, { ...cuerpos, ...opciones }));
    for (const patas of [6, 5, 4, 3, 2, 1]) await mide(patas, redFinal, { patas });
    for (const cuantas of [1, 2, 3])
      guarda('sorteados_quita' + cuantas, await mideSinPatas(redFinal, cuantas, cuerpos));
    await mide('sin', redFinal, { nervio: 0 });
    await mide('cruz', redFinal, { rodillas: -1 });
    await mide('cruz2', redCruzadas, { rodillas: -1, ruido: AZAR_CRUZADAS });
    await mide('cruz2seco', redCruzadas, { rodillas: -1, ruido: 0 });
    await mide('seco', redFinal, { ruido: 0 });
    await mide('hielo', redFinal, { roce: 0.16 });
    await mide('luna', redFinal, { gravedad: 1.62 });
    await mide('volcada', redFinal, { volcada: true });
  },

  // las redes que se dicen al lanzarlo: ver arriba
  async ensayos() {
    for (const pedida of (process.argv[4] || '').split(',').filter(Boolean)) {
      const [nombre, fichero, nervio, rumbo] = pedida.split(':');
      const carpeta = fichero.includes('/') ? '' : 'ensayos/run/';
      const red = leeRed(carpeta + fichero + '.bin').pesos;
      const cuerpos = {
        sorteados: true,
        lotes: MUCHOS,
        nervio: +nervio,
        rumbo: +(rumbo || 0),
      };
      const mide = (opciones) => mideAndar(red, { ...cuerpos, ...opciones });
      guarda(nombre, {
        anda: await mide(),
        seco: await mide({ ruido: 0 }),
        una: await mideSinPatas(red, 1, cuerpos),
        dos: await mideSinPatas(red, 2, cuerpos),
        tres: await mide({ patas: 3 }),
        colinas: await mide({ suelo: 'colinas' }),
        volcada: await mide({ volcada: true }),
        cruz: await mide({ rodillas: -1 }),
        cuestas: await mide({ suelo: 'colinas', alturasAlAzar: true }),
        pata: await midePataSuelta(red, cuerpos.nervio, cuerpos.rumbo),
      });
    }
  },

  async suelos() {
    for (const suelo of ['colinas', 'escalones']) {
      const medida = await mideAndar(redFinal, { suelo, sorteados: true, lotes: MUCHOS });
      guarda('suelo_' + suelo, medida);
    }
  },

  async corta() {
    guarda('corta', await mideCorte(redFinal));
    for (const nervio of [1, 0.8, 0.6, 0.4, 0.2, 0])
      guarda('nervio_' + nervio, await mideConNervio(redFinal, nervio));
  },

  // cómo se movía en cada momento del entrenamiento, y la que peor sale con dos patas menos
  async posturas() {
    const momentos = [];
    for (const { f, ruido, rumbo, nervio } of RED.posturas) {
      const { pesos, decisiones } = leeRed(f);
      const c = await abre(pesos, { lotes: 1, ruido, rumbo, nervio });
      const cuadros = [];
      c.anda(1.5 * TICS);
      c.anda(4 * TICS, (tic) => {
        if (tic % CADA_CUADRO === 0) cuadros.push(articulaciones(c.piezas(), 0, 5));
      });
      momentos.push({
        fichero: sinCarpeta(f),
        min: minutoDe(RED.base, decisiones / 1e6),
        azar: ruido,
        fps: CUADROS_POR_SEGUNDO,
        cuadros,
      });
    }
    guarda('posturas', momentos);

    // como mideSinPatas(redFinal, 2), pero apuntando las posturas de los 4 primeros segundos
    const c = await abre(redFinal);
    c.anda(10 * TICS);
    c.arranca(2);
    c.anda(2 * TICS);
    const antes = c.centros();
    const cuadros = [];
    c.anda(8 * TICS, (tic) => {
      if (tic % CADA_CUADRO === 0 && tic < 4 * TICS)
        cuadros.push(antes.map((_, cuerpo) => articulaciones(c.piezas(), cuerpo, 5)));
    });
    const v = velocidades(antes, c.centros(), 8);
    const peor = v.indexOf(Math.min(...v));
    const [lote, criatura] = [Math.floor(peor / CRIATURAS), peor % CRIATURAS];
    guarda('peor2', {
      v: dosDecimales(v[peor]),
      sueltas: lasQuePierde(lote, criatura, 2, 5),
      fps: CUADROS_POR_SEGUNDO,
      cuadros: cuadros.map((todos) => todos[peor]),
    });
  },

  // qué pies pisan en cada tic, durante 5 segundos: con cinco patas y sin la primera
  async pasos() {
    const c = await abre(redFinal, { lotes: 1 });
    const pisadas = () => {
      const porPata = ['', '', '', '', ''];
      c.anda(5 * TICS, () => {
        const p = c.piezas();
        // el último número de cada pieza lleva dos de más si su extremo de fuera apoya
        for (let i = 0; i < 5; i++) porPata[i] += p[pie(i) * POR_PIEZA + 7] >= 2 ? 1 : 0;
      });
      return porPata;
    };
    c.anda(5 * TICS);
    const antes = pisadas();
    c.motor.suelta(0, 0, cadera(0));
    c.anda(2 * TICS);
    guarda('pasos', { porSegundo: TICS, quitada: 0, antes, despues: pisadas() });
  },
};

for (const [nombre, mide] of Object.entries(PARTES)) if (!parte || parte === nombre) await mide();
