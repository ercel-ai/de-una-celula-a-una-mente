"""Cuenta cuántos dibujos de cada procedencia reconocieron los revisores.

    python3 cuenta.py            vuelve a contarlo todo con claves.json y respuestas.json. Deja
                                 cuenta.json
    python3 cuenta.py --juez     además, el juez de fotos mira los dibujos de «otro azar» y se
                                 apunta. Hace falta un compilador de C. Sin él, se copia lo que ya
                                 hubiera en cuenta.json

claves.json y respuestas.json: por cada tanda, una lista por revisor con sus 188 casillas. En claves,
el número del comienzo y de quién es el dibujo; en respuestas, qué dijo que era y si lo veía claro.

Los márgenes son del 95 % y salen de sortear las 94 cosas, cada una con todos sus dibujos.
"""

import sys

import numpy as np

from tandas import DE_SKETCH, PRIMER_INTENTO, TANDAS, finales, guarda_json, importa, lee, los_752
from tandas import nombres

SEMILLA, SORTEOS = 5, 10000
DIFERENCIAS = {
    "otro azar": (
        ("nueva", "google"),
        ("nueva", "anterior"),
        ("nueva", "persona"),
        ("anterior", "google"),
    ),
    "un intento": (("nueva", "google"),),
    "entre 48": (("nueva", "google"),),
}
CONTRA_UN_INTENTO = "contra sketch-rnn a un intento, en los mismos comienzos"
LO_QUE_SUMA_ELEGIR = "menos con un intento, en los mismos comienzos"


def por_ciento(aciertos, dibujos):
    return round(100 * int(aciertos) / int(dibujos), 1)


def margen(sorteados):
    return [round(float(x), 1) for x in np.percentile(sorteados, [2.5, 97.5])]


def casillas(tanda, claves, respuestas):
    """Cada dibujo que se enseñó: comienzo, de quién es, qué se dijo que era y si se veía claro."""
    for suyas, dichas in zip(claves[tanda], respuestas[tanda], strict=True):
        for (i, quien), (dice, claro) in zip(suyas, dichas, strict=True):
            assert dice in nombres, f"{dice} no está en la lista"
            yield i, quien, dice, claro


def mira_el_juez(tanda, comienzos):
    """De cada quien, los comienzos cuyo dibujo reconoce el juez de fotos."""
    de_google = importa(DE_SKETCH / "cuenta.py")
    juez = de_google.carga_juez()
    aciertos = {}
    for quien, puntos in finales(tanda, comienzos).items():
        dibujos = [comienzo["b"] + puntos[comienzo["i"]] for comienzo in comienzos]
        bien = de_google.reconoce(juez, dibujos, [comienzo["c"] for comienzo in comienzos])
        aciertos[quien] = {comienzo["i"]: int(x) for comienzo, x in zip(comienzos, bien)}
    return aciertos


def lo_que_dijo_el_juez(tanda):
    """Lo mismo, en los dibujos de la prueba, que ya miró."""
    guardados = lee("aciertos.json", PRIMER_INTENTO)["las 94 comunes"]
    return {
        quien: dict(zip(guardados["i"], guardados[campo]))
        for quien, campo in TANDAS[tanda].finales.items()
    }


def sortea_cosas(comienzos):
    """De qué cosa es cada comienzo, cuáles son las cosas y cuáles salen en cada sorteo."""
    cosa_de = {comienzo["i"]: comienzo["es"] for comienzo in comienzos}
    cosas = sorted(set(cosa_de.values()))
    sorteos = np.random.default_rng(SEMILLA).integers(0, len(cosas), (SORTEOS, len(cosas)))
    return cosa_de, cosas, sorteos


def contra_un_intento(comienzos, vistas, de_un_intento, quien_ahora="nueva", quien_antes="google"):
    """Los dibujos de `quien_ahora` en una tanda contra los que hizo `quien_antes` a un intento, en los
    mismos comienzos. Salen de otra tanda: los miraron otros revisores. Sin decir quiénes, la nueva
    contra el mejor modo de sketch-rnn."""
    cosa_de, cosas, sorteos = sortea_cosas(comienzos)
    antes = {i: dice == cosa_de[i] for i, quien, dice, _ in de_un_intento if quien == quien_antes}
    # por cada cosa, los que se reconocen de uno y de otro y cuántos comienzos son
    por_cosa = np.zeros((len(cosas), 3))
    for i, quien, dice, _ in vistas:
        if quien == quien_ahora:
            por_cosa[cosas.index(cosa_de[i])] += (dice == cosa_de[i], antes[i], 1)
    nuestros, suyos, dibujos = por_cosa.sum(0)
    elegidas = por_cosa[sorteos].sum(1)
    diferencias = 100 * (elegidas[:, 0] - elegidas[:, 1]) / elegidas[:, 2]
    return dict(
        aciertos=int(suyos),
        dibujos=int(dibujos),
        reconocen=por_ciento(suyos, dibujos),
        diferencia=[por_ciento(nuestros - suyos, dibujos), *margen(diferencias)],
    )


def cuenta(tanda, comienzos, vistas, juez):
    cosa_de, cosas, sorteos = sortea_cosas(comienzos)
    quienes, sorteado = {}, {}
    for quien in TANDAS[tanda].finales:
        # por cada cosa, los que reconocen los revisores, los que reconoce el juez y cuántos son
        por_cosa = np.zeros((len(cosas), 3))
        claros = 0
        for i, de_quien, dice, claro in vistas:
            if de_quien != quien:
                continue
            acierta = dice == cosa_de[i]
            por_cosa[cosas.index(cosa_de[i])] += (acierta, juez[quien][i] if juez else 0, 1)
            claros += claro and acierta
        aciertos, del_juez, dibujos = por_cosa.sum(0)
        elegidas = por_cosa[sorteos].sum(1)
        sorteado[quien] = 100 * elegidas[:, 0] / elegidas[:, 2]
        quienes[quien] = dict(
            aciertos=int(aciertos),
            dibujos=int(dibujos),
            reconocen=por_ciento(aciertos, dibujos),
            margen=margen(sorteado[quien]),
            viendolo_claro=por_ciento(claros, dibujos),
        )
        if juez:
            quienes[quien]["juez"] = por_ciento(del_juez, dibujos)
            de_mas = 100 * (elegidas[:, 1] - elegidas[:, 0]) / elegidas[:, 2]
            quienes[quien]["el juez pone de más"] = [
                round(100 * (del_juez - aciertos) / dibujos, 1),
                *margen(de_mas),
            ]

    def diferencia(una, otra):
        partes = [quienes[quien]["aciertos"] / quienes[quien]["dibujos"] for quien in (una, otra)]
        return [round(100 * (partes[0] - partes[1]), 1), *margen(sorteado[una] - sorteado[otra])]

    return dict(
        revisores=TANDAS[tanda].revisores,
        quienes=quienes,
        diferencias={
            f"{una} menos {otra}": diferencia(una, otra) for una, otra in DIFERENCIAS[tanda]
        },
    )


def main():
    comienzos = los_752()
    claves, respuestas = lee("claves.json"), lee("respuestas.json")
    todas = {tanda: list(casillas(tanda, claves, respuestas)) for tanda in TANDAS}
    salida = {}
    for tanda, vistas in todas.items():
        if tanda != "otro azar":
            juez = lo_que_dijo_el_juez(tanda)
        else:
            juez = mira_el_juez(tanda, comienzos) if "--juez" in sys.argv else None
        salida[tanda] = cuenta(tanda, comienzos, vistas, juez)
        if tanda != "un intento":
            salida[tanda][CONTRA_UN_INTENTO] = contra_un_intento(
                comienzos, vistas, todas["un intento"]
            )
        if tanda == "entre 48":
            salida[tanda][LO_QUE_SUMA_ELEGIR] = {
                quien: contra_un_intento(comienzos, vistas, todas["un intento"], quien, quien)
                for quien in ("nueva", "google")
            }
        if juez is None:
            for quien, antes in lee("cuenta.json")[tanda]["quienes"].items():
                for dato in ("juez", "el juez pone de más"):
                    salida[tanda]["quienes"][quien][dato] = antes[dato]
    guarda_json("cuenta.json", salida, indent=1)
    for tanda, contada in salida.items():
        print(tanda)
        for quien, x in contada["quienes"].items():
            print(f"  {quien}: {x['aciertos']} de {x['dibujos']}, {x['reconocen']} {x['margen']}")
        for cual, valores in contada["diferencias"].items():
            print(f"  {cual}: {valores}")
        if suyos := contada.get(CONTRA_UN_INTENTO):
            print(f"  {CONTRA_UN_INTENTO}: {suyos['reconocen']} {suyos['diferencia']}")
        for quien, suyos in contada.get(LO_QUE_SUMA_ELEGIR, {}).items():
            print(f"  {quien} {LO_QUE_SUMA_ELEGIR}: {suyos['reconocen']} {suyos['diferencia']}")


if __name__ == "__main__":
    main()
