"""Dibuja casos sueltos del examen: cómo estaban antes de la herida, recién heridos y después.

    python3 dibuja.py ../red-ercel-30000.bin salida.png A 1 E:0 ⊕:12

Los argumentos son la red, la imagen que se escribe, el brazo y la semilla del examen, y después los
casos, cada uno como forma:repetición. Cada fila es un caso; las columnas, el objetivo y los pasos
100, recién herida, 200, 500, 1.000 y 2.000. Corre ./examen, así que hay que compilar antes
examen.cpp. Necesita ../targets.npz.
"""

import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np

AQUI = Path(__file__).resolve().parent
sys.path.insert(0, str(AQUI.parent))
from mira import LADO, LETRAS, carga_formas, en_bytes, guarda_ampliado

FONDO = np.array([5, 2, 26]) / 255
AZUL = (0.26, 0.52, 0.96)  # tono 0
HIELO = (0.50, 0.84, 0.95)  # tono 1


def corre_caso(red, forma, repeticion, brazo="A", semilla=1, pasos="100,200,500,1000,2000"):
    """Repite un caso del examen y devuelve lo que mide el programa y sus dibujos.

    Los dibujos van por paso, en negativo el de recién herida, y cada uno son la opacidad y el tono.
    """
    with tempfile.TemporaryDirectory() as carpeta:
        salida = Path(carpeta, "caso.bin")
        orden = ["./examen", Path(red).resolve(), "-1", salida, brazo, forma, repeticion, semilla]
        hecho = subprocess.run(
            [*map(str, orden), pasos], cwd=AQUI, stdout=subprocess.PIPE, text=True, check=True
        )
        hojas = np.fromfile(salida, "<f4").reshape(-1, 1 + 2 * LADO * LADO)
    dibujos = {int(hoja[0]): np.clip(hoja[1:], 0, 1).reshape(2, LADO, LADO) for hoja in hojas}
    return hecho.stdout.split(), dibujos


def pinta(opacidad, tono):
    """Con los colores de la página, de azul a hielo, sobre el fondo oscuro."""
    color = np.stack([np.interp(tono, [0, 1], extremos) for extremos in zip(AZUL, HIELO)], -1)
    return FONDO * (1 - opacidad[..., None]) + color * opacidad[..., None]


def main():
    if len(sys.argv) < 6:
        sys.exit(
            "uso: python3 dibuja.py red.bin salida.png brazo semilla forma:rep [forma:rep ...]"
        )
    red, salida, brazo, semilla, *casos = sys.argv[1:]
    objetivos = carga_formas().dibujos
    filas = []
    for caso in casos:
        letra, repeticion = caso.split(":")
        forma = int(letra) if letra.isdigit() else LETRAS.index(letra)
        medidas, dibujos = corre_caso(red, forma, int(repeticion), brazo, semilla)
        print(LETRAS[forma], repeticion, " ".join(medidas))
        objetivo = objetivos[forma]
        cuadros = [(objetivo[..., 0], objetivo[..., 2]), *dibujos.values()]
        filas.append(np.concatenate([pinta(*cuadro) for cuadro in cuadros], 1))
    guarda_ampliado(en_bytes(np.concatenate(filas)), 3, salida)


if __name__ == "__main__":
    main()
