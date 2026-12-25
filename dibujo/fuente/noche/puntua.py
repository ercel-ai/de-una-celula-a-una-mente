"""Pone nota con el último maestro de aquella noche, sin PyTorch.

    python3 puntua.py                 los 384 dibujos que valoró un jurado de IA: con esos no aprendió
    python3 puntua.py apartados       los 4.029 de las valoraciones que se guardaron para probar
    python3 puntua.py dibujos.json    una nota por línea para otros: una lista de {c, p}, con la
                                      clase en español y los puntos [x, y, empieza trazo] en un
                                      lienzo de 256x256

Lee m4.bin, la red, y m4.cab, la cabeza que pone la nota: los escribió saca_maestro.py. La cuenta es
la de maestro.py con números de 32 bits. Al entrenar iba con los de 16, y por eso alguna cifra se
lleva una milésima con la del registro (registros/noche/entrenamiento/7-maestro-4.log).
"""

import csv
import gzip
import json
import os
import struct
import sys
from pathlib import Path

# con matrices tan pequeñas, repartir cada producto entre varios núcleos solo hace esperar
os.environ.setdefault("OPENBLAS_NUM_THREADS", "1")
import numpy as np

AQUI = Path(__file__).resolve().parent
REGISTROS = AQUI.parents[1] / "registros/noche"
sys.path.insert(0, str(AQUI.parent / "datos"))
from clases import ES

ANCHO, CAPAS, CABEZAS = 256, 6, 8
POR_CABEZA = ANCHO // CABEZAS
JURADO = ("ilustrador", "visitante", "investigador")
INICIO = 2  # la pluma de la ficha que va delante de los puntos


def lee_red(fichero):
    """Los pesos por su nombre. El formato es el de fuente/entrenador/de_pt.py."""
    datos = fichero.read_bytes()
    assert datos[:4] == b"DIBP", f"{fichero} no es una red"
    cuantos = struct.unpack_from("<i", datos, 36)[0]
    sitio, pesos = 40, {}
    for _ in range(cuantos):
        largo, filas, columnas = struct.unpack_from("<3i", datos, sitio)
        sitio += 12
        nombre = datos[sitio : sitio + largo].decode()
        sitio += largo
        matriz = np.frombuffer(datos, np.float32, filas * columnas, sitio)
        pesos[nombre] = matriz.reshape(filas, columnas).copy()
        sitio += matriz.nbytes
    return pesos


def lee_cabeza(fichero):
    """Las dos capas que convierten el estado de la red en una nota."""
    numeros = np.fromfile(fichero, np.float32)
    cortes = np.cumsum([64 * 2 * ANCHO, 64, 64])
    a, sesgo_a, b, sesgo_b = np.split(numeros, cortes)
    return a.reshape(64, 2 * ANCHO), sesgo_a, b, sesgo_b


def norma(x):
    """Cada fila, con media cuadrática 1."""
    return x / np.sqrt((x * x).mean(-1, keepdims=True) + 1e-6)


def ondas(v):
    """Cada número, en ocho ondas cada vez más cortas: 16 rasgos."""
    a = v[..., None] * (np.pi / 256 * 2.0 ** np.arange(8) * 0.5)
    return np.concatenate([np.sin(a), np.cos(a)], -1).reshape(len(v), -1)


def rasgos(puntos):
    """Lo que se le cuenta de cada punto: dónde está, cuánto se ha movido desde el de antes y desde
    el primero de su trazo, y qué hace la pluma. La ficha de inicio solo lleva la pluma."""
    n = len(puntos)
    xy = np.vstack([[0, 0], puntos[:, :2]])
    pluma = np.concatenate([[INICIO], puntos[:, 2].astype(int)])
    primero = np.maximum.accumulate(np.where(pluma == 1, np.arange(n + 1), 1))
    del_trazo = xy[primero]
    anterior = np.vstack([xy[:1], xy[:-1]])
    f = np.hstack([ondas(xy), ondas((xy - anterior) * 4), ondas(xy - del_trazo)])
    f *= (pluma != INICIO)[:, None]
    return np.hstack([f, np.eye(3)[pluma]]).astype(np.float32)


def gira(x):
    """Gira cada pareja de números según el sitio de su ficha: así sabe cuál va antes."""
    ritmos = 1 / 1000 ** (np.arange(POR_CABEZA // 2) / (POR_CABEZA // 2))
    angulos = np.arange(x.shape[1])[:, None] * ritmos
    c, s = np.cos(angulos).astype(np.float32), np.sin(angulos).astype(np.float32)
    a, b = np.split(x, 2, -1)
    return np.concatenate([a * c - b * s, a * s + b * c], -1)


def estados(red, clase, puntos):
    """El estado de cada ficha de un dibujo, tras las seis capas."""
    x = rasgos(puntos) * 0.35 @ red["ent.weight"].T + red["ec.weight"][ES.index(clase)]
    n = len(x)
    futuro = np.triu(np.full((n, n), -1e9, np.float32), 1)
    for i in range(CAPAS):
        w = lambda nombre: red[f"bl.{i}.{nombre}"]
        juntas = norma(x) * w("n1.g") @ w("qkv.weight").T
        q, k, v = juntas.reshape(n, 3, CABEZAS, POR_CABEZA).transpose(1, 2, 0, 3)
        parecido = gira(norma(q)) * w("t") @ gira(norma(k)).transpose(0, 2, 1)
        parecido = parecido / POR_CABEZA**0.5 + futuro
        atiende = np.exp(parecido - parecido.max(-1, keepdims=True))
        atiende /= atiende.sum(-1, keepdims=True)
        x = x + (atiende @ v).transpose(1, 0, 2).reshape(n, ANCHO) @ w("o.weight").T
        medio = np.maximum(norma(x) * w("n2.g") @ w("a.weight").T, 0)
        x = x + medio * medio @ w("b.weight").T
    return norma(x) * red["nf.g"][0]


def nota(red, cabeza, clase, puntos):
    """Sale de la media de los estados y del último. La escala es la de los revisores, de 0 a 3, pero
    sin topes: a sus notas se les quitó antes lo que cada uno tira hacia arriba o hacia abajo."""
    x = estados(red, clase, np.asarray(puntos, float)[:158])
    a, sesgo_a, b, sesgo_b = cabeza
    medio = np.maximum(a @ np.concatenate([x.mean(0), x[-1]]) + sesgo_a, 0)
    return float(b @ medio + sesgo_b[0])


def del_jurado():
    """Los 384: clase, puntos, nota media de los tres y de qué comienzo es."""
    carpeta = REGISTROS / "jueces"
    with open(carpeta / "valoraciones-384-intentos.csv") as f:
        filas = {
            (d["arranque"], int(d["semilla"]), int(d["intento"])): d for d in csv.DictReader(f)
        }
    for d in json.loads((carpeta / "intentos-384.json").read_text()):
        fila = filas[(d["a"], d["s"], d["i"])]
        media = np.mean([float(fila[quien]) for quien in JURADO])
        yield d["c"], d["b"] + d["p"], media, (d["a"], d["s"])


def apartados():
    """Las valoraciones que no se usaron para aprender."""
    with gzip.open(REGISTROS / "valoraciones.json.gz") as f:
        for d in json.load(f):
            if d["prueba"] and len(d["b"]) + len(d["p"]) <= 150:
                yield ES[d["c"]], d["b"] + d["p"], d["y"], None


def main():
    red, cabeza = lee_red(AQUI / "m4.bin"), lee_cabeza(AQUI / "m4.cab")
    cuales = sys.argv[1] if len(sys.argv) > 1 else "jurado"
    if cuales not in ("jurado", "apartados"):
        for d in json.loads(Path(cuales).read_text()):
            print("%.3f" % nota(red, cabeza, d["c"], d["p"]))
        return
    dibujos = list(del_jurado() if cuales == "jurado" else apartados())
    notas = np.array([nota(red, cabeza, clase, puntos) for clase, puntos, _, _ in dibujos])
    buenas = np.array([d[2] for d in dibujos])
    print(f"{len(dibujos)} dibujos: correlación {np.corrcoef(notas, buenas)[0, 1]:.3f}")
    if cuales == "apartados":
        return
    finales = {}
    for n, (_, _, buena, comienzo) in zip(notas, dibujos):
        finales.setdefault(comienzo, []).append((n, buena))
    elige = np.mean([max(f)[1] for f in finales.values()])
    azar = np.mean([np.mean([b for _, b in f]) for f in finales.values()])
    mejor = np.mean([max(b for _, b in f) for f in finales.values()])
    print(f"al elegir uno en cada uno de los {len(finales)} comienzos: {elige:.2f}")
    print(f"  al azar, {azar:.2f}; cogiendo siempre el mejor, {mejor:.2f}")


if __name__ == "__main__":
    main()
