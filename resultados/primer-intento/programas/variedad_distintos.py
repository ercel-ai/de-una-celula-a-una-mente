"""Cuánto se distinguen los dibujos de la misma cosa cuando cada uno parte de otro comienzo.

    python3 variedad_distintos.py      deja variedad-distintos.json

variedad.py compara 16 finales de un mismo comienzo con 16 dibujos enteros de personas, que no
comparten nada, y parte de la diferencia viene de ahí. Aquí todos juegan igual: por cada cosa, los
cuatro comienzos de la prueba, terminados por quien los empezó y por cada red. La distancia es la
misma. Se midió después de la prueba y no estaba en el protocolo.
"""

from itertools import groupby

from prueba import LAS_256, reparte
from rutas import guarda_json, lee_json
from variedad import media

QUIENES = ("persona", "ahora1", "nueva1", "ahora48", "nueva48")

if __name__ == "__main__":
    dibujos = sorted(reparte(lee_json("terminados.json"))[LAS_256], key=lambda x: x["c"])
    cosas = [list(suyos) for _, suyos in groupby(dibujos, key=lambda x: x["c"])]
    assert {len(suyos) for suyos in cosas} == {4}
    cuentas = {
        quien: media([[x["b"] + x[quien] for x in suyos] for suyos in cosas]) for quien in QUIENES
    }
    guarda_json("variedad-distintos.json", cuentas)
    print(cuentas)
