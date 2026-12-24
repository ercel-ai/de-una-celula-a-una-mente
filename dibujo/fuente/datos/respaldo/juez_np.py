#!/usr/bin/env python3
"""El juez de fotos sin PyTorch: solo numpy y un compilador de C. Vuelve a contar lo que dicen los documentos de él.

uso: python3 juez_np.py            cuenta otra vez las tres medidas, desde los dibujos guardados (medio minuto)
     python3 juez_np.py --examen   además, cuánto acierta con los 25.600 dibujos de personas del examen
     python3 juez_np.py --junta carpeta   de los antes-*.json de regla_de_antes.js a regla-de-antes.json.gz

La red es la de juez.py y los pesos, los mismos números que guardó: registros/juez/juez.npz.
"""

import ctypes
import gzip
import json
import os
import subprocess
import sys
import tempfile

import numpy as np

AQUI = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.join(AQUI, "..", "..", "..", "..")
REG = os.path.join(RAIZ, "dibujo", "registros")
PASOS = (1, 2, 1, 2, 1, 2, 1)  # cuánto encoge cada una de las siete convoluciones
INTENTOS = (1, 4, 16, 32, 48, 64)
ANTES = (1, 4, 16, 32, 64)

W = dict(np.load(os.path.join(REG, "juez", "juez.npz")))


def compila():
    """raster.c, el que pinta las fotos de 28x28 con las que se entrenó el juez."""
    so = os.path.join(tempfile.mkdtemp(), "pinta.so")
    orden = [os.environ.get("CC", "cc"), "-O2", "-ffp-contract=off", "-shared", "-fPIC"]
    subprocess.run(orden + [os.path.join(AQUI, "raster.c"), "-o", so, "-lm"], check=True)
    return ctypes.CDLL(so)


PINTA = compila()


def fotos(dibujos):
    """Cada dibujo es una lista de [x, y, empieza trazo]."""
    xy = np.array([p[:2] for d in dibujos for p in d], np.float32)
    pluma = np.array([1 if p[2] else 0 for d in dibujos for p in d], np.uint8)
    corte = np.cumsum([0] + [len(d) for d in dibujos]).astype(np.int64)
    sale = np.zeros((len(dibujos), 784), np.uint8)
    de = lambda a: a.ctypes.data_as(ctypes.c_void_p)
    PINTA.pintaf(
        de(xy), de(pluma), de(corte), ctypes.c_int64(len(dibujos)), ctypes.c_float(0.7), de(sale)
    )
    return sale


def conv(x, w, paso):
    x = np.pad(x, ((0, 0), (0, 0), (1, 1), (1, 1)))
    v = np.lib.stride_tricks.sliding_window_view(x, (3, 3), (2, 3))[:, :, ::paso, ::paso]
    n, canales, alto, ancho = v.shape[:4]
    v = v.transpose(0, 2, 3, 1, 4, 5).reshape(n * alto * ancho, -1) @ w.reshape(len(w), -1).T
    return v.reshape(n, alto, ancho, -1).transpose(0, 3, 1, 2)


def probabilidades(fs):
    r = []
    for i in range(0, len(fs), 256):
        x = (fs[i : i + 256].reshape(-1, 1, 28, 28).astype(np.float32) / 255 - 0.15) / 0.3
        for j, paso in enumerate(PASOS):
            x = conv(x, W[f"t.{j}.0.weight"], paso)
            media, varianza, g, b = (
                W[f"t.{j}.1.{q}"][None, :, None, None]
                for q in ("running_mean", "running_var", "weight", "bias")
            )
            x = np.maximum((x - media) / np.sqrt(varianza + 1e-5) * g + b, 0)
        o = x.reshape(len(x), -1) @ W["o.weight"].T + W["o.bias"]
        e = np.exp(o - o.max(1, keepdims=True))
        r.append(e / e.sum(1, keepdims=True))
    return np.concatenate(r)


def reconoce(dibujos, clases):
    return probabilidades(fotos(dibujos)).argmax(1) == clases


def abre(*ruta):
    f = os.path.join(*ruta)
    with gzip.open(f, "rt") if f.endswith(".gz") else open(f, encoding="utf8") as t:
        return json.load(t)


def es(x):
    return f"{100 * np.mean(x):.1f}".replace(".", ",") + " %"


def junta(carpeta):
    """De los 64 finales de cada caso, el que elige la regla de la primera red mirando 1, 4, 16, 32 y 64."""
    sale = []
    for x in sorted(
        (x for k in range(4) for x in abre(carpeta, f"antes-{k}.json")), key=lambda x: x["i"]
    ):
        gana = [max(range(k), key=lambda j: x["o"][j][0]) for k in ANTES]
        sale.append(dict(i=x["i"], c=x["c"], b=x["b"], o=[x["o"][j][2] for j in gana]))
    f = os.path.join(REG, "noche", "juez", "regla-de-antes.json.gz")
    with open(f, "wb") as t:
        t.write(gzip.compress(json.dumps(sale, separators=(",", ":")).encode(), mtime=0))


def examen():
    b = open(os.path.join(REG, "examen", "25600", "examen25600.bin"), "rb").read()
    i, sale = 0, []
    while i < len(b):
        c, n = b[i], b[i + 1]
        xy, p = b[i + 2 : i + 2 + 2 * n], b[i + 2 + 2 * n : i + 2 + 3 * n]
        sale.append((c, [[xy[2 * k], xy[2 * k + 1], p[k] == 1] for k in range(n)]))
        i += 2 + 3 * n
    return sale


def cuenta(todo):
    de_antes = abre(REG, "noche", "juez", "regla-de-antes.json.gz")
    pagina = sorted(
        (x for k in range(4) for x in abre(REG, "noche", "juez", f"in{k}.json.gz")),
        key=lambda x: x["i"],
    )
    clases = np.array([x["c"] for x in pagina])
    assert [x["i"] for x in de_antes] == [x["i"] for x in pagina]
    print("TERMINAR. 1.024 dibujos de personas a los que se les deja la primera cuarta parte.")
    print("La red de ahora, como elige la página: con su nota y su búsqueda.")
    con = {}
    for q, k in enumerate(INTENTOS):
        con[k] = reconoce([x["b"] + x["o"][q][2] for x in pagina], clases)
        print(f"  {k:2} intentos: {con[k].sum()} de {len(clases)}, {es(con[k])}")
    print(
        "La red de ahora, como elegía la primera: intentos enteros y el que mejor reconoce al releerlo."
    )
    sin = {}
    for q, k in enumerate(ANTES):
        sin[k] = reconoce([x["b"] + x["o"][q] for x in de_antes], clases)
        print(f"  {k:2} intentos: {sin[k].sum()} de {len(clases)}, {es(sin[k])}")
    a, b = con[48], sin[32]
    print(
        f"  48 con nota contra 32 releídos, caso a caso: solo la nota {(a & ~b).sum()}, solo releer {(b & ~a).sum()}"
    )
    ex = examen()
    personas = reconoce([ex[x["i"]][1] for x in pagina], clases)
    print(f"Los mismos dibujos, terminados por las personas que los empezaron: {es(personas)}")
    if todo:
        ok = reconoce([d for _, d in ex], np.array([c for c, _ in ex]))
        print(f"Los {len(ex)} del examen: {es(ok)}")

    print("\nLA PRUEBA A CIEGAS. 32 comienzos, cuatro veces cada uno.")
    pesos = open(os.path.join(RAIZ, "dibujo", "pesos.js"), encoding="utf8").read()
    nombres = json.loads(
        pesos[pesos.index("[", pesos.index("ES")) : pesos.index("]", pesos.index("ES")) + 1]
    )
    r = {}
    for n, que in (
        ("vv", "red y regla de antes"),
        ("nv", "red de ahora, regla de antes"),
        ("nn", "red y regla de ahora"),
    ):
        d = abre(RAIZ, "resultados", "a-ciegas", "resultado", f"{n}.json")
        c = np.array([nombres.index(x["c"]) for x in d])
        suyo = np.array([x["a"].startswith("persona") for x in d])
        r[n] = reconoce([x["b"] + x["p"] for x in d], c)
        uno = reconoce([x["b"] + x["primero"] for x in d], c)
        print(
            f"  {que}: {es(r[n])} (personas {es(r[n][suyo])}, los otros {es(r[n][~suyo])}); al primer intento, {es(uno)}"
        )
    print(
        f"  emparejados: solo la de ahora {(r['nn'] & ~r['vv']).sum()}, solo la de antes {(r['vv'] & ~r['nn']).sum()}"
    )


if __name__ == "__main__":
    if "--junta" in sys.argv:
        junta(sys.argv[-1])
    else:
        cuenta("--examen" in sys.argv)
