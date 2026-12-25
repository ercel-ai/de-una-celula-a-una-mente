// El 6.204 de «La que escribe», movido de −3 a 0 (entrenamiento/poda/freno/): que la curva de la
// página y la nota dicen lo medido, y que la letra de la página y el motor en C++ hacen lo mismo.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import vm from 'node:vm';
import {
  b64,
  carpeta,
  compila,
  constante,
  datos,
  desempaca,
  flotantes,
  hay,
  lanza,
  LETRAS,
  ruta,
  texto,
} from './comun.mjs';
import { filas, json, media } from './frases/medidas.mjs';

const DIR = 'entrenamiento/poda/freno';
const enDir = { cwd: ruta(DIR) };
const plano = (x) => JSON.parse(JSON.stringify(x)); // lo de la página viene de otro contexto

test('el freno: de lo que midió la obra sale la curva de la página', () => {
  const sale = carpeta();
  lanza('python3', ['-B', 'para_la_pagina.py', sale], enDir);
  const ventana = {};
  vm.runInNewContext(fs.readFileSync(`${sale}/datos-freno.js`, 'utf8'), { window: ventana });
  assert.deepEqual(
    plano(ventana.DATOS.crece.freno),
    plano(datos('crece', 'web/datos-freno.js').freno),
  );
});

test('el freno: la letra de la página, medida otra vez, da lo guardado', async () => {
  const { letraViva, mide, moldeDe, PASOS } = await import(`../${DIR}/letra.mjs`);
  const { todas } = json(`${DIR}/obra.json`);
  for (const [letra, valor] of [
    ['l', -0.4],
    ['´', -2],
    ['´', -0.4],
  ]) {
    const viva = letraViva(letra);
    const molde = moldeDe(letra);
    const guardada = todas.letras[letra];
    assert.equal(
      molde.reduce((a, b) => a + b),
      guardada.molde,
    );
    viva.pon(valor);
    let celulas = 0;
    for (let vez = 0; vez < todas.veces; vez++) {
      viva.siembra(5001 + vez);
      for (let paso = 0; paso < PASOS; paso++) viva.paso();
      celulas += mide(viva, molde).celulas;
    }
    assert.equal(
      +(celulas / todas.veces).toFixed(1),
      guardada.celulas[todas.valores.indexOf(valor)],
      `${letra}, ${valor}`,
    );
  }
});

test('el freno: la luz y los umbrales, medidos otra vez, dan lo guardado', async () => {
  const { reparte } = await import(`../${DIR}/reparte.mjs`);
  const luz = json(`${DIR}/luz.json`);
  const guardadas = filas(`${DIR}/umbrales.csv.gz`);
  const programa = pathToFileURL(ruta(DIR, 'umbrales.mjs'));
  const VALORES = [-0.4, -0.1];
  const [luces, ...umbrales] = await reparte(programa, [
    { letra: 'l', valores: VALORES },
    ...[
      ['un punto', 60, 'e'],
      ['un punto', 100, 'l'],
      ['barrido', 20, 'r'],
    ].map(([tanda, neurona, letra]) => ({ tanda, neurona, letra })),
  ]);
  assert.deepEqual(
    luces.luces,
    VALORES.map((valor) => luz.letras.l[luz.valores.indexOf(valor)]),
  );
  const enFila = (x) => [x.tanda, x.numero, x.letra, x.sumado, x.grosor, x.parecido];
  for (const fila of umbrales.flat()) {
    const [tanda, numero, letra, ...cifras] = fila.split(',');
    const salen = [tanda, +numero, letra, ...cifras.map(Number)];
    const guardada = guardadas.find((x) => `${enFila(x).slice(0, 4)}` === `${salen.slice(0, 4)}`);
    assert.deepEqual(enFila(guardada), salen);
  }
});

test('el freno: los 40 de la página, contados desde sus filas, y lo que hay detrás', () => {
  const sale = `${carpeta()}/umbrales.json`;
  lanza('python3', ['-B', 'cuenta_umbrales.py', sale], enDir);
  const guardado = json(`${DIR}/umbrales.json`);
  assert.deepEqual(JSON.parse(fs.readFileSync(sale)), guardado);

  // aquí se cuenta de otra manera: caso a caso, y desde las dos medidas
  const molde = Object.fromEntries(
    filas(`${DIR}/moldes.csv`).flatMap((x) => (x.corrido === 0 ? [[x.forma, x.celulas]] : [])),
  );
  const deLaObra = filas(`${DIR}/umbrales.csv.gz`).filter((x) => x.tanda === 'barrido');
  const nuestras = filas(`${DIR}/sesgos-ercl.csv.gz`).map((x) => ({
    ...{ numero: x.numero + 1, sumado: x.valor, parecido: x.parecido },
    grosor: x.celulas / molde[x.forma],
  }));
  const FRENO = 6204;
  const nota = texto(`${DIR}/LEEME.md`);
  const dice = (frase) => assert.ok(nota.includes(frase), `falta en la nota: ${frase}`);
  const engordan = [deLaObra, nuestras].map((todas, i) => {
    const casos = [...Map.groupBy(todas, (x) => `${x.numero} ${x.sumado}`).values()].map((l) => ({
      ...{ numero: l[0].numero, sumado: l[0].sumado, letras: l },
      ...{ grosor: media(l.map((x) => x.grosor)), parecido: media(l.map((x) => x.parecido)) },
    }));
    assert.deepEqual([casos.length, casos[0].letras.length], [128 * 7, 4]);
    const cuales = (si) => [
      ...new Set(
        casos.filter((x) => x.numero !== FRENO && x.parecido >= 0.6 && si(x)).map((x) => x.numero),
      ),
    ];
    const salen = [guardado.de_la_obra, guardado.los_nuestros][i];
    const deCuatro = cuales((x) => x.grosor >= 1.25);
    const ordena = (l) => l.sort((a, b) => a - b);
    assert.deepEqual(ordena(deCuatro), salen.engordan);
    assert.deepEqual(
      ordena(cuales((x) => x.grosor >= 1.25 && x.letras.every((y) => y.parecido >= 0.6))),
      salen.engordan_las_cuatro,
    );
    assert.deepEqual(ordena(cuales((x) => x.grosor <= 0.9)), salen.adelgazan);
    // subidos un punto, solo el 6.204 se queda sin células
    const subidos = casos.filter((x) => x.sumado === 1).sort((a, b) => a.grosor - b.grosor);
    assert.equal(subidos[0].numero, FRENO);
    assert.ok(subidos[0].grosor < 0.001 && subidos[1].grosor > 0.3, `${subidos[1].grosor}`);
    return deCuatro;
  });

  // lo que dice la página, y lo que añade la nota
  const { engordan: cuarenta, engordan_las_cuatro: enteras, las_dos_cosas } = guardado.de_la_obra;
  assert.deepEqual([cuarenta.length, las_dos_cosas], [40, [6205, 6244]]);
  const losOnce = json(`${DIR}/resultado.json`).sesgos.sin_manchas.los_que_llegan.map(
    (x) => 6144 + x.neurona,
  );
  const enLasDos = cuarenta.filter((numero) => losOnce.includes(numero));
  assert.equal(enLasDos.length, 5);
  dice(`En las dos listas están cinco: ${enumera(enLasDos.map((x) => `el ${miles(x)}`))}.`);
  const las37 = engordan[1].length;
  assert.ok(engordan[1].every((numero) => cuarenta.includes(numero)));
  dice(
    `Con las filas de la obra son 40. Con las nuestras, ${las37}, y los ${las37} están entre los 40.`,
  );
  dice(
    `En ${40 - enteras.length} de los 40, con la cantidad que la engorda, al menos una de las cuatro baja de 0,6`,
  );
  dice(
    `las otras tres llegan al 25 % con ${guardado.de_la_obra.engordan_sin_la_peor.length}. Y sin que ninguna deje de parecerse, además del 6.204, que sí lo hace, engordan la letra tres: ${enumera(enteras.map((x) => `el ${miles(x)}`))}. Con nuestras filas salen los mismos tres.`,
  );
  assert.deepEqual(enteras, guardado.los_nuestros.engordan_las_cuatro);
  dice(
    `De los 127, ${guardado.de_la_obra.adelgazan.length} la adelgazan un 10 % o más sin que deje de parecerse, contando esos dos.`,
  );
  const [, elSiguiente] = guardado.de_la_obra.subidos_un_punto;
  assert.equal(elSiguiente.numero, 6244);
  dice(`El siguiente, el 6.244, deja ${cien(elSiguiente.grosor)} de cada 100.`);

  // de los que cita, el más grueso y el más delgado que aún se parecen, y cuánto se parecen
  const extremos = (todas, numero) => {
    const suyas = Object.groupBy(
      todas.filter((x) => x.numero === numero),
      (x) => x.sumado,
    );
    const casos = Object.values(suyas)
      .map((l) => [media(l.map((x) => x.grosor)), l.map((x) => x.parecido)])
      .filter(([, parecidos]) => media(parecidos) >= 0.6)
      .sort(([a], [b]) => b - a);
    return [casos[0], casos.at(-1)];
  };
  const deUno = (numero) => extremos(deLaObra, numero).map(([grosor]) => es(grosor));
  dice(
    `El 6.205 lleva las células de ${deUno(6205).join(' a ')} veces las de la forma, y el 6.244, de ${deUno(6244).join(' a ')}.`,
  );
  dice(`justo debajo, en un ${es(100 * (extremos(nuestras, 6244)[0][0] - 1))} %`);
  const [gordo, delgado] = extremos(deLaObra, 6166);
  assert.ok([...gordo[1], ...delgado[1]].every((parecido) => parecido >= 0.6));
  dice(
    `engorda las cuatro letras, un ${cien(gordo[0] - 1)} % de media, y las adelgaza un ${cien(1 - delgado[0])} % sin estropear ninguna`,
  );
  const conDosPuntos = (numero) => {
    const suyas = filas(`${DIR}/sesgos.csv.gz`).filter(
      (x) => x.numero === numero - 1 && x.valor === 2.1,
    );
    assert.equal(suyas.length, 36);
    return cien(media(suyas.map((x) => x.celulas / molde[x.forma])));
  };
  dice(
    `Sumando 2,1 en esas 36, el 6.166 deja ${conDosPuntos(6166)} de cada 100, y el 6.204, que ya no las apaga todas, ${conDosPuntos(FRENO)}.`,
  );

  // y la tabla de la luz
  const { cuatro } = json(`${DIR}/obra.json`);
  const luz = json(`${DIR}/luz.json`);
  const deCuatro = (sacaDe) => media(Object.keys(cuatro.letras).map(sacaDe));
  for (const [k, valor] of cuatro.valores.entries()) {
    const encendidas = deCuatro((l) => cuatro.letras[l].celulas[k] / cuatro.letras[l].molde);
    const parecido = deCuatro((l) => cuatro.letras[l].parecido[k]);
    dice(
      `| ${es(valor)} | ${cien(encendidas)} | ${es(deCuatro((l) => luz.letras[l][k]))} | ${es(parecido)} |`,
    );
  }
});

const es = (x, n = 2) => x.toFixed(n).replace('.', ',').replace('-', '−');
const miles = (x) => x.toLocaleString('es-ES', { useGrouping: 'always' });
const cien = (x) => es(100 * x, 0);
const SUYO = -0.889;
const enumera = (l) => `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`;

const sinNumpy = !hay('python3', '-c', 'import numpy') && 'hace falta numpy';

test('el freno: de lo medido sale el resumen', { skip: sinNumpy }, () => {
  const sale = `${carpeta()}/resultado.json`;
  lanza('python3', ['-B', 'resume.py', sale], enDir);
  assert.deepEqual(JSON.parse(fs.readFileSync(sale)), json(`${DIR}/resultado.json`));
});

test('el freno: la nota dice lo medido, también lo que no se cumple', () => {
  const nota = texto(`${DIR}/LEEME.md`);
  const antes = texto(`${DIR}/ANTES_DE_MEDIR.md`);
  const { se_cumple, baja, mejor, corte, grosor, sesgos, redes, moldes, ...tablas } = json(
    `${DIR}/resultado.json`,
  );
  const dice = (frase) => assert.ok(nota.includes(frase), `falta en la nota: ${frase}`);

  assert.equal(tablas.tabla_100.length, 20);
  for (const x of tablas.tabla_100) {
    const trazo = x.grosor === undefined ? ['', ''] : [es(x.grosor), es(x.largo)];
    const conElMejor = x.grosor === undefined ? '' : es(x.parecido_borde);
    const fila = [cien(x.celulas), ...trazo, es(x.parecido), conElMejor, miles(x.en_blanco)];
    dice(`| ${[es(x.valor), ...fila].join(' | ')} |`.replaceAll('|  ', '| '));
  }
  for (const [letra, filas] of Object.entries(tablas.de_ercel)) {
    const tres = [-2, SUYO, -0.5].map((valor) => filas.find((x) => x.valor === valor));
    dice(
      `| ${[letra, ...tres.map((x) => es(x.grosor)), ...tres.map((x) => es(x.largo, 0))].join(' | ')} |`,
    );
  }
  for (const x of sesgos.sin_manchas.los_que_llegan.slice(0, 4)) {
    const { parecido, en_blanco } = x.sumando_1_1;
    dice(
      `| ${es(x.mas_delgado)} a ${es(x.mas_grueso)} | ${x.como_se_espera} de 36 | ${es(parecido)} | ${en_blanco} de 288 |`,
    );
  }

  // lo que se pidió antes de medir, punto por punto
  assert.deepEqual(se_cumple, {
    baja_en_las_36: true,
    mejor_en_el_suyo: true,
    corte_brusco: true,
    grosor_en_las_36: false,
    grosor_la_mitad: true,
    se_deforma: true,
    es_especial: false,
    otras_redes: {
      pagina: true,
      'desde-cero-1': true,
      'desde-cero-2': false,
      'solo-crecer': true,
      'sin-averias': true,
    },
    se_sostiene: false,
  });
  assert.equal(baja.con_los_veinte.formas, 6);
  for (const { celulas } of baja.con_los_veinte.suben) assert.ok(celulas[1] - celulas[0] < 0.6);
  const [arriba, abajo] = corte.de_la_media.map((x) => es(x));
  dice(`De ${arriba} a ${abajo} las células pasan`);
  dice(`En ${mejor.en_el_suyo} formas es el mejor de los 20, en ${mejor.al_lado} lo es`);
  assert.deepEqual(Object.keys(mejor.lejos), ['P']);
  const { suelto, apretado } = grosor;
  dice(
    `en ${suelto.formas_como_se_espera} formas, y con −0,5, más delgado en ${apretado.formas_como_se_espera}`,
  );
  assert.deepEqual([suelto.excepciones, apretado.excepciones], [['M', '⊕'], ['M']]);
  dice(
    `un ${cien(suelto.celulas - 1)} % más de células: el trazo es un ${cien(suelto.grosor - 1)} % más grueso y un ${cien(suelto.largo - 1)} % más largo`,
  );
  dice(
    `un ${cien(1 - apretado.celulas)} % menos, y el trazo es un ${cien(1 - apretado.grosor)} % más delgado`,
  );
  assert.ok(antes.includes(`el ${cien(suelto.del_grosor)} y el ${cien(apretado.del_grosor)} %`));
  dice(`otros ${sesgos.sin_manchas.llegan_a_la_mitad} cambian el grosor al menos la mitad`);
  assert.equal(sesgos.como_se_escribio.llegan_a_la_mitad, 10);
  const [freno, otro] = sesgos.los_que_mas_apagan;
  assert.deepEqual([freno.neurona, freno.en_blanco], [60, 288]);
  dice(`con cualquiera de esos cambios, ${otro.en_blanco}`);
  dice(
    `en las ${redes['desde-cero-1'].como_se_espera}. En la otra, solo en ${redes['desde-cero-2'].como_se_espera}`,
  );
  dice(
    `en ${redes['solo-crecer'].como_se_espera}, y en la de memoria larga sin averías, en ${redes['sin-averias'].como_se_espera}`,
  );
  dice(
    `sube ${es(moldes.engordado.grosor)} y tendría que subir 2; adelgazados, baja ${es(-moldes.adelgazado.grosor)}`,
  );
  const [a100, a700] = [tablas.tabla_100, tablas.tabla_700].map((t) =>
    t.find((x) => x.valor === -2),
  );
  dice(
    `de ${cien(a100.celulas)} a ${cien(a700.celulas)} células por cada 100, y el parecido baja de ${es(a100.parecido)} a ${es(a700.parecido)}`,
  );
  assert.deepEqual(tablas.a_los_700.se_separan, [-2, -1.75]);
});

/** El azar del motor en C++ (Azar y prepara_azar, en nucleo.h), con enteros de 64 bits. */
function azarDelMotor(semilla, forma, vez) {
  const recorta = (x) => BigInt.asUintN(64, x);
  let z = recorta(BigInt(semilla * 1000003 + forma * 4099 + vez) + 0x9e3779b97f4a7c15n);
  z = recorta((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n);
  z = recorta((z ^ (z >> 27n)) * 0x94d049bb133111ebn);
  let estado = (z ^ (z >> 31n)) | 1n;
  const entero = () => {
    estado = recorta(estado ^ (estado << 13n));
    estado ^= estado >> 7n;
    estado = recorta(estado ^ (estado << 17n));
    return Number(estado >> 32n);
  };
  for (let i = 0; i < 8; i++) entero();
  return entero;
}

/**
 * web/freno.js con el azar de fuera. El motor en C++ sortea también para las células dormidas, y la
 * página no: aquí se le cambia el orden de las dos preguntas para que gasten los mismos números.
 */
function frenoConAzar() {
  const cambia = (codigo, que, por) => {
    assert.equal(codigo.split(que).length, 2, `web/freno.js ya no dice «${que}»`);
    return codigo.replace(que, por);
  };
  const [azar] = texto('web/freno.js').match(/const az = \(\) => \{[^}]*\};/);
  let codigo = cambia(texto('web/freno.js'), azar, 'const az = () => window.sortea();');
  codigo = cambia(codigo, 'if (!re[q] || !(az() & 1))', 'if (!(az() & 1) || !re[q])');
  const ventana = { sortea: () => 0 };
  new Function('window', codigo)(ventana);
  return ventana;
}

test('el freno: con el mismo azar, la página y el motor en C++ encienden las mismas células', () => {
  const RED = constante('web/red.js', 'RED');
  const pesos = desempaca(b64(RED.b64), RED.bloques);
  const COMUNES = 8320;
  const [LETRAS_VISTAS, VALORES] = ['erl', [-2, 'suyo', -0.4]];
  const programa = compila(DIR, 'valores.cpp', ['-fno-finite-math-only', '-fopenmp']);
  const sale = carpeta();
  lanza(programa, [
    ruta('entrenamiento', LETRAS),
    `${sale}/valores.csv`,
    ...['--formas', LETRAS_VISTAS, '--valores', VALORES.join(','), '--veces', '1'],
    ...['--datos', ruta('entrenamiento/nuevared'), '--hojas', `${sale}/hojas.bin`],
  ]);
  const hojas = flotantes(fs.readFileSync(`${sale}/hojas.bin`));
  const CELULAS = RED.S ** 2;
  assert.equal(hojas.length, LETRAS_VISTAS.length * VALORES.length * CELULAS);

  const ventana = frenoConAzar();
  let caso = 0;
  for (const letra of LETRAS_VISTAS)
    for (const valor of VALORES) {
      const forma = [...RED.letras].indexOf(letra);
      const primero = COMUNES + forma * RED.H;
      const viva = ventana.FRENO(pesos, {
        g: pesos.slice(primero, primero + RED.H),
        sem: RED.sem[forma],
      });
      viva.pon(valor === 'suyo' ? viva.base : valor);
      viva.siembra();
      ventana.sortea = azarDelMotor(2, forma, 0);
      for (let paso = 0; paso < 100; paso++) viva.paso();
      ventana.sortea = () => 0;
      let distintas = 0;
      let encendidas = 0;
      for (let i = 0; i < CELULAS; i++) {
        const luz = viva.x[((Math.floor(i / RED.S) + 1) * viva.R + (i % RED.S) + 1) * viva.C];
        distintas += luz > 0.5 !== hojas[caso * CELULAS + i] > 0.5;
        encendidas += luz > 0.5;
      }
      // en otro procesador el redondeo puede apagar o encender alguna suelta
      assert.ok(encendidas > 30 && distintas <= 3, `${letra}, ${valor}: ${distintas} distintas`);
      caso++;
    }
});
