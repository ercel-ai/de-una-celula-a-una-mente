# Cuántos de los finales de regla_vieja.js reconoce el juez de fotos, según cómo se elija
import json, numpy as np, torch
from juez import *

m = Juez().to(memory_format=torch.channels_last)
m.load_state_dict(torch.load("juez.pt"))
torch.set_num_threads(4)
L = [x for k in range(4) for x in json.load(open(f"rv{k}.json"))]
c = np.array([x["c"] for x in L])


def fotos(D):
    return pintaf(
        np.array([p[:2] for d in D for p in d], np.float32),
        np.array([1 if p[2] else 0 for d in D for p in d], np.uint8),
        np.cumsum([0] + [len(d) for d in D]),
    )


for q, n in enumerate(
    (
        "la que mejor reconoce al releer",
        "nota + 0,8·ln(reconoce + 0,05), entre los 32",
        "la nota sola",
    )
):
    a = prob(m, fotos([x["b"] + x["o"][q] for x in L])).argmax(1) == c
    print(n, int(a.sum()), "de", len(a), round(100 * a.mean(), 1))
