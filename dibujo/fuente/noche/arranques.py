"""Comienzos de dibujo, para que la red los termine y los revisores pongan nota a los finales.

    python3 arranques.py salida.json semilla personas red figuras
    python3 arranques.py ar1.json 1 3400 1300 300

    personas   dibujos de una persona, enteros, para compararlos con los de la red
    red        comienzos de dibujos de personas, que terminará la red
    figuras    comienzos hechos a regla y con algo de temblor, que también terminará la red

Lee clases.py y los dibujos de aprender, trabajo/npz/<clase>.npz (los hace prep.py). Deja una lista
con un objeto por comienzo:
    t   "persona" o "red"
    c   la clase, de 0 a 255; -1 en las figuras
    i   qué dibujo de los de su clase es; las figuras no lo llevan
    b   los puntos del comienzo, [x, y, empieza trazo]
    p   los que puso después la persona; las figuras no lo llevan
"""

import json
import sys

import numpy as np

sys.path.insert(0, "trabajo/")
from clases import EN

# Lo que más se dibuja: la mitad de los comienzos de personas sale de aquí
CORRIENTES = (
    "house;barn;face;cat;dog;bicycle;motorbike;car;fish;tree;palm tree;flower;sun;star;person;"
    "heart;sailboat;airplane;bus;truck;train;rabbit;bird;duck;elephant;pig;cup;clock;umbrella;"
    "ice cream;snowman;skull;wheel;apple;pizza;castle;church;eye;hand;butterfly;whale;giraffe;"
    "horse;penguin;owl;spider;robot;table;chair;guitar;rocket;moon;mountain;cloud;boat;ladder;key"
).split(";")
CORRIENTES = [EN.index(nombre) for nombre in CORRIENTES if nombre in EN]

APARTADOS = 1000  # los últimos dibujos de cada clase son para los exámenes: no se tocan
MARGEN = 6  # del lienzo, que mide 256 de lado
HUECO = 244  # lo que queda entre los dos márgenes
MAX_PUNTOS = 100
CLASES_ABIERTAS = 4  # cuántas se tienen a la vez en memoria


def coloca(xy, azar):
    """Lleva un dibujo a un tamaño y a un sitio del lienzo como los que usaría un visitante."""
    minimo, maximo = xy.min(0), xy.max(0)
    medidas = (maximo - minimo).astype(float)
    escala = azar.uniform(110, 215) / max(medidas.max(), 1)
    medidas = medidas * escala
    sitio = 0.5 + (azar.random(2) - 0.5) * 0.5  # 0, pegado a un margen; 1, al otro
    return (xy - minimo) * escala + MARGEN + sitio * (HUECO - medidas)


# ---------- dibujos de personas ----------

abiertas = {}  # por clase: puntos, pluma y dónde empieza cada dibujo


def dibujos_de(clase):
    if clase not in abiertas:
        datos = np.load(f"trabajo/npz/{clase}.npz")
        principios = np.concatenate([[0], np.cumsum(datos["L"].astype(np.int64))])
        abiertas[clase] = (datos["X"], datos["P"], principios)
    return abiertas[clase]


def dibujo_de_persona(azar, clase):
    """Uno al azar, ya colocado: sus puntos, cuáles empiezan trazo y su número en la clase."""
    puntos, pluma, principios = dibujos_de(clase)
    cual = azar.integers(len(principios) - 1 - APARTADOS)
    desde, hasta = principios[cual], principios[cual + 1]
    xy = puntos[desde:hasta].astype(float)
    empieza = (pluma[desde:hasta] == 1).astype(int)
    empieza[0] = 1
    return coloca(xy, azar), empieza, int(cual)


def donde_corta(xy, empieza, azar):
    """Cuántos puntos habría hecho ya el visitante: uno o dos trazos, o una parte del dibujo."""
    puntos = len(empieza)
    finales = np.nonzero(empieza)[0].tolist() + [puntos]  # finales[k]: lo que ocupan k trazos
    suerte = azar.random()
    if suerte < 0.4 or len(finales) < 3:
        corte = finales[1]
    elif suerte < 0.7:
        corte = finales[2]
    else:  # entre el 20 y el 55 % de lo pintado
        pasos = np.hypot(*(xy[1:] - xy[:-1]).T) * (empieza[1:] == 0)
        pintado = np.r_[0, np.cumsum(pasos)]
        corte = int((pintado <= azar.uniform(0.2, 0.55) * pintado[-1]).sum())
    if corte >= puntos:
        corte = max(2, int(puntos * azar.uniform(0.4, 0.75)))
    return max(2, min(corte, puntos - 1))


# ---------- figuras a regla ----------
# Cada una recibe el azar y su tamaño, en puntos del lienzo, y devuelve una lista de trazos. El
# orden en que gastan el azar fija qué sale con cada semilla: no se puede cambiar


def elipse(cx, cy, radio_x, radio_y, azar, puntos=None, inicio=None, arco=2 * np.pi):
    """Centro, radios, cuántos puntos, por qué ángulo empieza y cuánto recorre, en radianes.

    Hacia qué lado gira sale al azar.
    """
    puntos = puntos or int(azar.integers(11, 18))
    inicio = inicio if inicio is not None else azar.uniform(0, 6.28)
    angulos = inicio + np.linspace(0, arco, puntos) * azar.choice([-1, 1])
    return np.c_[cx + radio_x * np.cos(angulos), cy + radio_y * np.sin(angulos)]


def caja(cx, cy, medio_ancho, medio_alto):
    izquierda, derecha = cx - medio_ancho, cx + medio_ancho
    arriba, abajo = cy - medio_alto, cy + medio_alto
    esquinas = [[izquierda, arriba], [derecha, arriba], [derecha, abajo], [izquierda, abajo]]
    return esquinas + esquinas[:1]


def circulo(azar, tam):
    return [elipse(128, 128, tam, tam * azar.uniform(0.9, 1.1), azar)]


def dos_ruedas(azar, tam):
    radio = tam * 0.5
    separadas = radio * azar.uniform(2.6, 3.6)
    primera = elipse(128 - separadas / 2, 150, radio, radio, azar)
    segunda = elipse(128 + separadas / 2, 150, radio * azar.uniform(0.9, 1.1), radio, azar)
    return [primera, segunda]


def casa_de_un_trazo(azar, tam):
    ancho, alto = tam * azar.uniform(0.8, 1.2), tam * azar.uniform(0.6, 1)
    return [
        [
            [128 - ancho, 210],
            [128 - ancho, 210 - alto],
            [128, 210 - alto - tam * azar.uniform(0.6, 1)],
            [128 + ancho, 210 - alto],
            [128 + ancho, 210],
            [128 - ancho, 210],
        ]
    ]


def casa_con_tejado(azar, tam):
    ancho, alto = tam, tam * azar.uniform(0.7, 1)
    paredes = [
        [128 - ancho, 210 - alto],
        [128 - ancho, 210],
        [128 + ancho, 210],
        [128 + ancho, 210 - alto],
        [128 - ancho, 210 - alto],
    ]
    tejado = [
        [128 - ancho * 1.1, 210 - alto],
        [128, 210 - alto - tam * 0.8],
        [128 + ancho * 1.1, 210 - alto],
    ]
    return [paredes, tejado]


def cabeza_con_orejas(azar, tam):
    orejas = [
        [
            [128 + lado * tam * 0.8, 145 - tam * 0.6],
            [128 + lado * tam * 0.75, 145 - tam * 1.45],
            [128 + lado * tam * 0.25, 145 - tam * 0.97],
        ]
        for lado in (-1, 1)
    ]
    return [elipse(128, 145, tam, tam * 0.95, azar)] + orejas


def ovalo(azar, tam):
    return [elipse(128, 128, tam * 1.2, tam * 0.65, azar)]


def zigzag(azar, tam):
    n = int(azar.integers(5, 9))
    return [[[40 + i * 170 / (n - 1), 128 + (tam * 0.6) * (1 if i % 2 else -1)] for i in range(n)]]


def triangulo(azar, tam):
    return [[[128, 60], [128 + tam, 60 + tam * 1.6], [128 - tam, 60 + tam * 1.6], [128, 60]]]


def rectangulo(azar, tam):
    return [caja(128, 128, tam, tam * azar.uniform(0.6, 1))]


def dos_rayas_de_pie(azar, tam):
    return [[[118, 120], [118, 230]], [[140, 120], [140, 230]]]


def medio_circulo(azar, tam):
    """El de arriba o el de abajo, según hacia dónde gire elipse()."""
    return [elipse(128, 190, tam * 1.2, tam * 1.1, azar, inicio=np.pi, arco=np.pi)]


def cara_con_ojos(azar, tam):
    return [elipse(128, 128, tam, tam, azar)] + [
        elipse(128 + lado * tam * 0.38, 128 - tam * 0.25, tam * 0.1, tam * 0.1, azar, puntos=7)
        for lado in (-1, 1)
    ]


def coche_sin_ruedas(azar, tam):
    return [
        [
            [40, 170],
            [70, 120],
            [95, 115],
            [115, 80],
            [165, 80],
            [185, 118],
            [220, 125],
            [222, 168],
            [40, 170],
        ]
    ]


def cabeza_y_cuerpo(azar, tam):
    """Un círculo y una raya hacia abajo."""
    radio = tam * 0.42
    return [elipse(128, 80, radio, radio, azar), [[128, 80 + radio], [128, 180]]]


def corazon(azar, tam):
    trazo = []
    for a in np.linspace(0, 2 * np.pi, 22):
        alto = 13 * np.cos(a) - 5 * np.cos(2 * a) - 2 * np.cos(3 * a) - np.cos(4 * a)
        trazo.append([128 + tam * np.sin(a) ** 3, 120 - tam * 0.06 * alto])
    return [trazo]


def ola(azar, tam):
    x = np.linspace(30, 226, 14)
    return [np.c_[x, 128 + tam * 0.3 * np.sin(x / tam * 1.6)]]


def raya_de_pie(azar, tam):
    return [[[128, 30], [128, 226]]]


def cuerpo_y_cabeza(azar, tam):
    """De un animal: un óvalo grande y otro pequeño arriba, a su derecha."""
    return [
        elipse(128, 150, tam * 0.8, tam * 0.7, azar),
        elipse(128 + tam * 0.85, 150 - tam * 0.75, tam * 0.42, tam * 0.4, azar),
    ]


def espiral(azar, tam):
    giro = np.linspace(0, azar.uniform(3, 6) * np.pi, 26)
    radio = tam * giro / giro[-1]
    return [np.c_[128 + radio * np.cos(giro), 128 + radio * np.sin(giro)]]


def luna(azar, tam):
    """Entera o a medio hacer: al menos, la curva de fuera."""
    giro = np.linspace(-2.2, 2.2, 12)
    vuelta = giro[::-1]
    fuera = np.c_[128 + tam * np.cos(giro), 128 + tam * np.sin(giro)]
    dentro = np.c_[
        128 - tam * 0.25 + tam * 0.75 * np.cos(vuelta),
        128 + tam * 0.82 * np.sin(vuelta),
    ]
    entera = np.r_[fuera, dentro, fuera[:1]]
    return [entera[: int(azar.integers(12, 26))]]


def estrella(azar, tam):
    giro = -np.pi / 2 + np.arange(6) * 4 * np.pi / 5
    return [np.c_[128 + tam * np.cos(giro), 128 + tam * np.sin(giro)]]


def nube(azar, tam):
    bultos = int(azar.integers(4, 8))
    trazo = []
    for centro in np.linspace(0, 2 * np.pi, bultos, endpoint=False):
        giro = centro + np.linspace(-1.3, 1.3, 5)
        x = 128 + tam * 1.2 * np.cos(centro) + tam * 0.45 * np.cos(giro)
        y = 128 + tam * 0.6 * np.sin(centro) + tam * 0.4 * np.sin(giro)
        trazo.append(np.c_[x, y])
    return [np.concatenate(trazo)]


def coche_con_ruedas(azar, tam):
    """Con ninguna, con una o con las dos."""
    ancho = tam * 1.2
    carroceria = [
        [128 - ancho, 150],
        [128 - ancho * 0.9, 125],
        [128 - ancho * 0.45, 120],
        [128 - ancho * 0.25, 92],
        [128 + ancho * 0.4, 92],
        [128 + ancho * 0.6, 120],
        [128 + ancho, 126],
        [128 + ancho, 152],
        [128 - ancho, 150],
    ]
    ruedas = [
        elipse(128 + lado * ancho * 0.55, 155, tam * 0.22, tam * 0.22, azar, puntos=9)
        for lado in (-1, 1)
    ]
    return [carroceria] + ruedas[: int(azar.integers(0, 3))]


def barco(azar, tam):
    ancho = tam * 1.1
    casco = [
        [128 - ancho, 140],
        [128 - ancho * 0.65, 185],
        [128 + ancho * 0.65, 185],
        [128 + ancho, 140],
        [128 - ancho, 140],
    ]
    mastil = [[128, 140], [128, 60]]
    return [casco] + ([mastil] if azar.random() < 0.5 else [])


def cucurucho(azar, tam):
    return [[[128 - tam * 0.5, 120], [128, 215], [128 + tam * 0.5, 120], [128 - tam * 0.5, 120]]]


def gafas(azar, tam):
    radio = tam * 0.5
    return [
        elipse(128 - radio * 1.25, 128, radio, radio * 0.9, azar),
        elipse(128 + radio * 1.25, 128, radio, radio * 0.9, azar),
        [[128 - radio * 0.25, 124], [128 + radio * 0.25, 124]],
    ]


def muneco_de_nieve(azar, tam):
    """De dos bolas o de tres."""
    radio = tam * 0.7
    bolas = [
        elipse(128, 175, radio, radio, azar),
        elipse(128, 175 - radio * 1.65, radio * 0.68, radio * 0.66, azar),
    ]
    if azar.random() < 0.5:
        bolas.append(elipse(128, 175 - radio * 2.7, radio * 0.45, radio * 0.45, azar))
    return bolas


def flor(azar, tam):
    """El centro y de uno a tres pétalos."""
    radio = tam * 0.3
    giros = np.arange(int(azar.integers(1, 4))) * 1.1 + azar.uniform(0, 6)
    centro = elipse(128, 110, radio, radio, azar, puntos=10)
    petalos = [
        elipse(
            128 + radio * 2 * np.cos(giro),
            110 + radio * 2 * np.sin(giro),
            radio,
            radio,
            azar,
            puntos=9,
        )
        for giro in giros
    ]
    return [centro] + petalos


def monigote(azar, tam):
    """Cabeza y cuerpo; la mitad de las veces, también los brazos."""
    radio = tam * 0.35
    cabeza = elipse(128, 70, radio, radio, azar)
    cuerpo = [[128, 70 + radio], [128, 165]]
    brazos = [[128 - tam * 0.6, 115], [128, 105], [128 + tam * 0.6, 115]]
    return [cabeza, cuerpo] + [brazos][: int(azar.integers(0, 2))]


def montanas(azar, tam):
    cimas = int(azar.integers(2, 4))
    lados = enumerate(np.linspace(30, 226, 2 * cimas + 1))
    return [[[x, 200 if i % 2 == 0 else azar.uniform(70, 130)] for i, x in lados]]


def vaso(azar, tam):
    """La mitad de las veces, con la boca."""
    ancho = tam * 0.6
    lados = [
        [128 - ancho, 90],
        [128 - ancho * 0.9, 90 + tam * 1.1],
        [128 + ancho * 0.9, 90 + tam * 1.1],
        [128 + ancho, 90],
    ]
    return [lados] + ([elipse(128, 90, ancho, ancho * 0.25, azar)] if azar.random() < 0.5 else [])


def paraguas(azar, tam):
    """La tela es la mitad de arriba o, si elipse() gira hacia el otro lado, la de abajo."""
    tela = elipse(128, 140, tam * 1.2, tam, azar, inicio=np.pi, arco=np.pi)
    return [tela, [[128, 140], [128, 215]]]


def marco(azar, tam):
    ancho, alto = tam * 1.1, tam * 0.8
    dentro = azar.uniform(0.4, 0.75)
    return [caja(128, 128, ancho, alto), caja(128, 128, ancho * dentro, alto * dentro)]


def ovalo_con_patas(azar, tam):
    patas = int(azar.integers(1, 5))
    cuerpo = elipse(128, 120, tam * 1.1, tam * 0.6, azar)
    trazos = [cuerpo]
    for i in range(patas):
        x = 128 - tam * 0.7 + i * tam * 0.46
        trazos.append([[x, 120 + tam * 0.52], [x, 120 + tam * 1.2]])
    return trazos


def joroba(azar, tam):
    x = np.linspace(0, 1, 12)
    y = 150 - tam * 0.8 * np.sin(np.pi * np.minimum(1, x * 1.15))
    return [np.c_[128 - tam * 1.2 + x * tam * 2.2, y]]


def cruz(azar, tam):
    return [[[128, 60], [128, 200]], [[128 - tam * 0.8, 110], [128 + tam * 0.8, 110]]]


def garabato(azar, tam):
    n = int(azar.integers(8, 20))
    rumbo = np.cumsum(azar.normal(0, 0.5, n)) + azar.uniform(0, 6.3)
    return [np.cumsum(np.c_[np.cos(rumbo), np.sin(rumbo)] * azar.uniform(8, 18), 0)]


LETRAS = [
    [[80, 70], [128, 190], [176, 70]],  # V
    [[90, 60], [90, 190], [170, 190]],  # L
    [[170, 70], [110, 75], [100, 115], [150, 135], [160, 175], [95, 190]],  # S
    [[80, 190], [80, 70], [128, 130], [176, 70], [176, 190]],  # M
]


def letra(azar, tam):
    return [LETRAS[int(azar.integers(4))]]


def poligono(azar, tam):
    """De cinco a siete lados desiguales."""
    n = int(azar.integers(5, 8))
    giro = np.linspace(0, 2 * np.pi, n, endpoint=False)
    radio = tam * azar.uniform(0.7, 1.2, n)
    puntas = np.c_[128 + radio * np.cos(giro), 128 + radio * np.sin(giro)]
    return [np.r_[puntas, puntas[:1]]]


def dos_rayas_tumbadas(azar, tam):
    return [[[50, 100], [206, 100]], [[50, 100 + tam * 0.6], [206, 100 + tam * 0.6]]]


def circulo_pequeno(azar, tam):
    return [elipse(128, 128, tam * 0.3, tam * 0.3, azar, puntos=10)]


def escalones(azar, tam):
    n = int(azar.integers(3, 6))
    return [[[60 + (i // 2) * 150 / n, 200 - ((i + 1) // 2) * 130 / n] for i in range(2 * n)]]


# El orden también cuenta: el azar elige por el puesto
FIGURAS = (
    circulo,
    dos_ruedas,
    casa_de_un_trazo,
    casa_con_tejado,
    cabeza_con_orejas,
    ovalo,
    zigzag,
    triangulo,
    rectangulo,
    dos_rayas_de_pie,
    medio_circulo,
    cara_con_ojos,
    coche_sin_ruedas,
    cabeza_y_cuerpo,
    corazon,
    ola,
    raya_de_pie,
    cuerpo_y_cabeza,
    espiral,
    luna,
    estrella,
    nube,
    coche_con_ruedas,
    barco,
    cucurucho,
    gafas,
    muneco_de_nieve,
    flor,
    monigote,
    montanas,
    vaso,
    paraguas,
    marco,
    ovalo_con_patas,
    joroba,
    cruz,
    garabato,
    letra,
    poligono,
    dos_rayas_tumbadas,
    circulo_pequeno,
    escalones,
)
VIEJAS = False  # con True, solo las 18 primeras


def figura(azar):
    """Una figura al azar, con temblor de mano y colocada: sus puntos y cuáles empiezan trazo."""
    temblor = azar.choice([0, 1.2, 2.5])  # desviación típica, en puntos del lienzo
    cual = int(azar.integers(18 if VIEJAS else len(FIGURAS)))
    trazos = FIGURAS[cual](azar, azar.uniform(40, 85))
    trazos = [np.array(trazo, float) for trazo in trazos]
    xy = np.concatenate([trazo + azar.normal(0, temblor, trazo.shape) for trazo in trazos])
    empieza = np.concatenate([[1] + [0] * (len(trazo) - 1) for trazo in trazos])
    return coloca(xy, azar), empieza


# ---------- la lista ----------


def en_lista(xy, empieza):
    """[x, y, empieza trazo] por punto, dentro del lienzo y con un decimal."""
    dentro = np.clip(xy, 0, 255.9)
    return [[round(float(x), 1), round(float(y), 1), int(e)] for (x, y), e in zip(dentro, empieza)]


def clase_al_azar(azar):
    return int(azar.choice(CORRIENTES)) if azar.random() < 0.5 else int(azar.integers(256))


def haz_comienzos(azar, personas, red, figuras):
    comienzos = []
    # por clases, para no abrir dos veces el mismo fichero
    clases = sorted(clase_al_azar(azar) for _ in range(personas + red))
    es_de_persona = np.zeros(personas + red, int)
    es_de_persona[azar.permutation(personas + red)[:personas]] = 1
    for clase, de_persona in zip(clases, es_de_persona):
        if len(abiertas) >= CLASES_ABIERTAS:
            abiertas.clear()
        while True:
            xy, empieza, cual = dibujo_de_persona(azar, clase)
            if 4 < len(empieza) <= MAX_PUNTOS:
                break
        corte = donde_corta(xy, empieza, azar)
        puntos = en_lista(xy, empieza)
        quien = "persona" if de_persona else "red"
        comienzos.append(dict(t=quien, c=clase, i=cual, b=puntos[:corte], p=puntos[corte:]))
    for _ in range(figuras):
        xy, empieza = figura(azar)
        comienzos.append(dict(t="red", c=-1, b=en_lista(xy, empieza)))
    return comienzos


if __name__ == "__main__":
    comienzos = haz_comienzos(np.random.default_rng(int(sys.argv[2])), *map(int, sys.argv[3:6]))
    with open(sys.argv[1], "w") as f:
        json.dump(comienzos, f)
    print(len(comienzos))
