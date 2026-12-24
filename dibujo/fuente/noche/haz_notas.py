# De la nota del maestro a lo que lee el entrenador: por clase, el 25 % mejor es "bueno" (1), el 35 % siguiente "regular" (2) y el resto "flojo" (3); y la nota normalizada en un byte
import numpy as np, sys, struct

R = "trabajo/"
s = np.fromfile(R + "mejora/notas20M.f32", np.float32)
b = open(R + "cpp/tren.bin", "rb")
assert b.read(4) == b"DIB1"
nc = int(np.frombuffer(b.read(4), np.int32)[0])
n, m = np.frombuffer(b.read(16), np.int64)
ini = np.frombuffer(b.read(8 * (nc + 1)), np.int64)
assert len(s) == n == ini[-1], (len(s), n, ini[-1])
no = np.zeros(n, np.uint8)
mal = ~np.isfinite(s)
print("sin nota", mal.sum())
s[mal] = 0
me, de = float(s.mean()), float(s.std())
print("media %.3f desviación %.3f" % (me, de))
med = []
for k in range(nc):
    x = s[ini[k] : ini[k + 1]]
    a, c = np.quantile(x, [0.40, 0.75])
    no[ini[k] : ini[k + 1]] = np.where(x >= c, 1, np.where(x >= a, 2, 3))
    med.append((x.mean(), a, c))
med = np.array(med)
print(
    "nota media por clase: mín %.2f máx %.2f" % (med[:, 0].min(), med[:, 0].max()),
    "| corte de bueno: mín %.2f mediana %.2f máx %.2f"
    % (med[:, 2].min(), np.median(med[:, 2]), med[:, 2].max()),
)
pu = 1 + np.clip((((s - 1.4) / 0.7 + 2.5) * 254 / 5).round(), 0, 253).astype(np.uint8)
no.tofile(R + "mejora/notas.u8")
pu.tofile(R + "mejora/puntos.u8")
np.save(R + "mejora/por_clase.npy", med)
print(np.bincount(no), pu.min(), pu.max(), pu.mean())
