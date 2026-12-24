# Junta lo practicado en un fichero como tren.bin, ordenado por clases:  banca.py junta practica.bin p0.bin p1.bin...   y después:  banca.py elige practica.bin notas.f32 media desv
import sys, numpy as np


def escribe(ruta, X, P, L, C):
    nc = np.bincount(C, minlength=256)
    n, m = len(L), len(P)
    with open(ruta, "wb") as f:
        f.write(
            b"DIB1"
            + np.array([256], np.int32).tobytes()
            + np.array([n, m], np.int64).tobytes()
            + np.r_[0, np.cumsum(nc)].astype(np.int64).tobytes()
        )
        pl = f.tell()
        f.write(L.astype(np.uint8).tobytes())
        px = (pl + n + 63) // 64 * 64
        f.write(b"\0" * (px - f.tell()))
        f.write(X.astype(np.uint8).tobytes())
        pp = (px + 2 * m + 63) // 64 * 64
        f.write(b"\0" * (pp - f.tell()))
        f.write(np.packbits(P.astype(np.uint8), bitorder="little").tobytes() + b"\0" * 64)


if sys.argv[1] == "junta":
    c = []
    a = []
    k = []
    nb = []
    n = []
    q = []
    tr = []
    for h, r in enumerate(sys.argv[3:]):
        b = np.fromfile(r, np.uint8)
        i = 0
        while i < len(b):
            c.append(b[i])
            a.append(int(b[i + 1 : i + 5].view("<u4")[0]))
            k.append(b[i + 5])
            nb.append(b[i + 6])
            n.append(int(b[i + 7]))
            q.append(b[i + 8 : i + 12].view("<f4")[0])
            j = i + 12 + 3 * n[-1]
            tr.append(b[i + 12 : j])
            i = j
    c = np.array(c, int)
    o = np.lexsort((np.array(k), np.array(a), c))
    T = np.concatenate([tr[i] for i in o]).reshape(-1, 3)
    L = np.array(n)[o]
    escribe(sys.argv[2], T[:, :2], T[:, 2], L, c[o])
    np.savez(
        sys.argv[2] + ".meta.npz",
        c=c[o],
        a=np.array(a)[o],
        k=np.array(k)[o],
        nb=np.array(nb)[o],
        q=np.array(q)[o],
    )
    print(len(o), "dibujos de", len(set(a)), "arranques")
else:
    z = np.load(sys.argv[2] + ".meta.npz")
    s = np.fromfile(sys.argv[3], np.float32)
    me, de = map(float, sys.argv[4:6])
    assert len(s) == len(z["a"])
    a = z["a"]
    o = np.lexsort((-s, a))
    ini = np.r_[True, a[o][1:] != a[o][:-1]]
    g = np.cumsum(ini) - 1
    pos = np.arange(len(o)) - np.nonzero(ini)[0][g]
    K = np.bincount(g)[g]
    no = np.full(len(o), 3, np.uint8)
    f = pos / K
    no[o] = np.where(f < 1 / 8, 1, np.where(f < 0.5, 2, 3))
    print(
        "media %.3f mejor %.3f | la elegida por la propia red %.3f, corr propia-maestro %.3f"
        % (
            s.mean(),
            s[o][ini].mean(),
            s[np.lexsort((-z["q"], a))][ini].mean(),
            np.corrcoef(z["q"], s)[0, 1],
        )
    )
    no.tofile(sys.argv[2] + ".notas")
    z["nb"].astype(np.uint8).tofile(sys.argv[2] + ".nb")
    (1 + np.clip((((s - me) / de + 2.5) * 254 / 5).round(), 0, 254)).astype(np.uint8).tofile(
        sys.argv[2] + ".puntos"
    )
