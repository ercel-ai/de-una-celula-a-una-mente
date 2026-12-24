# Del binario de pesos del entrenador al .pt que guarda entrena.py:  python3 a_pt.py v2.bin v2.pt
import torch, sys, os, struct, numpy as np
from collections import OrderedDict

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "datos"))


def lee(ruta):
    b = open(ruta, "rb").read()
    assert b[:4] == b"DIBP"
    *c, n = struct.unpack_from("<4di", b, 4)
    o = 40
    r = {}
    for _ in range(n):
        l, f, k = struct.unpack_from("<3i", b, o)
        o += 12
        s = b[o : o + l].decode()
        o += l
        r[s] = torch.from_numpy(np.frombuffer(b, np.float32, f * k, o).reshape(f, k).copy())
        o += 4 * f * k
    assert o == len(b)
    return r, c


def dict_red(ruta):
    from red import Red

    r, c = lee(ruta)
    m = Red()
    e = OrderedDict((k, r.pop(k).reshape(v.shape)) for k, v in m.state_dict().items())
    assert not r
    return e, m.cfg, c


if __name__ == "__main__":
    e, cfg, c = dict_red(sys.argv[1])
    torch.save(dict(ema=e, cfg=cfg, vistos=int(c[0]), fichas=int(c[1]), seg=c[2]), sys.argv[2])
    print(sys.argv[2], "vistos", int(c[0]), "fichas", int(c[1]), "seg %.0f" % c[2])
