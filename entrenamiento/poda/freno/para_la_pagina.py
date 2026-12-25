"""Escribe datos-freno.js, la curva de la pantalla «El freno», a partir de obra.json y luz.json.

    python3 para_la_pagina.py ../../../web

Lo que ahí se llama «grosor» son las células encendidas entre las que tiene el molde de cada letra. No
es lo que mide de ancho el trazo: eso está en LEEME.md. La luz es la media de las células del molde,
encendidas o no, y sale de otra medida, con otras siembras.
"""

import json
import sys
from pathlib import Path

AQUI = Path(__file__).resolve().parent
CABECERA = (
    "// Lo escribe poda/freno/para_la_pagina.py a partir de lo medido con mide_obra.mjs. Células "
    "encendidas a los 100 pasos según lo que vale el número 6.204.\n"
    "Object.assign((window.DATOS??={}).crece??={},"
)


def por_valor(letras, medida):
    """Una fila por valor, con lo de cada letra."""
    return [list(fila) for fila in zip(*(letra[medida] for letra in letras.values()))]


def main():
    if len(sys.argv) != 2:
        sys.exit("uso: python3 para_la_pagina.py ../../../web")
    obra = json.loads((AQUI / "obra.json").read_text(encoding="utf8"))
    cuatro, todas = obra["cuatro"], obra["todas"]
    de_luz = json.loads((AQUI / "luz.json").read_text(encoding="utf8"))
    if de_luz["valores"] != cuatro["valores"]:
        sys.exit("luz.json y obra.json no tienen los mismos valores del número")
    moldes = [letra["molde"] for letra in todas["letras"].values()]
    grosor = [
        round(sum(celulas / molde for celulas, molde in zip(fila, moldes)) / len(moldes), 3)
        for fila in por_valor(todas["letras"], "celulas")
    ]
    freno = dict(
        n=cuatro["veces"],
        letras="".join(cuatro["letras"]),
        formas=[letra["molde"] for letra in cuatro["letras"].values()],
        u=cuatro["valores"],
        celulas=por_valor(cuatro["letras"], "celulas"),
        luz=[round(sum(fila) / len(fila), 2) for fila in zip(*de_luz["letras"].values())],
        parecido=por_valor(cuatro["letras"], "parecido"),
        blanco=por_valor(cuatro["letras"], "en_blanco"),
        treinta=dict(
            n=todas["veces"],
            u=todas["valores"],
            grosor=grosor,
            blanco=[sum(fila) for fila in por_valor(todas["letras"], "en_blanco")],
        ),
    )
    texto = json.dumps(dict(freno=freno), ensure_ascii=False, separators=(",", ":"))
    salida = Path(sys.argv[1]) / "datos-freno.js"
    salida.write_text(CABECERA + texto + ");\n", encoding="utf8")


if __name__ == "__main__":
    main()
