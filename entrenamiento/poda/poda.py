"""Busca cuántos números se pueden apagar a la vez sin que la red deje de escribir «ercel».

    python3 poda.py salida.txt

Apaga por tandas. Primero calcula, con lo que notan unas mil células mientras crecen, cuánto
cambiaría lo que hace la red al quitar cada número. Apaga de golpe los que menos, escribe las cuatro
letras ocho veces sin ellos y se queda con la tanda si siguen saliendo. Si no, prueba con una más
pequeña. Cuando ya van de pocos en pocos, los que fallan no se vuelven a probar.

Es una búsqueda sencilla: que encuentre estos no quiere decir que no se puedan quitar más. Usa la
semilla 7, que no es la del examen (examina.py).
"""

import sys
import tempfile
from pathlib import Path

import numpy as np

from comun import CAMBIA, ENTRADAS, ERCL, ESCUCHA, GENES_ERCL, INTERVIENEN, OCULTAS, RED, UMBRALES
from comun import Apaga, genes
from mira import CANALES, HUECOS, LETRAS, carga_pesos

ENSAYO = dict(veces=8, semilla=7)
PARECIDO = 0.81  # el que tiene que quedar en el ensayo, para que en el examen no baje de 0,74
SE_LEEN = 0.985  # y qué parte se tiene que reconocer
CELULAS = 3000  # las que se miran, como mucho; con cuatro veces cada letra salen 1.154
PRIMERA_TANDA = 1 / 40  # de los que intervienen
TANDA_PEQUENA = 12
FALLOS = 250  # tandas pequeñas que pueden fallar antes de dejarlo

ESTADO = np.dtype([("forma", "<i4"), ("nota", "<f4", ENTRADAS)])


def redondea(bloque):
    """Como va en la página: enteros de 16 bits con una escala por bloque."""
    escala = np.abs(bloque).max() / 32767
    return (np.rint(bloque / escala) * escala).astype("f4")


def lo_que_notan():
    """La forma y las 48 entradas de unas mil células de la e, la r, la c y la l, a medio crecer."""
    with tempfile.TemporaryDirectory() as carpeta:
        fichero = Path(carpeta) / "estados.bin"
        apaga = Apaga(formas="todas", veces=4, semilla=7, estados=fichero)
        apaga.sin([])
        apaga.acaba()
        estados = np.fromfile(fichero, ESTADO)
    estados = estados[np.isin(estados["forma"], ERCL)]
    return estados[np.random.default_rng(0).permutation(len(estados))[:CELULAS]]


def lo_que_cambia(pesos, estados, apagado):
    """Cuánto cambiaría lo que hace la red al apagar cada número, contando con los ya apagados."""
    vivos = np.where(apagado, 0, pesos)
    escucha = vivos[ESCUCHA].reshape(ENTRADAS, OCULTAS)
    umbral = vivos[UMBRALES]
    cambia = vivos[CAMBIA].reshape(OCULTAS, CANALES)
    propios = vivos[CAMBIA.stop :].reshape(-1, OCULTAS)[estados["forma"]]
    nota = estados["nota"]

    suma = nota @ escucha + umbral + propios
    neurona = np.maximum(suma, 0)
    # cada número de la célula pesa según lo que se suele mover, y la luz, cuatro veces más
    importa = 1 / np.maximum(((neurona @ cambia) ** 2).mean(0), 1e-6)
    importa[0] *= 4
    de_la_neurona = (cambia**2 * importa).sum(1)

    def sin(sumando):
        return (np.maximum(suma - sumando, 0) - neurona) ** 2

    cuanto = np.zeros(len(pesos))
    por_entrada = [sin(nota[:, e : e + 1] * escucha[e]).mean(0) for e in range(ENTRADAS)]
    cuanto[ESCUCHA] = (np.array(por_entrada) * de_la_neurona).ravel()
    cuanto[UMBRALES] = sin(umbral).mean(0) * de_la_neurona
    cuanto[CAMBIA] = ((neurona**2).mean(0)[:, None] * cambia**2 * importa).ravel()
    sin_los_propios = sin(propios)
    for forma in ERCL:
        de_esta = sin_los_propios[estados["forma"] == forma].sum(0) / len(estados)
        cuanto[genes(forma)] = de_esta * de_la_neurona * len(ERCL)
    return cuanto


def pesos_de_la_pagina():
    """Los números de la red, seguidos y redondeados como van en la página."""
    red = carga_pesos(RED)
    # los genes se redondean juntos, los de las 46 formas de letras; los demás huecos no se usan
    bloques = [red.entrada, red.sesgo, red.salida, red.genes[: len(LETRAS)]]
    pesos = np.concatenate([redondea(bloque.ravel()) for bloque in bloques])
    pesos.resize(CAMBIA.stop + HUECOS * OCULTAS)
    return pesos


def busca():
    pesos = pesos_de_la_pagina()
    estados = lo_que_notan()
    ensayo = Apaga(**ENSAYO)
    intervienen = np.array(INTERVIENEN)
    apagado, descartado = np.zeros((2, len(pesos)), bool)
    tanda, fallos = int(len(intervienen) * PRIMERA_TANDA), 0
    while fallos < FALLOS:
        quedan = intervienen[~apagado[intervienen] & ~descartado[intervienen]]
        if not len(quedan):
            break
        orden = np.argsort(lo_que_cambia(pesos, estados, apagado)[quedan])
        elegidos = quedan[orden[:tanda]]
        queda = ensayo.resumen(np.concatenate([np.flatnonzero(apagado), elegidos]))
        if queda["parecido"] >= PARECIDO and queda["se_leen"] >= SE_LEEN * queda["de"]:
            apagado[elegidos] = True
            print(apagado.sum(), "apagados, parecido", round(queda["parecido"], 3), flush=True)
        elif tanda <= TANDA_PEQUENA:
            descartado[elegidos] = True
            fallos += 1
        else:
            tanda = tanda * 2 // 3
    ensayo.acaba()
    return np.flatnonzero(apagado)


def main():
    if len(sys.argv) != 2:
        sys.exit("uso: python3 poda.py salida.txt")
    lista = busca()
    np.savetxt(sys.argv[1], lista, "%d")
    partes = dict(escuchan=ESCUCHA, umbrales=UMBRALES, cambian=CAMBIA, genes=GENES_ERCL)
    print({parte: int(np.isin(lista, numeros).sum()) for parte, numeros in partes.items()})


if __name__ == "__main__":
    main()
