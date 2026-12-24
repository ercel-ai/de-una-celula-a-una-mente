"""El examen de la primera red: 20 dibujos de cada clase de los apartados, que nunca se entrenan.

    python3 examen.py      lee npz/ y deja examen.json, los dos junto a este fichero

Cada dibujo es [clase, puntos], y cada punto, [x, y, empieza trazo], centrado y a 170 de lado, listo
para el motor. Lo lee examen.js.
"""

import json
import os

os.chdir(os.path.dirname(os.path.abspath(__file__)))
import numpy as np

from datos import Datos

APARTADOS = 1000  # por clase
POR_CLASE = 20

datos = Datos(test=True)
azar = np.random.default_rng(1)
ids = np.concatenate(
    [
        np.nonzero(datos.C == clase)[0][azar.permutation(APARTADOS)[:POR_CLASE]]
        for clase in range(256)
    ]
)
examen = []
for i in ids:
    lote = datos.lote(np.array([i]), azar, aug=False, modo="ciego")
    suyas = slice(1, int(lote["L"][0]) + 1)  # sin la ficha de inicio
    puntos = lote["xy"][0, suyas].tolist()
    pluma = lote["pen"][0, suyas].tolist()
    examen.append(
        [
            int(lote["c"][0]),
            [[round(x, 1), round(y, 1), int(p == 1)] for (x, y), p in zip(puntos, pluma)],
        ]
    )
with open("examen.json", "w") as f:
    json.dump(examen, f)
print(len(examen))
