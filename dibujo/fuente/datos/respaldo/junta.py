"""Junta las cuatro partes del examen y escribe el resumen: aciertos y con qué confunde cada cosa.

    python3 junta.py

Lee, donde se lance, ex0.json a ex3.json, de examen.js, y deja junta.npz, con un dibujo por fila y
una columna por corte (15, 25, 50, 75 y 100 % de lo pintado): R, cuántas clases vio más probables
que la buena, 0 si acertó; B, la que dijo; C, la clase, e I, el número del dibujo en el examen.
"""

import json
import sys

import numpy as np

sys.path.insert(0, __file__.rsplit("/", 2)[0])
from clases import ES

PARTES = [0.15, 0.25, 0.5, 0.75, 1]


def de_cada_100(puestos, decimales):
    """Cuántas veces está la buena entre las 1, 3 y 10 primeras."""
    return [round(100 * (puestos < primeras).mean(), decimales) for primeras in (1, 3, 10)]


def escribe_confusiones(puestos, dichas, clases):
    """Las 12 cosas que mejor reconoce y las 14 que peor, cada una con las tres que más dice."""
    aciertos = np.array([(puestos[clases == c] < 1).mean() for c in range(256)])
    mejores = np.argsort(-aciertos)
    print([f"{ES[c]} {aciertos[c]:.2f}" for c in mejores[:12]])
    for c in mejores[-14:]:
        veces = np.bincount(dichas[(clases == c) & (puestos > 0)], minlength=256)
        tres = veces.argsort()[::-1][:3]
        print("  ", ES[c], round(aciertos[c], 2), [f"{ES[j]} {veces[j]}" for j in tres])


resultados = sorted(fila for i in range(4) for fila in json.load(open(f"ex{i}.json")))
# cada fila: número, clase y, por corte, cuántas delante, la que dijo y con qué seguridad
R = np.array([[fila[2 + 3 * k] for k in range(5)] for fila in resultados])
B = np.array([[fila[3 + 3 * k] for k in range(5)] for fila in resultados])
C = np.array([fila[1] for fila in resultados])
I = np.array([fila[0] for fila in resultados])
print(len(resultados))
del_pequeno = I % 100 < 20  # los del examen de 5.120
for k, parte in enumerate(PARTES):
    print(parte, de_cada_100(R[:, k], 2), "los 5.120:", de_cada_100(R[del_pequeno, k], 1))
for k in (2, 4):  # con medio dibujo y con el dibujo entero
    escribe_confusiones(R[:, k], B[:, k], C)
np.savez("junta.npz", R=R, B=B, C=C, I=I)
