#!/usr/bin/env python3
"""El juez de fotos sin PyTorch: solo numpy y un compilador de C.

Vuelve a contar lo que dicen de él los documentos.

    python3 juez_np.py            cuenta otra vez las tres medidas, desde los dibujos guardados
                                  (medio minuto)
    python3 juez_np.py --examen   además, cuánto acierta con los 25.600 dibujos de personas del
                                  examen
    python3 juez_np.py --junta carpeta   de los antes-*.json de regla_de_antes.js a
                                         regla-de-antes.json.gz

La red es la de juez.py y los pesos, los mismos números que guardó: registros/juez/juez.npz. Lee
también registros/noche/juez, registros/examen y resultados/a-ciegas. Solo --junta escribe.

Un punto es [x, y, empieza trazo]; un dibujo, una lista de puntos.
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
ENCOGE = (1, 2, 1, 2, 1, 2, 1)  # cuánto, cada una de las siete convoluciones
INTENTOS = (1, 4, 16, 32, 48, 64)  # los de intentos.js
ANTES = (1, 4, 16, 32, 64)  # entre cuántos de los 64 de regla_de_antes.js se elige

PESOS = dict(np.load(os.path.join(REG, "juez", "juez.npz")))


# ---------- la red ----------


def compila():
    """raster.c, el que pinta las fotos de 28x28 con las que se entrenó el juez."""
    biblioteca = os.path.join(tempfile.mkdtemp(), "pinta.so")
    orden = [os.environ.get("CC", "cc"), "-O2", "-ffp-contract=off", "-shared", "-fPIC"]
    fuente = os.path.join(AQUI, "raster.c")
    subprocess.run(orden + [fuente, "-o", biblioteca, "-lm"], check=True)
    return ctypes.CDLL(biblioteca)


PINTA = compila()


def fotos(dibujos):
    """Una matriz de dibujos x 784, en grises de 0 a 255."""
    xy = np.array([punto[:2] for dibujo in dibujos for punto in dibujo], np.float32)
    pluma = np.array([1 if punto[2] else 0 for dibujo in dibujos for punto in dibujo], np.uint8)
    corte = np.cumsum([0] + [len(dibujo) for dibujo in dibujos]).astype(np.int64)
    sale = np.zeros((len(dibujos), 784), np.uint8)

    def direccion(matriz):
        return matriz.ctypes.data_as(ctypes.c_void_p)

    PINTA.pintaf(
        direccion(xy),
        direccion(pluma),
        direccion(corte),
        ctypes.c_int64(len(dibujos)),
        ctypes.c_float(0.7),
        direccion(sale),
    )
    return sale


def convolucion(x, pesos, encoge):
    """De 3x3. x: fotos, canales, alto, ancho; pesos: canales que salen, los que entran, 3, 3."""
    x = np.pad(x, ((0, 0), (0, 0), (1, 1), (1, 1)))
    ventanas = np.lib.stride_tricks.sliding_window_view(x, (3, 3), (2, 3))
    ventanas = ventanas[:, :, ::encoge, ::encoge]
    n, _, alto, ancho = ventanas.shape[:4]
    entra = ventanas.transpose(0, 2, 3, 1, 4, 5).reshape(n * alto * ancho, -1)
    sale = entra @ pesos.reshape(len(pesos), -1).T
    return sale.reshape(n, alto, ancho, -1).transpose(0, 3, 1, 2)


def normaliza(x, capa):
    """Cada canal, con la media y la varianza que se apuntaron al entrenar."""
    media, varianza, escala, suma = (
        PESOS[f"t.{capa}.1.{cual}"][None, :, None, None]
        for cual in ("running_mean", "running_var", "weight", "bias")
    )
    return (x - media) / np.sqrt(varianza + 1e-5) * escala + suma


def probabilidades(fs):
    """De las fotos de fotos(), la probabilidad que da el juez a cada una de las 256 clases."""
    sale = []
    for i in range(0, len(fs), 256):
        x = (fs[i : i + 256].reshape(-1, 1, 28, 28).astype(np.float32) / 255 - 0.15) / 0.3
        for capa, encoge in enumerate(ENCOGE):
            x = convolucion(x, PESOS[f"t.{capa}.0.weight"], encoge)
            x = np.maximum(normaliza(x, capa), 0)
        logitos = x.reshape(len(x), -1) @ PESOS["o.weight"].T + PESOS["o.bias"]
        exponenciales = np.exp(logitos - logitos.max(1, keepdims=True))
        sale.append(exponenciales / exponenciales.sum(1, keepdims=True))
    return np.concatenate(sale)


def reconoce(dibujos, clases):
    """Si acierta la clase de cada dibujo."""
    return probabilidades(fotos(dibujos)).argmax(1) == clases


# ---------- los ficheros ----------


def abre(*ruta):
    fichero = os.path.join(*ruta)
    with (
        gzip.open(fichero, "rt") if fichero.endswith(".gz") else open(fichero, encoding="utf8")
    ) as abierto:
        return json.load(abierto)


def abre_cuatro(*ruta):
    """Lo que dejaron cuatro procesos, en el orden del examen. En la ruta, {} es el número."""
    casos = [caso for k in range(4) for caso in abre(*ruta[:-1], ruta[-1].format(k))]
    return sorted(casos, key=lambda caso: caso["i"])


def junta(carpeta):
    """De los 64 finales de cada caso, el que elige la regla de la primera red mirando unos cuantos.

    Mira 1, 4, 16, 32 y 64.
    """
    sale = []
    for caso in abre_cuatro(carpeta, "antes-{}.json"):
        finales = caso["o"]  # de cada uno: lo que vale, lo probable que era y sus puntos
        ganan = [max(range(cuantos), key=lambda j: finales[j][0]) for cuantos in ANTES]
        elegidos = [finales[j][2] for j in ganan]
        sale.append(dict(i=caso["i"], c=caso["c"], b=caso["b"], o=elegidos))
    texto = json.dumps(sale, separators=(",", ":"))
    with open(os.path.join(REG, "noche", "juez", "regla-de-antes.json.gz"), "wb") as fichero:
        fichero.write(gzip.compress(texto.encode(), mtime=0))


def examen():
    """Los dibujos apartados: (clase, dibujo), con x e y de 0 a 255.

    En el fichero, cada dibujo es: clase, número de puntos n, 2n bytes de x e y, y n de pluma.
    """
    with open(os.path.join(REG, "examen", "25600", "examen25600.bin"), "rb") as fichero:
        datos = fichero.read()
    i = 0
    sale = []
    while i < len(datos):
        clase, n = datos[i], datos[i + 1]
        xy = datos[i + 2 : i + 2 + 2 * n]
        pluma = datos[i + 2 + 2 * n : i + 2 + 3 * n]
        sale.append((clase, [[xy[2 * k], xy[2 * k + 1], pluma[k] == 1] for k in range(n)]))
        i += 2 + 3 * n
    return sale


def nombres_de_las_clases():
    """La lista ES de pesos.js."""
    with open(os.path.join(RAIZ, "dibujo", "pesos.js"), encoding="utf8") as fichero:
        pesos = fichero.read()
    clave = pesos.index("ES")
    return json.loads(pesos[pesos.index("[", clave) : pesos.index("]", clave) + 1])


# ---------- las cuentas ----------


def tanto(aciertos):
    """Como «89,6 %»."""
    return f"{100 * np.mean(aciertos):.1f}".replace(".", ",") + " %"


def cuenta_terminar(dibujos_del_examen):
    pagina = abre_cuatro(REG, "noche", "juez", "in{}.json.gz")
    de_antes = abre(REG, "noche", "juez", "regla-de-antes.json.gz")
    assert [caso["i"] for caso in de_antes] == [caso["i"] for caso in pagina]
    clases = np.array([caso["c"] for caso in pagina])

    def dice(intentos, aciertos):
        print(f"  {intentos:2} intentos: {aciertos.sum()} de {len(clases)}, {tanto(aciertos)}")

    print("TERMINAR. 1.024 dibujos de personas a los que se les deja la primera cuarta parte.")
    print("La red de ahora, como elige la página: con su nota y su búsqueda.")
    con_nota = {}
    for cual, intentos in enumerate(INTENTOS):
        con_nota[intentos] = reconoce([caso["b"] + caso["o"][cual][2] for caso in pagina], clases)
        dice(intentos, con_nota[intentos])
    print(
        "La red de ahora, como elegía la primera: "
        "intentos enteros y el que mejor reconoce al releerlo."
    )
    releidos = {}
    for cual, intentos in enumerate(ANTES):
        releidos[intentos] = reconoce([caso["b"] + caso["o"][cual] for caso in de_antes], clases)
        dice(intentos, releidos[intentos])
    nota, releer = con_nota[48], releidos[32]
    print(
        "  48 con nota contra 32 releídos, caso a caso: "
        f"solo la nota {(nota & ~releer).sum()}, solo releer {(releer & ~nota).sum()}"
    )
    personas = reconoce([dibujos_del_examen[caso["i"]][1] for caso in pagina], clases)
    print(f"Los mismos dibujos, terminados por las personas que los empezaron: {tanto(personas)}")


def cuenta_a_ciegas():
    print("\nLA PRUEBA A CIEGAS. 32 comienzos, cuatro veces cada uno.")
    nombres = nombres_de_las_clases()
    aciertos = {}
    for prueba, que in (
        ("vv", "red y regla de antes"),
        ("nv", "red de ahora, regla de antes"),
        ("nn", "red y regla de ahora"),
    ):
        casos = abre(RAIZ, "resultados", "a-ciegas", "resultado", f"{prueba}.json")
        clases = np.array([nombres.index(caso["c"]) for caso in casos])
        de_persona = np.array([caso["a"].startswith("persona") for caso in casos])
        elegidos = reconoce([caso["b"] + caso["p"] for caso in casos], clases)
        primeros = reconoce([caso["b"] + caso["primero"] for caso in casos], clases)
        aciertos[prueba] = elegidos
        print(
            f"  {que}: {tanto(elegidos)} "
            f"(personas {tanto(elegidos[de_persona])}, los otros {tanto(elegidos[~de_persona])}); "
            f"al primer intento, {tanto(primeros)}"
        )
    ahora, antes = aciertos["nn"], aciertos["vv"]
    print(
        f"  emparejados: solo la de ahora {(ahora & ~antes).sum()}, "
        f"solo la de antes {(antes & ~ahora).sum()}"
    )


def cuenta(con_examen):
    dibujos_del_examen = examen()
    cuenta_terminar(dibujos_del_examen)
    if con_examen:
        clases = np.array([clase for clase, _ in dibujos_del_examen])
        aciertos = reconoce([dibujo for _, dibujo in dibujos_del_examen], clases)
        print(f"Los {len(dibujos_del_examen)} del examen: {tanto(aciertos)}")
    cuenta_a_ciegas()


if __name__ == "__main__":
    if "--junta" in sys.argv:
        junta(sys.argv[-1])
    else:
        cuenta("--examen" in sys.argv)
