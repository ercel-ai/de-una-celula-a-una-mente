"""Con la tercera red, ¿gana a sketch-rnn por dibujar o por saber elegir? Lo que se mide y qué
cuenta como qué se escribió antes, en ANTES_DE_MEDIR.md.

    python3 dibuja_o_elige.py                 vuelve a contar con lo guardado: cuenta.json
    python3 dibuja_o_elige.py prepara 752 pr_48.pkl
    python3 dibuja_o_elige.py prepara 368 prueba_48.pkl
                                              deja en 752/ o en 368/ lo que leen quien_elige.js y
                                              termina.sh: terminados.json, comienzos.json y
                                              suyos.json. El .pkl son los 48 finales de cada
                                              comienzo, de rival.py o de contra_google.py
    python3 dibuja_o_elige.py juzga pr_48.pkl prueba_48.pkl [pytorch|numpy]
                                              con lo que dejaron aquellos en las dos carpetas, elige
                                              de cada manera y pasa el juez de fotos. Deja
                                              casos.json.gz, finales.json.gz y notas.json.gz
    python3 dibuja_o_elige.py repite [numpy|pytorch]
                                              el juez vuelve a mirar los de finales.json.gz, y dice
                                              en cuántos no ve lo mismo que en casos.json.gz

Antes de «juzga», en cada carpeta, las notas: node ../programas/quien_elige.js 0 4 qe0.json pesos.js,
y con 1, 2 y 3. Y en 752/ la búsqueda de la página: primer-intento/programas/termina.sh nuestra
pesos.js prueba.

Los dos grupos de comienzos: «752», los de resultados/sketch-rnn/, y «368», los de
resultados/primer-intento/ de las 46 cosas cuyas redes de Google teníamos. En los ficheros,
«nuestra» es la tercera red y «suya», sketch-rnn. Todo va en el orden de `i`.

casos.json.gz, de cada grupo:
    i         el número de cada comienzo
    elige     por cada manera de elegir y cada red, cuál de los 48 se elige (elegidos) y si el juez
              lo reconoce (aciertos)
    pagina    lo mismo con la búsqueda de la página, que abandona a medias los que prometen menos,
              y con un solo intento. Solo de la nuestra y solo en los 752: en los otros ya estaba
    de_48     cuántos de los 48 finales de cada red reconoce el juez en cada comienzo
finales.json.gz, los puntos que añaden al comienzo los que se eligen como en la página: los de cada
    red y, en los 752, los de la búsqueda de la página
notas.json.gz, por cada red, comienzo y final: la nota que le pone la nuestra y lo que lo reconoce.
    Con eso se eligen, y se puede volver a elegir. -8 y -9, sin lo segundo, son los que no valen
"""

import gzip
import json
import sys
from pathlib import Path

import numpy as np

AQUI = Path(__file__).absolute().parent
DE_SKETCH = AQUI.parent
PRIMER_INTENTO = DE_SKETCH.parent / "primer-intento"
sys.path.insert(0, str(DE_SKETCH / "programas"))

from cuenta import REGLAS, SEMILLA, SORTEOS, a_la_pagina, carga_juez, elige, lee_pickle, reconoce
from quien_elige import (
    NADIE,
    NOTA,
    PAGINA,
    PROBABLE,
    RECONOCE,
    como_la_pagina,
    el_primero,
    mas_probable,
    mejor_nota,
    mejor_reconocido,
)

LOS_752, LOS_368 = "752", "368"
REDES = {"nuestra": "nuestros", "suya": "suyos"}  # como las llama quien_elige.js
SU_REGLA = "media por punto"  # con la que elige sketch-rnn, fijada antes de la primera prueba
INTENTOS = 48
DECIMALES = 5  # con los que se guardan las notas: con estos se elige lo mismo


# ---------- leer y guardar ----------


def lee(ruta):
    """Un fichero de datos, comprimido o no."""
    ruta = Path(ruta)
    comprimido = ruta.with_name(f"{ruta.name}.gz")
    if not ruta.exists() and comprimido.exists():
        ruta = comprimido
    abre = gzip.open if ruta.suffix == ".gz" else open
    with abre(ruta, "rt", encoding="utf8") as fichero:
        return json.load(fichero)


def guarda(ruta, datos, **opciones):
    abre = gzip.open if str(ruta).endswith(".gz") else open
    with abre(ruta, "wt", encoding="utf8") as fichero:
        json.dump(datos, fichero, ensure_ascii=False, **opciones)


def lee_lo_guardado(nombre):
    """De la carpeta donde se lanza o, si no está, de los datos guardados con este programa."""
    aqui = [ruta for ruta in (Path(nombre), Path(f"{nombre}.gz")) if ruta.exists()]
    return lee(aqui[0] if aqui else AQUI / nombre)


def ya_terminados(grupo, numeros):
    """De cada comienzo, lo que se guardó en su comparación: b, los puntos del comienzo; c, la cosa,
    y los finales de entonces."""
    if grupo == LOS_752:
        casos = lee(DE_SKETCH / "terminados.json")
    else:
        casos = lee(PRIMER_INTENTO / "terminados.json")["prueba"]
    por_numero = {caso["i"]: caso for caso in casos}
    return [por_numero[i] for i in numeros]


def ya_juzgados(grupo, numeros):
    """Los aciertos que se guardaron en su comparación y aquí hacen falta."""
    if grupo == LOS_752:
        aciertos = lee(DE_SKETCH / "aciertos.json")
        orden = [caso["i"] for caso in lee(DE_SKETCH / "terminados.json")]
        nombres = {"suya1": "suya1", "suya48": "suya48", "persona": "persona"}
    else:
        aciertos = lee(PRIMER_INTENTO / "aciertos.json")["las 94 comunes"]
        orden = aciertos["i"]
        nombres = {
            "suya1": "google1",
            "suya48": "google48",
            "persona": "persona",
            "nuestra1": "nueva1",
            "nuestra48": "nueva48",
        }
    puesto = {i: k for k, i in enumerate(orden)}
    return {
        quien: [aciertos[nombre][puesto[i]] for i in numeros] for quien, nombre in nombres.items()
    }


def comienzos_de(grupo):
    carpeta = DE_SKETCH if grupo == LOS_752 else PRIMER_INTENTO
    return {comienzo["i"]: comienzo for comienzo in lee(carpeta / "comienzos.json")["prueba"]}


# ---------- preparar ----------


def prepara(grupo, pickle):
    intentos_de = lee_pickle(pickle)["res"]
    comienzos = [c for c in comienzos_de(grupo).values() if c["i"] in intentos_de]
    numeros = [comienzo["i"] for comienzo in comienzos]
    suyos = {}
    for comienzo in comienzos:
        lleva = a_la_pagina(comienzo["d"])
        suyos[comienzo["i"]] = [
            dict(p=lleva(intento["p"]), fin=intento["fin"])
            for intento in intentos_de[comienzo["i"]][0]
        ]
    Path(grupo).mkdir(exist_ok=True)
    casos = [{campo: x[campo] for campo in ("i", "c", "b")} for x in ya_terminados(grupo, numeros)]
    guarda(f"{grupo}/terminados.json", casos)
    guarda(f"{grupo}/comienzos.json", dict(prueba=comienzos))
    guarda(f"{grupo}/suyos.json", suyos)
    print(f"{grupo}/: {len(numeros)} comienzos")


# ---------- elegir y pasar el juez ----------


def maneras_de_elegir(valorados, comienzos, intentos_de):
    """Por cada manera y cada red, cuál de los 48 de cada comienzo."""
    maneras = {
        NADIE: el_primero,
        NOTA: mejor_nota,
        PAGINA: como_la_pagina,
        RECONOCE: mejor_reconocido,
    }
    elegidos = {
        manera: {red: [cual(caso[campo]) for caso in valorados] for red, campo in REDES.items()}
        for manera, cual in maneras.items()
    }
    for regla in REGLAS:
        elegidos[f"{PROBABLE}: {regla}"] = {
            "nuestra": [mas_probable(caso["nuestros"], regla) for caso in valorados]
        }
    elegidos[f"{PROBABLE}: {SU_REGLA}"]["suya"] = [
        elige(comienzo, intentos_de[comienzo["i"]][0], SU_REGLA) for comienzo in comienzos
    ]
    return elegidos


def redondea_notas(finales):
    return [
        [round(final[campo], DECIMALES) for campo in ("nota", "ve") if campo in final]
        for final in finales
    ]


def comprueba_el_redondeo(notas, elegidos):
    """Con las notas que se guardan se tiene que elegir lo mismo que con las enteras."""
    for red, de_la_red in notas.items():
        for finales, elegido in zip(de_la_red, elegidos[red]):
            con_nombre = [dict(zip(("nota", "ve"), final)) for final in finales]
            assert como_la_pagina(con_nombre) == elegido


def juzga_un_grupo(grupo, pickle, juez):
    intentos_de = lee_pickle(pickle)["res"]
    casos = lee(f"{grupo}/terminados.json")
    numeros = [caso["i"] for caso in casos]
    suyos = lee(f"{grupo}/suyos.json")
    por_numero = {x["i"]: x for parte in range(4) for x in lee(f"{grupo}/qe{parte}.json")}
    valorados = [por_numero[i] for i in numeros]
    comienzos = comienzos_de(grupo)
    elegidos = maneras_de_elegir(valorados, [comienzos[i] for i in numeros], intentos_de)
    finales = {
        "nuestra": [[final["p"] for final in caso["nuestros"]] for caso in valorados],
        "suya": [[final["p"] for final in suyos[str(i)]] for i in numeros],
    }

    def aciertos(por_comienzo):
        """`por_comienzo`: de cada comienzo, una lista de finales. Un 1 o un 0 por cada uno."""
        dibujos = [caso["b"] + p for caso, suyos in zip(casos, por_comienzo) for p in suyos]
        cosas = [caso["c"] for caso, suyos in zip(casos, por_comienzo) for _ in suyos]
        return reconoce(juez, dibujos, cosas).astype(int).reshape(len(casos), -1)

    juzgados = {red: aciertos(todos) for red, todos in finales.items()}
    fila = np.arange(len(casos))
    guardado = dict(
        i=numeros,
        elige={
            manera: {
                red: dict(elegidos=l, aciertos=juzgados[red][fila, l].tolist())
                for red, l in por_red.items()
            }
            for manera, por_red in elegidos.items()
        },
        de_48={red: por_final.sum(1).tolist() for red, por_final in juzgados.items()},
    )
    dibujos = {
        red: [de_uno[k] for de_uno, k in zip(finales[red], elegidos[PAGINA][red])] for red in REDES
    }
    if grupo == LOS_752:
        hechos = {
            x["i"]: x for parte in range(4) for x in lee(f"752/t-nuestra-prueba-{parte}.json")
        }
        dibujos["pagina"] = [hechos[i]["n48"]["p"] for i in numeros]
        un_intento = [hechos[i]["n1"]["p"] for i in numeros]
        guardado["pagina"] = {
            "nuestra48": aciertos([[p] for p in dibujos["pagina"]])[:, 0].tolist(),
            "nuestra1": aciertos([[p] for p in un_intento])[:, 0].tolist(),
        }
    notas = {
        red: [redondea_notas(caso[campo]) for caso in valorados] for red, campo in REDES.items()
    }
    comprueba_el_redondeo(notas, elegidos[PAGINA])
    return guardado, dibujos, notas


def juzga(pickle_752, pickle_368, cual_juez="pytorch"):
    juez = carga_juez(cual_juez)

    def por_partes(dibujos, de_una_vez=8192):
        """Son más de cien mil fotos: de todas a la vez no caben."""
        trozos = range(0, len(dibujos), de_una_vez)
        return np.concatenate([juez(dibujos[k : k + de_una_vez]) for k in trozos])

    hecho = {
        grupo: juzga_un_grupo(grupo, pickle, por_partes)
        for grupo, pickle in ((LOS_752, pickle_752), (LOS_368, pickle_368))
    }
    for k, nombre in enumerate(("casos", "finales", "notas")):
        guarda(f"{nombre}.json.gz", {grupo: partes[k] for grupo, partes in hecho.items()})


def repite(cual_juez="numpy"):
    juez = carga_juez(cual_juez)
    casos, finales = lee_lo_guardado("casos.json"), lee_lo_guardado("finales.json")
    for grupo, dibujos in finales.items():
        comienzos = ya_terminados(grupo, casos[grupo]["i"])
        cosas = [comienzo["c"] for comienzo in comienzos]
        for quien, puntos in dibujos.items():
            enteros = [comienzo["b"] + p for comienzo, p in zip(comienzos, puntos)]
            ahora = reconoce(juez, enteros, cosas).astype(int)
            antes = np.array(
                casos[grupo]["pagina"]["nuestra48"]
                if quien == "pagina"
                else casos[grupo]["elige"][PAGINA][quien]["aciertos"]
            )
            print(
                f"{grupo}, {quien}: {ahora.sum()} donde eran {antes.sum()}. "
                f"Distintos, {(ahora != antes).sum()} de {len(antes)}"
            )


# ---------- contar ----------

ELEGIDOS_POR_LA_NUESTRA = "los de Google elegidos por la nuestra"
DE_LA_PAGINA = "la página entera"
ELEGIDOS_POR_GOOGLE = "los de Google elegidos por ella"
SU_MEJOR_MODO = "un intento de Google, su mejor modo"
UN_INTENTO = "un intento de la nuestra"
SIN_ABANDONAR = "los 48 nuestros sin abandonar ninguno"
DIFERENCIAS = (
    (ELEGIDOS_POR_LA_NUESTRA, DE_LA_PAGINA),  # la que manda
    (ELEGIDOS_POR_LA_NUESTRA, SIN_ABANDONAR),
    (ELEGIDOS_POR_LA_NUESTRA, ELEGIDOS_POR_GOOGLE),
    (ELEGIDOS_POR_LA_NUESTRA, SU_MEJOR_MODO),
    (DE_LA_PAGINA, ELEGIDOS_POR_GOOGLE),
    (DE_LA_PAGINA, SU_MEJOR_MODO),
    (UN_INTENTO, SU_MEJOR_MODO),
)


def media_y_margen(una, otra, cosa_de):
    """La diferencia, de cada 100, con su margen del 95 %, sorteando las cosas enteras."""
    azar = np.random.default_rng(SEMILLA)
    resta = np.array(una, float) - np.array(otra, float)
    medias = np.array([resta[cosa_de == cosa].mean() for cosa in np.unique(cosa_de)])
    sorteos = medias[azar.integers(0, len(medias), (SORTEOS, len(medias)))].mean(1)
    return [round(100 * float(x), 1) for x in (resta.mean(), *np.percentile(sorteos, [2.5, 97.5]))]


def cuenta_un_grupo(grupo, caso_a_caso):
    numeros = caso_a_caso["i"]
    cosa_de = np.array([caso["c"] for caso in ya_terminados(grupo, numeros)])

    def diferencia(una, otra):
        return media_y_margen(una, otra, cosa_de)

    def cuantos(aciertos):
        return [sum(aciertos), round(100 * sum(aciertos) / len(numeros), 1)]

    antes = {**ya_juzgados(grupo, numeros), **caso_a_caso.get("pagina", {})}
    manera = caso_a_caso["elige"]
    aciertos = {
        ELEGIDOS_POR_LA_NUESTRA: manera[PAGINA]["suya"]["aciertos"],
        DE_LA_PAGINA: antes["nuestra48"],
        SIN_ABANDONAR: manera[PAGINA]["nuestra"]["aciertos"],
        ELEGIDOS_POR_GOOGLE: antes["suya48"],
        SU_MEJOR_MODO: antes["suya1"],
        UN_INTENTO: antes["nuestra1"],
        "la persona que lo empezó": antes["persona"],
    }
    de_48 = {red: np.array(cuenta) / INTENTOS for red, cuenta in caso_a_caso["de_48"].items()}
    return dict(
        casos=len(numeros),
        cosas=len(set(cosa_de.tolist())),
        elige={
            como: {red: cuantos(x["aciertos"]) for red, x in por_red.items()}
            for como, por_red in manera.items()
        },
        reconoce={quien: cuantos(lista) for quien, lista in aciertos.items()},
        diferencias={
            f"{una} menos {otra}": diferencia(aciertos[una], aciertos[otra])
            for una, otra in DIFERENCIAS
        },
        los_48={
            "de media": {red: round(100 * float(parte.mean()), 1) for red, parte in de_48.items()},
            "de media, la nuestra menos la suya": diferencia(de_48["nuestra"], de_48["suya"]),
            "alguno": {red: round(100 * float((x > 0).mean()), 1) for red, x in de_48.items()},
        },
    )


def di():
    casos = lee_lo_guardado("casos.json")
    cuenta = {grupo: cuenta_un_grupo(grupo, caso_a_caso) for grupo, caso_a_caso in casos.items()}
    guarda("cuenta.json", cuenta, indent=1)
    print(json.dumps(cuenta, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    ordenes = sys.argv[1:]
    if not ordenes:
        di()
    elif ordenes[0] == "prepara" and len(ordenes) == 3 and ordenes[1] in (LOS_752, LOS_368):
        prepara(*ordenes[1:])
    elif ordenes[0] == "juzga" and len(ordenes) in (3, 4):
        juzga(*ordenes[1:])
    elif ordenes[0] == "repite" and len(ordenes) < 3:
        repite(*ordenes[1:])
    else:
        raise SystemExit(__doc__)
