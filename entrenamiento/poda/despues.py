"""Dos cosas más de los números que sobran, medidas después del examen, para entenderlo mejor.

    python3 despues.py [despues.json]

Qué pasa si, sin ellos, se deja seguir a la red más allá de los 100 pasos. Y qué queda quitando otros
tantos de la manera más corriente, los más pequeños de cada parte, en vez de buscarlos. Con las reglas
del examen: semilla 1 y 64 veces cada letra.
"""

import json
import sys

import numpy as np

from comun import AQUI, Apaga
from examina import PARTES, lee_sobran
from poda import pesos_de_la_pagina

PASOS = [100, 200, 500, 2000]


def los_mas_pequenos(sobran):
    """Tantos de cada parte como en la lista, pero los que menos valen, sin mirar qué hacen."""
    pesos = np.abs(pesos_de_la_pagina())
    elegidos = []
    for parte in map(np.array, PARTES):
        cuantos = int(np.isin(sobran, parte).sum())
        elegidos.append(parte[np.argsort(pesos[parte], kind="stable")[:cuantos]])
    return np.concatenate(elegidos)


def main():
    sobran = lee_sobran()
    seguir = []
    for pasos in PASOS:
        apaga = Apaga(pasos=pasos)
        entera, sin = apaga.resumen([]), apaga.resumen(sobran)
        if pasos == PASOS[0]:
            pequenos = apaga.resumen(los_mas_pequenos(sobran))
        apaga.acaba()
        seguir.append(dict(pasos=pasos, entera=entera, sin_sobrantes=sin))
        print(seguir[-1], flush=True)
    print("los más pequeños", pequenos)
    salida = sys.argv[1] if len(sys.argv) > 1 else AQUI / "despues.json"
    with open(salida, "w", encoding="utf8") as fichero:
        json.dump(dict(seguir=seguir, los_mas_pequenos=pequenos), fichero, indent=1)
        fichero.write("\n")


if __name__ == "__main__":
    main()
