import sys, json, numpy as np, torch

sys.path.insert(0, "trabajo/mejora")
import os

os.chdir("trabajo/mejora")
from maestro import *

d = torch.load("m4.pt", weights_only=False)
M = Nota(d.get("d", 192))
M.load_state_dict(d["m"], strict=False)
M.eval()
torch.set_num_threads(4)
L = [x for i in range(4) for x in json.load(open(f"trabajo/ab/{sys.argv[1]}{i}.json"))]
D = []
for x in L:
    for q in x["l"]:
        q["c"] = x["c"]
        q["f"] = np.array(x["b"] + q["p"], float)[:158]
        D.append(dict(c=x["c"], f=q["f"], b=x["b"]))
s = pasa(M, D)
i = 0
for x in L:
    for q in x["l"]:
        q["m"] = float(s[i])
        i += 1
print(len(L), "búsquedas,", len(D) / len(L), "finales de media")


def mide(f, tope=99):
    e = []
    for x in L:
        l = sorted(x["l"], key=lambda q: -q["n"])[:tope]
        e.append(max(l, key=f))
    v = [q["v"] if isinstance(q["v"], list) else [0, 0] for q in e]
    return (
        "maestro %.3f  bajo 1: %4.1f  ella la reconoce %.3f  la red de antes la reconoce %.1f %%"
        % (
            np.mean([q["m"] for q in e]),
            100 * np.mean([q["m"] < 1 for q in e]),
            np.mean([q["r"] for q in e]),
            100 * np.mean([a[1] for a in v]),
        )
    )


print("nota sola      ", mide(lambda q: q["n"]))
print("reconocer solo ", mide(lambda q: q["r"]))
for K in (0.1, 0.2, 0.3, 0.5, 0.8, 1.2, 2):
    print(
        "K %.1f          " % K,
        mide(lambda q: q["n"] + K * np.log(q["r"] + 0.02)),
        "| 6 mejores:",
        mide(lambda q: q["n"] + K * np.log(q["r"] + 0.02), 6),
    )
print()
for T in (8, 12):
    for K in (0.5, 0.8, 1.2):
        print("tope", T, "K", K, mide(lambda q: q["n"] + K * np.log(q["r"] + 0.02), T))
# el .05 que lleva la página no se probó aquella noche: medido después, en registros/noche/regla/suelo.txt
for T in (8, 12):
    for K in (0.5, 0.8, 1.2):
        print("piso .1 tope", T, "K", K, mide(lambda q: q["n"] + K * np.log(q["r"] + 0.1), T))
