"""El control de quién dibuja y quién elige. Se hizo después de la prueba, porque lo pidió quien la
revisó: «La que dibuja» gana eligiendo entre 48, pero ¿es que dibuja mejor o que elige mejor?

Cruza las dos cosas: los 48 finales de cada red, elegidos de cinco maneras.

    python3 quien_elige.py prepara      con pr_48.pkl, de rival.py. Deja suyos.json, los finales de
                                        sketch-rnn al tamaño de la página
    node quien_elige.js 0 4 qe0.json    y con 1, 2 y 3: la nota que les pone la nuestra, y 48 suyos
    python3 quien_elige.py cuenta       elige, pasa el juez de fotos y deja quien_elige_casos.json.gz.
                                        Con pytorch detrás, el juez con el que se midió
    python3 quien_elige.py              vuelve a contar con lo guardado y deja quien_elige.json

quien_elige_casos.json.gz: por cada manera de elegir y cada red, qué final se eligió en cada
comienzo y si el juez lo reconoce, en el orden de terminados.json.
quien_elige_finales.json.gz: los dibujos que se eligen como en la página, de las dos redes, en el
mismo orden. Son los puntos que añaden al comienzo.
"""

import gzip
import json
import math
import sys

import numpy as np

from comun import guarda_json, lee_json
from cuenta import REGLAS, SEMILLA, SORTEOS, a_la_pagina, carga_juez, elige, lee_pickle, reconoce

SIN_NOTA = -8  # con esta o menos, el final no vale
A_MIRAR = 8  # de los que mejor nota tienen, a cuántos vuelve a mirar
PIDE_RECONOCER = 0.8  # cuánto pesa que se reconozca. Es la regla de la página (trabajador.js)
PISO = 0.05


REDES = ("nuestra", "suya")
NADIE = "nadie: uno cualquiera"
PROBABLE = "el más probable"
NOTA = "el de mejor nota"
PAGINA = "la nota y si lo reconoce, como la página"
RECONOCE = "el que mejor reconoce"


def el_primero(finales):
    return 0


def mejor_nota(finales):
    return max(range(len(finales)), key=lambda k: finales[k]["nota"])


def mejor_reconocido(finales):
    return max(range(len(finales)), key=lambda k: finales[k].get("ve", -1))


def como_la_pagina(finales):
    """A los ocho con mejor nota les suma lo que los reconoce, y se queda con
    el mejor."""
    mejores = sorted(range(len(finales)), key=lambda k: -finales[k]["nota"])[:A_MIRAR]

    def orden(k):
        final = finales[k]
        if final["nota"] <= SIN_NOTA:
            return final["nota"]
        return final["nota"] + PIDE_RECONOCER * math.log(final["ve"] + PISO)

    return max(mejores, key=orden)


def mas_probable(finales, regla):
    """La regla de sketch-rnn, con los nuestros: de los que acaba y añaden algo, el más probable,
    con la cuenta de `regla` (REGLAS, en cuenta.py)."""
    nota = REGLAS[regla]
    return max(
        range(len(finales)),
        key=lambda k: (
            finales[k]["nota"] > SIN_NOTA,
            nota(finales[k]["logp"], len(finales[k]["p"])),
        ),
    )


def prepara():
    con_48 = lee_pickle("pr_48.pkl")
    suyos = {}
    for comienzo in lee_json("comienzos.json")["prueba"]:
        lleva = a_la_pagina(comienzo["d"])
        suyos[comienzo["i"]] = [
            dict(p=lleva(intento["p"]), fin=intento["fin"])
            for intento in con_48["res"][comienzo["i"]][0]
        ]
    guarda_json("suyos.json", suyos)


def cuenta(cual_juez):
    """La suya elige por probabilidad con la cuenta que se fijó antes de la prueba. Con la nuestra
    se prueban las tres y se guardan todas: ninguna la mejora."""
    con_48 = lee_pickle("pr_48.pkl")
    su_regla = lee_json("ajustes.json")["regla"]
    suyos = lee_json("suyos.json")
    valorados = {x["i"]: x for parte in range(4) for x in lee_json(f"qe{parte}.json")}
    terminados = lee_json("terminados.json")
    comienzos = {x["i"]: x for x in lee_json("comienzos.json")["prueba"]}
    maneras = {
        NADIE: el_primero,
        NOTA: mejor_nota,
        PAGINA: como_la_pagina,
        RECONOCE: mejor_reconocido,
    }
    elegidos = {
        manera: {
            red: [de_red(valorados, red, caso, elige_uno) for caso in terminados] for red in REDES
        }
        for manera, elige_uno in maneras.items()
    }
    elegidos[f"{PROBABLE}: {su_regla}"] = {
        "suya": [elige(comienzos[c["i"]], con_48["res"][c["i"]][0], su_regla) for c in terminados]
    }
    for regla in REGLAS:
        elegidos.setdefault(f"{PROBABLE}: {regla}", {})["nuestra"] = [
            mas_probable(valorados[caso["i"]]["nuestros"], regla) for caso in terminados
        ]

    juez = carga_juez(cual_juez)
    cosas = [caso["c"] for caso in terminados]

    def finales(red, cuales):
        de_cada_caso = [
            suyos[str(caso["i"])] if red == "suya" else valorados[caso["i"]]["nuestros"]
            for caso in terminados
        ]
        return [final[cual]["p"] for final, cual in zip(de_cada_caso, cuales)]

    def aciertos(red, cuales):
        dibujos = [caso["b"] + p for caso, p in zip(terminados, finales(red, cuales))]
        return [int(acierta) for acierta in reconoce(juez, dibujos, cosas)]

    guardado = {
        manera: {red: dict(elegidos=l, aciertos=aciertos(red, l)) for red, l in por_red.items()}
        for manera, por_red in elegidos.items()
    }
    como_en_la_pagina = {red: finales(red, l) for red, l in elegidos[PAGINA].items()}
    for nombre, lo_que_hay in (("casos", guardado), ("finales", como_en_la_pagina)):
        with gzip.open(f"quien_elige_{nombre}.json.gz", "wt", encoding="utf8") as fichero:
            json.dump(lo_que_hay, fichero, ensure_ascii=False)


def de_red(valorados, red, caso, elige_uno):
    return elige_uno(valorados[caso["i"]]["nuestros" if red == "nuestra" else "suyos"])


def di():
    """Cuántos se reconocen de cada 100, y las diferencias con su margen del 95 %."""
    guardado = lee_json("quien_elige_casos.json")
    antes = lee_json("aciertos.json")
    cosa_de = np.array([caso["c"] for caso in lee_json("terminados.json")])
    cosas = sorted(set(cosa_de.tolist()))

    def diferencia(una, otra):
        azar = np.random.default_rng(SEMILLA)
        caso_a_caso = np.array(una, float) - np.array(otra, float)
        medias = np.array([caso_a_caso[cosa_de == cosa].mean() for cosa in cosas])
        sorteos = medias[azar.integers(0, len(cosas), (SORTEOS, len(cosas)))].mean(1)
        abajo, arriba = np.percentile(sorteos, [2.5, 97.5])
        return [round(100 * float(x), 1) for x in (caso_a_caso.mean(), abajo, arriba)]

    reconocidos = {
        manera: {
            red: [sum(x["aciertos"]), round(100 * sum(x["aciertos"]) / len(cosa_de), 1)]
            for red, x in por_red.items()
        }
        for manera, por_red in guardado.items()
    }
    con_la_nuestra = guardado[PAGINA]["suya"]["aciertos"]
    diferencias = {
        "sus 48 elegidos por la nuestra menos la de la página": diferencia(
            con_la_nuestra, antes["nuestra48"]
        ),
        "sus 48 elegidos por la nuestra menos su mejor modo": diferencia(
            con_la_nuestra, antes["suya1"]
        ),
        "nuestros 48 sin abandonar ninguno menos la de la página": diferencia(
            guardado[PAGINA]["nuestra"]["aciertos"], antes["nuestra48"]
        ),
    }
    guarda_json(
        "quien_elige.json",
        dict(casos=len(cosa_de), reconoce=reconocidos, diferencias=diferencias),
    )
    for manera, por_red in reconocidos.items():
        print(manera, *(f"{red}: {n} ({cien})" for red, (n, cien) in por_red.items()), sep=" | ")
    for cual, (media, abajo, arriba) in diferencias.items():
        print(f"{cual}: {media} ({abajo} a {arriba})")


if __name__ == "__main__":
    orden = sys.argv[1] if len(sys.argv) > 1 else ""
    if orden == "prepara":
        prepara()
    elif orden == "cuenta":
        cuenta(sys.argv[2] if len(sys.argv) > 2 else "numpy")
        di()
    else:
        di()
