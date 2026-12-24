# De ndjson a matrices planas. Cada dibujo: puntos (x,y) uint8 y pluma (1 = primer punto de un trazo)
import orjson, numpy as np, sys
from multiprocessing import Pool
from clases import *


def uno(k):
    X = []
    P = []
    L = []
    tot = rec = 0
    data = open(f"raw/{EN[k]}.nd", "rb").read().split(b"\n")[:-1]
    for ln in data:
        tot += 1
        d = orjson.loads(ln)
        if not d["recognized"]:
            continue
        rec += 1
        s = [
            np.array(t, dtype=np.int32).T
            for t in d["drawing"]
            if len(t[0]) > 1 or len(d["drawing"]) < 4
        ]
        if not s:
            continue
        n = sum(map(len, s))
        if n > 100 or n < 4 or len(s) > 24:
            continue
        a = np.concatenate(s)
        p = np.zeros(n, np.uint8)
        i = 0
        for t in s:
            p[i] = 1
            i += len(t)
        X.append(a.astype(np.uint8))
        P.append(p)
        L.append(n)
        if len(X) >= 84000:
            break
    X = np.concatenate(X)
    P = np.concatenate(P)
    L = np.array(L, np.int32)
    np.savez(f"npz/{k}.npz", X=X, P=P, L=L)
    return k, tot, rec, len(L), L.mean()


if __name__ == "__main__":
    import os

    os.makedirs("npz", exist_ok=True)
    T = 0
    with Pool(4) as p:
        for r in p.imap_unordered(
            uno, [k for k in range(len(EN)) if not os.path.exists(f"npz/{k}.npz")]
        ):
            T += r[3]
            print(EN[r[0]], r[1:], flush=True)
    print("TOTAL", T)
