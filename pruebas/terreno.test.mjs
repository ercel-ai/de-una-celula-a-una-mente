// «La que anda» por suelo roto (cuerpo/entrenamiento/terreno/): que lo que cuentan la página y los
// textos sale de los cruces guardados, que la red y la fórmula examinadas son las de la página, y
// que el examen y el principio de su último entrenamiento, pasados otra vez, dan lo mismo.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import zlib from 'node:zlib';
import {
  CLASES,
  abre,
  carga,
  haz,
  leeQuien,
  tareasDe,
} from '../cuerpo/entrenamiento/terreno/examen/examen.mjs';
import { formula, motores, redes } from '../cuerpo/entrenamiento/terreno/examen/pagina.mjs';
import {
  avx512,
  b64,
  carpeta,
  datos,
  desempaca,
  flotantes,
  hay,
  lanza,
  lee,
  ruta,
  texto,
} from './comun.mjs';

const TERRENO = 'cuerpo/entrenamiento/terreno';
const DIR = `${TERRENO}/examen`;
const LIBRE = 'cuerpo/entrenamiento/libre';
const RED = 'red:ex_red.bin:.05:1.9';
const OTRA = 'red:ex_s10.bin:.05:1.9'; // la candidata que no se eligió
const REGLA = 'regla:ex_regla.txt';
const SEMILLA = 20261224;
// [quién][cuántas patas pierde][clase][dureza]: una lista de cuerpos
const examen = JSON.parse(zlib.gunzipSync(lee(`${DIR}/final.json.gz`)));
const terreno = JSON.parse(texto(`${DIR}/terreno.json`));
const carrera = JSON.parse(texto(`${DIR}/carrera.json`));
const deAntes = JSON.parse(texto(`${DIR}/carrera-antes.json`)); // con otra salida

const cruzan = (casos) => casos.filter(({ cruza }) => cruza).length;
/**
 * La prueba de los signos, a dos colas: si a las dos les diera igual, qué probabilidad hay de que los
 * cuerpos en los que cruza una sola se repartan tan desigual como aquí, o más.
 */
function signos(unos, otros) {
  let [sola, solaOtra] = [0n, 0n];
  unos.forEach((caso, i) => {
    assert.equal(caso.sem, otros[i].sem, 'no es el mismo cuerpo');
    if (caso.cruza && !otros[i].cruza) sola++;
    if (otros[i].cruza && !caso.cruza) solaOtra++;
  });
  const n = sola + solaOtra;
  let [combinaciones, suma] = [1n, 1n]; // enteros exactos
  for (let i = 1n; i <= (sola < solaOtra ? sola : solaOtra); i++) {
    combinaciones = (combinaciones * (n - i + 1n)) / i;
    suma += combinaciones;
  }
  const p = Math.min(1, Number((2n * suma * 10n ** 30n) / 2n ** n) / 1e30);
  return { sola: Number(sola), solaOtra: Number(solaOtra), p };
}
/** Una red contra la fórmula, en unas casillas y con los cuerpos que se diga. */
function duelo(patas, clases, dureza, { si = () => true, con = RED } = {}) {
  const [red, regla] = [con, REGLA].map((quien) =>
    clases.flatMap((clase) => examen[quien][patas][clase][dureza]).filter(si),
  );
  return { de: red.length, red: cruzan(red), regla: cruzan(regla), ...signos(red, regla) };
}
const cuenta = ({ de, red, regla, sola, solaOtra }) => [de, red, regla, sola, solaOtra];
/** Quién gana cada una de las ochenta casillas: quien cruza 20 más, si pasa la prueba. */
function casillas(con) {
  const gana = { red: 0, regla: 0, empate: 0 };
  for (const patas of [0, 1, 2, 3])
    for (const clase of ['bloques', 'grietas', 'piedras', 'roto'])
      for (const dureza of [0.2, 0.4, 0.6, 0.8, 1]) {
        const { red, regla, p } = duelo(patas, [clase], dureza, { con });
        const quien = red > regla ? 'red' : 'regla';
        gana[Math.abs(red - regla) >= 20 && p < 0.05 ? quien : 'empate']++;
      }
  return gana;
}

test('suelo roto: las redes, la fórmula y el motor son los de la orden del examen', () => {
  const orden = texto(`${DIR}/ORDEN.txt`);
  assert.match(orden, /^Escrito el 25-12-2026 a las 01:50:50 UTC, antes de medir\./);
  const huellas = Object.fromEntries(
    [...orden.matchAll(/^ {2}([0-9a-f]{64}) {2}(\S+)$/gm)].map(([, h, archivo]) => [archivo, h]),
  );
  const estan = {
    'ex_red.bin': DIR,
    'ex_s10.bin': DIR,
    'ex_regla.txt': DIR,
    'pub.bin': LIBRE,
    'libre.wasm': LIBRE,
  };
  for (const [archivo, donde] of Object.entries(estan)) {
    const sale = crypto
      .createHash('sha256')
      .update(lee(`${donde}/${archivo}`))
      .digest('hex');
    assert.equal(sale, huellas[archivo], archivo);
  }
  // Los programas están reescritos para que se lean y su huella es otra: que hacen lo mismo lo
  // dicen las demás pruebas. La página de entonces es la que se montó antes de medir
  const reescritos = ['examen.mjs', 'cuerpos.js', '../repite.mjs', '../webp/cuerpo.js'];
  const cabeceras = ['corre.h', 'regla.h', 'terreno.h', 'mundo.h'];
  assert.deepEqual(
    Object.keys(huellas).sort(),
    [...Object.keys(estan), ...reescritos, ...cabeceras].sort(),
  );
  // y el motor es el de la página
  assert.ok(Buffer.from(motores().libre).equals(lee(`${LIBRE}/libre.wasm`)));
});

test('suelo roto: la red y la fórmula examinadas son las de la página, número a número', () => {
  const { rota } = redes();
  const pesos = desempaca(b64(rota.b), rota.k);
  assert.equal(pesos.length, 8690);
  assert.deepEqual(flotantes(lee(`${DIR}/ex_red.bin`)), pesos);
  const numeros = texto(`${DIR}/ex_regla.txt`).trim().split(/\s+/).map(Number);
  assert.equal(numeros.length, 3 * 45);
  assert.deepEqual(numeros, formula());
  // y se examinó con el azar que lleva en la página
  assert.equal(leeQuien(RED).azar, rota.r);
});

test('suelo roto: lo que lee la página sale de los cruces y de las carreras', () => {
  const sale = path.join(carpeta(), 'terreno.json');
  lanza('node', [ruta(DIR, 'datos_terreno.mjs'), sale]);
  assert.ok(fs.readFileSync(sale).equals(lee(`${DIR}/terreno.json`)), 'terreno.json');
  const enLaPagina = datos('cuerpo', 'web/datos-cuerpo.js').terreno;
  assert.equal(JSON.stringify(enLaPagina), JSON.stringify(terreno));
});

test('suelo roto: las cifras que se cuentan, contadas otra vez', () => {
  // seis examinados, cuatro maneras de perder patas, y veinte casillas de suelo roto más el llano
  const todas = Object.values(examen).flatMap((porPatas) =>
    Object.values(porPatas).flatMap((porClase) =>
      Object.values(porClase).flatMap((porDureza) => Object.values(porDureza)),
    ),
  );
  assert.equal(todas.length, 6 * 4 * 21);
  assert.ok(todas.every((casos) => casos.length === 192));
  // los mismos cuerpos y los mismos terrenos para todos
  for (const quien in examen)
    for (const patas in examen[quien])
      for (const clase in examen[quien][patas])
        for (const dureza in examen[quien][patas][clase])
          assert.deepEqual(
            examen[quien][patas][clase][dureza].map(({ sem, n }) => [sem, n]),
            examen[RED][patas][clase][dureza].map(({ sem, n }) => [sem, n]),
          );

  // la primera pregunta: todo a la vez, con todas las patas. Hacían falta 20 más
  const uno = duelo('0', ['roto'], 0.6);
  assert.deepEqual(cuenta(uno), [192, 11, 24, 7, 20]);
  assert.equal(uno.p.toFixed(4), '0.0192');
  assert.equal(terreno.uno.quien, 'empate');
  // la segunda: bloques y piedras, hasta quedarse en tres. Hacían falta 40 más
  const segunda = ['3', ['bloques', 'piedras'], 0.6];
  const dos = duelo(...segunda);
  assert.deepEqual(cuenta(dos), [384, 197, 131, 100, 34]);
  assert.equal(dos.p.toExponential(1), '9.9e-9');
  assert.equal(terreno.dos.quien, 'red');
  // con tres patas que rodean el cuerpo, y con las tres a un lado
  const rodean = duelo(...segunda, { si: ({ hueco }) => hueco < 180 });
  assert.deepEqual(cuenta(rodean).slice(0, 3), [180, 158, 94]);
  assert.equal(rodean.p.toExponential(1), '7.4e-13');
  const lado = duelo(...segunda, { si: ({ hueco }) => hueco >= 180 });
  assert.deepEqual(cuenta(lado).slice(0, 3), [204, 39, 37]);
  assert.equal(lado.p.toFixed(2), '0.89');

  assert.deepEqual(casillas(RED), { red: 30, regla: 1, empate: 49 });

  // con la otra candidata, la primera la habría ganado la fórmula: 22 más, y pasa la prueba
  const conOtra = duelo('0', ['roto'], 0.6, { con: OTRA });
  assert.deepEqual(cuenta(conOtra), [192, 2, 24, 2, 24]);
  assert.ok(conOtra.p < 0.0001);
  assert.deepEqual(cuenta(duelo(...segunda, { con: OTRA })), [384, 201, 131, 98, 28]);
  assert.deepEqual(casillas(OTRA), { red: 34, regla: 4, empate: 42 });

  // las carreras de la película, sin saltarse ninguna: las de ahora y las de la salida de antes
  const lasQueLlegan = ({ carreras, desde }) => {
    assert.deepEqual(
      carreras.map(({ sem }) => sem),
      carreras.map((_, i) => desde + i),
    );
    const cuantas = (si) => carreras.filter(si).length;
    return [
      ...[carreras.length, desde, cuantas((c) => c.ella), cuantas((c) => c.otra)],
      ...[cuantas((c) => c.ella && !c.otra), cuantas((c) => c.otra && !c.ella)],
      cuantas((c) => c.no),
    ];
  };
  assert.deepEqual(lasQueLlegan(deAntes), [192, 5000, 169, 28, 147, 6, 0]);
  assert.deepEqual(lasQueLlegan(carrera), [384, 300000, 349, 95, 262, 8, 1]);
  // y las que llegan después de cuando la página habría cortado
  const { cortes } = JSON.parse(texto(`${DIR}/carrera-cortes.json`));
  assert.equal(cortes.length, carrera.carreras.length);
  const cortadas = (quien) =>
    carrera.carreras.filter((c, i) => cortes[i] && cortes[i] < c[quien]).length;
  assert.deepEqual(
    [cortes.filter(Boolean).length, 349 - cortadas('ella'), 95 - cortadas('otra')],
    [27, 346, 91],
  );
  assert.match(texto(`${TERRENO}/LEEME.md`), /cortaría 27\. Con ese corte serían 346 y 91;/);
  const cien = [349, 95].map((n) => Math.round((100 * n) / 384));
  assert.deepEqual(cien, terreno.cien);
  assert.match(
    texto('web/cuerpo.js'),
    new RegExp(`Así llega ${cien[0]} de cada 100 veces\\.<br>La fórmula, ${cien[1]}\\.`),
  );
});

test('suelo roto: las tablas de terreno/LEEME.md dicen lo que hay en el examen', () => {
  const t = texto(`${TERRENO}/LEEME.md`);
  /** Lo que pone la tabla en la fila que empieza así. */
  const filas = (empieza) =>
    t
      .split('\n')
      .filter((fila) => fila.startsWith(`| ${empieza} |`))
      .map((fila) => fila.split('|').slice(2, -1).map(Number));
  const lista = (quien, patas, clases, dureza) =>
    clases.flatMap((clase) => examen[quien][patas][clase][dureza]);
  const primera = [0, ['roto'], 0.6];
  const segunda = [3, ['bloques', 'piedras'], 0.6];
  const nombres = {
    'La red': RED,
    'La fórmula': REGLA,
    'La red de siempre': 'red:pub.bin:.15:1',
    'La marcha de antes': 'antes',
    'La red, sin mensajes': 'muda:ex_red.bin:.05:1.9',
    'La otra candidata': OTRA,
  };
  for (const [nombre, quien] of Object.entries(nombres)) {
    const [preguntas, llano] = filas(nombre);
    const aRastras = lista(quien, ...segunda).filter(({ x }) => x >= 6).length;
    const cruza = [primera, segunda].map((cual) => cruzan(lista(quien, ...cual)));
    assert.deepEqual(preguntas, [...cruza, aRastras], nombre);
    if (llano)
      assert.deepEqual(
        llano,
        [0, 1, 2, 3].map((patas) => cruzan(lista(quien, patas, ['llano'], 0))),
        nombre,
      );
  }
  const candidatas = {
    'Primera pregunta, de 192': primera,
    'Segunda pregunta, de 384': segunda,
    'Grietas, dureza 0,4, con todas las patas': [0, ['grietas'], 0.4],
    'Todo a la vez, dureza 0,4, con todas las patas': [0, ['roto'], 0.4],
  };
  for (const [nombre, cual] of Object.entries(candidatas))
    assert.deepEqual(
      filas(nombre),
      [[RED, OTRA, REGLA].map((quien) => cruzan(lista(quien, ...cual)))],
      nombre,
    );
});

test('suelo roto: el examen, en pequeño, da lo mismo que el guardado', async () => {
  const motor = await abre();
  /** Los primeros n cuerpos de una casilla, examinados ahora. */
  function repite(nombre, patas, clase, dureza, n) {
    const quien = leeQuien(nombre);
    carga(motor, quien);
    const salen = tareasDe(quien, clase, dureza, patas, SEMILLA, n).flatMap((t) => haz(motor, t));
    const guardados = examen[nombre][patas][CLASES[clase]][dureza].slice(0, n);
    assert.deepEqual(salen, guardados, `${nombre}, ${CLASES[clase]} ${dureza}, pierde ${patas}`);
  }
  // una casilla entera de la red, un cuarto de otra de la fórmula y, de los seis, cuatro cuerpos en
  // cada clase de suelo
  repite(RED, 3, 1, 0.6, 192);
  repite(REGLA, 0, 4, 0.6, 48);
  for (const nombre in examen)
    for (const clase of CLASES.keys()) repite(nombre, 3, clase, clase ? 0.6 : 0, 4);
});

test('suelo roto: la carrera de la película, corrida otra vez, da lo mismo', () => {
  for (const [guardada, ...opciones] of [[carrera], [deAntes, '--antes']]) {
    const sale = path.join(carpeta(), 'carrera.json');
    const suyos = path.join(carpeta(), 'cortes.json');
    lanza('node', [ruta(DIR, 'repite.mjs'), `--cortes=${suyos}`, ...opciones, sale, '2']);
    if (guardada === carrera) {
      const { cortes } = JSON.parse(texto(`${DIR}/carrera-cortes.json`));
      assert.deepEqual(JSON.parse(fs.readFileSync(suyos, 'utf8')).cortes, cortes.slice(0, 2));
    }
    const { carreras, ...de } = JSON.parse(fs.readFileSync(sale, 'utf8'));
    const { carreras: guardadas, ...deLaGuardada } = guardada;
    assert.deepEqual(de, deLaGuardada);
    assert.deepEqual(carreras, guardadas.slice(0, 2));
  }
});

test('suelo roto: dos fórmulas buscadas solo para la carrera llegan poco más que la de la página', () => {
  const { desde, formulas } = JSON.parse(texto(`${DIR}/carrera-otras-formulas.json`));
  assert.equal(desde, carrera.desde);
  const nota = texto(`${TERRENO}/formulas/LEEME.md`);
  for (const [nombre, { huella, llega }] of Object.entries(formulas)) {
    assert.equal(llega.length, carrera.carreras.length);
    const cuantas = llega.filter(Boolean).length;
    assert.match(nota, new RegExp(`\\| \`${nombre}\` \\|[^|]+\\| ${cuantas} \\|`));
    // y corriendo otra vez dos de ellas
    const sale = path.join(carpeta(), 'carrera.json');
    const formula = `--formula=${ruta(TERRENO, `formulas/${nombre}.txt`)}`;
    lanza('node', [ruta(DIR, 'repite.mjs'), formula, sale, '2']);
    const { regla, carreras } = JSON.parse(fs.readFileSync(sale, 'utf8'));
    assert.equal(regla, huella);
    assert.deepEqual(
      carreras.map(({ otra }) => otra),
      llega.slice(0, 2),
    );
  }
});

/** Cuántas decisiones ha practicado una red guardada: es lo último que lleva el fichero. */
const practica = (red) => lee(`${TERRENO}/pesos/${red}.bin`).readDoubleLE(44372);

test('suelo roto: las redes guardadas son de donde dicen los registros', () => {
  /** Las decisiones que apunta un registro cada 20 rondas, en millones y con dos decimales. */
  const apunta = (registro) =>
    [...texto(`${TERRENO}/registros/${registro}.log`).matchAll(/^ *\d+ +([\d.]+)M /gm)].map(
      ([, millones]) => +millones,
    );
  const redes = fs.readdirSync(ruta(TERRENO, 'pesos')).filter((f) => /^\w+\.bin$/.test(f));
  assert.ok(redes.length > 5);
  for (const fichero of redes) {
    const red = fichero.replace('.bin', '');
    const registro = red === 'o1c' ? 'o1' : red; // la o1, con los ojos tapados
    const millones = +(practica(red) / 1e6).toFixed(2);
    assert.ok(apunta(registro).includes(millones), `${red}: ${millones} millones`);
  }
  // y las dos últimas de la cadena siguen donde lo dejó la de antes: veinte rondas después van por
  // aquí
  const veinte = 20 * 128 * 24 * 16;
  for (const [antes, luego] of [
    ['s10', 's11'],
    ['s11', 's12'],
  ])
    assert.equal(+((practica(antes) + veinte) / 1e6).toFixed(2), apunta(luego)[0]);
});

test('suelo roto: lo que cruzaba cada red guardada es lo que dice terreno/LEEME.md', () => {
  /** De lo que escribe examen.mjs: { s12: [cruzan en la primera casilla, en la segunda…] } */
  const leeSalida = (fichero) => {
    const salen = {};
    let quien;
    for (const linea of texto(`${TERRENO}/pesos/${fichero}`).split('\n'))
      if (/^(red|regla):/.test(linea)) quien = linea.match(/(\w+)\.\w+/)[1];
      else for (const [, n] of linea.matchAll(/: +(\d+)\/192/g)) (salen[quien] ??= []).push(+n);
    return salen;
  };
  const enteras = leeSalida('enteras.txt');
  const enTres = leeSalida('en-tres.txt');
  const tabla = texto(`${TERRENO}/LEEME.md`)
    .split('### Cuánto cruzaba cada una')[1]
    .split('\n')
    .map((fila) => fila.match(/^\| \W*(\w+).*?((?: \| \d+){4}) \|$/))
    .filter(Boolean);
  assert.equal(tabla.length, 11);
  for (const [, nombre, cifras] of tabla) {
    const quien = { o1: 'o1c', Con: 'ex_regla' }[nombre] ?? nombre;
    const [grietas, , todo, todoMasDuro] = enteras[quien];
    const [bloques, piedras] = enTres[quien];
    assert.deepEqual(
      cifras.match(/\d+/g).map(Number),
      [grietas, todo, todoMasDuro, bloques + piedras],
      quien,
    );
  }
});

const falta = !avx512
  ? 'hace falta AVX-512'
  : !hay('clang++', '--version')
    ? 'hace falta clang'
    : false;

test(
  'suelo roto: la primera ronda de s12, lanzada otra vez desde s11, acaba en los mismos pesos',
  { skip: falta },
  () => {
    const d = carpeta();
    fs.mkdirSync(path.join(d, 'run'));
    for (const red of ['s4', 's10', 's11'])
      fs.copyFileSync(ruta(TERRENO, 'pesos', `${red}.bin`), path.join(d, 'run', `${red}_x.bin`));
    const op =
      '-O3 -march=native -ffast-math -std=c++20 -pthread -DPATAS_=6 -DCENTROS_=1 -DSUELTAS=.33f -DTOPE_SUELTA=.35f -Wno-everything entrena.cpp -o';
    lanza('clang++', [...op.split(' '), path.join(d, 'entrena')], { cwd: ruta(TERRENO) });
    // la orden de aquel día. De dos opciones iguales, el programa hace caso a la primera
    const orden = texto(`${TERRENO}/ordenes/lanza_s12.sh`)
      .match(/^exec \S+ (.*)$/m)[1]
      .replace(/\$\{\w+:-([^}]*)\}/g, '$1')
      .split(' ');
    lanza('./entrena', ['-tics', String(practica('s11') + 1), ...orden], { cwd: d });
    const numeros = (b) => flotantes(b, 8690);
    const salida = numeros(lee(`${TERRENO}/pesos/s11.bin`));
    const guardada = numeros(lee(`${TERRENO}/pesos/s12-ronda-1.bin`));
    const nueva = numeros(fs.readFileSync(path.join(d, 'run', 's12_fin.bin')));
    // cuánto se separa lo que se han movido los números, respecto a lo que se mueven. Aquí,
    // 0,000004.
    // Con las cuentas en otro orden, 0,05. Con las dos maestras cambiadas, 2,5
    let [separa, mueve] = [0, 0];
    for (let i = 0; i < 8690; i++) {
      separa += (nueva[i] - guardada[i]) ** 2;
      mueve += (guardada[i] - salida[i]) ** 2;
    }
    assert.ok(Math.sqrt(separa / mueve) < 0.15, `se separa ${Math.sqrt(separa / mueve)}`);
  },
);
