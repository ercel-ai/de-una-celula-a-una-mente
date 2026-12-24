"""Lo que se miró después de dar el resultado, contado desde los mismos votos. Solo mide: no cambia
las condiciones.

    python3 despues.py     # en esta carpeta; con la biblioteca de Python basta

Lee los votos, las claves y los dibujos de resultado/, y no guarda nada: escribe las cifras que da
RESULTADO.md. Un comienzo es un dibujo sin acabar, uno de los 32 de reservados.json; cada uno lo
acabaron las dos redes con las mismas cuatro semillas. Una pareja son los dos dibujos de un comienzo
y una semilla.
"""

import json
import random
from collections import Counter, defaultdict

FLOJO = 1.5  # nota media, de 0 a 3
VECES = 10000  # las que se sortean otra vez los comienzos


def lee(fichero):
    with open("resultado/" + fichero, encoding="utf8") as f:
        return json.load(f)


def cosas_frecuentes():
    """Lo que la página nueva multiplica por 2,5: la lista está en el visitante.js de la nueva."""
    with open("../../dibujo/fuente/noche/visitante.js", encoding="utf8") as f:
        codigo = f.read()
    return codigo[codigo.index("new Set(") :].split("'")[1].split()


def elegida(izquierda, voto):
    """Qué red es la que se ha elegido, si a la izquierda estaba esa."""
    if voto not in ("izq", "der"):
        return "igual"
    if voto == "izq":
        return izquierda
    return "nueva" if izquierda == "vieja" else "vieja"


def desde_cero(claves):
    """{clave: la misma, con la semilla, que va al final, contada desde la primera}"""
    primera = min(semilla for *_, semilla in claves)
    return {(*resto, semilla): (*resto, semilla - primera) for *resto, semilla in claves}


# ---------- los votos y las notas ----------
JURADO = lee("jurado.json")["result"]


def lee_votos():
    """{(comienzo, semilla): cuántos revisores eligen cada red}"""
    parejas = {pareja["n"]: pareja for pareja in lee("clave-parejas.json")}
    votos = {n: Counter() for n in parejas}
    for revisor in JURADO["parejas"]:
        for fila in revisor["filas"]:
            n = fila["n"]
            votos[n][elegida(parejas[n]["izq"], fila["e"])] += 1
    clave = desde_cero([tuple(pareja["k"]) for pareja in parejas.values()])
    return {clave[tuple(pareja["k"])]: votos[n] for n, pareja in parejas.items()}


def lee_dibujos():
    """{(red, comienzo, semilla): qué cosa dibuja y si es flojo}"""
    notas = defaultdict(list)
    for revisor in JURADO["notas"]:
        for fila in revisor["filas"]:
            notas[fila["n"]].append(fila["q"])
    dibujos = {}
    for dibujo in lee("clave-sueltos.json"):
        suyas = notas[dibujo["num"]]
        flojo = sum(suyas) / len(suyas) < FLOJO
        dibujos[dibujo["red"], dibujo["a"], dibujo["s"]] = dict(cosa=dibujo["c"], flojo=flojo)
    clave = desde_cero(dibujos)
    return {clave[k]: dibujo for k, dibujo in dibujos.items()}


VOTOS = lee_votos()
DIBUJOS = lee_dibujos()
PAREJAS = sorted({(comienzo, semilla) for _, comienzo, semilla in DIBUJOS})


def eligen(parejas):
    """Cuántas veces se elige la nueva en esas parejas, y cuántos votos hay."""
    nueva = sum(VOTOS[pareja]["nueva"] for pareja in parejas)
    return nueva, sum(sum(VOTOS[pareja].values()) for pareja in parejas)


def flojos(red, parejas):
    return sum(DIBUJOS[red, *pareja]["flojo"] for pareja in parejas)


def di(titulo, parejas):
    nueva, votos = eligen(parejas)
    antes, ahora = (100 * flojos(red, parejas) / len(parejas) for red in ("vieja", "nueva"))
    print(
        f"{titulo}: {len(parejas)} parejas, eligen la nueva {nueva} de {votos}, "
        f"flojos del {antes:.0f} al {ahora:.0f} %"
    )


# ---------- lo que se miró ----------
def todas_y_por_grupos(cosa):
    """cosa: qué quería dibujar quien hizo cada comienzo."""
    di("Todos", PAREJAS)
    di("Sin persona-caracol", [pareja for pareja in PAREJAS if pareja[0] != "persona-caracol"])
    lista = cosas_frecuentes()
    frecuentes = sum(cosa[comienzo] in lista for comienzo in cosa)
    print(f"Comienzos de cosas que la página nueva multiplica por 2,5: {frecuentes} de {len(cosa)}")
    dibuja = lambda red, pareja: DIBUJOS[red, *pareja]["cosa"]
    misma = [pareja for pareja in PAREJAS if dibuja("vieja", pareja) == dibuja("nueva", pareja)]
    print(
        "Parejas en que las dos redes dibujan cosas distintas: "
        f"{len(PAREJAS) - len(misma)} de {len(PAREJAS)}"
    )
    di("Las que dibujan la misma cosa", misma)


def sin_favoritos():
    """Si la regla nueva no multiplicara nada a mano."""
    dibujaria = {(d["a"], d["s"]): d["c"] for d in lee("sin-favoritos.json")}
    clave = desde_cero(dibujaria)
    dibujaria = {clave[pareja]: cosa for pareja, cosa in dibujaria.items()}
    cambian = [p for p in PAREJAS if dibujaria[p] != DIBUJOS["nueva", *p]["cosa"]]
    quedan = [p for p in PAREJAS if p not in cambian]
    nueva, _ = eligen(quedan)
    _, votos = eligen(PAREJAS)
    parte_floja = 100 * (len(cambian) + flojos("nueva", quedan)) / len(PAREJAS)
    print(
        "Sin multiplicar nada a mano, la nueva dibujaría otra cosa en "
        f"{len(cambian)} de {len(PAREJAS)}. "
        "Dando por perdidas esas parejas y por flojos esos dibujos: "
        f"{nueva} de {votos}, flojos el {parte_floja:.0f} %"
    )


def en_que_falla(cosa):
    flojas = [p for (red, *p), dibujo in DIBUJOS.items() if red == "nueva" and dibujo["flojo"]]
    malos = Counter(cosa[comienzo] for comienzo, _ in flojas)
    print("Los flojos de la nueva:", ", ".join(f"{que} {n}" for que, n in malos.most_common()))
    unanimes = sum(max(votos.values()) == 3 for votos in VOTOS.values())
    print(f"Parejas en que los tres revisores dicen lo mismo: {unanimes} de {len(VOTOS)}")


def sorteando_comienzos(cosa):
    """Entre qué cifras queda si los comienzos hubieran sido otros parecidos: se sortean los mismos,
    con repetición."""
    azar = random.Random(1)
    prefieren, parte_floja = [], []
    for _ in range(VECES):
        sorteados = azar.choices(sorted(cosa), k=len(cosa))
        parejas = [pareja for comienzo in sorteados for pareja in PAREJAS if pareja[0] == comienzo]
        nueva, votos = eligen(parejas)
        prefieren.append(100 * nueva / votos)
        parte_floja.append(100 * flojos("nueva", parejas) / len(parejas))

    def rango(valores):  # donde caen 95 de cada 100
        en_orden = sorted(valores)
        return f"entre el {en_orden[250]:.0f} y el {en_orden[9749]:.0f} %"

    print(
        "Sorteando otra vez los 32 comienzos, 95 de cada 100 veces: "
        f"la eligen {rango(prefieren)}; flojos, {rango(parte_floja)}"
    )


def di_votos(titulo, elegidas):
    votos = elegidas["nueva"] + elegidas["vieja"]
    print(f"{titulo}: {elegidas['nueva']} de {votos}, y {elegidas['igual']} iguales")


def lee_comparacion(cual):
    """De una de las otras dos comparaciones: {número: pareja} y, de cada voto, el número y la red o
    la regla elegida."""
    parejas = {pareja["n"]: pareja for pareja in lee(f"clave-parejas-{cual}.json")}
    votos = [
        (fila["n"], elegida(parejas[fila["n"]]["izq"], fila["e"]))
        for revisor in lee("jurado-regla-y-red.json")[cual]
        for fila in revisor["filas"]
    ]
    return parejas, votos


def red_o_regla():
    """De dónde viene la mejora: qué se vota si solo cambia la red y si solo cambia la regla."""
    _, votos_red = lee_comparacion("red")
    parejas, votos_regla = lee_comparacion("regla")
    di_votos(
        "La red nueva contra la primera, las dos con la regla de antes",
        Counter(cual for _, cual in votos_red),
    )
    di_votos(
        "La regla nueva contra la de antes, las dos con la red nueva",
        Counter(cual for _, cual in votos_regla),
    )

    # las dos reglas, con la misma red: en cuántas parejas dibujan la misma cosa, y qué se vota en
    # esas
    con_la_nueva, con_la_de_antes = (
        {(dibujo["a"], dibujo["s"]): dibujo["c"] for dibujo in lee(fichero)}
        for fichero in ("nn.json", "nv.json")
    )
    misma = {
        n
        for n, pareja in parejas.items()
        if con_la_nueva[tuple(pareja["k"])] == con_la_de_antes[tuple(pareja["k"])]
    }
    di_votos(
        f"Las dos reglas dibujan la misma cosa en {len(misma)} de {len(parejas)} parejas. "
        "En esas, la nueva",
        Counter(cual for n, cual in votos_regla if n in misma),
    )


if __name__ == "__main__":
    # persona-gato o mio-gato: gato
    cosa = {comienzo: comienzo.split("-", 1)[1] for comienzo, _ in PAREJAS}
    todas_y_por_grupos(cosa)
    sin_favoritos()
    en_que_falla(cosa)
    sorteando_comienzos(cosa)
    red_o_regla()
