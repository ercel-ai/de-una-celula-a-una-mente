# Saca del grupo de examen (nunca entrenado) 100 dibujos por clase: los 20 primeros son los del examen de 5.120
# y, para enseñarlos, 4 dibujos de entrenamiento de cada clase al azar con semilla fija
import json, numpy as np
from multiprocessing import Pool

r = np.random.default_rng(1)
Q = [r.permutation(1000)[:100] for k in range(256)]
r = np.random.default_rng(7)
U = [r.random(4) for k in range(256)]


def uno(k):
    z = np.load(__file__.rsplit("/", 2)[0] + f"/npz/{k}.npz")
    L = z["L"].astype(np.int64)
    X = z["X"]
    P = z["P"]
    O = np.concatenate([[0], np.cumsum(L)])
    n = len(L)
    o = bytearray()
    for i in Q[k] + n - 1000:
        l = min(int(L[i]), 255)
        a = O[i]
        o += bytes([k, l]) + X[a : a + l].tobytes() + P[a : a + l].astype(np.uint8).tobytes()
    return bytes(o), [
        [X[O[i] : O[i + 1]].astype(int).tolist(), P[O[i] : O[i + 1]].astype(int).tolist()]
        for i in (U[k] * (n - 1000)).astype(int)
    ]


with Pool(4) as p:
    R = p.map(uno, range(256))
open("examen25600.bin", "wb").write(b"".join(x[0] for x in R))
json.dump([x[1] for x in R], open("muestra.json", "w"))
