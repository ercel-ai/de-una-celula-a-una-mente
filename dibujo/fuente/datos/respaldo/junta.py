import json, sys, numpy as np

sys.path.insert(0, __file__.rsplit("/", 2)[0])
from clases import *

o = sorted(r for i in range(4) for r in json.load(open(f"ex{i}.json")))
A = np.array(o, dtype=object)
n = len(o)
F = [0.15, 0.25, 0.5, 0.75, 1]
R = np.array([[r[2 + 3 * k] for k in range(5)] for r in o])
B = np.array([[r[3 + 3 * k] for k in range(5)] for r in o])
C = np.array([r[1] for r in o])
I = np.array([r[0] for r in o])
print(n)
p = I % 100 < 20
for k, f in enumerate(F):
    print(
        f,
        [round(100 * (R[:, k] < t).mean(), 2) for t in (1, 3, 10)],
        "los 5.120:",
        [round(100 * (R[p, k] < t).mean(), 1) for t in (1, 3, 10)],
    )
for k in (2, 4):
    a = np.array([(R[C == c, k] < 1).mean() for c in range(256)])
    q = np.argsort(-a)
    print([f"{ES[c]} {a[c]:.2f}" for c in q[:12]])
    for c in q[-14:]:
        b = np.bincount(B[(C == c) & (R[:, k] > 0), k], minlength=256)
        m = b.argsort()[::-1][:3]
        print("  ", ES[c], round(a[c], 2), [f"{ES[j]} {b[j]}" for j in m])
np.savez("junta.npz", R=R, B=B, C=C, I=I)
