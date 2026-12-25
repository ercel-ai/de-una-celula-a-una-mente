"""Cuánto varía una red y cuánto se le entiende, cosa a cosa, con lo que deja tanda.sh.

    python3 por_cosa.py antes.bin [otra.bin...]

De cada fichero, tres medias de las 256 cosas:
    variedad   lo que se diferencian de media las fotos de los 16 finales de un comienzo: 0, la misma;
               1, nada en común
    foto       la probabilidad que da a la cosa pedida el juez que premia. No es cuántos acierta
    nota       la que pone el maestro, de 0 a 3
Luego las de la bicicleta, el coche y el dragón y, si hay varios ficheros, las cosas en que el último
varía menos o se entiende menos que el primero. Necesita pinta.so (fuente/datos/respaldo/raster.py).
"""

import sys

import numpy as np

from finales import FINALES, lee  # antes que los otros: dice dónde están

from clases import ES
from comun import BICICLETA, COCHE, DRAGON
from raster import pintaf

COSAS = 256


def distancias(finales):
    """De cada comienzo, uno menos el coseno medio entre las fotos de sus finales, dos a dos."""
    puntos = np.concatenate([final["puntos"] for final in finales])
    principios = np.cumsum([0] + [len(final["puntos"]) for final in finales])
    pluma = puntos[:, 2].astype(np.uint8)
    pluma[principios[:-1]] = 1  # el primer punto siempre empieza trazo
    fotos = np.asarray(pintaf(puntos[:, :2], pluma, principios), np.float32)
    fotos = fotos.reshape(-1, FINALES, fotos.shape[1])
    fotos /= np.linalg.norm(fotos, axis=2, keepdims=True) + 1e-6
    parecidos = fotos @ fotos.transpose(0, 2, 1)
    return 1 - (parecidos.sum((1, 2)) - FINALES) / (FINALES * (FINALES - 1))


def por_cosa(fichero):
    """Una fila por medida, variedad, foto y nota, y una columna por cosa."""
    finales = lee(fichero)
    cosa = np.array([final["cosa"] for final in finales]).reshape(-1, FINALES)[:, 0]
    foto, nota = (
        np.array([final[cual] for final in finales]).reshape(-1, FINALES).mean(1)
        for cual in ("foto", "nota")
    )
    variedad = distancias(finales)
    return np.array(
        [[medida[cosa == k].mean() for k in range(COSAS)] for medida in (variedad, foto, nota)]
    )


def en_orden(cambio, cuantas):
    """Las cosas que más bajan, y cuánto."""
    return [f"{ES[k]} {cambio[k]:.2f}" for k in np.argsort(cambio)[:cuantas]]


def main():
    medidas = [por_cosa(fichero) for fichero in sys.argv[1:]]
    print("media", [np.round(medida.mean(1), 3).tolist() for medida in medidas])
    for k in (BICICLETA, COCHE, DRAGON):
        print(ES[k], [np.round(medida[:, k], 2).tolist() for medida in medidas])
    if len(medidas) > 1:
        primera, ultima = medidas[0], medidas[-1]
        varia, se_entiende = (ultima - primera)[:2]
        print("más variadas:", int((varia > 0).sum()), "de 256")
        print("las que más bajan:", en_orden(varia, 14))
        print("las menos variadas de la última:", en_orden(ultima[0], 24))
        print("se entienden menos:", en_orden(se_entiende, 14))


if __name__ == "__main__":
    main()
