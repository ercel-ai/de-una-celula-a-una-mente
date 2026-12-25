"""Una hoja para comparar redes a ojo: los mismos comienzos, terminados por cada una.

    python3 mira.py hoja.png 11,23,154 ahora-desarrollo:n1 g7-desarrollo:n1 g7-desarrollo:persona

Las cosas van por su número. Cada columna es lo que dejó termina.sh con ese nombre y qué final coge
de ahí: n1, n48 o persona. Los comienzos van en negro, y los finales, en azul.
"""

import sys

from PIL import Image, ImageDraw

from comun import abre_terminados

CASILLA = 200
ANCHO = 1600  # de la hoja: en cada fila entran los comienzos que quepan
ESCALA, MARGEN = 0.75, 4
NEGRO, AZUL = (30, 30, 30), (20, 80, 220)
BORDE, BORDE_PRIMERO = (200, 200, 200), (90, 90, 90)  # el de la primera columna, más oscuro


def pinta(pincel, x0, y0, empezado, final):
    puntos = empezado + final
    sitios = [(x0 + x * ESCALA + MARGEN, y0 + y * ESCALA + MARGEN) for x, y, _ in puntos]
    for i in range(1, len(puntos)):
        if not puntos[i][2]:
            color = NEGRO if i < len(empezado) else AZUL
            pincel.line([*sitios[i - 1], *sitios[i]], fill=color, width=2)


def main():
    salida, cosas, *columnas = sys.argv[1:]
    cosas = [int(cosa) for cosa in cosas.split(",")]
    nombres, cuales = zip(*(columna.split(":") for columna in columnas))
    terminados = [{x["i"]: x for x in abre_terminados(nombre)} for nombre in nombres]
    comienzos = [i for cosa in cosas for i, x in terminados[0].items() if x["c"] == cosa]

    por_fila = max(1, ANCHO // (CASILLA * len(columnas)))
    filas = -(-len(comienzos) // por_fila)
    imagen = Image.new("RGB", (CASILLA * len(columnas) * por_fila, CASILLA * filas), "white")
    pincel = ImageDraw.Draw(imagen)
    for puesto, i in enumerate(comienzos):
        for columna, (suyos, cual) in enumerate(zip(terminados, cuales)):
            x0 = (puesto % por_fila * len(columnas) + columna) * CASILLA
            y0 = puesto // por_fila * CASILLA
            final = suyos[i][cual] if cual == "persona" else suyos[i][cual]["p"]
            pinta(pincel, x0, y0, suyos[i]["b"], final)
            esquina = (x0 + CASILLA - 1, y0 + CASILLA - 1)
            borde = BORDE if columna else BORDE_PRIMERO
            pincel.rectangle([x0, y0, *esquina], outline=borde)
    imagen.save(salida)
    print(imagen.size)


if __name__ == "__main__":
    main()
