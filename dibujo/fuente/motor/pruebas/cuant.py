# Cuánto empeora la pérdida al recortar bits de los pesos y de las activaciones
import sys, torch

sys.path[:0] = ["trabajo/", "trabajo/motor"]
from exporta import *
from red import *
import red

torch.set_num_threads(2)
ACT = {}


class QL(torch.nn.Module):
    def __init__(s, l, n):
        super().__init__()
        s.l = l
        s.n = n

    @property
    def weight(s):
        return s.l.weight

    def forward(s, x):
        M = ACT.get(s.n, ACT.get("*", 0))
        if M:
            e = x.abs().amax(-1, keepdim=True).clamp_min(1e-9) / M
            x = (x / e).round() * e
        return s.l(x)


def viste(R):
    for n, m in list(R.named_modules()):
        for k, c in list(m.named_children()):
            if isinstance(c, torch.nn.Linear) and k != "hp":
                setattr(m, k, QL(c, k))
    return R


V = torch.load("trabajo/motor/pruebas/val.pt", weights_only=False)
f = sys.argv[1]
E = carga(f)
if lee(f)["ema"]["ec.weight"].shape[0] < 256:
    for g in ("ciego", "dicho"):
        for b in V[g]:
            m = b["c"] < 128
            for k in b:
                b[k] = b[k][m.numpy() if k == "L" else m]


def mide(e):
    R = Red()
    R.load_state_dict(e)
    viste(R)
    r = []
    with torch.no_grad():
        for g in ("ciego", "dicho"):
            z = [R.perdida(b) for b in V[g]]
            r += [sum(float(x[0]) for x in z) / len(z)]
            if g == "ciego":
                r += [sum(float(x[1]) for x in z) / len(z), sum(float(x[2][3]) for x in z) / len(z)]
    return r


b0 = mide(E)
p = lambda n, r: print(
    "%-34s ciego %.4f (%+.4f) clase %.4f (%+.4f) acierta %.4f | dicho %.4f (%+.4f)"
    % (n, r[0], r[0] - b0[0], r[1], r[1] - b0[1], r[2], r[3], r[3] - b0[3]),
    flush=True,
)
p("float32", b0)
e6 = None
H = entradas(E)
for b in (8, 7, 6, 5):
    p("pesos %d bits, redondeo simple" % b, mide(con_cuantizado(E, b)))
    e = con_cuantizado(E, b, H)
    p("pesos %d bits, redondeo fino" % b, mide(e))
    e6 = e if b == 6 else e6
for n, a in (
    ("pesos 6b + act 8 bits", {"*": 127}),
    ("pesos 6b + act 8b, b y o 16b", {"*": 127, "b": 32767, "o": 32767}),
    ("pesos 6b + act 7 bits", {"*": 63}),
    ("pesos 6b + act 8b, b 16b", {"*": 127, "b": 32767}),
):
    ACT.clear()
    ACT.update(a)
    p(n, mide(e6))
ACT.clear()
ACT.update({"*": 127})
p("float + act 8 bits", mide(E))
