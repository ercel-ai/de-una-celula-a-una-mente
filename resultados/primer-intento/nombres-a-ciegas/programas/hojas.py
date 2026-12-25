"""Reparte los dibujos de una tanda entre los revisores y pinta sus hojas, sin nada que diga de
quién es cada uno.

    python3 hojas.py "otro azar"     o "un intento", o "entre 48"

Deja hojas/r0-1.png, r0-2.png... (el revisor y su hoja), hojas/nombres.txt, las 256 cosas entre las
que tenían que elegir, y claves.json: por cada revisor, en el orden de las casillas, el número del
comienzo y de quién es el dibujo.

Cada revisor ve dos dibujos de cada cosa, de dos comienzos distintos y de dos procedencias. Ninguno
ve dos finales del mismo comienzo.
"""

import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from tandas import TANDAS, finales, guarda_json, los_752, nombres

COMIENZOS_POR_COSA = 8
LADO, MARGEN = 230, 18  # de un dibujo, en píxeles
ESCALA = 4  # se pinta cuatro veces mayor y se encoge, para que las líneas salgan suaves
GRUESO = 2.6
COLUMNAS, FILAS = 6, 4
ANCHO, ALTO = 240, 262  # de una casilla
TINTA, MARCO, ROJO = 20, (190, 190, 190), (200, 30, 30)
LETRA = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


def reparte(nombre, comienzos):
    """De cada revisor, sus 188 dibujos: el comienzo y de quién es el final."""
    tanda = TANDAS[nombre]
    quienes = list(tanda.finales)
    azar = random.Random(tanda.semilla)
    por_cosa = {}
    for comienzo in comienzos:
        por_cosa.setdefault(comienzo["es"], []).append(comienzo)
    cosas = sorted(por_cosa)
    orden = {cosa: azar.sample(por_cosa[cosa], COMIENZOS_POR_COSA) for cosa in cosas}
    giro = {cosa: azar.randrange(len(quienes)) for cosa in cosas}
    mitad = tanda.revisores // 2
    if len(quienes) == 2:
        # el segundo dibujo es de la otra red, y el revisor con el que hace pareja ve lo contrario
        salto = [mitad + 1] * tanda.revisores
    else:
        salto = [1 if revisor < mitad else 3 for revisor in range(tanda.revisores)]
    repartidos = []
    for revisor in range(tanda.revisores):
        suyos = [
            (orden[cosa][lugar], quienes[(revisor + giro[cosa] + gira) % len(quienes)])
            for lugar, gira in (
                (revisor, 0),
                ((revisor + mitad) % tanda.revisores, salto[revisor]),
            )
            for cosa in cosas
        ]
        azar.shuffle(suyos)
        repartidos.append(suyos)
    return repartidos


def pinta(puntos, lado=LADO, margen=MARGEN):
    """Un dibujo, centrado y al tamaño de la casilla."""
    xs, ys = [p[0] for p in puntos], [p[1] for p in puntos]
    ancho, alto = max(xs) - min(xs), max(ys) - min(ys)
    escala = (lado - 2 * margen) / max(ancho, alto, 1)
    margen_x, margen_y = (lado - ancho * escala) / 2, (lado - alto * escala) / 2
    imagen = Image.new("L", (lado * ESCALA, lado * ESCALA), 255)
    pincel = ImageDraw.Draw(imagen)
    grueso = int(GRUESO * ESCALA)
    anterior = None
    for x, y, empieza in puntos:
        punto = (
            (margen_x + (x - min(xs)) * escala) * ESCALA,
            (margen_y + (y - min(ys)) * escala) * ESCALA,
        )
        if anterior and not empieza:
            pincel.line([anterior, punto], fill=TINTA, width=grueso)
            redondo = [c - grueso / 2 for c in punto] + [c + grueso / 2 for c in punto]
            pincel.ellipse(redondo, fill=TINTA)
        anterior = punto
    return imagen.resize((lado, lado), Image.LANCZOS)


def hoja(dibujos, primera, fichero):
    """Una hoja, con el número de cada casilla en rojo. `primera`, el de la primera, desde 0."""
    letra = ImageFont.truetype(LETRA, 17)
    imagen = Image.new("RGB", (COLUMNAS * ANCHO, FILAS * ALTO), "white")
    pincel = ImageDraw.Draw(imagen)
    for casilla, puntos in enumerate(dibujos):
        x, y = casilla % COLUMNAS * ANCHO, casilla // COLUMNAS * ALTO
        imagen.paste(pinta(puntos), (x + 5, y + 26))
        pincel.text((x + 8, y + 5), str(primera + casilla + 1), fill=ROJO, font=letra)
        pincel.rectangle([x, y, x + ANCHO - 1, y + ALTO - 1], outline=MARCO)
    imagen.save(fichero)


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in TANDAS:
        raise SystemExit(__doc__)
    tanda = sys.argv[1]
    comienzos = los_752()
    acabados = finales(tanda, comienzos)
    Path("hojas").mkdir(exist_ok=True)
    Path("hojas/nombres.txt").write_text(", ".join(sorted(nombres)), encoding="utf8")
    claves = []
    por_hoja = COLUMNAS * FILAS
    for revisor, suyos in enumerate(reparte(tanda, comienzos)):
        dibujos = [comienzo["b"] + acabados[quien][comienzo["i"]] for comienzo, quien in suyos]
        for desde in range(0, len(dibujos), por_hoja):
            fichero = f"hojas/r{revisor}-{desde // por_hoja + 1}.png"
            hoja(dibujos[desde : desde + por_hoja], desde, fichero)
        claves.append([[comienzo["i"], quien] for comienzo, quien in suyos])
    guarda_json("claves.json", {tanda: claves})
    print(len(claves), "revisores,", math.ceil(len(claves[0]) / por_hoja), "hojas cada uno")


if __name__ == "__main__":
    main()
