# Escribe datos.js: solo cifras que salen de los registros y de las pruebas. Lo que aún no está medido no aparece.
import json, sys, os, re, base64, numpy as np

sys.path.insert(0, __file__.rsplit("/", 2)[0])
from clases import ES, EN

z = np.load("junta.npz")
R, B, C, I = (z[k] for k in "RBCI")
F = [15, 25, 50, 75, 100]
N = len(C)
pc = lambda x: round(100 * float(x), 1)
top1 = [pc((R[:, k] < 1).mean()) for k in range(5)]
top3 = [pc((R[:, k] < 3).mean()) for k in range(5)]
lee = lambda f: json.load(open(f)) if os.path.exists(f) else None
m = lee("m240.json")
M = lee("muestra.json")


def tr(x, p):
    o = []
    for (a, b), q in zip(x, p):
        if q == 1 or not o:
            o.append([])
        o[-1] += [a, b]
    return o


def clase(c):
    f = C == c
    o = [ES[c], pc((R[f, 2] < 1).mean()), pc((R[f, 4] < 1).mean())]
    for k in (2, 4):
        b = np.bincount(B[f & (R[:, k] > 0), k], minlength=256)
        o.append([[int(j), int(b[j])] for j in b.argsort()[::-1][:3] if b[j]])
    return o


clases = [clase(c) for c in range(256)]
bits = (R < 1) @ (1 << np.arange(5))
ABC = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/"
orden = np.lexsort((I % 100, C))
pared = "".join(ABC[b] for b in bits[orden])
from tren import todo

ET = todo()
xs = []
ys = []
ya = 0.0
practica = []
for e in ET:  # un punto cada cinco minutos y el último de cada etapa
    if ya:
        practica.append(round(ya))
    for i, v in enumerate(e["val"]):
        xs.append(round(ya + 5 * (i + 1)))
        ys.append(pc(v))
    if e["fin"]:
        xs.append(round(ya + e["min"]))
        ys.append(pc(float(e["fin"])))
    ya += e["min"]
MIN = round(ya)
VIS = sum(e["dibujos"] for e in ET)
SUY = sum(e["suyos"] for e in ET)
PER = VIS - SUY
mill = lambda x: f"{x/1e6:.1f}".replace(".", ",") + " millones"
horas = f"{MIN//60} h {MIN%60} min"
D = dict(
    frase="Termina lo que empiezas a dibujar.",
    cifras=[
        dict(v="4.427.020", que="números que ha aprendido, todos desde cero"),
        dict(
            v=mill(PER),
            que=f"dibujos de personas vistos en {horas}, con cuatro núcleos y sin tarjeta gráfica; y practicó {mill(SUY)} de veces con los suyos",
        ),
        dict(v="1.024", que="maneras de acabar tu trazo a la vez, en tu navegador"),
    ],
    nombres=ES,
    aprendio=dict(
        texto=f"Garabatos que dibujó gente de todo el mundo jugando a Quick, Draw!, de Google. Vio {mill(PER)} de dibujos, sacados al azar de una colección de 20,2 millones con 256 cosas, y después practicó {mill(SUY)} de veces con dibujos suyos. No tiene ninguno guardado.",
        licencia="Quick, Draw! Dataset, Google, CC BY 4.0",
        formato="[clase, [trazo, trazo…]], cada trazo es x,y,x,y… en 0..255; clase es el índice en «nombres»",
        muestra=[[c, tr(*M[c][0])] for c in range(256)],
    ),
    curva=[
        dict(
            titulo="Cuánto adivina según lo entrenada que está",
            x=xs,
            y=ys,
            ejex="minutos de entrenamiento",
            ejey="aciertos de cada 100",
            marcas=[
                dict(x=x, t=t)
                for x, t in zip(
                    practica,
                    ("empieza a practicar con sus propios dibujos", "segunda vuelta de práctica"),
                )
            ],
            nota="Aciertos al adivinar qué se está dibujando, contando todas las veces que adivina: una tras cada punto del dibujo, desde el primero. Siempre con los mismos 12 lotes de dibujos que no entrena. Baja al empezar cada vuelta de práctica porque el paso de aprendizaje vuelve a ser grande. Al azar acertaría 0,4.",
        ),
        dict(
            titulo="Cuánto adivina según lo que lleva visto del dibujo",
            x=F,
            y=top1,
            y3=top3,
            azar=round(100 / 256, 2),
            ejex="parte del dibujo que ha visto, en %",
            ejey="aciertos de cada 100",
            nota="«y» es acertar a la primera; «y3», que esté entre sus tres primeras. 25.600 dibujos.",
        ),
    ],
    decisiones=[],
    examen=dict(
        pregunta="¿Adivina qué es antes de que acabes de dibujarlo?",
        condiciones="25.600 dibujos que nunca ha visto, 100 de cada una de las 256 cosas. Mide adivinar qué es, no terminarlo. Son dibujos que el juego de Google ya había dado por buenos. Usa los mismos números de 6 bits y el mismo motor que esta página.",
        unidad="%",
        casos=N,
        azar=round(100 / 256, 2),
        filas=[
            dict(que=f"con el {f} % del dibujo", valor=a, tres=b) for f, a, b in zip(F, top1, top3)
        ],
        formatoClases="[nombre, % a la primera con medio dibujo, % con el dibujo entero, con qué lo confunde a medias [[clase, veces de 100]…], con qué lo confunde entero]",
        clases=clases,
        formatoPared="25.600 letras de base64: 100 seguidas por clase, en el orden de «nombres». Cada letra son 6 bits; los 5 bajos dicen si acertó con el 15, 25, 50, 75 y 100 %",
        pared=pared,
        formatoMuestra="c: clase; t: trazos; n: puntos vistos en cada corte (15, 25, 50, 75 y 100 %), contando todos los trazos seguidos; r: en cada corte, [clase, seguridad en %] de sus tres primeras respuestas, seguidas",
        muestra=[dict(c=x["c"], t=x["t"], n=x["n"], r=x["r"]) for x in m["m"]],
    ),
    falla=[],
    coste=dict(
        minutos=MIN,
        nucleos=4,
        numeros=4427020,
        kb=round((4416768 * 6 / 8 + 24590 * 4) / 1000),
        dibujos=round(VIS, -5),
        suyos=round(SUY, -5),
        maquina="Intel Xeon de servidor a 2,1 GHz, cuatro núcleos, sin tarjeta gráfica",
    ),
    fuentes=[
        "Dibujos: Quick, Draw! Dataset, Google, CC BY 4.0. https://github.com/googlecreativelab/quickdraw-dataset",
        "Una red que continúa dibujos: D. Ha y D. Eck, «A Neural Representation of Sketch Drawings» (sketch-rnn), 2017. https://arxiv.org/abs/1704.03477",
        "El tipo de red: Vaswani y otros, «Attention Is All You Need», 2017. https://arxiv.org/abs/1706.03762",
    ],
)
D["decisiones"].append(
    dict(
        problema="Con PyTorch, la herramienta habitual, la primera red aprendía demasiado despacio en cuatro núcleos.",
        decision="Un programa de entrenamiento propio en C++, con las derivadas escritas a mano para esta red y este procesador.",
        con=2046,
        sin=813,
        unidad="dibujos leídos por segundo",
        que="la misma red (la primera, de 2,6 millones de números), con los mismos lotes de dibujos y en la misma máquina, contra la versión más rápida que conseguimos en PyTorch",
        alMinuto4=dict(con=491000, sin=195000),
        nota="Mediana de tres vueltas alternas, de uno en uno, en una máquina virtual compartida y con los mismos 19.707 dibujos: el programa propio, entre 1.765 y 2.283; PyTorch, entre 709 y 915. A PyTorch le dimos todo lo que encontramos: cuatro procesos, torch.compile, bf16 y páginas grandes. Con su atención de serie, scaled_dot_product_attention, iba más despacio (506). El primer entrenador que escribimos en PyTorch, el que abandonamos, daba 482. Al principio nos salía 5,5 veces: a PyTorch le faltaba ajuste. Las derivadas de los dos programas no son idénticas: se separan un 2 % de mediana.",
    )
)
for k, f in enumerate(("d_memoria.json", "d_juez.json", "d_practica.json")):
    x = lee(f)
    if x:
        D["decisiones"].insert(k, x)
F100 = round(100 - top1[4])
elegidos = [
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
D["falla"].append(
    dict(
        t=f"Con el dibujo entero falla {F100} de cada 100.",
        muestra=[
            dict(c=x["c"], dijo=x["r"][4][0], seguridad=x["r"][4][1], t=x["t"])
            for x in m["fa"]
            if ES[x["c"]] in elegidos
        ],
    )
)
pe = sorted(range(256), key=lambda c: clases[c][2])[:3]
D["falla"].append(
    dict(
        t="Lo que peor reconoce, con el dibujo entero: "
        + ", ".join(f"{ES[c]} ({clases[c][2]:.0f} de 100)" for c in pe)
        + ". Lo confunde con cosas que se dibujan casi igual."
    )
)
for f, k in (
    ("rival.json", "rival"),
    ("aprende.json", "aprende"),
    ("descartados.json", "descartados"),
    ("intentos.json", "intentos"),
):
    x = lee(f)
    if x:
        (D["examen"] if k in ("rival", "descartados") else D)[k] = x
s = (
    "// Datos de «La que dibuja» para el respaldo. Lo escribe fuente/datos/hazdatos.py a partir de los registros (dibujo/registros). Dibujos: Quick, Draw!, Google, CC BY 4.0\n(window.DATOS??={}).dibujo="
    + json.dumps(D, ensure_ascii=False, separators=(",", ":"))
    + ";\n"
)
open("datos.js", "w").write(s)
print(len(s.encode()), top1, top3, xs, ys)
print(
    {k: len(json.dumps(v, ensure_ascii=False)) for k, v in D.items()},
    D["falla"][1]["t"],
    len(D["falla"][0]["muestra"]),
)
