"""Lo que comparten los programas de esta carpeta: dónde están los de las otras y cómo se abre lo
que dejaron.

    from comun import BICICLETA, abre_json, abre_maestro

Con importarlo quedan a mano clases.py y red2.py (fuente/datos), raster.py (fuente/datos/respaldo) y
maestro.py, hojas.py, arranques.py y los demás de fuente/noche.
"""

import gzip
import json
import sys
import types
from pathlib import Path

import numpy as np

FUENTE = Path(__file__).resolve().parents[1]
NOCHE = FUENTE / "noche"
REGISTROS = FUENTE.parent / "registros"
VALORACIONES = REGISTROS / "premio/valoraciones"
RED_DE_ANTES = REGISTROS / "segunda-red/pesos-completos.bin"  # de la que sale la práctica

sys.path += [str(NOCHE), str(FUENTE / "datos"), str(FUENTE / "datos/respaldo")]
# maestro.py busca exporta.py en una carpeta motor2, como se llamaba donde se hizo: es fuente/motor
sys.modules["motor2"] = types.ModuleType("motor2")
sys.modules["motor2"].__path__ = [str(FUENTE / "motor")]

BICICLETA, COCHE, DRAGON = 11, 23, 154  # sus números entre las 256 cosas
APRENDIDOS = 158  # los puntos de un dibujo que mira el maestro

# De las notas que puso el maestro m4 a los dibujos con los que se practicó la noche anterior
MEDIA, DESVIACION = 1.319, 0.721


def en_desviaciones(nota):
    """La nota de un maestro, de 0 a 3, como entra en el premio: 0 es la media de aquellos."""
    return (nota - MEDIA) / DESVIACION


def abre_json(fichero):
    """Lo que hay en un .json o en un .json.gz."""
    abre = gzip.open if str(fichero).endswith(".gz") else open
    with abre(fichero, "rt", encoding="utf8") as f:
        return json.load(f)


def abre_terminados(nombre):
    """Lo que deja termina.sh (resultados/primer-intento/programas) en cuatro partes, por su orden."""
    partes = [abre_json(f"t-{nombre}-{parte}.json") for parte in range(4)]
    return sorted((x for parte in partes for x in parte), key=lambda x: x["i"])


def para_el_maestro(dibujos, clases):
    """Listas de puntos [x, y, empieza trazo], como las pide maestro.py."""
    return [
        dict(f=np.array(puntos, float)[:APRENDIDOS], c=int(clase))
        for puntos, clase in zip(dibujos, clases)
    ]


def pesos_del_maestro(nombre):
    """Los pesos de una red que pone nota, de los .bin y .cab que deja saca_maestro.py."""
    import torch
    from motor2.exporta import lee

    pesos = {"R." + clave: valor for clave, valor in lee(f"{nombre}.bin")["ema"].items()}
    ancho = pesos["R.nf.g"].shape[0]
    cabeza = torch.from_numpy(np.fromfile(f"{nombre}.cab", np.float32))
    a, sesgo_a, b, sesgo_b = cabeza.split([64 * 2 * ancho, 64, 64, 1])
    pesos.update({"a.weight": a.view(64, 2 * ancho), "a.bias": sesgo_a})
    pesos.update({"b.weight": b.view(1, 64), "b.bias": sesgo_b})
    return pesos


def monta_maestro(pesos):
    from maestro import Nota

    red = Nota(pesos["R.nf.g"].shape[0])
    red.load_state_dict(pesos)
    return red.eval()


def abre_maestro(nombre):
    return monta_maestro(pesos_del_maestro(nombre))
