"""Las figuras con las que se practica: comienzos hechos a regla, para uno de cada ocho o nueve.

    python3 figuras.py       deja figuras.bin y figuras.bin.mas, donde se lance

figuras.bin: 40.000, una detrás de otra. De cada una, cuántos puntos tiene, en un byte, y tres
números de 32 bits por punto: x, y, y si empieza trazo.
figuras.bin.mas: los números de las cosas que se practican de más. Son las corrientes de
arranques.py y, seis veces cada una, la bicicleta, el coche y el dragón. El entrenador busca la lista
con el nombre del .bin detrás del cual va; en listas/ están todas menos la de premio-6.
"""

import numpy as np

from comun import BICICLETA, COCHE, DRAGON
from arranques import CORRIENTES, figura

CUANTAS = 40000
PUNTOS = range(2, 71)  # las que tienen más o menos no valen


def main():
    azar = np.random.default_rng(61224)
    fichero = bytearray()
    hechas = 0
    while hechas < CUANTAS:
        xy, empieza = figura(azar)
        if len(empieza) not in PUNTOS:
            continue
        puntos = np.c_[np.clip(xy, 0, 255.9), empieza].astype(np.float32)
        fichero += bytes([len(empieza)]) + puntos.tobytes()
        hechas += 1
    with open("figuras.bin", "wb") as f:
        f.write(fichero)
    with open("figuras.bin.mas", "w") as f:
        f.write(" ".join(map(str, CORRIENTES + [BICICLETA, COCHE, DRAGON] * 6)))


if __name__ == "__main__":
    main()
