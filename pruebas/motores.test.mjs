// El código que se lee aquí es el que corre en la página: recompilado, sale el mismo WebAssembly
// byte a byte.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { b64, carpeta, constante, datos, hay, lanza, lee, ruta, texto } from './comun.mjs';

const clang = hay('clang++', '--version')
  ? lanza('clang++', ['--version']).match(/version (\S+?)[ (\n]/)?.[1]
  : null;
const sinClang = clang?.startsWith('18.1.3')
  ? false
  : `hace falta clang 18.1.3 (${clang ? 'hay ' + clang : 'no está instalado'})`;
const zig = hay('python3', '-c', 'import ziglang')
  ? lanza('python3', ['-m', 'ziglang', 'version']).trim()
  : null;
const sinZig =
  zig === '0.17.1'
    ? false
    : `hace falta «pip install ziglang==0.17.1» (${zig ? 'hay ' + zig : 'no está instalado'})`;

// Copia una carpeta, lanza su compila.sh, o el de una de dentro, y devuelve lo que ha salido
function recompila(dir, salidas, dentro = '', guion = 'compila.sh') {
  const t = path.join(carpeta(), 'f');
  fs.cpSync(ruta(dir), t, { recursive: true, filter: (f) => !/registros|\.bin$|medidas/.test(f) });
  fs.mkdirSync(path.join(t, 'web'), { recursive: true });
  lanza('bash', [guion], { cwd: path.join(t, dentro) });
  return salidas.map((s) => fs.readFileSync(path.join(t, dentro, s)));
}

test('la que anda: cuerpo.wasm sale idéntico', { skip: sinClang }, () => {
  const publicado = b64(
    texto('cuerpo/fuentes/motor.js').match(/MOTOR_CUERPO\s*=\s*["'`]([^"'`]+)/)[1],
  );
  assert.deepEqual(recompila('cuerpo/entrenamiento', ['cuerpo.wasm']), [publicado]);
});

test(
  'la que anda, con cuerpos de cualquier forma: los tres motores salen idénticos, y uno es el de la obra',
  { skip: sinClang },
  () => {
    const motores = ['libre.wasm', 'antes.wasm', 'formula-con-azar.wasm'];
    const salen = recompila('cuerpo/entrenamiento', motores, 'libre');
    motores.forEach((m, i) =>
      assert.ok(salen[i].equals(lee(`cuerpo/entrenamiento/libre/${m}`)), m),
    );
    const publicado = texto('web/cuerpo.js').match(/MOTOR_LIBRE\s*=\s*["'`]([^"'`]+)/)[1];
    assert.ok(salen[0].equals(b64(publicado)), 'el de la obra');
  },
);

test('la que caza: motor.wasm sale idéntico', { skip: sinClang }, () => {
  const publicado = b64(constante('decide/decide-motor.js', 'DECIDE_MOTOR'));
  assert.deepEqual(recompila('decide/entrenamiento', ['web/motor.wasm']), [publicado]);
});

test('la que caza en el mundo grande: webg.wasm sale idéntico', { skip: sinClang }, () => {
  const publicado = b64(constante('web/decide-grande.js', 'DECIDE_GRANDE').wasm);
  const sale = recompila('decide/entrenamiento', ['webg.wasm'], 'grande', 'compilag.sh');
  assert.deepEqual(sale, [publicado]);
});

test(
  'la que escribe: el examen que se lanza desde la página sale idéntico',
  { skip: sinClang },
  () => {
    const t = carpeta();
    for (const d of ['nav', 'examen']) fs.mkdirSync(path.join(t, d));
    for (const f of ['nucleo.h', 'nav/nav.cpp'])
      fs.copyFileSync(ruta('entrenamiento', f), path.join(t, f));
    const orden = texto('entrenamiento/examen/LEEME.md').match(/^clang\+\+ (.*nav\.wasm)$/m)[1];
    lanza('clang++', orden.split(' '), { cwd: path.join(t, 'examen') });
    const publicado = b64(texto('web/escribe-examen.js').match(/MOTOR\s*=\s*["'`]([^"'`]+)/)[1]);
    assert.deepEqual(fs.readFileSync(path.join(t, 'nav/nav.wasm')), publicado);
  },
);

test('la que dibuja: las cuatro versiones del motor salen idénticas', { skip: sinZig }, () => {
  const [sale] = recompila('dibujo/fuente/motor', ['wasm.js']);
  assert.ok(sale.equals(lee('dibujo/fuente/motor/wasm.js')), 'wasm.js distinto');
  assert.equal(
    constante('dibujo/motor.js', 'WASM_DIBUJO'),
    constante('dibujo/fuente/motor/wasm.js', 'WASM_DIBUJO'),
  );
});

test('la obra (web/) lleva los mismos motores, los mismos pesos y los mismos datos que cada pieza', () => {
  // Las escenas no se comparan: las de web/ están adaptadas para cargarse a ratos (web/calma.js)
  for (const f of ['dibujo/motor.js', 'decide/decide-motor.js', 'decide/decide-pesos.js'])
    assert.ok(
      lee(f).equals(lee(`web/${path.basename(f)}`)),
      `${f} no es igual que su copia de web/`,
    );
  const pesos = (f) => texto(f).match(/"q":"([^"]+)"/)[1] + texto(f).match(/"f":"([^"]+)"/)[1];
  assert.ok(
    pesos('dibujo/pesos.js') === pesos('web/pesos.js'),
    'los pesos de la que dibuja no son los de web/',
  );
  const motor = (f) => texto(f).match(/MOTOR_CUERPO\s*=\s*["'`]([^"'`]+)/)[1];
  assert.ok(
    motor('cuerpo/cuerpo.js') === motor('web/cuerpo.js'),
    'el motor de la que anda no es el de web/',
  );
  const plano = (d) => JSON.parse(JSON.stringify(d)); // cada fichero se lee en su propio contexto
  const deSi = (f) => plano(constante(f, 'RED_DIBUJO').info);
  assert.deepEqual(
    deSi('dibujo/pesos.js'),
    deSi('web/pesos.js'),
    'lo que la que dibuja cuenta de sí misma no es lo de web/',
  );
  for (const p of ['cuerpo', 'dibujo', 'decide'])
    assert.deepEqual(
      plano(datos(p, `web/datos-${p}.js`)),
      plano(datos(p)),
      `web/datos-${p}.js no dice lo mismo que ${p}/datos.js`,
    );
});
