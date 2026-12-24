"""La red de «La que escribe» en numpy: leer sus números y dejar crecer las formas.

Hace la misma cuenta que nca.cpp y que la página, escrita para leerse y no para correr. De aquí la
toman los demás programas de Python de esta carpeta. Lanzado solo, dibuja cómo crecen nueve formas
con una red y, en cada tramo, dice cuántos pasos dura y cuánto se separan de su dibujo:

    python3 targets.py                         # escribe targets.npz, las formas
    python3 mira.py red-ercel-30000.bin        # escribe mira.png
"""

import sys
from collections import namedtuple
from pathlib import Path

import numpy as np
from PIL import Image

AQUI = Path(__file__).resolve().parent

# Las 46 formas, en el orden en que las guarda la red. «⊕» es el logotipo de una pieza y las cuatro
# minúsculas del final, las de la palabra de la marca. No todas se entrenaron: ver formas_en_uso.
LETRAS = "ABCDEFGHIJKLMNÑOPQRSTUVWXYZ˜´¿3456789,.&?⊕ercl"
LOGOTIPO = LETRAS.index("⊕")
MARCA = {letra: LETRAS.index(letra) for letra in "ercl"}
# El símbolo en nueve placas (carpeta placas/) ocupa las nueve formas siguientes.
PLACAS = 9
PRIMERA_PLACA = len(LETRAS)

LADO = 40  # cada forma vive en una rejilla de 40 x 40 células
CANALES = 16  # números que guarda cada célula: 0 es la opacidad, 1 el relieve y 2 el tono
ENTRADAS = 3 * CANALES  # lo suyo, y cuánto cambia hacia la derecha y hacia abajo
OCULTAS = 128
COMUNES = ENTRADAS * OCULTAS + OCULTAS + OCULTAS * CANALES  # 8.320, los mismos en cada célula
HUECOS = 64  # formas que caben en el fichero de pesos

VIVA = 0.1  # opacidad que tiene que haber en la célula o al lado para que no se apague
SE_VE = 0.5  # opacidad a partir de la que una célula cuenta como dibujada
VIGILIA = 90  # pasos que pasa despierta una célula al nacer o al notar un salto en su luz
SALTO = 0.3  # lo que tiene que cambiar su luz de un paso al siguiente para que lo note

# entrada, sesgo y salida son los números comunes a todas las células; genes, los de cada forma.
Pesos = namedtuple("Pesos", "entrada sesgo salida genes")
MEDIDAS = Pesos((ENTRADAS, OCULTAS), (OCULTAS,), (OCULTAS, CANALES), (HUECOS, OCULTAS))

# dibujos: [forma, fila, columna, (opacidad, relieve, tono)]; semillas: sus primeras células.
Formas = namedtuple("Formas", "dibujos anchos semillas")


def carga_pesos(fichero):
    """La red que guarda el entrenador, sin las medias de sus correcciones, que van detrás."""
    cuantos = [int(np.prod(medida)) for medida in MEDIDAS]
    numeros = np.fromfile(fichero, "<f4", count=sum(cuantos))
    bloques = np.split(numeros, np.cumsum(cuantos)[:-1])
    return Pesos(*(bloque.reshape(medida) for bloque, medida in zip(bloques, MEDIDAS)))


def lee_vueltas(fichero):
    """Cuántas vueltas de entrenamiento lleva una red: son los ocho últimos bytes del fichero."""
    return int(np.frombuffer(Path(fichero).read_bytes()[-8:], "<i8")[0])


def carga_formas(fichero=AQUI / "targets.npz"):
    """Los dibujos que escribe targets.py (o nuevared/glifos.py)."""
    guardado = np.load(fichero)
    return Formas(guardado["T"], guardado["W"], guardado["S"])


def formas_en_uso(fichero=AQUI / "peso.bin"):
    """Las formas que salen alguna vez en el sorteo del entrenador. Las demás no se entrenaron."""
    return [forma for forma, peso in enumerate(np.fromfile(fichero, "<f4")) if peso > 0]


def siembra(formas, semillas):
    """Rejillas vacías, una por forma, con solo la primera célula encendida."""
    estado = np.zeros((len(formas), LADO, LADO, CANALES), "f4")
    filas, columnas = semillas[formas].T
    estado[np.arange(len(formas)), filas, columnas] = 1
    return estado


def maximo_vecino(capa):
    """El mayor valor entre cada célula y sus ocho vecinas."""
    borde = np.pad(capa, ((0, 0), (1, 1), (1, 1)))
    filas = np.maximum(np.maximum(borde[:, :-2], borde[:, 1:-1]), borde[:, 2:])
    return np.maximum(np.maximum(filas[:, :, :-2], filas[:, :, 1:-1]), filas[:, :, 2:])


def percibe(estado):
    """Lo que ve cada célula: sus números y cómo cambian a su alrededor (filtros de Sobel)."""
    borde = np.pad(estado, ((0, 0), (1, 1), (1, 1), (0, 0)))
    columnas = borde[:, :-2] + 2 * borde[:, 1:-1] + borde[:, 2:]
    hacia_la_derecha = (columnas[:, :, 2:] - columnas[:, :, :-2]) / 8
    filas = borde[:, :, :-2] + 2 * borde[:, :, 1:-1] + borde[:, :, 2:]
    hacia_abajo = (filas[:, 2:] - filas[:, :-2]) / 8
    return np.concatenate([estado, hacia_la_derecha, hacia_abajo], -1)


def gasta_vigilia(vigilia):
    """Cada paso gasta uno, y una vecina más despierta contagia lo suyo menos uno."""
    contagiada = np.maximum(vigilia, maximo_vecino(vigilia) - 1)
    return np.maximum(contagiada - 1, 0)


def nota_el_salto(vigilia, antes, luz):
    """La célula cuya luz cambia de golpe vuelve a tener toda la vigilia. Nadie le avisa."""
    return np.where(np.abs(luz - antes) > SALTO, VIGILIA, vigilia)


def corre(pesos, formas, pasos, estado, azar, vigilia=None):
    """Deja vivir las rejillas unos pasos y devuelve cómo quedan ellas y su vigilia.

    vigilia son los pasos que le quedan despierta a cada célula; con None no se duerme ninguna. En
    cada paso actúa la mitad de las células, al azar, como en el entrenamiento.
    """
    genes = pesos.genes[formas][:, None, None]
    for _ in range(pasos):
        viva = maximo_vecino(estado[..., 0]) > VIVA
        actua = (azar.random(estado.shape[:3]) < 0.5) & viva
        if vigilia is not None:
            actua &= vigilia > 0
            vigilia = gasta_vigilia(vigilia)
        antes = estado[..., 0]
        ocultas = np.maximum(percibe(estado) @ pesos.entrada + pesos.sesgo + genes, 0)
        estado = estado + (ocultas @ pesos.salida) * actua[..., None]
        sigue_viva = viva & (maximo_vecino(estado[..., 0]) > VIVA)
        estado = estado * sigue_viva[..., None]
        if vigilia is not None:
            vigilia = nota_el_salto(vigilia, antes, estado[..., 0])
    return estado, vigilia


def disco(fila, columna, radio):
    """Las células de la rejilla que quedan dentro de una herida redonda."""
    filas, columnas = np.mgrid[:LADO, :LADO]
    return (filas - fila) ** 2 + (columnas - columna) ** 2 < radio**2


def parecido(opacidad, objetivo):
    """Células que se ven donde deben, entre todas las que se ven o deberían verse."""
    se_ve = opacidad > SE_VE
    deberia = objetivo > SE_VE
    return float((se_ve & deberia).sum() / max(1, (se_ve | deberia).sum()))


def en_bytes(imagen):
    """De números entre 0 y 1 a bytes."""
    return (imagen * 255).astype("u1")


def guarda_ampliado(pixeles, veces, salida):
    """Guarda una imagen de bytes con cada célula hecha un cuadro de «veces» píxeles de lado."""
    alto, ancho = pixeles.shape[:2]
    imagen = Image.fromarray(pixeles)
    imagen.resize((ancho * veces, alto * veces), Image.NEAREST).save(salida)


def main():
    if len(sys.argv) != 2:
        sys.exit("uso: python3 mira.py red.bin")
    pesos = carga_pesos(sys.argv[1])
    dibujos, _, semillas = carga_formas()
    formas = [LOGOTIPO, *MARCA.values(), *(LETRAS.index(letra) for letra in "EQCL")]
    objetivos = dibujos[formas]

    azar = np.random.default_rng(0)
    estado = siembra(formas, semillas)
    tiras = []
    for pasos in (20, 20, 26, 60, 120):  # se dibujan los pasos 20, 40, 66, 126 y 246
        estado, _ = corre(pesos, formas, pasos, estado, azar)
        visible = estado[..., :3]
        # la opacidad pesa más, como en el error que corrige el entrenador
        error = ((visible - objetivos) ** 2 * np.array([1.4, 0.8, 0.8])).mean((1, 2, 3))
        print(pasos, error.round(3))
        tiras.append(np.concatenate(list(np.clip(visible, 0, 1)), 1))
    tiras.append(np.concatenate(list(objetivos), 1))
    guarda_ampliado(en_bytes(np.concatenate(tiras, 0)), 4, AQUI / "mira.png")


if __name__ == "__main__":
    main()
