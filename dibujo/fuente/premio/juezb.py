"""El segundo juez de fotos: solo da premios mientras se practica.

    python3 juezb.py 22 3       minutos e hilos; deja juezb.pt donde se lance

El que examina es otro (fuente/datos/respaldo/juez.py), y ni premia ni elige nada. Este aprende a lo
mismo, a decir qué cosa es un dibujo acabado viendo solo su foto de 28x28, pero con otra forma de
red, otro sorteo de dibujos de aprender (nunca los del examen) y trazos de tres grosores.
Al acabar se mide con los 25.600 dibujos del examen, que tampoco ha visto.
"""

import sys
import time
from multiprocessing import Pool

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

import comun  # deja a mano raster.py
from raster import clase, examen, pinta

POR_CLASE = 9000
APARTADOS = 1000  # los últimos de cada clase no se entrenan
GROSORES = (0.45, 0.7, 1.0)  # medio ancho del trazo, en puntos de la foto: un tercio con cada uno
LOTE = 384
RITMO = 3e-3
PASOS_ENTRE_COPIAS = 4000

# En las dos redes, las letras sueltas son los nombres con los que se guardan los pesos


class Bloque(nn.Module):
    """Dos convoluciones (a y c, con sus normas, b y d) y un atajo que se las salta (e)."""

    def __init__(self, entran, salen, paso):
        super().__init__()
        self.a = nn.Conv2d(entran, salen, 3, paso, 1, bias=False)
        self.b = nn.BatchNorm2d(salen)
        self.c = nn.Conv2d(salen, salen, 3, 1, 1, bias=False)
        self.d = nn.BatchNorm2d(salen)
        if entran == salen and paso == 1:
            self.e = nn.Identity()
        else:
            self.e = nn.Sequential(
                nn.AvgPool2d(paso, ceil_mode=True) if paso > 1 else nn.Identity(),
                nn.Conv2d(entran, salen, 1, bias=False),
                nn.BatchNorm2d(salen),
            )

    def forward(self, x):
        medio = F.silu(self.b(self.a(x)))
        return F.silu(self.e(x) + self.d(self.c(medio)))


class JuezB(nn.Module):
    """t: el tronco. o: la salida, 256 clases, desde la media y el máximo de cada canal."""

    def __init__(self):
        super().__init__()
        self.t = nn.Sequential(
            nn.Conv2d(1, 48, 5, 2, 2, bias=False),
            nn.BatchNorm2d(48),
            nn.SiLU(),
            Bloque(48, 64, 1),
            Bloque(64, 128, 2),
            Bloque(128, 256, 2),
        )
        self.o = nn.Sequential(nn.Dropout(0.15), nn.Linear(512, 256))

    def rasgos(self, x):
        """Lo que ha visto en la foto, 512 números: de ahí sale lo que dice que es."""
        canales = self.t(x)
        return torch.cat([canales.mean((2, 3)), canales.amax((2, 3))], 1)

    def forward(self, x):
        return self.o(self.rasgos(x))


def nuevo_juez():
    return JuezB().to(memory_format=torch.channels_last)


def abre_juez(fichero="juezb.pt"):
    """El juez entrenado."""
    juez = nuevo_juez()
    juez.load_state_dict(torch.load(fichero))
    return juez.eval()


def en_red(fotos):
    """De fotos de 0 a 255 a lo que entra en la red."""
    numeros = (torch.from_numpy(fotos).float().view(-1, 1, 28, 28) / 255 - 0.15) / 0.3
    return numeros.to(memory_format=torch.channels_last)


def probabilidades(juez, fotos, por_tanda=1024):
    """La que da el juez a cada clase, por foto. fotos: las de raster.py."""
    juez.eval()
    salen = []
    with torch.no_grad(), torch.autocast("cpu", torch.bfloat16):
        for i in range(0, len(fotos), por_tanda):
            salen.append(juez(en_red(fotos[i : i + por_tanda])).float().softmax(-1))
    return torch.cat(salen).numpy()


def probabilidades_y_rasgos(juez, fotos, por_tanda=1024):
    """Lo mismo y, además, los rasgos de cada foto, de una sola pasada."""
    juez.eval()
    probs, rasgos = [], []
    with torch.no_grad(), torch.autocast("cpu", torch.bfloat16):
        for i in range(0, len(fotos), por_tanda):
            suyos = juez.rasgos(en_red(fotos[i : i + por_tanda]))
            probs.append(juez.o(suyos).float().softmax(-1))
            rasgos.append(suyos.float())
    return torch.cat(probs).numpy(), torch.cat(rasgos)


# ---------- entrenar ----------


def fotos_de_aprender(k):
    """Las de unos cuantos dibujos de la clase k, sacados al azar."""
    X, P, O = clase(k)
    cuantos = len(O) - 1 - APARTADOS
    azar = np.random.default_rng(77000 + k)
    elegidos = azar.choice(cuantos, min(POR_CLASE, cuantos), replace=False)
    por_grosor = np.array_split(elegidos, len(GROSORES))
    fotos = [pinta(X, P, O, ids, 1.0, grosor) for ids, grosor in zip(por_grosor, GROSORES)]
    return np.concatenate(fotos)


def entrena(juez, fotos, clases, minutos):
    """Hasta que se acaba el tiempo. Devuelve cuántos pasos ha dado."""
    optimizador = torch.optim.AdamW(juez.parameters(), lr=RITMO, weight_decay=0.03)
    azar = np.random.default_rng(9)
    principio = time.time()
    dicho = 0  # cuándo se imprimió por última vez
    pasos = 0
    media = 0  # de la pérdida, móvil
    while (hecho := (time.time() - principio) / (minutos * 60)) < 1:
        for grupo in optimizador.param_groups:
            grupo["lr"] = RITMO * min(1, (pasos + 1) / 200) * (1 - hecho) + 1e-5
        cuales = azar.integers(0, len(clases), LOTE)
        x = en_red(fotos[cuales])
        if pasos % 2:
            x = x.flip(3)  # en espejo
        juez.train()
        with torch.autocast("cpu", torch.bfloat16):
            buenas = torch.from_numpy(clases[cuales]).long()
            perdida = F.cross_entropy(juez(x), buenas, label_smoothing=0.03)
        optimizador.zero_grad()
        perdida.backward()
        optimizador.step()
        pasos += 1
        media = perdida.item() * 0.02 + media * 0.98 if pasos > 1 else perdida.item()
        if time.time() - dicho > 60:
            dicho = time.time()
            print(
                "%.1f min paso %d vistos %d pérdida %.3f"
                % ((dicho - principio) / 60, pasos, pasos * LOTE, media),
                flush=True,
            )
        if pasos % PASOS_ENTRE_COPIAS == 0:
            torch.save(juez.state_dict(), "juezb.pt")
    return pasos


def aciertos(probs, buenas):
    """Qué parte acierta a la primera y qué parte está entre sus tres primeras."""
    primeras = np.argsort(-probs, 1)[:, :3]
    return (probs.argmax(1) == buenas).mean(), (primeras == buenas[:, None]).any(1).mean()


def main():
    minutos, hilos = float(sys.argv[1]), int(sys.argv[2])
    torch.manual_seed(5)
    principio = time.time()
    with Pool(4) as procesos:
        por_clase = procesos.map(fotos_de_aprender, range(256), chunksize=4)
    clases = np.concatenate([np.full(len(suyas), k) for k, suyas in enumerate(por_clase)])
    fotos = np.concatenate(por_clase)
    print("fotos", fotos.shape, "%.0f s" % (time.time() - principio), flush=True)
    X, P, O, buenas = examen()
    fotos_del_examen = pinta(X, P, O, np.arange(len(buenas)))
    torch.set_num_threads(hilos)

    juez = nuevo_juez()
    print("números", sum(p.numel() for p in juez.parameters()), flush=True)
    pasos = entrena(juez, fotos, clases, minutos)

    principio = time.time()
    una, tres = aciertos(probabilidades(juez, fotos_del_examen), buenas)
    por_segundo = len(buenas) / (time.time() - principio)
    print(
        "FIN: acierta %.4f, entre tres %.4f" % (una, tres),
        pasos * LOTE,
        "mira %.0f fotos por segundo" % por_segundo,
    )
    torch.save(juez.state_dict(), "juezb.pt")


if __name__ == "__main__":
    main()
