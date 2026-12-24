"""Cuenta los votos de la prueba a ciegas entre la primera red (la vieja) y la nueva.

    python3 cuenta.py carpeta votos.json [arr2.json]

La carpeta tiene las claves de hojas_ab.py: qué red hizo cada dibujo. El último fichero, los
comienzos (trabajo/ab/arr.json si no se dice), solo se usa para separar los que empezó una persona
de las figuras a regla. votos.json es una lista, o un objeto que la lleva en result, con lo que dijo
cada revisor: t, "p" si le tocaron parejas; h, sus hojas, cada una con su nombre, h, y filas de
letras: I, D o E (izquierda, derecha o empate) en las parejas y de 0 a 3 en los dibujos sueltos.
"""

import json
import sys

import numpy as np

PAREJAS_POR_HOJA = 18
SUELTOS_POR_HOJA = 64
FLOJO = 1.5  # como en resultados/a-ciegas: un dibujo es flojo si su media no llega


def abre(fichero):
    with open(fichero) as f:
        return json.load(f)


def reparte_votos(respuestas, parejas, sueltos):
    """Por pareja, 1 si eligen la nueva, -1 la vieja y 0 empate; y por dibujo suelto, sus notas."""
    votos = [[] for _ in parejas]
    notas = [[] for _ in sueltos]
    for respuesta in respuestas:
        for hoja in respuesta["h"] or []:
            numero = int(hoja["h"][1:])
            casillas = "".join(hoja["filas"])
            if respuesta["t"] == "p":
                for k, voto in enumerate(casillas, numero * PAREJAS_POR_HOJA):
                    if k >= len(parejas) or voto not in "IDE":
                        continue
                    a_la_nueva = (voto == "I") == (parejas[k]["izq"] == "nueva")
                    votos[k].append(0 if voto == "E" else 1 if a_la_nueva else -1)
            else:
                for k, nota in enumerate(casillas, numero * SUELTOS_POR_HOJA):
                    if k < len(sueltos):
                        notas[k].append(int(nota))
    return votos, notas


def di_parejas(grupo, votos):
    """votos: los de cada pareja del grupo."""
    todos = [voto for suyos in votos for voto in suyos]
    nueva, vieja = todos.count(1), todos.count(-1)
    mayoria = [np.sign(sum(suyos)) for suyos in votos if suyos]
    print(
        f"{grupo}: votos nueva {nueva} vieja {vieja} empate {todos.count(0)}"
        f" -> nueva {100 * nueva / max(1, nueva + vieja):.1f} %"
        f" | por mayoría {mayoria.count(1)} a {mayoria.count(-1)}, {mayoria.count(0)} iguales"
    )


def di_notas(red, notas):
    """notas: las de cada dibujo de esa red."""
    medias = np.array([np.mean(suyas) for suyas in notas if suyas])
    todas = np.array([nota for suyas in notas for nota in suyas])
    if not len(todas):
        return
    flojos = medias < FLOJO
    print(f"   {red}: flojos {sum(flojos)} de {len(medias)}, {100 * np.mean(flojos):.1f} %")
    print(
        f"   {red}: media {np.mean(todas):.3f}, con 0 o 1 {100 * np.mean(todas < 2):.1f} %,"
        f" con 0 {100 * np.mean(todas == 0):.1f} %, con 3 {100 * np.mean(todas == 3):.1f} %"
        f" ({len(todas)} notas)"
    )


def di_estropeados(sueltos, notas):
    """De los comienzos que la vieja terminaba bien, cuántos salen flojos con la nueva."""
    media = {(d["q"], d["a"]): np.mean(suyas) for d, suyas in zip(sueltos, notas) if suyas}
    bien = [a for red, a in media if red == "vieja" and media[red, a] >= 2]
    estropeados = sum(media["nueva", a] < FLOJO for a in bien)
    print(
        f"de los {len(bien)} que con la primera salían bien (media de 2 o más),"
        f" con la de ahora salen flojos {estropeados}"
    )


def main():
    carpeta, fichero_votos = sys.argv[1:3]
    fichero_comienzos = sys.argv[3] if len(sys.argv) > 3 else "trabajo/ab/arr.json"
    parejas = abre(carpeta + "/clave-parejas.json")
    sueltos = abre(carpeta + "/clave-valorar.json")
    respuestas = abre(fichero_votos)
    if isinstance(respuestas, dict):
        respuestas = respuestas.get("result", respuestas)
    tipos = {comienzo["n"]: comienzo["tipo"] for comienzo in abre(fichero_comienzos)}
    votos, notas = reparte_votos(respuestas, parejas, sueltos)
    for grupo in ("todos", "persona", "figura"):
        es_del_grupo = lambda d: grupo == "todos" or tipos.get(d["a"], "?") == grupo
        di_parejas(grupo, [v for pareja, v in zip(parejas, votos) if es_del_grupo(pareja)])
        for red in ("vieja", "nueva"):
            suyas = [n for d, n in zip(sueltos, notas) if d["q"] == red and es_del_grupo(d)]
            di_notas(red, suyas)
    di_estropeados(sueltos, notas)


if __name__ == "__main__":
    main()
