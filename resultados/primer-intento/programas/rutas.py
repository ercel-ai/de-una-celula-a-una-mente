"""Lo que comparten los programas: dónde está cada cosa y cómo se leen y se escriben los datos.

Todos leen lo que necesitan de la carpeta donde se lanzan y, si ahí no está, de los datos guardados
con los resultados (resultados/primer-intento/). Escriben siempre en la carpeta donde se lanzan.

Los que ya estaban hechos para la comparación con sketch-rnn no se repiten: se usan los de
resultados/sketch-rnn/programas/. Un dibujo es una lista de puntos [x, y, empieza]; `empieza` es 1
si el lápiz llega a ese punto levantado.
"""

import sys
from pathlib import Path

DATOS = Path(__file__).absolute().parents[1]  # resultados/primer-intento
CON_GOOGLE = DATOS / "contra-google"
DE_SKETCH = DATOS.parent / "sketch-rnn" / "programas"
# delante de los de aquí: rival.py busca su cuenta.py, que se llama como el nuestro
sys.path.insert(0, str(DE_SKETCH))

import comun  # el de resultados/sketch-rnn/programas
from comun import DIBUJO, RESPALDO, busca, guarda_json, importa, lee_json

comun.DATOS = DATOS  # para que busca() y lee_json() miren aquí y no en resultados/sketch-rnn

clases = importa(DIBUJO / "fuente" / "datos" / "clases.py")
nombres = clases.ES  # las 256 cosas, por su número


def lee_partes(nombre, partes=4):
    """Lo que dejaron varios procesos, nombre-0.json, nombre-1.json..., en una sola lista."""
    return [caso for parte in range(partes) for caso in lee_json(f"{nombre}-{parte}.json")]
