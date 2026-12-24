# Pasa los 80 lotes de banco.py al formato del entrenador en C++, tres veces seguidas: python3 lotes.py (antes, una pasada de banco.py, que los crea)
import sys, torch

sys.path[:0] = ["trabajo/", "trabajo/cpp"]
from vuelca import escribe

bs = torch.load("lotes11000.pt", weights_only=False)
with open("lotes240.lotes", "wb") as f:
    for _ in range(3):
        for b in bs:
            escribe(f, b)
print(len(bs), "lotes,", sum(len(b["L"]) for b in bs), "dibujos")
