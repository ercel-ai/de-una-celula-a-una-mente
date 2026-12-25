"""La nuestra elige entre los 48 dibujos de cada red, con la misma regla. ¿Dibuja mejor o elige mejor?

    python3 mismo_elector.py prepara    con prueba_48.pkl, de contra_google.py, y t-nueva-prueba-*.json,
                                        de termina.sh. Deja en elector/ lo que lee quien_elige.js: los
                                        752 comienzos y los 48 finales de sketch-rnn de cada uno
    python3 mismo_elector.py elige [numpy|pytorch]
                                        con las notas que dejó quien_elige.js, elige de cada manera y
                                        pasa el juez. Deja elegidos.json, los dibujos que se eligen como
                                        en la página, y otras-maneras-de-elegir.json

Entre una orden y otra, dentro de elector/, las notas, que tardan:
    node .../sketch-rnn/programas/quien_elige.js 0 4 qe0.json .../dibujo/pesos.js      y con 1, 2 y 3

Los nuestros se hacen enteros, sin abandonar ninguno a medias. En los ficheros, «nuestra» es la red nueva
y «suya», sketch-rnn.
"""

import json
import sys

import numpy as np

from aqui import DE_SKETCH, guarda_json, importa, lee_json
from prueba import REGLA, lee_pickle, media_y_margen
from rutas import lee_partes

SEMILLA = 2412
PAGINA = "la nota y si lo reconoce, como la página"
REDES = {"nuestra": "nuestros", "suya": "suyos"}  # como las llama quien_elige.js


def los_752():
    return [comienzo for comienzo in lee_json("comienzos.json")["prueba"] if comienzo["f"]]


def prepara():
    de_google = importa(DE_SKETCH / "cuenta.py")
    intentos_de = lee_pickle("prueba_48.pkl")
    empezados = {caso["i"]: caso["b"] for caso in lee_partes("t-nueva-prueba")}
    casos, suyos = [], {}
    for comienzo in los_752():
        i = comienzo["i"]
        lleva = de_google.a_la_pagina(comienzo["d"])
        suyos[i] = [dict(p=lleva(final["p"]), fin=final["fin"]) for final in intentos_de[i][0]]
        casos.append(dict(i=i, c=comienzo["c"], b=empezados[i]))
    guarda_json("elector/terminados.json", casos)
    guarda_json("elector/suyos.json", suyos)
    print(len(casos), "comienzos")


def elige(cual_juez):
    de_google = importa(DE_SKETCH / "cuenta.py")
    como = importa(DE_SKETCH / "quien_elige.py")
    juez = de_google.carga_juez(cual_juez)
    maneras = {
        "uno cualquiera": como.el_primero,
        "la nota": como.mejor_nota,
        PAGINA: como.como_la_pagina,
        "el que mejor reconoce": como.mejor_reconocido,
    }
    casos = lee_json("elector/terminados.json")
    suyos = lee_json("elector/suyos.json")
    valorados = {x["i"]: x for parte in range(4) for x in lee_json(f"elector/qe{parte}.json")}
    cosas = [caso["c"] for caso in casos]

    def dibujos_de(red, elegidos):
        return [
            (valorados[caso["i"]]["nuestros"] if red == "nuestra" else suyos[str(caso["i"])])[k][
                "p"
            ]
            for caso, k in zip(casos, elegidos)
        ]

    def reconoce(puntos):
        enteros = [caso["b"] + p for caso, p in zip(casos, puntos)]
        return de_google.reconoce(juez, enteros, cosas).astype(float)

    elegidos, aciertos = {}, {}
    for manera, elige_uno in maneras.items():
        for red, campo in REDES.items():
            cuales = [elige_uno(valorados[caso["i"]][campo]) for caso in casos]
            elegidos[manera, red] = dibujos_de(red, cuales)
            aciertos[f"{manera} | dibuja {red}"] = reconoce(elegidos[manera, red])
    comienzos = {comienzo["i"]: comienzo for comienzo in los_752()}
    intentos_de = lee_pickle("prueba_48.pkl")
    con_su_regla = [
        de_google.elige(comienzos[caso["i"]], intentos_de[caso["i"]][0], REGLA) for caso in casos
    ]
    aciertos["su regla | dibuja suya"] = reconoce(dibujos_de("suya", con_su_regla))
    de_la_pagina = {caso["i"]: caso["n48"]["p"] for caso in lee_partes("t-nueva-prueba")}
    aciertos["la página (abandona los flojos) | dibuja nuestra"] = reconoce(
        [de_la_pagina[caso["i"]] for caso in casos]
    )
    azar, cosa_de = np.random.default_rng(SEMILLA), np.array(cosas)
    con_la_nuestra = aciertos[f"{PAGINA} | dibuja suya"]
    cuentas = dict(
        casos=len(casos),
        reconoce={
            nombre: [int(lista.sum()), round(100 * float(lista.mean()), 1)]
            for nombre, lista in aciertos.items()
        },
        diferencias={
            "mismo elector: los nuestros menos los suyos": media_y_margen(
                aciertos[f"{PAGINA} | dibuja nuestra"] - con_la_nuestra, cosa_de, azar
            ),
            "los suyos con nuestro elector menos los suyos con su regla": media_y_margen(
                con_la_nuestra - aciertos["su regla | dibuja suya"], cosa_de, azar
            ),
        },
    )
    guarda_json(
        "elegidos.json",
        [
            dict(caso, nuestros48=nuestro, suyos48=suyo)
            for caso, nuestro, suyo in zip(
                casos, elegidos[PAGINA, "nuestra"], elegidos[PAGINA, "suya"]
            )
        ],
    )
    guarda_json("otras-maneras-de-elegir.json", cuentas, indent=1)
    print(json.dumps(cuentas, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    if sys.argv[1:] == ["prepara"]:
        prepara()
    elif sys.argv[1:2] == ["elige"] and len(sys.argv) < 4:
        elige(*(sys.argv[2:] or ["numpy"]))
    else:
        raise SystemExit(__doc__)
