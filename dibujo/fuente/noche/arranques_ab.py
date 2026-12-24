"""Los 256 comienzos con los que se fijó la regla de elegir, comparando la primera red y la nueva.

    python3 arranques_ab.py        deja arr.json donde se lance

128 son de personas, sacados de los dibujos del examen, que ninguna de las dos redes ha visto; los
otros 128 son figuras hechas a regla y con temblor (arranques.py). De cada comienzo:
    n      su nombre: p y el número del dibujo en el examen, o f y su puesto en la lista
    tipo   "persona" o "figura"
    c      la clase; -1 en las figuras
    red    los puntos, [x, y, empieza trazo]
"""

import json
import sys

import numpy as np

sys.path[:0] = ["trabajo/mejora", "trabajo/datosweb2", "trabajo/"]
import arranques
from raster import examen

DE_PERSONAS = 128
TOTAL = 256


def comienzos_del_examen(azar, cuantos, usados=()):
    """Comienzos de dibujos del examen, sacados al azar. No repite los nombres ya usados."""
    puntos, pluma, principios, clases = examen()
    comienzos = []
    for i in azar.permutation(len(clases)):
        desde, hasta = principios[i], principios[i + 1]
        xy = puntos[2 * desde : 2 * hasta].reshape(-1, 2).astype(float)
        empieza = (pluma[desde:hasta] == 1).astype(int)
        empieza[0] = 1
        nombre = f"p{i}"
        if not 6 < len(empieza) <= arranques.MAX_PUNTOS or nombre in usados:
            continue
        xy = arranques.coloca(xy, azar)
        corte = arranques.donde_corta(xy, empieza, azar)
        red = arranques.en_lista(xy, empieza)[:corte]
        comienzos.append(dict(n=nombre, tipo="persona", c=int(clases[i]), red=red))
        if len(comienzos) == cuantos:
            break
    return comienzos


if __name__ == "__main__":
    azar = np.random.default_rng(240124)
    comienzos = comienzos_del_examen(azar, DE_PERSONAS)
    while len(comienzos) < TOTAL:
        xy, empieza = arranques.figura(azar)
        red = arranques.en_lista(xy, empieza)
        comienzos.append(dict(n=f"f{len(comienzos)}", tipo="figura", c=-1, red=red))
    with open("arr.json", "w") as f:
        json.dump(comienzos, f)
    print(len(comienzos))
