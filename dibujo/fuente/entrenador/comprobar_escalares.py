"""Las derivadas de los seis números que ajustan la atención (uno por capa), comparadas con PyTorch.

En la primera comprobación una de ellas salió con un 59 % de error y no sabíamos por qué. Cada una es la suma de
lo que empuja cada dibujo del lote, unos hacia arriba y otros hacia abajo. Cuando casi se anulan, el total queda
diminuto y el redondeo de 16 bits, el mismo de siempre, parece enorme a su lado. Este programa lo mide: para cada
lote guarda la derivada exacta (PyTorch, 32 bits), la nuestra, la de PyTorch con 16 bits y cuánto empuja cada dibujo.

    python3 comprobar_escalares.py primera 30 salida.json     # la primera red, 192 de ancho
    python3 comprobar_escalares.py segunda 30 salida.json     # la segunda, 256
    python3 comprobar_escalares.py ahora 30 salida.json       # la de la página, 256

Lo que salió con las dos primeras: registros/entrenamiento/escalares-primera.json y escalares-segunda.json.

Guarda lo medido después de cada lote. Si se corta, la misma orden sigue por donde iba.

Los dibujos son los del examen guardado, así que no hay que descargar nada. Sin AMX usa sin_amx.h, que imita
esas instrucciones: tarda más y hace las mismas cuentas."""

import io
import json
import os
import struct
import subprocess
import sys
import tempfile

import numpy as np
import torch

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [AQUI, os.path.join(AQUI, "..", "datos")]
import red2
from a_pt import lee
from datos import Datos
from vuelca import escribe

DIBUJO = os.path.join(AQUI, "..", "..")
REDES = {
    "primera": (192, os.path.join(DIBUJO, "registros", "primera-red", "pesos-completos.bin")),
    "segunda": (256, os.path.join(DIBUJO, "registros", "segunda-red", "pesos-completos.bin")),
    "ahora": (256, os.path.join(DIBUJO, "fuente", "pesos-completos.bin")),
}
CAPAS = 6
FICHAS_POR_LOTE = 11000


def dibujos_del_examen():
    """Los 25.600 dibujos guardados, como si fueran los de entrenar."""
    b = np.fromfile(
        os.path.join(DIBUJO, "registros", "examen", "25600", "examen25600.bin"), np.uint8
    )
    puntos, plumas, largos, clases = [], [], [], []
    i = 0
    while i < len(b):
        clase, n = int(b[i]), int(b[i + 1])
        puntos.append(b[i + 2 : i + 2 + 2 * n].reshape(-1, 2))
        plumas.append(b[i + 2 + 2 * n : i + 2 + 3 * n])
        largos.append(n)
        clases.append(clase)
        i += 2 + 3 * n
    d = Datos.__new__(Datos)
    d.X, d.P = np.concatenate(puntos), np.concatenate(plumas)
    d.L, d.C = np.array(largos, np.int64), np.array(clases, np.int16)
    d.O = np.concatenate([[0], np.cumsum(d.L)])[:-1]
    d.n = len(largos)
    d.ok = np.arange(d.n)
    return d


def pon_notas(lote, azar):
    """Sortea la marca de nota que se le pide a cada dibujo y la nota que tiene, como al entrenar la segunda red."""
    n = len(lote["c"])
    marca, nota = azar.integers(0, 4, n), azar.integers(0, 256, n)
    lote["q"], lote["nota"] = torch.from_numpy(marca), torch.from_numpy(nota)
    f = io.BytesIO()
    escribe(f, lote)
    crudo = bytearray(f.getvalue())
    sitio = 4
    for i in range(n):  # el entrenador espera las dos dentro del tercer entero de cada dibujo
        fichas, _, desde = struct.unpack_from("<3i", crudo, sitio)
        struct.pack_into("<i", crudo, sitio + 8, desde | int(marca[i]) << 16 | int(nota[i]) << 18)
        sitio += 12 + 20 * fichas
    return bytes(crudo)


def perdida(red, lote):
    """Lo que el entrenador hace bajar: dibujar, adivinar y, desde la segunda red, saber qué nota tiene."""
    dibujar, adivinar, _ = red.perdida(lote)
    total = dibujar + 0.25 * adivinar
    if "nota" not in lote:
        return total
    dice = red.hq(red.tronco(lote))[..., 0].float()
    cuentan = lote["sabe"] & lote["val"]
    fichas = cuentan.sum(1)
    con_nota = (lote["nota"] > 0) & (fichas > 0)
    nota = (lote["nota"] - 1) * (5 / 254) - 2.5
    error = (dice - nota[:, None]) ** 2 * cuentan
    ultima = torch.from_numpy(np.asarray(lote["L"])).long()
    cada = 0.5 * error.sum(1) / fichas.clamp(min=1) + 0.5 * error[torch.arange(len(ultima)), ultima]
    return total + 0.25 * (cada * con_nota).sum() / con_nota.sum()


def compila(ancho, carpeta):
    amx = "amx_bf16" in open("/proc/cpuinfo").read()
    maquina = ["-march=sapphirerapids"] if amx else ["-march=cascadelake", "-include", "sin_amx.h"]
    programa = os.path.join(carpeta, "entrenador")
    orden = ["g++", "-std=c++17", "-O3", *maquina, "-ffast-math", "-fno-finite-math-only", "-w"]
    orden += [f"-DANCHO={ancho}", f"-DCAPAS={CAPAS}", "entrenador.cpp", "-o", programa, "-lpthread"]
    subprocess.run(orden, cwd=AQUI, check=True)
    return programa


def main():
    cual, cuantos, salida = sys.argv[1], int(sys.argv[2]), sys.argv[3]
    ancho, pesos = REDES[cual]
    torch.set_num_threads(max(1, (os.cpu_count() or 2) - 1))
    azar = np.random.default_rng(3)
    banco = dibujos_del_examen()
    grupos = banco.grupos(azar, FICHAS_POR_LOTE)
    red = red2.Red(ancho, CAPAS)
    nombres = dict(red.named_parameters())
    guardados = lee(pesos)[0]
    red.load_state_dict(
        {k: guardados[k].reshape(v.shape) for k, v in nombres.items() if k in guardados},
        strict=False,
    )
    escalares = [f"bl.{capa}.t" for capa in range(CAPAS)]
    filas = []
    if os.path.exists(salida):
        with open(salida, encoding="utf8") as f:
            filas = json.load(f)["filas"]
    with tempfile.TemporaryDirectory() as carpeta:
        programa = compila(ancho, carpeta)
        for n in range(cuantos):
            lote = banco.lote(next(grupos), azar)
            if cual != "primera":
                crudo = pon_notas(lote, azar)
            else:
                f = io.BytesIO()
                escribe(f, lote)
                crudo = f.getvalue()
            if n < len(filas) // CAPAS:
                continue  # ya medido: solo hacía falta gastar el mismo azar
            with open(f"{carpeta}/lote", "wb") as f:
                f.write(crudo)
            orden = [
                programa,
                "--prueba",
                f"{carpeta}/lote",
                "--de",
                pesos,
                "--vuelca",
                f"{carpeta}/s",
                "--lr",
                "1e-9",
            ]
            subprocess.run(orden, check=True, capture_output=True)
            nuestra = lee(f"{carpeta}/s0.grad")[0]

            # Cada dibujo con su propia copia del escalar: así la derivada sale ya separada por dibujos
            enteros = [bloque._parameters.pop("t") for bloque in red.bl]
            copias = [
                t.detach().expand(len(lote["c"])).reshape(-1, 1, 1, 1).clone().requires_grad_()
                for t in enteros
            ]
            por_dibujo = {}
            for bits in (16, 32):
                for bloque, t in zip(red.bl, copias):
                    t.grad = None
                    bloque.t = t
                with torch.autocast("cpu", torch.bfloat16, enabled=bits == 16):
                    perdida(red, lote).backward()
                por_dibujo[bits] = [t.grad.double().flatten().numpy().copy() for t in copias]
            for bloque, t in zip(red.bl, enteros):
                del bloque.t
                bloque._parameters["t"] = t

            for capa, nombre in enumerate(escalares):
                filas.append(
                    dict(
                        lote=n,
                        capa=capa,
                        dibujos=len(lote["c"]),
                        exacta=float(por_dibujo[32][capa].sum()),
                        nuestra=float(nuestra[nombre]),
                        torch16=float(por_dibujo[16][capa].sum()),
                        empujan=float(np.abs(por_dibujo[32][capa]).sum()),
                    )
                )
            medido = dict(red=cual, ancho=ancho, fichas_por_lote=FICHAS_POR_LOTE, filas=filas)
            with open(salida + ".tmp", "w", encoding="utf8") as f:
                json.dump(medido, f, indent=1)
                f.write("\n")
            os.replace(salida + ".tmp", salida)
            peor = max(
                filas[-CAPAS:], key=lambda f: abs(f["nuestra"] - f["exacta"]) / abs(f["exacta"])
            )
            print(
                f"lote {n}: peor error relativo {abs(peor['nuestra'] - peor['exacta']) / abs(peor['exacta']):.1%}"
                f" (capa {peor['capa']}), y sobre lo que empujan los dibujos"
                f" {abs(peor['nuestra'] - peor['exacta']) / peor['empujan']:.2%}",
                flush=True,
            )


if __name__ == "__main__":
    main()
