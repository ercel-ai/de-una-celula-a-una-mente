# De npz/*.npz a dos binarios planos para mmap: tren.bin y examen.bin (los últimos 1000 dibujos de cada clase)
# Formato: "DIB1", nclases, ndibujos, npuntos | inicio de cada clase | L uint8 | relleno a 64 | xy uint8x2 | pluma, 1 bit por punto
import numpy as np, sys, os

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.join(AQUI, "..", "datos", "npz")
NC = 256
NT = 1000


def escribe(ruta, trozos, ndib, npun, ini):
    with open(ruta + ".tmp", "wb") as f:
        f.write(b"DIB1")
        f.write(np.array([NC], np.int32).tobytes())
        f.write(np.array([ndib, npun], np.int64).tobytes())
        f.write(np.array(ini, np.int64).tobytes())
        pl = f.tell()
        px = (pl + ndib + 63) // 64 * 64
        pp = (px + 2 * npun + 63) // 64 * 64
        n = m = 0
        resto = np.zeros(0, np.uint8)
        for X, P, L in trozos():
            f.seek(pl + n)
            f.write(L.astype(np.uint8).tobytes())
            f.seek(px + 2 * m)
            f.write(X.tobytes())
            b = np.concatenate([resto, P])
            q = len(b) // 8 * 8
            f.seek(pp + (m - len(resto)) // 8)
            f.write(np.packbits(b[:q], bitorder="little").tobytes())
            resto = b[q:]
            n += len(L)
            m += len(P)
        f.seek(pp + (m - len(resto)) // 8)
        f.write(np.packbits(resto, bitorder="little").tobytes() + b"\0" * 64)
        assert n == ndib and m == npun
    os.replace(ruta + ".tmp", ruta)
    print(ruta, ndib, npun, flush=True)


Ls = [np.load(f"{RAIZ}/{k}.npz")["L"].astype(np.int64) for k in range(NC)]


def parte(ex):
    def g():
        for k in range(NC):
            z = np.load(f"{RAIZ}/{k}.npz")
            l = Ls[k]
            c = len(l) - NT
            h = int(l[:c].sum())
            X = z["X"]
            P = z["P"]
            yield (X[h:], P[h:], l[c:]) if ex else (X[:h], P[:h], l[:c])

    return g


nt = [len(l) - NT for l in Ls]
assert max(int(l.max()) for l in Ls) <= 100
escribe(
    f"{AQUI}/examen.bin",
    parte(True),
    NT * NC,
    sum(int(l[-NT:].sum()) for l in Ls),
    np.arange(NC + 1) * NT,
)
escribe(
    f"{AQUI}/tren.bin",
    parte(False),
    sum(nt),
    sum(int(l[:-NT].sum()) for l in Ls),
    np.concatenate([[0], np.cumsum(nt)]),
)
