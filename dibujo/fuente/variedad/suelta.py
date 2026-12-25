"""Suelta la mano a una red: que a la temperatura de la página dibuje como a otra más alta.

    python3 suelta.py pesos.bin 1 pesos-sueltos.bin

La temperatura divide lo que dicen las cabezas que eligen cada punto. Aquí se divide de antemano, en
los pesos, por 1/0,62, y queda igual que si la página dibujara a esa temperatura. Era para saber si
bastaba con eso, sin entrenar. No bastaba (LEEME.md). El formato es el de
../entrenador/de_pt.py.
"""

import struct
import sys

import numpy as np

DE_LA_PAGINA = 0.62
CABECERA = 40  # bytes; en los cuatro últimos, cuántas matrices hay
CABEZAS = ("hp.", "ax.", "ay.", "rx.", "ry.")  # la pluma, y la x y la y, absolutas y relativas


def main():
    pesos, temperatura, salida = sys.argv[1:4]
    factor = np.float32(DE_LA_PAGINA / float(temperatura))
    datos = open(pesos, "rb").read()
    suelta = bytearray(datos)
    sitio, cambiadas = CABECERA, 0
    for _ in range(struct.unpack_from("<i", datos, CABECERA - 4)[0]):
        largo, filas, columnas = struct.unpack_from("<3i", datos, sitio)
        principio = sitio + 12 + largo
        nombre = datos[principio - largo : principio].decode()
        sitio = principio + 4 * filas * columnas
        if nombre.startswith(CABEZAS):
            matriz = np.frombuffer(datos, np.float32, filas * columnas, principio)
            suelta[principio:sitio] = (matriz * factor).tobytes()
            cambiadas += 1
    assert sitio == len(datos) and cambiadas == 2 * len(CABEZAS)  # de cada una, pesos y sesgo
    with open(salida, "wb") as f:
        f.write(suelta)


if __name__ == "__main__":
    main()
