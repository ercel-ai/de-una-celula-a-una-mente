# Nota del maestro (la red que aprendió de los revisores) a los finales de busca.js, por método
import sys, json, numpy as np, torch
from maestro import *

sys.argv = [sys.argv[0]] + sys.argv[1:]
torch.set_num_threads(2)
import os

d = torch.load(os.environ.get("MAESTRO", "m2.pt"), weights_only=False)
M = Nota(d.get("d", 192))
M.load_state_dict(d["m"], strict=False)
M.eval()
D = [x for x in json.load(open(sys.argv[1]))]
for x in D:
    x["f"] = np.array(x["b"] + x["p"], float)[:158]
s = pasa(M, D)
R = {}
for x, v in zip(D, s):
    R.setdefault(x["k"], []).append((v, x["q"], x["a"]))
b = None
for k, l in R.items():
    v = np.array([t[0] for t in l])
    b = v if b is None else b
    print(
        "%-9s nota %.3f ± %.3f  bajo 1: %4.1f %%  | propia %.2f corr %.2f"
        % (
            k,
            v.mean(),
            v.std() / len(v) ** 0.5,
            100 * (v < 1).mean(),
            np.mean([t[1] for t in l]),
            np.corrcoef([t[1] for t in l], v)[0, 1],
        )
    )
