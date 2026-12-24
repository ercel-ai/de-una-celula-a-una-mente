# De .pt (entrena.py) al binario de pesos del entrenador:  python3 de_pt.py v1.pt v1.bin
import torch, sys, struct, numpy as np


def escribe(ruta, ema, vistos=0, fichas=0, seg=0, pasos=0):
    with open(ruta, "wb") as f:
        f.write(b"DIBP" + struct.pack("<4di", vistos, fichas, seg, pasos, len(ema)))
        for k, v in ema.items():
            v = v.detach().float().numpy()
            s = v.reshape(1, -1) if v.ndim < 2 else v
            f.write(
                struct.pack("<3i", len(k), *s.shape)
                + k.encode()
                + np.ascontiguousarray(s).tobytes()
            )


if __name__ == "__main__":
    d = torch.load(sys.argv[1], map_location="cpu", weights_only=True)
    assert d["cfg"] == dict(d=192, nl=6, nh=6, mlp=576), d["cfg"]
    escribe(sys.argv[2], d["ema"], d.get("vistos", 0), d.get("fichas", 0), d.get("seg", 0))
    print(sys.argv[2], len(d["ema"]), "tensores")
