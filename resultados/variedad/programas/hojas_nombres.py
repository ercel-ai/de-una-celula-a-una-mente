"""Reparte los dibujos entre los revisores que dicen qué ven y pinta sus hojas, sin nada que diga de
quién es cada uno.

    python3 hojas_nombres.py "las 256 cosas"      o "contra Google", o "la tercera, mismo elector"

Deja hojas/r0-1.png, r0-2.png... (el revisor y su hoja), hojas/nombres.txt, las 256 cosas entre las que
tenían que elegir, y claves.json, como a-ciegas/claves/nombres.json. A los revisores solo se les dan
las hojas y los nombres. Hacen falta Pillow y las letras DejaVu.

La última tanda no es de esta prueba: es resultados/primer-intento/mismo-elector/, que se repartió así.

Ningún revisor ve dos finales del mismo comienzo, y cada uno ve de todas las procedencias y de todas las
cosas lo más igual que se puede.
"""

import gzip
import json
import random
import sys
from collections import Counter
from pathlib import Path
from typing import NamedTuple

from aqui import CONTRA_GOOGLE, LAS_256, PRIMER_INTENTO, guarda_json, importa, lee_json, nombres

LA_TERCERA = "la tercera, mismo elector"

DE_NOMBRES = PRIMER_INTENTO / "nombres-a-ciegas" / "programas"
sys.path.append(str(DE_NOMBRES))
de_antes = importa(DE_NOMBRES / "hojas.py")  # cómo se pinta una hoja
POR_HOJA = de_antes.COLUMNAS * de_antes.FILAS


class Tanda(NamedTuple):
    revisores: int
    semilla: int
    finales: dict  # qué finales se enseñan y de qué comienzos de cada cosa, por su orden


TANDAS = {
    LAS_256: Tanda(
        19,
        2512251,
        {
            "antes1": range(2),
            "ahora1": range(4),
            "nueva1": range(4),
            "ahora48": range(2, 4),
            "nueva48": range(2, 4),
        },
    ),
    CONTRA_GOOGLE: Tanda(
        24,
        2512253,
        {
            "nueva1": range(8),
            "google1": range(8),
            "nuestros48": range(8),
            "suyos48": range(8),
            "nueva48": range(4),
            "google48": range(4),
            "persona": range(4, 8),
            "antes1": range(4, 8),
        },
    ),
    LA_TERCERA: Tanda(8, 251225, {"nuestra": range(8), "google": range(8)}),
}


def los_de_la_tercera():
    """Como terminados.json, con lo que se eligió entonces de cada red."""

    def abre(nombre):
        with gzip.open(PRIMER_INTENTO / nombre, "rt", encoding="utf8") as fichero:
            return json.load(fichero)

    elegidos = abre("mismo-elector/elegidos.json.gz")
    por_numero = {x["i"]: x for x in abre("terminados.json.gz")["prueba"]}
    return [
        por_numero[i] | dict(nuestra=nuestra, google=google)
        for i, nuestra, google in zip(elegidos["i"], elegidos["nuestra"], elegidos["google"])
    ]


def dibujos_de(tanda):
    """Los que se enseñan: comienzo, cosa, quién lo termina y puntos."""
    sale = []
    for x in los_de_la_tercera() if tanda == LA_TERCERA else lee_json("terminados.json")["prueba"]:
        if x["n"] < 4 if tanda == LAS_256 else x["f"]:
            for quien, comienzos in TANDAS[tanda].finales.items():
                if x["n"] in comienzos:
                    sale.append(dict(i=x["i"], c=x["c"], quien=quien, puntos=x["b"] + x[quien]))
    return sale


def reparte(dibujos, revisores, azar):
    """De cada revisor, los suyos. Se va comienzo a comienzo, y cada final se le da a quien menos lleva
    de esa cosa y, si empatan, a quien menos lleva de esa procedencia."""
    por_comienzo = {}
    for dibujo in dibujos:
        por_comienzo.setdefault(dibujo["i"], []).append(dibujo)
    tope = -(-len(dibujos) // revisores)
    repartidos = [[] for _ in range(revisores)]
    lleva = [Counter() for _ in range(revisores)]
    orden = list(por_comienzo)
    azar.shuffle(orden)
    for comienzo in orden:
        finales = por_comienzo[comienzo]
        azar.shuffle(finales)
        libres = list(range(revisores))  # a quién no se le ha dado aún este comienzo
        for dibujo in finales:

            def carga(revisor):
                suyos = lleva[revisor]
                cuantos = len(repartidos[revisor])
                return (
                    cuantos >= tope,
                    suyos[dibujo["c"]],
                    suyos[dibujo["quien"]],
                    cuantos,
                    azar.random(),
                )

            elegido = min(libres, key=carga)
            libres.remove(elegido)
            repartidos[elegido].append(dibujo)
            lleva[elegido].update((dibujo["c"], dibujo["quien"]))
    for suyos in repartidos:
        azar.shuffle(suyos)
    return repartidos


def main():
    if len(sys.argv) != 2 or sys.argv[1] not in TANDAS:
        raise SystemExit(__doc__)
    tanda = sys.argv[1]
    revisores, semilla, _ = TANDAS[tanda]
    repartidos = reparte(dibujos_de(tanda), revisores, random.Random(semilla))
    Path("hojas").mkdir(exist_ok=True)
    Path("hojas/nombres.txt").write_text(", ".join(sorted(nombres)), encoding="utf8")
    for revisor, suyos in enumerate(repartidos):
        for desde in range(0, len(suyos), POR_HOJA):
            puntos = [dibujo["puntos"] for dibujo in suyos[desde : desde + POR_HOJA]]
            de_antes.hoja(puntos, desde, f"hojas/r{revisor}-{desde // POR_HOJA + 1}.png")
    claves = [[[dibujo["i"], dibujo["quien"]] for dibujo in suyos] for suyos in repartidos]
    guarda_json("claves.json", {tanda: claves})
    print(sum(map(len, claves)), "dibujos,", len(claves), "revisores")


if __name__ == "__main__":
    main()
