"""Compara con PyTorch las derivadas del entrenador, con todo lo que lleva la red de ahora: las marcas de
nota, la nota que se pone ella y los dibujos practicados (de esos solo cuenta lo que añadió la red).

    python3 comprobar_noche.py [lotes] [cuántos] [parte practicada]

lotes es «examen» (los dibujos del examen guardado, sin descargar nada) o el lotes11000.pt que crea
pytorch/banco.py la primera vez: 80 lotes, y aquí se usan los que van del 5 en adelante. Lo que salió con
esos: registros/noche/entrenamiento/comprobar-noche.txt."""

import io
import os
import struct
import subprocess
import sys
import tempfile

import numpy as np
import torch

AQUI = os.path.dirname(os.path.abspath(__file__))
sys.path[:0] = [os.path.join(AQUI, x) for x in ("", "../datos", "../motor")]
from comprobar_escalares import FICHAS_POR_LOTE, dibujos_del_examen
from exporta import lee
from red2 import Red
from vuelca import escribe

ANCHO, CAPAS = 256, 6
PESOS = os.path.join(AQUI, "..", "pesos-completos.bin")


def coseno(a, b):
    return float(a.double() @ b.double() / (a.double().norm() * b.double().norm() + 1e-300))


def plana(nombre, a):
    """La primera fila de eq.weight es la de «sin nota»: el entrenador no la guarda."""
    return (a[1:] if nombre == "eq.weight" else a).float().flatten()


def marca(lote, azar, parte):
    """Sortea la marca, la nota y cuáles son practicados. Devuelve el lote como lo lee el entrenador, y lo sorteado."""
    n = len(lote["c"])
    notas = azar.integers(0, 4, n)
    puntuacion = azar.integers(0, 256, n)
    practicado = azar.random(n) < parte
    fichas = lote["L"] + 1
    desde = [0] * n
    for i in range(n):
        if practicado[i] and fichas[i] > 2:
            desde[i] = int(azar.integers(1, fichas[i]))
            notas[i] = 1
            lote["sabe"][i] = False
            lote["sabe"][i, desde[i] : fichas[i]] = True
        else:
            practicado[i] = False
    f = io.BytesIO()
    escribe(f, lote)
    crudo = bytearray(f.getvalue())
    sitio = 4
    for i in range(n):  # todo eso va dentro del tercer entero de cada dibujo
        t, _, sabe_desde = struct.unpack_from("<3i", crudo, sitio)
        junto = (
            sabe_desde | int(notas[i]) << 16 | int(puntuacion[i]) << 18 | int(practicado[i]) << 26
        )
        struct.pack_into("<i", crudo, sitio + 8, junto)
        sitio += 12 + 20 * t
    lote["q"] = torch.from_numpy(notas)
    lote["m"] = lote["sabe"] & lote["val"]
    for i in range(n):
        lote["obp"][i, : desde[i]] = -1
        lote["val"][i, : desde[i]] = False
    return bytes(crudo), (
        torch.from_numpy(puntuacion),
        torch.from_numpy(fichas),
        int(practicado.sum()),
    )


def perdida(red, lote, puntuacion, fichas):
    """La de dibujar y adivinar, y la de saber qué nota tiene."""
    dibujar, adivinar, _ = red.perdida(lote)
    estado = red.tronco(lote).float()
    dice = red.hq(estado)[..., 0].float()
    mira = lote["m"]
    cuantas = mira.sum(1)
    vale = (puntuacion > 0) & (cuantas > 0)
    objetivo = (puntuacion - 1) * (5 / 254) - 2.5
    error = (dice - objetivo[:, None]) ** 2 * mira
    cada = (
        0.5 * error.sum(1) / cuantas.clamp(min=1)
        + 0.5 * error[torch.arange(len(fichas)), fichas - 1]
    )
    return dibujar + 0.25 * adivinar, (cada * vale).sum() / vale.sum()


def de_pytorch(red, lote, sorteado, bits):
    red.zero_grad()
    with torch.autocast("cpu", torch.bfloat16, enabled=bits == 16):
        total, nota = perdida(red, lote, *sorteado)
    (total + 0.25 * nota).backward()
    return float(total.detach()), {n: plana(n, p.grad.clone()) for n, p in red.named_parameters()}


def separacion(unas, exactas):
    resta = sum((unas[n] - exactas[n]).double().pow(2).sum() for n in exactas)
    return float((resta / sum(g.double().pow(2).sum() for g in exactas.values())) ** 0.5)


def main():
    cuales = sys.argv[1] if len(sys.argv) > 1 else "examen"
    cuantos = int(sys.argv[2]) if len(sys.argv) > 2 else 4
    parte = float(sys.argv[3]) if len(sys.argv) > 3 else 0.3
    torch.set_num_threads(4)
    azar = np.random.default_rng(0)
    if cuales == "examen":
        banco = dibujos_del_examen()
        grupos = banco.grupos(azar, FICHAS_POR_LOTE)
        lotes = [banco.lote(next(grupos), azar) for _ in range(cuantos)]
    else:
        lotes = torch.load(cuales, weights_only=False)[5 : 5 + cuantos]
    red = Red(ANCHO, CAPAS)
    guardados = lee(PESOS)["ema"]
    red.load_state_dict({k: guardados[k].reshape(v.shape) for k, v in red.state_dict().items()})
    crudos, sorteado = zip(*(marca(lote, azar, parte) for lote in lotes))
    peor = 1
    with tempfile.TemporaryDirectory() as carpeta:
        programa = f"{carpeta}/entrenador"
        subprocess.run([f"{AQUI}/compila.sh", programa, str(ANCHO), str(CAPAS)], check=True)
        with open(f"{carpeta}/lotes", "wb") as f:
            f.write(b"".join(crudos))
        orden = [
            programa,
            "--de",
            PESOS,
            "--prueba",
            f"{carpeta}/lotes",
            "--vuelca",
            f"{carpeta}/s",
            "--lr",
            "1e-9",
        ]
        sale = subprocess.run(orden, capture_output=True, text=True, check=True).stdout
        errores = [
            float(linea.split()[3]) for linea in sale.splitlines() if linea.startswith("prueba")
        ]
        assert len(errores) == len(lotes), sale
        for k, (lote, (puntuacion, fichas, practicados)) in enumerate(zip(lotes, sorteado)):
            _, de16 = de_pytorch(
                red, lote, (puntuacion, fichas), 16
            )  # con 16 bits, como el nuestro
            error, de32 = de_pytorch(red, lote, (puntuacion, fichas), 32)
            crudas = lee(f"{carpeta}/s{k}.grad")["ema"]
            nuestras = {n: plana(n, crudas[n].reshape(p.shape)) for n, p in red.named_parameters()}
            peores = [
                min((coseno(g[n], de32[n]), n) for n in de32 if de32[n].numel() > 1)
                for g in (nuestras, de16)
            ]
            peor = min(peor, peores[0][0])
            de_la_nota = ", ".join(
                f"{n} {coseno(nuestras[n], de32[n]):.6f}" for n in ("eq.weight", "hq.weight")
            )
            print(
                f"lote {k}: {len(fichas)} dibujos, {practicados} practicados"
                f" | error: PyTorch {error:.6f}, el nuestro {errores[k]:.6f}, se separan {abs(errores[k] - error) / error:.1e}"
                f" | derivadas, diferencia con PyTorch de 32 bits: el nuestro {separacion(nuestras, de32):.1e},"
                f" PyTorch de 16 bits {separacion(de16, de32):.1e}"
                f" | peor matriz: el nuestro {peores[0][1]} {peores[0][0]:.4f}, PyTorch de 16 bits {peores[1][1]} {peores[1][0]:.4f}"
                f" | lo de la nota: {de_la_nota}",
                flush=True,
            )
    print(f"peor coseno del nuestro: {peor:.4f}")


if __name__ == "__main__":
    main()
