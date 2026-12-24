"""¿Copia? Busca, para cada dibujo terminado por la red, el de entrenar que más se le parece.

    python3 copia.py clases [casos por clase]

Se parecen dos dibujos según el coseno de sus fotos de 28x28 (raster.py). Hace lo mismo con dibujos
de personas que la red tampoco ha visto, para comparar. clases: con cuántas de las 256, sacadas al
azar; el segundo argumento no se usa.
Lee, donde se lance, in0.json a in3.json, de intentos.js: el que enseña la búsqueda con 48
comienzos; también los npz de prep.py y el examen. Deja copia.json: de cada caso, [clase, número en
el examen, parecido del de la red, parecido del de la persona, cuál de los de entrenar se parece más
al de la red].
"""

import json
import sys

import numpy as np
import torch

from raster import *

APARTADOS = 1000  # los últimos de cada clase no se entrenan
CON_48 = 4  # el sitio de los 48 intentos en cada caso de intentos.js
GROSOR = 1.1  # más gruesa que la que ve el juez
TANDA = 20000

torch.set_num_threads(4)


def de_largo_uno(fotos):
    return torch.nn.functional.normalize(torch.from_numpy(fotos).float(), dim=1)


def compara_clase(k, casos, examen_de_personas):
    """Los casos de la clase k contra todos los que se entrenaron de ella."""
    X, P, O = clase(k)
    cuantos = len(O) - 1 - APARTADOS
    guardadas = pinta(X, P, O, np.arange(cuantos), 1.0, GROSOR)
    terminados = [caso["b"] + caso["o"][CON_48][2] for caso in casos]
    de_la_red = de_largo_uno(fotos_de_la_red(terminados, GROSOR))
    numeros = np.array([caso["i"] for caso in casos])
    de_personas = de_largo_uno(pinta(*examen_de_personas, numeros, 1.0, GROSOR))

    parecido_red = np.full(len(casos), -1.0)
    parecido_personas = parecido_red.copy()
    cual = np.zeros(len(casos), int)
    for i in range(0, cuantos, TANDA):
        tanda = de_largo_uno(guardadas[i : i + TANDA])
        parecido, sitio = (de_la_red @ tanda.T).max(1)
        mejora = parecido.numpy() > parecido_red
        parecido_red[mejora] = parecido.numpy()[mejora]
        cual[mejora] = sitio.numpy()[mejora] + i
        de_esta_tanda = (de_personas @ tanda.T).max(1).values.numpy()
        parecido_personas = np.maximum(parecido_personas, de_esta_tanda)
    return [
        (int(k), caso["i"], float(red), float(persona), int(i))
        for caso, red, persona, i in zip(casos, parecido_red, parecido_personas, cual)
    ]


def main():
    clases = np.random.default_rng(3).permutation(256)[: int(sys.argv[1])]
    casos = [caso for k in range(4) for caso in json.load(open(f"in{k}.json"))]
    *examen_de_personas, _ = examen()
    sale = []
    for k in clases:
        suyos = [caso for caso in casos if caso["c"] == k]
        sale += compara_clase(k, suyos, examen_de_personas)
        medias = np.mean([caso[2] for caso in sale]), np.mean([caso[3] for caso in sale])
        print(len(sale), "red %.3f personas %.3f" % medias, flush=True)
    red, personas = np.array([[caso[2], caso[3]] for caso in sale]).T
    print(
        "parecido al más parecido de entre todos los de su clase | "
        "red: mediana %.3f máx %.3f | personas: mediana %.3f máx %.3f"
        % (np.median(red), red.max(), np.median(personas), personas.max())
    )
    json.dump(sale, open("copia.json", "w"))


main()
