# El rival honrado: buscar entre un millón de dibujos guardados el que más se parece a lo que llevas dibujado (foto de 28x28, coseno)
import sys, json, time, numpy as np, torch
from multiprocessing import Pool
from raster import *

POR = 4000
FR = [0.15, 0.25, 0.5, 0.75, 1.0]


def tren(a):
    k, f = a
    X, P, O = clase(k)
    n = len(O) - 1 - 1000
    return pinta(X, P, O, np.random.default_rng(1000 + k).choice(n, POR, replace=False), f, 1.1)


nor = lambda a: torch.nn.functional.normalize(torch.from_numpy(a).float() - 0, dim=1)
if __name__ == "__main__":
    X, P, O, C = examen()
    ids = np.array([i for i in range(len(C)) if i % 100 < 20])
    CE = C[ids]
    res = []
    torch.set_num_threads(4)
    for f in FR:
        with Pool(4) as p:
            A = np.concatenate(p.map(tren, [(k, f) for k in range(256)], chunksize=4))
        A = nor(A)
        Q = nor(pinta(X, P, O, ids, f, 1.1))
        c = torch.arange(256).repeat_interleave(POR)
        t = time.time()
        v = []
        w = []
        for i in range(0, len(Q), 512):
            s, j = (Q[i : i + 512] @ A.T).topk(50, 1)
            v.append(j)
            w.append(s)
        dt = time.time() - t
        v = torch.cat(v)
        w = torch.cat(w)
        k = c[v]
        r = {}
        for n in (1, 20, 50):
            z = torch.zeros(len(k), 256).scatter_add_(
                1, k[:, :n], ((w[:, :n] - w[:, -1:]) * 20 + 1e-3)
            )
            r[n] = round(100 * float((z.argmax(1).numpy() == CE).mean()), 1)
        res.append(dict(f=f, **{str(n): x for n, x in r.items()}, ms=round(1000 * dt / len(Q), 1)))
        print(res[-1], flush=True)
        del A
    json.dump(res, open("rival_crudo.json", "w"))
