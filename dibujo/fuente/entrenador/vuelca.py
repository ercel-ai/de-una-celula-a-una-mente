# Vuelca lotes de datos.py a un binario que entiende el entrenador.
#   python3 vuelca.py valida            -> valida.lotes: los 24 lotes de validación de entrena.py, idénticos
#   python3 vuelca.py prueba F.lotes 3  -> 3 lotes de entrenamiento (pocas clases) para comprobar.py
import sys, os, struct, numpy as np, torch

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.join(AQUI, "..")
sys.path.insert(0, RAIZ)
from datos import Datos


def escribe(f, b):
    B = len(b["c"])
    f.write(struct.pack("<i", B))
    L = b["L"]
    ob = b["obxy"].numpy()
    op = b["obp"].numpy()
    sa = b["sabe"].numpy()
    for i in range(B):
        T = int(L[i]) + 1
        assert b["val"][i].sum() == T and (op[i, :T] >= 0).all() and (op[i, T:] < 0).all()
        hh = T if not sa[i, :T].any() else int(sa[i, :T].argmax())
        assert sa[i, hh:T].all() and not sa[i, :hh].any()
        f.write(
            struct.pack("<3i", T, int(b["c"][i]), hh)
            + b["xy"][i, :T].numpy().tobytes()
            + b["ini"][i, :T].numpy().tobytes()
            + b["pen"][i, :T].numpy().astype(np.uint8).tobytes()
            + op[i, :T].astype(np.int8).tobytes()
            + np.clip(ob[i, :T], 0, 255).astype(np.uint8).tobytes()
        )


if __name__ == "__main__":
    if sys.argv[1] == "valida":
        V = Datos(test=True, raiz=os.path.join(RAIZ, "npz"))
        rv = np.random.default_rng(7)
        gv = V.grupos(rv, 6000, 6000)
        with open(f"{AQUI}/valida.lotes", "wb") as f:
            for _ in range(12):
                escribe(f, V.lote(next(gv), rv, modo="ciego"))
            rv = np.random.default_rng(8)
            for _ in range(12):
                escribe(f, V.lote(next(gv), rv, modo="dicho"))
    else:
        D = Datos(ks=list(range(3, 256, 40)), raiz=os.path.join(RAIZ, "npz"))
        r = np.random.default_rng(3)
        g = D.grupos(r, 11000)
        bs = [D.lote(next(g), r) for _ in range(int(sys.argv[3]))]
        with open(sys.argv[2], "wb") as f:
            for b in bs:
                escribe(f, b)
        torch.save(bs, sys.argv[2] + ".pt")
