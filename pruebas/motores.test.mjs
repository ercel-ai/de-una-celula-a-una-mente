// El código que se lee aquí es el que corre en la página: recompilado, sale el mismo WebAssembly byte a byte.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { b64, carpeta, constante, datos, hay, lanza, lee, ruta, texto } from './comun.mjs';

const clang = hay('clang++', '--version') ? lanza('clang++', ['--version']).match(/version (\S+?)[ (\n]/)?.[1] : null;
const sinClang = clang?.startsWith('18.1.3') ? false : `hace falta clang 18.1.3 (${clang ? 'hay ' + clang : 'no está instalado'})`;
const zig = hay('python3', '-c', 'import ziglang') ? lanza('python3', ['-m', 'ziglang', 'version']).trim() : null;
const sinZig = zig === '0.17.1' ? false : `hace falta «pip install ziglang==0.17.1» (${zig ? 'hay ' + zig : 'no está instalado'})`;

function recompila(dir, salida) {
  const t = path.join(carpeta(), 'f');
  fs.cpSync(ruta(dir), t, { recursive: true, filter: (f) => !/registros|\.bin$|medidas/.test(f) });
  fs.mkdirSync(path.join(t, 'web'), { recursive: true });
  lanza('bash', ['compila.sh'], { cwd: t });
  return fs.readFileSync(path.join(t, salida));
}

test('la que anda: cuerpo.wasm sale idéntico', { skip: sinClang }, () => {
  const publicado = b64(texto('cuerpo/fuentes/motor.js').match(/MOTOR_CUERPO\s*=\s*["'`]([^"'`]+)/)[1]);
  assert.deepEqual(recompila('cuerpo/entrenamiento', 'cuerpo.wasm'), publicado);
});

test('la que anda, con cuerpos de cualquier forma: libre.wasm sale idéntico y es el de la obra', { skip: sinClang }, () => {
  const publicado = b64(texto('web/cuerpo.js').match(/MOTOR_LIBRE\s*=\s*["'`]([^"'`]+)/)[1]);
  assert.deepEqual(lee('cuerpo/entrenamiento/libre/libre.wasm'), publicado);
  assert.deepEqual(recompila('cuerpo/entrenamiento/libre', 'libre.wasm'), publicado);
});

test('la que caza: motor.wasm sale idéntico', { skip: sinClang }, () => {
  const publicado = b64(constante('decide/decide-motor.js', 'DECIDE_MOTOR'));
  assert.deepEqual(recompila('decide/entrenamiento', 'web/motor.wasm'), publicado);
});

test('la que escribe: el examen que se lanza desde la página sale idéntico', { skip: sinClang }, () => {
  const t = carpeta();
  for (const f of ['nav.cpp', 'nucleo.h']) fs.copyFileSync(ruta('entrenamiento/examen', f), path.join(t, f));
  const orden = texto('entrenamiento/examen/LEEME.md').match(/^clang\+\+ (.*nav\.wasm)$/m)[1];
  lanza('clang++', orden.split(' '), { cwd: t });
  const publicado = b64(texto('web/escribe-examen.js').match(/MOTOR\s*=\s*["'`]([^"'`]+)/)[1]);
  assert.deepEqual(fs.readFileSync(path.join(t, 'nav.wasm')), publicado);
});

test('la que dibuja: las cuatro versiones del motor salen idénticas', { skip: sinZig }, () => {
  recompila('dibujo/fuente/motor', 'wasm.js').equals(lee('dibujo/fuente/motor/wasm.js')) || assert.fail('wasm.js distinto');
  assert.equal(constante('dibujo/motor.js', 'WASM_DIBUJO'), constante('dibujo/fuente/motor/wasm.js', 'WASM_DIBUJO'));
});

test('la obra (web/) lleva los mismos motores, los mismos pesos y los mismos datos que cada pieza', () => {
  // Las escenas no se comparan: las de web/ están adaptadas para cargarse a ratos (web/calma.js)
  for (const f of ['dibujo/motor.js', 'decide/decide-motor.js', 'decide/decide-pesos.js'])
    assert.ok(lee(f).equals(lee(`web/${path.basename(f)}`)), `${f} no es igual que su copia de web/`);
  const pesos = (f) => texto(f).match(/"q":"([^"]+)"/)[1] + texto(f).match(/"f":"([^"]+)"/)[1];
  assert.ok(pesos('dibujo/pesos.js') === pesos('web/pesos.js'), 'los pesos de la que dibuja no son los de web/');
  const motor = (f) => texto(f).match(/MOTOR_CUERPO\s*=\s*["'`]([^"'`]+)/)[1];
  assert.ok(motor('cuerpo/cuerpo.js') === motor('web/cuerpo.js'), 'el motor de la que anda no es el de web/');
  const plano = (d) => JSON.parse(JSON.stringify(d)); // cada fichero se lee en su propio contexto
  for (const p of ['cuerpo', 'dibujo', 'decide']) assert.deepEqual(plano(datos(p, `web/datos-${p}.js`)), plano(datos(p)), `web/datos-${p}.js no dice lo mismo que ${p}/datos.js`);
});
