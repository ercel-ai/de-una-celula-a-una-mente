"""Parte el logotipo oficial en sus nueve placas y le da a cada una su parcela.

    python3 placas/haz.py [lado=37]        # lado del símbolo, en células

Cada célula del símbolo es de la placa que tiene más cerca, y no puede ver ni pisar la de al lado.
Escribe en esta carpeta placas.npz, que leen los demás programas, y dos imágenes para mirarlo:
t.png, las nueve placas sueltas, y own.png, de quién es cada célula. En placas.npz hay:

    T     las nueve placas, cada una en su rejilla de 40 x 40: opacidad, relieve y tono
    S     la primera célula de cada una, en su rejilla
    O     dónde cae la esquina de cada rejilla en el recuadro del símbolo
    own   de qué placa es cada célula del recuadro, del 1 al 9 (0: de nadie)
    F     la opacidad del símbolo entero
"""

import sys
from pathlib import Path

import numpy as np
from PIL import Image

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from mira import LADO, PLACAS, en_bytes, guarda_ampliado
from targets import OPACIDAD_MINIMA, componentes, relieve, tono_del_logotipo

FINO = 16  # píxeles por célula al medir distancias
MARGEN = 3  # células alrededor del símbolo
ALCANCE = 3.2  # hasta dónde llega una parcela por fuera de su placa, en células
# Para mirar un reparto: el 0, que no es de nadie, en negro, y cada número con su color.
COLORES = [
    [0, 0, 0],
    [200, 80, 80],
    [80, 200, 80],
    [80, 80, 220],
    [200, 200, 80],
    [200, 80, 200],
    [80, 200, 200],
    [240, 140, 60],
    [140, 240, 160],
    [160, 140, 240],
]


def recorta(mapa, origen):
    """La ventana de 40 x 40 que empieza en origen, en un mapa del recuadro. Fuera de él, ceros."""
    con_borde = np.pad(mapa, LADO)
    fila, columna = origen[0] + LADO, origen[1] + LADO
    return con_borde[fila : fila + LADO, columna : columna + LADO]


def placas_en_grande(lado, recuadro):
    """El recuadro a 16 píxeles por célula, con cada placa numerada."""
    marca = Image.open(AQUI.parents[1] / "marca/mascara.png").convert("L")
    pixeles = int(round(lado * FINO))
    mascara = np.asarray(marca.resize((pixeles, pixeles), Image.LANCZOS)) > 127
    numeradas, cuantas = componentes(mascara)
    print(cuantas)
    grande = np.zeros((recuadro * FINO, recuadro * FINO), np.int32)
    esquina = int(round((recuadro - lado) / 2 * FINO))
    grande[esquina : esquina + pixeles, esquina : esquina + pixeles] = numeradas
    return grande


def distancia_a_la_placa(placa):
    """De cada célula al borde de una placa, en células. Dentro de ella, en negativo."""
    borde = placa.copy()
    rodeados = placa[:-2, 1:-1] & placa[2:, 1:-1] & placa[1:-1, :-2] & placa[1:-1, 2:]
    borde[1:-1, 1:-1] &= ~rodeados
    puntos = np.argwhere(borde).astype("f4")[::3]  # uno de cada tres basta y tarda menos
    recuadro = len(placa) // FINO
    centros = (np.arange(recuadro) + 0.5) * FINO
    distancia = np.zeros((recuadro, recuadro), "f4")
    for fila, y in enumerate(centros):
        for columna, x in enumerate(centros):
            cerca = np.sqrt(((puntos - [y, x]) ** 2).sum(1).min()) / FINO
            distancia[fila, columna] = -cerca if placa[int(y), int(x)] else cerca
    return distancia


def dibuja_placa(opacidad, parcela, distancia, lado):
    """Una placa en su rejilla: el dibujo, su primera célula y dónde cae la esquina."""
    filas, columnas = np.nonzero(parcela)
    centro = (filas.min() + filas.max() + 1) // 2, (columnas.min() + columnas.max() + 1) // 2
    origen = centro[0] - LADO // 2, centro[1] - LADO // 2

    visible = recorta(opacidad * parcela, origen)
    visible = np.where(visible < OPACIDAD_MINIMA, 0, visible)
    hondura = recorta(np.maximum(0, -distancia), origen)
    desde_la_izquierda = np.arange(LADO)[None] + origen[1] - (len(parcela) - lado) / 2
    tono = tono_del_logotipo(desde_la_izquierda, lado) * visible
    dibujo = np.stack([visible, relieve(hondura) * visible, tono], -1)

    # nace en lo más hondo, lo más cerca posible del centro de su rejilla
    filas, columnas = np.where(hondura >= hondura.max() - 0.6)
    elegida = np.argmin((filas - LADO // 2) ** 2 + (columnas - LADO // 2) ** 2)
    return dibujo, (int(filas[elegida]), int(columnas[elegida])), origen


def main():
    lado = float(sys.argv[1]) if len(sys.argv) > 1 else 37
    recuadro = int(np.ceil(lado / 2) * 2) + 2 * MARGEN
    grande = placas_en_grande(lado, recuadro)
    placas = [grande == numero for numero in range(1, PLACAS + 1)]
    por_celulas = (recuadro, FINO, recuadro, FINO)
    opacidades = np.array([placa.reshape(por_celulas).mean((1, 3)) for placa in placas], "f4")
    distancias = np.array([distancia_a_la_placa(placa) for placa in placas])
    de_quien = np.where(distancias.min(0) < ALCANCE, distancias.argmin(0) + 1, 0)

    hechas = [
        dibuja_placa(opacidades[i], de_quien == i + 1, distancias[i], lado) for i in range(PLACAS)
    ]
    dibujos, semillas, origenes = zip(*hechas)
    dibujos = np.array(dibujos, "f4")
    simbolo = opacidades.sum(0)
    np.savez(
        AQUI / "placas.npz",
        T=dibujos,
        S=np.array(semillas),
        O=np.array(origenes),
        own=de_quien,
        F=simbolo,
    )
    celulas = [int((dibujo[..., 0] > 0.5).sum()) for dibujo in dibujos]
    print(recuadro, list(semillas), [tuple(map(int, origen)) for origen in origenes], celulas)

    guarda_ampliado(en_bytes(np.concatenate(list(dibujos[..., 0]), 1)), 4, AQUI / "t.png")
    colores = np.array(COLORES, "u1")[de_quien] * (0.35 + 0.65 * simbolo[..., None])
    guarda_ampliado(colores.astype("u1"), 12, AQUI / "own.png")


if __name__ == "__main__":
    main()
