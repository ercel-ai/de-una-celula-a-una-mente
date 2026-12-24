"""Baja lo que publicó Google de sketch-rnn, para las 94 cosas. Lo que ya está no lo repite.

python3 baja.py redes      sus redes (licencia Apache 2.0): large_models a grandes/, models a
                           m2/ y v3 a v3/. No hay de las tres para todas las cosas
python3 baja.py dibujos    los dibujos que publicó para entrenarlas (Quick, Draw!, licencia
                           CC BY 4.0), a dibujos-google/. Solo los usa vistos.py
"""

import os
import sys
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor

from comun import cosas_comunes

GOOGLE = "https://storage.googleapis.com/"
REDES = "quickdraw-models/sketchRNN/"
DIBUJOS = "quickdraw_dataset/sketchrnn/"
VECES = 4  # que se intenta cada fichero
ESTA, NO_EXISTE, FALLA = "está", "no existe", "falla"


def pide(que):
    """Los ficheros que hacen falta: [(dirección, dónde se guarda)]."""
    lista = []
    for cosa in cosas_comunes():
        nombre = cosa.fichero
        if que == "redes":
            lista += [
                (f"{REDES}large_models/{nombre}.gen.json", f"grandes/{nombre}.gen.json"),
                (f"{REDES}models/{nombre}.gen.json", f"m2/{nombre}.json"),
                (f"{REDES}v3/{nombre}_gen.b64.json", f"v3/{nombre}.json"),
            ]
        else:
            lista.append((f"{DIBUJOS}{cosa.ingles}.full.npz", f"dibujos-google/{nombre}.npz"))
    return lista


def baja(direccion, fichero):
    """Baja un fichero, si no está ya. Devuelve cómo ha quedado: ESTA, NO_EXISTE o FALLA."""
    if os.path.exists(fichero):
        return ESTA
    os.makedirs(os.path.dirname(fichero), exist_ok=True)
    for _ in range(VECES):
        try:
            urllib.request.urlretrieve(GOOGLE + urllib.parse.quote(direccion), fichero + ".t")
            os.rename(fichero + ".t", fichero)
            return ESTA
        except urllib.error.HTTPError as error:
            if error.code == 404:
                return NO_EXISTE
            print(direccion, error, flush=True)
        except OSError as error:
            print(direccion, error, flush=True)
    return FALLA


def main(que):
    lista = pide(que)
    with ThreadPoolExecutor(8) as hilos:
        finales = list(hilos.map(lambda pedido: baja(*pedido), lista))
    print(f"{finales.count(ESTA)} de {len(lista)} ficheros.")
    for (direccion, _), final in zip(lista, finales):
        if final != ESTA:
            print(f"  {final}: {direccion}")
    if FALLA in finales:
        raise SystemExit("Faltan ficheros: vuelve a lanzarlo.")


if __name__ == "__main__":
    if sys.argv[1:] not in (["redes"], ["dibujos"]):
        raise SystemExit(__doc__)
    main(sys.argv[1])
