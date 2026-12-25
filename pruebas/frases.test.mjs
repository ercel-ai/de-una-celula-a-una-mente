// Toda frase con una cifra que se pueda leer en la página dice lo que sale de las medidas, o tiene
// apuntado por qué no se puede comprobar. Las frases las saca herramientas/frases.mjs y las cuentas
// están en pruebas/frases/. Si la página cambia, node herramientas/frases.mjs dice qué hay que
// apuntar, con el hueco listo para rellenar.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  abre,
  cifras,
  compara,
  cuenta,
  cuentaPendientes,
  frases,
  registro,
} from '../herramientas/frases.mjs';
import { texto } from './comun.mjs';
import * as presa from './frases/presa.mjs';
import { CASILLAS, CASOS, FILAS } from './frases/suelo-roto.mjs';

const enWeb = (f) => texto(`web/${f}`);
const apuntadas = await registro();
const todas = frases();
const hoy = compara(todas, apuntadas);

test('las frases de la página dicen lo que hay en las medidas', (t) => {
  assert.ok(todas.length > 500, `solo salen ${todas.length} frases: ¿ha cambiado web/index.html?`);
  if (hoy.pendientes.length) t.diagnostic('frases que se sabe que no cuadran:');
  for (const l of cuentaPendientes(hoy.pendientes).split('\n')) t.diagnostic(l);
  assert.ok(!hoy.mal.length && !hoy.nuevas.length && !hoy.sobran.length, `\n${cuenta(hoy)}`);
});

// Las dos pantallas nuevas cambian de frase con cada mando y con cada luz. Se tocan todos y todas.
test('por suelo roto: las 80 casillas y sus luces son las del examen', () => {
  const TITULOS = {
    Empate: (x) => `Sin ganador claro: la fórmula cruza ${x.regla} de ${CASOS}; la red, ${x.red}.`,
    'Gana la red': (x) => `La red cruza ${x.red} de ${CASOS}. La fórmula, ${x.regla || 'ninguno'}.`,
    'Gana la fórmula': (x) => `Aquí gana la fórmula: ${x.regla} de ${CASOS}. La red, ${x.red}.`,
  };
  assert.equal(CASILLAS.length, 80);
  for (const [k, pantalla] of [
    [1440, 900],
    [390, 844],
  ].entries()) {
    const { escena, estado, z, DATOS, dicho } = abre('roto', pantalla);
    const { clases, meta } = DATOS.cuerpo.terreno;
    for (const x of CASILLAS) {
      const cual = `${x.clase}, dureza ${x.dureza}, caso ${x.patas}`;
      Object.assign(estado, { c: x.c, f: x.patas, u: x.u });
      const textos = dicho(() => escena.entra(estado));
      assert.ok(textos.includes(TITULOS[x.quien](x)), `${cual}: ${textos.join(' / ')}`);
      const [patron, centimetros] = FILAS[x.clase].at(k) ?? FILAS[x.clase][0];
      const cm = centimetros(x.dureza).map(Math.round);
      const suelo = patron.replace(/#/g, () => cm.shift());
      assert.ok(textos.includes(suelo), `${cual}: no dice «${suelo}»`);
      if (k) continue;

      // las luces: base 36, de dos en dos cifras, en pasos de cinco centímetros; de 648 en
      // adelante, de pie. No caben más de 32,35 metros: los que llegan más lejos se quedan ahí
      const enLaPagina = clases[x.c].u[x.u][x.patas];
      assert.deepEqual({ ...enLaPagina.n }, x.soloCuantos, cual);
      escena.forma(z, estado);
      for (const [b, quien] of ['regla', 'red', 'ayer'].entries())
        for (const [i, cuerpo] of x.luces[quien].entries()) {
          const v = parseInt(enLaPagina[quien].slice(2 * i, 2 * i + 2), 36);
          const metros = 0.05 * (v % 648);
          const cruza = v >= 648 && metros >= meta;
          const suyo = `${cual}: ${quien}, cuerpo ${i + 1}`;
          assert.ok(Math.abs(Math.min(cuerpo.x, 0.05 * 647) - metros) < 0.051, suyo);
          assert.equal(cruza, !!cuerpo.cruza, suyo);
          if (i % 16) continue;
          const [dice] = dicho(() => escena.dice(b * CASOS + i, estado)).slice(-1);
          const sale = metros.toLocaleString('es', { maximumFractionDigits: 1 });
          assert.ok(dice.includes(`cuerpo ${i + 1}<br><b>${sale} m</b>`), `${suyo}: ${dice}`);
          assert.equal(dice.includes('y no siempre de pie'), cuerpo.pie < 0.8, `${suyo}: ${dice}`);
        }
    }
  }
});

test('la presa entrenada aparte: las 960 partidas y la tabla son las del examen', () => {
  const { escena, estado, z, DATOS, dicho } = abre('presa');
  const D = DATOS.decide.presa;
  const { red, regla, salidas, cazada, caza, TURNOS } = presa;
  const enLaPagina = {
    red: { siempre: red.siempre, suya: red.deLaRed },
    regla: { siempre: regla.siempre, suya: regla.deLaRegla },
  };
  for (const [quien, presas] of Object.entries(enLaPagina))
    for (const [cual, partidas] of Object.entries(presas))
      assert.deepEqual(
        [...D[quien][cual]],
        salidas.map((s) => (cazada(partidas.get(s)) ? partidas.get(s) : 0)),
        `${quien}, ${cual}`,
      );
  const fila = (m, limite) =>
    ['siempre', 'deLaRed', 'deLaRegla'].map((p) => `${caza(m[p], limite)}`);
  assert.deepEqual(
    [...D.tabla].map(([, ...cifras]) => [...cifras]),
    [fila(red), fila(regla), fila(red, TURNOS.minuto), fila(regla, TURNOS.minuto)],
  );

  // qué dice cada luz: dos montones, el de la red y el de la regla, con las cazadas debajo
  const como = (turnos) => (cazada(turnos) ? `cazada en ${Math.floor(turnos / 5)} s` : 'se escapa');
  for (const conLaNueva of [false, true]) {
    estado.s = conLaNueva;
    escena.forma(z, estado);
    const vistas = new Set();
    for (let i = 0; i < 2 * salidas.length; i++) {
      const dice = dicho(() => escena.dice(i, estado)).at(-1);
      const [, p, quien] = dice.match(/^Partida ([\d.]+), con la (red|regla)<br>/);
      vistas.add(`${quien} ${p}`);
      const [siempre, suya] = Object.values(enLaPagina[quien]).map((m) => m.get(salidas[p - 1]));
      assert.equal(
        dice.replace(/<[^>]*>/g, ' '),
        `Partida ${p}, con la ${quien} La presa de siempre,  ${como(siempre)}  La que practicó contra la ${quien},  ${como(suya)}  Toca para verla`,
      );
      const deEsa = i % salidas.length;
      const cazadas = caza(enLaPagina[quien][conLaNueva ? 'suya' : 'siempre']);
      assert.equal(cazada(conLaNueva ? suya : siempre), deEsa < cazadas, dice);
    }
    assert.equal(vistas.size, 2 * salidas.length);
  }
});

test('las cifras se entienden en número y en letra', () => {
  for (const [frase, ...valen] of [
    ['Pesa 17kB y tarda 1,5 s.', 17, 1.5],
    ['Son 1.200 futuros en treinta y dos mundos.', 1200, 32],
    ['Quinientas doce, un centenar y dos docenas.', 500, 12, 100, 2, 12],
    ['El séptimo intento duplicó el tiempo.', 7, 2],
    ['La décima parte, medio minuto y un cuarto del dibujo.', 0.1, 0.5, 0.25],
    ['De 1,5 millones perdió una.', 1.5e6, 1],
    ['Miran una a una, cada uno la suya, desde cero.'],
  ])
    assert.deepEqual(
      cifras(frase).cifras.map((c) => c.valor),
      valen,
      frase,
    );
});

test('una cifra que se sabe que no cuadra se da por sabida, pero otra en su sitio no', () => {
  const apuntada = [
    { patron: 'Duró # minutos.', salen: [{ pone: 29, noCuadra: 28 }], motivo: 'x', fichero: 'x' },
  ];
  const mal = (x) => {
    const frase = `Duró ${x} minutos.`;
    return compara([{ frase, ...cifras(frase) }], apuntada).mal.length;
  };
  assert.deepEqual([29, 28, 31].map(mal), [0, 1, 1]);
});

test('si dos frases iguales se cambian la cifra entre ellas, se nota', () => {
  const frase = (x) => ({ frase: `Duró ${x} minutos.`, ...cifras(`Duró ${x} minutos.`) });
  const salen = [28, 44].map((x) => ({ patron: 'Duró # minutos.', salen: [x], fichero: 'x' }));
  const mal = (...orden) => compara(orden.map(frase), salen).mal.map((f) => f.frase);
  assert.deepEqual(mal(28, 44), []);
  assert.deepEqual(mal(44, 28), ['Duró 44 minutos.', 'Duró 28 minutos.']);
});

test('una cifra cambiada en la página, un dato cambiado y una frase de más o de menos se notan', () => {
  const programa = 'escenas.js';
  // frases que están tal cual en el programa, una sola vez, y que se comprueban con las medidas
  const buenas = todas.filter(
    (f) =>
      f.fichero === programa &&
      f.cifras.length === 1 &&
      // las que terminan: un rótulo partido en renglones no se puede quitar de una vez
      /[.?!]$/.test(f.frase) &&
      enWeb(programa).split(f.frase).length === 2 &&
      f.frase.split(f.cifras[0].pone).length === 2 &&
      todas.filter((x) => x.patron === f.patron).length === 1 &&
      apuntadas.some((r) => r.patron === f.patron && !r.motivo),
  );
  const [enNumero, quitada] = buenas.filter((f) => /^\d+$/.test(f.cifras[0].pone));
  const enLetra = buenas.find((f) => /^(?:dos|cuatro|cinco|seis)$/.test(f.cifras[0].pone));
  assert.ok(enNumero && quitada && enLetra, 'no hay frases con las que probar');
  const pon = (f, x) => f.frase.replace(f.cifras[0].pone, x);
  const otraCifra = pon(enNumero, +enNumero.cifras[0].pone + 1);
  const otraLetra = pon(enLetra, 'tres');
  const nueva = 'Y además anda con novecientas patas.';

  const copia = {
    [programa]: enWeb(programa)
      .replace(enNumero.frase, otraCifra)
      .replace(enLetra.frase, `${otraLetra} ${nueva}`)
      .replace(quitada.frase, 'Aquí ya no se dice nada.'),
    // lo que costó entrenar a la que caza
    'datos-decide.js': enWeb('datos-decide.js').replace(/\bminutos: \d+/, 'minutos: 41'),
  };
  const salen = compara(
    frases((f) => copia[f] ?? enWeb(f)),
    apuntadas,
  );
  const mal = salen.mal.map((f) => f.frase);
  assert.ok(mal.includes(otraCifra), `no ve la cifra cambiada: ${otraCifra}`);
  assert.ok(mal.includes(otraLetra), `no ve la cifra en letra cambiada: ${otraLetra}`);
  assert.ok(
    mal.some((f) => f.includes('41 minutos')),
    'no ve el dato cambiado',
  );
  assert.deepEqual(
    salen.nuevas.map((f) => f.frase),
    [nueva],
  );
  assert.deepEqual(
    salen.sobran.map((r) => r.patron),
    [quitada.patron],
  );
  const mensaje = cuenta(salen);
  for (const x of [
    `web/${programa}:${enNumero.linea} «${otraCifra}»`,
    nueva.replace('novecientas', '#'),
  ])
    assert.ok(mensaje.includes(x), `el mensaje no lo dice: ${x}`);
});
