"""Lo que comparten los programas: usan los de resultados/primer-intento/programas/ con los datos de
aquí.

Leen lo que necesitan de la carpeta donde se lanzan y, si ahí no está, de los datos guardados
(resultados/variedad/). Escriben siempre en la carpeta donde se lanzan.

Cómo se llaman las redes en los ficheros:
    antes    la segunda, la de antes de practicar con premio
    ahora    la tercera, que practicó con premio y se repetía. Era la de la página el día de la prueba
    nueva    la cuarta, que cobró también por no repetirse. Es la de la página desde entonces
"""

import os
import sys
from pathlib import Path

AQUI = Path(__file__).absolute().parents[1]  # resultados/variedad
PRIMER_INTENTO = AQUI.parent / "primer-intento"
os.environ["DATOS"] = str(AQUI)  # lo miran rutas.py y comun.js
sys.path.insert(0, str(PRIMER_INTENTO / "programas"))

import numpy as np

import rutas
from rutas import DE_SKETCH, guarda_json, importa, lee_json, nombres  # noqa: F401

DIBUJO = rutas.DIBUJO
SORTEOS = 10000  # de las cosas, para los márgenes
LAS_256, LAS_94, CONTRA_GOOGLE = "las 256 cosas", "las 94 comunes", "contra Google"


def extremos(sorteados, decimales=1):
    """Los dos del margen del 95 %."""
    return [round(float(x), decimales) for x in np.percentile(sorteados, [2.5, 97.5])]


def signos(por_cosa):
    """En cuántas cosas sube, queda igual y baja."""
    return dict(
        suben=int((por_cosa > 0).sum()),
        igual=int((por_cosa == 0).sum()),
        bajan=int((por_cosa < 0).sum()),
    )


def cambian(por_cosa, cuanto):
    """Las cosas que ganan o pierden `cuanto` dibujos o más, y cuántos."""
    orden = np.argsort(-abs(por_cosa), kind="stable")
    return {
        nombre: {
            nombres[cosa]: int(por_cosa[cosa]) for cosa in orden if signo * por_cosa[cosa] >= cuanto
        }
        for nombre, signo in (("ganan", 1), ("pierden", -1))
    }
