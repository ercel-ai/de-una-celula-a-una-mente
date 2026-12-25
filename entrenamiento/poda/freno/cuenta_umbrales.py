"""Cuántos de los otros 127 umbrales engordan o adelgazan la letra tanto como el 6.204.

    python3 cuenta_umbrales.py [umbrales.json]

Hace la misma cuenta con dos medidas distintas, las dos con la e, la r, la c y la l y con las mismas
cantidades sumadas a cada umbral:

  umbrales.csv.gz       la de la obra, con el programa que corre en la página, tres veces por caso
  sesgos-ercl.csv.gz    la nuestra, con el motor en C++ y otro azar, 32 veces por caso

La cuenta es la de la página: lo que llama grosor son las células encendidas entre las de la forma, y
la letra se parece si la media de las cuatro llega a 0,6. Como en una media una letra buena tapa a una
mancha, se cuenta también cuántos lo hacen sin que ninguna de las cuatro baje de ahí, y cuántos si se
deja fuera la que menos se parece.
"""

import csv
import gzip
import json
import sys
from collections import defaultdict
from pathlib import Path

AQUI = Path(__file__).resolve().parent
LETRAS = "ercl"
PRIMERA_DE_ERCL = 42  # el sitio de la e entre las formas de la red; las otras tres van detrás
PRIMER_UMBRAL = 6145  # el número de la primera neurona, contando desde uno
EL_FRENO = 6204
PARECERSE = 0.6
ENGORDA, ADELGAZA = 1.25, 0.9
UN_PUNTO = 1


def filas_de(nombre):
    with gzip.open(AQUI / nombre, "rt", encoding="utf8") as fichero:
        yield from csv.DictReader(fichero)


def de_la_obra(tanda):
    """De cada umbral y cada cantidad sumada, el grosor y el parecido de cada letra."""
    casos = defaultdict(dict)
    for fila in filas_de("umbrales.csv.gz"):
        if fila["tanda"] == tanda:
            caso = casos[int(fila["numero"]), float(fila["sumado"])]
            caso[fila["letra"]] = float(fila["grosor"]), float(fila["parecido"])
    return casos


def los_nuestros():
    """Lo mismo, desde las células que cuenta el motor en C++."""
    with open(AQUI / "moldes.csv", encoding="utf8") as fichero:
        moldes = {
            fila["forma"]: float(fila["celulas"])
            for fila in csv.DictReader(fichero)
            if float(fila["corrido"]) == 0
        }
    casos = defaultdict(dict)
    for fila in filas_de("sesgos-ercl.csv.gz"):
        letra = LETRAS[int(fila["forma"]) - PRIMERA_DE_ERCL]
        # los números del motor se cuentan desde cero
        caso = casos[int(fila["numero"]) + 1, float(fila["valor"])]
        grosor = float(fila["celulas"]) / moldes[fila["forma"]]
        caso[letra] = grosor, float(fila["parecido"])
    return casos


def medias(caso):
    return tuple(sum(medida) / len(LETRAS) for medida in zip(*caso.values()))


def cuenta(casos):
    """Los umbrales, sin el del freno, que con alguna de las cantidades hacen cada cosa."""
    hacen = dict(
        engordan=set(), engordan_las_cuatro=set(), engordan_sin_la_peor=set(), adelgazan=set()
    )
    for (numero, _), caso in casos.items():
        grosor, parecido = medias(caso)
        if numero == EL_FRENO or parecido < PARECERSE:
            continue
        if grosor >= ENGORDA:
            hacen["engordan"].add(numero)
            (_, el_peor), *las_otras = sorted(caso.values(), key=lambda letra: letra[1])
            if el_peor >= PARECERSE:
                hacen["engordan_las_cuatro"].add(numero)
            if sum(grosor for grosor, _ in las_otras) / len(las_otras) >= ENGORDA:
                hacen["engordan_sin_la_peor"].add(numero)
        if grosor <= ADELGAZA:
            hacen["adelgazan"].add(numero)
    hacen["las_dos_cosas"] = hacen["engordan"] & hacen["adelgazan"]
    return {cosa: sorted(numeros) for cosa, numeros in hacen.items()}


def los_mas_apagados(casos):
    """Los tres que menos células dejan encendidas al subirles un punto."""
    quedan = sorted(
        (medias(caso)[0], numero) for (numero, sumado), caso in casos.items() if sumado == UN_PUNTO
    )
    return [dict(numero=numero, grosor=round(grosor, 3)) for grosor, numero in quedan[:3]]


def curva(casos, numero):
    return [
        dict(sumado=sumado, grosor=round(grosor, 2), parecido=round(parecido, 2))
        for (cual, sumado), caso in sorted(casos.items())
        if cual == numero
        for grosor, parecido in [medias(caso)]
    ]


def main():
    barrido, otra_vez, nuestros = de_la_obra("barrido"), de_la_obra("un punto"), los_nuestros()
    salen = {}
    for nombre, casos in dict(de_la_obra=barrido, los_nuestros=nuestros).items():
        cuantos = {numero for numero, _ in casos}
        assert cuantos == set(range(PRIMER_UMBRAL, PRIMER_UMBRAL + 128)), nombre
        salen[nombre] = dict(
            **cuenta(casos),
            subidos_un_punto=los_mas_apagados(casos),
            curvas={numero: curva(casos, numero) for numero in (EL_FRENO, 6205, 6244)},
        )
    salen["de_la_obra"]["subidos_un_punto_otra_vez"] = los_mas_apagados(otra_vez)
    de_las_dos = [set(medida["engordan"]) for medida in salen.values()]
    salen["engordan_en_las_dos"] = sorted(set.intersection(*de_las_dos))
    salida = Path(sys.argv[1]) if len(sys.argv) > 1 else AQUI / "umbrales.json"
    salida.write_text(json.dumps(salen, indent=1) + "\n", encoding="utf8")


if __name__ == "__main__":
    main()
