// La documentación no puede decir otra cifra que la de los datos.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { carpeta, lanza, RAIZ, ruta, texto } from './comun.mjs';

for (const f of ['resultados.mjs', 'figuras.mjs', 'portada.mjs'])
  test(`docs/ está al día con los datos (${f})`, () => {
    const r = spawnSync('node', [ruta('herramientas', f), '--mira'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
  });

test('los enlaces de los documentos llevan a algún sitio', () => {
  const docs = fs.globSync('{*.md,docs/*.md,{entrenamiento,cuerpo,dibujo,decide}/*.md}', { cwd: RAIZ });
  assert.ok(docs.length > 8);
  for (const d of docs)
    for (const [, a] of texto(d).matchAll(/\]\((?!https?:|#|mailto:)([^)#\s]+)/g))
      assert.ok(fs.existsSync(ruta(path.dirname(d), a)), `${d}: ${a} no existe`);
});

test('la que caza: su datos.js sale otra vez, igual, de las partidas guardadas', () => {
  const d = carpeta();
  for (const f of ['datos.py', 'medidas']) fs.cpSync(ruta('decide/entrenamiento', f), path.join(d, f), { recursive: true });
  lanza('python3', ['datos.py'], { cwd: d });
  assert.equal(fs.readFileSync(path.join(d, 'datos.js'), 'utf8'), texto('decide/datos.js'));
});
