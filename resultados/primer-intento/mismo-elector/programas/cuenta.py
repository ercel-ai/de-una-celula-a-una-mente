"""La nuestra elige entre los 48 dibujos de cada red, con la misma regla. ¿Quién dibuja mejor?

    python3 cuenta.py            vuelve a contar lo que dijeron los revisores y lo que vio el juez de
                                 fotos. Deja cuenta.json
    python3 cuenta.py --juez     antes, el juez vuelve a mirar los 1.504 dibujos y deja aciertos.json.
                                 Hace falta un compilador de C. Veinte segundos

claves.json y respuestas.json, como en ../nombres-a-ciegas/: por cada revisor, sus 188 casillas. En
claves, el número del comienzo y qué red lo termina; en respuestas, qué dijo que era y si lo veía
claro. elegidos.json.gz: los comienzos, y los puntos que añade a cada uno el dibujo elegido de cada
red. aciertos.json: en ese orden, si el juez lo reconoce.

Los márgenes son del 95 % y salen de sortear las 94 cosas, cada una con todos sus dibujos.
"""

import gzip
import json
import sys
from pathlib import Path

import numpy as np

AQUI = Path(__file__).absolute().parents[1]
PRIMER_INTENTO = AQUI.parent
sys.path.append(str(PRIMER_INTENTO / "programas"))

from rutas import DE_SKETCH, guarda_json, importa, nombres

REDES = ("nuestra", "google")
SEMILLA, SORTEOS = 5, 10000


def lee(nombre, guardado=AQUI):
    """Un fichero de datos, comprimido o no: de aquí o, si no está, de los guardados."""
    for ruta in (Path(nombre), guardado / nombre, guardado / f"{nombre}.gz"):
        if ruta.exists():
            abre = gzip.open if ruta.suffix == ".gz" else open
            with abre(ruta, "rt", encoding="utf8") as fichero:
                return json.load(fichero)
    raise SystemExit(f"No está {nombre}, ni aquí ni en {guardado}")


def lo_que_dijeron(comienzos):
    """De cada red, si el revisor que miró cada comienzo dijo la cosa que era."""
    cosa_de = {comienzo["i"]: nombres[comienzo["c"]] for comienzo in comienzos}
    aciertos = {red: {} for red in REDES}
    for suyas, dichas in zip(lee("claves.json"), lee("respuestas.json"), strict=True):
        for (i, red), (dice, _) in zip(suyas, dichas, strict=True):
            assert dice in nombres, f"{dice} no está en la lista"
            aciertos[red][i] = int(dice == cosa_de[i])
    return {red: [de_la_red[c["i"]] for c in comienzos] for red, de_la_red in aciertos.items()}


def mira_el_juez(comienzos, elegidos):
    de_google = importa(DE_SKETCH / "cuenta.py")
    juez = de_google.carga_juez()
    cosas = [comienzo["c"] for comienzo in comienzos]
    return {
        red: de_google.reconoce(
            juez, [comienzo["b"] + p for comienzo, p in zip(comienzos, elegidos[red])], cosas
        )
        .astype(int)
        .tolist()
        for red in REDES
    }


def cuenta(aciertos, comienzos):
    """Cuántos se reconocen de cada red, y la diferencia. Hay ocho comienzos de cada cosa."""
    cosa_de = np.array([comienzo["c"] for comienzo in comienzos])
    cosas = np.unique(cosa_de)
    sorteos = np.random.default_rng(SEMILLA).integers(0, len(cosas), (SORTEOS, len(cosas)))

    def media_y_margen(valores):
        valores = np.array(valores)
        por_cosa = np.array([valores[cosa_de == cosa].mean() for cosa in cosas])
        extremos = np.percentile(por_cosa[sorteos].mean(1), [2.5, 97.5])
        return [round(100 * float(x), 1) for x in (valores.mean(), *extremos)]

    nuestra, google = (np.array(aciertos[red]) for red in REDES)
    return dict(
        reconocen={red: [sum(aciertos[red]), *media_y_margen(aciertos[red])] for red in REDES},
        diferencia=media_y_margen(nuestra - google),
    )


def lo_que_pone_de_mas(del_juez, revisores, comienzos):
    """El juez de fotos menos los revisores, en los mismos dibujos. En `a favor de la nuestra`, lo que
    le pone de más a la nuestra menos lo que le pone de más a la de Google."""
    de_mas = {red: (np.array(del_juez[red]) - revisores[red]).tolist() for red in REDES}
    contado = cuenta(de_mas, comienzos)
    return {red: suyos[1:] for red, suyos in contado["reconocen"].items()} | {
        "a favor de la nuestra": contado["diferencia"]
    }


def main():
    elegidos = lee("elegidos.json")
    terminados = {x["i"]: x for x in lee("terminados.json", PRIMER_INTENTO)["prueba"]}
    comienzos = [terminados[i] for i in elegidos["i"]]
    if "--juez" in sys.argv:
        guarda_json("aciertos.json", mira_el_juez(comienzos, elegidos))
    revisores, del_juez = lo_que_dijeron(comienzos), lee("aciertos.json")
    contado = {
        "revisores": cuenta(revisores, comienzos),
        "juez": cuenta(del_juez, comienzos),
        "el juez pone de más": lo_que_pone_de_mas(del_juez, revisores, comienzos),
    }
    guarda_json("cuenta.json", contado, indent=1)
    print(json.dumps(contado, ensure_ascii=False, indent=1))


if __name__ == "__main__":
    main()
