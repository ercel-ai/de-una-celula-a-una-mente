"""Junta la red de las letras de la marca con lo que ya sabía cada placa del símbolo.

    python3 nuevared/placas/base.py red.bin placas.bin salida.bin

De red.bin salen los números comunes y las formas 0 a 45. De placas.bin, solo los 128 números de
cada una de las nueve placas, que son las formas 46 a 54. Las medias del entrenador y la cuenta de
vueltas quedan a cero, porque las placas empiezan a practicar otra vez. Lo llama nuevared/todo.sh.
"""

import sys
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parents[1]))
from mira import COMUNES, HUECOS, OCULTAS, PLACAS, PRIMERA_PLACA


def main():
    if len(sys.argv) != 4:
        sys.exit("uso: python3 nuevared/placas/base.py red.bin placas.bin salida.bin")
    red, placas, salida = sys.argv[1:]
    # el fichero entero: la red, las dos medias, de su mismo tamaño, y la vuelta en ocho bytes
    numeros = np.fromfile(red, "<f4")
    las_de_antes = np.fromfile(placas, "<f4")

    desde = COMUNES + PRIMERA_PLACA * OCULTAS
    hasta = desde + PLACAS * OCULTAS
    numeros[desde:hasta] = las_de_antes[desde:hasta]
    numeros[COMUNES + HUECOS * OCULTAS :] = 0
    numeros.tofile(salida)


if __name__ == "__main__":
    main()
