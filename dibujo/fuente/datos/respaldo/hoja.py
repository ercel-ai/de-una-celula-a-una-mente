"""Hojas de dibujos con su nombre debajo, para mirarlos.

    python3 hoja.py

Lee, donde se lance, muestra.json, de saca.py, y m240.json, de muestra.js. Deja tres láminas:
h_apr.png, un dibujo de aprender por clase; h_exa.png, los 240 del examen, y h_fa.png, los fallos,
con lo que era y lo que dijo.
"""

import json
import sys

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, __file__.rsplit("/", 2)[0])
from clases import ES

LETRA = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 9)
BLANCO = (255, 255, 255)
NEGRO = (0, 0, 0)
ROJO = (180, 0, 0)


def hoja(dibujos, salida, por_fila=20, celda=76):
    """dibujos: (trazos, nombre), con cada trazo x, y, x, y…, de 0 a 255. celda: su ancho."""
    alto = celda + 10  # debajo va el nombre
    lado = celda - 6
    filas = -(-len(dibujos) // por_fila)
    lamina = Image.new("RGB", (por_fila * celda, filas * alto), BLANCO)
    lapiz = ImageDraw.Draw(lamina)
    for k, (trazos, nombre) in enumerate(dibujos):
        izquierda = k % por_fila * celda + 3
        arriba = k // por_fila * alto + 2
        for trazo in trazos:
            puntos = [
                (izquierda + x * lado / 256, arriba + y * lado / 256)
                for x, y in zip(trazo[::2], trazo[1::2])
            ]
            if len(puntos) > 1:
                lapiz.line(puntos, fill=NEGRO, width=1)
        lapiz.text((izquierda, arriba + lado), nombre[:14], fill=ROJO, font=LETRA)
    lamina.save(salida)


def en_trazos(puntos, pluma):
    """De puntos seguidos, [x, y], y su pluma, 1 donde empieza un trazo, a trazos x, y, x, y…"""
    trazos = []
    for (x, y), empieza in zip(puntos, pluma):
        if empieza == 1 or not trazos:
            trazos.append([])
        trazos[-1] += [x, y]
    return trazos


def main():
    aprender = json.load(open("muestra.json"))
    hoja([(en_trazos(*aprender[c][0]), ES[c]) for c in range(256)], "h_apr.png")
    examen = json.load(open("m240.json"))
    hoja([(caso["t"], ES[caso["c"]]) for caso in examen["m"]], "h_exa.png")
    # r[4]: las tres primeras respuestas con el dibujo entero
    fallos = [(caso["t"], ES[caso["c"]] + ">" + ES[caso["r"][4][0]]) for caso in examen["fa"]]
    hoja(fallos, "h_fa.png", 8, 140)


if __name__ == "__main__":
    main()
