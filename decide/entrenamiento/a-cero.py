"""Prepara unos pesos para empezar otra fase: la media de los pesos pasa a ser
la red que se entrena, y el optimizador y el contador de pasos vuelven a cero.

    python3 a-cero.py entrada.bin salida.bin
"""

import struct
import sys

NUMEROS = 48800
entrada, salida = sys.argv[1:]
datos = open(entrada, "rb").read()
media = datos[: NUMEROS * 4]
cola = datos[-32:]
pasos, partidas, jugadas, evaluaciones = struct.unpack("<qddd", cola)
with open(salida, "wb") as f:
    f.write(media + media + bytes(8 * NUMEROS))
    f.write(struct.pack("<qddd", 0, partidas, jugadas, evaluaciones))
print(f"{entrada}: {pasos} pasos, {partidas:.0f} partidas -> {salida}")
