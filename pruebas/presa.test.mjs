// La presa que solo practica escaparse, en el mundo grande de la que caza:
// decide/entrenamiento/grande/presa/.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { test } from 'node:test';
import vm from 'node:vm';
import { avx512, carpeta, compila, GRANDE, lanza, lee, ruta, texto } from './comun.mjs';

const GRANDES = 'decide/entrenamiento/grande';
const DIR = `${GRANDES}/presa`;
const SEMILLAS = [424301, 424302, 424303];
const plano = (x) => JSON.parse(JSON.stringify(x)); // la página se lee en otro contexto
// Sin AVX-512 salen las mismas partidas, pero tardan varias veces más
const skip = avx512 ? false : 'sin AVX-512 tarda demasiado';

// ---------- el examen, salida a salida ----------
const RED = ['g:final-pagina.bin:1200', GRANDE.red];
const REGLA = [GRANDE.regla];
const PRESAS = {
  siempre: ['g:r/qg.bin:400'],
  N: ['g:presa-red.bin:400'], // practicó contra la red
  R: ['g:presa-regla.bin:400'], // y contra la regla
};
/** Los turnos de cada salida, por el orden del examen; 0, se escapa. */
const columna = (() => {
  const filas = SEMILLAS.flatMap((s) =>
    [
      `${GRANDES}/medidas/x-${s}.csv`,
      `${GRANDES}/medidas/x-afinada-${s}.csv`,
      `${DIR}/medidas/p-${s}.csv`,
    ].flatMap((f) => texto(f).trim().split('\n').slice(1)),
  ).map((l) => l.split(','));
  return (cazadoras, presa) => {
    const suyas = filas.filter((f) => cazadoras.includes(f[4]) && PRESAS[presa].includes(f[5]));
    const orden = ([semilla, mundo, , partida]) => (+semilla * 100 + +mundo) * 10 + +partida;
    return suyas.sort((a, b) => orden(a) - orden(b)).map((f) => +f[6]);
  };
})();
const examen = Object.fromEntries(
  Object.entries({ red: RED, regla: REGLA }).map(([quien, nombres]) => [
    quien,
    Object.fromEntries(Object.keys(PRESAS).map((p) => [p, columna(nombres, p)])),
  ]),
);
const cazadas = (turnos, limite = 600) => turnos.filter((t) => t > 0 && t <= limite).length;

/** La prueba de los signos: p de dos colas de que ganar «a» veces y perder «b» sea azar. */
function signos(a, b) {
  let combinaciones = 1;
  let cola = 0;
  for (let k = 0; k <= Math.min(a, b); k++) {
    cola += combinaciones;
    combinaciones = (combinaciones * (a + b - k)) / (k + 1);
  }
  return Math.min(1, (2 * cola) / 2 ** (a + b));
}
/** En cuántos grupos de salidas caza más una y en cuántos la otra. «grupo»: de qué grupo es la salida i. */
function gana(una, otra, grupo) {
  const ventaja = {};
  una.forEach((t, i) => {
    ventaja[grupo(i)] = (ventaja[grupo(i)] ?? 0) + (t > 0) - (otra[i] > 0);
  });
  const v = Object.values(ventaja);
  return [v.filter((x) => x > 0).length, v.filter((x) => x < 0).length];
}
const mundo = (i) => Math.floor(i / 4); // cada uno de los 60 mundos lleva cuatro salidas
const sorteo = (i) => mundo(i) % 20; // y los sorteos se repiten en las tres semillas
/** Una p como la escribe el LEEME: dos cifras que cuenten, con coma. */
const escrita = (p) =>
  p < 1e-6 ? '< 0,000001' : String(Number(p.toPrecision(2))).replace('.', ',');
const lista = (n) => `${n.slice(0, -1).join(', ')} y ${n.at(-1)}`;
/** De un CSV, cuántas caza cada pareja de cazadoras y presa, por el nombre de la presa. */
const porPresa = (...ficheros) => {
  const caza = {};
  for (const f of ficheros)
    for (const l of texto(`${DIR}/${f}`).trim().split('\n').slice(1)) {
      const [, , , , , presa, turnos] = l.split(',');
      caza[presa] = (caza[presa] ?? 0) + (+turnos > 0);
    }
  return caza;
};

// ---------- lo que lleva la página ----------
const pagina = (() => {
  const w = { DATOS: { decide: {} } };
  w.window = w;
  for (const f of ['datos-presa', 'datos-presa-partidas'])
    vm.runInNewContext(texto(`web/${f}.js`), w);
  return plano(w.DATOS.decide);
})();
const SUYA = { red: 'N', regla: 'R' }; // la presa que estudió a cada una
const [ANCHO, ALTO, CAZADORAS] = [30, 18, 6];
/** Deshace una partida con el código de la propia pantalla: las siete casillas en cada momento. */
const deshace = (() => {
  const fuente = texto('web/escenas.js');
  const desde = fuente.indexOf("LT = 'ABC");
  const hasta = fuente.indexOf('trae = () =>', desde);
  assert.ok(desde > 0 && hasta > desde, 'escenas.js ya no lee las partidas donde las leía');
  const trozo = fuente.slice(desde, hasta).trim().replace(/,$/, '');
  return new Function('w', 'h', 'K', `const ${trozo}; return lee;`)(ANCHO, ALTO, CAZADORAS);
})();
/** Las casillas de un mundo, de su número en hexadecimal: 1, suelo; 0, hueco. */
const casillas = (hexadecimal) =>
  [...hexadecimal]
    .map((x) => parseInt(x, 16).toString(2).padStart(4, '0'))
    .join('')
    .slice(0, ANCHO * ALTO);

test('presa: las tablas de su LEEME salen de las partidas', () => {
  const leeme = texto(`${DIR}/LEEME.md`);
  const pone = (...celdas) => {
    const fila = `| ${celdas.join(' | ')} |`;
    assert.ok(leeme.includes(fila), `falta en el LEEME: ${fila}`);
  };
  for (const presas of Object.values(examen))
    for (const turnos of Object.values(presas)) assert.equal(turnos.length, 240);
  for (const [quien, nombre] of [
    ['red', 'La red'],
    ['regla', 'La regla'],
  ]) {
    pone(nombre, ...Object.values(examen[quien]).map((t) => cazadas(t)));
    pone(`${nombre}, en un minuto`, ...Object.values(examen[quien]).map((t) => cazadas(t, 300)));
  }
  const como = { red: 'la red', regla: 'la regla', siempre: 'la de siempre' };
  for (const [a, b] of [
    ['red siempre', 'red N'],
    ['regla siempre', 'regla R'],
    ['red N', 'regla R'],
    ['red siempre', 'red R'],
    ['regla siempre', 'regla N'],
    ['red N', 'regla N'],
    ['regla N', 'regla R'],
    ['red R', 'regla R'],
  ].map((par) => par.map((x) => x.split(' ')))) {
    const [unas, otras] = [a, b].map(([quien, presa]) => examen[quien][presa]);
    const solo = gana(unas, otras, (i) => i);
    const p = [(i) => i, mundo, sorteo].map((g) => escrita(signos(...gana(unas, otras, g))));
    pone(
      ...[a, b].map(([quien, presa]) => `${como[quien]}, a ${como[presa] ?? presa}`),
      ...solo,
      ...p,
    );
  }
});

test('presa: cómo imagina, la curva y cuánto practicó salen de sus medidas', () => {
  const leeme = texto(`${DIR}/LEEME.md`);
  const dice = (frase) => assert.ok(leeme.includes(frase), `falta en el LEEME: ${frase}`);
  // cada presa imagina como más se escapó de las suyas
  const [red, regla] = ['red', 'regla'].map((k) => porPresa(`medidas/elige-${k}.csv`));
  const cuantas = (caza, k) => ['g', 'p'].map((como) => caza[`${como}:presa-${k}.bin:400`]);
  const [n, r] = [cuantas(red, 'red'), cuantas(regla, 'regla')];
  dice(`con \`g:\` la red caza a N en ${n[0]} de 64 y con \`p:\` en ${n[1]}`);
  dice(`la regla, a R, en ${r[0]} y en ${r[1]}`);
  const elegidas = [n, r].map(
    ([g, p], i) => `${g < p ? 'g' : 'p'}:presa-${['red', 'regla'][i]}.bin:400`,
  );
  assert.equal(texto(`${DIR}/pesos/elegidas.txt`).trim(), elegidas.join(' '));
  assert.deepEqual(elegidas, [PRESAS.N[0], PRESAS.R[0]]);

  const curva = (k) =>
    Object.values(porPresa(`medidas/practica-${k}-775002.csv`, `medidas/practica-${k}-775003.csv`));
  dice(`la red caza ${lista(curva('red'))}; la regla, ${lista(curva('regla'))}`);

  const final = (f) => {
    const linea = texto(`${DIR}/registros/${f}.log`).trim().split('\n').at(-1);
    return linea
      .match(/^([\d.]+)m .* part (\d+) jug (\d+)k/)
      .slice(1)
      .map(Number);
  };
  const [[minutosN, partidasN, jugadasN], [minutosR, partidasR, jugadasR]] = ['N', 'R'].map(final);
  assert.deepEqual(
    [jugadasN, jugadasR].map((x) => Math.round(x / 100)),
    [30, 30],
  );
  dice(`unas ${Math.round(partidasN / 1000)}.000 partidas contra la red`);
  dice(`unas ${Math.round(partidasR / 1000)}.000 contra la regla`);
  dice(`la presa N, ${String(minutosN).replace('.', ',')} minutos`);
  dice(`la presa R, ${String(minutosR).replace('.', ',')} minutos`);
});

test('presa: cuentapresa.py cuenta lo que está guardado', () => {
  const medidas = SEMILLAS.map((s) => `medidas/p-${s}.csv`);
  const deSiempre = ['x', 'x-afinada'].flatMap((x) =>
    SEMILLAS.map((s) => `../medidas/${x}-${s}.csv`),
  );
  const cuenta = (...a) =>
    lanza('python3', ['-B', 'cuentapresa.py', ...a, ...medidas, ...deSiempre], { cwd: ruta(DIR) });
  assert.equal(cuenta(), texto(`${DIR}/registros/cuenta.txt`));
  assert.equal(cuenta('--sorteos'), texto(`${DIR}/registros/cuenta-sorteos.txt`));
});

test('presa: las 480 salidas de después, contadas otra vez', () => {
  const otras = fs.readdirSync(ruta(DIR, 'medidas/otras-salidas')).sort();
  assert.equal(otras.length, 14);
  const cuenta = lanza(
    'python3',
    ['-B', 'cuentapresa.py', ...otras.map((f) => `medidas/otras-salidas/${f}`)],
    { cwd: ruta(DIR) },
  );
  assert.equal(cuenta, texto(`${DIR}/registros/cuenta-otras-salidas.txt`));
  const leeme = texto(`${DIR}/LEEME.md`);
  const pone = (...celdas) => {
    const fila = `| ${celdas.join(' | ')} |`;
    assert.ok(leeme.includes(fila), `falta en el LEEME: ${fila}`);
  };
  const cazadas = Object.fromEntries(
    [...cuenta.matchAll(/^(\w+) +contra (\w+) +(\d+) de (\d+);/gm)].map(([, q, p, n, de]) => {
      assert.equal(+de, q === 'red' && p === 'R' ? 160 : 480);
      return [`${q} ${p}`, +n];
    }),
  );
  for (const [quien, nombre] of [
    ['red', 'La red'],
    ['regla', 'La regla'],
  ])
    pone(nombre, ...['siempre', 'N', 'R'].map((p) => cazadas[`${quien} ${p}`]));
  const como = { red: 'la red', regla: 'la regla', siempre: 'la de siempre' };
  for (const par of [
    ['red/siempre', 'red/N'],
    ['regla/siempre', 'regla/R'],
    ['red/N', 'regla/R'],
    ['red/N', 'regla/N'],
  ]) {
    const linea = cuenta.split('\n').find((l) => l.startsWith(`${par.join(' frente a ')}, 480 `));
    const [, una, otra, p, porMundos] = linea.match(
      /primera (\d+), solo la segunda (\d+), p ([\d.e-]+).*, p ([\d.e-]+)$/,
    );
    const nombres = par.map((x) => {
      const [quien, presa] = x.split('/');
      return `${como[quien]}, a ${como[presa] ?? presa}`;
    });
    const enTexto = (x) =>
      +x < 1e-6 ? '< 0,000001' : Number(x).toFixed(12).replace(/0+$/, '').replace('.', ',');
    pone(...nombres, una, otra, enTexto(p), enTexto(porMundos));
  }
});

test('presa: las examinadas son las entrenadas, redondeadas como las lleva la página', () => {
  const aqui = carpeta();
  for (const cual of ['red', 'regla']) {
    const sale = path.join(aqui, `${cual}.bin`);
    lanza('python3', ['-B', 'cuantiza.py', `presa/pesos/presa-${cual}-sin-redondear.bin`, sale], {
      cwd: ruta(GRANDES),
    });
    assert.ok(fs.readFileSync(sale).equals(lee(`${DIR}/pesos/presa-${cual}.bin`)), cual);
  }
});

test('presa: los datos de su pantalla salen de las partidas', () => {
  const { presa } = pagina;
  assert.equal(presa.de, 240);
  for (const [quien, suya] of Object.entries(SUYA)) {
    assert.deepEqual(presa[quien].siempre, examen[quien].siempre);
    assert.deepEqual(presa[quien].suya, examen[quien][suya]);
  }
  const { tabla, ...textos } = JSON.parse(texto(`${DIR}/pantalla/textos.json`));
  const cuentas = [600, 300].flatMap((limite) =>
    ['red', 'regla'].map((q) => Object.values(examen[q]).map((t) => String(cazadas(t, limite)))),
  );
  assert.deepEqual(
    presa.tabla,
    tabla.map((nombre, i) => [nombre, ...cuentas[i]]),
  );
  for (const [nombre, valor] of Object.entries(textos)) assert.deepEqual(presa[nombre], valor);
});

test('presa: las 960 partidas de la página duran lo que dice el examen y las gana quien dice', () => {
  const { presaPartidas: enteras } = pagina;
  assert.equal(enteras.mundos.length, 60);
  let cuantas = 0;
  for (let i = 0; i < 240; i++) {
    const suelo = casillas(enteras.mundos[i >> 2]);
    const salidas = new Set();
    for (const [quien, suya] of Object.entries(SUYA))
      for (const [cual, presa] of [
        ['siempre', 'siempre'],
        ['suya', suya],
      ]) {
        const donde = `${quien}, ${presa}, salida ${i}`;
        const momentos = deshace(enteras[quien][cual][i]);
        salidas.add(momentos[0].join());
        // nadie pisa un hueco ni se mueve más de una casilla
        momentos.forEach((momento, k) => {
          assert.ok(
            momento.every((casilla) => suelo[casilla] === '1'),
            donde,
          );
          if (k)
            momento.forEach((casilla, quienes) => {
              const antes = momentos[k - 1][quienes];
              assert.ok(Math.abs((casilla % ANCHO) - (antes % ANCHO)) <= 1, donde);
            });
        });
        // la presa mueve en tres de cada cuatro momentos; con ella encima, se acaba
        const turnos = momentos.filter((_, k) => k > 0 && k % 4 !== 2).length;
        const encima = momentos.map((m) => m.slice(0, CAZADORAS).includes(m[CAZADORAS]));
        const guardado = examen[quien][presa][i];
        assert.equal(turnos, guardado || 600, donde);
        assert.equal(encima.indexOf(true), guardado ? momentos.length - 1 : -1, donde);
        cuantas++;
      }
    assert.equal(salidas.size, 1, `las cuatro partidas de la salida ${i} no empiezan igual`);
  }
  assert.equal(cuantas, 960);
});

test('presa: la primera partida del examen, otra vez, es la misma', { skip }, () => {
  const aqui = carpeta();
  lanza('bash', [ruta(DIR, 'examen.sh'), aqui], {
    env: { ...process.env, SEMILLAS: '424301', MUNDOS: '1', PARTIDAS: '1' },
  });
  // los turnos, en los CSV: las dos presas nuevas y la de siempre, que antes se llamaba de otro
  // modo
  const filas = (f) => fs.readFileSync(path.join(aqui, f), 'utf8').trim().split('\n').slice(1);
  const [nuevas, deSiempre] = ['p', 'siempre'].map((f) => filas(`${f}-424301.csv`));
  assert.deepEqual([nuevas.length, deSiempre.length], [4, 2]);
  const guardadas = ['medidas/p', '../medidas/x', '../medidas/x-afinada'].flatMap((f) =>
    texto(`${DIR}/${f}-424301.csv`).split('\n'),
  );
  for (const f of [...nuevas, ...deSiempre]) {
    const sinTraza = f.split(',').slice(0, 7).join().replaceAll('final-pagina.bin', 'r/qg.bin');
    assert.ok(
      guardadas.some((g) => g.replaceAll('final-pagina.bin', 'r/qg.bin') === sinTraza),
      sinTraza,
    );
  }
  // y casilla a casilla, en la página
  lanza('python3', ['-B', ruta(DIR, 'pantalla/datospresa.py'), aqui, aqui]);
  const w = { DATOS: { decide: {} } };
  w.window = w;
  vm.runInNewContext(fs.readFileSync(path.join(aqui, 'datos-presa-partidas.js'), 'utf8'), w);
  const { mundos, ...otraVez } = plano(w.DATOS.decide.presaPartidas);
  assert.equal(mundos[0], pagina.presaPartidas.mundos[0]);
  for (const [quien, partidas] of Object.entries(otraVez))
    for (const [cual, [partida]] of Object.entries(partidas))
      assert.equal(partida, pagina.presaPartidas[quien][cual][0], `${quien}, ${cual}`);
  const casillaACasilla = nuevas.find((f) => f.includes('presa-red') && f.includes(':1200'));
  assert.equal(
    deshace(pagina.presaPartidas.red.suya[0])
      .map((m) => m.join('.'))
      .join(' '),
    casillaACasilla.split(',')[7].trim(),
  );
});

test('presa: la regla rápida cuenta y juega como la de siempre', () => {
  const p = compila(DIR, 'comprueba.cpp', ['-std=c++20']);
  const dice = lanza(p, ['3']); // sale con error si algo es distinto
  assert.match(dice, /cuentas: 60000, distintas 0;/);
  assert.match(dice, /jugadas: 36, distintas 0;/);
});

test('presa: los programas con los que se entrenó se pueden compilar', () => {
  for (const f of ['entrena-presa.cpp', 'registros/primera/entrenapresa-primera.cpp'])
    lanza('g++', ['-march=native', '-fopenmp', '-std=c++20', '-fsyntax-only', '-I..', f], {
      cwd: ruta(DIR),
    });
});
