"""Lo mismo, mirado desde fuera: cuando el anillo dice que faltan N segundos, cuántas veces acierta.

    python3 segun_dice.py [segun-dice.json]

resume.py mira hacia atrás, desde la caza: «dos segundos antes». Pero quien está viendo la partida no
sabe cuánto falta, solo lo que dice el anillo. Aquí cuentan todos los turnos en los que hay anillo,
también los de las partidas en que la presa se escapó. Se hizo después de medir, con las mismas
partidas.
"""

import json
import statistics
import sys

from resume import TURNO, lee

SEGUNDOS = range(9)


def cuando_dice(partidas, segundos):
    """Los turnos en los que el anillo dice que faltan esos segundos, redondeando."""
    turnos = [
        turno
        for partida in partidas
        for turno in partida
        if turno["anillo"] >= 0 and round((turno["cuando"] - turno["k"]) * TURNO) == segundos
    ]
    faltaban = [(turno["caza"] - turno["k"]) * TURNO for turno in turnos if turno["caza"]]
    return dict(
        dice=segundos,
        turnos=len(turnos),
        acierta=sum(bool(turno["caza"]) and turno["dista"] <= 1 for turno in turnos),
        faltaban_mediana=round(statistics.median(faltaban), 1),  # de las que la caza
        falta_mas=sum(not turno["caza"] or turno["caza"] > turno["cuando"] for turno in turnos),
    )


def main():
    salen = {
        presa: [cuando_dice(partidas, segundos) for segundos in SEGUNDOS]
        for presa, partidas in lee("partidas.csv.gz").items()
    }
    for presa, filas in salen.items():
        print(presa)
        for fila in filas:
            print("  ", fila, f"{100 * fila['acierta'] / fila['turnos']:.0f} %")
    with open(sys.argv[1] if len(sys.argv) > 1 else "segun-dice.json", "w") as fichero:
        json.dump(salen, fichero, indent=1)
        fichero.write("\n")


if __name__ == "__main__":
    main()
