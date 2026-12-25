"""El segundo juez de fotos, a la espera de que el entrenador le pida notas. Lo lanza lanza.sh.

    python3 sirve_fotos.py /dev/shm/pi [hilos=4] [juezb.pt]
    FINALES=16 python3 sirve_fotos.py /dev/shm/pi

El entrenador es otro programa, en C++, y se hablan por ficheros que empiezan por ese nombre. En
cada vuelta él deja .fotos, 784 bytes por foto, y .cosas, un byte por foto con la cosa pedida, y
escribe una v en la tubería .va. Este deja .prob, un número de 32 bits por foto, la probabilidad que
da a esa cosa, y contesta con una b en la tubería .viene. Con cualquier otra letra, acaba.

Con la variable FINALES, cuántos hay de cada comienzo, deja además .dist: de cada foto, lo que se
aparta de cada una de las de su comienzo, ella incluida, en los rasgos en que se fija este juez. De
0, lo mismo, a 2. Es para premiar la variedad (fuente/variedad).
"""

import os
import sys
import time

import numpy as np
import torch

from juezb import abre_juez, probabilidades, probabilidades_y_rasgos

POR_TANDA = 2048


def abre_tuberias(nombre):
    """Las crea si no están y espera a que el entrenador las abra."""
    for tuberia in (nombre + ".va", nombre + ".viene"):
        if not os.path.exists(tuberia):
            os.mkfifo(tuberia)
    va = os.open(nombre + ".va", os.O_RDONLY)
    return va, os.open(nombre + ".viene", os.O_WRONLY)


def distancias(rasgos, media, finales):
    """Uno menos el coseno de cada foto con cada una de las de su comienzo. A los rasgos se les
    quita antes la media: si no, todas las fotos se parecerían mucho."""
    sin_media = torch.nn.functional.normalize(rasgos - media, dim=1)
    grupos = sin_media.view(-1, finales, rasgos.shape[1])
    return (1 - grupos @ grupos.transpose(1, 2)).reshape(-1, finales).numpy()


def main():
    nombre = sys.argv[1]
    finales = int(os.environ.get("FINALES", 0))
    media = None  # la de los rasgos en la primera vuelta; luego no cambia
    torch.set_num_threads(int(sys.argv[2]) if len(sys.argv) > 2 else 4)
    juez = abre_juez(*sys.argv[3:4])
    va, viene = abre_tuberias(nombre)
    print("listo", flush=True)
    while os.read(va, 1) == b"v":
        principio = time.time()
        fotos = np.fromfile(nombre + ".fotos", np.uint8).reshape(-1, 784)
        cosas = np.fromfile(nombre + ".cosas", np.uint8)
        if finales:
            probs, rasgos = probabilidades_y_rasgos(juez, fotos, POR_TANDA)
            media = rasgos.mean(0) if media is None else media
            distancias(rasgos, media, finales).astype(np.float32).tofile(nombre + ".dist")
        else:
            probs = probabilidades(juez, fotos, POR_TANDA)
        probs[np.arange(len(cosas)), cosas].astype(np.float32).tofile(nombre + ".prob")
        os.write(viene, b"b")
        print(len(cosas), "%.1f s" % (time.time() - principio), flush=True)


if __name__ == "__main__":
    main()
