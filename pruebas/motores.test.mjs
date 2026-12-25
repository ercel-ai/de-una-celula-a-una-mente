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
function recompila(dir, salidas, { dentro = '', orden = ['compila.sh'] } = {}) {
  const t = path.join(carpeta(), 'f');
  fs.cpSync(ruta(dir), t, { recursive: true, filter: (f) => !/registros|\.bin$|medidas/.test(f) });
  fs.mkdirSync(path.join(t, 'web'), { recursive: true });
  lanza('bash', orden, { cwd: path.join(t, dentro) });
  return salidas.map((s) => fs.readFileSync(path.join(t, dentro, s)));
}

/** El motor de la que anda que lleva un fichero de la página. */
const motorDe = (fichero, cual = 'MOTOR_CUERPO') => {
  const [, detras] = texto(fichero).split(new RegExp(`${cual}\\s*=\\s*`));
  return b64(detras.match(/^["'`]([^"'`]+)/)[1]);
};

test(
  'la que anda: el motor de su escena suelta y el de la obra salen idénticos',
  { skip: sinClang },
  () => {
    const [deAntes] = recompila('cuerpo/entrenamiento', ['cuerpo.wasm']);
    assert.ok(deAntes.equals(lee('cuerpo/entrenamiento/cuerpo.wasm')), 'cuerpo.wasm');
    assert.ok(deAntes.equals(motorDe('cuerpo/fuentes/motor.js')), 'el de la escena suelta');
    // desde la obra 35, el de la obra admite suelos rotos
    const orden = ['compila.sh', 'terreno'];
    const [deAhora] = recompila('cuerpo/entrenamiento', ['cuerpo-terreno.wasm'], { orden });
    assert.ok(deAhora.equals(motorDe('web/cuerpo.js')), 'el de la obra');
  },
);

test(
  'la que anda, con cuerpos de cualquier forma: los cuatro motores salen idénticos, y uno es el de la obra',
  { skip: sinClang },
  () => {
    const motores = ['libre', 'sin-terreno', 'antes', 'formula-con-azar'].map((m) => `${m}.wasm`);
    const salen = recompila('cuerpo/entrenamiento', motores, { dentro: 'libre' });
    motores.forEach((m, i) =>
      assert.ok(salen[i].equals(lee(`cuerpo/entrenamiento/libre/${m}`)), m),
    );
    assert.ok(salen[0].equals(motorDe('web/cuerpo.js', 'MOTOR_LIBRE')), 'el de la obra');
  },
);

test('la que caza: motor.wasm sale idéntico', { skip: sinClang }, () => {
  const publicado = b64(constante('decide/decide-motor.js', 'DECIDE_MOTOR'));
  assert.deepEqual(recompila('decide/entrenamiento', ['web/motor.wasm']), [publicado]);
});

test('la que caza en el mundo grande: webg.wasm sale idéntico', { skip: sinClang }, () => {
  const publicado = b64(constante('web/decide-grande.js', 'DECIDE_GRANDE').wasm);
  const orden = ['compilag.sh'];
  const sale = recompila('decide/entrenamiento', ['webg.wasm'], { dentro: 'grande', orden });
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
  // La escena suelta de la que anda se quedó con el motor de antes del suelo roto y la obra lleva
  // el de ahora. Los dos salen de las mismas fuentes: es la primera prueba
  assert.ok(
    motorDe('cuerpo/cuerpo.js').equals(motorDe('cuerpo/fuentes/motor.js')),
    'el motor de cuerpo/cuerpo.js no es el de cuerpo/fuentes/motor.js',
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
