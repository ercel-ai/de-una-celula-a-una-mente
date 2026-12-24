"""Los ficheros del entrenador con las nueve placas detrás de las 46 formas.

    python3 placas/bin.py                             # las formas de ../, en P/
    python3 placas/bin.py nuevared nuevared/placas    # con las letras de la marca

El primer argumento es la carpeta donde están T.bin y S.bin, con las 46 formas; el segundo, dónde
escribir. Las placas salen de placas.npz (lo escribe haz.py) y son las formas 46 a 54. Escribe T.bin
y S.bin con las 55, y M.bin, la parcela de cada una: un byte por célula, 1 donde puede vivir. Las
letras tienen toda la rejilla.
"""

import sys
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from mira import LADO
from placas.haz import recorta


def main():
    if len(sys.argv) > 3:
        sys.exit("uso: python3 placas/bin.py [carpeta-de-las-formas] [carpeta-de-salida]")
    formas = Path(sys.argv[1]) if len(sys.argv) > 1 else AQUI.parent
    salida = Path(sys.argv[2]) if len(sys.argv) > 2 else AQUI / "P"
    dibujos = np.fromfile(formas / "T.bin", "<f4").reshape(-1, LADO, LADO, 3)
    semillas = np.fromfile(formas / "S.bin", "<i4").reshape(-1, 2)
    print(len(dibujos))

    placas = np.load(AQUI / "placas.npz")
    parcelas = [np.ones((LADO, LADO), "u1") for _ in dibujos]
    for numero, origen in enumerate(placas["O"], 1):
        parcelas.append(recorta(placas["own"] == numero, origen).astype("u1"))
    dibujos = np.concatenate([dibujos, placas["T"]])
    semillas = np.concatenate([semillas, placas["S"]])

    salida.mkdir(parents=True, exist_ok=True)
    dibujos.astype("<f4").tofile(salida / "T.bin")
    semillas.astype("<i4").tofile(salida / "S.bin")
    np.array(parcelas).tofile(salida / "M.bin")
    print(dibujos.shape, semillas[-len(placas["O"]) :].tolist())


if __name__ == "__main__":
    main()
