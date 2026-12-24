// La prueba a ciegas de la que dibuja: los comienzos son los que se cerraron antes, las cuentas salen y las redes
// dibujan lo que vieron los revisores.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { test } from 'node:test';
import { carpeta, lanza, lee, ruta, texto } from './comun.mjs';

const DE = 'resultados/a-ciegas';

test('prueba a ciegas: los comienzos son los que se cifraron antes de que existiera la red', () => {
  const huella = crypto.createHash('sha256').update(lee(`${DE}/resultado/reservados.json`)).digest('hex');
  assert.ok(texto(`${DE}/PROTOCOLO.md`).includes(huella), 'la huella de los comienzos no es la que se publicó');
});

test('prueba a ciegas: contados otra vez, los votos dan lo mismo', () => {
  const sal = lanza('python3', ['resultado.py', 'resultado/jurado.json', 'resultado'], { cwd: ruta(DE) });
  assert.equal(sal, texto(`${DE}/resultado/resultado.txt`));
});

for (const [red, que, dir] of [
  ['nn', 'de ahora', 'dibujo'],
  ['vv', 'primera', 'dibujo/registros/primera-red'],
])
  test(`prueba a ciegas: la red ${que} dibuja otra vez los mismos finales`, () => {
    const sal = path.join(carpeta(), 'sal.json');
    // la dieciseisava parte: dos comienzos, con sus cuatro semillas
    lanza('node', [ruta('dibujo/fuente/noche/visitante.js'), ruta(dir), ruta(DE, 'resultado/reservados.json'), sal, '4', '0/16'], { env: { ...process.env, SEM0: '100' } });
    const guardados = new Map(JSON.parse(texto(`${DE}/resultado/${red}.json`)).map((x) => [`${x.a} ${x.s}`, x]));
    const nuevos = JSON.parse(fs.readFileSync(sal, 'utf8'));
    assert.equal(nuevos.length, 8);
    for (const x of nuevos) assert.deepEqual(x, guardados.get(`${x.a} ${x.s}`));
  });
