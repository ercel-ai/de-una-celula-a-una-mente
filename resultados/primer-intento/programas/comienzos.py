"""Aparta los comienzos: los de desarrollo, los de la prueba y los de las tres flojas.

    python3 comienzos.py       deja comienzos.json

Salen del último millar de dibujos de cada cosa, que no se ha usado nunca para aprender, quitando
los 100 del examen, de donde salieron todas las pruebas anteriores. Hacen falta los npz que deja
dibujo/fuente/datos/prep.py. Con la misma semilla sale el mismo fichero, byte a byte: su huella
está en PROTOCOLO.md.

comienzos.json: {"desarrollo": [...], "prueba": [...], "flojas": [...]}. De cada comienzo:
    i   su número: 1000 por el de la cosa, más su puesto en el último millar
    c, es, f   la cosa: su número, su nombre en español y su nombre en los ficheros de Google, o
        nada si Google no publicó red de ella
    n   el puesto entre los de su cosa y su grupo: 0, 1, 2...
    d   el dibujo entero de la persona, de 0 a 255
    k   de cuántos de sus puntos es el comienzo: la primera cuarta parte de lo pintado
"""

import json

import numpy as np

from rutas import DATOS, DE_SKETCH, DIBUJO, importa, nombres
from comun import cosas_comunes

SEMILLA = 24122026
RESERVADOS = 1000  # los últimos de cada cosa
DEL_EXAMEN = 100  # de esos, los que ya se usaron
PUNTOS = range(7, 101)  # los que puede tener un dibujo
FLOJAS = {"bicicleta", "coche", "dragón"}

puntos_del_comienzo = importa(DE_SKETCH / "comienzos.py").puntos_del_comienzo


def puestos_del_examen():
    """Por cada cosa, los puestos del último millar que se llevó el examen. Es el sorteo de
    dibujo/fuente/datos/prep.py, repetido."""
    azar = np.random.default_rng(1)
    return [set(azar.permutation(RESERVADOS)[:DEL_EXAMEN].tolist()) for _ in nombres]


def abre_cosa(cosa):
    """Una función que da uno de los dibujos reservados de una cosa, por su puesto."""
    datos = np.load(DIBUJO / "fuente" / "datos" / "npz" / f"{cosa}.npz")
    largos = datos["L"].astype(np.int64)
    principios = np.r_[0, np.cumsum(largos)]
    xy, pluma = datos["X"], datos["P"]
    primero = len(largos) - RESERVADOS

    def dibujo(puesto):
        desde, hasta = principios[primero + puesto], principios[primero + puesto + 1]
        empieza = (pluma[desde:hasta] == 1).astype(int)
        empieza[0] = 1  # el primer punto siempre empieza un trazo
        puntos = zip(xy[desde:hasta], empieza)
        return [[float(x), float(y), int(nuevo)] for (x, y), nuevo in puntos]

    return dibujo


def aparta(semilla, gastados):
    """Lo que se guarda en comienzos.json. `gastados`: por cada cosa, los puestos que no valen."""
    de_google = {cosa.numero: cosa.fichero for cosa in cosas_comunes()}
    azar = np.random.default_rng(semilla)
    comienzos = {"desarrollo": [], "prueba": [], "flojas": []}
    for cosa, nombre in enumerate(nombres):
        cuantos = {
            "desarrollo": 4,
            "prueba": 8 if cosa in de_google else 4,
            "flojas": 40 if nombre in FLOJAS else 0,
        }
        dibujo = abre_cosa(cosa)
        sorteados = [int(puesto) for puesto in azar.permutation(RESERVADOS)]
        quedan = iter([puesto for puesto in sorteados if puesto not in gastados[cosa]])
        for grupo, total in cuantos.items():
            elegidos = 0
            while elegidos < total:
                puesto = next(quedan)
                entero = dibujo(puesto)
                if len(entero) not in PUNTOS:
                    continue
                comienzos[grupo].append(
                    dict(
                        i=cosa * 1000 + puesto,
                        c=cosa,
                        es=nombre,
                        f=de_google.get(cosa),
                        n=elegidos,
                        d=entero,
                        k=puntos_del_comienzo(entero),
                    )
                )
                elegidos += 1
    return comienzos


if __name__ == "__main__":
    comienzos = aparta(SEMILLA, puestos_del_examen())
    with open("comienzos.json", "w", encoding="utf8") as fichero:
        json.dump(comienzos, fichero, ensure_ascii=False)
    print({grupo: len(lista) for grupo, lista in comienzos.items()})
