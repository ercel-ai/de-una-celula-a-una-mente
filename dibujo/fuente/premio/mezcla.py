"""¿Qué mezcla de dos maestros puntúa mejor? Prueba medias de sus pesos.

    python3 mezcla.py ../noche/m4 m6             prueba cinco e imprime cuánto acierta cada una
    python3 mezcla.py ../noche/m4 m6 .5 mm       guarda la que se diga en mm.pt, para saca_maestro.py

Los maestros, como los deja saca_maestro.py (.bin y .cab). El número es la parte del segundo.
Se miden con valoraciones apartadas, con las que no aprendieron:
    nuevas      correlación con las notas de la quinta tanda, y lo mismo solo con las bicicletas
    orden       de cada dos finales del mismo comienzo con notas que se llevan más de 0,4, en cuántos
                acierta cuál es el mejor, y cuántas parejas son
    de antes    correlación con 1.500 de las cuatro primeras tandas
    jurado      con los 384 de registros/noche/jueces: la nota del que elige y la correlación
    medias      la nota media que pone en cada uno de los tres
"""

import sys

import numpy as np
import torch

from comun import BICICLETA, REGISTROS, VALORACIONES, abre_json
from comun import monta_maestro, para_el_maestro, pesos_del_maestro
from maestro import DIFERENCIA_MINIMA, abre_jurado, al_elegir, correlacion, pon_notas

PARTES = (0, 0.35, 0.5, 0.65, 1)
DE_ANTES = 1500


def mezcla(primero, segundo, parte):
    return {clave: (1 - parte) * primero[clave] + parte * segundo[clave] for clave in primero}


def apartadas(fichero):
    """Las valoraciones con las que no se aprendió, con f, los puntos que mira el maestro."""
    dibujos = [d for d in abre_json(fichero) if d["prueba"]]
    listos = para_el_maestro([d["b"] + d["p"] for d in dibujos], [d["c"] for d in dibujos])
    return [dict(d, f=listo["f"]) for d, listo in zip(dibujos, listos)]


def ordena_bien(notas, dibujos):
    """Qué parte de las parejas de finales del mismo comienzo ordena bien, y cuántas son."""
    buenas = [d["y"] for d in dibujos]
    aciertos = [
        (notas[i] > notas[j]) == (buenas[i] > buenas[j])
        for i in range(len(dibujos))
        for j in range(i + 1, len(dibujos))
        if dibujos[i]["a"] == dibujos[j]["a"] and abs(buenas[i] - buenas[j]) > DIFERENCIA_MINIMA
    ]
    return np.mean(aciertos), len(aciertos)


def prueba(primero, segundo):
    jurado = abre_jurado(f"{REGISTROS}/noche/jueces/")
    nuevas = apartadas(VALORACIONES / "lab5.json.gz")
    de_antes = apartadas(REGISTROS / "noche/valoraciones.json.gz")[:DE_ANTES]
    son_bicis = np.array([d["c"] == BICICLETA for d in nuevas])
    bicis = [d for d in nuevas if d["c"] == BICICLETA]
    buenas = lambda dibujos: np.array([d["y"] for d in dibujos])
    for parte in PARTES:
        red = monta_maestro(mezcla(primero, segundo, parte))
        las_nuevas, las_de_antes, las_del_jurado = (
            pon_notas(red, dibujos) for dibujos in (nuevas, de_antes, jurado)
        )
        elige = al_elegir(jurado, las_del_jurado)[0]
        print(
            parte,
            "nuevas %.3f" % correlacion(las_nuevas, buenas(nuevas)),
            "bicicletas %.3f" % correlacion(las_nuevas[son_bicis], buenas(bicis)),
            "| orden %.3f de %d" % ordena_bien(las_nuevas, nuevas),
            "bicicletas %.3f de %d" % ordena_bien(las_nuevas[son_bicis], bicis),
            "| de antes %.3f" % correlacion(las_de_antes, buenas(de_antes)),
            "| jurado elige %.2f corr %.3f" % (elige, correlacion(las_del_jurado, buenas(jurado))),
            "| medias %.2f %.2f %.2f"
            % (las_nuevas.mean(), las_de_antes.mean(), las_del_jurado.mean()),
            flush=True,
        )


def main():
    torch.set_num_threads(4)
    primero, segundo = (pesos_del_maestro(nombre) for nombre in sys.argv[1:3])
    if len(sys.argv) == 3:
        prueba(primero, segundo)
        return
    pesos = mezcla(primero, segundo, float(sys.argv[3]))
    # como los guarda maestro.py
    torch.save(dict(m=pesos, capas=6, d=pesos["R.nf.g"].shape[0]), sys.argv[4] + ".pt")


if __name__ == "__main__":
    main()
