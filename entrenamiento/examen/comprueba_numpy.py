"""Segunda opinión del examen: la misma red en numpy, sin nada de nucleo.h.

    python3 comprueba_numpy.py red.bin repeticiones pasos [primeras_formas]

Crece cada forma, le arranca un disco en el paso 100 y mide el parecido por el camino. Con el cuarto
argumento solo pasan las formas de número menor. Las heridas son otras que las de examen.cpp, así
que se parecen las medias, no los casos. Necesita ../targets.npz.
"""

import os
import sys
from pathlib import Path

os.environ.setdefault("OMP_NUM_THREADS", "1")

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from examen.resume import UMBRAL
from mira import HUECOS, SE_VE, VIVA, carga_formas, carga_pesos, disco, formas_en_uso
from mira import maximo_vecino, percibe, siembra

TOPE = 9  # hasta dónde llegan los números de una célula, como en el examen
SE_MIDE_EN = (60, 100, 200, 300, 500, 1000, 2000)


def da_un_paso(estado, pesos, genes, azar):
    """Un paso de todas las rejillas, como se define la red.

    No usa mira.corre, que hace como nucleo.h y no mueve las células que no tienen a nadie vivo al
    lado. Aquí cambian todas las que toca, y esas se borran después.
    """
    viva = maximo_vecino(estado[..., 0]) > VIVA
    ocultas = np.maximum(percibe(estado) @ pesos.entrada + pesos.sesgo + genes, 0)
    actua = azar.random(estado.shape[:3]) < 0.5
    estado = estado + (ocultas @ pesos.salida) * actua[..., None]
    sigue_viva = viva & (maximo_vecino(estado[..., 0]) > VIVA)
    return np.clip(estado * sigue_viva[..., None], -TOPE, TOPE)


def sortea_herida(objetivo, azar):
    """Un disco de 4 a 12 células de radio con el centro sobre la forma."""
    while True:
        radio, fila, columna = 4 + azar.random() * 8, *(6 + azar.random(2) * 28)
        if objetivo[round(fila), round(columna)]:
            return disco(fila, columna, radio)


def mide(cuando, estado, objetivos):
    se_ve = estado[..., 0] > SE_VE
    juntas = (se_ve & objetivos).sum((1, 2))
    parecidos = juntas / np.maximum(1, (se_ve | objetivos).sum((1, 2)))
    error = parecidos.std() / len(parecidos) ** 0.5
    bien = (parecidos >= UMBRAL).mean()
    print(
        f"{cuando} n {len(parecidos)} media {parecidos.mean():.3f} ± {error:.3f} bien {bien:.2f}",
        flush=True,
    )


def main():
    if len(sys.argv) not in (4, 5):
        sys.exit("uso: python3 comprueba_numpy.py red.bin repeticiones pasos [primeras_formas]")
    pesos = carga_pesos(sys.argv[1])
    repeticiones, pasos = int(sys.argv[2]), int(sys.argv[3])
    primeras = int(sys.argv[4]) if len(sys.argv) > 4 else HUECOS
    formas = [forma for forma in formas_en_uso() if forma < primeras] * repeticiones
    dibujos, _, semillas = carga_formas()
    objetivos = dibujos[formas][..., 0] > SE_VE
    genes = pesos.genes[formas][:, None, None]

    azar = np.random.default_rng(7)
    estado = siembra(formas, semillas)
    for paso in range(1, pasos + 1):
        estado = da_un_paso(estado, pesos, genes, azar)
        if paso in SE_MIDE_EN:
            mide(paso, estado, objetivos)
        if paso == 100:
            for rejilla, objetivo in zip(estado, objetivos):
                rejilla[sortea_herida(objetivo, azar)] = 0
            mide("herida", estado, objetivos)


if __name__ == "__main__":
    main()
