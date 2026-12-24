import ctypes, numpy as np

_ = ctypes.CDLL(__file__.rsplit("/", 1)[0] + "/pinta.so")
q = lambda a: a.ctypes.data_as(ctypes.c_void_p)


def clase(k):
    z = np.load(__file__.rsplit("/", 2)[0] + f"/npz/{k}.npz")
    return (
        z["X"].astype(np.uint8),
        z["P"].astype(np.uint8),
        np.concatenate([[0], np.cumsum(z["L"].astype(np.int64))]),
    )


def pinta(X, P, O, ids, f=1.0, g=0.7):
    o = np.zeros((len(ids), 784), np.uint8)
    X = np.ascontiguousarray(X)
    P = np.ascontiguousarray(P)
    ids = np.asarray(ids, np.int64)
    _.pinta(
        q(X),
        q(P),
        q(O),
        q(ids),
        ctypes.c_int64(len(ids)),
        ctypes.c_float(f),
        ctypes.c_float(g),
        q(o),
    )
    return o


def pintaf(XY, P, O, g=0.7):
    n = len(O) - 1
    o = np.zeros((n, 784), np.uint8)
    XY = np.ascontiguousarray(XY, np.float32)
    P = np.ascontiguousarray(P, np.uint8)
    O = np.asarray(O, np.int64)
    _.pintaf(q(XY), q(P), q(O), ctypes.c_int64(n), ctypes.c_float(g), q(o))
    return o


def examen(f=__file__.rsplit("/", 1)[0] + "/../../../registros/examen/25600/examen25600.bin"):
    b = np.fromfile(f, np.uint8)
    X = []
    P = []
    C = []
    L = [0]
    i = 0
    while i < len(b):
        c, l = int(b[i]), int(b[i + 1])
        C.append(c)
        X.append(b[i + 2 : i + 2 + 2 * l])
        P.append(b[i + 2 + 2 * l : i + 2 + 3 * l])
        L.append(l)
        i += 2 + 3 * l
    return np.concatenate(X), np.concatenate(P), np.cumsum(L).astype(np.int64), np.array(C)
