// Toda frase con una cifra que se pueda leer en la página dice lo que sale de las medidas, o tiene
// apuntado por qué no se puede comprobar. Las frases las saca herramientas/frases.mjs y las cuentas
// están en pruebas/frases/. Si la página cambia, node herramientas/frases.mjs dice qué hay que
// apuntar, con el hueco listo para rellenar.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  cifras,
  compara,
  cuenta,
  cuentaPendientes,
  frases,
  registro,
} from '../herramientas/frases.mjs';
import { texto } from './comun.mjs';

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
