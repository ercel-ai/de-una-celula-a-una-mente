# Saca 20 dibujos por clase de los apartados (nunca entrenados) y los deja listos para el motor
import sys, json, os

os.chdir(os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from datos import Datos

d = Datos(test=True)
r = np.random.default_rng(1)
ids = np.concatenate([np.nonzero(d.C == k)[0][r.permutation(1000)[:20]] for k in range(256)])
o = []
for i in ids:
    b = d.lote(np.array([i]), r, aug=False, modo="ciego")
    L = int(b["L"][0])
    xy = b["xy"][0, 1 : L + 1].numpy()
    p = (b["pen"][0, 1 : L + 1].numpy() == 1).astype(int)
    o.append(
        [
            int(b["c"][0]),
            [[round(float(a[0]), 1), round(float(a[1]), 1), int(q)] for a, q in zip(xy, p)],
        ]
    )
json.dump(o, open("examen.json", "w"))
print(len(o))
