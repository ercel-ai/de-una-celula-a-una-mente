"""Del examen a los datos de la pantalla «Sin resolver» y a las cifras de la película.

    python3 datosg.py examen1.csv,examen2.csv,... salida.json medido.json

Los exámenes son los x-*.csv y los y-*.csv de examen.sh, hechos con TRAZA=1: de las trazas sale la
partida que se enseña. Lee también, de la carpeta de este fichero:
    elegidas.txt  la red, la regla y la presa del titular. La red y la presa se decidieron antes de
                  medir; la regla se afinó después, con otros sorteos (ver LEEME.md)
    nombres.json  cómo se llama cada una en la pantalla
    ficha.json    cómo se entrenó y qué falla (de ficha.py)
"""

import collections
import json
import math
import os
import sys

from ficha import AQUI, lee_partidas

CAZADORAS = 6
VELOCIDAD = 3  # pasos de la presa por cada uno de ellas
LIMITE = 600  # pasos de la presa: dos minutos
UN_MINUTO = 300
TURNO = 0.2  # segundos que dura cada uno de esos pasos
# Posiciones de todos los finales de ajedrez de hasta siete piezas: 423.836.835.667.331 de siete,
# 3.787.154.440.416 de seis y 26.038.209.193 de cinco o menos (la fuente, en AVISOS.md)
FINALES_DE_AJEDREZ = 427650028316940
CIFRAS = "0123456789abcdefghijklmnopqrstuvwxyz"
EN_LETRA = {2: "dos", 3: "tres", 4: "cuatro", 5: "cinco"}

RED, REGLA, PRESA = open(os.path.join(AQUI, "elegidas.txt")).read().split()[:3]


# ---------- leer el examen ----------
def lee_examenes(ficheros):
    """Las partidas de todos y los mundos que se guardaron: {(semilla, mundo): [ancho, alto,
    casillas]}"""
    partidas = []
    mundos = {}
    for fichero in ficheros:
        filas = lee_partidas(fichero)
        partidas += filas
        if os.path.exists(fichero + ".mundos.json"):
            for numero, mundo in json.load(open(fichero + ".mundos.json")).items():
                mundos[filas[0]["semilla"], numero] = mundo
    return partidas, mundos


def lee_json(nombre):
    return json.load(open(os.path.join(AQUI, nombre)))


# ---------- contar ----------
def gana(partida, limite=LIMITE):
    """¿La cazan a tiempo? 0 turnos: se escapa."""
    return 0 < int(partida["turnos"]) <= limite


def ganadas(partidas, limite=LIMITE):
    return sum(gana(partida, limite) for partida in partidas)


def segundos_de_media(partidas):
    """Lo que tarda en cazarla, de media en las que gana."""
    turnos = [int(partida["turnos"]) for partida in partidas if gana(partida)]
    return f"{sum(turnos) / len(turnos) * TURNO:.0f}" if turnos else "—"


def posiciones(sitios):
    """Cuántas situaciones hay: las cazadoras, sin importar cuál es cuál, la presa y cuál de sus
    pasos toca."""
    return math.comb(sitios + CAZADORAS - 1, CAZADORAS) * sitios * VELOCIDAD


# ---------- escribir ----------
def con_puntos(n):
    """12345 -> 12.345"""
    return f"{n:,}".replace(",", ".")


def celda_en_dos_letras(celda):
    return CIFRAS[celda // 36] + CIFRAS[celda % 36]


def recorrido(partida, turnos, caza):
    """La traza para la pantalla: dos letras por cuerpo en cada momento. La que no caza se corta en
    el límite: por cada VELOCIDAD pasos de la presa hay uno más, el de ellas."""
    momentos = [momento.split(".") for momento in partida["traza"].split()]
    if not caza:
        momentos = momentos[: LIMITE * (VELOCIDAD + 1) // VELOCIDAD + 1]
    pasos = "".join(celda_en_dos_letras(int(celda)) for momento in momentos for celda in momento)
    return dict(pasos=pasos, segundos=round(turnos * TURNO, 1), caza=caza)


def main():
    partidas, mundos = lee_examenes(sys.argv[1].split(","))
    fichero_salida, fichero_medido = sys.argv[2:4]
    por_pareja = collections.defaultdict(list)  # {(cazadoras, presa): partidas}
    # contra la presa del titular, {(semilla, mundo, partida): {cazadoras: partida}}
    por_salida = collections.defaultdict(dict)
    sitios_de = {}  # {(semilla, mundo): cuántos sitios tiene}
    for partida in partidas:
        por_pareja[partida["cazadoras"], partida["presa"]].append(partida)
        mundo = (partida["semilla"], partida["mundo"])
        sitios_de[mundo] = int(partida["sitios"])
        if partida["presa"] == PRESA:
            por_salida[mundo + (partida["partida"],)][partida["cazadoras"]] = partida

    # ---------- el resultado ----------
    n_partidas = len(por_pareja[RED, PRESA])
    assert n_partidas and n_partidas == len(por_pareja[REGLA, PRESA])
    gana_red = ganadas(por_pareja[RED, PRESA])
    gana_regla = ganadas(por_pareja[REGLA, PRESA])
    # salida a salida: (¿la caza la red?, ¿la caza la regla?)
    las_dos = [
        (gana(jugadas[RED]), gana(jugadas[REGLA]))
        for jugadas in por_salida.values()
        if RED in jugadas and REGLA in jugadas
    ]
    assert len(las_dos) == n_partidas
    solo_red = las_dos.count((True, False))
    solo_regla = las_dos.count((False, True))
    ambas = las_dos.count((True, True))
    ninguna = las_dos.count((False, False))

    # ---------- la partida que se ve ----------
    # la misma salida, que la red caza y la regla no; de esas, la que dura lo de en medio
    candidatas = sorted(
        (int(jugadas[RED]["turnos"]), salida)
        for salida, jugadas in por_salida.items()
        if gana(jugadas[RED]) and not gana(jugadas[REGLA]) and jugadas[RED].get("traza")
    )
    if not candidatas:
        sys.exit("ninguna salida en que la red cace y la regla no: haz más trazas")
    turnos, salida = candidatas[len(candidatas) // 2]
    ancho, alto, casillas = mundos[salida[:2]]
    sitios = casillas.count("1")
    n_posiciones = posiciones(sitios)
    veces = round(n_posiciones / FINALES_DE_AJEDREZ)
    assert veces >= 2

    # ---------- la tabla y las condiciones ----------
    nombres = lee_json("nombres.json")
    ficha = lee_json("ficha.json")
    tabla = []
    for cazadoras, como_se_llama in nombres["quien"].items():
        jugadas = por_pareja.get((cazadoras, PRESA))
        if jugadas:
            tabla.append(
                [
                    como_se_llama,
                    f"{ganadas(jugadas)} de {len(jugadas)}",
                    f"{ganadas(jugadas, UN_MINUTO)}",
                    segundos_de_media(jugadas),
                ]
            )
    otras_presas = []
    for presa, quien_huye in nombres["huye"].items():
        de_la_red = por_pareja.get((RED, presa))
        de_la_regla = por_pareja.get((REGLA, presa))
        if de_la_red and de_la_regla and presa != PRESA:
            otras_presas.append(
                f"{quien_huye}: la red, {ganadas(de_la_red)} de {len(de_la_red)};"
                f" la regla, {ganadas(de_la_regla)}."
            )
    # los ajustes de la mejor regla que han pasado por el examen, de menos a más cazadas
    ajustes = sorted(
        ganadas(jugadas)
        for (cazadoras, presa), jugadas in por_pareja.items()
        if presa == PRESA and cazadoras.startswith("regla:") and cazadoras.count(":") == 3
    )
    n_mundos = len({salida[:2] for salida in por_salida})
    condiciones = (
        f"{n_partidas} partidas en {n_mundos} mundos nuevos de 30 por 18 casillas, con entre"
        f" {min(sitios_de.values())} y {max(sitios_de.values())} sitios. La misma salida para"
        " todas y dos minutos de límite; en el otro examen es uno, pero su mayor mundo tiene 151"
        " sitios. La presa la mueve la misma red, imaginando 400 futuros por paso. No es perfecta:"
        " aquí no hay solución exacta con la que comparar. La red imagina 1.200 futuros por"
        " jugada; la regla mira qué puede contestar la presa y con qué le responderían ellas."
        f" En {solo_red} salidas solo caza la red; en {solo_regla}, solo la regla; en {ambas}, las"
        f" dos, y en {ninguna}, ninguna. {' '.join(otras_presas)} La regla se afinó después del"
        " examen, en dos búsquedas con catorce ajustes cada una y partidas de otros sorteos. Por"
        " este han pasado"
        f" {EN_LETRA[len(ajustes)]} ajustes, que cazan {', '.join(map(str, ajustes[:-1]))} y {ajustes[-1]}."
        " Los finales de ajedrez de hasta siete piezas son"
        f" {con_puntos(FINALES_DE_AJEDREZ)} posiciones, según los recuentos de Kirill Kryukov."
        " Está medido con un programa aparte, con los mismos números que lleva esta página."
    )

    # ---------- guardar ----------
    with open(fichero_medido, "w") as f:
        json.dump(dict(gana=gana_red, regla=gana_regla, de=n_partidas), f)
    datos = dict(
        cuerpos=CAZADORAS,
        velocidad=VELOCIDAD,
        sitios=sitios,
        posiciones=con_puntos(round(n_posiciones / 1e14) * 100) + " billones",
        veces=veces,
        de=n_partidas,
        solo=solo_red,
        pregunta="¿Quién caza más en un mundo que no podemos resolver?",
        condiciones=condiciones,
        filas=[dict(gana=gana_red), dict(gana=gana_regla)],
        cabeza=["Quién caza", "En dos minutos", "En uno", "Segundos, si la caza"],
        tabla=tabla,
        aprendio=ficha["aprendio"],
        falla=[f"En dos minutos se le escapan {n_partidas - gana_red} de {n_partidas}."]
        + ficha["falla"],
        coste=ficha["coste"],
        partida=dict(
            ancho=ancho,
            alto=alto,
            casillas=casillas,
            red=recorrido(por_salida[salida][RED], turnos, True),
            regla=recorrido(por_salida[salida][REGLA], LIMITE, False),
        ),
    )
    with open(fichero_salida, "w") as f:
        json.dump(datos, f, ensure_ascii=False)
    print(
        f"red {gana_red}, regla {gana_regla} de {n_partidas} | solo red {solo_red},"
        f" solo regla {solo_regla}, dos {ambas}, ninguna {ninguna}"
        f" | mundo {salida}, {sitios} sitios, {n_posiciones:.3g} posiciones,"
        f" {veces} veces siete piezas, {n_posiciones / 1e15:.1f} petabytes a un byte"
        f" | caza en {turnos * TURNO:.0f} s"
    )
    print("media de sitios del examen", sum(sitios_de.values()) / len(sitios_de))
    print(*tabla, sep="\n")
    print(*otras_presas, sep="\n")


if __name__ == "__main__":
    main()
