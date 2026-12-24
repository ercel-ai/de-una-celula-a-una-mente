# Qué matriz carga con el empeoramiento al pasar a 6 bits (una cada vez)
import sys

sys.argv = [sys.argv[0], sys.argv[1]]
src = open("trabajo/motor/pruebas/cuant.py").read().split("b0 = mide(E)")[0]
exec(src)
for g in ("ciego", "dicho"):
    V[g] = V[g][:5]
b0 = mide(E)
print("base", ["%.4f" % x for x in b0])
Q = con_cuantizado(E, 6)
G = {}
for k in E:
    if es_matriz(k, E[k]):
        g = k.split(".")[-2] if not k.startswith("bl") else "bl." + k.split(".")[2]
        G.setdefault(g, []).append(k)
for g, ks in G.items():
    e = dict(E)
    [e.__setitem__(k, Q[k]) for k in ks]
    r = mide(e)
    print(
        "%-7s ciego %+.4f clase %+.4f dicho %+.4f | error relativo %.4f máx/desv %.1f"
        % (
            g,
            r[0] - b0[0],
            r[1] - b0[1],
            r[3] - b0[3],
            sum(((Q[k] - E[k]) ** 2).sum() for k in ks) / sum((E[k] ** 2).sum() for k in ks),
            max(float(E[k].abs().max() / E[k].std()) for k in ks),
        ),
        flush=True,
    )
