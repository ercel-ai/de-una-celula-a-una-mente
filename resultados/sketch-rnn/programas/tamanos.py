"""Elige, de cada cosa, qué red de Google usar y a qué tamaño darle los dibujos.

    python3 tamanos.py [carpeta] [cosas]
        carpeta: los dibujos con que aprendió «La que dibuja», <número de la cosa>.npz. Los
        hacen baja.sh y prep.py en dibujo/fuente/datos. Sin decirla, dibujo/fuente/datos/npz
        cosas: separadas por comas; sin ellas, las 94

Las redes, como las deja baja.py. Deja dos ficheros que rival.py entiende:
    grandes.json    solo con las redes de large_models
    elegidas.json   con la que menos se equivoca de las tres que puede haber. Es la que se usó

Los dibujos de Google venían a otro tamaño que los nuestros, así que hay que buscar entre cuánto
dividir los desplazamientos: cuanto mayor es el divisor, más pequeño ve la red el dibujo. Se
prueban trece divisores con 128 dibujos de aprender por cosa y se queda el que da menos error en el
dibujo del medio (la mediana).

Primero se buscó con el error medio de 256 dibujos y no sirvió: en cuatro redes (erizo, farol,
lluvia y cepillo de dientes) lo disparan unos pocos puntos que ellas dan por imposibles. Esa
búsqueda se descartó y aquí no está. Sí dejó un atajo: en muchas de las redes de large_models
la mediana se miró solo en los divisores vecinos del mejor según la media. Aquí, en los trece.
Por eso cambia `con1` en esas redes: era el error con el último vecino, y ahora, con la escala
entera.

elegidas.json, por cada cosa:
    fichero, version   la red: large_models, models o v3
    esc    entre cuánto se dividen los desplazamientos: sf, la escala que trae la red, por a, la
           parte de ella que se ha elegido
    error, con1        el error con ese divisor y con el último de los que se probaron
    n, numeros         los números de su memoria y todos los de la red
    pasos, vistos      cuánto aprendió y de cuántos dibujos, si lo dice
    otras              el error de cada versión, con su mejor divisor
"""

import math
import sys
from pathlib import Path

import numpy as np
import torch

from comun import DIBUJO, cosas_comunes, guarda_json
from sketch_rnn import Red, log_densidad

# Los divisores que se prueban, en partes de la escala que trae la red
PARTES_DE_ESCALA = (0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.6, 0.7, 0.85, 1)
DIBUJOS = 128  # por cosa
FICHEROS = {
    "large_models": "grandes/{}.gen.json",
    "models": "m2/{}.json",
    "v3": "v3/{}.json",
}


def dibujos_de_aprender(fichero, cuantos=DIBUJOS, semilla=5):
    """Dibujos enteros, uno por matriz. Cada fila es un paso: dx, dy y 1 si ahí acaba un trazo."""
    datos = np.load(fichero)
    xy, empieza, largos = datos["X"].astype(int), datos["P"], datos["L"].astype(int)
    inicios = np.r_[0, np.cumsum(largos)]
    azar = np.random.default_rng(semilla)
    dibujos = []
    # los mil últimos de cada cosa son de examen; se sortean de más porque no todos valen
    for i in azar.choice(len(largos) - 1000, 3 * cuantos, replace=False):
        desde, hasta = inicios[i], inicios[i + 1]
        if not 7 <= hasta - desde <= 120:
            continue
        movimientos = np.diff(xy[desde:hasta].astype(float), axis=0)
        acaba_trazo = np.r_[(empieza[desde:hasta] == 1).astype(int)[2:], 1]
        dibujos.append(np.c_[movimientos, acaba_trazo])
        if len(dibujos) == cuantos:
            break
    return dibujos


def alinea(dibujos, escala):
    """Los dibujos en un lote de pasos como los lee la red, [dibujo, paso, 5]: el primero es el paso
    vacío con que empieza, y los que faltan al final dicen que se acabó."""
    largo = max(len(dibujo) for dibujo in dibujos) + 1
    pasos = torch.zeros(len(dibujos), largo + 1, 5)
    pasos[:, :, 4] = 1
    for k, dibujo in enumerate(dibujos):
        dibujo = dibujo.astype("f4")
        fin = len(dibujo) + 1
        pasos[k, 0] = torch.tensor([0, 0, 1.0, 0, 0])
        pasos[k, 1:fin, :2] = torch.from_numpy(dibujo[:, :2] / escala)
        pasos[k, 1:fin, 3] = torch.from_numpy(dibujo[:, 2])
        pasos[k, 1:fin, 2] = 1 - pasos[k, 1:fin, 3]
        pasos[k, 1:fin, 4] = 0
    return pasos


def error_mediano(red, dibujos, escala):
    """Lo poco que esperaba la red cada paso (menos el logaritmo de su probabilidad), de media por
    punto en cada dibujo. Devuelve el del dibujo del medio. La densidad se mide al tamaño del
    dibujo, no al que lo ve la red; si no, saldría ganando el divisor más grande."""
    pasos = alinea(dibujos, escala)
    estado = red.estado_inicial(len(dibujos))
    error, puntos = torch.zeros(len(dibujos)), torch.zeros(len(dibujos))
    with torch.no_grad():
        for i in range(pasos.shape[1] - 1):
            estado = red.lee(pasos[:, i], estado)
            prediccion = red.predice(estado)
            siguiente = pasos[:, i + 1]
            es_punto = 1 - siguiente[:, 4]
            del_punto = -log_densidad(prediccion, siguiente[:, 0], siguiente[:, 1])
            del_lapiz = (torch.log_softmax(prediccion.lapiz, 1) * siguiente[:, 2:]).sum(1)
            no_acabado = pasos[:, i, 4] == 0
            error += (del_punto + 2 * math.log(escala)) * es_punto - del_lapiz * no_acabado
            puntos += es_punto
    return float((error / puntos).median())


def mejor_divisor(fichero, dibujos):
    """La ficha de una red para elegidas.json, con el divisor que menos error le da."""
    red = Red(fichero)
    errores = [error_mediano(red, dibujos, red.escala * parte) for parte in PARTES_DE_ESCALA]
    mejor = int(np.argmin(errores))
    return dict(
        esc=red.escala * PARTES_DE_ESCALA[mejor],
        a=PARTES_DE_ESCALA[mejor],
        error=round(errores[mejor], 3),
        con1=round(errores[-1], 3),
        n=red.ancho,
        sf=red.escala,
        pasos=red.ficha.get("training_steps"),
        vistos=red.ficha.get("training_size"),
        numeros=red.numeros,
        fichero=fichero,
    )


def main(carpeta=DIBUJO / "fuente" / "datos" / "npz", solo=None):
    grandes, elegidas = {}, {}
    for cosa in cosas_comunes(solo):
        dibujos = dibujos_de_aprender(Path(carpeta) / f"{cosa.numero}.npz")
        redes = {}
        for version, molde in FICHEROS.items():
            fichero = molde.format(cosa.fichero)
            if Path(fichero).exists():
                redes[version] = mejor_divisor(fichero, dibujos)
            elif version == "large_models":  # de las otras dos no hay para todas las cosas
                raise SystemExit(f"Falta {fichero}: se baja con baja.py")
        errores = {version: red["error"] for version, red in redes.items()}
        mejor = min(errores, key=errores.get)
        grandes[cosa.fichero] = redes["large_models"]
        elegidas[cosa.fichero] = dict(redes[mejor], version=mejor, otras=errores)
        print(cosa.fichero, mejor, errores, redes[mejor]["a"], redes[mejor]["n"], flush=True)
    guarda_json("grandes.json", grandes)
    guarda_json("elegidas.json", elegidas)


if __name__ == "__main__":
    main(*sys.argv[1:3])
