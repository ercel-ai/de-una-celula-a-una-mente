"""Lo que cuenta el LEEME y no estaba en las cuentas del día de la prueba.

    python3 detalles.py       deja detalles.json

Sale de los aciertos del juez y de los votos guardados:
    cosas que bajan      todas, con cuántos dibujos de cuatro pierden, a la primera y con 48. En
                         juez.json solo están las diez primeras
    las 94 y las demás   de los 1.024, cuántos se reconocen de cada 100 en las cosas que también
                         tiene Google y en las otras
    redes de Google      lo mismo contra sketch-rnn, según si su red de esa cosa es de las grandes
                         (1.024 de ancho) o de las pequeñas
    en las dos tablas    cuántos comienzos están entre los 1.024 y entre los 752
    votos por cosa       en bicicleta, coche y dragón, los votos a la nueva y a la de antes
"""

import json

import numpy as np

from prueba import FLOJAS, LAS_256, LAS_94, SEMILLA, media_y_margen
from rutas import DATOS, comun, lee_json, nombres

ANCHO_DE_LAS_GRANDES = 1024


def de_cada_100(suyos, cuales):
    return {quien: round(100 * float(lista[cuales].mean()), 1) for quien, lista in suyos.items()}


def abre(grupo):
    """La cosa de cada comienzo y, por cada quien, sus aciertos."""
    aciertos = lee_json("aciertos.json")[grupo]
    numeros = aciertos.pop("i")
    suyos = {quien: np.array(lista, float) for quien, lista in aciertos.items()}
    return numeros, np.array(numeros) // 1000, suyos


def cosas_que_bajan(cosa_de, cambio):
    por_cosa = {cosa: int(cambio[cosa_de == cosa].sum()) for cosa in range(len(nombres))}
    return {nombres[cosa]: suma for cosa, suma in por_cosa.items() if suma < 0}


def segun_su_red(cosa_de, suyos, azar):
    with open(DATOS.parent / "sketch-rnn" / "elegidas.json", encoding="utf8") as fichero:
        redes = json.load(fichero)
    ancho = {cosa.numero: redes[cosa.fichero]["n"] for cosa in comun.cosas_comunes()}
    es_grande = np.array([ancho[cosa] == ANCHO_DE_LAS_GRANDES for cosa in cosa_de])
    cuentas = {}
    for nombre, cuales in (("grandes", es_grande), ("pequeñas", ~es_grande)):
        cuentas[nombre] = dict(
            comienzos=int(cuales.sum()),
            reconoce=de_cada_100(suyos, cuales),
            diferencias={
                f"{una} menos {otra}": media_y_margen(
                    (suyos[una] - suyos[otra])[cuales], cosa_de[cuales], azar
                )
                for una, otra in (("nueva1", "google1"), ("nueva48", "google48"))
            },
        )
    return cuentas


def votos_por_cosa():
    parejas = lee_json("a-ciegas/votos/flojas.json")["parejas"]
    cuentas = {}
    for cosa in FLOJAS:
        for intentos in ("1", "48"):
            suyos = [
                voto
                for pareja in parejas
                if nombres[pareja["c"]] == cosa and pareja["q"] == f"flojas a {intentos}"
                for voto in pareja["votos"]
            ]
            cuentas.setdefault(cosa, {})[intentos] = [suyos.count(1), suyos.count(-1)]
    return cuentas


if __name__ == "__main__":
    numeros, cosa_de, suyos = abre(LAS_256)
    numeros_94, cosa_de_94, suyos_94 = abre(LAS_94)
    entre_las_94 = np.isin(cosa_de, cosa_de_94)
    cuentas = {
        "cosas que bajan": {
            n: cosas_que_bajan(cosa_de, suyos[f"nueva{n}"] - suyos[f"ahora{n}"]) for n in (1, 48)
        },
        "las 94 y las demás": {
            "las 94": de_cada_100(suyos, entre_las_94),
            "las otras 162": de_cada_100(suyos, ~entre_las_94),
        },
        "redes de Google": segun_su_red(cosa_de_94, suyos_94, np.random.default_rng(SEMILLA)),
        "en las dos tablas": len(set(numeros) & set(numeros_94)),
        "votos por cosa": votos_por_cosa(),
    }
    with open("detalles.json", "w", encoding="utf8") as fichero:
        json.dump(cuentas, fichero, ensure_ascii=False, indent=1)
    print(json.dumps(cuentas, ensure_ascii=False, indent=1))
