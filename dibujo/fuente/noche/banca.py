"""El banco de dibujos practicados: lo que dibujó practica.js, como lo lee el entrenador.

    python3 banca.py junta r1.bin r1-0.bin r1-1.bin ...
    python3 banca.py elige r1.bin r1.f32 media desviación

junta: reúne lo que dejan varios practica.js en r1.bin, por clases y con el formato de tren.bin
(a_bin.py), y en r1.bin.meta.npz lo demás de cada dibujo: c, la clase; a, de qué comienzo; k, qué
intento; nb, cuántos puntos son del comienzo, y q, la nota que se puso la red.

elige: lee r1.bin.meta.npz y r1.f32, la nota del maestro a cada dibujo, y reparte los finales de
cada comienzo: la octava parte mejor es buena (1); los demás hasta la mitad, regulares (2), y el
resto, flojos (3). Deja r1.bin.notas; r1.bin.nb, los puntos del comienzo, y r1.bin.puntos, la nota
en un byte, de 1 a 255, contada en desviaciones desde la media.
"""

import sys

import numpy as np


def escribe(ruta, puntos, pluma, largos, clases):
    """El formato de tren.bin: cabecera, dónde empieza cada clase, largos, puntos y pluma."""
    por_clase = np.bincount(clases, minlength=256)
    cuantos, cuantos_puntos = len(largos), len(pluma)
    with open(ruta, "wb") as f:

        def rellena():
            """Cada bloque empieza en un múltiplo de 64 bytes."""
            f.write(bytes(-f.tell() % 64))

        f.write(b"DIB1")
        f.write(np.array([256], np.int32).tobytes())
        f.write(np.array([cuantos, cuantos_puntos], np.int64).tobytes())
        f.write(np.r_[0, np.cumsum(por_clase)].astype(np.int64).tobytes())
        f.write(largos.astype(np.uint8).tobytes())
        rellena()
        f.write(puntos.astype(np.uint8).tobytes())
        rellena()
        f.write(np.packbits(pluma.astype(np.uint8), bitorder="little").tobytes() + bytes(64))


def lee_practicados(fichero):
    """De cada dibujo: clase, comienzo, intento, puntos del comienzo, nota propia y sus puntos."""
    datos = np.fromfile(fichero, np.uint8)
    i = 0
    while i < len(datos):
        comienzo = int(datos[i + 1 : i + 5].view("<u4")[0])
        nota = datos[i + 8 : i + 12].view("<f4")[0]
        hasta = i + 12 + 3 * int(datos[i + 7])
        puntos = datos[i + 12 : hasta].reshape(-1, 3)
        yield int(datos[i]), comienzo, datos[i + 5], datos[i + 6], nota, puntos
        i = hasta


def junta(salida, ficheros):
    dibujos = [dibujo for fichero in ficheros for dibujo in lee_practicados(fichero)]
    dibujos.sort(key=lambda dibujo: dibujo[:3])  # por clase, comienzo e intento
    clases, comienzos, intentos, del_comienzo, propias, puntos = zip(*dibujos)
    clases = np.array(clases)
    largos = np.array([len(p) for p in puntos])
    todos = np.concatenate(puntos)
    escribe(salida, todos[:, :2], todos[:, 2], largos, clases)
    np.savez(
        salida + ".meta.npz",
        c=clases,
        a=np.array(comienzos),
        k=np.array(intentos),
        nb=np.array(del_comienzo),
        q=np.array(propias),
    )
    print(len(dibujos), "dibujos de", len(set(comienzos)), "arranques")


def elige(banco, fichero_notas, media, desviacion):
    dibujos = np.load(banco + ".meta.npz")
    comienzos, propias = dibujos["a"], dibujos["q"]
    notas = np.fromfile(fichero_notas, np.float32)
    assert len(notas) == len(comienzos)
    orden = np.lexsort((-notas, comienzos))  # juntos los de cada comienzo, de mejor a peor
    en_orden = comienzos[orden]
    es_primero = np.r_[True, en_orden[1:] != en_orden[:-1]]
    grupo = np.cumsum(es_primero) - 1
    puesto = np.arange(len(orden)) - np.nonzero(es_primero)[0][grupo]
    parte = puesto / np.bincount(grupo)[grupo]
    marcas = np.zeros(len(orden), np.uint8)
    marcas[orden] = np.where(parte < 1 / 8, 1, np.where(parte < 0.5, 2, 3))
    print(
        "media %.3f mejor %.3f | la elegida por la propia red %.3f, corr propia-maestro %.3f"
        % (
            notas.mean(),
            notas[orden][es_primero].mean(),
            notas[np.lexsort((-propias, comienzos))][es_primero].mean(),
            np.corrcoef(propias, notas)[0, 1],
        )
    )
    marcas.tofile(banco + ".notas")
    dibujos["nb"].astype(np.uint8).tofile(banco + ".nb")
    # cinco desviaciones en 254 pasos; el 0 es, para el entrenador, «sin puntuación»
    en_byte = 1 + np.clip((((notas - media) / desviacion + 2.5) * 254 / 5).round(), 0, 254)
    en_byte.astype(np.uint8).tofile(banco + ".puntos")


if __name__ == "__main__":
    if sys.argv[1] == "junta":
        junta(sys.argv[2], sys.argv[3:])
    else:
        elige(sys.argv[2], sys.argv[3], *map(float, sys.argv[4:6]))
