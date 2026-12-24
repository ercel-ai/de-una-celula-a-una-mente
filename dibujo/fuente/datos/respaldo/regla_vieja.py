"""Cuántos de los finales de regla_vieja.js reconoce el juez de fotos, según cómo se elija.

    python3 regla_vieja.py

Lee, donde se lance, juez.pt y rv0.json a rv3.json; escribe los aciertos de cada manera.
"""

import json

import numpy as np
import torch

from juez import *

REGLAS = (  # en el orden en que los deja regla_vieja.js
    "la que mejor reconoce al releer",
    "nota + 0,8·ln(reconoce + 0,05), entre los 32",
    "la nota sola",
)

juez = abre_juez()
torch.set_num_threads(4)
casos = [caso for k in range(4) for caso in json.load(open(f"rv{k}.json"))]
clases = np.array([caso["c"] for caso in casos])
for cual, regla in enumerate(REGLAS):
    fotos = fotos_de_la_red([caso["b"] + caso["o"][cual] for caso in casos])
    aciertos = prob(juez, fotos).argmax(1) == clases
    print(regla, int(aciertos.sum()), "de", len(aciertos), round(100 * aciertos.mean(), 1))
