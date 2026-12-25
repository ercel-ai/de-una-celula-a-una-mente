"""Junta las notas de una ronda de bicicletas y las pone en la escala de las de siempre.

    python3 junta_bicis.py clave-b2.json respuestas.json lab-b2.json 3100000

respuestas.json es lo que devuelve el encargo (registros/premio/encargo/valora-bicicletas.js): por
revisor, r, su número, y hojas, cada una con h, su nombre (h007), y filas, ocho de ocho cifras de 0
a 3. El último número es el del primer comienzo, para que no se repitan con los de otras tandas: aquí
cada dibujo lleva uno distinto. Deja lo mismo que junta_notas.py, y q, quién terminó el dibujo.
"""

import json
import sys

import numpy as np

from comun import BICICLETA
from junta_notas import di_acuerdo, notas_por_dibujo

# Lo que hubo que sumar a la quinta tanda para que los dibujos de personas de cosas al azar tuvieran
# la media de las cuatro primeras, 1,682. En las hojas de bicicletas no hay con qué compararlas
SUMA = 0.249
PARTE_APARTADA = 0.12  # para medir: con esos no aprende


def lee_votos(fichero):
    """De cada revisor, sus hojas: {número: 64 notas}. Salta las hojas que no están completas."""
    with open(fichero) as f:
        respuestas = json.load(f)
    if isinstance(respuestas, dict):
        respuestas = respuestas.get("result", respuestas)
    votos = {}
    for respuesta in respuestas:
        for hoja in respuesta["hojas"] or []:
            filas = hoja["filas"]
            if len(filas) == 8 and all(len(fila) == 8 for fila in filas):
                notas = np.array([[int(cifra) for cifra in fila] for fila in filas]).ravel()
                votos.setdefault(f"r{respuesta['r']}", {})[int(hoja["h"][1:])] = notas
    return votos


def main():
    clave, respuestas, salida, primero = *sys.argv[1:4], int(sys.argv[4])
    por_dibujo = notas_por_dibujo(lee_votos(respuestas))
    di_acuerdo(por_dibujo)
    with open(clave) as f:
        dibujos = json.load(f)
    azar = np.random.default_rng(primero)
    valorados = [
        dict(
            t="red",
            a=primero + k,
            c=BICICLETA,
            b=dibujo["b"],
            p=dibujo["p"],
            y=float(np.mean(por_dibujo[k])) + SUMA,
            v=len(por_dibujo[k]),
            n=None,
            prueba=bool(azar.random() < PARTE_APARTADA),
            q=dibujo.get("q", "persona"),
        )
        for k, dibujo in enumerate(dibujos)
        if k in por_dibujo
    ]
    with open(salida, "w") as f:
        json.dump(valorados, f)
    for quien in sorted({x["q"] for x in valorados}):
        notas = [x["y"] for x in valorados if x["q"] == quien]
        print(quien, len(notas), "%.2f" % np.mean(notas))


if __name__ == "__main__":
    main()
