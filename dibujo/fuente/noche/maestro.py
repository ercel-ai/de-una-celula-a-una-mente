"""El maestro: la red que pone nota a los dibujos.

Parte de la red que dibuja, le pone encima una cabeza pequeña y aprende de las valoraciones de los
revisores a distinguir un buen dibujo de uno malo. La nota va, como la que ponen ellos, de 0 a 3.

    python3 maestro.py --de primera.bin --lab lab1.json --ep 5 --sal m1

Lee la red de la que parte (--de), las valoraciones (--lab, de junta_notas.py) y, para medirse,
los 384 dibujos que valoró el jurado, en jueces/, donde se lance: con esos no entrena.
Deja <sal>.pt: m, los pesos; capas, cuántas usa; d, su ancho. saca_maestro.py los pasa al formato
del entrenador en C++.
"""

import argparse
import csv
import json
import sys
import time

import numpy as np
import torch
import torch.nn as nn
import torch.nn.functional as F

sys.path.insert(0, "trabajo/")
from clases import ES
from motor2.exporta import lee
from red2 import Red

MAX_PUNTOS = 150  # las valoraciones de dibujos más largos no se usan
PUNTOS_AL_MEDIR = 158  # los que solo se miden no se quitan: se les corta lo que pase de aquí
DIBUJOS_POR_PASO = 64
DIBUJOS_POR_TANDA = 16  # los que pasan a la vez por la red, de largo parecido
RITMO_CABEZA = 1e-3
PASOS_DE_ARRANQUE = 50  # en los que el ritmo sube desde cero
DIFERENCIA_MINIMA = 0.4  # dos finales se comparan si sus notas se llevan más que esto
JURADO = ("ilustrador", "visitante", "investigador")


class Nota(nn.Module):
    """La red que dibuja (R) y la cabeza (a y b). Con estos nombres se guardan los pesos."""

    def __init__(self, ancho=192, capas=6):
        super().__init__()
        self.R = Red(ancho, capas, ancho // 32, 3 * ancho)
        self.a = nn.Linear(2 * ancho, 64)
        self.b = nn.Linear(64, 1)

    def forward(self, lote):
        """Una nota por dibujo. Sale de los estados de sus fichas: la media de todos y el último."""
        estados = self.R.tronco(lote).float()
        cuenta = lote["val"].float()
        media = (estados * cuenta[..., None]).sum(1) / cuenta.sum(1, keepdim=True)
        ultimo = estados[torch.arange(len(estados)), lote["L"]]
        return self.b(F.relu(self.a(torch.cat([media, ultimo], -1))))[:, 0]


# ---------- los dibujos ----------


def deforma(xy, azar):
    """El mismo dibujo algo girado y estirado, del derecho o en espejo, y en otro sitio."""
    giro = azar.normal(0, 0.05)
    espejo = -1 if azar.random() < 0.5 else 1
    xy = (xy - 128) * [espejo, 1] * np.exp(azar.normal(0, 0.05, 2))
    xy = xy @ np.array([[np.cos(giro), np.sin(giro)], [-np.sin(giro), np.cos(giro)]])
    minimo = xy.min(0)
    medidas = xy.max(0) - minimo
    escala = azar.uniform(110, 220) / max(medidas.max(), 1)
    sitio = 0.5 + (azar.random(2) - 0.5) * 0.5  # 0, pegado a un margen; 1, al otro
    return (xy - minimo) * escala + 6 + sitio * (244 - medidas * escala)


def haz_lote(dibujos, azar=None):
    """Los tensores que pide la red (datos.py dice qué es cada uno). Con azar, deformados.

    De cada dibujo usa c, la clase, y f, sus puntos: [x, y, empieza trazo].
    """
    cuantos = len(dibujos)
    largos = [len(d["f"]) for d in dibujos]
    fichas = max(largos) + 1  # delante de los puntos va una ficha de inicio
    xy = np.zeros((cuantos, fichas, 2), np.float32)
    pluma = np.full((cuantos, fichas), 0)
    pluma[:, 0] = 2
    inicio_trazo = np.zeros_like(xy)
    for i, (d, n) in enumerate(zip(dibujos, largos)):
        puntos = d["f"][:, :2]
        empieza = d["f"][:, 2].astype(int)
        if azar is not None:
            puntos = deforma(puntos, azar)
        xy[i, 1 : n + 1] = puntos
        pluma[i, 1 : n + 1] = empieza
        primero = np.maximum.accumulate(np.where(empieza == 1, np.arange(n), 0))
        inicio_trazo[i, 1 : n + 1] = puntos[primero]
    largos = torch.tensor(largos)
    return dict(
        xy=torch.from_numpy(xy),
        ini=torch.from_numpy(inicio_trazo),
        pen=torch.from_numpy(pluma),
        sabe=torch.ones(cuantos, fichas, dtype=torch.bool),
        c=torch.tensor([d["c"] for d in dibujos]),
        val=torch.arange(fichas)[None] <= largos[:, None],
        L=largos,
    )


def abre_jurado(carpeta="jueces/"):
    """Los 384 del jurado: f y c, como haz_lote; y, nota media; g, de qué comienzo es; n, la nota
    que se puso la red."""
    with open(carpeta + "intentos-384.json") as f:
        intentos = json.load(f)
    with open(carpeta + "valoraciones-384-intentos.csv") as f:
        filas = {
            (fila["arranque"], int(fila["semilla"]), int(fila["intento"])): fila
            for fila in csv.DictReader(f)
        }
    dibujos = []
    for intento in intentos:
        fila = filas[(intento["a"], intento["s"], intento["i"])]
        dibujos.append(
            dict(
                f=np.array(intento["b"] + intento["p"], float)[:PUNTOS_AL_MEDIR],
                c=ES.index(intento["c"]),
                y=np.mean([float(fila[quien]) for quien in JURADO]),
                g=(intento["a"], intento["s"]),
                n=float(fila["nota_de_la_red"]),
            )
        )
    return dibujos


def abre_valoraciones(fichero):
    with open(fichero) as f:
        dibujos = [d for d in json.load(f) if len(d["b"]) + len(d["p"]) <= MAX_PUNTOS]
    for d in dibujos:
        d["f"] = np.array(d["b"] + d["p"], float)
    return dibujos


def por_comienzos(dibujos):
    """Listas de números de dibujo: los finales de un mismo comienzo, juntos."""
    grupos = {}
    for i, d in enumerate(dibujos):
        clave = ("persona", i) if d["t"] == "persona" else ("red", d["a"])
        grupos.setdefault(clave, []).append(i)
    return list(grupos.values())


# ---------- medir ----------


def pon_notas(red, dibujos, por_tanda=64):
    """La nota que pone la red a cada dibujo."""
    notas = np.zeros(len(dibujos))
    orden = np.argsort([len(d["f"]) for d in dibujos])
    with torch.no_grad(), torch.autocast("cpu", torch.bfloat16):
        for i in range(0, len(orden), por_tanda):
            tanda = orden[i : i + por_tanda]
            notas[tanda] = red(haz_lote([dibujos[j] for j in tanda])).float().numpy()
    return notas


def al_elegir(dibujos, notas):
    """Nota media del jurado si de los finales de cada comienzo se elige el de mejor nota, si se
    elige al azar y si se acierta siempre con el mejor."""
    casos = {}
    for d, nota in zip(dibujos, notas):
        casos.setdefault(d["g"], []).append((nota, d["y"]))
    casos = casos.values()
    return (
        np.mean([max(finales, key=lambda final: final[0])[1] for finales in casos]),
        np.mean([np.mean([y for _, y in finales]) for finales in casos]),
        np.mean([max(y for _, y in finales) for finales in casos]),
    )


def correlacion(a, b):
    return np.corrcoef(a, b)[0, 1]


def mide(red, jurado, prueba, rotulo, principio):
    suyas = pon_notas(red, jurado)
    elige, azar, mejor = al_elegir(jurado, suyas)
    del_jurado = np.array([d["y"] for d in jurado])
    notas = pon_notas(red, prueba)
    buenas = np.array([d["y"] for d in prueba])
    de_la_red = np.array([d["t"] == "red" for d in prueba])
    print(
        f"{rotulo} jueces: elige {elige:.2f} (azar {azar:.2f}, mejor {mejor:.2f})"
        f" corr {correlacion(suyas, del_jurado):.3f}"
        f" | propias: corr {correlacion(notas, buenas):.3f}"
        f" red {correlacion(notas[de_la_red], buenas[de_la_red]):.3f}"
        f" ecm {((notas - buenas) ** 2).mean():.3f} de {buenas.var():.3f}"
        f" | {time.time() - principio:.0f}s",
        flush=True,
    )


# ---------- entrenar ----------


def notas_del_lote(red, dibujos, azar):
    """Las notas de unos dibujos, deformados, en el orden en que llegan."""
    por_largo = sorted(range(len(dibujos)), key=lambda i: len(dibujos[i]["f"]))
    tandas = [
        por_largo[i : i + DIBUJOS_POR_TANDA] for i in range(0, len(por_largo), DIBUJOS_POR_TANDA)
    ]
    with torch.autocast("cpu", torch.bfloat16):
        notas = torch.cat([red(haz_lote([dibujos[i] for i in tanda], azar)) for tanda in tandas])
        return notas[torch.tensor(por_largo).argsort()].float()


def perdida(notas, dibujos, peso_parejas):
    """El error cuadrático de la nota y, entre finales del mismo comienzo, si los ordena mal."""
    buenas = torch.tensor([d["y"] for d in dibujos]).float()
    total = ((notas - buenas) ** 2).mean()
    # los de personas, con un número distinto cada uno, no se comparan con nadie
    comienzo = torch.tensor([d["a"] if d["t"] == "red" else -1 - i for i, d in enumerate(dibujos)])
    mismo = comienzo[:, None] == comienzo[None]
    parejas = (mismo & (buenas[:, None] > buenas[None] + DIFERENCIA_MINIMA)).float()
    if peso_parejas and parejas.sum() > 0:
        gana_por = notas[:, None] - notas[None]
        al_reves = (F.softplus(-gana_por * 2) * parejas).sum()
        total = total + peso_parejas * 0.5 * al_reves / parejas.sum()
    return total


def lotes(dibujos, azar):
    """Sin fin: al menos 64 dibujos cada vez, con todos los finales de cada comienzo."""
    grupos = por_comienzos(dibujos)
    while True:
        azar.shuffle(grupos)
        lote = []
        for grupo in grupos:
            lote += grupo
            if len(lote) >= DIBUJOS_POR_PASO:
                yield [dibujos[i] for i in lote]
                lote = []


def entrena(red, dibujos, azar, args, al_medir):
    grupos = [
        dict(params=[p for p in red.R.parameters() if p.requires_grad], lr=args.lr),
        dict(params=[*red.a.parameters(), *red.b.parameters()], lr=RITMO_CABEZA),
    ]
    grupos = [grupo for grupo in grupos if grupo["params"]]
    ritmos = [grupo["lr"] for grupo in grupos]
    optimizador = torch.optim.AdamW(grupos, weight_decay=0.02, betas=(0.9, 0.98))
    pasos = int(args.ep * len(dibujos) / DIBUJOS_POR_PASO)
    media = None  # de la pérdida, móvil
    for paso, lote in zip(range(pasos), lotes(dibujos, azar)):
        parte = min(1, (paso + 1) / PASOS_DE_ARRANQUE) * max(0.02, 1 - paso / pasos)
        for grupo, ritmo in zip(optimizador.param_groups, ritmos):
            grupo["lr"] = ritmo * parte
        error = perdida(notas_del_lote(red, lote, azar), lote, args.par)
        error.backward()
        nn.utils.clip_grad_norm_(red.parameters(), 1.0)
        optimizador.step()
        optimizador.zero_grad()
        media = error.item() if media is None else media * 0.98 + error.item() * 0.02
        if (paso + 1) % 200 == 0:
            print(paso + 1, pasos, "%.3f" % media, end=" ", flush=True)
            al_medir("")


def lee_argumentos():
    a = argparse.ArgumentParser(description="Enseña a poner nota a la red que dibuja.")
    a.add_argument("--de", default="../pesos-completos.bin", help="la red que dibuja: .bin o .pt")
    a.add_argument("--sigue", default="", help="otro maestro, .pt, para seguir desde él")
    a.add_argument("--lab", default="lab.json", help="las valoraciones, de junta_notas.py")
    a.add_argument("--ep", type=float, default=6, help="vueltas a las valoraciones")
    a.add_argument("--lr", type=float, default=2e-4, help="ritmo de la red; la cabeza lleva 1e-3")
    a.add_argument("--fijo", type=int, default=0, help="1: aprende solo la cabeza")
    a.add_argument("--capas", type=int, default=6, help="usa solo las primeras")
    a.add_argument("--sal", default="maestro", help="cómo se llama lo que deja, sin .pt")
    a.add_argument("--par", type=float, default=1.0, help="cuánto pesa ordenar bien las parejas")
    a.add_argument("--hilos", type=int, default=4)
    a.add_argument("--todo", type=int, default=0, help="1: entrena también con los de prueba")
    a.add_argument("--sem", type=int, default=0, help="semilla")
    return a.parse_args()


def main():
    args = lee_argumentos()
    torch.set_num_threads(args.hilos)
    torch.manual_seed(args.sem)
    azar = np.random.default_rng(args.sem)
    pesos = lee(args.de)["ema"]
    red = Nota(pesos["nf.g"].shape[0])
    red.R.load_state_dict(pesos, strict=False)
    if args.sigue:
        print(red.load_state_dict(torch.load(args.sigue, weights_only=False)["m"]))
    if args.capas < 6:
        red.R.bl = red.R.bl[: args.capas]
    if args.fijo:
        for p in red.R.parameters():
            p.requires_grad_(False)

    dibujos = abre_valoraciones(args.lab)
    jurado = abre_jurado()
    entrenan = [d for d in dibujos if args.todo or not d["prueba"]]
    prueba = [d for d in dibujos if d["prueba"]]
    print(len(entrenan), len(prueba), len(jurado), flush=True)

    principio = time.time()
    al_medir = lambda rotulo: mide(red, jurado, prueba, rotulo, principio)
    entrena(red, entrenan, azar, args, al_medir)
    al_medir("FIN")
    torch.save(dict(m=red.state_dict(), capas=args.capas, d=red.R.d), args.sal + ".pt")


if __name__ == "__main__":
    main()
