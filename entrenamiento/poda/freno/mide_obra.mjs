// La medida que hizo la obra: cuántas células se encienden según lo que vale el 6.204, con el mismo
// programa que corre en la página.
//
//   node mide_obra.mjs [obra.json]      unos minutos, con cuatro núcleos
//
// Son dos tandas. La e, la r, la c y la l, con 20 valores y 32 veces cada una: las células y el
// parecido con su molde. Y las 36 formas, con siete valores y ocho veces: solo las células. En las
// dos se cuenta cuántas se quedan en blanco. Se mide a los 100 pasos.
import fs from 'node:fs';
import { isMainThread } from 'node:worker_threads';
import { creceCon, EN_USO, letraViva, mide, moldeDe } from './letra.mjs';
import { atiende, reparte } from './reparte.mjs';

const EL_SUYO = null; // lo que vale en la página, −0,889
const TANDAS = {
  cuatro: {
    letras: [...'ercl'],
    veces: 32,
    primeraSemilla: 1001,
    valores: [
      ...[-3, -2.5, -2, -1.75, -1.5, -1.25, -1.1, -1, EL_SUYO, -0.8],
      ...[-0.7, -0.6, -0.5, -0.45, -0.4, -0.35, -0.3, -0.2, -0.1, 0],
    ],
  },
  todas: {
    letras: EN_USO,
    veces: 8,
    primeraSemilla: 5001,
    valores: [-2, -1.25, EL_SUYO, -0.6, -0.4, -0.3, 0],
  },
};

/** Una letra con un valor, todas las veces: las medias, y las que se quedan en blanco. */
function mideConValor(viva, molde, valor, { veces, primeraSemilla }) {
  viva.pon(valor ?? viva.base);
  let [celulas, parecido, enBlanco] = [0, 0, 0];
  for (let vez = 0; vez < veces; vez++) {
    creceCon(viva, primeraSemilla + vez);
    const medida = mide(viva, molde);
    celulas += medida.celulas;
    parecido += medida.parecido;
    enBlanco += medida.celulas === 0;
  }
  return {
    valor: +viva.umbral.toFixed(3),
    celulas: +(celulas / veces).toFixed(1),
    parecido: +(parecido / veces).toFixed(3),
    enBlanco,
  };
}

function mideLetra({ tanda, letra }) {
  const viva = letraViva(letra);
  const molde = moldeDe(letra);
  const medidas = TANDAS[tanda].valores.map((valor) =>
    mideConValor(viva, molde, valor, TANDAS[tanda]),
  );
  return {
    molde: molde.reduce((a, b) => a + b),
    celulas: medidas.map((m) => m.celulas),
    ...(tanda === 'cuatro' && { parecido: medidas.map((m) => m.parecido) }),
    en_blanco: medidas.map((m) => m.enBlanco),
    valores: medidas.map((m) => m.valor),
  };
}

if (!isMainThread) {
  atiende(mideLetra);
} else {
  const tareas = Object.entries(TANDAS).flatMap(([tanda, { letras }]) =>
    letras.map((letra) => ({ tanda, letra })),
  );
  const medidas = await reparte(import.meta.url, tareas);
  const sale = {};
  for (const [tanda, { veces }] of Object.entries(TANDAS)) {
    const suyas = medidas.filter((_, i) => tareas[i].tanda === tanda);
    sale[tanda] = { veces, valores: suyas[0].valores, letras: {} };
    for (const [i, letra] of TANDAS[tanda].letras.entries()) {
      const { valores, ...medida } = suyas[i];
      sale[tanda].letras[letra] = medida;
    }
  }
  fs.writeFileSync(process.argv[2] ?? new URL('obra.json', import.meta.url), enJson(sale));
}

/** Una letra por línea. */
function enJson(sale) {
  const tandas = Object.entries(sale).map(([tanda, { veces, valores, letras }]) => {
    const filas = Object.entries(letras).map(
      ([letra, medida]) => `   ${JSON.stringify(letra)}: ${JSON.stringify(medida)}`,
    );
    return ` "${tanda}": {
  "veces": ${veces},
  "valores": ${JSON.stringify(valores)},
  "letras": {
${filas.join(',\n')}
  }
 }`;
  });
  return `{\n${tandas.join(',\n')}\n}\n`;
}
