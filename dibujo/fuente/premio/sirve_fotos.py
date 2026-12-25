"""El segundo juez de fotos, a la espera de que el entrenador le pida notas. Lo lanza lanza.sh.

    python3 sirve_fotos.py /dev/shm/pi [hilos=4] [juezb.pt]

El entrenador es otro programa, en C++, y se hablan por ficheros que empiezan por ese nombre. En
cada vuelta él deja .fotos, 784 bytes por foto, y .cosas, un byte por foto con la cosa pedida, y
escribe una v en la tubería .va. Este deja .prob, un número de 32 bits por foto, la probabilidad que
da a esa cosa, y contesta con una b en la tubería .viene. Con cualquier otra letra, acaba.
"""

import os
import sys
import time

import numpy as np
import torch

from juezb import abre_juez, probabilidades

POR_TANDA = 2048


def abre_tuberias(nombre):
    """Las crea si no están y espera a que el entrenador las abra."""
    for tuberia in (nombre + ".va", nombre + ".viene"):
        if not os.path.exists(tuberia):
            os.mkfifo(tuberia)
    va = os.open(nombre + ".va", os.O_RDONLY)
    return va, os.open(nombre + ".viene", os.O_WRONLY)


def main():
    nombre = sys.argv[1]
    torch.set_num_threads(int(sys.argv[2]) if len(sys.argv) > 2 else 4)
    juez = abre_juez(*sys.argv[3:4])
    va, viene = abre_tuberias(nombre)
    print("listo", flush=True)
    while os.read(va, 1) == b"v":
        principio = time.time()
        fotos = np.fromfile(nombre + ".fotos", np.uint8).reshape(-1, 784)
        cosas = np.fromfile(nombre + ".cosas", np.uint8)
        probs = probabilidades(juez, fotos, POR_TANDA)[np.arange(len(cosas)), cosas]
        probs.astype(np.float32).tofile(nombre + ".prob")
        os.write(viene, b"b")
        print(len(cosas), "%.1f s" % (time.time() - principio), flush=True)


if __name__ == "__main__":
    main()
