"""Lo que comparten los programas: qué dibujos entraron en cada tanda y dónde está cada fichero.

Leen lo que necesitan de la carpeta donde se lanzan y, si ahí no está, de lo guardado. Escriben
siempre en la carpeta donde se lanzan.
"""

import gzip
import json
import sys
from pathlib import Path
from typing import NamedTuple

GUARDADO = Path(__file__).absolute().parents[1]  # nombres-a-ciegas
PRIMER_INTENTO = GUARDADO.parent
sys.path.append(str(PRIMER_INTENTO / "programas"))

from rutas import DE_SKETCH, guarda_json, importa, nombres


class Tanda(NamedTuple):
    """Una de las tres veces que se preguntó."""

    revisores: int
    semilla: int  # de la que salen el reparto y el orden
    finales: dict  # de quién es cada dibujo y con qué nombre está en terminados.json


TANDAS = {
    # la nueva y la anterior, con otro azar: están en otro-azar.json
    "otro azar": Tanda(
        8, 998877, dict(nueva=None, anterior=None, google="google1", persona="persona")
    ),
    "un intento": Tanda(8, 4242, dict(nueva="nueva1", google="google1")),
    "entre 48": Tanda(4, 4243, dict(nueva="nueva48", google="google48")),
}


def lee(nombre, guardado=GUARDADO):
    """Un fichero de datos, comprimido o no: de aquí o, si no está, de los guardados."""
    for ruta in (Path(nombre), guardado / nombre, guardado / f"{nombre}.gz"):
        if ruta.exists():
            abre = gzip.open if ruta.suffix == ".gz" else open
            with abre(ruta, "rt", encoding="utf8") as fichero:
                return json.load(fichero)
    raise SystemExit(f"No está {nombre}, ni aquí ni en {guardado}")


def los_752():
    """Los comienzos de las 94 cosas que tienen las dos redes, con sus finales."""
    return [x for x in lee("terminados.json", PRIMER_INTENTO)["prueba"] if x["f"]]


def finales(tanda, comienzos):
    """De cada dibujo que se podía enseñar en una tanda, los puntos que se añaden al comienzo:
    finales[quien][i], con i el número del comienzo."""
    otro_azar = lee("otro-azar.json") if tanda == "otro azar" else {}
    return {
        quien: {
            comienzo["i"]: comienzo[campo] if campo else otro_azar[quien][orden]
            for orden, comienzo in enumerate(comienzos)
        }
        for quien, campo in TANDAS[tanda].finales.items()
    }
