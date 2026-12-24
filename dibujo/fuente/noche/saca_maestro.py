"""Pasa un maestro de maestro.py (<nombre>.pt) a lo que lee el entrenador en C++.

    python3 saca_maestro.py m2      deja m2.bin, la red, y m2.cab, la cabeza que pone la nota

m2.cab son números de 32 bits, seguidos: pesos y sesgos de la primera capa de la cabeza y pesos y
sesgo de la segunda.
"""

import sys

import numpy as np
import torch

sys.path[:0] = ["trabajo/", "trabajo/cpp"]
from de_pt import escribe

nombre = sys.argv[1]
pesos = torch.load(nombre + ".pt", weights_only=True)["m"]
escribe(nombre + ".bin", {k.removeprefix("R."): v for k, v in pesos.items() if k.startswith("R.")})
cabeza = [pesos[k].float().numpy().ravel() for k in ("a.weight", "a.bias", "b.weight", "b.bias")]
np.concatenate(cabeza).astype(np.float32).tofile(nombre + ".cab")
