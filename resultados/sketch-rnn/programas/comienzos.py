"""Saca los comienzos de los dibujos de personas del examen, como manda PROTOCOLO.md.

    python3 comienzos.py       deja comienzos.json

De los 100 dibujos que hay de cada cosa en el examen, los cuatro primeros son para los ajustes de
sketch-rnn. Para la prueba, los ocho primeros a partir del número 30 que tengan entre 7 y 100
puntos y no hayan salido en las pruebas a ciegas de antes.

comienzos.json: {"ajuste": [...], "prueba": [...]}. De cada comienzo:
    i   su número entre los 25.600 dibujos del examen
    c, f, es   la cosa: su número, su nombre en los ficheros de Google y su nombre en español
    n   el puesto entre los de su cosa: 0, 1, 2...
    d   el dibujo entero de la persona, de 0 a 255
    k   de cuántos de sus puntos es el comienzo
"""

import json

import numpy as np

from comun import DIBUJO, RESPALDO, cosas_comunes, guarda_json, importa

POR_COSA = 100
PARTE_QUE_SE_VE = 0.25  # del largo de lo pintado
# de qué puestos se sacan y cuántos
GRUPOS = {"ajuste": (range(0, 4), 4), "prueba": (range(30, 100), 8)}


def puntos_del_comienzo(dibujo):
    """Con cuántos puntos se llega a la primera cuarta parte de lo pintado. Al menos, 2."""
    xy = np.array([punto[:2] for punto in dibujo])
    empieza = np.array([punto[2] for punto in dibujo])
    pintado = np.hypot(*np.diff(xy, axis=0).T) * (empieza[1:] == 0)
    recorrido = np.r_[0, np.cumsum(pintado)]
    llega = recorrido >= PARTE_QUE_SE_VE * recorrido[-1] - 1e-6
    return max(int(np.argmax(llega)) + 1, 2)


def usados_a_ciegas(dibujos):
    """Los números de los que ya salieron en las pruebas a ciegas de antes."""
    # el ensayo: los 128 que sorteó dibujo/fuente/noche/arranques_ab.py
    sorteo = np.random.default_rng(240124).permutation(len(dibujos))
    ensayo = [int(i) for i in sorteo if 6 < len(dibujos[i][1]) <= 100][:128]
    # la prueba: 256, con nombres como p6106
    with open(DIBUJO / "registros" / "noche" / "a-ciegas" / "arr2.json", encoding="utf8") as f:
        prueba = [int(x["n"].removeprefix("p")) for x in json.load(f)]
    return {*ensayo, *prueba}


def saca_comienzos():
    """Lo que se guarda en comienzos.json."""
    dibujos = importa(RESPALDO / "juez_np.py").examen()  # [(cosa, puntos)]
    cosa_de = np.array([cosa for cosa, _ in dibujos])
    usados = usados_a_ciegas(dibujos)
    comienzos = {grupo: [] for grupo in GRUPOS}
    for cosa in cosas_comunes():
        numeros = np.nonzero(cosa_de == cosa.numero)[0]  # los de sus dibujos en el examen
        assert len(numeros) == POR_COSA
        for grupo, (puestos, cuantos) in GRUPOS.items():
            elegidos = []
            for puesto in puestos:
                i = int(numeros[puesto])
                dibujo = [[float(x), float(y), int(empieza)] for x, y, empieza in dibujos[i][1]]
                dibujo[0][2] = 1  # el primer punto siempre empieza un trazo
                if grupo == "prueba" and (not 7 <= len(dibujo) <= 100 or i in usados):
                    continue
                elegidos.append(
                    dict(
                        i=i,
                        c=cosa.numero,
                        f=cosa.fichero,
                        es=cosa.nombre,
                        n=len(elegidos),
                        d=dibujo,
                        k=puntos_del_comienzo(dibujo),
                    )
                )
                if len(elegidos) == cuantos:
                    break
            assert len(elegidos) == cuantos, (cosa, grupo, len(elegidos))
            comienzos[grupo] += elegidos
    return comienzos


if __name__ == "__main__":
    comienzos = saca_comienzos()
    guarda_json("comienzos.json", comienzos)
    print(
        {grupo: len(lista) for grupo, lista in comienzos.items()},
        "puntos del comienzo",
        np.mean([x["k"] for x in comienzos["prueba"]]),
        "del dibujo",
        np.mean([len(x["d"]) for x in comienzos["prueba"]]),
    )
