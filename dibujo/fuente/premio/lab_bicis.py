"""Las valoraciones con las que aprende el maestro de bicicletas.

    python3 lab_bicis.py lab-b1.json lab-b2.json       deja lab_b.json, para maestro.py

Son todas las bicicletas, las de la quinta tanda y las de las rondas que se digan, cinco veces cada
una y cada vez en otro orden, y 1.500 dibujos de otras cosas, para que no olvide lo demás. Las
rondas se buscan donde se lanza y, si no están, en registros/premio/valoraciones.
maestro.py aprende también a ordenar los finales de un mismo comienzo. Aquí cada bicicleta es de un
comienzo distinto: se les da el mismo número de ocho en ocho, para que las compare entre ellas.
"""

import json
import sys
from pathlib import Path

import numpy as np

from comun import BICICLETA, VALORACIONES, abre_json

VECES = 5
DE_OTRAS_COSAS = 1500
JUNTAS = 8
PRIMER_COMIENZO = 2 * 10**6  # más alto que cualquiera de los que ya hay


def abre_ronda(fichero):
    return abre_json(fichero if Path(fichero).exists() else VALORACIONES / f"{fichero}.gz")


def main():
    quinta = abre_json(VALORACIONES / "lab5.json.gz")
    bicis = [x for x in quinta if x["c"] == BICICLETA]
    for fichero in sys.argv[1:]:
        bicis += abre_ronda(fichero)
    otras = [x for x in quinta if x["c"] != BICICLETA and not x["prueba"]]
    aprende = [x for x in bicis if not x["prueba"]]
    prueba = [x for x in bicis if x["prueba"]]

    azar = np.random.default_rng(9)
    lista = [otras[i] for i in azar.permutation(len(otras))[:DE_OTRAS_COSAS]]
    comienzo = PRIMER_COMIENZO
    for _ in range(VECES):
        orden = azar.permutation(len(aprende))
        for desde in range(0, len(orden), JUNTAS):
            lista += [dict(aprende[i], a=comienzo) for i in orden[desde : desde + JUNTAS]]
            comienzo += 1
    with open("lab_b.json", "w") as f:
        json.dump(lista + prueba, f)
    print(len(aprende), len(prueba), len(lista))


if __name__ == "__main__":
    main()
