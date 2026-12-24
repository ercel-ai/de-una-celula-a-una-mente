"""El juez de fotos: una red de píxeles que dice qué cosa es un dibujo acabado.

    python3 juez.py [minutos=8] [dibujos por clase=8000]

Se entrena aparte. No comparte con la que dibuja ni los pesos, ni el tipo de red, ni la forma de ver
el dibujo: aquella lee puntos en orden; esta solo ve una foto de 28x28 del dibujo acabado.
Lee los npz de prep.py y el examen (raster.py) y deja juez.pt donde se lance. juez_np.py hace lo
mismo que ella sin PyTorch, con esos pesos guardados en registros/juez/juez.npz.
"""

import sys
import time
from multiprocessing import Pool

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

from raster import *

MINUTOS = float(sys.argv[1]) if len(sys.argv) > 1 else 8
POR_CLASE = int(sys.argv[2]) if len(sys.argv) > 2 else 8000
APARTADOS = 1000  # los últimos de cada clase no se entrenan
LOTE = 512
RITMO = 3e-3


class Juez(nn.Module):
    """t: siete convoluciones. d: apaga números al azar al entrenar. o: la salida, 256 clases."""

    def __init__(self):
        super().__init__()

        def capa(entran, salen, paso=1):
            return nn.Sequential(
                nn.Conv2d(entran, salen, 3, paso, 1, bias=False),
                nn.BatchNorm2d(salen),
                nn.ReLU(),
            )

        self.t = nn.Sequential(
            capa(1, 32),
            capa(32, 64, 2),
            capa(64, 64),
            capa(64, 128, 2),
            capa(128, 128),
            capa(128, 192, 2),
            capa(192, 192),
        )
        self.d = nn.Dropout(0.1)
        self.o = nn.Linear(192 * 16, 256)

    def forward(self, x):
        return self.o(self.d(self.t(x).flatten(1)))


def lee(a):
    """De fotos de 0 a 255 a lo que entra en la red."""
    return (torch.from_numpy(a).float().view(-1, 1, 28, 28) / 255 - 0.15) / 0.3


def prob(m, a):
    """La probabilidad que da el juez m a cada clase, por foto. a: las fotos de raster.py."""
    m.eval()
    probabilidades = []
    with torch.no_grad(), torch.autocast("cpu", torch.bfloat16):
        for i in range(0, len(a), 2048):
            fotos = lee(a[i : i + 2048]).to(memory_format=torch.channels_last)
            probabilidades.append(m(fotos).float().softmax(-1))
    return torch.cat(probabilidades).numpy()


def abre_juez():
    """El juez entrenado, de juez.pt, donde se lance."""
    m = Juez().to(memory_format=torch.channels_last)
    m.load_state_dict(torch.load("juez.pt"))
    return m


def fotos_de_aprender(k):
    """Las de unos cuantos dibujos de la clase k, sacados al azar."""
    X, P, O = clase(k)
    cuantos = len(O) - 1 - APARTADOS
    ids = np.random.default_rng(1000 + k).choice(cuantos, min(POR_CLASE, cuantos), replace=False)
    return pinta(X, P, O, ids)


def entrena(m, fotos, clases):
    """Hasta que se acaba el tiempo. Devuelve cuántos pasos ha dado."""
    optimizador = torch.optim.AdamW(m.parameters(), lr=RITMO, weight_decay=0.02)
    azar = np.random.default_rng(0)
    principio = time.time()
    dicho = 0  # cuándo se imprimió por última vez
    pasos = 0
    media = 0  # de la pérdida, móvil
    while (hecho := (time.time() - principio) / (MINUTOS * 60)) < 1:
        for grupo in optimizador.param_groups:
            grupo["lr"] = RITMO * min(1, (pasos + 1) / 200) * (1 - hecho) + 1e-5
        cuales = azar.integers(0, len(clases), LOTE)
        x = lee(fotos[cuales]).to(memory_format=torch.channels_last)
        if pasos % 2:
            x = x.flip(3)  # en espejo
        m.train()
        with torch.autocast("cpu", torch.bfloat16):
            buenas = torch.from_numpy(clases[cuales]).long()
            perdida = F.cross_entropy(m(x), buenas, label_smoothing=0.05)
        optimizador.zero_grad()
        perdida.backward()
        optimizador.step()
        pasos += 1
        media = perdida.item() * 0.02 + media * 0.98 if pasos > 1 else perdida.item()
        if time.time() - dicho > 30:
            dicho = time.time()
            minutos = (dicho - principio) / 60
            print(
                "%.1f min paso %d vistos %d pérdida %.3f" % (minutos, pasos, pasos * LOTE, media),
                flush=True,
            )
    return pasos


def main():
    torch.manual_seed(0)
    principio = time.time()
    with Pool(4) as procesos:
        por_clase = procesos.map(fotos_de_aprender, range(256), chunksize=4)
    clases = np.concatenate([np.full(len(suyas), k) for k, suyas in enumerate(por_clase)])
    fotos = np.concatenate(por_clase)
    print("fotos", fotos.shape, "%.0f s" % (time.time() - principio), flush=True)
    X, P, O, buenas = examen()
    fotos_del_examen = pinta(X, P, O, np.arange(len(buenas)))
    torch.set_num_threads(4)
    m = Juez().to(memory_format=torch.channels_last)
    print("números", sum(p.numel() for p in m.parameters()), flush=True)
    pasos = entrena(m, fotos, clases)
    probabilidades = prob(m, fotos_del_examen)
    primeras = np.argsort(-probabilidades, 1)[:, :3]
    print(
        "FIN: con 25.600 dibujos de personas que tampoco ha visto acierta %.4f, entre tres %.4f"
        % (
            (probabilidades.argmax(1) == buenas).mean(),
            (primeras == buenas[:, None]).any(1).mean(),
        ),
        pasos * LOTE,
    )
    torch.save(m.state_dict(), "juez.pt")


if __name__ == "__main__":
    main()
