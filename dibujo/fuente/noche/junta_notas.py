# Junta las notas de los revisores: resta el sesgo de cada uno (las hojas van al azar) y guarda lab.json
import json, sys, numpy as np, glob

J = sys.argv[1]
hd = sys.argv[2]
sal = sys.argv[3]
D = json.load(open(hd + "/clave.json"))
N = {}
for l in open(J):
    d = json.loads(l)
    if d.get("type") != "result":
        continue
    a = d["agentId"]
    for h in d["result"]["hojas"]:
        f = h["filas"]
        if len(f) == 8 and all(len(x) == 8 for x in f):
            N.setdefault(a, {})[int(h["h"][1:])] = np.array(
                [[int(c) for c in x] for x in f]
            ).ravel()
T = [(a, h) for a in N for h in N[a]]
print("revisores", len(N), "hojas", len(T))
G = np.concatenate([N[a][h] for a, h in T])
m, s = G.mean(), G.std()
print("media %.2f desv %.2f" % (m, s), np.bincount(G) / len(G))
Z = {
    a: (np.concatenate(list(N[a].values())).mean(), np.concatenate(list(N[a].values())).std())
    for a in N
}
for a in Z:
    print(a[:6], "%.2f %.2f" % Z[a], len(N[a]))
Y = {}
for a, h in T:
    for k, v in enumerate(N[a][h]):
        Y.setdefault(h * 64 + k, []).append((v - Z[a][0]) / Z[a][1] * s + m)
R = [y for y in Y.values() if len(y) > 1]
if R:
    c = [(y[i], y[j]) for y in R for i in range(len(y)) for j in range(len(y)) if i != j]
    print(
        "dibujos con varias notas",
        len(R),
        "acuerdo entre dos %.3f" % np.corrcoef(np.array(c).T)[0, 1],
    )
o = []
for k, x in enumerate(D):
    if k in Y:
        o.append(
            dict(
                t=x["t"],
                a=x.get("a", -1),
                c=x["c"],
                b=x["b"],
                p=x["p"],
                n=x.get("n"),
                y=float(np.mean(Y[k])),
                v=len(Y[k]),
            )
        )
r = np.random.default_rng(0)
A = [x for x in {x["a"] for x in o if x["t"] == "red"}]
r.shuffle(A)
pr = set(A[: len(A) // 10])
for x in o:
    x["prueba"] = bool(x["a"] in pr if x["t"] == "red" else r.random() < 0.1)
json.dump(o, open(sal, "w"))
re = [x for x in o if x["t"] == "red"]
pe = [x for x in o if x["t"] != "red"]
print(
    len(o),
    "red %.2f" % np.mean([x["y"] for x in re]),
    "personas %.2f" % np.mean([x["y"] for x in pe]),
    "corr con la nota de ahora (relectura) %.3f"
    % np.corrcoef([x["n"] for x in re], [x["y"] for x in re])[0, 1],
)
g = {}
for x in re:
    g.setdefault((x["a"], x["c"]), []).append(x)
g = [l for l in g.values() if len(l) == 4]
print(
    "de 4: azar %.2f, relectura %.2f, mejor %.2f"
    % (
        np.mean([x["y"] for l in g for x in l]),
        np.mean([max(l, key=lambda x: x["n"])["y"] for l in g]),
        np.mean([max(x["y"] for x in l) for l in g]),
    )
)
