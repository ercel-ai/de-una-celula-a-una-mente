"""Cuánto se distinguen los finales de un mismo comienzo: si la red repite siempre el mismo dibujo.

    python3 distancias.py           vuelve a medir los dibujos guardados. Deja variedad.json. Hace
                                    falta un compilador de C
    python3 distancias.py junta     antes, junta en dieciseis-intentos.json y ocho-de-48.json lo que
                                    dejaron variedad.js (v-nueva-0.json...) y variedad48.js
                                    (v48-nueva-0.json...) con las tres redes

La distancia es la de resultados/primer-intento/programas/variedad.py: 1 menos el coseno de las fotos
de 28x28, de media entre todas las parejas. 0 es el mismo dibujo y 1, nada en común. Se mide de dos
maneras, siempre desde el primer comienzo de cada una de las 256 cosas:
    un intento   dieciséis finales, sin elegir. Es la de las condiciones
    entre 48     ocho finales, cada uno elegido entre 48, que es lo que se ve en la página

variedad.json, de cada manera: la media de cada red; cuánto sube la nueva sobre la de ahora, con su
margen; qué parte recupera de lo que se perdió desde la de antes, de cada 100; en cuántas cosas sube
y baja, y en cuántas pasa a la de antes. En cosas, las distancias [antes, ahora, nueva], una a una.
"""

import json
import sys

import numpy as np

from aqui import SORTEOS, extremos, guarda_json, lee_json, nombres, signos
from rutas import lee_partes
from variedad import NPZ, de_personas, distancia, media

REDES = ("antes", "ahora", "nueva")
MANERAS = {"un intento": ("dieciseis-intentos.json", "v"), "entre 48": ("ocho-de-48.json", "v48")}
SEMILLA = 2512


def mide(casos):
    """La distancia de cada cosa, por su número."""
    por_cosa = {caso["c"]: distancia([caso["b"] + r for r in caso["r"]]) for caso in casos}
    assert len(por_cosa) == len(casos) == len(nombres)
    return np.array([por_cosa[cosa] for cosa in range(len(nombres))], float)


def cuenta(antes, ahora, nueva):
    sorteos = np.random.default_rng(SEMILLA).integers(0, len(nueva), (SORTEOS, len(nueva)))
    sube, perdido = nueva - ahora, antes - ahora
    sorteado = sube[sorteos].mean(1)
    partes = 100 * sorteado / perdido[sorteos].mean(1)
    return dict(
        media={red: round(float(x.mean()), 3) for red, x in zip(REDES, (antes, ahora, nueva))},
        diferencia=[round(float(sube.mean()), 3), *extremos(sorteado, 3)],
        recupera=[round(100 * float(sube.mean() / perdido.mean())), *map(round, extremos(partes))],
        cosas_que=signos(sube),
        mas_que_antes=int((nueva > antes).sum()),
        ahora_menos_que_antes=int((ahora < antes).sum()),
        cosas={
            nombre: [round(float(x[cosa]), 4) for x in (antes, ahora, nueva)]
            for cosa, nombre in enumerate(nombres)
        },
    )


def main():
    cuentas = {}
    for manera, (fichero, prefijo) in MANERAS.items():
        if sys.argv[1:] == ["junta"]:
            guarda_json(fichero, {red: lee_partes(f"{prefijo}-{red}") for red in REDES})
        dibujos = lee_json(fichero)
        cuentas[manera] = cuenta(*(mide(dibujos[red]) for red in REDES))
    # sin los dibujos de personas, que no van en el repositorio, vale lo que se midió con ellos
    if NPZ.exists():
        cuentas["personas"] = media(de_personas())
    else:
        cuentas["personas"] = lee_json("variedad.json")["personas"]
    guarda_json("variedad.json", cuentas, indent=1)
    for manera in MANERAS:
        contado = {campo: x for campo, x in cuentas[manera].items() if campo != "cosas"}
        print(manera, json.dumps(contado, ensure_ascii=False))


if __name__ == "__main__":
    if sys.argv[1:] not in ([], ["junta"]):
        raise SystemExit(__doc__)
    main()
