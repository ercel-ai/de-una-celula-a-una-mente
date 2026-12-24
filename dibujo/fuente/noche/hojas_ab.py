"""Pinta las hojas de la prueba a ciegas entre la primera red y la nueva.

    python3 hojas_ab.py final vieja2.json n3b.json

Los argumentos son la carpeta que deja y lo que dejó visitante.js con cada red, primero la vieja. En
la carpeta hace dos juegos:
    v00.png...   los dibujos de las dos redes, mezclados, para ponerles nota de 0 a 3
    p00.png...   parejas con el mismo comienzo, izquierda y derecha al azar, para elegir una
y las claves, que cuenta.py lee después de votar: clave-valorar.json (q, de qué red es cada dibujo)
y clave-parejas.json (izq, qué red va a la izquierda).
"""

import json
import os
import random
import sys

sys.path[:0] = ["trabajo/mejora", "trabajo/"]
from clases import ES
from hojas import FONDO, POR_HOJA, ROTULO, F, G, celda, hoja
from PIL import Image, ImageDraw

LADO = 230  # de cada dibujo de una pareja
ANCHO = 2 * LADO + 20  # de una pareja a la siguiente
ALTO = LADO + 8
COLUMNAS, FILAS = 3, 6
S = 2  # se pinta al doble y se encoge, para que las líneas queden suaves


def hoja_de_parejas(parejas, primera, azar, fichero):
    """Pinta unas parejas (vieja, nueva), numeradas desde `primera`. Devuelve sus claves."""
    imagen = Image.new("RGB", (S * COLUMNAS * ANCHO, S * FILAS * ALTO), FONDO)
    pincel = ImageDraw.Draw(imagen)
    claves, rotulos = [], []
    for i, (vieja, nueva) in enumerate(parejas):
        nueva_a_la_izquierda = azar.random() < 0.5
        claves.append(dict(a=vieja["a"], izq="nueva" if nueva_a_la_izquierda else "vieja"))
        x, y = i % COLUMNAS * ANCHO, i // COLUMNAS * ALTO
        medio = x + LADO
        pincel.rectangle(
            [S * x, S * y, S * (x + 2 * LADO), S * (y + LADO)], outline=(120, 120, 170)
        )
        pincel.line([S * medio, S * y, S * medio, S * (y + LADO)], fill=(60, 60, 100))
        dibujos = (nueva, vieja) if nueva_a_la_izquierda else (vieja, nueva)
        for dibujo, izquierda, sangria in zip(dibujos, (x, medio), (34, 6)):
            celda(pincel, dibujo, izquierda, y, LADO)
            rotulos.append((izquierda + sangria, y + 3, dibujo["c"], F))
        rotulos.append((x + 4, y + 1, str(primera + i), G))
    imagen = imagen.resize((imagen.width // S, imagen.height // S), Image.LANCZOS)
    pincel = ImageDraw.Draw(imagen)
    for x, y, texto, letra in rotulos:
        pincel.text((x, y), texto, fill=ROTULO, font=letra)
    imagen.save(fichero)
    return claves


def cuantas_hojas(cuantos, por_hoja):
    return -(-cuantos // por_hoja)


def main():
    carpeta = sys.argv[1]
    listas = []
    for fichero in sys.argv[2:4]:
        with open(fichero) as f:
            listas.append(json.load(f))
    viejas, nuevas = listas
    assert [x["a"] for x in viejas] == [x["a"] for x in nuevas]
    os.makedirs(carpeta, exist_ok=True)
    azar = random.Random(7)

    sueltos = [
        dict(b=x["b"], p=x["p"], c=ES.index(x["c"]), q=red, a=x["a"])
        for red, lista in (("vieja", viejas), ("nueva", nuevas))
        for x in lista
    ]
    azar.shuffle(sueltos)
    with open(carpeta + "/clave-valorar.json", "w") as f:
        json.dump(sueltos, f)
    for h in range(cuantas_hojas(len(sueltos), POR_HOJA)):
        hoja(sueltos[h * POR_HOJA : (h + 1) * POR_HOJA], f"{carpeta}/v{h:02d}.png")

    parejas = list(zip(viejas, nuevas))
    azar.shuffle(parejas)
    claves = []
    en_hoja = COLUMNAS * FILAS
    for h in range(cuantas_hojas(len(parejas), en_hoja)):
        suyas = parejas[h * en_hoja : (h + 1) * en_hoja]
        claves += hoja_de_parejas(suyas, h * en_hoja + 1, azar, f"{carpeta}/p{h:02d}.png")
    with open(carpeta + "/clave-parejas.json", "w") as f:
        json.dump(claves, f)
    print(
        len(sueltos),
        "valorar en",
        cuantas_hojas(len(sueltos), POR_HOJA),
        "hojas;",
        len(parejas),
        "parejas en",
        cuantas_hojas(len(parejas), en_hoja),
    )


if __name__ == "__main__":
    main()
