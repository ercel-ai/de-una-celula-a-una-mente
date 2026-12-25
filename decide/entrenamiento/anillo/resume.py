"""Cuánto acierta el anillo, según los segundos que faltaban para cazarla.

    python3 resume.py [partidas.csv.gz] [resultado.json]

De cada partida que acaba en caza se toma una foto justo a esos segundos del final: dónde estaba el
anillo y dónde la cazó. Al lado, lo que acertaría quien dijera siempre «donde está ahora». Es la
«tabla». Los «tramos» son lo que pedía ANTES_DE_MEDIR.md, con todos los turnos: menos de 1 segundo,
de 1 a 2, y así hasta más de 8. Se añadieron después, al ver que la tabla no era eso.
"""

import csv
import gzip
import json
import statistics
import sys

# lo que escribe anillo.mjs, una fila por cada jugada de la presa
COLUMNAS = dict(
    semilla="del examen",
    mundo="0 a 9",
    partida="0 a 15",
    presa="perfecta o pelicula",
    minimo="turnos que bastarían jugando perfecto",
    caza="en qué turno la caza; 0, no la caza",
    k="el turno de esta fila",
    anillo="el sitio del anillo; -1, no hay",
    cuando="el turno en que el anillo dice que la cazará",
    dista="pasos del anillo a donde la cazó",
    lejos="pasos de la presa, en este turno, a donde la cazó",
    prev="el turno en que la red calcula que la cazará, sin mirar el anillo",
)
SEGUNDOS = [0.2, 0.4, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12, 15]
TURNO = 0.2  # segundos
TURNOS_POR_SEGUNDO = 5
ULTIMO_TRAMO = 8  # de aquí en adelante, todo junto


def lee(fichero):
    """{presa: [partida, …]}. Cada partida, la lista de sus turnos."""
    partidas = {}
    with gzip.open(fichero, "rt") as abierto:
        for fila in csv.DictReader(abierto):
            cual = fila.pop("presa"), fila.pop("semilla"), fila.pop("mundo"), fila.pop("partida")
            turno = {nombre: float(valor) for nombre, valor in fila.items()}
            partidas.setdefault(cual, []).append(turno)
    presas = {}
    for (presa, *_), partida in partidas.items():
        presas.setdefault(presa, []).append(partida)
    return presas


def nueve_de_cada_diez(errores):
    return round(sorted(errores)[int(0.9 * len(errores))], 2)


def cuenta(fotos):
    """Cuántas de esas fotos aciertan, y cuánto se equivocan en el tiempo."""
    con_anillo = [foto for foto in fotos if foto["anillo"] >= 0]
    del_anillo = [abs(foto["caza"] - foto["cuando"]) * TURNO for foto in con_anillo]
    # la presa mueve 0,09 segundos antes que ellas, y la red cuenta desde lo segundo
    de_la_red = [abs((foto["caza"] - foto["prev"]) * TURNO + 0.09) for foto in fotos]
    return dict(
        de=len(fotos),
        sin_anillo=len(fotos) - len(con_anillo),
        exacto=sum(foto["dista"] == 0 for foto in con_anillo),
        pegado=sum(foto["dista"] <= 1 for foto in con_anillo),
        dos=sum(foto["dista"] <= 2 for foto in con_anillo),
        ingenuo=sum(foto["lejos"] <= 1 for foto in fotos),
        ingenuo_dos=sum(foto["lejos"] <= 2 for foto in fotos),
        tiempo_mediana=round(statistics.median(de_la_red), 2),
        tiempo_90=nueve_de_cada_diez(de_la_red),
        anillo_tiempo_mediana=round(statistics.median(del_anillo), 2),
        anillo_tiempo_90=nueve_de_cada_diez(del_anillo),
    )


def a_esos_segundos(cazadas, segundos):
    """Todas las partidas, vistas cuando faltaban esos segundos."""
    turnos = round(segundos / TURNO)
    fotos = []
    for partida in cazadas:
        k = partida[0]["caza"] - turnos
        if k >= 0:  # si no, duró menos
            fotos.append(next(turno for turno in partida if turno["k"] == k))
    return dict(seg=segundos, **cuenta(fotos))


def por_tramos(cazadas):
    """Todos los turnos, repartidos por los segundos que faltaban.

    La nota no dice dónde cae el segundo justo. Como el primer tramo es «menos de 1», el 1 justo va
    en el de 1 a 2; con la misma regla, el 8 justo va en el último.
    """
    tramos = [[] for _ in range(ULTIMO_TRAMO + 1)]
    for partida in cazadas:
        for turno in partida:
            faltaban = int(turno["caza"] - turno["k"]) // TURNOS_POR_SEGUNDO
            tramos[min(faltaban, ULTIMO_TRAMO)].append(turno)
    return [dict(desde=desde, **cuenta(turnos)) for desde, turnos in enumerate(tramos)]


def acierta(turno):
    return turno["anillo"] >= 0 and turno["dista"] <= 1


def desde_cuando(partida):
    """A cuántos segundos del final el anillo ya no se volvió a equivocar."""
    ultimo = caza = partida[0]["caza"]
    for turno in reversed(partida):
        if not acierta(turno):
            break
        ultimo = turno["k"]
    return (caza - ultimo) * TURNO


def resume(partidas):
    cazadas = [partida for partida in partidas if partida[0]["caza"]]
    return dict(
        partidas=len(partidas),
        cazadas=len(cazadas),
        segundos=round(statistics.mean(partida[0]["caza"] * TURNO for partida in cazadas), 2),
        primero=dict(pegado=sum(acierta(partida[0]) for partida in cazadas), de=len(cazadas)),
        fijo_mediana=round(statistics.median(map(desde_cuando, cazadas)), 2),
        tabla=[a_esos_segundos(cazadas, segundos) for segundos in SEGUNDOS],
        tramos=por_tramos(cazadas),
    )


def main():
    if "--columnas" in sys.argv:
        print(*COLUMNAS, sep=",")
        return
    entra, sale = (sys.argv[1:] + ["partidas.csv.gz", "resultado.json"][len(sys.argv) - 1 :])[:2]
    resultado = {presa: resume(partidas) for presa, partidas in lee(entra).items()}
    for presa, medida in resultado.items():
        sueltos = {dato: valor for dato, valor in medida.items() if dato not in ("tabla", "tramos")}
        print(presa, sueltos)
        for fila in medida["tabla"] + medida["tramos"]:
            print("  ", *(f"{dato} {valor}" for dato, valor in fila.items()))
    with open(sale, "w", encoding="utf8") as fichero:
        json.dump(resultado, fichero, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
