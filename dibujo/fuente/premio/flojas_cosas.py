"""Las cosas que peor dibuja una red a la primera, para valorarlas y practicarlas más.

    python3 flojas_cosas.py g4       deja flojas_cosas.json, donde se lance

Lee lo que mide.py: juezb.pt y t-g4-desarrollo-0.json a -3.json. Ordena las 256 cosas por el premio
medio de sus cuatro dibujos de desarrollo y guarda los números de las 40 peores. El de esta carpeta
es el que se usó.
"""

import json
import sys

import numpy as np

from comun import abre_terminados, en_desviaciones
from clases import ES
from mide import Medidor

CUANTAS = 40


def main():
    terminados = abre_terminados(f"{sys.argv[1]}-desarrollo")
    clases = np.array([x["c"] for x in terminados])
    dibujos = [x["b"] + x["n1"]["p"] for x in terminados]
    medidor = Medidor()
    nota = medidor.nota(dibujos, clases)
    acierta, foto = medidor.foto(dibujos, clases)
    reconoce = medidor.reconoce(dibujos, clases)

    suyos = [clases == clase for clase in range(256)]
    notas = np.array([nota[los].mean() for los in suyos])
    media_del_logaritmo = lambda parte: np.array(
        [np.log(parte[los] + 0.05).mean() for los in suyos]
    )
    premios = (
        en_desviaciones(notas)
        + 0.5 * media_del_logaritmo(foto)
        + 0.5 * media_del_logaritmo(reconoce)
    )
    peores = np.argsort(premios)[:CUANTAS]

    print("cosa, premio, cuántos de cuatro adivina el juez, nota")
    for clase in peores:
        aciertos = acierta[suyos[clase]].sum()
        print(f"{ES[clase]} {premios[clase]:.2f} {aciertos} {notas[clase]:.2f}")
    print("las de peor nota:")
    print(", ".join(f"{ES[clase]} {notas[clase]:.2f}" for clase in np.argsort(notas)[:CUANTAS]))
    with open("flojas_cosas.json", "w") as f:
        json.dump([int(clase) for clase in peores], f)


if __name__ == "__main__":
    main()
