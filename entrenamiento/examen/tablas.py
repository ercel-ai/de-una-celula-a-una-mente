"""Las tablas de «Los datos» que salen del examen, y cómo se escriben los números en español.

Las comparten datos_crece.py, que cuenta el ensayo de las tres redes, y ../nuevared/duerme.py, que
cuenta el de dormirse. «resumen» es lo que da resume.resume_red y «casos», lo que da
resume.lee_casos.
"""

import sys
from decimal import ROUND_HALF_UP, Decimal
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from examen.resume import NOMBRES, UMBRAL, en_el_paso, parecidos, se_leen
from mira import LETRAS

PASOS_CON_HERIDA = [100, 200, 300, 500, 750, 1000, 1500, 2000]


def en_espanol(numero, decimales=2):
    """Con coma y puntos de millar: 1234.5 se escribe «1.234,50»."""
    # lo medido llega ya con tres o cuatro decimales: un 0,735 sube a 0,74, y no baja a 0,73
    texto = f"{Decimal(str(numero)).quantize(Decimal(10) ** -decimales, ROUND_HALF_UP):,}"
    return texto.replace(",", "_").replace(".", ",").replace("_", ".")


def con_puntos(entero):
    """Un entero con puntos de millar: 1234 se escribe «1.234»."""
    return f"{entero:,}".replace(",", ".")


def nombre(letra):
    return NOMBRES.get(letra, letra)


def cifras_en(resumen, brazo, paso):
    return resumen[brazo][f"paso_{paso}"]


def fila(que, cifras, **mas):
    """Una fila de la tabla del examen. «min» y «max» dejan fuera al 10 % peor y al 10 % mejor."""
    return dict(
        que=que,
        valor=round(cifras["media"], 3),
        min=round(cifras["p10"], 3),
        max=round(cifras["p90"], 3),
        bien=cifras["bien"],
        casos=cifras["casos"],
        **mas,
    )


def trayectoria(resumen, brazo, pasos):
    """El parecido paso a paso: [paso, media, p10, p90, cuántas llegan a 0,90]."""
    puntos = []
    for paso in pasos:
        cifras = cifras_en(resumen, brazo, paso)
        reparto = [round(cifras[cual], 3) for cual in ("media", "p10", "p90")]
        puntos.append([paso, *reparto, cifras["bien"]])
    return puntos


def por_forma(resumen, sin):
    """Letra a letra, la red de la página al lado de la que solo practicó crecer."""
    las_otras = {forma["letra"]: forma for forma in sin["formas"]}
    return [
        dict(
            letra=forma["letra"],
            nombre=forma["nombre"],
            crece=forma["crece"],
            herida=forma["herida"],
            curada=forma["curada"],
            final=forma["final"],
            bienCurada=forma["bien_curada"],
            bienFinal=forma["bien_final"],
            sinCurada=las_otras[forma["letra"]]["curada"],
            sinFinal=las_otras[forma["letra"]]["final"],
        )
        for forma in resumen["formas"]
    ]


def en_orden(casos, paso, valores):
    """Los valores de los casos con herida, por forma y, dentro de cada una, por repetición."""
    filas = en_el_paso(casos, "A", paso)
    orden = np.lexsort((casos["rep"][filas], casos["forma"][filas]))
    return valores[orden].astype(int).tolist()


def en_centesimas(casos, paso):
    return en_orden(casos, paso, (100 * parecidos(casos, "A", paso)).round())


def caso_a_caso(usadas, repeticiones, **redes):
    """El parecido de cada caso, 100 y 1.900 pasos después de la herida."""
    return dict(
        repeticiones=repeticiones,
        nombres=[nombre(LETRAS[forma]) for forma in usadas],
        **{
            red: dict(curada=en_centesimas(casos, 200), final=en_centesimas(casos, 2000))
            for red, casos in redes.items()
        },
    )


def llegan_al_umbral(casos, paso):
    return en_orden(casos, paso, parecidos(casos, "A", paso) >= UMBRAL)


def se_reconocen(casos, paso):
    return en_orden(casos, paso, se_leen(casos, paso))


def cuantas_se_reconocen(casos, paso):
    return int(se_leen(casos, paso).sum())


def ensayos(con, sin, que_es_sin, medida_blanda, **otras):
    """Los tres ensayos de la página: caso a caso, si cada red pasa o no pasa.

    con, sin y las demás son los casos de cada red. que_es_sin explica la segunda y medida_blanda,
    la de reconocerse. Las demás van con el nombre que se les dé.
    """
    cuales = {
        "ensayo": (
            "El umbral fijado de antemano: 0,90 o más, 1.900 pasos después de la herida",
            "formas casi idénticas 1.900 pasos después de la herida",
            llegan_al_umbral,
            2000,
        ),
        "ensayoCura": (
            "El mismo umbral, 100 pasos después de la herida",
            "heridas curadas hasta 0,90 de parecido",
            llegan_al_umbral,
            200,
        ),
        "ensayoLee": (medida_blanda, "formas que aún se reconocen", se_reconocen, 2000),
    }
    return {
        nombre_corto: dict(
            que=que,
            unidad=unidad,
            valoresCon=medida(con, paso),
            valoresSin=medida(sin, paso),
            sin=que_es_sin,
            **{red: medida(casos, paso) for red, casos in otras.items()},
        )
        for nombre_corto, (que, unidad, medida, paso) in cuales.items()
    }
