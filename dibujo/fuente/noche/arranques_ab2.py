# Comienzos para comparar a ciegas la red de antes y la nueva: 256 comienzos de personas, de dibujos apartados del examen que ninguna ha visto, distintos de los del ensayo
import sys, json, numpy as np

sys.path[:0] = ["trabajo/mejora", "trabajo/datosweb2", "trabajo/"]
import arranques as A
from raster import examen

r = np.random.default_rng(2412240400 % 2**31)
YA = {a["n"] for a in json.load(open("arr.json"))}
X, P, O, C = examen()
o = []
for i in r.permutation(len(C)):
    a, b = O[i], O[i + 1]
    xy = X[2 * a : 2 * b].reshape(-1, 2).astype(float)
    p = (P[a:b] == 1).astype(int)
    p[0] = 1
    if not 6 < len(p) <= 100:
        continue
    if f"p{i}" in YA:
        continue
    xy = A.pone(xy, r)
    k = A.corta(xy, p, r)
    o.append(dict(n=f"p{i}", tipo="persona", c=int(C[i]), red=A.lista(xy, p)[:k]))
    if len(o) == 256:
        break
while False:
    xy, p = A.figura(r)
    o.append(dict(n=f"f{len(o)}", tipo="figura", c=-1, red=A.lista(xy, p)))
json.dump(o, open("arr2.json", "w"))
print(len(o))
