"""Escribe los dos ficheros de la página que salen de aquí, a partir de lo medido.

    python3 para_la_pagina.py ../../web

uno.js son los números que se pueden apagar a la vez, un bit por número, y el que basta para que no
escriba nada: con eso se apagan de verdad en la obra. datos-uno.js es la pantalla de «Los datos»:
cuánto baja el parecido sin cada número, el examen, los frenos de las otras redes y lo que queda escrito.
"""

import csv
import gzip
import json
import sys
import tempfile
from pathlib import Path

import numpy as np

from comun import AQUI, BASTA_UNO, COMUNES, DE_OTRAS, ERCL, INTERVIENEN, SIGUE_ESCRIBIENDO, Apaga
from comun import genes
from examina import lee_sobran
from exporta import dibujo_de_estado, en_base64
from mira import CANALES, LADO, PLACAS, PRIMERA_PLACA, formas_en_uso

CABECERA_UNO = (
    "// Lo escribe poda/para_la_pagina.py. Los números de «La que escribe» que se pueden apagar a "
    "la vez\n// sin que deje de escribir «ercel», un bit por número, y el que basta para que no "
    "escriba nada.\nwindow.UNO="
)
CABECERA_DATOS = (
    "// Lo escribe poda/para_la_pagina.py a partir de lo medido.\n"
    "Object.assign((window.DATOS??={}).crece??={},"
)
DEL_FRENO = ("que", "neurona", "umbral", "luz", "quita", "blanco", "de")


def en_json(cosa):
    return json.dumps(cosa, ensure_ascii=False, separators=(",", ":"))


def en_la_pagina(sobran):
    """Los que sobran, contados como los guarda la página: los números comunes y, seguidos, los
    genes de las formas en uso y los de las nueve placas. Todo lo que no es de «ercel» sobra."""
    formas = [*formas_en_uso(), *range(PRIMERA_PLACA, PRIMERA_PLACA + PLACAS)]
    son = [*range(COMUNES), *(numero for forma in formas for numero in genes(forma))]
    hacen_falta = set(INTERVIENEN) - set(sobran)
    return np.array([numero not in hacen_falta for numero in son])


def lee_uno_a_uno():
    """El parecido medio de la red entera y el que queda al apagar cada número."""
    with gzip.open(AQUI / "uno-a-uno.csv.gz", "rt") as fichero:
        filas = list(csv.DictReader(fichero))
    assert [int(fila["i"]) for fila in filas] == [-1, *INTERVIENEN]
    parecidos = np.array([[float(fila[letra]) for letra in "ercl"] for fila in filas]).mean(1)
    return parecidos[0], parecidos[1:]


def dibuja(listas):
    """Cómo queda la primera vez de cada letra del examen, sin cada una de esas listas."""
    with tempfile.TemporaryDirectory() as carpeta:
        fichero = Path(carpeta) / "hojas.bin"
        apaga = Apaga(veces=1, hojas=fichero)
        for lista in listas:
            apaga.sin(lista)
        apaga.acaba()
        hojas = np.fromfile(fichero, "<f4").reshape(-1, len(ERCL), LADO, LADO, CANALES)
    return [[dibujo_de_estado(hoja) for hoja in letras] for letras in hojas]


def main():
    if len(sys.argv) != 2:
        sys.exit("uso: python3 para_la_pagina.py ../../web")
    web = Path(sys.argv[1])
    sobran = lee_sobran()
    entera, sin_cada_uno = lee_uno_a_uno()
    dano = np.clip(np.round((entera - sin_cada_uno) / entera * 255), 0, 255).astype("u1")
    assert INTERVIENEN[dano.argmax()] == BASTA_UNO

    todos = en_la_pagina(sobran)
    uno = dict(uno=BASTA_UNO, sobran=en_base64(np.packbits(todos).tobytes()))
    (web / "uno.js").write_text(CABECERA_UNO + en_json(uno) + ";\n", encoding="utf8")

    frenos = json.loads((AQUI / "frenos.json").read_text(encoding="utf8"))
    datos = dict(
        uno=BASTA_UNO,
        base=round(float(entera), 2),
        cuantos=len(INTERVIENEN),
        sobran=int(todos.sum()),
        deOtras=DE_OTRAS,
        duelen=int((sin_cada_uno < SIGUE_ESCRIBIENDO).sum()),
        dano=en_base64(dano.tobytes()),
        sobra=en_base64(np.packbits(np.isin(INTERVIENEN, sobran)).tobytes()),
        dibujos=dibuja([[], sobran, [BASTA_UNO]]),
        oficial=json.loads((AQUI / "examen.json").read_text(encoding="utf8")),
        otras=[{dato: freno[dato] for dato in DEL_FRENO} for freno in frenos[:3]],
    )
    assert datos["sobran"] == len(sobran) + DE_OTRAS
    (web / "datos-uno.js").write_text(
        CABECERA_DATOS + en_json(dict(uno=datos)) + ");\n", encoding="utf8"
    )


if __name__ == "__main__":
    main()
