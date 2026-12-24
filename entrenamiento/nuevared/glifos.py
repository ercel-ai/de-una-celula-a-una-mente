"""Cambia las cuatro letras de la palabra de la marca por las del logotipo oficial: e, r, c y l.

    python3 targets.py                # las 46 formas, con las cuatro letras en Archivo
    python3 nuevared/glifos.py        # las mismas, con las de la marca, en esta carpeta

Lee ../targets.npz y logo.png, el logotipo oficial a 3.000 píxeles de ancho, y escribe aquí
targets.npz, T.bin y S.bin, como ../targets.py. En g.png se comparan: arriba las de Archivo y abajo
las nuevas.
"""

import sys
from collections import namedtuple
from pathlib import Path

import numpy as np
from PIL import Image

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from mira import LADO, MARCA, carga_formas, en_bytes, guarda_ampliado
from targets import ALTO_X, LINEA_BASE, colorea_letra, componentes
from targets import distancia_al_borde, guarda_formas, primera_celula

# La caja de cada letra en logo.png, en píxeles, sacada de las curvas del logotipo.
Caja = namedtuple("Caja", "izquierda techo ancho alto")
CAJAS = {
    "e": Caja(1376.22, 760.01, 151.79, 159.83),
    "r": Caja(1550.18, 760.02, 110.94, 156.61),
    "c": Caja(1657.28, 760.02, 139.56, 159.84),
    "l": Caja(1976.92, 686.06, 31.84, 230.57),
}
PIXEL_BASE = 916.63  # la línea de base, en la fila de logo.png
# la r va de la línea de base a la altura de la x, sin salirse
CELULAS_POR_PIXEL = ALTO_X / (PIXEL_BASE - CAJAS["r"].techo)
FINO = 8  # muestras por célula y lado


def carga_logotipo():
    """Qué píxeles de logo.png son del rótulo, que es casi negro (#0a0423)."""
    colores = np.asarray(Image.open(AQUI / "logo.png").convert("RGB")).astype(int)
    return colores.sum(2) < 200


def ventana(rotulo, izquierda, arriba):
    """40 x 40 células del rótulo, muestreadas en fino.

    El origen, en células, es el borde izquierdo de la primera «e» y la línea de base.
    """
    finas = (np.arange(LADO * FINO) + 0.5) / FINO
    x = ((finas + izquierda) / CELULAS_POR_PIXEL + CAJAS["e"].izquierda).round().astype(int)
    y = ((finas + arriba) / CELULAS_POR_PIXEL + PIXEL_BASE).round().astype(int)
    alto, ancho = rotulo.shape
    return rotulo[np.ix_(np.clip(y, 0, alto - 1), np.clip(x, 0, ancho - 1))]


def recorta_letra(rotulo, letra):
    """Una letra sola, centrada a lo ancho y en su línea de base, y su ancho en células."""
    caja = CAJAS[letra]
    ancho = caja.ancho * CELULAS_POR_PIXEL
    hueco = (LADO - ancho) / 2
    izquierda = (caja.izquierda - CAJAS["e"].izquierda) * CELULAS_POR_PIXEL - hueco
    mascara = ventana(rotulo, izquierda, -LINEA_BASE)
    # lo que cae fuera de su caja es de las letras de al lado
    columnas = (np.arange(LADO * FINO) + 0.5) / FINO
    mascara[:, (columnas < hueco - 0.02) | (columnas > hueco + ancho + 0.02)] = False
    if letra in "rc":
        # las cajas de la r y la c se solapan: de lo que queda, el trozo más grande
        trozos, _ = componentes(mascara)
        mascara = trozos == np.bincount(trozos[mascara]).argmax()
    return mascara, ancho


def main():
    formas = carga_formas()
    de_antes = formas.dibujos.copy()
    rotulo = carga_logotipo()
    print(rotulo.sum())
    for letra, numero in MARCA.items():
        mascara, ancho = recorta_letra(rotulo, letra)
        opacidad = mascara.reshape(LADO, FINO, LADO, FINO).mean((1, 3)).astype("f4")
        # como en targets.py: la distancia, a cuatro píxeles por célula
        hondura = distancia_al_borde(mascara[::2, ::2])[2::4, 2::4] / 4
        formas.dibujos[numero] = colorea_letra(opacidad, hondura)
        formas.anchos[numero] = ancho
        formas.semillas[numero] = primera_celula(opacidad, 23, LADO / 2)
        celulas = (opacidad > 0.5).sum()
        semilla = formas.semillas[numero].tolist()
        print(letra, "ancho", round(ancho, 1), "células", celulas, "semilla", semilla)
    guarda_formas(formas, AQUI)

    letras = list(MARCA.values())
    tiras = [np.concatenate(list(dibujos[letras]), 1) for dibujos in (de_antes, formas.dibujos)]
    guarda_ampliado(en_bytes(np.concatenate(tiras, 0)), 6, AQUI / "g.png")


if __name__ == "__main__":
    main()
