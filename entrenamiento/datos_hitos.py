"""Cómo sale el logotipo en cada momento del entrenamiento y cómo envejece con cada red.

    python3 datos_hitos.py ../web        # ../web/datos-crece-formas.js

Deja correr las redes guardadas y apunta sus dibujos: el logotipo en el paso 90 con cada una de las
redes de momentos/, y el logotipo y la «e» hasta el paso 2.000, con la misma herida, en las tres
redes del ensayo. Necesita targets.npz, que escribe targets.py. Con las letras de la marca,
nuevared/duerme.py vuelve a escribir la parte de la «e».
"""

import json
import sys
from pathlib import Path

import numpy as np

from exporta import dibujo_de_estado
from mira import AQUI, LOGOTIPO, MARCA
from mira import carga_formas, carga_pesos, corre, disco, lee_vueltas, nota_el_salto, parecido
from mira import siembra
from registro import lee_registro

CABECERA = (
    "// Lo escribe entrenamiento/datos_hitos.py a partir de los pesos guardados y los registros.\n"
    "Object.assign((window.DATOS??={}).crece??={},"
)
PASO_DE_LOS_HITOS = 90
REDES = (
    ("nada", "sin-averias-30000.bin"),
    ("memoria", "memoria-sin-averias-30000.bin"),
    ("todo", "red-ercel-30000.bin"),
)
HERIDA = (26, 27, 9)  # fila, columna y radio
PASO_DE_LA_HERIDA = 100
PASOS = (60, PASO_DE_LA_HERIDA, 160, 300, 1000, 2000)


def vida(pesos, forma, formas, herida, vigilia_al_nacer=None):
    """Una forma desde su primera célula hasta el paso 2.000, con una herida en el 100.

    Devuelve sus dibujos en PASOS y recién herida, con el parecido a su objetivo. El azar es siempre
    el mismo, para que solo cambie la red. Con vigilia_al_nacer las células se duermen: es lo que
    pasan despiertas al nacer, y cada vez que notan un salto en su luz.
    """
    azar = np.random.default_rng(5)
    estado = siembra([forma], formas.semillas)
    vigilia = None
    if vigilia_al_nacer is not None:
        # de momento solo hay una célula, la primera, con un 1
        vigilia = estado[..., 0] * vigilia_al_nacer
    pasos = []
    andados = 0
    for paso in PASOS:
        estado, vigilia = corre(pesos, [forma], paso - andados, estado, azar, vigilia)
        andados = paso
        logrado = parecido(estado[0, ..., 0], formas.dibujos[forma][..., 0])
        pasos.append(dict(p=paso, g=dibujo_de_estado(estado[0]), iou=round(logrado, 3)))
        if paso == PASO_DE_LA_HERIDA:
            tocadas = disco(*herida)
            antes = estado[..., 0].copy()
            estado[0][tocadas] = 0
            if vigilia is not None:
                vigilia = nota_el_salto(vigilia, antes, estado[..., 0])
            pasos.append(dict(p="herida", g=dibujo_de_estado(estado[0])))
    return pasos


def vidas_del_ensayo(forma, formas):
    """La misma forma, con la misma herida, en las tres redes."""
    vidas = []
    for nombre, fichero in REDES:
        pasos = vida(carga_pesos(AQUI / fichero), forma, formas, HERIDA)
        vidas.append(dict(red=nombre, vueltas=lee_vueltas(AQUI / fichero), pasos=pasos))
        print(forma, nombre, [(paso["p"], paso.get("iou")) for paso in pasos])
    return vidas


def dibuja_hitos(formas):
    """El logotipo recién crecido con cada red de momentos/, siempre con el mismo azar."""
    hitos = []
    for fichero in sorted(AQUI.glob("momentos/h*.bin"), key=lee_vueltas):
        estado, _ = corre(
            carga_pesos(fichero),
            [LOGOTIPO],
            PASO_DE_LOS_HITOS,
            siembra([LOGOTIPO], formas.semillas),
            np.random.default_rng(3),
        )
        hitos.append(dict(v=lee_vueltas(fichero), g=dibujo_de_estado(estado[0])))
    return hitos


def curvas_de_error():
    """El error de las tres redes, en las vueltas apuntadas de la que lleva la página."""
    curvas = {}
    for red in "csm":
        lineas = lee_registro(AQUI / f"registros/{red}.log")
        curvas[red] = {linea.vuelta: linea.perdida for linea in lineas}
    vueltas = sorted(curvas["c"])
    return dict(
        x=vueltas,
        **{red: [curva.get(vuelta) for vuelta in vueltas] for red, curva in curvas.items()},
    )


def main():
    if len(sys.argv) != 2:
        sys.exit("uso: python3 datos_hitos.py carpeta-web")
    salida = Path(sys.argv[1], "datos-crece-formas.js")
    formas = carga_formas()
    datos = dict(
        hitos=dibuja_hitos(formas),
        vidas=vidas_del_ensayo(LOGOTIPO, formas),
        letra=dict(
            nombre="e",
            que="La primera letra de ercel, con la misma herida en las tres redes",
            vidas=vidas_del_ensayo(MARCA["e"], formas),
        ),
        registro=curvas_de_error(),
        objetivo=dibujo_de_estado(formas.dibujos[LOGOTIPO]),
    )
    salida.write_text(CABECERA + json.dumps(datos) + ");\n", encoding="utf-8")
    print(len(datos["hitos"]), salida.stat().st_size // 1024, "KB")


if __name__ == "__main__":
    main()
