"""¿Dibuja el entrenador, cuando practica, como la red que entrena y como la página? Termina 128 dibujos con
genera.h, punto a punto, y compara: el estado de la red en cada punto y la pérdida, con leer el dibujo entero de
una vez, como al entrenar; y lo probable que era cada decisión, con el motor de la página y sus pesos redondeados.

    python3 comprobar_genera.py [pesos-completos.bin pesos.js]

Sin decir otros, los de la página. Los comienzos salen del examen guardado: no hay que descargar nada. Hacen falta
g++, node y un procesador con AVX-512."""

import os
import subprocess
import sys
import tempfile

AQUI = os.path.dirname(os.path.abspath(__file__))
DIBUJO = os.path.join(AQUI, "..", "..")
EXAMEN = os.path.join(DIBUJO, "registros", "examen", "25600", "examen25600.bin")
PESOS = os.path.join(DIBUJO, "fuente", "pesos-completos.bin")
PESOS_PAGINA = os.path.join(DIBUJO, "pesos.js")


def main():
    pesos, pesos_pagina = sys.argv[1:3] if len(sys.argv) > 2 else (PESOS, PESOS_PAGINA)
    with tempfile.TemporaryDirectory() as carpeta:
        programa, finales = f"{carpeta}/comprobar_genera", f"{carpeta}/finales.json"
        orden = [f"{AQUI}/compila.sh", programa, "256", "6", "comprobar_genera.cpp"]
        subprocess.run(orden, check=True)
        motor = os.path.join(AQUI, "comprobar_genera.js")
        for orden in (
            [programa, pesos, EXAMEN, finales],
            ["node", motor, os.path.abspath(pesos_pagina), finales],
        ):
            if subprocess.run(orden).returncode:
                sys.exit("no sale igual")
    print("bien")


if __name__ == "__main__":
    main()
