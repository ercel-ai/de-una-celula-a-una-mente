"""Lo que enseña la página de esta prueba, sacado de lo guardado.

    python3 pantallas.py       deja datos-google.js y datos-mejora.js

datos-google.js: las cifras contra sketch-rnn y 64 comienzos sorteados entre los 188 de las parejas con
48, uno por cosa. «La nuestra» es la red nueva y «la suya», sketch-rnn. datos-mejora.js: las cifras de
la red de antes de practicar con premio contra la nueva; 32 comienzos sorteados entre los 256 de los
revisores, con un solo intento, y el mismo encargo doce veces, con la red que se repetía y con la nueva:
la bicicleta, puesta a propósito, y ocho cosas sorteadas. Los dibujos van sin escoger.

Ojo con los nombres de datos-mejora.js: «repetia» es la tercera red, que en los demás ficheros se llama
«ahora». En `nombres`, «ahora» es la nueva, pero en `variedad` es la de antes: así lo lee la página.
"""

import json
import math
import random

import numpy as np

from aqui import CONTRA_GOOGLE, DE_SKETCH, LAS_94, LAS_256, lee_json, nombres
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


def en_trazos(puntos, desde=None, error=1.0):
    """Los trazos, cada uno x, y, x, y..., sin decimales. `desde`: el último punto del comienzo; el
    primer trazo sale de él si el lápiz no se levanta. `error`: el de aligera."""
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
    return [
        [round(valor) for punto in aligera(trazo, error) for valor in punto] for trazo in trazos
    ]


def finales(dibujo, *quienes):
    """Los trazos que añade cada quien."""
    ultimo = dibujo["b"][-1][:2]
    return [en_trazos(dibujo[quien], ultimo) for quien in quienes]


# ---------- contra sketch-rnn ----------


def sortea_64(dibujos):
    """De los dos primeros comienzos de cada cosa, 64 al azar, sin repetir cosa."""
    sorteo = [dibujo for dibujo in dibujos if dibujo["n"] < 2]
    random.Random(2712).shuffle(sorteo)
    por_cosa = {}
    for dibujo in sorteo:
        por_cosa.setdefault(dibujo["c"], dibujo)
    return list(por_cosa.values())[:64]


def solo_dicen_que_ven():
    """Cuántos dibujos reconocen los revisores que no eligen entre dos, siempre en los mismos comienzos
    de los dos lados: con un intento; entre 48, cada una con su nota; entre 48, eligiendo la nuestra en
    las dos; la de antes con un intento, y los de sketch-rnn elegidos por la nuestra y por ella."""
    cuenta = lee_json("nombres.json")[CONTRA_GOOGLE]

    def compara(una, otra):
        dos = cuenta["diferencias"][f"{una} menos {otra}"]
        nuestra, suya = ([aciertos, dos["dibujos"]] for aciertos in dos["aciertos"])
        return dict(nuestra=nuestra, suya=suya, dif=dos["diferencia"])

    persona = cuenta["quienes"]["persona"]
    return dict(
        revisores=cuenta["revisores"],
        uno=compara("nueva1", "google1"),
        entre48=compara("nueva48", "google48"),
        mismo=compara("nuestros48", "suyos48"),
        antes=compara("antes1", "google1"),
        elige=compara("suyos48", "google48"),
        persona=[persona["aciertos"], persona["dibujos"]],
    )


def datos_google():
    dibujos, aciertos = los_752()
    con_sus_nombres = {
        "nueva": "nuestra",
        "google": "suya",
        "nuestros48": "mismo48",
        "suyos48": "suyamismo48",
    }

    def cambia(texto):
        for uno, otro in con_sus_nombres.items():
            texto = texto.replace(uno, otro)
        return texto

    juez = lee_json("juez.json")[LAS_94]
    reconoce = {cambia(quien): cuantos for quien, cuantos in juez["reconoce"].items()}
    comienzos = {comienzo["i"]: comienzo["d"] for comienzo in lee_json("comienzos.json")["prueba"]}
    revisores, votos, vistos = (
        lee_json(f"contra-google/{nombre}.json") for nombre in ("revisores", "votos", "vistos")
    )
    with open(DE_SKETCH.parent / "elegidas.json", encoding="utf8") as fichero:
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
        de="resultados/variedad",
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
        mismo=dict(
            juez=[reconoce["mismo48"], reconoce["suyamismo48"]],
            dif=juez["diferencias"]["nuestros48 menos suyos48"],
        ),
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


# ---------- la de antes, la que se repetía y la nueva ----------

VECES, COSAS_AL_AZAR = 12, 8
ERROR_EN_PEQUENO = 1.8  # esos dibujos se enseñan más pequeños: se pueden aligerar más


def doce_veces():
    """El mismo encargo, doce veces, con la que se repetía y con la nueva."""
    guardados = lee_json("dieciseis-intentos.json")
    repetia, nueva = ({x["c"]: x for x in guardados[red]} for red in ("ahora", "nueva"))
    distancias = lee_json("variedad.json")["un intento"]["cosas"]
    bicicleta = nombres.index("bicicleta")
    demas = [cosa for cosa in range(len(nombres)) if cosa != bicicleta]
    sale = []
    for cosa in [bicicleta, *random.Random(2512).sample(demas, COSAS_AL_AZAR)]:
        empezado = repetia[cosa]["b"]
        sale.append(
            dict(
                c=nombres[cosa],
                v=[round(x, 2) for x in distancias[nombres[cosa]][1:]],
                d=en_trazos(empezado, error=ERROR_EN_PEQUENO),
                **{
                    lado: [
                        en_trazos(final, empezado[-1][:2], ERROR_EN_PEQUENO)
                        for final in red[cosa]["r"][:VECES]
                    ]
                    for lado, red in (("a", repetia), ("n", nueva))
                },
            )
        )
    return sale


def las_que_pierden():
    """Las cosas en que el juez reconoce menos dibujos de la nueva que de la de antes, a la primera, y
    cuántas suben y bajan."""
    aciertos = lee_json("aciertos.json")[LAS_256]
    cambio = np.zeros(len(nombres), int)
    for i, ahora, antes in zip(aciertos["i"], aciertos["nueva1"], aciertos["antes1"]):
        cambio[i // 1000] += ahora - antes
    orden = [cosa for cosa in np.argsort(cambio, kind="stable")[:10] if cambio[cosa] < 0]
    return dict(
        suben=int((cambio > 0).sum()),
        bajan=int((cambio < 0).sum()),
        peores=[f"{nombres[cosa]} {cambio[cosa]}" for cosa in orden],
    )


def datos_mejora():
    votos = lee_json("a-ciegas/votos/parejas.json")
    con_1, con_48 = (votos["cuenta"][f"nueva{n}-antes{n}"] for n in (1, 48))
    contra_la_que_repetia = votos["cuenta"]["nueva1-ahora1"]
    juez = lee_json("juez.json")[LAS_256]
    distancias = lee_json("variedad.json")
    de_un_intento, entre_48 = (distancias[como]["media"] for como in ("un intento", "entre 48"))
    vistos = lee_json("nombres.json")[LAS_256]["quienes"]
    parejas = [pareja for pareja in votos["parejas"] if pareja["q"] == "nueva1-antes1"]
    random.Random(2512).shuffle(parejas)
    dibujos = {dibujo["i"]: dibujo for dibujo in lee_json("terminados.json")["prueba"]}

    def muestra(pareja):
        dibujo = dibujos[pareja["i"]]
        antes, nueva = finales(dibujo, "antes1", "nueva1")
        nombre = nombres[dibujo["c"]]
        return dict(
            d=en_trazos(dibujo["b"]),
            a=[nombre, antes],
            n=[nombre, nueva],
            v=pareja["votos"].count(1),
            de=len(pareja["votos"]),
        )

    return dict(
        de="resultados/variedad",
        casos=con_1["parejas"],
        cosas=juez["cosas"],
        votos=[con_1["A"], con_1["A"] + con_1["B"]],
        margen=con_1["margen"],
        votos48=[con_48["A"], con_48["A"] + con_48["B"]],
        margen48=con_48["margen"],
        juezAntes=juez["reconoce"]["antes1"][1],
        juezAhora=juez["reconoce"]["nueva1"][1],
        juezCasos=juez["casos"],
        **las_que_pierden(),
        variedad48=dict(
            antes=entre_48["antes"], repetia=entre_48["ahora"], nueva=entre_48["nueva"]
        ),
        variedad=dict(
            ahora=[de_un_intento["antes"], len(nombres)],
            repetia=[de_un_intento["ahora"], len(nombres)],
            nueva=[de_un_intento["nueva"], len(nombres)],
            personas=distancias["personas"],
        ),
        nombres={
            campo: [vistos[quien]["aciertos"], vistos[quien]["dibujos"]]
            for campo, quien in (
                ("antes", "antes1"),
                ("repetia", "ahora1"),
                ("ahora", "nueva1"),
                ("repetia48", "ahora48"),
                ("ahora48", "nueva48"),
            )
        },
        dibujos=[muestra(pareja) for pareja in parejas[:32]],
        repite=doce_veces(),
        # al primer intento, cuántas veces prefieren la que se repetía
        gusta=[
            contra_la_que_repetia["B"],
            contra_la_que_repetia["A"] + contra_la_que_repetia["B"],
        ],
    )


# ---------- los ficheros ----------

AUTOR = "Lo escribe resultados/variedad/programas/pantallas.py."
CABECERAS = {
    "google": "«La que dibuja» contra sketch-rnn, la red de Google: cifras de la prueba y 64 "
    "comienzos sacados a suerte, sin escoger.",
    "mejora": "La red de antes de practicar con premio y la de ahora, al primer intento: 32 comienzos "
    "sacados a suerte de los 256 de la prueba a ciegas.",
}


def escribe(nombre, datos):
    texto = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
    with open(f"datos-{nombre}.js", "w", encoding="utf8") as fichero:
        fichero.write(f"// {CABECERAS[nombre]} {AUTOR}\n(window.DATOS??={{}}).{nombre}={texto};\n")
    print(f"datos-{nombre}.js", len(texto), "letras,", len(datos["dibujos"]), "dibujos")


if __name__ == "__main__":
    escribe("google", datos_google())
    escribe("mejora", datos_mejora())
