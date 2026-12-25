"""La media de los pesos de dos redes del mismo tamaño.

    python3 media.py corre/g4.bin corre/g7.bin .75 corre/mg75.bin

.75 es la parte de la segunda. Los contadores de la cabecera (dibujos vistos, pasos) son los de la
segunda. El formato es el de fuente/entrenador/de_pt.py.
"""

import struct
import sys

import numpy as np

CABECERA = 40  # bytes; en los cuatro últimos, cuántas matrices hay


def main():
    primera, segunda = (open(fichero, "rb").read() for fichero in sys.argv[1:3])
    parte = float(sys.argv[3])
    media = bytearray(segunda)
    sitio = CABECERA
    for _ in range(struct.unpack_from("<i", primera, CABECERA - 4)[0]):
        largo, filas, columnas = struct.unpack_from("<3i", primera, sitio)
        pesos = sitio + 12 + largo  # delante van las medidas y el nombre: han de ser los mismos
        assert primera[sitio:pesos] == segunda[sitio:pesos], "no son del mismo tamaño"
        una, otra = (
            np.frombuffer(d, np.float32, filas * columnas, pesos) for d in (primera, segunda)
        )
        sitio = pesos + una.nbytes
        media[pesos:sitio] = ((1 - parte) * una + parte * otra).astype(np.float32).tobytes()
    assert sitio == len(primera)
    with open(sys.argv[4], "wb") as f:
        f.write(media)


if __name__ == "__main__":
    main()
