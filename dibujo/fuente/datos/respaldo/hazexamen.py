"""Escribe dibujo-examen.js: los 512 dibujos del examen en la página.

    python3 hazexamen.py

Son los dos primeros de cada clase del sorteo del examen grande, barajados. Lee examen25600.bin
donde se lance y deja ../pieza/dibujo-examen.js, con todos seguidos en base64. Cada dibujo es:
clase, número de puntos n, 2n bytes de x e y, y un bit por punto, 1 si empieza trazo.
"""

import base64

import numpy as np

MAX_PUNTOS = 159  # los que lee la red
CABECERA = (
    "// 512 dibujos del examen, dos de cada cosa, que la red no ha visto. "
    "Quick, Draw! Dataset, Google, CC BY 4.0. "
    "https://github.com/googlecreativelab/quickdraw-dataset\n"
)


def empaqueta(clase, xy, pluma):
    puntos = min(len(pluma), MAX_PUNTOS)
    empieza = bytearray(-(-puntos // 8))
    for j in range(puntos):
        if pluma[j] == 1:
            empieza[j >> 3] |= 1 << (j & 7)
    return bytes([clase, puntos]) + xy[: 2 * puntos] + bytes(empieza)


def main():
    datos = open("examen25600.bin", "rb").read()
    elegidos = []
    i = 0
    leidos = 0
    while i < len(datos):
        n = datos[i + 1]
        fin_xy = i + 2 + 2 * n
        if leidos % 100 < 2:  # van cien seguidos de cada clase
            elegidos.append(empaqueta(datos[i], datos[i + 2 : fin_xy], datos[fin_xy : fin_xy + n]))
        i = fin_xy + n
        leidos += 1
    orden = np.random.default_rng(5).permutation(len(elegidos))
    texto = base64.b64encode(b"".join(elegidos[j] for j in orden)).decode()
    with open("../pieza/dibujo-examen.js", "w") as fichero:
        fichero.write(CABECERA + 'window.EXAMEN_DIBUJO="' + texto + '";\n')
    print(len(elegidos), len(texto))


main()
