"""Los 256 comienzos de la prueba a ciegas entre la primera red y la nueva.

    python3 arranques_ab2.py       lee arr.json y deja arr2.json, donde se lance

Todos son de personas, de dibujos del examen que ninguna de las dos ha visto, y ninguno de los que
sirvieron para fijar la regla (arr.json). Son como los de arranques_ab.py, que dice qué lleva cada
uno.
"""

import json
import sys

import numpy as np

sys.path[:0] = ["trabajo/mejora"]
from arranques_ab import comienzos_del_examen

SEMILLA = 2412240400

if __name__ == "__main__":
    with open("arr.json") as f:
        usados = {comienzo["n"] for comienzo in json.load(f)}
    comienzos = comienzos_del_examen(np.random.default_rng(SEMILLA % 2**31), 256, usados)
    with open("arr2.json", "w") as f:
        json.dump(comienzos, f)
    print(len(comienzos))
