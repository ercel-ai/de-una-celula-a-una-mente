"""Pasa las redes entrenadas a los ficheros de la página.

    python3 exporta.py red red-ercel-30000.bin ../web       # ../web/red.js, la red que corre
    python3 exporta.py sin sin-averias-30000.bin ../web     # ../web/sin-averias.js, la de comparar
    python3 exporta.py hitos ../web                         # ../web/hitos.js, sus momentos/

Los números van redondeados a enteros de 16 bits, con una escala por bloque, y en base64. Las letras
de la marca pasan por aquí desde nuevared/monta.py. Necesita targets.npz, que escribe targets.py.
"""

import argparse
import base64
import json
from pathlib import Path

import numpy as np

from mira import AQUI, LADO, LETRAS, OCULTAS, SE_VE, VIVA
from mira import carga_formas, carga_pesos, formas_en_uso, lee_vueltas
from registro import VUELTAS_POR_LINEA, lee_registro

CABECERA_RED = (
    "// Los números de la red, entrenados desde cero. "
    "Enteros de 16 bits con su escala por bloque.\nconst RED="
)
CABECERA_SIN = (
    "// La misma red, entrenada las mismas vueltas pero sin averías ni memoria larga. Es el ensayo "
    "que se ve al «quitarle la escuela de averías».\nwindow.SIN_AVERIAS="
)
CABECERA_HITOS = "// La misma red en distintos momentos de su entrenamiento.\nconst HITOS="


def en_base64(octetos):
    return base64.b64encode(octetos).decode()


def a_enteros(bloque):
    """El bloque en enteros de 16 bits, en bytes, y la escala que los devuelve a su tamaño."""
    escala = float(np.abs(bloque).max() / 32767) or 1.0
    return np.round(bloque / escala).astype("<i2").tobytes(), escala


def empaqueta(pesos, formas):
    """Los números comunes y los de unas formas, en base64, con [cuántos, escala] por bloque."""
    bloques = [pesos.entrada, pesos.sesgo, pesos.salida, pesos.genes[formas]]
    enteros, escalas = zip(*(a_enteros(bloque.ravel()) for bloque in bloques))
    medidas = [[bloque.size, escala] for bloque, escala in zip(bloques, escalas)]
    return medidas, en_base64(b"".join(enteros))


def genes_en_base64(pesos, formas):
    """Solo los 128 números de unas formas, con su escala."""
    enteros, escala = a_enteros(pesos.genes[formas].ravel())
    return {"b": en_base64(enteros), "e": escala}


def momento(fichero, usadas, **mas):
    """Una red en el formato de hitos.js, con los números de las formas en uso y nada más."""
    medidas, numeros = empaqueta(carga_pesos(fichero), usadas)
    return dict(v=lee_vueltas(fichero), **mas, e=[escala for _, escala in medidas], b=numeros)


def dibujo(opacidad, tono):
    """Un dibujo en base64, un byte por célula: 4 bits altos de opacidad y 4 bajos de tono."""
    alto = np.round(np.clip(opacidad, 0, 1) * 15).astype("u1")
    bajo = np.round(np.clip(tono, 0, 1) * 15).astype("u1")
    return en_base64((alto << 4 | bajo).tobytes())


def dibujo_de_estado(estado):
    """Lo mismo desde los números de las células, como los pinta la página."""
    opacidad = estado[..., 0]
    return dibujo(np.where(opacidad > VIVA, opacidad, 0), estado[..., 2] / 0.8)


def mascaras(dibujos, usadas):
    """Qué células debería tener dibujadas cada forma en uso, un bit por célula."""
    se_ve = dibujos[usadas][..., 0] > SE_VE
    return en_base64(np.packbits(se_ve, axis=None, bitorder="little").tobytes())


def separa_json(texto, marca):
    """Parte un fichero en lo que hay hasta la marca, el JSON que la sigue y el resto."""
    inicio = texto.index(marca) + len(marca)
    valor, largo = json.JSONDecoder().raw_decode(texto[inicio:])
    return texto[:inicio], valor, texto[inicio + largo :]


def escribe_red(fichero, carpeta_web, formas=None):
    """red.js: la red de la página, con todo lo que hace falta para sembrar cada forma."""
    formas = formas or carga_formas()
    medidas, numeros = empaqueta(carga_pesos(fichero), range(len(LETRAS)))
    vueltas = lee_vueltas(fichero)
    red = dict(
        usadas=formas_en_uso(),
        H=OCULTAS,
        S=LADO,
        letras=LETRAS,
        w=[round(float(ancho), 1) for ancho in formas.anchos],
        sem=formas.semillas.tolist(),
        bloques=medidas,
        vueltas=vueltas,
        b64=numeros,
    )
    texto = CABECERA_RED + json.dumps(red, ensure_ascii=False) + ";\n"
    Path(carpeta_web, "red.js").write_text(texto, encoding="utf-8")
    print("vueltas", vueltas, "bytes", len(numeros) * 3 // 4)


def escribe_sin_averias(fichero, carpeta_web, cabecera=CABECERA_SIN):
    """sin-averias.js: la red que solo practicó crecer, en el mismo formato que un hito."""
    red = momento(fichero, formas_en_uso())
    texto = cabecera + json.dumps(red) + ";\n"
    Path(carpeta_web, "sin-averias.js").write_text(texto, encoding="utf-8")
    print("vuelta", red["v"])


def minutos_hasta(vuelta, lineas):
    """Minutos de entrenamiento hasta una vuelta, sin las pausas de la máquina.

    Es aproximado: se entrenaban dos redes a la vez, y lo que pase de 0,075 s por vuelta se achaca a
    lo demás que hacía la máquina.
    """
    segundos = (
        VUELTAS_POR_LINEA * min(linea.segundos, 0.075) for linea in lineas if linea.vuelta <= vuelta
    )
    return round(sum(segundos) / 60, 2)


def escribe_hitos(carpeta_web):
    """hitos.js: la red de la página en cada momento guardado de su entrenamiento."""
    usadas = formas_en_uso()
    lineas = lee_registro(AQUI / "registros/c.log")
    ficheros = sorted(AQUI.glob("momentos/h*.bin"), key=lee_vueltas)
    hitos = [
        momento(fichero, usadas, m=minutos_hasta(lee_vueltas(fichero), lineas))
        for fichero in ficheros
    ]
    texto = CABECERA_HITOS + json.dumps(hitos) + ";\n"
    Path(carpeta_web, "hitos.js").write_text(texto, encoding="utf-8")
    print(len(hitos), "hitos", sum(len(hito["b"]) for hito in hitos) // 1024, "KB")


def main():
    lector = argparse.ArgumentParser(description="Pasa las redes a los ficheros de la página.")
    que = lector.add_subparsers(dest="que", required=True)
    for nombre, ayuda in (("red", "red.js"), ("sin", "sin-averias.js"), ("hitos", "hitos.js")):
        orden = que.add_parser(nombre, help=f"escribe {ayuda}")
        if nombre != "hitos":
            orden.add_argument("pesos", help="la red que guardó el entrenador")
        orden.add_argument("web", help="carpeta de la página")
    pedido = lector.parse_args()
    if pedido.que == "red":
        escribe_red(pedido.pesos, pedido.web)
    elif pedido.que == "sin":
        escribe_sin_averias(pedido.pesos, pedido.web)
    else:
        escribe_hitos(pedido.web)


if __name__ == "__main__":
    main()
