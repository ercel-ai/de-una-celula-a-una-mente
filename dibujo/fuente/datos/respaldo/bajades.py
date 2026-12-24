"""Baja los descartados: dibujos que el juego de Google NO reconoció.

    python3 bajades.py

Los coge del principio de cada fichero de Google; la red nunca los ha visto, porque se quitaron al
preparar los datos. Deja desc/descartados.json donde se lance: de cada clase, 20 dibujos, en trazos,
cada uno [las x, las y]. Escribe cuántos de los leídos eran descartados.
"""

import json
import sys
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, __file__.rsplit("/", 2)[0])
from clases import EN

SITIO = "https://storage.googleapis.com/quickdraw_dataset/full/simplified/"
POR_CLASE = 20
TROZO = 600_000  # bytes que se piden cada vez
TOPE = 6_000_000


def baja_trozo(clase, desde):
    """Las líneas enteras de un trozo del fichero de la clase, un dibujo en cada una."""
    peticion = urllib.request.Request(
        SITIO + urllib.parse.quote(EN[clase]) + ".ndjson",
        headers={"Range": f"bytes={desde}-{desde + TROZO - 1}"},
    )
    lineas = urllib.request.urlopen(peticion, timeout=60).read().split(b"\n")
    return lineas[1 if desde else 0 : -1]


def baja_clase(clase):
    """Devuelve: hasta 20 descartados, cuántos dibujos ha leído y cuántos eran descartados."""
    descartados = []
    leidos = 0
    desde = 0
    while len(descartados) < POR_CLASE and desde < TOPE:
        for linea in baja_trozo(clase, desde):
            dibujo = json.loads(linea)
            leidos += 1
            if not dibujo["recognized"]:
                descartados.append(dibujo["drawing"])
        desde += TROZO
    return descartados[:POR_CLASE], leidos, len(descartados)


with ThreadPoolExecutor(4) as hilos:
    clases = list(hilos.map(baja_clase, range(256)))
json.dump([dibujos for dibujos, _, _ in clases], open("desc/descartados.json", "w"))
total = sum(leidos for _, leidos, _ in clases)
print(
    min(len(dibujos) for dibujos, _, _ in clases),
    sum(descartados for _, _, descartados in clases) / total,
    "descartados sobre leídos",
    total,
)
