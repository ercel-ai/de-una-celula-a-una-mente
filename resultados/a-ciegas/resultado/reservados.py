"""Los 32 comienzos reservados: 16 de personas, el primer trazo o los primeros de dibujos apartados
del examen, y 16 míos con temblor de mano.

    python3 reservados.py semilla     # en esta carpeta

La semilla se da por la línea de órdenes y no se publica hasta la prueba. Lee los dibujos del examen
y, de los pesos de la primera red, cómo se llama cada cosa. Deja reservados-crudo.json: los de
personas, ya como los pide la red (red, y entero, el dibujo acabado); los míos, solo los trazos.
Todo va en una hoja de 256 por 256. Hace falta numpy.
"""

import json
import math
import random
import sys

import numpy as np

DIBUJO = "../../../dibujo/registros/"
EMPIEZA = 1  # el estado de un punto que empieza trazo
DE_PERSONAS = 16
COSAS = (
    "casa cara gato bicicleta pez árbol sol flor coche barco estrella perro mariposa avión pájaro "
    "taza helado velero tren hoja paraguas manzana conejo caracol"
).split()

# el orden de los sorteos no se puede cambiar
azar = random.Random("reservados " + sys.argv[1])


# ---------- los de personas ----------
def lee_examen():
    """De cada dibujo: qué cosa es, sus puntos y el estado de cada uno. En el fichero, un byte con
    la cosa, otro con cuántos puntos tiene, las x e y, y los estados."""
    with open(DIBUJO + "examen/25600/examen25600.bin", "rb") as f:
        todo = f.read()
    dibujos = []
    i = 0
    while i < len(todo):
        cosa, n = todo[i], todo[i + 1]
        puntos = np.frombuffer(todo, np.uint8, 2 * n, i + 2).reshape(n, 2).astype(float)
        estados = np.frombuffer(todo, np.uint8, n, i + 2 + 2 * n)
        dibujos.append((cosa, puntos, estados))
        i += 2 + 3 * n
    return dibujos


def lee_nombres():
    """Los de las cosas, en el orden en que las numera la red."""
    with open(DIBUJO + "primera-red/pesos.js") as f:
        codigo = f.read()
    desde = codigo.index("ES:[") + 3
    return json.loads(codigo[desde : codigo.index("]", desde) + 1])


def largo(puntos, estados):
    """Lo que mide el trazo, sin contar los saltos de uno a otro."""
    return sum(
        math.hypot(*(puntos[i] - puntos[i - 1]))
        for i in range(1, len(puntos))
        if estados[i] != EMPIEZA
    )


def puntos_del_comienzo(puntos, estados):
    """Cuántos puntos tienen los primeros trazos enteros que hagan entre el 30 y el 70 % del dibujo.
    None si no los hay, o si tiene menos de tres trazos o demasiados puntos."""
    inicios = [i for i in range(len(estados)) if estados[i] == EMPIEZA]
    if len(inicios) < 3 or len(estados) > 110:
        return None
    entero = largo(puntos, estados)
    for corte in inicios[1:]:
        parte = largo(puntos[:corte], estados[:corte])
        if parte >= 0.3 * entero:
            return corte if parte <= 0.7 * entero else None
    return None


def para_la_red(puntos, estados):
    """[x, y, si empieza trazo], centrado en la hoja y con 170 de lado mayor."""
    desde, hasta = puntos.min(0), puntos.max(0)
    escala = 170 / max((hasta - desde).max(), 1)
    margen = 6 + 0.5 * (244 - (hasta - desde) * escala)
    return [
        [
            round(float((x - desde[0]) * escala + margen[0]), 1),
            round(float((y - desde[1]) * escala + margen[1]), 1),
            int(estado == EMPIEZA),
        ]
        for (x, y), estado in zip(puntos, estados)
    ]


def de_personas():
    """De cada cosa sorteada, el primer dibujo, en orden sorteado, que tenga un buen comienzo."""
    dibujos = lee_examen()
    nombres = lee_nombres()
    comienzos = []
    for nombre in azar.sample([cosa for cosa in COSAS if cosa in nombres], DE_PERSONAS):
        numero = nombres.index(nombre)
        suyos = [dibujo for dibujo in dibujos if dibujo[0] == numero]
        azar.shuffle(suyos)
        for _, puntos, estados in suyos:
            corte = puntos_del_comienzo(puntos, estados)
            if corte is None:
                continue
            entero = para_la_red(puntos, estados)
            comienzos.append(
                dict(
                    n="persona-" + nombre,
                    tipo="persona",
                    queria=nombre,
                    red=entero[:corte],
                    entero=entero,
                )
            )
            break
    return comienzos


# ---------- los míos ----------
# formas básicas con tamaño, sitio, giro, cierre imperfecto y temblor al azar
def arco(centro_x, centro_y, radio_x, radio_y, desde, hasta, n=70):
    """De una elipse, entre dos ángulos en radianes."""
    angulos = [desde + (hasta - desde) * i / n for i in range(n + 1)]
    return [(centro_x + radio_x * math.cos(a), centro_y + radio_y * math.sin(a)) for a in angulos]


def linea(*vertices):
    """Una línea quebrada, con 16 puntos en cada tramo."""
    puntos = []
    for (x0, y0), (x1, y1) in zip(vertices, vertices[1:]):
        puntos += [(x0 + (x1 - x0) * k / 16, y0 + (y1 - y0) * k / 16) for k in range(16)]
    return puntos + [vertices[-1]]


def ondas():
    """Tres, para el temblor: cuánto se aparta, a qué ritmo y desde dónde empieza."""
    return [
        (azar.uniform(0.6, 2.2), azar.uniform(0.03, 0.22), azar.uniform(0, 6.28)) for _ in range(3)
    ]


def tiembla(trazos):
    """Los gira, los escala y los mueve a todos igual, y a cada uno le pone su temblor."""
    giro = azar.uniform(-0.12, 0.12)
    escala = azar.uniform(0.85, 1.12)
    mueve_x, mueve_y = azar.uniform(-12, 12), azar.uniform(-12, 12)
    dentro = lambda v: min(250, max(6, v))
    temblados = []
    for trazo in trazos:
        ondas_x, ondas_y = ondas(), ondas()
        puntos = []
        for i, (x, y) in enumerate(trazo):
            x += sum(cuanto * math.sin(ritmo * i + desde) for cuanto, ritmo, desde in ondas_x)
            y += sum(cuanto * math.sin(ritmo * i + desde) for cuanto, ritmo, desde in ondas_y)
            u, v = (x - 128) * escala, (y - 128) * escala  # desde el centro de la hoja
            puntos.append(
                [
                    dentro(128 + u * math.cos(giro) - v * math.sin(giro) + mueve_x),
                    dentro(128 + u * math.sin(giro) + v * math.cos(giro) + mueve_y),
                ]
            )
        temblados.append(puntos)
    return temblados


MIOS = {
    "cara": [arco(128, 128, 75, 80, -1.5, 4.95)],
    "gato": [
        arco(128, 145, 60, 55, -1.2, 5.2),
        linea((82, 110), (78, 60), (112, 92)),
        linea((146, 92), (178, 58), (176, 112)),
    ],
    "bicicleta": [arco(68, 160, 36, 36, 0, 6.4), arco(186, 160, 36, 36, 0.4, 6.6)],
    "casa": [
        linea((70, 205), (70, 120), (186, 120), (186, 205), (70, 205)),
        linea((60, 122), (128, 60), (196, 122)),
    ],
    "pez": [arco(120, 128, 68, 36, 0.25, 6.0)],
    "coche": [
        linea(
            (40, 165),
            (40, 130),
            (80, 125),
            (100, 90),
            (160, 90),
            (182, 125),
            (220, 130),
            (220, 165),
            (40, 165),
        )
    ],
    "flor": [arco(128, 90, 16, 16, 0, 6.4), linea((128, 106), (126, 215))],
    "árbol": [linea((112, 215), (114, 140)), linea((142, 215), (140, 142))],
    "barco": [linea((50, 160), (75, 200), (180, 200), (206, 160), (50, 160))],
    "corazón": [
        linea((128, 200), (60, 120))
        + arco(94, 105, 36, 34, 2.7, 6.1)
        + arco(162, 105, 36, 34, 3.3, 6.7)
    ],
    "estrella": [linea((128, 45), (150, 190))],
    "sol": [arco(128, 128, 38, 38, 0, 6.35)],
    "persona": [arco(128, 70, 24, 24, -1.4, 5.0), linea((128, 95), (128, 165))],
    "perro": [arco(110, 140, 60, 32, 0, 6.3), arco(185, 100, 26, 24, 2.6, 8.7)],
    "taza": [linea((75, 90), (82, 190), (165, 190), (172, 90), (75, 90))],
    "pájaro": [arco(128, 130, 52, 32, 0.3, 6.2), arco(188, 98, 20, 18, 2, 8.1)],
}


if __name__ == "__main__":
    comienzos = de_personas()
    for nombre, trazos in MIOS.items():
        mio = dict(n="mio-" + nombre, tipo="mio", queria=nombre, trazos=tiembla(trazos))
        comienzos.append(mio)
    with open("reservados-crudo.json", "w") as f:
        json.dump(comienzos, f, ensure_ascii=False)
    print(len(comienzos), [comienzo["n"] for comienzo in comienzos])
