// La prueba a ciegas de la que dibuja: los comienzos son los que se cerraron antes, las cuentas
// salen y las redes dibujan lo que vieron los revisores.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { test } from 'node:test';
import { carpeta, lanza, lee, ruta, texto } from './comun.mjs';

const DE = 'resultados/a-ciegas';

test('prueba a ciegas: los comienzos son los de la huella del protocolo', () => {
  const huella = crypto
    .createHash('sha256')
    .update(lee(`${DE}/resultado/reservados.json`))
    .digest('hex');
  assert.ok(
    texto(`${DE}/PROTOCOLO.md`).includes(huella),
    'la huella de los comienzos no está en el protocolo',
  );
});

test('prueba a ciegas: la red y el motor tienen la huella que se apuntó entonces', () => {
  const huellas = Object.fromEntries(
    texto(`${DE}/resultado/huellas-nueva.txt`)
      .split('\n')
      .map((l) => l.split(/\s+/).reverse()),
  );
  const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
  assert.equal(sha(lee('dibujo/motor.js')), huellas['pagina/motor.js']);
  // Es la segunda red. Después se corrigió una cifra de la información: los números de la página, y
  // no los que tenía al entrenar
  const pesos = texto('dibujo/registros/segunda-red/pesos.js').replace(
    '"numeros":4427020',
    '"numeros":4428044',
  );
  assert.equal(sha(pesos), huellas['pagina/pesos.js']);
});

test('prueba a ciegas: contados otra vez, los votos dan lo mismo', () => {
  const sal = lanza('python3', ['resultado.py', 'resultado/jurado.json', 'resultado'], {
    cwd: ruta(DE),
  });
  assert.equal(sal, texto(`${DE}/resultado/resultado.txt`));
  assert.equal(
    lanza('python3', ['despues.py'], { cwd: ruta(DE) }),
    texto(`${DE}/resultado/despues.txt`),
  );
});

for (const [red, que, dir] of [
  ['nn', 'segunda', 'dibujo/registros/segunda-red'],
  ['vv', 'primera', 'dibujo/registros/primera-red'],
])
  test(`prueba a ciegas: la red ${que} dibuja otra vez los mismos finales`, () => {
    const sal = path.join(carpeta(), 'sal.json');
    // la dieciseisava parte: dos comienzos, con sus cuatro semillas
    lanza(
      'node',
      [
        ruta('dibujo/fuente/noche/visitante.js'),
        ruta(dir),
        ruta(DE, 'resultado/reservados.json'),
        sal,
        '4',
        '0/16',
      ],
      { env: { ...process.env, SEM0: '100' } },
    );
    const guardados = new Map(
      JSON.parse(texto(`${DE}/resultado/${red}.json`)).map((x) => [`${x.a} ${x.s}`, x]),
    );
    const nuevos = JSON.parse(fs.readFileSync(sal, 'utf8'));
    assert.equal(nuevos.length, 8);
    for (const x of nuevos) assert.deepEqual(x, guardados.get(`${x.a} ${x.s}`));
  });

test('la otra comparación a ciegas, con 256 comienzos de personas: los votos y las notas, contados otra vez', () => {
  const de = 'dibujo/registros/noche/a-ciegas';
  const [parejas, sueltos, { result: turnos }] = ['clave-parejas', 'clave-valorar', 'rfinal'].map(
    (f) => JSON.parse(texto(`${de}/${f}.json`)),
  );
  const votos = { nueva: 0, vieja: 0, igual: 0 };
  const notas = sueltos.map(() => []);
  for (const x of turnos)
    for (const h of x.h ?? []) {
      const hoja = +h.h.slice(1);
      [...h.filas.join('')].forEach((c, j) => {
        const [k, n] = [hoja * 18 + j, hoja * 64 + j];
        if (x.t === 'p' && k < parejas.length)
          votos[
            c === 'E' ? 'igual' : (c === 'I') === (parejas[k].izq === 'nueva') ? 'nueva' : 'vieja'
          ]++;
        if (x.t !== 'p' && n < sueltos.length) notas[n].push(+c);
      });
    }
  assert.deepEqual(votos, { nueva: 443, vieja: 68, igual: 1 });
  const nota = { nueva: {}, vieja: {} };
  sueltos.forEach((s, i) => (nota[s.q][s.a] = notas[i].reduce((a, b) => a + b) / notas[i].length));
  const flojos = (q) => (100 * Object.values(nota[q]).filter((x) => x < 1.5).length) / 256;
  const media = (q) => Object.values(nota[q]).reduce((a, b) => a + b) / 256;
  assert.deepEqual([flojos('vieja'), flojos('nueva')].map(Math.round), [57, 16]);
  assert.deepEqual(
    [media('vieja'), media('nueva')].map((x) => x.toFixed(2)),
    ['1.34', '2.15'],
  );
  assert.equal(
    Object.keys(nota.vieja).filter((a) => nota.vieja[a] >= 2 && nota.nueva[a] < 1.5).length,
    7,
  );
});
