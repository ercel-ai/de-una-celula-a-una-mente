"""El rótulo «ercel» con el espaciado de la marca: de qué letra es cada célula.

    python3 nuevared/rotulo.py ../web        # ../web/rotulo.js

Cada célula del rótulo es de la letra que tiene más cerca, y solo ve las de su letra. Lee
targets.npz, que escribe glifos.py. Deja aquí rot.png, para mirar el reparto.
"""

import json
import sys
from collections import namedtuple
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from mira import LADO, MARCA, carga_formas, guarda_ampliado
from nuevared.glifos import CAJAS, CELULAS_POR_PIXEL
from placas.haz import COLORES

# Dónde empieza cada letra en el logotipo oficial, en los píxeles de logo.png.
EN_EL_LOGOTIPO = [("e", 1376.22), ("r", 1550.18), ("c", 1657.28), ("e", 1802.95), ("l", 1976.92)]
AIRE = 0.6  # células de más entre letra y letra, para que no se toquen
MARGEN = 4  # células a cada lado del rótulo
CABECERA = (
    "// El rótulo de la marca: con sus letras y su espaciado, de qué letra es cada célula y dónde "
    "nace la primera de cada una.\nwindow.ROTULO="
)

# rejilla: columna del rótulo en la que empieza la rejilla de 40 en la que practicó la letra.
# izquierda y ancho: lo que ocupa la letra, en células y sin margen.
Sitio = namedtuple("Sitio", "letra rejilla izquierda ancho")


def coloca():
    """El sitio de las cinco letras, y el ancho del rótulo entero."""
    sitios = []
    for puesto, (letra, pixel) in enumerate(EN_EL_LOGOTIPO):
        ancho = CAJAS[letra].ancho * CELULAS_POR_PIXEL
        izquierda = (pixel - EN_EL_LOGOTIPO[0][1]) * CELULAS_POR_PIXEL + AIRE * puesto
        rejilla = int(np.round(izquierda + ancho / 2 - LADO / 2))
        sitios.append(Sitio(letra, rejilla, izquierda, ancho))
    final = sitios[-1].izquierda + sitios[-1].ancho
    return sitios, int(np.ceil(final)) + 2 * MARGEN


def en_el_rotulo(opacidad, rejilla, ancho):
    """La opacidad de una letra puesta en su sitio del rótulo."""
    puesta = np.zeros((LADO, ancho))
    for fila, columna in np.argwhere(opacidad > 0):
        if 0 <= columna + rejilla + MARGEN < ancho:
            puesta[fila, columna + rejilla + MARGEN] = opacidad[fila, columna]
    return puesta


def reparte(opacidades, sitios, ancho):
    """De qué letra es cada célula, del 1 al 5: de la que tiene una célula cubierta más cerca."""
    columnas = np.arange(ancho)
    distancias = np.zeros((len(sitios), LADO, ancho))
    for i, (opacidad, sitio) in enumerate(zip(opacidades, sitios)):
        cubiertas = np.argwhere(opacidad > 0.45) + [0, sitio.rejilla + MARGEN]
        for fila in range(LADO):
            a_lo_alto = (fila - cubiertas[:, 0]) ** 2
            a_lo_ancho = (columnas[:, None] - cubiertas[:, 1]) ** 2
            distancias[i, fila] = (a_lo_alto + a_lo_ancho).min(1)
    return distancias.argmin(0) + 1


def main():
    if len(sys.argv) != 2:
        sys.exit("uso: python3 nuevared/rotulo.py carpeta-web")
    formas = carga_formas(AQUI / "targets.npz")
    sitios, ancho = coloca()
    opacidades = [formas.dibujos[MARCA[sitio.letra], ..., 0] for sitio in sitios]
    puestas = [
        en_el_rotulo(opacidad, sitio.rejilla, ancho) for opacidad, sitio in zip(opacidades, sitios)
    ]
    de_quien = reparte(opacidades, sitios, ancho)
    for numero, (sitio, puesta) in enumerate(zip(sitios, puestas), 1):
        fuera = round(float(puesta[de_quien != numero].sum()), 2)
        print(tuple(sitio), "fuera de su parcela", fuera, "de", round(float(puesta.sum()), 1))

    # Ninguna parcela llega más allá de la rejilla en la que practicó su letra.
    columnas = np.arange(ancho)
    for numero, sitio in enumerate(sitios, 1):
        empieza = sitio.rejilla + MARGEN
        fuera = (columnas < empieza) | (columnas >= empieza + LADO)
        de_quien[(de_quien == numero) & fuera] = 0

    semillas = []
    for sitio in sitios:
        fila, columna = formas.semillas[MARCA[sitio.letra]].tolist()
        semillas.append([fila, columna + sitio.rejilla + MARGEN])
    print(ancho, LADO, semillas, [int(de_quien[fila, columna]) for fila, columna in semillas])
    rotulo = dict(
        w=ancho,
        h=LADO,
        m=MARGEN,
        sitio="".join(map(str, de_quien.ravel())),
        letras="".join(sitio.letra for sitio in sitios),
        sem=semillas,
    )
    texto = CABECERA + json.dumps(rotulo, separators=(",", ":")) + ";\n"
    Path(sys.argv[1], "rotulo.js").write_text(texto, encoding="utf-8")

    visible = np.max([puesta * (de_quien == i) for i, puesta in enumerate(puestas, 1)], 0)
    colores = np.array(COLORES)[de_quien] * (0.25 + 0.75 * visible[..., None])
    guarda_ampliado(colores.astype("u1"), 10, AQUI / "rot.png")


if __name__ == "__main__":
    main()
