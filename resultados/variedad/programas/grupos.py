"""La variedad a ojos de otro: doce finales de cada red, desde el mismo comienzo, y en cuál de los dos
grupos hay dibujos más distintos entre sí.

    python3 grupos.py hojas      pinta las hojas, grupos/g00.png, g01.png..., y deja grupos-clave.json,
                                 como a-ciegas/claves/variedad.json. Hacen falta Pillow y las letras
                                 DejaVu
    python3 grupos.py cuenta     cuenta los votos: grupos-votos.json, como a-ciegas/votos/variedad.json

La clave, por casilla: q, el comienzo; c, la cosa, e izq, quién va a la izquierda: A, la nueva, o B, la
de ahora. a-ciegas/respuestas/variedad.json: de cada revisor, desde qué casilla empieza, contando desde
1, y una letra por casilla: I, D o E, iguales. Voto: 1, a la nueva; -1, a la de ahora; 0, iguales.
"""

import json
import random
import sys
from pathlib import Path

import numpy as np

from aqui import SORTEOS, extremos, guarda_json, lee_json

DOCE = 12
SEMILLA_DE_LAS_HOJAS, SEMILLA_DE_LA_CUENTA = 2512252, 5
LADO, MARGEN = 118, 7  # de un dibujo, en píxeles
COLUMNAS, FILAS = 4, 3  # de un grupo
PAREJAS_POR_FILA, PAREJAS_POR_HOJA = 2, 6
SEPARA = 12  # los dos grupos de una pareja
ANCHO, ALTO = 2 * COLUMNAS * LADO + 30, FILAS * LADO + 34  # de una pareja
ROJO, MARCO = (200, 30, 30), (150, 150, 150)


def pinta_hojas():
    from PIL import Image, ImageDraw, ImageFont

    from hojas_nombres import de_antes

    dibujos = lee_json("dieciseis-intentos.json")
    de_la_nueva = {caso["i"]: caso for caso in dibujos["nueva"]}
    casos = [(caso, de_la_nueva[caso["i"]]) for caso in dibujos["ahora"]]
    azar = random.Random(SEMILLA_DE_LAS_HOJAS)
    azar.shuffle(casos)
    letra = ImageFont.truetype(de_antes.LETRA, 17)
    Path("grupos").mkdir(exist_ok=True)
    clave = []
    for desde in range(0, len(casos), PAREJAS_POR_HOJA):
        hoja = Image.new("RGB", (PAREJAS_POR_FILA * ANCHO, 3 * ALTO), "white")
        pincel = ImageDraw.Draw(hoja)
        for casilla, (ahora, nueva) in enumerate(casos[desde : desde + PAREJAS_POR_HOJA]):
            x = casilla % PAREJAS_POR_FILA * ANCHO
            y = casilla // PAREJAS_POR_FILA * ALTO
            orden = "AB" if azar.random() < 0.5 else "BA"
            clave.append(dict(q=ahora["i"], c=ahora["c"], izq=orden[0]))
            pincel.text((x + 6, y + 4), str(desde + casilla + 1), fill=ROJO, font=letra)
            for lado, red in enumerate(orden):
                finales = (nueva if red == "A" else ahora)["r"][:DOCE]
                azar.shuffle(finales)
                izquierda = x + 6 + lado * (COLUMNAS * LADO + SEPARA)
                for k, final in enumerate(finales):
                    sitio = (izquierda + k % COLUMNAS * LADO, y + 26 + k // COLUMNAS * LADO)
                    hoja.paste(de_antes.pinta(ahora["b"] + final, LADO - 4, MARGEN), sitio)
                recuadro = [izquierda - 2, y + 24]
                recuadro += [izquierda - 2 + COLUMNAS * LADO, y + 26 + FILAS * LADO]
                pincel.rectangle(recuadro, outline=MARCO)
        hoja.save(f"grupos/g{desde // PAREJAS_POR_HOJA:02d}.png")
    guarda_json("grupos-clave.json", clave)
    print(len(casos), "parejas de grupos,", -(-len(casos) // PAREJAS_POR_HOJA), "hojas")


def cuenta_votos():
    clave = lee_json("a-ciegas/claves/variedad.json")
    votos = [[] for _ in clave]
    revisores = lee_json("a-ciegas/respuestas/variedad.json")
    for revisor in revisores:
        for casilla, letra in enumerate(revisor["votos"], revisor["desde"] - 1):
            a_la_nueva = (letra == "I") == (clave[casilla]["izq"] == "A")
            votos[casilla].append(0 if letra == "E" else 1 if a_la_nueva else -1)
    por_cosa = np.array([[suyos.count(voto) for voto in (1, -1, 0)] for suyos in votos])
    nueva, ahora, iguales = por_cosa.sum(0)
    azar = np.random.default_rng(SEMILLA_DE_LA_CUENTA)
    sorteado = por_cosa[azar.integers(0, len(votos), (SORTEOS, len(votos)))].sum(1)
    ganador = [np.sign(sum(suyos)) for suyos in votos]
    # si votaran siempre al mismo lado, no se estaría midiendo la variedad
    a_la_izquierda = [
        (voto > 0) == (pareja["izq"] == "A")
        for pareja, suyos in zip(clave, votos)
        for voto in suyos
        if voto
    ]
    cuenta = dict(
        casos=len(votos),
        revisores=len(revisores),
        votos=sorted({len(suyos) for suyos in votos}),
        nueva=int(nueva),
        ahora=int(ahora),
        igual=int(iguales),
        parte_nueva=round(100 * float(nueva / (nueva + ahora)), 1),
        margen=extremos(100 * sorteado[:, 0] / sorteado[:, :2].sum(1)),
        por_cosa=[ganador.count(1), ganador.count(-1), ganador.count(0)],
        izquierda=round(100 * float(np.mean(a_la_izquierda)), 1),
    )
    casos = [dict(pareja, votos=suyos) for pareja, suyos in zip(clave, votos)]
    guarda_json("grupos-votos.json", dict(cuenta=cuenta, casos=casos))
    print(json.dumps(cuenta, ensure_ascii=False))


if __name__ == "__main__":
    if sys.argv[1:] == ["hojas"]:
        pinta_hojas()
    elif sys.argv[1:] == ["cuenta"]:
        cuenta_votos()
    else:
        raise SystemExit(__doc__)
