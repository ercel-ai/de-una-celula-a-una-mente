"""Comienzos de dibujos de personas para que la red los termine y los revisores pongan nota.

    python3 comienzos_de_valorar.py quinta ar5.json          los 1.464 de la quinta tanda
    python3 comienzos_de_valorar.py bicis b2.json 72 230     solo bicicletas: semilla y cuántas

Salen de los dibujos de aprender, trabajo/npz/<clase>.npz, nunca de los 1.000 últimos de cada cosa.
La quinta tanda lee además flojas_cosas.json, el de esta carpeta. De cada comienzo:
    a   su número
    c   la clase, de 0 a 255
    i   qué dibujo de los de su clase es
    b   los puntos del comienzo, [x, y, empieza trazo]
    p   los que puso después la persona
Y en la quinta tanda:
    quien     quién lo termina: g4 y g2, las redes de premio-4 y premio-2; n3, la de antes; persona
    general   si es de los 800 de cosas al azar, los que se comparan con las tandas de antes
Con bicis deja también b2-per.json: los primeros, como los terminó la persona.
"""

import json
import sys
from pathlib import Path

import numpy as np

from comun import BICICLETA, COCHE, DRAGON
import arranques
from arranques import clase_al_azar, dibujo_de_persona, donde_corta, en_lista

PUNTOS = range(7, 101)  # los dibujos con más o con menos no valen
PARTE_QUE_SE_VE = 0.25  # de lo pintado, en los que se cortan como en las pruebas a ciegas
DE_PERSONA = 0.4  # de las bicicletas, las que van también como las terminó la persona


def primera_cuarta_parte(xy, empieza):
    """Con cuántos puntos se llega a ella. Al menos dos, y nunca el dibujo entero."""
    pasos = np.hypot(*(xy[1:] - xy[:-1]).T) * (empieza[1:] == 0)
    pintado = np.r_[0, np.cumsum(pasos)]
    llega = int(np.argmax(pintado >= PARTE_QUE_SE_VE * pintado[-1] - 1e-6)) + 1
    return min(max(llega, 2), len(empieza) - 1)


def haz_comienzo(azar, numero, clase, como_en_las_pruebas):
    """como_en_las_pruebas: con qué probabilidad se corta por la cuarta parte de lo pintado. Los
    demás se cortan como en las cuatro primeras tandas."""
    while True:
        xy, empieza, cual = dibujo_de_persona(azar, clase)
        if len(empieza) in PUNTOS:
            break
    if azar.random() < como_en_las_pruebas:
        corte = primera_cuarta_parte(xy, empieza)
    else:
        corte = donde_corta(xy, empieza, azar)
    puntos = en_lista(xy, empieza)
    return dict(a=numero, c=clase, i=cual, b=puntos[:corte], p=puntos[corte:])


def encargos_de_la_quinta(azar):
    """Parejas de clase y quién la termina: con más de lo que peor salía."""
    flojas = json.loads(Path(__file__).with_name("flojas_cosas.json").read_text())
    red_y_persona = ("g4", "n3", "persona")
    encargos = [
        (clase_al_azar(azar), ("g4", "g4", "n3") + (("persona",) if i < 300 else ()))
        for i in range(800)
    ]
    encargos += [(BICICLETA, ("g4", "g2", "n3", "n3", "persona"))] * 120
    encargos += [(BICICLETA, ("persona",))] * 150
    encargos += [(COCHE, red_y_persona)] * 80
    encargos += [(DRAGON, ("g4", "g2", "n3", "persona"))] * 80
    encargos += [(clase, red_y_persona) for clase in flojas if clase != DRAGON for _ in range(6)]
    # por clases, para no abrir dos veces el mismo fichero
    return sorted(encargos, key=lambda encargo: encargo[0])


def quinta(salida):
    azar = np.random.default_rng(5551)
    comienzos = []
    for numero, (clase, quien) in enumerate(encargos_de_la_quinta(azar)):
        if len(arranques.abiertas) >= arranques.CLASES_ABIERTAS:
            arranques.abiertas.clear()
        comienzo = haz_comienzo(azar, numero, clase, 0.5)
        general = quien[:3] == ("g4", "g4", "n3")
        comienzos.append(dict(**comienzo, quien=quien, general=general))
    guarda(comienzos, salida)
    print(len(comienzos), sum(len(comienzo["quien"]) for comienzo in comienzos))


def bicis(salida, semilla, cuantas):
    azar = np.random.default_rng(int(semilla))
    comienzos = [haz_comienzo(azar, a, BICICLETA, 0.6) for a in range(int(cuantas))]
    guarda(comienzos, salida)
    de_persona = [
        dict(t="persona", a=-1, aa=x["a"], c=BICICLETA, b=x["b"], p=x["p"])
        for x in comienzos[: int(DE_PERSONA * len(comienzos))]
    ]
    guarda(de_persona, salida.removesuffix(".json") + "-per.json")


def guarda(lista, fichero):
    with open(fichero, "w") as f:
        json.dump(lista, f)


if __name__ == "__main__":
    cual, *resto = sys.argv[1:]
    {"quinta": quinta, "bicis": bicis}[cual](*resto)
