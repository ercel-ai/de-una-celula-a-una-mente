"""¿Hace falta ese umbral o es que sin él estorba? Lo mismo, quitando la neurona entera.

    python3 neurona.py [neurona.json]

Con las reglas del examen, semilla 1 y 64 veces cada letra, en la red de la página y en las dos que
se entrenaron otra vez desde cero. De la neurona de cada freno (frenos.json) se apaga solo el umbral,
el umbral y lo que escucha de la luz, o todo. Se midió después del examen, para entenderlo.

Las repetidas no aprendieron las letras de la marca y se miden con E, R, C y L. Para compararlas, la
de la página se mide también con esas, además de con las suyas.
"""

import json
import sys

from comun import AQUI, CAMBIA, ENTRADAS, ESCUCHA, OCULTAS, UMBRALES, Apaga, genes
from frenos import REDES
from mira import CANALES, LETRAS

# cada red, con su nombre en frenos.json, y las letras que escribe
SE_MIDEN = [
    ("La de la página", "ercl"),
    ("La de la página", "ERCL"),
    ("Otra, desde cero", "ERCL"),
    ("Otra más, desde cero", "ERCL"),
]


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
    neurona_de = {freno["que"]: freno["neurona"] for freno in frenos}
    salen = []
    for que, letras in SE_MIDEN:
        red, _ = REDES[que]
        neurona = neurona_de[que]
        partes = numeros_de(neurona - 1, [LETRAS.index(letra) for letra in letras])
        apaga = Apaga(red, formas=letras)
        sin = {parte: apaga.resumen(numeros) for parte, numeros in partes.items()}
        apaga.acaba()
        salen.append(dict(que=que, letras=letras, neurona=neurona, sin=sin))
        print(salen[-1], flush=True)
    salida = sys.argv[1] if len(sys.argv) > 1 else AQUI / "neurona.json"
    with open(salida, "w", encoding="utf8") as fichero:
        json.dump(salen, fichero, ensure_ascii=False, indent=1)
        fichero.write("\n")


if __name__ == "__main__":
    main()
