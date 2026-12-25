// Otras dos medidas de la obra, con el mismo programa que corre en la página: la luz que le queda a
// la letra según lo que vale el 6.204, y qué pasa al mover los otros 127 umbrales.
//
//   node umbrales.mjs CARPETA      hora y cuarto de procesador, a repartir entre los núcleos
//
// Deja en CARPETA lo mismo que hay guardado aquí:
// luz.json con los 20 valores de la curva, la luz media de las células de su forma, estén
//                     encendidas o no. Ocho veces cada letra
//   umbrales.csv.gz   los 128 umbrales, uno a uno. En la tanda «barrido» se le suman siete
//                     cantidades a cada uno, tres veces cada letra. En la tanda «un punto» se le
//                     suma 1 otra vez, dos veces y con otro azar. El grosor son las células
//                     encendidas entre las de su forma
//
// Siempre con la e, la r, la c y la l, a los 100 pasos.
import fs from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import zlib from 'node:zlib';
import { creceCon, LADO, letraViva, luzDe, mide, moldeDe, NEURONAS } from './letra.mjs';
import { atiende, reparte } from './reparte.mjs';

const LETRAS = [...'ercl'];
const PRIMER_UMBRAL = 6145; // el número de la primera neurona, contando desde uno
const EL_SUYO = null; // lo que vale en la página
const LUZ = {
  veces: 8,
  primeraSemilla: 5001,
  valores: [
    ...[-3, -2.5, -2, -1.75, -1.5, -1.25, -1.1, -1, EL_SUYO, -0.8],
    ...[-0.7, -0.6, -0.5, -0.45, -0.4, -0.35, -0.3, -0.2, -0.1, 0],
  ],
};
const TANDAS = {
  barrido: { veces: 3, primeraSemilla: 88001, sumados: [-2.5, -1.1, -0.36, 0, 0.29, 0.49, 1] },
  'un punto': { veces: 2, primeraSemilla: 7001, sumados: [1] },
};

/** La luz media dentro de la forma, con cada valor del 6.204. */
function mideLuz({ letra, valores = LUZ.valores }) {
  const viva = letraViva(letra);
  const molde = moldeDe(letra);
  const luces = valores.map((valor) => {
    viva.pon(valor ?? viva.base);
    let [luz, celulas] = [0, 0];
    for (let vez = 0; vez < LUZ.veces; vez++) {
      creceCon(viva, LUZ.primeraSemilla + vez);
      for (let i = 0; i < molde.length; i++) {
        if (!molde[i]) continue;
        luz += Math.max(0, luzDe(viva, Math.floor(i / LADO), i % LADO));
        celulas++;
      }
    }
    return +(luz / celulas).toFixed(3);
  });
  return { luces, valores: valores.map((valor) => +(valor ?? viva.base).toFixed(3)) };
}

/** Una letra con el umbral de una neurona cambiado: las filas de esa neurona y esa letra. */
function mideUmbral({ tanda, neurona, letra }) {
  const { veces, primeraSemilla, sumados } = TANDAS[tanda];
  const viva = letraViva(letra, neurona);
  const molde = moldeDe(letra);
  const deLaForma = molde.reduce((a, b) => a + b);
  return sumados.map((sumado) => {
    viva.pon(viva.base + sumado);
    let [celulas, parecido] = [0, 0];
    for (let vez = 0; vez < veces; vez++) {
      creceCon(viva, primeraSemilla + vez);
      const medida = mide(viva, molde);
      celulas += medida.celulas;
      parecido += medida.parecido;
    }
    const medias = [celulas / veces / deLaForma, parecido / veces].map((x) => x.toFixed(3));
    return [tanda, PRIMER_UMBRAL + neurona - 1, letra, sumado, ...medias].join();
  });
}

if (!isMainThread) {
  atiende((tarea) => (tarea.neurona ? mideUmbral(tarea) : mideLuz(tarea)));
} else {
  const carpeta = process.argv[2];
  if (!carpeta) {
    console.error('uso: node umbrales.mjs CARPETA');
    process.exit(1);
  }
  const neuronas = Array.from({ length: NEURONAS }, (_, i) => i + 1);
  const deUmbrales = Object.keys(TANDAS).flatMap((tanda) =>
    neuronas.flatMap((neurona) => LETRAS.map((letra) => ({ tanda, neurona, letra }))),
  );
  const [luces, filas] = [
    await reparte(
      import.meta.url,
      LETRAS.map((letra) => ({ letra })),
    ),
    await reparte(import.meta.url, deUmbrales),
  ];
  const luz = {
    veces: LUZ.veces,
    valores: luces[0].valores,
    letras: Object.fromEntries(LETRAS.map((letra, i) => [letra, luces[i].luces])),
  };
  fs.writeFileSync(`${carpeta}/luz.json`, enJson(luz));
  const csv = ['tanda,numero,letra,sumado,grosor,parecido', ...filas.flat()].join('\n') + '\n';
  fs.writeFileSync(`${carpeta}/umbrales.csv.gz`, zlib.gzipSync(csv, { level: 9 }));
}

/** Una letra por línea. */
function enJson({ veces, valores, letras }) {
  const filas = Object.entries(letras).map(
    ([letra, luces]) => `  ${JSON.stringify(letra)}: ${JSON.stringify(luces)}`,
  );
  return `{
 "veces": ${veces},
 "valores": ${JSON.stringify(valores)},
 "letras": {
${filas.join(',\n')}
 }
}
`;
}
