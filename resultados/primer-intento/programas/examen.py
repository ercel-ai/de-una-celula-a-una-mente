"""La quinta condición del protocolo: que adivinar no empeore. El examen de 25.600 dibujos enteros,
cien de cada cosa, con la red nueva y con la de antes.

    python3 examen.py [carpeta]      deja condicion-5.json y lo escribe en pantalla

Lo de la nueva son ex0.json a ex3.json, que deja dibujo/fuente/datos/respaldo/examen.js: de la
carpeta donde se lanza o, si no están, los guardados en examen/. Lo de la de antes está en la carpeta
que se diga o, si no, en dibujo/registros/noche/examen/, lo de la segunda red. Las dos vieron los
mismos dibujos.

condicion-5.json: por cada parte del dibujo que se ve, cuántos aciertan a la primera la nueva y la de
antes, de cada 100, y la diferencia con su margen del 95 %; y lo mismo entre las tres primeras.
"""

import json
import sys
from pathlib import Path

import numpy as np

from prueba import SEMILLA, media_y_margen
from rutas import DATOS, DIBUJO

PARTES = (15, 25, 50, 75, 100)  # de cada 100 puntos del dibujo
DE_LA_SEGUNDA = DIBUJO / "registros" / "noche" / "examen"


def busca_parte(parte):
    """Lo que dejó examen.js: en la carpeta donde se lanza o, si no está, lo guardado."""
    aqui = Path(f"ex{parte}.json")
    return aqui if aqui.exists() else DATOS / "examen" / aqui


def lee_puestos(ficheros):
    """Por cada dibujo, en orden: la cosa que era y, con cada parte, cuántas cosas vio la red más
    probables que la buena: 0 si acierta."""
    respuestas = []  # de cada dibujo, su número, la cosa y tres cifras por parte: la primera es esa
    for fichero in ficheros:
        respuestas += json.loads(fichero.read_text(encoding="utf8"))
    respuestas.sort()
    assert [respuesta[0] for respuesta in respuestas] == list(range(len(respuestas)))
    cosas = np.array([respuesta[1] for respuesta in respuestas])
    puestos = np.array([respuesta[2::3] for respuesta in respuestas])
    return cosas, puestos


def compara(nueva, ahora, cosa_de, azar):
    """De cada 100: la nueva, la de antes y la diferencia con su margen."""
    return dict(
        nueva=round(100 * float(nueva.mean()), 1),
        ahora=round(100 * float(ahora.mean()), 1),
        diferencia=media_y_margen(nueva.astype(float) - ahora, cosa_de, azar),
    )


if __name__ == "__main__":
    cosa_de, nueva = lee_puestos([busca_parte(parte) for parte in range(4)])
    de_antes = Path(sys.argv[1]) if len(sys.argv) > 1 else DE_LA_SEGUNDA
    cosa_de_antes, ahora = lee_puestos([de_antes / f"ex{parte}.json" for parte in range(4)])
    assert (cosa_de == cosa_de_antes).all()
    sorteo = np.random.default_rng(SEMILLA)
    cuentas = dict(casos=len(cosa_de))
    for columna, parte in enumerate(PARTES):
        cuentas[f"con el {parte} %"] = {
            nombre: compara(nueva[:, columna] < hasta, ahora[:, columna] < hasta, cosa_de, sorteo)
            for nombre, hasta in (("a la primera", 1), ("entre tres", 3))
        }
    with open("condicion-5.json", "w", encoding="utf8") as fichero:
        json.dump(cuentas, fichero, ensure_ascii=False, indent=1)
    print(json.dumps(cuentas, ensure_ascii=False, indent=1))
