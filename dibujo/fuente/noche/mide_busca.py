"""La nota que pone el maestro a los finales de busca.js, por manera de buscar.

    MAESTRO=m2.pt python3 mide_busca.py salida-de-busca.json

Lee la salida de busca.js y el maestro (m2.pt si no se dice otro). De cada manera imprime la nota
media y su error, cuántos finales no llegan a 1, la nota que se pone la propia red y si las dos
van juntas (correlación).
"""

import json
import os
import sys

import numpy as np
import torch

from maestro import PUNTOS_AL_MEDIR, Nota, pon_notas


def abre_maestro(fichero):
    guardado = torch.load(fichero, weights_only=False)
    red = Nota(guardado.get("d", 192))
    red.load_state_dict(guardado["m"], strict=False)
    red.eval()
    return red


if __name__ == "__main__":
    torch.set_num_threads(2)
    red = abre_maestro(os.environ.get("MAESTRO", "m2.pt"))
    with open(sys.argv[1]) as f:
        finales = json.load(f)
    for final in finales:
        final["f"] = np.array(final["b"] + final["p"], float)[:PUNTOS_AL_MEDIR]
    por_manera = {}
    for final, nota in zip(finales, pon_notas(red, finales)):
        por_manera.setdefault(final["k"], []).append((nota, final["q"]))
    for manera, pares in por_manera.items():
        notas = np.array([nota for nota, _ in pares])
        propias = [propia for _, propia in pares]
        print(
            "%-9s nota %.3f ± %.3f  bajo 1: %4.1f %%  | propia %.2f corr %.2f"
            % (
                manera,
                notas.mean(),
                notas.std() / len(notas) ** 0.5,
                100 * (notas < 1).mean(),
                np.mean(propias),
                np.corrcoef(propias, notas)[0, 1],
            )
        )
