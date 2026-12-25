"""Qué nota pone un maestro a las bicicletas de uno16.js, y una hoja para mirarlas de mejor a peor.

    python3 nota_bicis.py m7 hoja.png x-g4.json x-b1.json

Así se vieron los trucos: si arriba salen dibujos malos, el que falla es el maestro. Imprime, de cada
fichero, la nota media y la más baja, los tres cuartos y la más alta. La hoja es del último, y debajo
va la nota de uno de cada ocho dibujos, los que empiezan fila.
"""

import sys

import numpy as np
import torch

from comun import BICICLETA, abre_json, abre_maestro, para_el_maestro
from hojas import hoja
from maestro import pon_notas

POR_FILA = 8


def main():
    maestro, salida, *ficheros = sys.argv[1:]
    torch.set_num_threads(2)
    red = abre_maestro(maestro)
    for fichero in ficheros:
        finales = abre_json(fichero)
        dibujos = [x["b"] + x["x"]["p"] for x in finales]
        notas = pon_notas(red, para_el_maestro(dibujos, [BICICLETA] * len(dibujos)))
        cuartos = np.quantile(notas, [0, 0.25, 0.5, 0.75, 1])
        print(fichero, "media %.2f" % notas.mean(), " ".join("%.2f" % q for q in cuartos))
    orden = np.argsort(-notas)
    hoja([dict(c=BICICLETA, b=finales[i]["b"], p=finales[i]["x"]["p"]) for i in orden], salida)
    print(" ".join("%.2f" % notas[i] for i in orden[::POR_FILA]))


if __name__ == "__main__":
    main()
