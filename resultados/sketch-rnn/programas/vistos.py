"""Busca cuántos de los dibujos de la prueba publicó Google entre los de aprender de sketch-rnn.

    python3 vistos.py     deja vistos.json

Hacen falta los dibujos que publicó para ella (`python3 baja.py dibujos`). Vienen simplificados de
otra manera y a otro tamaño, así que se comparan solo el principio y el final de cada trazo, con
los dos dibujos puestos a la misma medida.

vistos.json: n, cuántos dibujos hay de cada cosa en cada parte (train, valid y test); r, por cada
comienzo de la prueba (su i), a qué distancia queda el que más se le parece, sobre 255, y en qué
parte está. Un 999 es que ninguno tiene el mismo número de trazos. Hasta qué distancia se dan
por el mismo dibujo lo pone cuenta.py.
"""

from multiprocessing import Pool

import numpy as np

from comun import cosas_comunes, guarda_json, lee_json


def extremos(xy, principios, finales):
    """El primer y el último punto de cada trazo, con el dibujo pegado al origen y su lado mayor a
    255. `principios` y `finales` son números de punto."""
    esquina = xy.min(0)
    lado = max((xy.max(0) - esquina).max(), 1e-6)
    puntos = np.r_[xy[principios].ravel(), xy[finales].ravel()]
    return puntos * 255 / lado - np.tile(esquina * 255 / lado, 2 * len(principios))


def extremos_nuestro(dibujo):
    """(trazos, extremos) de uno de los nuestros, con puntos [x, y, empieza]."""
    xy = np.array([punto[:2] for punto in dibujo])
    principios = np.nonzero([punto[2] for punto in dibujo])[0]
    finales = np.r_[principios[1:] - 1, len(xy) - 1]
    return len(principios), extremos(xy, principios, finales)


def fin_de_trazos(pasos):
    """En qué filas acaba un trazo. Los de Google traen una fila por paso: dx, dy y si después
    levanta el lápiz."""
    finales = np.nonzero(pasos[:, 2])[0]
    if len(finales) and finales[-1] != len(pasos) - 1:
        finales = np.r_[finales, len(pasos) - 1]
    return finales


def busca_cosa(cosa):
    """Compara los dibujos de la prueba de una cosa con todos los que publicó Google de ella.
    Devuelve su nombre y lo que va en vistos.json: su n y sus r."""
    por_trazos = {}  # los nuestros, según cuántos trazos tienen
    parecido = {}
    for comienzo in lee_json("comienzos.json")["prueba"]:
        if comienzo["f"] == cosa.fichero:
            trazos, suyos = extremos_nuestro(comienzo["d"])
            por_trazos.setdefault(trazos, []).append((comienzo["i"], suyos))
            parecido[comienzo["i"]] = (999.0, "")
    partes = np.load(f"dibujos-google/{cosa.fichero}.npz", allow_pickle=True, encoding="latin1")
    cuantos = {}
    for parte in ("train", "valid", "test"):
        dibujos = partes[parte]
        cuantos[parte] = len(dibujos)
        for pasos in dibujos:
            finales = fin_de_trazos(pasos)
            if len(finales) not in por_trazos:
                continue
            xy = np.cumsum(np.vstack([[0, 0], pasos[:, :2]]).astype("f8"), 0)
            # la primera fila es la distancia del origen al primer punto o del primero al segundo,
            # según el fichero: se prueban las dos lecturas
            for puntos, ultimos in ((xy, finales + 1), (xy[1:], finales)):
                principios = np.r_[0, ultimos[:-1] + 1]
                if principios[-1] >= len(puntos):
                    continue
                de_google = extremos(puntos, principios, ultimos)
                for i, nuestro in por_trazos[len(finales)]:
                    distancia = np.abs(de_google - nuestro).max()
                    if distancia < parecido[i][0]:
                        parecido[i] = (float(distancia), parte)
    return cosa.fichero, cuantos, parecido


if __name__ == "__main__":
    cuantos, parecidos = {}, {}
    with Pool(4) as procesos:
        for fichero, suyos, parecido in procesos.imap_unordered(busca_cosa, cosas_comunes()):
            parecidos.update(parecido)
            cuantos[fichero] = suyos
            distancias = [round(distancia, 1) for distancia, _ in parecido.values()]
            print(fichero, suyos, distancias, flush=True)
    guarda_json("vistos.json", dict(n=cuantos, r=parecidos))
