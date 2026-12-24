"""El símbolo en nueve placas, en numpy: cuánto se repone de una herida.

    python3 placas/cura.py placas/red-con-placas.bin [veces=32] [larga]

Crece 100 pasos, se le arranca un disco de 4 a 12 células de radio y se mide 60, 100 y 400 pasos
después; con «larga», también a los 1.900. Es la prueba rápida: lo que se publica lo mide
mide_placas.cpp.
"""

import sys
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from examen.resume import UMBRAL
from mira import carga_pesos, parecido
from placas.mira_placas import carga_simbolo, corre_placas, siembra_placas


def hiere(estado, azar):
    """A cada símbolo, un disco en otro sitio, con el centro cerca del suyo."""
    lado = estado.shape[1]
    filas, columnas = np.mgrid[:lado, :lado]
    for simbolo in estado:
        angulo = azar.random() * 6.283
        lejos = azar.random() * 17
        radio = 4 + azar.random() * 8
        fila = filas - lado / 2 - lejos * np.sin(angulo)
        columna = columnas - lado / 2 - lejos * np.cos(angulo)
        simbolo[fila**2 + columna**2 < radio * radio] = 0


def cuenta(cuando, estado, simbolo):
    """Cuánto se parecen al símbolo oficial, y cuántos llegan al umbral del examen."""
    medidas = np.array([parecido(vez, simbolo.opacidad) for vez in estado[..., 0]])
    print(
        f"{cuando}: media {medidas.mean():.3f} peor {medidas.min():.3f} "
        f"de {len(medidas)} pasan 0,90: {(medidas >= UMBRAL).sum()}",
        flush=True,
    )


def main():
    if len(sys.argv) < 2:
        sys.exit("uso: python3 placas/cura.py red.bin [veces=32] [larga]")
    pesos = carga_pesos(sys.argv[1])
    veces = int(sys.argv[2]) if len(sys.argv) > 2 else 32
    antes = [(60, "60"), (40, "100")]
    despues = [(60, "+60"), (40, "+100"), (300, "+400")]
    if len(sys.argv) > 3:
        despues.append((1500, "+1900"))

    simbolo = carga_simbolo()
    azar = np.random.default_rng(7)
    estado = siembra_placas(simbolo, veces)
    for pasos, cuando in antes:
        estado = corre_placas(pesos, simbolo, pasos, estado, azar)
        cuenta(cuando, estado, simbolo)
    hiere(estado, azar)
    cuenta("herida", estado, simbolo)
    for pasos, cuando in despues:
        estado = corre_placas(pesos, simbolo, pasos, estado, azar)
        cuenta(cuando, estado, simbolo)


if __name__ == "__main__":
    main()
