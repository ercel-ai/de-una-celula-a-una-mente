# Escribe dibujo-examen.js: los 512 dibujos del examen en la página, los dos primeros de cada clase del sorteo del examen grande
import base64, numpy as np

b = open("examen25600.bin", "rb").read()
i = k = 0
L = []
while i < len(b):
    c, l = b[i], b[i + 1]
    X = b[i + 2 : i + 2 + 2 * l]
    P = b[i + 2 + 2 * l : i + 2 + 3 * l]
    if k % 100 < 2:
        n = min(l, 159)
        q = bytearray(-(-n // 8))
        for j in range(n):
            if P[j] == 1:
                q[j >> 3] |= 1 << (j & 7)
        L.append(bytes([c, n]) + X[: 2 * n] + bytes(q))
    i += 2 + 3 * l
    k += 1
r = np.random.default_rng(5).permutation(len(L))
s = base64.b64encode(b"".join(L[j] for j in r)).decode()
open("../pieza/dibujo-examen.js", "w").write(
    '// 512 dibujos del examen, dos de cada cosa, que la red no ha visto. Quick, Draw! Dataset, Google, CC BY 4.0. https://github.com/googlecreativelab/quickdraw-dataset\nwindow.EXAMEN_DIBUJO="'
    + s
    + '";\n'
)
print(len(L), len(s))
