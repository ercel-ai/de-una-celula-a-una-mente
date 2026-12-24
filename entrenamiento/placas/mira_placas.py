"""El símbolo en nueve placas, en numpy: dibuja cómo crece con una red.

    python3 placas/mira_placas.py placas/red-con-placas.bin        # escribe m.png en esta carpeta

De izquierda a derecha, el símbolo oficial y tres intentos en los pasos 15, 30, 45, 60, 100, 200 y
500. Es para mirar y para probar deprisa: lo que se publica lo mide mide_placas.cpp.
"""

import sys
from collections import namedtuple
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from mira import CANALES, PLACAS, PRIMERA_PLACA, VIVA
from mira import carga_pesos, en_bytes, guarda_ampliado, maximo_vecino, parecido, percibe

# de_quien: de qué placa es cada célula, del 1 al 9, o 0. semillas: la primera célula de cada una,
# en el recuadro del símbolo. opacidad: el símbolo oficial.
Simbolo = namedtuple("Simbolo", "de_quien semillas opacidad")


def carga_simbolo():
    guardado = np.load(AQUI / "placas.npz")
    return Simbolo(guardado["own"], guardado["S"] + guardado["O"], guardado["F"])


def siembra_placas(simbolo, veces):
    """El recuadro del símbolo, repetido, con solo la primera célula de cada placa."""
    estado = np.zeros((veces, *simbolo.de_quien.shape, CANALES), "f4")
    filas, columnas = simbolo.semillas.T
    estado[:, filas, columnas] = 1
    return estado


def corre_placas(pesos, simbolo, pasos, estado, azar):
    """Como mira.corre, con las nueve placas en el mismo recuadro y cada una ciega a las demás."""
    forma = np.where(simbolo.de_quien > 0, PRIMERA_PLACA - 1 + simbolo.de_quien, 0)
    sesgos = pesos.sesgo + pesos.genes[forma]
    for _ in range(pasos):
        siguiente = np.zeros_like(estado)
        sorteadas = azar.random(estado.shape[:3]) < 0.5
        for numero in range(1, PLACAS + 1):
            parcela = (simbolo.de_quien == numero)[None, ..., None]
            suyo = estado * parcela
            viva = maximo_vecino(suyo[..., 0]) > VIVA
            ocultas = np.maximum(percibe(suyo) @ pesos.entrada + sesgos[None], 0)
            suyo = (suyo + (ocultas @ pesos.salida) * (sorteadas & viva)[..., None]) * parcela
            sigue_viva = viva & (maximo_vecino(suyo[..., 0]) > VIVA)
            siguiente += suyo * sigue_viva[..., None]
        estado = siguiente
    return estado


def main():
    if len(sys.argv) != 2:
        sys.exit("uso: python3 placas/mira_placas.py red.bin")
    pesos = carga_pesos(sys.argv[1])
    simbolo = carga_simbolo()
    azar = np.random.default_rng(1)
    veces = 3
    estado = siembra_placas(simbolo, veces)
    tiras = [np.concatenate([simbolo.opacidad] * veces, 0)]
    andados = 0
    for paso in (15, 30, 45, 60, 100, 200, 500):
        estado = corre_placas(pesos, simbolo, paso - andados, estado, azar)
        andados = paso
        print(paso, [round(parecido(vez, simbolo.opacidad), 3) for vez in estado[..., 0]])
        tiras.append(np.concatenate(list(np.clip(estado[..., 0], 0, 1)), 0))
    guarda_ampliado(en_bytes(np.concatenate(tiras, 1)), 5, AQUI / "m.png")


if __name__ == "__main__":
    main()
