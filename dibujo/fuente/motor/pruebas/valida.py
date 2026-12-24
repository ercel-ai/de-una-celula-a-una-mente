# Lotes de validación idénticos a los de entrena.py, guardados para no releer todo cada vez
import sys, os

sys.path.insert(0, "trabajo/")
os.chdir("trabajo/")
import numpy as np, torch
from datos import Datos

if __name__ == "__main__":
    V = Datos(test=True)
    rv = np.random.default_rng(7)
    gv = V.grupos(rv, 6000, 6000)
    a = [V.lote(next(gv), rv, modo="ciego") for _ in range(12)]
    rv = np.random.default_rng(8)
    b = [V.lote(next(gv), rv, modo="dicho") for _ in range(12)]
    # 20 dibujos de examen sueltos para comparar logits
    r = np.random.default_rng(3)
    ids = [int(np.nonzero((V.C == k) & (V.L > 20) & (V.L < 90))[0][5]) for k in range(0, 256, 13)][
        :20
    ]
    ex = [V.lote(np.array([i]), r, aug=False, modo="ciego") for i in ids]
    torch.save(dict(ciego=a, dicho=b, ex=ex), "motor/pruebas/val.pt")
    print(len(ids), [int(b["c"][0]) for b in ex], sum(int(x["val"].sum()) for x in a + b))
