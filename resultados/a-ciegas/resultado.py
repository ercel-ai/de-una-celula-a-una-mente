"""Aplica las condiciones del protocolo a lo que votaron los revisores.

    python3 resultado.py jurado.json carpeta

jurado.json es lo que devuelve jueces.js. En la carpeta están clave-parejas.json y
clave-sueltos.json, que escribe parejas.py y dicen de qué red es cada dibujo. No guarda nada:
escribe, para todos los comienzos y para los de personas y los míos por separado, las tres
condiciones; y luego el veredicto, la nota de cada comienzo y los fallos más dichos.
"""

import json
import random
import sys
from collections import Counter, defaultdict

REDES = ("vieja", "nueva")
FLOJO = 1.5  # nota media, de 0 a 3
BUENO = 2


def lee(ruta):
    with open(ruta) as f:
        return json.load(f)


def media(valores):
    return sum(valores) / len(valores) if valores else float("nan")


def lee_jurado(ruta):
    """Lo que dijo cada revisor: {número: voto} de los de parejas, los de notas y los de nombres."""
    dicho = lee(ruta)
    dicho = dicho.get("result", dicho)
    dicho = json.loads(dicho) if isinstance(dicho, str) else dicho
    votos = [{f["n"]: f["e"] for f in revisor["filas"]} for revisor in dicho["parejas"] if revisor]
    notas = [{f["n"]: f for f in revisor["filas"]} for revisor in dicho["notas"] if revisor]
    nombres = [
        {f["n"]: f["es"] for f in revisor["filas"]} for revisor in dicho["nombres"] if revisor
    ]
    return votos, notas, nombres


VOTOS, NOTAS, NOMBRES = lee_jurado(sys.argv[1])
PAREJAS = {pareja["n"]: pareja for pareja in lee(sys.argv[2] + "/clave-parejas.json")}
SUELTOS = {dibujo["num"]: dibujo for dibujo in lee(sys.argv[2] + "/clave-sueltos.json")}
# la nota de cada dibujo: la media de los revisores
NOTA = {n: media([notas[n]["q"] for notas in NOTAS if n in notas]) for n in SUELTOS}


def otra(red):
    return "nueva" if red == "vieja" else "vieja"


def cuenta_votos(vale):
    """Cuántas veces se elige cada red, y de cada pareja, por cuántos votos gana la nueva."""
    elegida = Counter()
    ventajas = []
    for n, pareja in PAREJAS.items():
        if not vale(pareja["k"][0]):
            continue
        ventaja = 0
        for votos in VOTOS:
            voto = votos.get(n)
            if voto not in ("izq", "der"):
                elegida["igual"] += 1
                continue
            red = pareja["izq"] if voto == "izq" else otra(pareja["izq"])
            elegida[red] += 1
            ventaja += 1 if red == "nueva" else -1
        ventajas.append(ventaja)
    return elegida, ventajas


def por_azar(ventajas):
    """Si en cada pareja diera igual una red que otra, qué parte de las veces saldría esto o más. Se
    sortea por parejas y no por votos, que no son independientes."""
    VECES = 4000
    azar = random.Random(1)
    igual_o_mas = 0
    for _ in range(VECES):
        sorteada = sum(v if azar.random() < 0.5 else -v for v in ventajas)
        igual_o_mas += sorteada >= sum(ventajas)
    return igual_o_mas / VECES


def nota_por_comienzo(vale):
    """{comienzo: {red: la media de sus dibujos}}"""
    tabla = defaultdict(dict)
    for red in REDES:
        notas = defaultdict(list)
        for n, dibujo in SUELTOS.items():
            if dibujo["red"] == red and vale(dibujo["a"]):
                notas[dibujo["a"]].append(NOTA[n])
        for comienzo, suyas in notas.items():
            tabla[comienzo][red] = media(suyas)
    return tabla


def juzga(titulo, vale):
    """Escribe y devuelve si se cumplen las tres condiciones, contando solo los comienzos que valen,
    y la nota de cada uno."""
    elegida, ventajas = cuenta_votos(vale)
    gana = elegida["nueva"] / max(1, elegida["nueva"] + elegida["vieja"])
    notas = {
        red: [
            NOTA[n] for n, dibujo in SUELTOS.items() if dibujo["red"] == red and vale(dibujo["a"])
        ]
        for red in REDES
    }
    flojos = {red: media([nota < FLOJO for nota in notas[red]]) for red in REDES}
    comienzos = nota_por_comienzo(vale)
    bajan = [
        (comienzo, round(nota["vieja"], 2), round(nota["nueva"], 2))
        for comienzo, nota in comienzos.items()
        if nota["vieja"] >= BUENO and nota["nueva"] < FLOJO
    ]
    condiciones = (gana >= 0.60, flojos["nueva"] <= flojos["vieja"] * 2 / 3, not bajan)
    partes = [
        f"parejas {dict(elegida)} gana la nueva {gana:.0%} (azar {por_azar(ventajas):.3f})",
        f"nota {media(notas['vieja']):.2f} -> {media(notas['nueva']):.2f}",
        f"flojos {flojos['vieja']:.0%} -> {flojos['nueva']:.0%}",
        f"bajan de bien a mal {bajan}",
        "condiciones " + " ".join(map(str, condiciones)),
    ]
    print(f"\n== {titulo}:", " | ".join(partes))
    return condiciones, comienzos


def veredicto(todos, de_personas):
    if all(todos) and all(de_personas):
        return "mejora clara"
    # la tercera sola no cuenta: la cumple cualquier red que no cambie nada
    return "mejora parcial" if any(todos[:2]) else "no mejora"


def adivinan(red):
    """Qué parte de las veces lo que dicen que es y lo que la red quería dibujar se contienen."""
    aciertos = []
    for nombres in NOMBRES:
        for n, dibujo in SUELTOS.items():
            if n in nombres and dibujo["red"] == red:
                queria, dicen = dibujo["c"].lower(), nombres[n].lower()
                aciertos.append(queria in dicen or dicen in queria)
    return media(aciertos)


def fallos(red):
    """El fallo principal que ven en los dibujos de una red, contado."""
    de_esa = [n for n, dibujo in SUELTOS.items() if dibujo["red"] == red]
    return Counter(notas[n]["f"] for notas in NOTAS for n in de_esa if n in notas)


print("filas", *([len(revisor) for revisor in grupo] for grupo in (VOTOS, NOTAS, NOMBRES)))
todos, comienzos = juzga("todos", lambda comienzo: True)
de_personas, _ = juzga("empezados por personas", lambda comienzo: comienzo.startswith("persona"))
juzga("míos", lambda comienzo: comienzo.startswith("mio"))
print("\nVEREDICTO", veredicto(todos, de_personas))
# de lo que más empeora a lo que más mejora
for comienzo, nota in sorted(comienzos.items(), key=lambda c: c[1]["nueva"] - c[1]["vieja"]):
    print(f"{comienzo:26s} {nota['vieja']:.2f} -> {nota['nueva']:.2f}")
for red in REDES:
    print(red, "fallos", fallos(red).most_common(5), "adivinan", round(adivinan(red), 2))
