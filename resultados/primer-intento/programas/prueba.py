"""La prueba reservada: cuántos dibujos reconoce el juez de fotos de siempre.

    python3 prueba.py                  vuelve a contarlo todo con los aciertos guardados: juez.json
    python3 prueba.py --juez numpy     lo mismo, pero el juez vuelve a mirar los dibujos. Con numpy
    python3 prueba.py --juez pytorch   basta un compilador de C; con pytorch, que es como se midió,
                                       hacen falta PyTorch y pinta.so (ver ORDENES.md)
    python3 prueba.py junta [red]      junta en terminados.json lo que dejaron termina.sh, con las
                                       redes `red` (nueva, si no se dice) y ahora, y rival.py, y
                                       pasa el juez. También admite --juez; sin él, el de numpy
    python3 prueba.py compara [red]    de lo que dejaron termina.sh, cuántos dibujos son iguales,
                                       punto por punto, que los guardados con los resultados

En estos ficheros, «ahora» es la red que había en la página el día de la prueba, la segunda; «nueva»,
la que salió de practicar con premio, la tercera, y «google», sketch-rnn. La de la página es hoy otra,
la cuarta (resultados/variedad/).

terminados.json.gz: {"prueba": [...], "flojas": [...]}. De cada comienzo, además de i, c, f, es y n,
que son como en comienzos.json:
    b         los puntos del comienzo, al tamaño de la página
    persona, nueva1, nueva48, ahora1, ahora48, google1, google48, google62
              los puntos que añade cada quien: la persona que lo empezó, cada red con un intento y
              con 48, y sketch-rnn con uno a 0,1 de temperatura, con 48 y con uno a 0,62. Los de
              Google, solo en las cosas de las que publicó red

aciertos.json: por cada grupo, i, el número de cada comienzo, y, por cada quien y en el mismo orden,
1 si el juez reconoce la cosa que se pedía.
"""

import argparse
import gzip
import json
import pickle
from pathlib import Path

import numpy as np

from rutas import DATOS, DE_SKETCH, busca, importa, lee_json, lee_partes, nombres

de_google = importa(DE_SKETCH / "cuenta.py")  # el juez y las medidas de la comparación anterior

LAS_256, LAS_94 = "las 256 cosas", "las 94 comunes"
FLOJAS = ("bicicleta", "coche", "dragón")
NUESTROS = ("nueva1", "ahora1", "nueva48", "ahora48", "persona")
QUIENES = {
    LAS_256: NUESTROS,
    LAS_94: (
        "nueva1",
        "ahora1",
        "google1",
        "nueva48",
        "ahora48",
        "google48",
        "persona",
        "google62",
    ),
    "bicicleta": ("nueva1", "ahora1", "google1", "nueva48", "ahora48", "google48", "persona"),
    "coche": NUESTROS,
    "dragón": NUESTROS,
}
COMPARACIONES = {
    LAS_256: (
        ("nueva1", "ahora1"),
        ("nueva48", "ahora48"),
        ("nueva1", "persona"),
        ("nueva1", "ahora48"),
    ),
    LAS_94: (
        ("nueva1", "google1"),
        ("nueva1", "google62"),
        ("ahora1", "google1"),
        ("nueva48", "google48"),
        ("nueva48", "google1"),
        ("nueva1", "google48"),
        ("google48", "persona"),
        ("nueva1", "persona"),
        ("nueva48", "persona"),
        ("ahora48", "google48"),
        ("nueva1", "ahora1"),
        ("nueva48", "ahora48"),
    ),
}
SEMILLA = 2412
SORTEOS = 10000  # de las cosas, para los márgenes
REGLA = "media por punto"  # con la que elige sketch-rnn, fijada en la comparación anterior

# ---------- juntar los dibujos ----------


def lee_pickle(nombre):
    with open(nombre, "rb") as fichero:
        return pickle.load(fichero)["res"]


def los_de_google(comienzo, con_1, con_48, a_062):
    """Los tres finales de sketch-rnn, llevados al tamaño de la página."""
    i = comienzo["i"]
    if i not in con_1:
        return {}
    lleva = de_google.a_la_pagina(comienzo["d"])
    intentos = con_48[i][0]
    elegido = intentos[de_google.elige(comienzo, intentos, REGLA)]
    return dict(
        google1=lleva(con_1[i][0][0]["p"]),
        google48=lleva(elegido["p"]),
        google62=lleva(a_062[i][0][0]["p"]) if a_062 else None,
    )


def con_nombre(red, hecho):
    """Lo que dejó termina.js de un comienzo, como se llama en terminados.json. `red`: nueva o
    ahora."""
    return {
        "b": hecho["b"],
        "persona": hecho["persona"],
        f"{red}1": hecho["n1"]["p"],
        f"{red}48": hecho["n48"]["p"],
    }


def junta(red):
    """terminados.json."""
    terminados = {}
    for grupo in ("prueba", "flojas"):
        nueva, ahora = (
            {caso["i"]: caso for caso in lee_partes(f"t-{quien}-{grupo}")}
            for quien in (red, "ahora")
        )
        con_1, con_48 = (lee_pickle(f"{grupo}_{intentos}.pkl") for intentos in (1, 48))
        a_062 = lee_pickle("prueba_62.pkl") if grupo == "prueba" else None
        terminados[grupo] = []
        for comienzo in lee_json("comienzos.json")[grupo]:
            i = comienzo["i"]
            assert nueva[i]["b"] == ahora[i]["b"]
            terminados[grupo].append(
                {
                    **{campo: comienzo[campo] for campo in ("i", "c", "n", "f", "es")},
                    **con_nombre("nueva", nueva[i]),
                    **con_nombre("ahora", ahora[i]),
                    **los_de_google(comienzo, con_1, con_48, a_062),
                }
            )
    return terminados


def compara(red):
    """Dice cuántos de los dibujos que acaba de terminar cada red son como los guardados."""
    with gzip.open(DATOS / "terminados.json.gz", "rt", encoding="utf8") as fichero:
        guardados = json.load(fichero)
    for fichero, nombre in ((red, "nueva"), ("ahora", "ahora")):
        for grupo, casos in guardados.items():
            partes = len(list(Path().glob(f"t-{fichero}-{grupo}-?.json")))
            hechos = {
                hecho["i"]: con_nombre(nombre, hecho)
                for hecho in lee_partes(f"t-{fichero}-{grupo}", partes)
            }
            iguales = {
                campo: sum(
                    caso["i"] in hechos and hechos[caso["i"]][campo] == caso[campo]
                    for caso in casos
                )
                for campo in ("b", "persona", f"{nombre}1", f"{nombre}48")
            }
            print(f"{fichero}, {grupo}: hechos {len(hechos)} de {len(casos)}. Iguales:", iguales)


# ---------- lo que reconoce el juez ----------


def reparte(terminados):
    """Los dibujos de cada grupo que se cuenta."""
    prueba, flojas = terminados["prueba"], terminados["flojas"]
    grupos = {
        LAS_256: [dibujo for dibujo in prueba if dibujo["n"] < 4],
        LAS_94: [dibujo for dibujo in prueba if dibujo["f"]],
    }
    for cosa in FLOJAS:
        grupos[cosa] = [dibujo for dibujo in flojas if dibujo["es"] == cosa]
    return grupos


def pasa_el_juez(terminados, cual):
    """aciertos.json."""
    juez = de_google.carga_juez(cual)
    aciertos = {}
    for grupo, dibujos in reparte(terminados).items():
        cosas = [dibujo["c"] for dibujo in dibujos]
        aciertos[grupo] = dict(i=[dibujo["i"] for dibujo in dibujos])
        for quien in QUIENES[grupo]:
            enteros = [dibujo["b"] + dibujo[quien] for dibujo in dibujos]
            reconoce = de_google.reconoce(juez, enteros, cosas)
            aciertos[grupo][quien] = [int(acierta) for acierta in reconoce]
    return aciertos


# ---------- las cuentas ----------


def media_y_margen(diferencia, cosa_de, azar):
    """La media y los dos extremos del margen del 95 %, de cada 100. Para el margen se sortean las
    cosas enteras, con todos sus dibujos."""
    cosas = sorted(set(cosa_de.tolist()))
    medias = np.array([diferencia[cosa_de == cosa].mean() for cosa in cosas])
    sorteos = medias[azar.integers(0, len(cosas), (SORTEOS, len(cosas)))].mean(1)
    extremos = np.percentile(sorteos, [2.5, 97.5])
    return [round(100 * float(valor), 1) for valor in (medias.mean(), *extremos)]


def cosa_a_cosa(cambio, cosa_de):
    """En cuántas cosas se reconocen más dibujos, igual o menos, y las diez que más pierden."""
    por_cosa = np.array([cambio[cosa_de == cosa].sum() for cosa in range(len(nombres))])
    peores = [cosa for cosa in np.argsort(por_cosa, kind="stable")[:10] if por_cosa[cosa] < 0]
    return dict(
        suben=int((por_cosa > 0).sum()),
        igual=int((por_cosa == 0).sum()),
        bajan=int((por_cosa < 0).sum()),
        peores=[f"{nombres[cosa]} {int(por_cosa[cosa])}" for cosa in peores],
    )


def cuenta(aciertos):
    """juez.json."""
    azar = np.random.default_rng(SEMILLA)
    cuentas = {}
    for grupo in (LAS_256, LAS_94):
        cosa_de = np.array(aciertos[grupo]["i"]) // 1000
        suyos = {quien: np.array(aciertos[grupo][quien], float) for quien in QUIENES[grupo]}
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
            for intentos in (1, 48):
                cambio = suyos[f"nueva{intentos}"] - suyos[f"ahora{intentos}"]
                cuentas[grupo][f"cosas a {intentos}"] = cosa_a_cosa(cambio, cosa_de)
                cuentas[grupo][f"dibujos a {intentos}"] = dict(
                    gana=int((cambio > 0).sum()), pierde=int((cambio < 0).sum())
                )
    for cosa in FLOJAS:
        cuentas[cosa] = dict(
            casos=len(aciertos[cosa]["i"]),
            reconoce={quien: sum(aciertos[cosa][quien]) for quien in QUIENES[cosa]},
        )
    return cuentas


def main():
    ordenes = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    ordenes.add_argument("que", nargs="?", choices=("junta", "compara"))
    ordenes.add_argument("red", nargs="?", default="nueva")
    ordenes.add_argument("--juez", choices=("numpy", "pytorch"))
    pide = ordenes.parse_args()
    if pide.que == "compara":
        compara(pide.red)
        return
    if pide.que == "junta":
        terminados = junta(pide.red)
        with open("terminados.json", "w", encoding="utf8") as fichero:
            json.dump(terminados, fichero, ensure_ascii=False)
        pide.juez = pide.juez or "numpy"
    if pide.juez:
        aciertos = pasa_el_juez(lee_json("terminados.json"), pide.juez)
        with open("aciertos.json", "w", encoding="utf8") as fichero:
            json.dump(aciertos, fichero, ensure_ascii=False)
    else:
        print(f"Los aciertos del juez se leen de {busca('aciertos.json')}")
        aciertos = lee_json("aciertos.json")
    cuentas = json.dumps(cuenta(aciertos), ensure_ascii=False, indent=1)
    with open("juez.json", "w", encoding="utf8") as fichero:
        fichero.write(cuentas)
    print(cuentas)


if __name__ == "__main__":
    main()
