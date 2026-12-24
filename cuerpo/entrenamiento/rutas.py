"""Dónde está cada cosa, en la carpeta donde se trabaja (con motor/, cuerpo/ y mon/) y en la que se
entrega (entrenamiento/, con las fuentes de la pieza en ../fuentes/). Lo usan tabla.py,
empaqueta.py y genera_datos.py; no se lanza solo.

MOTOR: el motor compilado, red.h y RED.json. FUENTES: los .js de la pieza. SALIDA: donde se deja
datos.js. Las tres acaban en /.
"""

import json
import os

AQUI = os.path.dirname(os.path.abspath(__file__)) + "/"
hay = lambda carpeta: os.path.isdir(AQUI + carpeta)
MOTOR = AQUI + ("motor/" if hay("motor") else "")
FUENTES = AQUI + ("cuerpo/" if hay("cuerpo") else "../fuentes/")
SALIDA = AQUI + ("cuerpo/" if hay("cuerpo") else "../")

# donde puede estar un fichero, por orden de preferencia
CARPETAS = (
    "motor/",
    "registros/medidas_nuevas/",
    "registros/",
    "",
    "mon/",
    "registros/medidas_nuevas/montaje/",
)


def busca(*nombres):
    """La ruta del primero que exista, con cualquiera de esos nombres."""
    for nombre in nombres:
        for carpeta in CARPETAS:
            if os.path.exists(AQUI + carpeta + nombre):
                return AQUI + carpeta + nombre
    raise FileNotFoundError(nombres)


def lee(*nombres):
    """Lo que dice un JSON."""
    with open(busca(*nombres), encoding="utf8") as f:
        return json.load(f)
