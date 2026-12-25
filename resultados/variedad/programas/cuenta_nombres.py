"""Cuenta lo que dijeron ver los revisores a los que no se preguntó cuál preferían.

    python3 cuenta_nombres.py      deja nombres.json

a-ciegas/claves/nombres.json y a-ciegas/respuestas/nombres.json: por cada tanda, una lista por revisor.
En las claves, [comienzo, quién lo termina]; en las respuestas, casilla a casilla, [qué dijo que era,
si lo veía claro]. Las tandas son las 256 cosas, contra Google y desarrollo, la que se hizo antes de
cerrar la red para ver si se entendía igual.

nombres.json, de cada tanda:
    quienes         de cada uno, cuántos se reconocen, con su margen; los que se reconocen y además se
                    ven claros; cuántos reconoce el juez de fotos en esos mismos dibujos, y cuántos
                    puntos pone de más
    diferencias     entre dos, siempre en los mismos comienzos, y cuántos son
    cosa a cosa     un intento, la nueva contra la de ahora: cuántas suben y bajan, y las que ganan o
                    pierden dos dibujos o más
    y las cuentas que piden otra manera de partir los dibujos

Los márgenes son del 95 % y salen de sortear las cosas enteras, con todos sus dibujos.
"""

import sys

import numpy as np

from aqui import CONTRA_GOOGLE, LAS_94, LAS_256, SORTEOS, cambian, extremos, guarda_json, lee_json
from aqui import nombres, signos

DESARROLLO = "desarrollo"
SEMILLA_DE_CADA_UNO, SEMILLA_DE_LAS_DIFERENCIAS = 5, 2512
EL_JUEZ = {LAS_256: LAS_256, CONTRA_GOOGLE: LAS_94}  # cómo se llama el grupo en aciertos.json
DIFERENCIAS = {
    LAS_256: (
        ("nueva1", "ahora1"),
        ("nueva1", "antes1"),
        ("ahora1", "antes1"),
        ("nueva48", "ahora48"),
        ("nueva48", "nueva1"),
        ("ahora48", "ahora1"),
    ),
    CONTRA_GOOGLE: (
        ("nueva1", "google1"),
        ("nueva48", "google48"),
        ("nuestros48", "suyos48"),
        ("nueva48", "google1"),
        ("nuestros48", "google1"),
        ("antes1", "google1"),
        ("nueva48", "nueva1"),
        ("nuestros48", "nueva1"),
        ("google48", "google1"),
        ("suyos48", "google1"),
        ("suyos48", "google48"),
        ("nueva1", "persona"),
        ("google1", "persona"),
    ),
    DESARROLLO: (("nueva", "ahora"),),
}


def lee_tanda(tanda):
    """De cada quien, por el número del comienzo, si lo reconocieron y si además lo veían claro."""
    claves = lee_json("a-ciegas/claves/nombres.json")[tanda]
    respuestas = lee_json("a-ciegas/respuestas/nombres.json")[tanda]
    vistos = {}
    for suyas, dichas in zip(claves, respuestas, strict=True):
        for (i, quien), (dice, claro) in zip(suyas, dichas, strict=True):
            assert dice in nombres, f"{dice} no está en la lista"
            acierta = dice == nombres[cosa_de(tanda, i)]
            vistos.setdefault(quien, {})[i] = (int(acierta), int(acierta and claro))
    return len(claves), vistos


def cosa_de(tanda, i):
    """El número de un comienzo empieza por el de su cosa. En desarrollo, el número es su puesto en la
    lista, que va por cosas y lleva cuatro de cada una."""
    return i // 4 if tanda == DESARROLLO else i // 1000


def por_cosa(tanda, casos):
    """Una fila por cosa: la suma de lo que se cuenta en cada comienzo y, al final, cuántos son.
    `casos`: de cada comienzo, por su número, los valores."""
    cosas = sorted({cosa_de(tanda, i) for i in casos})
    puesto = {cosa: fila for fila, cosa in enumerate(cosas)}
    columnas = len(next(iter(casos.values())))
    suma = np.zeros((len(cosas), columnas + 1))
    for i, valores in casos.items():
        suma[puesto[cosa_de(tanda, i)]] += (*valores, 1)
    return suma


def parte(suma, columna, sorteos=None):
    """De cada 100 dibujos, cuántos. Con `sorteos`, una vez por cada sorteo de las cosas."""
    if sorteos is None:
        return 100 * float(suma[:, columna].sum() / suma[:, -1].sum())
    sorteada = suma[sorteos].sum(1)
    return 100 * sorteada[:, columna] / sorteada[:, -1]


def sortea(cosas, semilla):
    return np.random.default_rng(semilla).integers(0, cosas, (SORTEOS, cosas))


def cuenta_a_uno(tanda, aciertos, del_juez):
    """Lo que se dice de cada quien."""
    casos = {i: (bien, claro, del_juez.get(i, 0)) for i, (bien, claro) in aciertos.items()}
    suma = por_cosa(tanda, casos)
    sorteos = sortea(len(suma), SEMILLA_DE_CADA_UNO)
    contado = dict(
        aciertos=int(suma[:, 0].sum()),
        dibujos=len(aciertos),
        reconocen=round(parte(suma, 0), 1),
        margen=extremos(parte(suma, 0, sorteos)),
        viendolo_claro=round(parte(suma, 1), 1),
    )
    if del_juez:
        de_mas = parte(suma, 2, sorteos) - parte(suma, 0, sorteos)
        contado["juez"] = round(parte(suma, 2), 1)
        contado["el juez pone de más"] = [
            round(parte(suma, 2) - parte(suma, 0), 1),
            *extremos(de_mas),
        ]
    return contado


def diferencia(tanda, una, otra):
    """La de dos en los comienzos que terminaron las dos."""
    casos = {i: (una[i][0], otra[i][0]) for i in sorted(una.keys() & otra.keys())}
    suma = por_cosa(tanda, casos)
    sorteos = sortea(len(suma), SEMILLA_DE_LAS_DIFERENCIAS)
    resta = suma[:, 0] - suma[:, 1]
    sorteada = 100 * resta[sorteos].sum(1) / suma[:, -1][sorteos].sum(1)
    return dict(
        dibujos=len(casos),
        aciertos=[int(suma[:, columna].sum()) for columna in (0, 1)],
        reconocen=[round(parte(suma, columna), 1) for columna in (0, 1)],
        diferencia=[round(100 * float(resta.sum()) / len(casos), 1), *extremos(sorteada)],
    )


def favor_del_juez(vistos, del_juez):
    """Cuánto más le pone el juez de lo que dicen los revisores a la nuestra que a la de Google. Es lo
    que hay que quitarle a la ventaja que él ve."""
    sale = {}
    for una, otra in (("nueva1", "google1"), ("nueva48", "google48"), ("nuestros48", "suyos48")):
        casos = {
            i: tuple(del_juez[quien][i] - vistos[quien][i][0] for quien in (una, otra))
            for i in sorted(vistos[una].keys() & vistos[otra].keys())
        }
        suma = por_cosa(CONTRA_GOOGLE, casos)
        sorteos = sortea(len(suma), SEMILLA_DE_LAS_DIFERENCIAS)
        favor = parte(suma, 0, sorteos) - parte(suma, 1, sorteos)
        sale[f"{una} menos {otra}"] = [
            round(parte(suma, 0) - parte(suma, 1), 1),
            *extremos(favor),
        ]
    return sale


def segun_si_los_habia_visto(aciertos):
    """Lo que se reconoce de sketch-rnn, a un intento, en los dibujos que estaban entre los que Google
    publicó para entrenarla y en los demás. Un dibujo cuenta como visto igual que en
    resultados/sketch-rnn/: con un parecido por debajo de 1,5 y al menos tres trazos."""
    vistos = lee_json("contra-google/vistos.json")["r"]
    comienzos = {comienzo["i"]: comienzo for comienzo in lee_json("comienzos.json")["prueba"]}
    grupos = {"los que había visto": [], "los demás": []}
    for i, (bien, _) in aciertos.items():
        distancia, de_donde = vistos[str(i)]
        trazos = sum(punto[2] for punto in comienzos[i]["d"])
        visto = distancia < 1.5 and de_donde == "train" and trazos >= 3
        grupos["los que había visto" if visto else "los demás"].append(bien)
    return {
        grupo: [sum(bien), len(bien), round(100 * sum(bien) / len(bien), 1)]
        for grupo, bien in grupos.items()
    }


def en_las_94_y_las_demas(vistos):
    """Las cosas que también tiene Google le cuestan más o menos a la nuestra."""
    de_google = {x["c"] for x in lee_json("comienzos.json")["prueba"] if x["f"]}
    cuentas = {}
    for nombre, dentro in (("las 94", True), ("las otras 162", False)):
        cuentas[nombre] = {}
        for quien, aciertos in vistos.items():
            suyos = [
                bien for i, (bien, _) in aciertos.items() if (i // 1000 in de_google) == dentro
            ]
            cuentas[nombre][quien] = [
                sum(suyos),
                len(suyos),
                round(100 * sum(suyos) / len(suyos), 1),
            ]
    return cuentas


def main():
    aciertos_del_juez = lee_json("aciertos.json")
    salida = {}
    for tanda, diferencias in DIFERENCIAS.items():
        revisores, vistos = lee_tanda(tanda)
        juez = {}
        if tanda in EL_JUEZ:
            guardados = aciertos_del_juez[EL_JUEZ[tanda]]
            juez = {quien: dict(zip(guardados["i"], lista)) for quien, lista in guardados.items()}
        salida[tanda] = dict(
            revisores=revisores,
            quienes={
                quien: cuenta_a_uno(tanda, aciertos, juez.get(quien, {}))
                for quien, aciertos in sorted(vistos.items())
            },
            diferencias={
                f"{una} menos {otra}": diferencia(tanda, vistos[una], vistos[otra])
                for una, otra in diferencias
            },
        )
        if tanda == LAS_256:
            cambio = np.zeros(len(nombres))
            for quien, signo in (("nueva1", 1), ("ahora1", -1)):
                for i, (bien, _) in vistos[quien].items():
                    cambio[i // 1000] += signo * bien
            salida[tanda]["cosa a cosa"] = signos(cambio) | cambian(cambio, 2)
            salida[tanda]["las 94 y las demás"] = en_las_94_y_las_demas(vistos)
        if tanda == CONTRA_GOOGLE:
            salida[tanda]["a favor de la nuestra, el juez"] = favor_del_juez(vistos, juez)
            salida[tanda]["sketch-rnn, un intento"] = segun_si_los_habia_visto(vistos["google1"])
    guarda_json("nombres.json", salida, indent=1)
    for tanda, contada in salida.items():
        print(f"{tanda}: {contada['revisores']} revisores")
        for quien, x in contada["quienes"].items():
            print(f"  {quien}: {x['aciertos']} de {x['dibujos']}, {x['reconocen']} {x['margen']}")
        for cual, x in contada["diferencias"].items():
            print(f"  {cual}, {x['dibujos']}: {x['reconocen']} {x['diferencia']}")


if __name__ == "__main__":
    if len(sys.argv) > 1:
        raise SystemExit(__doc__)
    main()
