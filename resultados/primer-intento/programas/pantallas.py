"""Lo que enseña la página de esta prueba, sacado de lo guardado.

    python3 pantallas.py       deja datos-google.js y datos-mejora.js

datos-google.js: las cifras contra sketch-rnn, con lo que dijeron ver los revisores a los que solo se
preguntó eso (nombres-a-ciegas/), y 64 comienzos sorteados entre los 188 de las parejas
con 48, uno por cosa. Quien aprende, dibuja y elige es «la nuestra», la red nueva; «la suya»,
sketch-rnn. datos-mejora.js: las cifras de la red de antes contra la nueva y 32 comienzos sorteados
entre los 256 de los revisores, con un solo intento. En los dos, los dibujos van sin escoger.
"""

import json
import math
import random

from rutas import DATOS, lee_json, nombres
from contra_google import los_752

NUMEROS_NUESTROS = 4427020
MISMO_DIBUJO, TRAZOS_SEGUROS = 1.5, 3  # como en resultados/sketch-rnn/programas/cuenta.py

# ---------- los dibujos, aligerados ----------


def aligera(trazo, error=1.0):
    """Quita los puntos que caen casi en la recta entre los que quedan: no se ve la diferencia y
    pesa la mitad."""
    if len(trazo) < 3:
        return trazo
    (x0, y0), (x1, y1) = trazo[0], trazo[-1]
    largo = math.hypot(x1 - x0, y1 - y0)

    def se_aparta(punto):
        x, y = punto
        if largo > 0.01:
            return abs((x1 - x0) * (y0 - y) - (x0 - x) * (y1 - y0)) / largo
        return math.hypot(x - x0, y - y0)

    apartados = [se_aparta(punto) for punto in trazo[1:-1]]
    peor = max(range(len(apartados)), key=apartados.__getitem__)
    if apartados[peor] <= error:
        return [trazo[0], trazo[-1]]
    return aligera(trazo[: peor + 2], error)[:-1] + aligera(trazo[peor + 1 :], error)


def en_trazos(puntos, desde=None):
    """Los trazos, cada uno x, y, x, y..., sin decimales. `desde`: el último punto del comienzo; el
    primer trazo sale de él si el lápiz no se levanta."""
    trazos, actual = [], [desde] if desde else []

    def cierra():
        if actual and (len(actual) > 1 or actual[0] is not desde):
            trazos.append(actual)

    for x, y, empieza in puntos:
        if empieza and actual:
            cierra()
            actual = []
        actual.append((x, y))
    cierra()
    return [[round(valor) for punto in aligera(trazo) for valor in punto] for trazo in trazos]


def finales(dibujo, *quienes):
    """Los trazos que añade cada quien."""
    ultimo = dibujo["b"][-1][:2]
    return [en_trazos(dibujo[quien], ultimo) for quien in quienes]


# ---------- contra sketch-rnn ----------


def sortea_64(dibujos):
    """De los dos primeros comienzos de cada cosa, 64 al azar, sin repetir cosa."""
    sorteo = [dibujo for dibujo in dibujos if dibujo["n"] < 2]
    random.Random(2612).shuffle(sorteo)
    por_cosa = {}
    for dibujo in sorteo:
        por_cosa.setdefault(dibujo["c"], dibujo)
    return list(por_cosa.values())[:64]


def solo_dicen_que_ven():
    """Cuántos dibujos de cada quien reconocen, con un intento y entre 48. «otros», los de un azar
    nuevo, son los únicos en los que están también la red de antes y las personas."""
    cuenta = lee_json("nombres-a-ciegas/cuenta.json")

    def aciertos(tanda, quien):
        suyos = cuenta[tanda]["quienes"][quien]
        return [suyos["aciertos"], suyos["dibujos"]]

    def contra_la_suya(tanda, quien="nueva"):
        return dict(
            nuestra=aciertos(tanda, quien),
            suya=aciertos(tanda, "google"),
            dif=cuenta[tanda]["diferencias"][f"{quien} menos google"],
        )

    return dict(
        revisores=sum(tanda["revisores"] for tanda in cuenta.values()),
        uno=contra_la_suya("un intento"),
        otros=contra_la_suya("otro azar"),
        entre48=contra_la_suya("entre 48"),
        antes=contra_la_suya("otro azar", "anterior"),
        persona=aciertos("otro azar", "persona"),
    )


def datos_google():
    dibujos, aciertos = los_752()
    con_sus_nombres = {"nueva": "nuestra", "ahora": "ahora", "google": "suya", "persona": "persona"}

    def cambia(texto):
        for uno, otro in con_sus_nombres.items():
            texto = texto.replace(uno, otro)
        return texto

    juez = lee_json("juez.json")["las 94 comunes"]
    reconoce = {cambia(quien): cuantos for quien, cuantos in juez["reconoce"].items()}
    comienzos = {comienzo["i"]: comienzo["d"] for comienzo in lee_json("comienzos.json")["prueba"]}
    revisores, votos, vistos = (
        lee_json(f"contra-google/{nombre}.json") for nombre in ("revisores", "votos", "vistos")
    )
    with open(DATOS.parent / "sketch-rnn" / "elegidas.json", encoding="utf8") as fichero:
        redes = json.load(fichero)

    a_la_nuestra = {
        pareja["i"]: pareja["votos"].count(1) for pareja in votos["parejas"] if pareja["q"] == "48"
    }
    puesto = {i: orden for orden, i in enumerate(aciertos["i"])}
    vistos_seguro = [
        distancia < MISMO_DIBUJO
        and parte == "train"
        and sum(punto[2] for punto in comienzos[int(i)]) >= TRAZOS_SEGUROS
        for i, (distancia, parte) in vistos["r"].items()
    ]
    return dict(
        de="resultados/primer-intento",
        casos=juez["casos"],
        cosas=juez["cosas"],
        redesSuyas=len(redes),
        numerosSuyos=sum(red["numeros"] for red in redes.values()),
        numerosNuestros=NUMEROS_NUESTROS,
        juez={
            quien: reconoce[quien]
            for quien in ("nuestra1", "nuestra48", "suya1", "suya48", "suya62", "persona")
        },
        dif={cambia(cuales): margen for cuales, margen in juez["diferencias"].items()},
        parejas={
            grupo: {
                campo: revisores[f"parejas {grupo}"][campo]
                for campo in ("parejas", "nuestra", "suya", "parte", "margen")
            }
            for grupo in ("48", "1", "48 contra 1")
        },
        notas=revisores["notas"],
        nombres=solo_dicen_que_ven(),
        vistosPorEllas=sum(vistos_seguro),
        dibujos=[
            dict(
                c=dibujo["es"],
                d=en_trazos(dibujo["b"]),
                n=finales(dibujo, "nuestra1", "nuestra48"),
                g=finales(dibujo, "suya1", "suya48"),
                v=a_la_nuestra[dibujo["i"]],
                r=[
                    aciertos[quien][puesto[dibujo["i"]]]
                    for quien in ("nuestra1", "nuestra48", "suya1", "suya48")
                ],
            )
            for dibujo in sortea_64(dibujos)
        ],
    )


# ---------- la de antes contra la nueva ----------


def datos_mejora():
    votos = lee_json("a-ciegas/votos/final.json")
    con_1, con_48 = (votos["cuenta"][f"nueva{n}-ahora{n}"] for n in (1, 48))
    juez = lee_json("juez.json")["las 256 cosas"]
    cambio = juez["cosas a 1"]
    parejas = [pareja for pareja in votos["parejas"] if pareja["q"] == "nueva1-ahora1"]
    random.Random(2412).shuffle(parejas)
    dibujos = {dibujo["i"]: dibujo for dibujo in lee_json("terminados.json")["prueba"]}

    def muestra(pareja):
        dibujo = dibujos[pareja["i"]]
        antes, nueva = finales(dibujo, "ahora1", "nueva1")
        nombre = nombres[dibujo["c"]]
        return dict(
            d=en_trazos(dibujo["b"]),
            a=[nombre, antes],
            n=[nombre, nueva],
            v=pareja["votos"].count(1),
            de=len(pareja["votos"]),
        )

    return dict(
        de="resultados/primer-intento",
        casos=con_1["parejas"],
        cosas=juez["cosas"],
        votos=[con_1["A"], con_1["A"] + con_1["B"]],
        margen=con_1["margen"],
        votos48=[con_48["A"], con_48["A"] + con_48["B"]],
        margen48=con_48["margen"],
        juezAntes=juez["reconoce"]["ahora1"][1],
        juezAhora=juez["reconoce"]["nueva1"][1],
        juezCasos=juez["casos"],
        suben=cambio["suben"],
        bajan=cambio["bajan"],
        peores=cambio["peores"],
        variedad=lee_json("variedad.json"),
        dibujos=[muestra(pareja) for pareja in parejas[:32]],
    )


# ---------- los ficheros ----------

AUTOR = "Lo escribe resultados/primer-intento/programas/pantallas.py."
CABECERAS = {
    "google": "«La que dibuja» contra sketch-rnn, la red de Google: cifras de la prueba y 64 "
    "comienzos sacados a suerte, sin escoger.",
    "mejora": "La red de antes y la de ahora al primer intento: 32 comienzos sacados a suerte de "
    "los 256 de la prueba a ciegas.",
}


def escribe(nombre, datos):
    texto = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    with open(f"datos-{nombre}.js", "w", encoding="utf8") as fichero:
        fichero.write(f"// {CABECERAS[nombre]} {AUTOR}\n(window.DATOS??={{}}).{nombre}={texto};\n")
    print(f"datos-{nombre}.js", len(texto), "letras,", len(datos["dibujos"]), "dibujos")


if __name__ == "__main__":
    escribe("google", datos_google())
    escribe("mejora", datos_mejora())
