"""De los garabatos de Quick, Draw!, como los baja baja.sh, a matrices planas.

    python3 prep.py       lee raw/<nombre>.nd y deja npz/<clase>.npz; salta las que ya están

Cada npz lleva, de todos los dibujos de una clase, seguidos: X, los puntos (x, y), de 0 a 255; P, la
pluma, 1 en el primer punto de cada trazo, y L, cuántos puntos tiene cada dibujo. Se quitan los que
el juego no reconoció, los de menos de 4 puntos o más de 100 y los de más de 24 trazos. De cada
clase quedan, como mucho, los 84.000 primeros.
"""

import os
from multiprocessing import Pool

import numpy as np
import orjson

from clases import EN

POR_CLASE = 84000


def trazos_que_valen(dibujo):
    """Sus trazos, cada uno una matriz de puntos. Si hay cuatro o más, se quitan los de un punto."""
    pocos = len(dibujo) < 4
    return [np.array(trazo, dtype=np.int32).T for trazo in dibujo if len(trazo[0]) > 1 or pocos]


def prepara(clase):
    """Devuelve la clase, cuántos dibujos ha leído, cuántos reconoció el juego, cuántos quedan y
    cuántos puntos tienen de media."""
    puntos, plumas, largos = [], [], []
    leidos = reconocidos = 0
    with open(f"raw/{EN[clase]}.nd", "rb") as f:
        lineas = f.read().split(b"\n")[:-1]  # la última puede estar a medias
    for linea in lineas:
        leidos += 1
        dibujo = orjson.loads(linea)
        if not dibujo["recognized"]:
            continue
        reconocidos += 1
        trazos = trazos_que_valen(dibujo["drawing"])
        largo = sum(map(len, trazos))
        if not 4 <= largo <= 100 or len(trazos) > 24:
            continue
        pluma = np.zeros(largo, np.uint8)
        pluma[np.cumsum([0] + [len(trazo) for trazo in trazos[:-1]])] = 1
        puntos.append(np.concatenate(trazos).astype(np.uint8))
        plumas.append(pluma)
        largos.append(largo)
        if len(puntos) >= POR_CLASE:
            break
    largos = np.array(largos, np.int32)
    np.savez(f"npz/{clase}.npz", X=np.concatenate(puntos), P=np.concatenate(plumas), L=largos)
    return clase, leidos, reconocidos, len(largos), largos.mean()


if __name__ == "__main__":
    os.makedirs("npz", exist_ok=True)
    faltan = [clase for clase in range(len(EN)) if not os.path.exists(f"npz/{clase}.npz")]
    total = 0
    with Pool(4) as procesos:
        for clase, *cuentas in procesos.imap_unordered(prepara, faltan):
            total += cuentas[2]
            print(EN[clase], tuple(cuentas), flush=True)
    print("TOTAL", total)
