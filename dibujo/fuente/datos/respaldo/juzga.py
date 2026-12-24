"""¿Sirve buscar entre varios intentos? Lo dice el juez distinto (la red de píxeles, juez.py).

    python3 juzga.py

No ha entrenado la red ni fijado ningún número de la regla, pero por él se cambió la forma de
elegir. Lee, donde se lance, juez.pt e in0.json a in3.json, de intentos.js, y el examen. Escribe las
cuentas y las deja en juez_crudo.json, en aciertos de cada 100. Sin PyTorch: juez_np.py.
"""

import json

import numpy as np
import torch

from juez import *

INTENTOS = (1, 4, 16, 32, 48, 64)  # los de intentos.js

juez = abre_juez()
torch.set_num_threads(4)


def de_cada_100(aciertos):
    return round(100 * float(aciertos.mean()), 1)


casos = [caso for k in range(4) for caso in json.load(open(f"in{k}.json"))]
clases = np.array([caso["c"] for caso in casos])

filas = []
aciertos = []  # por cada número de intentos, si acierta cada caso
for cual, intentos in enumerate(INTENTOS):
    # de cada final: nota, si lo acabó, los puntos que añade y los que calculó
    finales = [caso["o"][cual] for caso in casos]
    dibujos = [caso["b"] + final[2] for caso, final in zip(casos, finales)]
    probabilidades = prob(juez, fotos_de_la_red(dibujos))
    acierta = probabilidades.argmax(1) == clases
    aciertos.append(acierta)
    filas.append(
        dict(
            intentos=intentos,
            bien=int(acierta.sum()),
            valor=de_cada_100(acierta),
            puntos=round(float(np.mean([final[3] for final in finales]))),
        )
    )
    print(
        filas[-1],
        round(float(probabilidades[np.arange(len(casos)), clases].mean()), 3),
        "los deja como están",
        sum(final[1] for final in finales),
    )

comienzos = fotos_de_la_red([caso["b"] for caso in casos])
sin_terminar = de_cada_100(prob(juez, comienzos).argmax(1) == clases)
print("sin terminar", sin_terminar)

*examen_de_personas, clases_del_examen = examen()


def acierta_personas(cuales):
    """Con los dibujos enteros del examen, como los hizo quien los empezó."""
    probabilidades = prob(juez, pinta(*examen_de_personas, cuales))
    return de_cada_100(probabilidades.argmax(1) == clases_del_examen[cuales])


personas = acierta_personas(np.array([caso["i"] for caso in casos]))
print("los de las personas", personas)
en_25600 = acierta_personas(np.arange(len(clases_del_examen)))
con_1, con_48 = aciertos[0], aciertos[4]
print(
    "48 contra 1, emparejados",
    int((con_48 & ~con_1).sum()),
    int((con_1 & ~con_48).sum()),
    "| juez en 25.600",
    en_25600,
)
json.dump(
    dict(
        casos=len(casos),
        filas=filas,
        sinTerminar=sin_terminar,
        personas=personas,
        juezEn25600=en_25600,
    ),
    open("juez_crudo.json", "w"),
)
