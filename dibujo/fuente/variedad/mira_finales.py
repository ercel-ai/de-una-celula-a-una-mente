"""Una hoja con lo que deja tanda.sh, para mirarlo. Los comienzos van en negro, y los finales, en azul.

    python3 mira_finales.py hoja.png finales.bin 11,23,154 [comienzos]
    python3 mira_finales.py hoja.png finales.bin 11 notas

Las cosas van por su número. Lo primero es una fila por comienzo, con sus 16 finales, uno de cada cosa
si no se dice cuántos: así se ve si se repite. Lo segundo son todos los de una cosa, de mejor a peor
nota, con sus tres notas debajo (nota, reconoce y foto): así se ve si el premio tiene truco.
"""

import sys

import numpy as np
from PIL import Image, ImageDraw, ImageFont

from finales import FINALES, lee

MARGEN = 6
NEGRO, AZUL, ROJO = (20, 20, 20), (30, 95, 225), (200, 0, 0)
LETRA = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"


def pinta(pincel, x0, y0, lado, final):
    """Un final, centrado en una casilla de `lado` puntos y tan grande como quepa."""
    puntos = final["puntos"]
    xy = puntos[:, :2]
    medida = np.ptp(xy, axis=0)
    libre = lado - 2 * MARGEN
    escala = libre / max(medida.max(), 1)
    sitios = (xy - xy.min(0)) * escala + MARGEN + 0.5 * (libre - medida * escala) + [x0, y0]
    for i in range(1, len(puntos)):
        if not puntos[i, 2]:
            color = NEGRO if i < final["empezado"] else AZUL
            pincel.line([*sitios[i - 1], *sitios[i]], fill=color, width=2)


def hoja_por_comienzos(finales, cosas, cuantos):
    lado = 104
    filas = []
    for cosa in cosas:
        suyos = sorted({f["comienzo"] for f in finales if f["cosa"] == cosa})[:cuantos]
        filas += [[f for f in finales if f["comienzo"] == c][:FINALES] for c in suyos]
    hoja = Image.new("RGB", (FINALES * lado, len(filas) * lado), "white")
    pincel = ImageDraw.Draw(hoja)
    for y, fila in enumerate(filas):
        for x, final in enumerate(fila):
            pinta(pincel, x * lado, y * lado, lado, final)
    return hoja


def hoja_por_notas(finales, cosa):
    lado, por_fila, pie = 130, 12, 14
    suyos = sorted((f for f in finales if f["cosa"] == cosa), key=lambda f: -f["nota"])
    letra = ImageFont.truetype(LETRA, 12)
    alto = -(-len(suyos) // por_fila) * (lado + pie)
    hoja = Image.new("RGB", (por_fila * lado, alto), "white")
    pincel = ImageDraw.Draw(hoja)
    for puesto, final in enumerate(suyos):
        x0, y0 = puesto % por_fila * lado, puesto // por_fila * (lado + pie)
        pinta(pincel, x0, y0, lado, final)
        notas = "{nota:.1f} {reconoce:.2f} {foto:.2f}".format(**final)
        pincel.text((x0 + 4, y0 + lado), notas, fill=ROJO, font=letra)
    return hoja


def main():
    salida, fichero, cosas = sys.argv[1:4]
    como = sys.argv[4] if len(sys.argv) > 4 else "1"
    cosas = [int(cosa) for cosa in cosas.split(",")]
    finales = lee(fichero)
    if como == "notas":
        hoja = hoja_por_notas(finales, cosas[0])
    else:
        hoja = hoja_por_comienzos(finales, cosas, int(como))
    hoja.save(salida)


if __name__ == "__main__":
    main()
