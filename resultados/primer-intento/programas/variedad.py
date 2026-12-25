"""Cuánto se distinguen 16 intentos del mismo comienzo, y 16 dibujos de personas de la misma cosa.

    python3 variedad.py nombre...      deja variedad.json

De cada nombre lee nombre-0.json a nombre-3.json, de variedad.js. Lo de las personas necesita los
npz que deja dibujo/fuente/datos/prep.py; si no están, se salta. Hace falta un compilador de C.

La distancia entre dos dibujos es 1 menos el coseno de sus fotos de 28x28, las que ve el juez: 0 es
el mismo dibujo y 1, nada en común. Se hace la media de todas las parejas de los 16 y luego la de
las 256 cosas. variedad.json: por cada nombre, la distancia y cuántas cosas.
"""

import json
import sys

import numpy as np

from rutas import DIBUJO, RESPALDO, importa, lee_partes, nombres

juez_np = importa(RESPALDO / "juez_np.py")

RESERVADOS = 1000  # los últimos dibujos de cada cosa: no se usaron para aprender
CUANTOS = 16
SEMILLA = 16
LADO = 170  # el de los dibujos en la página
NPZ = DIBUJO / "fuente" / "datos" / "npz"


def distancia(dibujos):
    """La media entre todas las parejas de estos dibujos."""
    fotos = juez_np.fotos(dibujos).astype(np.float32)
    fotos /= np.maximum(np.linalg.norm(fotos, axis=1, keepdims=True), 1e-6)
    cosenos = fotos @ fotos.T
    n = len(fotos)
    return 1 - (cosenos.sum() - n) / (n * (n - 1))  # sin la de cada uno consigo mismo


def media(grupos):
    distancias = [distancia(dibujos) for dibujos in grupos]
    return [round(float(np.mean(distancias)), 3), len(distancias)]


def a_la_pagina(xy, pluma):
    """Un dibujo de los npz, centrado y con 170 de lado mayor."""
    xy = xy.astype(float)
    esquina = xy.min(0)
    lados = np.ptp(xy, axis=0)
    escala = LADO / max(lados.max(), 1)
    xy = (xy - esquina) * escala + 6 + 0.5 * (244 - lados * escala)
    return [[x, y, int(empieza == 1)] for (x, y), empieza in zip(xy, pluma)]


def de_personas():
    """Por cada cosa, 16 dibujos sorteados entre los reservados."""
    azar = np.random.default_rng(SEMILLA)
    for cosa in range(len(nombres)):
        datos = np.load(NPZ / f"{cosa}.npz")
        xy, pluma = datos["X"], datos["P"]
        principios = np.r_[0, np.cumsum(datos["L"].astype(np.int64))]
        primero = len(principios) - 1 - RESERVADOS
        dibujos = []
        for puesto in primero + azar.choice(RESERVADOS, CUANTOS, replace=False):
            suyo = slice(principios[puesto], principios[puesto + 1])
            dibujos.append(a_la_pagina(xy[suyo], pluma[suyo]))
        yield dibujos


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    cuentas = {}
    for nombre in sys.argv[1:]:
        casos = lee_partes(nombre)
        cuentas[nombre] = media([[c["b"] + puntos for puntos in c["r"]] for c in casos])
    if NPZ.exists():
        cuentas["personas"] = media(de_personas())
    else:
        print(f"No está {NPZ}: sin los dibujos de personas")
    with open("variedad.json", "w", encoding="utf8") as fichero:
        json.dump(cuentas, fichero)
    print(cuentas)
