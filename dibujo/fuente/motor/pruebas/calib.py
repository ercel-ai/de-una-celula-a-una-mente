# Lotes de calibración para el redondeo fino: dibujos de examen con los mismos aumentos y relevos del entrenamiento
import sys, os

sys.path.insert(0, "trabajo/")
os.chdir("trabajo/")
import numpy as np, torch
from datos import Datos

V = Datos(test=True)
r = np.random.default_rng(99)
g = V.grupos(r, 6000, 6000)
a = [V.lote(next(g), r) for _ in range(12)]
torch.save(a, "motor/calib.pt")
print(len(a), sum(int(b["val"].sum()) for b in a), os.path.getsize("motor/calib.pt") / 1e6)
