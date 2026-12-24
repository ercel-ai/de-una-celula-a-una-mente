"""Los dibujos, como fotos de 28x28 en grises: lo que ven el juez y las búsquedas de parecidos.

    from raster import clase, examen, pinta, pintaf

Necesita pinta.so junto a este fichero: gcc -O3 -march=native -shared -fPIC raster.c -o pinta.so -lm

Unos dibujos son tres matrices: X, los puntos, x e y, de 0 a 255; P, la pluma, 1 en el primer punto
de cada trazo, y O, dónde empieza cada dibujo y, al final, dónde acaba el último. Las fotos salen en
una matriz de dibujos x 784, de 0 a 255.
"""

import ctypes
from pathlib import Path

import numpy as np

AQUI = Path(__file__).parent
EXAMEN = AQUI / "../../../registros/examen/25600/examen25600.bin"
CASILLAS = 28 * 28

pintor = ctypes.CDLL(f"{AQUI.absolute()}/pinta.so")


def direccion(matriz):
    return matriz.ctypes.data_as(ctypes.c_void_p)


def clase(k):
    """Los dibujos de una clase, X, P y O, de los npz de prep.py."""
    datos = np.load(AQUI.parent / f"npz/{k}.npz")
    principios = np.concatenate([[0], np.cumsum(datos["L"].astype(np.int64))])
    return datos["X"].astype(np.uint8), datos["P"].astype(np.uint8), principios


def pinta(X, P, O, ids, f=1.0, g=0.7):
    """Las fotos de los dibujos ids. f: qué parte de lo pintado se ve.

    g: medio ancho de la línea, en puntos de la foto.
    """
    fotos = np.zeros((len(ids), CASILLAS), np.uint8)
    X = np.ascontiguousarray(X)
    P = np.ascontiguousarray(P)
    ids = np.asarray(ids, np.int64)
    pintor.pinta(
        direccion(X),
        direccion(P),
        direccion(O),
        direccion(ids),
        ctypes.c_int64(len(ids)),
        ctypes.c_float(f),
        ctypes.c_float(g),
        direccion(fotos),
    )
    return fotos


def pintaf(XY, P, O, g=0.7):
    """Las fotos de todos los dibujos, con coordenadas en coma flotante: los que hace la red."""
    cuantos = len(O) - 1
    fotos = np.zeros((cuantos, CASILLAS), np.uint8)
    XY = np.ascontiguousarray(XY, np.float32)
    P = np.ascontiguousarray(P, np.uint8)
    O = np.asarray(O, np.int64)
    pintor.pintaf(
        direccion(XY),
        direccion(P),
        direccion(O),
        ctypes.c_int64(cuantos),
        ctypes.c_float(g),
        direccion(fotos),
    )
    return fotos


def fotos_de_la_red(dibujos, g=0.7):
    """Lo mismo con cada dibujo como una lista de [x, y, empieza trazo]."""
    xy = np.array([punto[:2] for dibujo in dibujos for punto in dibujo], np.float32)
    pluma = np.array([1 if p[2] else 0 for dibujo in dibujos for p in dibujo], np.uint8)
    return pintaf(xy, pluma, np.cumsum([0] + [len(dibujo) for dibujo in dibujos]), g)


def examen(f=EXAMEN):
    """Los dibujos apartados, 100 de cada clase: X, seguidas x e y; P; O, y la clase de cada uno.

    En el fichero, cada dibujo es: clase, número de puntos n, 2n bytes de X y n de P.
    """
    datos = np.fromfile(f, np.uint8)
    puntos, plumas, clases, largos = [], [], [], [0]
    i = 0
    while i < len(datos):
        n = int(datos[i + 1])
        pluma = i + 2 + 2 * n
        clases.append(int(datos[i]))
        puntos.append(datos[i + 2 : pluma])
        plumas.append(datos[pluma : pluma + n])
        largos.append(n)
        i = pluma + n
    principios = np.cumsum(largos).astype(np.int64)
    return np.concatenate(puntos), np.concatenate(plumas), principios, np.array(clases)
