"""¿Hace falta ese umbral o es que sin él estorba? Lo mismo, quitando la neurona entera.

    python3 neurona.py [neurona.json]

Con las reglas del examen, semilla 1 y 64 veces cada letra, en la red de la página y en las dos que
se entrenaron otra vez desde cero. De la neurona de cada freno (frenos.json) se apaga solo el umbral,
el umbral y lo que escucha de la luz, o todo. Se midió después del examen, para entenderlo.
"""

import json
import sys

from comun import AQUI, CAMBIA, ENTRADAS, ESCUCHA, OCULTAS, UMBRALES, Apaga, genes
from frenos import REDES
from mira import CANALES, LETRAS

LAS_DE_LA_PAGINA = 3  # las tres primeras de frenos.json


def numeros_de(neurona, formas):
    """El umbral, lo que escucha de la luz y todos los números de una neurona, contada desde cero."""
    umbral = UMBRALES[neurona]
    escucha = [ESCUCHA[entrada * OCULTAS + neurona] for entrada in range(ENTRADAS)]
    cambia = [CAMBIA[neurona * CANALES + canal] for canal in range(CANALES)]
    propios = [genes(forma)[neurona] for forma in formas]
    return dict(
        umbral=[umbral],
        umbral_y_luz=[umbral, escucha[0]],
        entera=[*escucha, umbral, *cambia, *propios],
    )


def main():
    frenos = json.loads((AQUI / "frenos.json").read_text(encoding="utf8"))
    salen = []
    for freno in frenos[:LAS_DE_LA_PAGINA]:
        red, letras = REDES[freno["que"]]
        apaga = Apaga(red, formas=letras)
        partes = numeros_de(freno["neurona"] - 1, [LETRAS.index(letra) for letra in letras])
        sin = {parte: apaga.resumen(numeros) for parte, numeros in partes.items()}
        apaga.acaba()
        salen.append(dict(que=freno["que"], neurona=freno["neurona"], sin=sin))
        print(salen[-1], flush=True)
    salida = sys.argv[1] if len(sys.argv) > 1 else AQUI / "neurona.json"
    with open(salida, "w", encoding="utf8") as fichero:
        json.dump(salen, fichero, ensure_ascii=False, indent=1)
        fichero.write("\n")


if __name__ == "__main__":
    main()
