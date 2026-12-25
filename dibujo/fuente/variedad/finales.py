"""Cómo se leen los finales que guarda el entrenador con --saca (../entrenador/premio.h).

    from finales import lee

De cada final: comienzo, su número; cosa, de 0 a 255; empezado, cuántos puntos ya estaban; acaba, si
acabó en 100 puntos; las tres notas del premio, nota, reconoce y foto; se_aleja, cuánto se aparta de lo
que haría la red de --ref, y puntos, una matriz de x, y y empieza trazo. Van seguidos los de un mismo
comienzo.
"""

import struct
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "premio"))

import comun  # noqa: F401  deja a mano raster.py y clases.py

FINALES = 16  # de cada comienzo
ENTEROS, NOTAS = "<5i", "<4f"
CABECERA = struct.calcsize(ENTEROS) + struct.calcsize(NOTAS)


def lee(fichero):
    datos = Path(fichero).read_bytes()
    finales = []
    sitio = 0
    while sitio < len(datos):
        comienzo, cosa, empezado, largo, acaba = struct.unpack_from(ENTEROS, datos, sitio)
        notas = struct.unpack_from(NOTAS, datos, sitio + struct.calcsize(ENTEROS))
        sitio += CABECERA
        puntos = np.frombuffer(datos, np.float32, 3 * largo, sitio).reshape(largo, 3)
        sitio += puntos.nbytes
        nota, reconoce, foto, se_aleja = notas
        finales.append(
            dict(
                comienzo=comienzo,
                cosa=cosa,
                empezado=empezado,
                acaba=acaba,
                nota=nota,
                reconoce=reconoce,
                foto=foto,
                se_aleja=se_aleja,
                puntos=puntos,
            )
        )
    return finales
