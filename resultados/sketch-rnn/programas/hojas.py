"""Pinta las hojas que vieron los revisores, sin nada que diga quién dibujó cada cosa.

    python3 hojas.py [semilla]   deja ciego/p00.png, p01.png... con parejas, ciego/v00.png... con
                                 dibujos sueltos para ponerles nota, y las claves en claves/

En una pareja, las dos terminan el mismo comienzo; quién va a la izquierda se echa a suertes. Van
mezcladas las de 48 contra 48, las de un intento y las de la nuestra con 48 contra un intento de la
suya. En las de nota van mezclados los de las dos y los de las personas.

claves/parejas.json, en el orden de las casillas: i, el comienzo; c, la cosa; q, qué se compara
(48, 1 o "48 contra 1"); izq, quién va a la izquierda. claves/notas.json: i, c y q, quién dibujó.
"""

import math
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw

from comun import DIBUJO, guarda_json, importa, lee_json

sys.path.append(str(DIBUJO / "fuente" / "datos"))  # hojas_noche usa clases.py, que está ahí
hojas_noche = importa(DIBUJO / "fuente" / "noche" / "hojas.py")

LADO = 230  # de cada dibujo de una pareja, en píxeles
ESCALA = 2  # se pinta al doble y se encoge, para que las líneas salgan suaves
COLUMNAS, FILAS = 3, 6  # parejas por hoja
POR_HOJA = COLUMNAS * FILAS
ANCHO_PAREJA, ALTO_PAREJA = 2 * LADO + 20, LADO + 8
NOTAS_POR_HOJA = 64
FONDO, MARCO, SEPARACION = (8, 6, 30), (120, 120, 170), (60, 60, 100)
NARANJA = (255, 170, 90)

# por cada comparación, qué campo de terminados.json se pinta de cada una
FINALES = {
    "48": {"nuestra": "nuestra48", "suya": "suya48"},
    "1": {"nuestra": "nuestra1", "suya": "suya1"},
    "48 contra 1": {"nuestra": "nuestra48", "suya": "suya1"},
}
CON_NOTA = ("nuestra1", "nuestra48", "suya1", "suya48", "persona")
SEMILLA = 2612  # la del reparto


def al_doble(*medidas):
    """De píxeles de la hoja acabada a píxeles de la imagen en que se pinta."""
    return [ESCALA * medida for medida in medidas]


def hoja_de_parejas(parejas, primera, azar, fichero):
    """Pinta una hoja y devuelve sus claves. `primera`: el número de su primera casilla, desde 0"""
    tamano = al_doble(COLUMNAS * ANCHO_PAREJA, FILAS * ALTO_PAREJA)
    imagen = Image.new("RGB", tuple(tamano), FONDO)
    pincel = ImageDraw.Draw(imagen)
    claves, rotulos = [], []
    for casilla, (terminado, comparacion) in enumerate(parejas):
        orden = ("nuestra", "suya") if azar.random() < 0.5 else ("suya", "nuestra")
        claves.append(dict(i=terminado["i"], c=terminado["c"], q=comparacion, izq=orden[0]))
        x = casilla % COLUMNAS * ANCHO_PAREJA
        y = casilla // COLUMNAS * ALTO_PAREJA
        pincel.rectangle(al_doble(x, y, x + 2 * LADO, y + LADO), outline=MARCO)
        pincel.line(al_doble(x + LADO, y, x + LADO, y + LADO), fill=SEPARACION)
        for x_dibujo, quien in zip((x, x + LADO), orden):
            dibujo = dict(b=terminado["b"], p=terminado[FINALES[comparacion][quien]])
            hojas_noche.celda(pincel, dibujo, x_dibujo, y, LADO)
        rotulos.append((x + 34, y + 3, terminado["es"], hojas_noche.F))
        rotulos.append((x + 4, y + 1, str(primera + casilla + 1), hojas_noche.G))
    imagen = imagen.resize((imagen.width // ESCALA, imagen.height // ESCALA), Image.LANCZOS)
    pincel = ImageDraw.Draw(imagen)
    for x, y, texto, tipo_de_letra in rotulos:
        pincel.text((x, y), texto, fill=NARANJA, font=tipo_de_letra)
    imagen.save(fichero)
    return claves


def main(semilla=SEMILLA):
    terminados = lee_json("terminados.json")
    Path("ciego").mkdir(exist_ok=True)
    azar = random.Random(semilla)

    # de cada cosa, los dos primeros comienzos con 48 y el primero con las otras dos comparaciones
    parejas = []
    for terminado in terminados:
        if terminado["n"] < 2:
            parejas.append((terminado, "48"))
        if terminado["n"] == 0:
            parejas += [(terminado, "1"), (terminado, "48 contra 1")]
    azar.shuffle(parejas)
    claves = []
    for desde in range(0, len(parejas), POR_HOJA):
        fichero = f"ciego/p{desde // POR_HOJA:02d}.png"
        claves += hoja_de_parejas(parejas[desde : desde + POR_HOJA], desde, azar, fichero)
    guarda_json("claves/parejas.json", claves)

    # de cada cosa, el primer comienzo terminado por cada quien
    sueltos = [
        dict(b=terminado["b"], p=terminado[quien], c=terminado["c"], q=quien, i=terminado["i"])
        for terminado in terminados
        if terminado["n"] == 0
        for quien in CON_NOTA
    ]
    azar.shuffle(sueltos)
    for desde in range(0, len(sueltos), NOTAS_POR_HOJA):
        fichero = f"ciego/v{desde // NOTAS_POR_HOJA:02d}.png"
        hojas_noche.hoja(sueltos[desde : desde + NOTAS_POR_HOJA], fichero)
    guarda_json("claves/notas.json", [dict(i=x["i"], c=x["c"], q=x["q"]) for x in sueltos])

    print(
        f"{len(parejas)} parejas {math.ceil(len(parejas) / POR_HOJA)} hojas;",
        f"{len(sueltos)} notas {math.ceil(len(sueltos) / NOTAS_POR_HOJA)} hojas",
    )


if __name__ == "__main__":
    main(*(int(semilla) for semilla in sys.argv[1:]))
