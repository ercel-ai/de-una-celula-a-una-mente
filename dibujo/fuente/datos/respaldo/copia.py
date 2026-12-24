# ¿Copia? Para cada dibujo terminado por la red, el dibujo de entrenar que más se le parece (foto de 28x28, coseno), y lo mismo con dibujos de personas que tampoco ha visto
# uso: copia.py clases [casos por clase]  (lee in0..3.json: el que enseña la búsqueda con 48 comienzos)
import sys, json, numpy as np, torch
from multiprocessing import Pool
from raster import *

NC = int(sys.argv[1])
L = [x for k in range(4) for x in json.load(open(f"in{k}.json"))]
torch.set_num_threads(4)
K = np.random.default_rng(3).permutation(256)[:NC]
nor = lambda a: torch.nn.functional.normalize(torch.from_numpy(a).float(), dim=1)


def fotos(D):
    XY = np.array([p[:2] for d in D for p in d], np.float32)
    P = np.array([1 if p[2] else 0 for d in D for p in d], np.uint8)
    return pintaf(XY, P, np.cumsum([0] + [len(d) for d in D]), 1.1)


XE, PE, OE, CE = examen()
R = []
for k in K:
    X, P, O = clase(k)
    n = len(O) - 1 - 1000
    l = [x for x in L if x["c"] == k]
    D = [x["b"] + x["o"][4][2] for x in l]
    A = pinta(X, P, O, np.arange(n), 1.0, 1.1)
    red = nor(fotos(D))
    per = nor(pinta(XE, PE, OE, np.array([x["i"] for x in l]), 1.0, 1.1))
    mr = np.full(len(l), -1.0)
    mp = mr.copy()
    ir = np.zeros(len(l), int)
    for i in range(0, n, 20000):
        T = nor(A[i : i + 20000])
        s = red @ T.T
        v, j = s.max(1)
        m = v.numpy() > mr
        mr[m] = v.numpy()[m]
        ir[m] = j.numpy()[m] + i
        mp = np.maximum(mp, (per @ T.T).max(1).values.numpy())
    for a, q, p, i in zip(l, mr, mp, ir):
        R.append((int(k), a["i"], float(q), float(p), int(i)))
    print(
        len(R),
        "red %.3f personas %.3f" % (np.mean([r[2] for r in R]), np.mean([r[3] for r in R])),
        flush=True,
    )
q = np.array([[r[2], r[3]] for r in R])
print(
    "parecido al más parecido de entre todos los de su clase | red: mediana %.3f máx %.3f | personas: mediana %.3f máx %.3f"
    % (np.median(q[:, 0]), q[:, 0].max(), np.median(q[:, 1]), q[:, 1].max())
)
json.dump(R, open("copia.json", "w"))
