// Reparte unas tareas entre los núcleos de la máquina. Lo usan mide_obra.mjs y umbrales.mjs: cada
// obrero es otra copia del mismo programa.
import os from 'node:os';
import { parentPort, Worker } from 'node:worker_threads';

/** Lo que hace cada obrero: coge una tarea, la hace y devuelve lo que sale. */
export const atiende = (hace) =>
  parentPort.on('message', (tarea) => parentPort.postMessage(hace(tarea)));

/** Reparte las tareas y devuelve lo que sale de cada una, en el mismo orden. */
export async function reparte(programa, tareas) {
  const salen = Array(tareas.length);
  let siguiente = 0;
  const trabaja = () =>
    new Promise((listo, falla) => {
      const obrero = new Worker(new URL(programa));
      let cual;
      const pide = () => {
        cual = siguiente++;
        if (cual < tareas.length) obrero.postMessage(tareas[cual]);
        else obrero.terminate().then(listo);
      };
      obrero.on('message', (medida) => {
        salen[cual] = medida;
        pide();
      });
      obrero.on('error', falla);
      pide();
    });
  await Promise.all(Array.from({ length: os.availableParallelism() }, trabaja));
  return salen;
}
