"""Saca del grupo de examen (nunca entrenado) 100 dibujos por clase.

    python3 saca.py

Los 20 primeros son los del examen de 5.120. Y, para enseñarlos, saca 4 dibujos de entrenamiento de
cada clase, al azar con semilla fija. Lee los npz de prep.py y deja, donde se lance:
examen25600.bin, con cada dibujo como: clase, número de puntos n, 2n bytes de x e y, y n de pluma, y
muestra.json: por clase, cuatro dibujos [los puntos [x, y], la pluma: 1 donde empieza un trazo].
"""

import json
from multiprocessing import Pool

import numpy as np

CARPETA = __file__.rsplit("/", 2)[0]
APARTADOS = 1000  # los últimos de cada clase, que no se entrenan

azar = np.random.default_rng(1)
DE_EXAMEN = [azar.permutation(APARTADOS)[:100] for _ in range(256)]
azar = np.random.default_rng(7)
DE_APRENDER = [azar.random(4) for _ in range(256)]


def saca_clase(k):
    datos = np.load(CARPETA + f"/npz/{k}.npz")
    largos = datos["L"].astype(np.int64)
    X = datos["X"]
    P = datos["P"]
    principios = np.concatenate([[0], np.cumsum(largos)])
    aprenden = len(largos) - APARTADOS
    examen = bytearray()
    for i in DE_EXAMEN[k] + aprenden:
        n = min(int(largos[i]), 255)
        desde = principios[i]
        hasta = desde + n
        examen += bytes([k, n]) + X[desde:hasta].tobytes()
        examen += P[desde:hasta].astype(np.uint8).tobytes()
    muestra = []
    for i in (DE_APRENDER[k] * aprenden).astype(int):
        dibujo = slice(principios[i], principios[i + 1])
        muestra.append([X[dibujo].astype(int).tolist(), P[dibujo].astype(int).tolist()])
    return bytes(examen), muestra


with Pool(4) as procesos:
    clases = procesos.map(saca_clase, range(256))
with open("examen25600.bin", "wb") as fichero:
    fichero.write(b"".join(examen for examen, _ in clases))
with open("muestra.json", "w") as fichero:
    json.dump([muestra for _, muestra in clases], fichero)
