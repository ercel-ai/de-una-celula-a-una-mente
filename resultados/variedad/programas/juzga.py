"""Cuántos dibujos reconoce el juez de fotos de siempre, el que no premia ni elige.

    python3 juzga.py                  vuelve a contarlo con los aciertos guardados: juez.json
    python3 juzga.py --juez numpy     lo mismo, pero el juez vuelve a mirar los dibujos. Con numpy
    python3 juzga.py --juez pytorch   basta un compilador de C; con pytorch, que es como se midió,
                                      hacen falta PyTorch y pinta.so (ver ORDENES.md)
    python3 juzga.py junta            antes, junta en terminados.json lo que dejaron termina.sh, con
                                      las redes nueva, ahora y antes; contra_google.py y
                                      mismo_elector.py
    python3 juzga.py compara          de lo que dejó termina.sh, cuántos dibujos son iguales, punto
                                      por punto, que los guardados con los resultados

terminados.json.gz es como el de resultados/primer-intento/ (está explicado en su prueba.py), con
otros campos: antes1, un intento de la segunda red; antes48, eligiendo entre 48, solo en el primer
comienzo de cada cosa, y nuestros48 y suyos48, los que elige la nueva entre los 48 suyos y entre los
48 de sketch-rnn, sin abandonar ninguno a medias.

aciertos.json: por cada grupo, i, el número de cada comienzo, y por cada quien y en el mismo orden,
1 si el juez reconoce la cosa que se pedía.
"""

import argparse
import json
from pathlib import Path

import numpy as np

from aqui import LAS_94, LAS_256, cambian, guarda_json, importa, lee_json, nombres, signos
from aqui import DE_SKETCH
from prueba import FLOJAS, lee_pickle, los_de_google, media_y_margen
from rutas import lee_partes

SEMILLA = 2512
NUESTROS = ("antes1", "ahora1", "nueva1", "ahora48", "nueva48", "persona")
DE_LAS_94 = ("google1", "google48", "google62", "nuestros48", "suyos48")
COMPARACIONES = {
    LAS_256: (
        ("nueva1", "ahora1"),
        ("nueva48", "ahora48"),
        ("nueva1", "antes1"),
        ("ahora1", "antes1"),
    ),
    LAS_94: (
        ("nueva1", "google1"),
        ("nueva1", "google62"),
        ("ahora1", "google1"),
        ("antes1", "google1"),
        ("nueva48", "google48"),
        ("nueva48", "google1"),
        ("nueva1", "google48"),
        ("google48", "persona"),
        ("nueva1", "persona"),
        ("nueva48", "persona"),
        ("ahora48", "google48"),
        ("nueva1", "ahora1"),
        ("nueva48", "ahora48"),
        ("nuestros48", "suyos48"),
    ),
}
COSA_A_COSA = (("nueva1", "ahora1"), ("nueva48", "ahora48"), ("nueva1", "antes1"))

# ---------- los dibujos ----------


def hechos(red, grupo):
    return {caso["i"]: caso for caso in lee_partes(f"t-{red}-{grupo}")}


def junta():
    """terminados.json."""
    terminados = {}
    for grupo in ("prueba", "flojas"):
        de_red = {red: hechos(red, grupo) for red in ("nueva", "ahora", "antes")}
        de_google, elegidos = [], {}
        if grupo == "prueba":
            de_google = [lee_pickle(f"prueba_{cual}.pkl") for cual in (1, 48, 62)]
            elegidos = {caso["i"]: caso for caso in lee_json("elegidos.json")}
        terminados[grupo] = []
        for comienzo in lee_json("comienzos.json")[grupo]:
            i = comienzo["i"]
            suyos = {red: casos[i] for red, casos in de_red.items()}
            assert len({json.dumps(caso["b"]) for caso in suyos.values()}) == 1
            dibujo = {campo: comienzo[campo] for campo in ("i", "c", "n", "f", "es")}
            dibujo |= {campo: suyos["nueva"][campo] for campo in ("b", "persona")}
            for red, caso in suyos.items():
                dibujo[f"{red}1"] = caso["n1"]["p"]
                if caso["n48"]:
                    dibujo[f"{red}48"] = caso["n48"]["p"]
            if comienzo["f"] and grupo == "prueba":
                dibujo |= los_de_google(comienzo, *de_google)
                dibujo |= {campo: elegidos[i][campo] for campo in ("nuestros48", "suyos48")}
            terminados[grupo].append(dibujo)
    return terminados


def compara():
    """Dice cuántos de los dibujos que acaba de terminar cada red son como los guardados."""
    for grupo, casos in lee_json("terminados.json").items():
        guardados = {caso["i"]: caso for caso in casos}
        for red in ("nueva", "ahora", "antes"):
            partes = len(list(Path().glob(f"t-{red}-{grupo}-?.json")))
            cuenta = {}
            for caso in lee_partes(f"t-{red}-{grupo}", partes):
                suyos = {campo: caso[campo] for campo in ("b", "persona")}
                suyos |= {f"{red}{n}": caso[f"n{n}"]["p"] for n in (1, 48) if caso[f"n{n}"]}
                for campo, puntos in suyos.items():
                    if campo in guardados[caso["i"]]:
                        iguales, todos = cuenta.get(campo, (0, 0))
                        igual = puntos == guardados[caso["i"]][campo]
                        cuenta[campo] = (iguales + igual, todos + 1)
            for campo, (iguales, todos) in cuenta.items():
                print(f"{red}, {grupo}, {campo}: iguales {iguales} de {todos}")


# ---------- el juez y las cuentas ----------


def reparte(terminados):
    """Los dibujos de cada grupo que se cuenta."""
    grupos = {
        LAS_256: [dibujo for dibujo in terminados["prueba"] if dibujo["n"] < 4],
        LAS_94: [dibujo for dibujo in terminados["prueba"] if dibujo["f"]],
    }
    for cosa in FLOJAS:
        grupos[cosa] = [dibujo for dibujo in terminados["flojas"] if dibujo["es"] == cosa]
    return grupos


def pasa_el_juez(terminados, cual):
    """aciertos.json."""
    de_google = importa(DE_SKETCH / "cuenta.py")
    juez = de_google.carga_juez(cual)
    aciertos = {}
    for grupo, dibujos in reparte(terminados).items():
        cosas = [dibujo["c"] for dibujo in dibujos]
        aciertos[grupo] = dict(i=[dibujo["i"] for dibujo in dibujos])
        for quien in NUESTROS + (DE_LAS_94 if grupo == LAS_94 else ()):
            enteros = [dibujo["b"] + dibujo[quien] for dibujo in dibujos]
            reconoce = de_google.reconoce(juez, enteros, cosas)
            aciertos[grupo][quien] = [int(acierta) for acierta in reconoce]
    return aciertos


def cuenta(aciertos):
    """juez.json."""
    cuentas = {}
    for grupo in (LAS_256, LAS_94):
        azar = np.random.default_rng(SEMILLA)
        cosa_de = np.array(aciertos[grupo]["i"]) // 1000
        suyos = {q: np.array(lista, float) for q, lista in aciertos[grupo].items() if q != "i"}
        cuentas[grupo] = dict(
            casos=len(cosa_de),
            cosas=len(set(cosa_de.tolist())),
            reconoce={
                quien: [int(lista.sum()), round(100 * float(lista.mean()), 1)]
                for quien, lista in suyos.items()
            },
            diferencias={
                f"{una} menos {otra}": media_y_margen(suyos[una] - suyos[otra], cosa_de, azar)
                for una, otra in COMPARACIONES[grupo]
            },
        )
        if grupo == LAS_256:
            cuentas[grupo]["cosa a cosa"] = {}
            for una, otra in COSA_A_COSA:
                cambio = suyos[una] - suyos[otra]
                por_cosa = np.array([cambio[cosa_de == c].sum() for c in range(len(nombres))])
                cuentas[grupo]["cosa a cosa"][f"{una} menos {otra}"] = signos(por_cosa) | cambian(
                    por_cosa, 2
                )
    for cosa in FLOJAS:
        cuentas[cosa] = dict(
            casos=len(aciertos[cosa]["i"]),
            reconoce={q: sum(lista) for q, lista in aciertos[cosa].items() if q != "i"},
        )
    return cuentas


def main():
    ordenes = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ordenes.add_argument("que", nargs="?", choices=("junta", "compara"))
    ordenes.add_argument("--juez", choices=("numpy", "pytorch"))
    pide = ordenes.parse_args()
    if pide.que == "compara":
        compara()
        return
    if pide.que == "junta":
        guarda_json("terminados.json", junta())
        pide.juez = pide.juez or "numpy"
    if pide.juez:
        guarda_json("aciertos.json", pasa_el_juez(lee_json("terminados.json"), pide.juez))
    cuentas = cuenta(lee_json("aciertos.json"))
    guarda_json("juez.json", cuentas, indent=1)
    print(json.dumps(cuentas, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
