"""El rival honrado: buscar entre un millón de dibujos guardados el que más se parece.

    python3 rival.py

Dos dibujos se parecen según el coseno de sus fotos de 28x28 (raster.py). A lo que se lleva
dibujado le busca los guardados más parecidos, también a medias, y dice la clase del más parecido o
la que gana votando entre los 20 o los 50 más parecidos.
Lee los npz de prep.py y, del examen, los 20 primeros dibujos de cada clase. Deja rival_crudo.json
donde se lance: por cada corte, f, la parte vista; "1", "20" y "50", los aciertos de cada 100, y ms,
lo que tarda cada búsqueda en milisegundos. Necesita unos 4 GB de memoria.
"""

import json
import time
from multiprocessing import Pool

import numpy as np
import torch

from raster import *

POR = 4000  # guardados de cada clase
APARTADOS = 1000  # los últimos de cada clase no se entrenan
PARTES = [0.15, 0.25, 0.5, 0.75, 1.0]
VOTAN = (1, 20, 50)
GROSOR = 1.1


def guardados(clase_y_parte):
    """Las fotos de los guardados de una clase, vistos hasta esa parte."""
    k, parte = clase_y_parte
    X, P, O = clase(k)
    cuantos = len(O) - 1 - APARTADOS
    cuales = np.random.default_rng(1000 + k).choice(cuantos, POR, replace=False)
    return pinta(X, P, O, cuales, parte, GROSOR)


def de_largo_uno(fotos):
    return torch.nn.functional.normalize(torch.from_numpy(fotos).float(), dim=1)


def mas_parecidos(preguntas, fotos):
    """Los 50 más parecidos a cada pregunta, del más al menos: el parecido y cuáles son."""
    parecidos = []
    cuales = []
    for i in range(0, len(preguntas), 512):
        parecido, cual = (preguntas[i : i + 512] @ fotos.T).topk(50, 1)
        parecidos.append(parecido)
        cuales.append(cual)
    return torch.cat(parecidos), torch.cat(cuales)


def vota(parecidos, clases, votan):
    """La clase que gana. Cada voto vale más cuanto más se parece que el que hace 50."""
    votos = (parecidos[:, :votan] - parecidos[:, -1:]) * 20 + 1e-3
    suma = torch.zeros(len(clases), 256).scatter_add_(1, clases[:, :votan], votos)
    return suma.argmax(1).numpy()


def prueba(parte, examen_de_personas, cuales, buenas):
    with Pool(4) as procesos:
        encargos = [(k, parte) for k in range(256)]
        fotos = np.concatenate(procesos.map(guardados, encargos, chunksize=4))
    fotos = de_largo_uno(fotos)
    preguntas = de_largo_uno(pinta(*examen_de_personas, cuales, parte, GROSOR))
    antes = time.time()
    parecidos, vecinos = mas_parecidos(preguntas, fotos)
    segundos = time.time() - antes
    clases = torch.arange(256).repeat_interleave(POR)[vecinos]
    aciertos = {
        str(votan): round(100 * float((vota(parecidos, clases, votan) == buenas).mean()), 1)
        for votan in VOTAN
    }
    return dict(f=parte, **aciertos, ms=round(1000 * segundos / len(preguntas), 1))


def main():
    *examen_de_personas, clases = examen()
    cuales = np.array([i for i in range(len(clases)) if i % 100 < 20])
    torch.set_num_threads(4)
    sale = []
    for parte in PARTES:
        sale.append(prueba(parte, examen_de_personas, cuales, clases[cuales]))
        print(sale[-1], flush=True)
    json.dump(sale, open("rival_crudo.json", "w"))


if __name__ == "__main__":
    main()
