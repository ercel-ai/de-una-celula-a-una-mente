// Las cifras que la obra lleva escritas a mano en sus textos son las que hay en las medidas.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test } from 'node:test';
import vm from 'node:vm';
import { datos, partidas, repetidas, ruta, texto } from './comun.mjs';

const json = (f) => JSON.parse(texto(f));
const es = (x, d) => x.toFixed(d).replace('.', ',');
const lista = (l) => `${l.slice(0, -1).join(', ')} y ${l.at(-1)}`;
const medida = 'decide/entrenamiento/medidas';

test('la que caza: las cifras de web/decide.js', () => {
  const M = vm.runInNewContext(`(${texto('web/decide.js').match(/const MEDIDO\s*=\s*(\{[\s\S]*?\})/)[1]})`);
  const [examen, unpaso, mano, ciegas, rivales] = ['examen', 'unpaso', 'mano', 'ciegas'].map((d) => partidas(`${medida}/${d}`)).concat(partidas('resultados/rivales'));
  const { cuadro, examen: e } = datos('decide');
  const [con, sin] = ['con', 'sin'].map((c) => repetidas(c));
  const son = {
    con: examen['s2.bin:1200'].gana,
    segundos: es(examen['s2.bin:1200'].segundos, 1),
    sola: examen['s2.bin:0'].gana,
    regla: unpaso['mano:0:1:.6'].gana,
    reglaseg: es(unpaso['mano:0:1:.6'].segundos, 1),
    mano: mano['mano:1200:1:1'].gana,
    uno: rivales['uno:pesos.bin'].gana,
    unoseg: es(rivales['uno:pesos.bin'].segundos, 1),
    ciegas: ciegas['mano:1200:0:0'].gana,
    rectas: examen.directas.gana,
    azar: cuadro.casos.find((c) => c.red === 'sin entrenar').gana,
    otras: con.map((x) => x.con.gana),
    otrassola: con.map((x) => x.sola.gana),
    sinterreno: sin.map((x) => x.con.gana),
    minimo: es(e.minimo, 1),
    error: es(e.calculo.error_medio, 1),
    siempre: es(e.calculo.diciendo_siempre.error, 1),
    otros: Object.entries(partidas(`${medida}/otrosmundos`)).find(([k]) => k.endsWith(':1200'))[1].gana,
    de: examen.directas.de,
  };
  for (const [k, v] of Object.entries(son)) assert.deepEqual(JSON.parse(JSON.stringify(M[k])), v, k);
});

test('la que anda: las cifras de los textos de web/escenas.js', () => {
  const t = texto('web/escenas.js').replace(/\s+/g, ' ');
  const red = json('cuerpo/entrenamiento/registros/medidas_nuevas/d_examen.json');
  const otras = [1, 2, 3].map((i) => json(`resultados/desde-cero/anda-${i}/examen.json`).sorteados_5.media);
  const volcada = json('cuerpo/entrenamiento/controles/volcada/medidas.json');
  const seLevantan = (q) => volcada[q].velocidad.filter((v, i) => v >= 0.5 && volcada[q].de_pie[i] >= 0.9).length;
  const tarda = (q) => es(json(`cuerpo/entrenamiento/controles/montarse/medidas/${q}-desmontada.json`).mediana, 1);
  for (const frase of [
    `se levantan ${seLevantan('marcha_relevo')} de 192 veces; la red, ${seLevantan('red')}.`,
    `${tarda('red')} segundos de mediana contra ${tarda('pata')}`,
    `${tarda('pata')} segundos de mediana contra ${tarda('red')}`,
    `va a ${es(red.sorteados_5.media, 2)} metros por segundo; repetida tres veces desde cero, a ${lista(otras.map((x) => es(x, 2)))}`,
    `${seLevantan('red')} de 192 esta; ${lista([1, 2, 3].map((i) => seLevantan(`repetida_${i}`)))} las otras`,
    `casi se paran ${red.sorteados_cruz2seco.parados} de 192`,
  ])
    assert.ok(t.includes(frase), `web/escenas.js no dice «${frase}»`);
});

test('la que anda: la tabla de cuerpos nuevos que lleva web/cuerpo.js', () => {
  const raros = json('cuerpo/entrenamiento/libre/raros.json');
  const tabla = [...texto('web/cuerpo.js').matchAll(/scope=\\?"row\\?">([^<]+)<\/th><td>(\d+) de 192/g)].map(([, que, n]) => [que, +n]);
  const son = {
    'Doce patas': 'doce',
    'Tres cuerpos unidos': 'tres',
    'Seis cuerpos en fila, con doce patas': 'largo',
    'Cada pata de un tamaño': 'distintas',
    'Todo al azar, 192 formas distintas': 'azar',
    'Una pata colgada de otra': 'colgada',
    'Una pata del revés': 'reves',
    'Todas las patas al mismo lado': 'lado',
  };
  assert.ok(texto('web/cuerpo.js').includes(`De los sorteados al azar, ${raros.azar.mano.bien}.`));
  for (const [que, clase] of Object.entries(son)) {
    const fila = tabla.find(([q]) => q === que);
    assert.ok(fila, `web/cuerpo.js ya no lleva la fila «${que}»`);
    assert.equal(fila[1], raros[clase].con.bien, que);
  }
});

test('los documentos hablan de carpetas que existen', () => {
  const docs = fs.globSync('{*.md,docs/*.md,docs/en/*.md,cuerpo/entrenamiento/**/LEEME.md,resultados/**/LEEME.md}', { cwd: ruta('.') });
  const raices = /^(?:web|docs|cuerpo|dibujo|decide|entrenamiento|resultados|herramientas|pruebas)\//;
  for (const d of docs)
    for (const [, p] of texto(d).matchAll(/`([\w./-]+\/)`/g))
      if (raices.test(p)) assert.ok(fs.existsSync(ruta(p)), `${d}: ${p} no existe`);
});
