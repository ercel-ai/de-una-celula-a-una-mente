"""Deja una red con los mismos números redondeados que lleva la página (16 bits por número y una
escala por bloque), para examinar justo esa.

    python3 cuantiza.py final.bin final-pagina.bin
"""

import array
import sys

from exportag import lee_red, redondea

pesos, cola = lee_red(sys.argv[1])
enteros, bloques = redondea(pesos)
redondeados = array.array("f")
for n, escala in bloques:
    desde = len(redondeados)
    redondeados.extend(entero * escala for entero in enteros[desde : desde + n])
with open(sys.argv[2], "wb") as salida:
    salida.write(redondeados.tobytes() + cola)
