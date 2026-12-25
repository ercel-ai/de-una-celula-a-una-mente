"""Pinta las hojas que vieron los revisores: los dos finales de cada comienzo, uno al lado del otro.

    python3 parejas.py carpeta semilla "nombre;ficheroA:final;ficheroB:final;cuántas" ...

Cada comparación lleva un nombre, qué final se coge para la A y cuál para la B, y cuántos comienzos
por cosa. Un final es un fichero sin el .json y uno de sus campos: t-nueva-prueba:n1, lo que dejó
termina.sh con un intento, o n48; o terminados/prueba:nueva1, lo guardado. Van todas mezcladas, y
quién va a la izquierda se echa a suertes. Con qué se llamó está en ORDENES.md.

En la carpeta deja p00.png, p01.png..., con 18 parejas por hoja, y al lado, carpeta-clave.json: por
casilla, en el orden de las hojas, q, la comparación; i, el comienzo; c, la cosa, e izq, A o B, quién
va a la izquierda. A los revisores no se les da. Con cuenta.py se cuentan los votos.

Hacen falta Pillow y las letras DejaVu.
"""

import json
import random
import sys
from pathlib import Path

from PIL import Image, ImageDraw

from rutas import DE_SKETCH, DIBUJO, importa, lee_json, nombres

sys.path.append(str(DIBUJO / "fuente" / "datos"))  # hojas.py usa clases.py, que está ahí
de_google = importa(DE_SKETCH / "hojas.py")  # las medidas y los colores de la hoja
celda = de_google.hojas_noche.celda
LADO, POR_HOJA, COLUMNAS, FILAS = 230, 18, 3, 6
ANCHO, ALTO = de_google.ANCHO_PAREJA, de_google.ALTO_PAREJA


def abre(final):
    """Por cada comienzo, (cosa, puntos del comienzo, puntos que se añaden)."""
    fichero, campo = final.split(":")
    if "/" in fichero:
        fichero, grupo = fichero.split("/")
        casos = lee_json(f"{fichero}.json")[grupo]
    else:
        casos = [caso for parte in range(4) for caso in lee_json(f"{fichero}-{parte}.json")]
    return {
        caso["i"]: (
            caso["c"],
            caso["b"],
            caso[campo]["p"] if isinstance(caso[campo], dict) else caso[campo],
        )
        for caso in casos
        if campo in caso
    }


def parejas_de(comparacion):
    """Las de una comparación: de cada cosa, sus primeros comienzos, por número."""
    nombre, de_a, de_b, por_cosa = comparacion.split(";")
    finales_a, finales_b = abre(de_a), abre(de_b)
    llevamos = dict.fromkeys(range(len(nombres)), 0)
    parejas = []
    for i in sorted(finales_a.keys() & finales_b.keys()):
        cosa, empezado, final_a = finales_a[i]
        _, empezado_b, final_b = finales_b[i]
        llevamos[cosa] += 1
        if llevamos[cosa] <= int(por_cosa):
            dibujos = {"A": dict(b=empezado, p=final_a), "B": dict(b=empezado_b, p=final_b)}
            parejas.append(dict(q=nombre, i=i, c=cosa, dibujos=dibujos))
    return parejas


def pinta_hoja(parejas, primera, azar, fichero):
    """Pinta una hoja y devuelve su parte de la clave. `primera`: cuántas casillas van delante."""
    al_doble = de_google.al_doble  # se pinta al doble y se encoge, para que quede suave
    imagen = Image.new("RGB", tuple(al_doble(COLUMNAS * ANCHO, FILAS * ALTO)), de_google.FONDO)
    pincel = ImageDraw.Draw(imagen)
    clave, rotulos = [], []
    for casilla, pareja in enumerate(parejas):
        orden = "AB" if azar.random() < 0.5 else "BA"
        clave.append(dict(q=pareja["q"], i=pareja["i"], c=pareja["c"], izq=orden[0]))
        x, y = casilla % COLUMNAS * ANCHO, casilla // COLUMNAS * ALTO
        pincel.rectangle(al_doble(x, y, x + 2 * LADO, y + LADO), outline=de_google.MARCO)
        pincel.line(al_doble(x + LADO, y, x + LADO, y + LADO), fill=de_google.SEPARACION)
        for x_dibujo, quien in zip((x, x + LADO), orden):
            celda(pincel, pareja["dibujos"][quien], x_dibujo, y, LADO)
        rotulos.append((x + 34, y + 3, nombres[pareja["c"]], de_google.hojas_noche.F))
        rotulos.append((x + 4, y + 1, str(primera + casilla + 1), de_google.hojas_noche.G))
    encogida = (imagen.width // de_google.ESCALA, imagen.height // de_google.ESCALA)
    imagen = imagen.resize(encogida, Image.LANCZOS)
    pincel = ImageDraw.Draw(imagen)
    for x, y, texto, letra in rotulos:
        pincel.text((x, y), texto, fill=de_google.NARANJA, font=letra)
    imagen.save(fichero)
    return clave


def main(carpeta, semilla, comparaciones):
    azar = random.Random(int(semilla))
    parejas = [pareja for comparacion in comparaciones for pareja in parejas_de(comparacion)]
    azar.shuffle(parejas)
    Path(carpeta).mkdir(parents=True, exist_ok=True)
    clave = []
    for hoja, desde in enumerate(range(0, len(parejas), POR_HOJA)):
        suyas = parejas[desde : desde + POR_HOJA]
        clave += pinta_hoja(suyas, desde, azar, f"{carpeta}/p{hoja:02d}.png")
    with open(f"{carpeta}-clave.json", "w", encoding="utf8") as fichero:
        json.dump(clave, fichero)
    print(len(parejas), "parejas", -(-len(parejas) // POR_HOJA), "hojas")


if __name__ == "__main__":
    if len(sys.argv) < 4:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
