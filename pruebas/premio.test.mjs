// Las cifras de las dos prácticas con premio de «La que dibuja», contadas otra vez desde los
// registros de cada tanda y las valoraciones guardadas: la de la tercera red
// (dibujo/registros/premio/) y la de la cuarta, que cobra también por no repetirse
// (dibujo/registros/variedad/). Tienen que ser las que dicen los LEEME de dibujo/fuente/premio y
// dibujo/fuente/variedad, con sus tablas, y los de sus registros: los minutos de cada tanda y de
// quién es cada dibujo valorado. Y la cuenta que va de los premios al mérito, hecha aquí aparte y
// comparada con la del entrenador.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, test } from 'node:test';
import zlib from 'node:zlib';
import { avx512, carpeta, constante, datos, hay, lanza, lee, ruta, texto } from './comun.mjs';

const REGISTROS = 'dibujo/registros';
const PROGRAMAS = texto('dibujo/fuente/premio/LEEME.md');
const LEEME = texto(`${REGISTROS}/premio/LEEME.md`);
const DE_VARIEDAD = texto('dibujo/fuente/variedad/LEEME.md');
const FINALES = 16; // de cada comienzo

const conPuntos = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '.');
const conComa = (n, decimales) => n.toFixed(decimales).replace('.', ',');
const suma = (lista) => lista.reduce((a, b) => a + b, 0);
const numeros = (t, expresion) => [...t.matchAll(expresion)].map((m) => +m[1]);
const abre = (f) => JSON.parse(zlib.gunzipSync(lee(`${REGISTROS}/${f}`)));

/** Los minutos: los que escribe al acabar o, si se paró antes, los de la última línea. */
const minutos = (t) =>
  numeros(t, /fichas en ([\d.]+) s/g)[0] / 60 || numeros(t, /^([\d.]+)m paso/gm).at(-1);

/** Lo que hizo una tanda. Los comienzos de cada vuelta no salen en el registro: son los de su orden. */
function tanda(fichero, practica = 'premio') {
  const t = texto(`${REGISTROS}/${practica}/entrenamiento/${fichero}.log`);
  const pasos = numeros(t, /^vuelta \d+ paso (\d+)/gm); // en qué paso se hizo cada vuelta
  const dePersonas = numeros(t, /de la persona: (\d+) finales/g); // uno por vuelta, si los hay
  const cuenta = (vueltas) => {
    const comienzos = vueltas * (fichero.includes('solo-bicis') ? 500 : 4000);
    return { comienzos, finales: comienzos * FINALES - suma(dePersonas.slice(0, vueltas)) };
  };
  // si después de la última vuelta el programa acabó sin dar un paso más, no enseñó nada
  const enBalde = numeros(t, /^FIN .* (\d+) \d+$/gm)[0] === pasos.at(-1);
  const extremos = (que) => {
    const todas = numeros(t, new RegExp(`^vuelta .* ${que} ([\\d.]+)`, 'gm'));
    return `${conComa(todas[0], 3)} a ${conComa(todas.at(-1), 3)}`;
  };
  return {
    minutos: minutos(t),
    ...cuenta(pasos.length),
    enBalde,
    deVerdad: cuenta(pasos.length - enBalde),
    dePersonas: numeros(t, /^FIN .* (\d+)$/gm)[0], // dibujos de personas que ha visto
    nota: extremos('nota'),
    foto: extremos('foto'),
    distintos: extremos('distintos'),
  };
}

const TIRADAS = ['11-premio-1', '13-premio-3', '15-premio-5', '18-premio-6'];
const EN_LA_OBRA = [
  '12-premio-2',
  '14-premio-4',
  '20-solo-bicis-1',
  '22-solo-bicis-2',
  '23-premio-7',
];
const DE_VARIAR_TIRADA = '24-variedad-1';
const DE_VARIAR = ['25-variedad-2', '26-variedad-3', '27-variedad-4'];
const horas = (m) => `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`;

/** Los minutos de la segunda red: 80 desde cero y las dos prácticas de la noche. */
const deLaSegunda = () =>
  80 +
  suma(
    ['6-practica-1', '8-practica-2'].map((f) =>
      minutos(texto(`${REGISTROS}/noche/entrenamiento/${f}.log`)),
    ),
  );

test('la práctica con premio: cada tanda de la tabla sale de su registro', () => {
  const columnas =
    '| tanda | desde | minutos | comienzos | finales suyos | nota | foto | qué pasó |';
  assert.ok(PROGRAMAS.includes(`\n${columnas}\n`));
  for (const fichero of [...TIRADAS, ...EN_LA_OBRA]) {
    const nombre = fichero.slice(3);
    const { minutos, comienzos, finales, nota, foto } = tanda(fichero);
    const fila = [conComa(minutos, 1), conPuntos(comienzos), conPuntos(finales), nota, foto];
    const escrita = PROGRAMAS.match(
      new RegExp(`^\\| ${nombre} \\|[^|]*\\| (.*) \\|[^|]*\\|$`, 'm'),
    );
    assert.equal(escrita[1], fila.join(' | '), nombre);
    // y los minutos, también en la tabla de los registros
    const [, dura] = LEEME.match(
      new RegExp(`^\\| \`${fichero}\\.log\` \\|[^|]*\\| ([^|]*) \\|`, 'm'),
    );
    assert.equal(dura, conComa(minutos, 1), fichero);
  }
});

test('la práctica con premio: minutos, comienzos y finales de la tercera red', () => {
  const [obra, tiradas] = [EN_LA_OBRA, TIRADAS].map((cuales) => cuales.map((f) => tanda(f)));
  const total = (tandas, que) => suma(tandas.map((x) => x[que]));
  const cuanto = total(obra, 'minutos');
  assert.equal(conComa(cuanto, 1), '148,8');
  assert.equal(total(obra, 'comienzos'), 192500);
  assert.equal(total(obra, 'finales'), 3034761);
  assert.equal(conComa(cuanto + total(tiradas, 'minutos'), 1), '187,5');

  // de cuatro de las cinco sobró la última vuelta
  assert.equal(obra.filter((x) => x.enBalde).length, 4);
  const [comienzos, finales] = ['comienzos', 'finales'].map((que) =>
    conPuntos(suma(obra.map((x) => x.deVerdad[que]))),
  );
  assert.deepEqual([comienzos, finales], ['180.000', '2.837.762']);
  for (const trozo of [
    'En cuatro de ellas la última vuelta',
    `practicó de verdad con ${comienzos} comienzos y ${finales} finales`,
  ])
    assert.ok(PROGRAMAS.includes(trozo), trozo);

  assert.equal(horas(deLaSegunda()), '3 h 27 min');
  assert.equal(horas(deLaSegunda() + cuanto), '5 h 56 min');
  for (const cifra of ['148,8', '192.500', '3.034.761', '187,5', '3 h 27 min', '5 h 56 min'])
    assert.ok(PROGRAMAS.includes(cifra), cifra);
});

test('la práctica por no repetirse: cada tanda de la tabla sale de su registro', () => {
  const columnas =
    '| tanda | desde | minutos | comienzos | finales suyos | nota | foto | distintos | qué pasó |';
  assert.ok(DE_VARIEDAD.includes(`\n${columnas}\n`));
  const registros = texto(`${REGISTROS}/variedad/LEEME.md`);
  for (const fichero of [DE_VARIAR_TIRADA, ...DE_VARIAR]) {
    const nombre = fichero.slice(3);
    const x = tanda(fichero, 'variedad');
    const cifras = [conComa(x.minutos, 1), conPuntos(x.comienzos), conPuntos(x.finales)];
    const fila = [...cifras, x.nota, x.foto, x.distintos].join(' | ');
    const escrita = DE_VARIEDAD.match(
      new RegExp(`^\\| ${nombre} \\|[^|]*\\| (.*) \\|[^|]*\\|$`, 'm'),
    );
    assert.equal(escrita[1], fila, nombre);
    const [, dura] = registros.match(
      new RegExp(`^\\| \`${fichero}\\.log\` \\|[^|]*\\| ([^|]*) \\|`, 'm'),
    );
    assert.equal(dura, conComa(x.minutos, 1), fichero);
  }
});

test('la práctica por no repetirse: cuánto ha practicado y cuánto ha visto la red de ahora', () => {
  const nuevas = DE_VARIAR.map((f) => tanda(f, 'variedad'));
  const total = (que) => suma(nuevas.map((x) => x[que]));
  assert.ok(nuevas.every((x) => !x.enBalde)); // de la última vuelta aprendió algo, aunque no todo
  assert.equal(tanda(DE_VARIAR_TIRADA, 'variedad').enBalde, true);
  assert.equal(conComa(total('minutos'), 0), '119');
  assert.deepEqual(['comienzos', 'finales', 'dePersonas'].map(total), [132000, 2024892, 1070200]);

  const antes = EN_LA_OBRA.map((f) => tanda(f));
  const horasEnTotal = horas(deLaSegunda() + suma(antes.map((x) => x.minutos)) + total('minutos'));
  assert.equal(horasEnTotal, '7 h 55 min');
  for (const cifra of ['119 minutos', '132.000', '2.024.892', '1.070.200', horasEnTotal])
    assert.ok(DE_VARIEDAD.includes(cifra), cifra);
});

test('la que dibuja: los dibujos que ha visto cada red salen de sus registros', () => {
  const noche = (f) => texto(`${REGISTROS}/noche/entrenamiento/${f}.log`);
  // la primera parte de la segunda red se cortó y siguió desde lo guardado en el minuto 80
  const hastaElCorte = [...noche('4-red-mayor').matchAll(/^([\d.]+)m paso \d+ dib (\d+)k/gm)]
    .filter(([, minuto]) => minuto <= 80.2)
    .at(-1)[2];
  const practicas = ['6-practica-1', '8-practica-2'].map((f) =>
    numeros(noche(f), /^FIN .* (\d+)$/gm).at(-1),
  );
  // qué parte de los de cada práctica son suyos: se estimó al hacer la página
  const partes = numeros(
    texto('dibujo/fuente/datos/respaldo/tren.py'),
    /"n[23]\.log", ([\d.]+)\)/g,
  );
  assert.equal(partes.length, 2);
  const imitados = suma(practicas.map((dibujos, i) => dibujos * partes[i]));
  const segunda = { personas: hastaElCorte * 1000 + suma(practicas) - imitados, suyos: imitados };

  const conPremio = EN_LA_OBRA.map((f) => tanda(f));
  const tercera = {
    personas: segunda.personas + suma(conPremio.map((x) => x.dePersonas)),
    suyos: segunda.suyos + suma(conPremio.map((x) => x.deVerdad.finales)),
  };
  const porVariar = DE_VARIAR.map((f) => tanda(f, 'variedad'));
  const cuarta = {
    personas: tercera.personas + suma(porVariar.map((x) => x.dePersonas)),
    suyos: tercera.suyos + suma(porVariar.map((x) => x.deVerdad.finales)),
  };
  // lo que cuenta de sí misma cada red en su fichero de pesos. No sale clavado por la segunda: allí
  // sus dibujos van en miles, y lo guardado en el corte es de unos segundos antes que su línea del
  // registro, unos 10.000 dibujos
  for (const [red, fichero] of [
    [tercera, `${REGISTROS}/tercera-red/pesos.js`],
    [cuarta, 'dibujo/pesos.js'],
  ]) {
    const { vistos, suyos } = constante(fichero, 'RED_DIBUJO').info;
    assert.ok(Math.abs(red.suyos - suyos) <= 500, `${fichero}: ${red.suyos} y ${suyos}`);
    assert.ok(Math.abs(red.personas + red.suyos - vistos) <= 15000, `${fichero}: ${vistos}`);
  }
  // y lo que dicen la página y los documentos
  const millones = (n) => conComa(n / 1e6, 1);
  const { dibujos, suyos } = datos('dibujo').coste;
  assert.deepEqual(
    [dibujos, suyos].map(millones),
    [cuarta.personas + cuarta.suyos, cuarta.suyos].map(millones),
  );
  const documento = texto('dibujo/LEEME.md');
  for (const trozo of [
    `vio ${millones(cuarta.personas)} millones de dibujos de personas`,
    `practicó ${millones(cuarta.suyos)} millones de veces con los suyos`,
  ])
    assert.ok(documento.includes(trozo), trozo);
  assert.ok(texto('dibujo/FICHA.md').includes(`vio ${millones(cuarta.personas)} millones`));
});

test('la práctica por no repetirse: la tabla de desarrollo sale de desarrollo.json', () => {
  const { redes } = JSON.parse(texto(`${REGISTROS}/variedad/desarrollo.json`));
  const nombres = {
    'la de antes': 'la segunda',
    'la de ahora': 'la tercera',
    'la de ahora a temperatura 1': 'la tercera, a temperatura 1',
  };
  for (const [red, x] of Object.entries(redes)) {
    const cifras = [x.variedad, x.juez_de_practicar, x.nota].map((n) => conComa(n, 3));
    const fila = [nombres[red] ?? red, ...cifras, conComa(x.bicicleta_variedad, 2)];
    assert.ok(DE_VARIEDAD.includes(`\n| ${fila.join(' | ')} |\n`), red);
  }
});

test('la práctica con premio: las valoraciones guardadas', () => {
  const tandas = ['lab5', 'lab-b1', 'lab-b2'].map((f) => abre(`premio/valoraciones/${f}.json.gz`));
  const cuantas = tandas.map((dibujos) => dibujos.length);
  assert.deepEqual(cuantas, [4672, 512, 512]);
  assert.ok(tandas.flat().every((dibujo) => dibujo.v === 2)); // dos revisores cada uno
  assert.ok(
    tandas
      .slice(1)
      .flat()
      .every((dibujo) => dibujo.c === 11),
  ); // solo bicicletas

  const antes = abre('noche/valoraciones.json.gz').length;
  for (const n of [suma(cuantas), antes, suma(cuantas) + antes].map(conPuntos))
    assert.ok(LEEME.includes(n), n);
  assert.equal(suma(cuantas) + antes, 45248);

  // y la tabla: de quién es cada dibujo
  const [quinta, primera, segunda] = tandas;
  const son = (dibujos, ...quienes) =>
    conPuntos(dibujos.filter((x) => quienes.includes(x.q)).length);
  const [cosas, bicicletas] = [
    new Set(quinta.map((x) => x.c)).size,
    quinta.filter((x) => x.c === 11),
  ];
  for (const fila of [
    `| \`lab5.json.gz\` | ${conPuntos(quinta.length)}, de ${cosas} cosas; ${bicicletas.length} son bicicletas | ${son(quinta, 'g4')} de premio-4, ${son(quinta, 'g2')} de premio-2, ${son(quinta, 'n3')} de la segunda red y ${son(quinta, 'persona')} de personas |`,
    `| \`lab-b1.json.gz\` | ${primera.length} bicicletas | ${son(primera, 'g6', 'g6c')} de premio-6, ${son(primera, 'g4c')} de premio-4, ${son(primera, 'n3')} de la segunda red y ${son(primera, 'persona')} de personas |`,
    `| \`lab-b2.json.gz\` | ${segunda.length} bicicletas | ${son(segunda, 'b1', 'b1c')} de solo-bicis-1, ${son(segunda, 'g4c')} de premio-4 y ${son(segunda, 'persona')} de personas |`,
  ])
    assert.ok(LEEME.includes(fila), `falta: ${fila}`);

  const hojas = texto(`${REGISTROS}/premio/encargo/valora-dibujos-5.js`).match(/\bN ?= ?(\d+)/)[1];
  assert.equal(hojas * 64, cuantas[0]);
});

/** El premio de un final, como lo dice el LEEME. */
const premio = ([nota, reconoce, foto]) =>
  (nota - 1.319) / 0.721 + 0.5 * Math.log(reconoce + 0.05) + 0.5 * Math.log(foto + 0.05);

/** El mérito de cada final de un comienzo. Si `dePersona`, el último es el de quien lo empezó. */
function meritos(finales, dePersona, premios = finales.map(premio)) {
  const suyos = dePersona ? finales.slice(0, -1) : finales;
  const acabados = suyos.flatMap((final, i) => (final[3] ? [premios[i]] : []));
  // si no acabó ninguno, todos se llevan lo mismo
  const sinAcabar = (acabados.length ? Math.min(...acabados) : 0) - 1;
  const cobran = suyos.map((final, i) => (final[3] ? premios[i] : sinAcabar));
  const media = suma(cobran) / cobran.length;
  const desviacion = Math.sqrt(suma(cobran.map((x) => (x - media) ** 2)) / cobran.length);
  const merito = (x, desde) => Math.min(2.5, Math.max(desde, (x - media) / (desviacion + 0.25)));
  const salen = cobran.map((x) => merito(x, -2.5));
  if (dePersona) salen.push(finales.at(-1)[3] ? merito(premios.at(-1), 0) : 0);
  return { salen, media, desviacion };
}

/** Los premios de un comienzo cuando también se cobra por variar. `rasgos`: 16 x 16 distancias. */
function premiosPorVariar(finales, dePersona, rasgos, { a, b, bicis }) {
  const deLaRed = dePersona ? FINALES - 1 : FINALES;
  const fotos = finales.map((final) => final[7]);
  // el entrenador suma uno a la norma, para no dividir por cero
  const normas = fotos.map((foto) => Math.sqrt(suma(foto.map((x) => x * x))) + 1);
  const enLaFoto = (i, j) =>
    1 - suma(fotos[i].map((x, k) => x * fotos[j][k])) / (normas[i] * normas[j]);
  return finales.map((final, i) => {
    const otros = [...Array(deLaRed).keys()].filter((j) => j !== i);
    const media = (distancia) => suma(otros.map((j) => distancia(i, j))) / otros.length;
    const varia = a * media(enLaFoto) + b * media((i, j) => rasgos[i * FINALES + j]);
    const [calidad, variedad] = final[6] === 11 ? bicis : [1, 1];
    return calidad * premio(final) + variedad * varia * final[2];
  });
}

const sinCompilador = !(avx512 && hay('g++', '--version')) && 'hacen falta AVX-512 y g++';

/** Compila merito-dibuja.cpp una vez. */
let compilado;
function inventaMeritos(...opciones) {
  if (!compilado) {
    compilado = path.join(carpeta(), 'merito');
    // imita las instrucciones AMX si el procesador no las tiene
    lanza(ruta('dibujo/fuente/entrenador/compila.sh'), [
      ...[compilado, '256', '6'],
      ruta('pruebas/merito-dibuja.cpp'),
    ]);
  }
  const salida = lanza(compilado, opciones);
  return {
    comienzos: [...salida.matchAll(/^\[.*$/gm)].map(([linea]) => JSON.parse(linea)),
    registro: salida.split('\n').filter((linea) => linea && !linea.startsWith('[')),
  };
}
after(() => compilado && fs.rmSync(path.dirname(compilado), { recursive: true }));

test(
  'la práctica con premio: el mérito de cada final es el que dice el LEEME',
  { skip: sinCompilador },
  () => {
    for (const regla of [
      'premio = (nota - 1,319) / 0,721 + 0,5 ln(reconoce + 0,05) + 0,5 ln(foto + 0,05)',
      'mérito = (premio - media de los suyos) / (desviación de los suyos + 0,25), entre -2,5 y 2,5',
      'se lleva uno menos que el peor de los que sí acabaron',
      'con un mérito de 0,02 o menos',
      'solo se aprende de él si supera esa media',
    ])
      assert.ok(PROGRAMAS.includes(regla), regla);

    const { comienzos, registro } = inventaMeritos('3000');
    assert.equal(comienzos.length * FINALES, 48000);

    // cuántas veces sale cada caso raro: si alguno no saliera, no estaría comprobado
    const casos = { sinAcabar: 0, ninguno: 0, tope: 0, enLaMedia: 0, persona: 0, personaPeor: 0 };
    const medias = [];
    for (const [dePersona, finales] of comienzos) {
      const { salen, media, desviacion } = meritos(finales, dePersona);
      medias.push([media, desviacion]);
      for (const [i, [, , , , merito, aprende]] of finales.entries()) {
        assert.ok(Math.abs(merito - salen[i]) < 1e-5, `${merito} y sale ${salen[i]}`);
        // en el mismo borde, el redondeo puede dejarlo a un lado o al otro
        const cuanto = Math.abs(salen[i]) - 0.02;
        if (Math.abs(cuanto) > 1e-5) assert.equal(aprende, +(cuanto > 0), `con ${merito}`);
        casos.tope += Math.abs(merito) === 2.5;
        casos.enLaMedia += !aprende;
      }
      const acabados = suma(finales.slice(0, FINALES - dePersona).map((final) => final[3]));
      casos.ninguno += !acabados;
      casos.sinAcabar += acabados > 0 && acabados < FINALES - dePersona;
      casos.persona += dePersona && salen.at(-1) > 0;
      casos.personaPeor += dePersona && salen.at(-1) === 0;
    }
    for (const [caso, veces] of Object.entries(casos)) assert.ok(veces > 20, `${caso}: ${veces}`);

    // y lo que apunta en el registro es la media de esas medias
    const [, ...apuntado] = registro.join('\n').match(/\| premio (\S+) reparto (\S+) \|/);
    for (const [k, x] of apuntado.entries())
      assert.ok(Math.abs(x - suma(medias.map((m) => m[k])) / medias.length) < 1e-3);
  },
);

test(
  'la práctica por no repetirse: el mérito, con el premio por variar',
  { skip: sinCompilador },
  () => {
    for (const regla of [
      'variedad = (a · en la foto + b · en los rasgos) · foto',
      'lo que se aparta la foto de ese final de las de los otros 15 de su comienzo, de media',
    ])
      assert.ok(DE_VARIEDAD.includes(regla), regla);

    // inventados: los de verdad no se guardaron
    const [a, b, calidad, variedad] = [1.5, 2.5, 0.7, 2];
    const { comienzos } = inventaMeritos(
      ...['400', '--pdist', a, '--prasgo', b],
      ...['--cosa2', 11, '--suave2', calidad, '--var2', variedad],
    );
    assert.equal(comienzos.length, 400);
    let [bicicletas, cambian] = [0, 0];
    for (const [dePersona, finales, rasgos] of comienzos) {
      const pesos = { a, b, bicis: [calidad, variedad] };
      const premios = premiosPorVariar(finales, dePersona, rasgos, pesos);
      const { salen } = meritos(finales, dePersona, premios);
      const sinVariar = meritos(finales, dePersona).salen;
      bicicletas += finales[0][6] === 11;
      for (const [i, final] of finales.entries()) {
        assert.ok(Math.abs(final[4] - salen[i]) < 2e-5, `${final[4]} y sale ${salen[i]}`);
        cambian += Math.abs(salen[i] - sinVariar[i]) > 0.05;
      }
    }
    assert.ok(bicicletas > 50 && cambian > 3000, `${bicicletas} ${cambian}`);
  },
);
