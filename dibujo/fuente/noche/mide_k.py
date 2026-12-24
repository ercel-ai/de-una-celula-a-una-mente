"""Cuánto debe pesar que el dibujo se reconozca al elegir entre los finales de una búsqueda.

    python3 mide_k.py cand       lee trabajo/ab/cand0.json a cand3.json, de candidatos.js

Prueba la regla nota + K·ln(reconoce + piso) con varios K, eligiendo entre todos los finales o solo
entre los de mejor nota (el tope). De lo que elige cada una imprime la nota media del maestro
(m4.pt), cuántos no llegan a 1, cuánto los reconoce la red al releerlos sin saber qué quería dibujar
(la probabilidad media) y en cuántos la cosa es lo primero que le parece a la red de antes.
"""

import json
import os
import sys

import numpy as np
import torch

sys.path.insert(0, "trabajo/mejora")
os.chdir("trabajo/mejora")
from maestro import PUNTOS_AL_MEDIR, pon_notas
from mide_busca import abre_maestro

TODOS = 99  # más finales de los que deja una búsqueda


def abre_busquedas(nombre):
    busquedas = []
    for parte in range(4):
        with open(f"trabajo/ab/{nombre}{parte}.json") as f:
            busquedas += json.load(f)
    return busquedas


def apunta_notas(maestro, busquedas):
    """Deja en m, en cada final, la nota del maestro. Devuelve cuántos finales hay."""
    finales = [(b, final) for b in busquedas for final in b["l"]]
    dibujos = [
        dict(c=b["c"], f=np.array(b["b"] + final["p"], float)[:PUNTOS_AL_MEDIR])
        for b, final in finales
    ]
    for (_, final), nota in zip(finales, pon_notas(maestro, dibujos)):
        final["m"] = float(nota)
    return len(finales)


def mide(busquedas, regla, tope=TODOS):
    """Las medias de lo que elige la regla entre los `tope` finales de mejor nota de cada búsqueda.

    De cada final: n, la nota que se pone la red; r, cuánto lo reconoce ella; v, cuánto lo reconoce
    la de antes y si es lo primero que le parece; m, la nota del maestro.
    """
    elegidos = []
    for busqueda in busquedas:
        mejores = sorted(busqueda["l"], key=lambda final: -final["n"])[:tope]
        elegidos.append(max(mejores, key=regla))
    # si el dibujo era muy largo, la red de antes no lo miró y v es un 0
    de_antes = [e["v"] if isinstance(e["v"], list) else [0, 0] for e in elegidos]
    return (
        "maestro %.3f  bajo 1: %4.1f  ella la reconoce %.3f  la red de antes la reconoce %.1f %%"
        % (
            np.mean([e["m"] for e in elegidos]),
            100 * np.mean([e["m"] < 1 for e in elegidos]),
            np.mean([e["r"] for e in elegidos]),
            100 * np.mean([primero for _, primero in de_antes]),
        )
    )


def con_peso(k, piso):
    return lambda final: final["n"] + k * np.log(final["r"] + piso)


def main():
    maestro = abre_maestro("m4.pt")
    torch.set_num_threads(4)
    busquedas = abre_busquedas(sys.argv[1])
    finales = apunta_notas(maestro, busquedas)
    print(len(busquedas), "búsquedas,", finales / len(busquedas), "finales de media")

    print("nota sola      ", mide(busquedas, lambda final: final["n"]))
    print("reconocer solo ", mide(busquedas, lambda final: final["r"]))
    for k in (0.1, 0.2, 0.3, 0.5, 0.8, 1.2, 2):
        regla = con_peso(k, piso=0.02)
        entre_todos, entre_seis = mide(busquedas, regla), mide(busquedas, regla, tope=6)
        print("K %.1f          " % k, entre_todos, "| 6 mejores:", entre_seis)
    print()
    # el .05 que lleva la página no se probó aquella noche: medido después, en
    # registros/noche/regla/suelo.txt
    for piso, rotulo in ((0.02, "tope"), (0.1, "piso .1 tope")):
        for tope in (8, 12):
            for k in (0.5, 0.8, 1.2):
                print(rotulo, tope, "K", k, mide(busquedas, con_peso(k, piso), tope))


if __name__ == "__main__":
    main()
