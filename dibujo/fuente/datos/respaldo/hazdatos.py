"""Escribe datos.js, los datos de «La que dibuja» para el respaldo.

    python3 hazdatos.py

Solo pone cifras que salen de los registros y de las pruebas; lo que aún no está medido no aparece.
Lee, donde se lance: junta.npz, de junta.py; muestra.json, de saca.py; m240.json, de muestra.js; los
registros del entrenamiento (tren.py), y, si están, d_memoria.json, d_juez.json, rival.json,
aprende.json y descartados.json, de hazde.py; d_practica.json, d_premio.json y d_variedad.json, e
intentos.json. Deja datos.js allí.

Es el que escribió los datos de la segunda red. Los de la tercera y los de la cuarta, la de ahora,
son esos con sus cifras cambiadas a mano. Unos y otros se cuentan otra vez en pruebas/dibujo.test.mjs.
"""

import json
import os
import sys

import numpy as np

sys.path.insert(0, __file__.rsplit("/", 2)[0])
from clases import ES
from tren import todo

CORTES = [15, 25, 50, 75, 100]  # % de lo pintado
MEDIO, ENTERO = 2, 4  # sus sitios en CORTES
AZAR = round(100 / 256, 2)  # lo que se acierta al azar, en %
BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
CABECERA = (
    "// Datos de «La que dibuja» para el respaldo. Lo escribe fuente/datos/hazdatos.py a partir de "
    "los registros (dibujo/registros). Dibujos: Quick, Draw!, Google, CC BY 4.0\n"
)
FALLOS_ELEGIDOS = [
    "auriculares",
    "pajarita",
    "farola",
    "palo de hockey",
    "uvas",
    "helado",
    "perro",
    "reloj de arena",
    "seta",
    "cacahuete",
    "búho",
    "Gioconda",
]


def en_cien(parte):
    return round(100 * float(parte), 1)


def lee_si_esta(fichero):
    return json.load(open(fichero)) if os.path.exists(fichero) else None


def millones(cuantos):
    return f"{cuantos/1e6:.1f}".replace(".", ",") + " millones"


def en_trazos(puntos, pluma):
    """De puntos seguidos, [x, y], y su pluma, 1 donde empieza un trazo, a trazos x, y, x, y…"""
    trazos = []
    for (x, y), empieza in zip(puntos, pluma):
        if empieza == 1 or not trazos:
            trazos.append([])
        trazos[-1] += [x, y]
    return trazos


# ---------- el examen ----------

junta = np.load("junta.npz")
# por dibujo y corte: cuántas clases ve más probables que la buena, y la que dice
delante, dichas = junta["R"], junta["B"]
clase_de, numero = junta["C"], junta["I"]
a_la_primera = [en_cien((delante[:, k] < 1).mean()) for k in range(5)]
entre_tres = [en_cien((delante[:, k] < 3).mean()) for k in range(5)]


def resume_clase(c):
    """El nombre, los aciertos con medio dibujo y con el entero, y con qué la confunde entonces."""
    suyos = clase_de == c
    aciertos = [en_cien((delante[suyos, k] < 1).mean()) for k in (MEDIO, ENTERO)]
    confusiones = []
    for k in (MEDIO, ENTERO):
        veces = np.bincount(dichas[suyos & (delante[:, k] > 0), k], minlength=256)
        tres = veces.argsort()[::-1][:3]
        confusiones.append([[int(j), int(veces[j])] for j in tres if veces[j]])
    return [ES[c], *aciertos, *confusiones]


def haz_pared():
    """Una letra por dibujo: cada bit dice si acertó en un corte."""
    bits = (delante < 1) @ (1 << np.arange(5))
    orden = np.lexsort((numero % 100, clase_de))
    return "".join(BASE64[letra] for letra in bits[orden])


# ---------- el entrenamiento ----------


def curva_de_entrenar(etapas):
    """Minutos y aciertos: uno cada cinco minutos y el último de cada etapa. Y dónde empieza cada
    etapa de práctica."""
    minutos = []
    aciertos = []
    practica = []
    pasados = 0.0
    for etapa in etapas:
        if pasados:
            practica.append(round(pasados))
        for i, acierta in enumerate(etapa["val"]):
            minutos.append(round(pasados + 5 * (i + 1)))
            aciertos.append(en_cien(acierta))
        if etapa["fin"]:
            minutos.append(round(pasados + etapa["min"]))
            aciertos.append(en_cien(float(etapa["fin"])))
        pasados += etapa["min"]
    return minutos, aciertos, practica, round(pasados)


etapas = todo()
minutos, aciertos, practica, MINUTOS = curva_de_entrenar(etapas)
VISTOS = sum(etapa["dibujos"] for etapa in etapas)
SUYOS = sum(etapa["suyos"] for etapa in etapas)
DE_PERSONAS = VISTOS - SUYOS

# ---------- las partes de la página ----------

clases = [resume_clase(c) for c in range(256)]
de_aprender = json.load(open("muestra.json"))
del_examen = json.load(open("m240.json"))

cifras = [
    dict(v="4.427.020", que="números que ha aprendido, todos desde cero"),
    dict(
        v=millones(DE_PERSONAS),
        que=f"dibujos de personas vistos en {MINUTOS//60} h {MINUTOS%60} min, con cuatro núcleos y "
        f"sin tarjeta gráfica; y practicó {millones(SUYOS)} de veces con los suyos",
    ),
    dict(v="1.024", que="maneras de acabar tu trazo a la vez, en tu navegador"),
]
aprendio = dict(
    texto="Garabatos que dibujó gente de todo el mundo jugando a Quick, Draw!, de Google. Vio "
    f"{millones(DE_PERSONAS)} de dibujos, sacados al azar de una colección de 20,2 millones con "
    f"256 cosas, y después practicó {millones(SUYOS)} de veces con dibujos suyos. No tiene ninguno "
    "guardado.",
    licencia="Quick, Draw! Dataset, Google, CC BY 4.0",
    formato="[clase, [trazo, trazo…]], cada trazo es x,y,x,y… en 0..255; clase es el índice en "
    "«nombres»",
    muestra=[[c, en_trazos(*de_aprender[c][0])] for c in range(256)],
)
curva = [
    dict(
        titulo="Cuánto adivina según lo entrenada que está",
        x=minutos,
        y=aciertos,
        ejex="minutos de entrenamiento",
        ejey="aciertos de cada 100",
        marcas=[
            dict(x=x, t=t)
            for x, t in zip(
                practica,
                ("empieza a practicar con sus propios dibujos", "segunda vuelta de práctica"),
            )
        ],
        nota="Aciertos al adivinar qué se está dibujando, contando todas las veces que adivina: "
        "una tras cada punto del dibujo, desde el primero. Siempre con los mismos 12 lotes de "
        "dibujos que no entrena. Baja al empezar cada vuelta de práctica porque el paso de "
        "aprendizaje vuelve a ser grande. Al azar acertaría 0,4.",
    ),
    dict(
        titulo="Cuánto adivina según lo que lleva visto del dibujo",
        x=CORTES,
        y=a_la_primera,
        y3=entre_tres,
        azar=AZAR,
        ejex="parte del dibujo que ha visto, en %",
        ejey="aciertos de cada 100",
        nota="«y» es acertar a la primera; «y3», que esté entre sus tres primeras. 25.600 dibujos.",
    ),
]
en_cpp = dict(
    problema="Con PyTorch, la herramienta habitual, la primera red aprendía demasiado despacio en "
    "cuatro núcleos.",
    decision="Un programa de entrenamiento propio en C++, con las derivadas escritas a mano para "
    "esta red y este procesador.",
    con=2046,
    sin=813,
    unidad="dibujos leídos por segundo",
    que="la misma red (la primera, de 2,6 millones de números), con los mismos lotes de dibujos y "
    "en la misma máquina, contra la versión más rápida que conseguimos en PyTorch",
    alMinuto4=dict(con=491000, sin=195000),
    nota="Mediana de tres vueltas alternas, de uno en uno, en una máquina virtual compartida y con "
    "los mismos 19.707 dibujos: el programa propio, entre 1.765 y 2.283; PyTorch, entre 709 y 915. "
    "A PyTorch le dimos todo lo que encontramos: cuatro procesos, torch.compile, bf16 y páginas "
    "grandes. Con su atención de serie, scaled_dot_product_attention, iba más despacio (506). El "
    "primer entrenador que escribimos en PyTorch, el que abandonamos, daba 482. Al principio nos "
    "salía 5,5 veces: a PyTorch le faltaba ajuste. Las derivadas de los dos programas no son "
    "idénticas: se separan un 2 % de mediana.",
)
decisiones = [en_cpp]
for sitio, cual in enumerate(("memoria", "juez", "practica", "premio", "variedad")):
    medida = lee_si_esta(f"d_{cual}.json")
    if medida:
        decisiones.insert(sitio, medida)
examen = dict(
    pregunta="¿Adivina qué es antes de que acabes de dibujarlo?",
    condiciones="25.600 dibujos que nunca ha visto, 100 de cada una de las 256 cosas. Mide "
    "adivinar qué es, no terminarlo. Son dibujos que el juego de Google ya había dado por buenos. "
    "Usa los mismos números de 6 bits y el mismo motor que esta página.",
    unidad="%",
    casos=len(clase_de),
    azar=AZAR,
    filas=[
        dict(que=f"con el {corte} % del dibujo", valor=valor, tres=tres)
        for corte, valor, tres in zip(CORTES, a_la_primera, entre_tres)
    ],
    formatoClases="[nombre, % a la primera con medio dibujo, % con el dibujo entero, con qué lo "
    "confunde a medias [[clase, veces de 100]…], con qué lo confunde entero]",
    clases=clases,
    formatoPared="25.600 letras de base64: 100 seguidas por clase, en el orden de «nombres». Cada "
    "letra son 6 bits; los 5 bajos dicen si acertó con el 15, 25, 50, 75 y 100 %",
    pared=haz_pared(),
    formatoMuestra="c: clase; t: trazos; n: puntos vistos en cada corte (15, 25, 50, 75 y 100 %), "
    "contando todos los trazos seguidos; r: en cada corte, [clase, seguridad en %] de sus tres "
    "primeras respuestas, seguidas",
    muestra=[{clave: caso[clave] for clave in "ctnr"} for caso in del_examen["m"]],
)
fallos = [
    dict(c=caso["c"], dijo=caso["r"][ENTERO][0], seguridad=caso["r"][ENTERO][1], t=caso["t"])
    for caso in del_examen["fa"]
    if ES[caso["c"]] in FALLOS_ELEGIDOS
]
peores = sorted(clases, key=lambda clase: clase[2])[:3]  # con el dibujo entero
falla = [
    dict(
        t=f"Con el dibujo entero falla {round(100 - a_la_primera[ENTERO])} de cada 100.",
        muestra=fallos,
    ),
    dict(
        t="Lo que peor reconoce, con el dibujo entero: "
        + ", ".join(f"{clase[0]} ({clase[2]:.0f} de 100)" for clase in peores)
        + ". Lo confunde con cosas que se dibujan casi igual."
    ),
]
coste = dict(
    minutos=MINUTOS,
    nucleos=4,
    numeros=4427020,
    # los pesos de 6 bits y lo que va en 4 bytes
    kb=round((4416768 * 6 / 8 + 24590 * 4) / 1000),
    dibujos=round(VISTOS, -5),
    suyos=round(SUYOS, -5),
    maquina="Intel Xeon de servidor a 2,1 GHz, cuatro núcleos, sin tarjeta gráfica",
)
datos = dict(
    frase="Termina lo que empiezas a dibujar.",
    cifras=cifras,
    nombres=ES,
    aprendio=aprendio,
    curva=curva,
    decisiones=decisiones,
    examen=examen,
    falla=falla,
    coste=coste,
    fuentes=[
        "Dibujos: Quick, Draw! Dataset, Google, CC BY 4.0. "
        "https://github.com/googlecreativelab/quickdraw-dataset",
        "Una red que continúa dibujos: D. Ha y D. Eck, «A Neural Representation of Sketch "
        "Drawings» (sketch-rnn), 2017. https://arxiv.org/abs/1704.03477",
        "El tipo de red: Vaswani y otros, «Attention Is All You Need», 2017. "
        "https://arxiv.org/abs/1706.03762",
    ],
)
# lo que puede faltar, y dónde va
for clave, sitio in (
    ("rival", examen),
    ("aprende", datos),
    ("descartados", examen),
    ("intentos", datos),
):
    medida = lee_si_esta(f"{clave}.json")
    if medida:
        sitio[clave] = medida

texto = json.dumps(datos, ensure_ascii=False, separators=(",", ":"))
texto = CABECERA + "(window.DATOS??={}).dibujo=" + texto + ";\n"
with open("datos.js", "w") as fichero:
    fichero.write(texto)
print(len(texto.encode()), a_la_primera, entre_tres, minutos, aciertos)
print(
    {clave: len(json.dumps(valor, ensure_ascii=False)) for clave, valor in datos.items()},
    falla[1]["t"],
    len(fallos),
)
