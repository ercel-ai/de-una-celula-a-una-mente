"""Compara con PyTorch las derivadas del entrenador, con todo lo que llevaba la segunda red: las marcas de
nota, la nota que se pone ella y los dibujos practicados (de esos solo cuenta lo que añadió la red). Lo que
se añadió para practicar con premio, el mérito de cada final, la temperatura y el freno, no entra aquí: se
comprueba en comprobar_premio.py.

    python3 comprobar_noche.py [lotes] [cuántos] [parte practicada] [pesos]

lotes es «examen» (los dibujos del examen guardado, sin descargar nada) o el lotes11000.pt que crea
pytorch/banco.py la primera vez: 80 lotes, y aquí se usan los que van del 5 en adelante. Lo que salió con
esos y con la segunda red (registros/segunda-red/pesos-completos.bin), que era la que había:
registros/noche/entrenamiento/comprobar-noche.txt. Sin decir pesos, los de ahora."""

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
HILOS = 4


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


def error_de_la_nota(red, estado, lote, puntuacion, fichas):
    """Lo que falla la red al decir qué nota tiene cada dibujo. estado: lo que da red.tronco."""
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
    return (cada * vale).sum() / vale.sum()


def perdida(red, lote, puntuacion, fichas):
    """La de dibujar y adivinar, y la de saber qué nota tiene."""
    dibujar, adivinar, _ = red.perdida(lote)
    estado = red.tronco(lote).float()
    return dibujar + 0.25 * adivinar, error_de_la_nota(red, estado, lote, puntuacion, fichas)


def de_pytorch(red, lote, sorteado, bits, perdida=perdida):
    red.zero_grad()
    with torch.autocast("cpu", torch.bfloat16, enabled=bits == 16):
        total, nota = perdida(red, lote, *sorteado)
    (total + 0.25 * nota).backward()
    # lo que no entra en la pérdida se queda sin derivada: es 0
    grads = {
        n: torch.zeros_like(p) if p.grad is None else p.grad for n, p in red.named_parameters()
    }
    return float(total.detach()), {n: plana(n, g.clone()) for n, g in grads.items()}


def separacion(unas, exactas):
    resta = sum((unas[n] - exactas[n]).double().pow(2).sum() for n in exactas)
    return float((resta / sum(g.double().pow(2).sum() for g in exactas.values())) ** 0.5)


def trae_lotes(cuales, cuantos, azar):
    """Del examen guardado o, si no, de un fichero con lotes hechos."""
    if cuales != "examen":
        return torch.load(cuales, weights_only=False)[5 : 5 + cuantos]
    banco = dibujos_del_examen()
    grupos = banco.grupos(azar, FICHAS_POR_LOTE)
    return [banco.lote(next(grupos), azar) for _ in range(cuantos)]


def trae_red(pesos):
    red = Red(ANCHO, CAPAS)
    guardados = lee(pesos)["ema"]
    red.load_state_dict({k: guardados[k].reshape(v.shape) for k, v in red.state_dict().items()})
    return red


def pasa_el_entrenador(crudos, pesos, carpeta):
    """Compila el entrenador y le da los lotes. Devuelve lo que escribe; las derivadas las deja en la carpeta."""
    programa = f"{carpeta}/entrenador"
    subprocess.run([f"{AQUI}/compila.sh", programa, str(ANCHO), str(CAPAS)], check=True)
    with open(f"{carpeta}/lotes", "wb") as f:
        f.write(b"".join(crudos))
    orden = [programa, "--de", pesos, "--prueba", f"{carpeta}/lotes", "--vuelca", f"{carpeta}/s"]
    orden += ["--lr", "1e-9", "--hilos", str(HILOS)]
    return subprocess.run(orden, capture_output=True, text=True, check=True).stdout


def del_entrenador(red, carpeta, k):
    """Las derivadas que dejó con el lote k, con las formas de la red."""
    crudas = lee(f"{carpeta}/s{k}.grad")["ema"]
    return {n: plana(n, crudas[n].reshape(p.shape)) for n, p in red.named_parameters()}


def main():
    cuales = sys.argv[1] if len(sys.argv) > 1 else "examen"
    cuantos = int(sys.argv[2]) if len(sys.argv) > 2 else 4
    parte = float(sys.argv[3]) if len(sys.argv) > 3 else 0.3
    pesos = sys.argv[4] if len(sys.argv) > 4 else PESOS
    torch.set_num_threads(HILOS)
    azar = np.random.default_rng(0)
    lotes = trae_lotes(cuales, cuantos, azar)
    red = trae_red(pesos)
    crudos, sorteado = zip(*(marca(lote, azar, parte) for lote in lotes))
    peor = 1
    with tempfile.TemporaryDirectory() as carpeta:
        sale = pasa_el_entrenador(crudos, pesos, carpeta)
        errores = [
            float(linea.split()[3]) for linea in sale.splitlines() if linea.startswith("prueba")
        ]
        assert len(errores) == len(lotes), sale
        for k, (lote, (puntuacion, fichas, practicados)) in enumerate(zip(lotes, sorteado)):
            _, de16 = de_pytorch(
                red, lote, (puntuacion, fichas), 16
            )  # con 16 bits, como el nuestro
            error, de32 = de_pytorch(red, lote, (puntuacion, fichas), 32)
            nuestras = del_entrenador(red, carpeta, k)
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
