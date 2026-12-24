"""Une la cuarta tanda de valoraciones a las tres primeras.

    python3 une4.py      lee lab123.json, lab4.json y ar4.json, donde se lance; deja lab1234.json

Las tandas se igualan por los dibujos de personas: a todas las notas de la cuarta se les suma lo que
falte para que esos tengan la misma media. Los números de comienzo (a) siguen tras los de las otras
tres, para que no se mezclen.
Antes imprime la nota media de lo que hizo la red: puesto -1, el final que elige la búsqueda; 0, el
mejor de 24 intentos. El puesto lo pone termina2.js, pero junta_notas.py no lo copia: hay que
añadirlo a lab4.json desde la clave.json de las hojas. Las valoraciones guardadas en registros/ ya
lo llevan.
"""

import json

import numpy as np

FIGURAS = 850  # los últimos comienzos de ar4.json son figuras hechas a regla


def abre(fichero):
    with open(fichero) as f:
        return json.load(f)


def media_de_personas(dibujos):
    return np.mean([d["y"] for d in dibujos if d["t"] == "persona"])


cuarta = abre("lab4.json")
primera_figura = len(abre("ar4.json")) - FIGURAS
for puesto, nombre in ((-1, "búsqueda"), (0, "mejor de 24")):
    suyos = [d for d in cuarta if d["t"] == "red" and d["puesto"] == puesto]
    de_persona = np.mean([d["y"] for d in suyos if d["a"] < primera_figura])
    de_figura = np.mean([d["y"] for d in suyos if d["a"] >= primera_figura])
    print(
        nombre,
        "con comienzo de persona %.2f, con figura mía %.2f" % (de_persona, de_figura),
    )

tres = abre("lab123.json")
falta = media_de_personas(tres) - media_de_personas(cuarta)
print("se suma", falta)
siguiente = max(d["a"] for d in tres) + 1
for d in cuarta:
    d["y"] += falta
    if d["t"] == "red":
        d["a"] += siguiente
with open("lab1234.json", "w") as f:
    json.dump(tres + cuarta, f)
print(len(tres + cuarta))
