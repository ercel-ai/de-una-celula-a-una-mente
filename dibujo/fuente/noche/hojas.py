"""Pinta las hojas que puntúan los revisores: 64 dibujos en ocho filas, sin decir de quién son.

    python3 hojas.py hojas1 11 ar1.json te0.json te1.json      carpeta, semilla y listas

De arranques.py coge los dibujos de personas, y de termina.js y termina2.js, los finales de la red.
Los baraja, deja fuera los que no llenan una hoja y escribe en la carpeta h000.png, h001.png... y
clave.json, los dibujos en el orden de las hojas. Lo que había va en blanco, y lo que se añadió, en
azul.
"""

import json
import os
import random
import sys

sys.path.insert(0, "trabajo/")
from clases import ES
from PIL import Image, ImageDraw, ImageFont

LETRAS = "/usr/share/fonts/truetype/dejavu/"
F = ImageFont.truetype(LETRAS + "DejaVuSans.ttf", 15)  # el nombre de la cosa
G = ImageFont.truetype(LETRAS + "DejaVuSans-Bold.ttf", 18)  # los números
POR_HOJA = 64

FONDO = (8, 6, 30)
BORDE = (70, 70, 120)
ROTULO = (255, 170, 90)
BLANCO = (240, 240, 240)
AZUL = (90, 170, 255)


def celda(d, x, ox, oy, L=200, S=2):
    """Pinta un dibujo en su casilla.

    d: el pincel. x: el dibujo; b, los puntos que había, y p, los añadidos. ox, oy: la esquina de
    la casilla, y L, su lado, en puntos de la hoja acabada. S: cuántas veces más grande se pinta.
    """
    puntos = x["b"] + x["p"]
    xs = [punto[0] for punto in puntos]
    ys = [punto[1] for punto in puntos]
    escala = min(1.05, (L - 26) / max(max(xs) - min(xs), max(ys) - min(ys), 1))
    centro_x = (min(xs) + max(xs)) / 2
    centro_y = (min(ys) + max(ys)) / 2
    anterior = None
    for j, punto in enumerate(puntos):
        aqui = (
            S * (ox + L / 2 + (punto[0] - centro_x) * escala),
            S * (oy + 18 + (L - 18) / 2 + (punto[1] - centro_y) * escala),  # arriba va el rótulo
        )
        color = BLANCO if j < len(x["b"]) else AZUL
        if anterior and not punto[2]:
            d.line([anterior, aqui], fill=color, width=2 * S)
        else:
            d.ellipse([aqui[0] - S, aqui[1] - S, aqui[0] + S, aqui[1] + S], fill=color)
        anterior = aqui


def hoja(l, sal, L=200, C=8, rot=True):
    """Pinta una hoja en un PNG.

    l: los dibujos, como en celda(), con c, la clase. sal: el fichero. L: el lado de cada casilla.
    C: cuántas por fila. rot: si se pone el nombre de la cosa.
    """
    S = 2  # se pinta al doble y se encoge, para que las líneas queden suaves
    filas = -(-len(l) // C)
    paso = L + 4  # de una casilla a la siguiente
    margen = 26  # a la izquierda, para los números de fila
    imagen = Image.new("RGB", (S * (margen + C * paso), S * (4 + filas * paso)), FONDO)
    pincel = ImageDraw.Draw(imagen)
    esquinas = [(margen + (i % C) * paso, 2 + (i // C) * paso) for i in range(len(l))]
    for (ox, oy), dibujo in zip(esquinas, l):
        pincel.rectangle([S * ox, S * oy, S * (ox + L), S * (oy + L)], outline=BORDE)
        celda(pincel, dibujo, ox, oy, L)
    imagen = imagen.resize((imagen.width // S, imagen.height // S), Image.LANCZOS)
    pincel = ImageDraw.Draw(imagen)
    if rot:
        for (ox, oy), dibujo in zip(esquinas, l):
            nombre = ES[dibujo["c"]] if dibujo["c"] >= 0 else ""
            pincel.text((ox + 5, oy + 2), nombre, fill=ROTULO, font=F)
    for i in range(filas):
        pincel.text((6, 2 + i * paso + L // 2 - 8), str(i + 1), fill=ROTULO, font=G)
    imagen.save(sal)


def main():
    carpeta, semilla = sys.argv[1], int(sys.argv[2])
    dibujos = []
    for lista in sys.argv[3:]:
        with open(lista) as f:
            # de los comienzos solo valen los de personas; los finales de la red llevan k
            dibujos += [x for x in json.load(f) if x["t"] == "persona" or "k" in x]
    random.Random(semilla).shuffle(dibujos)
    dibujos = dibujos[: len(dibujos) // POR_HOJA * POR_HOJA]
    os.makedirs(carpeta, exist_ok=True)
    with open(carpeta + "/clave.json", "w") as f:
        json.dump(dibujos, f)
    for desde in range(0, len(dibujos), POR_HOJA):
        fichero = f"{carpeta}/h{desde // POR_HOJA:03d}.png"
        hoja(dibujos[desde : desde + POR_HOJA], fichero)
    print(len(dibujos), len(dibujos) // POR_HOJA)


if __name__ == "__main__":
    main()
