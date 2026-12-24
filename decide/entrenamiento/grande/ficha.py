"""Lo que la pantalla cuenta además del examen: cómo aprendió la red, qué falla (con los exámenes
a otros tamaños) y cuánto costó. Escribe ficha.json, junto a este fichero.

    python3 ficha.py [carpeta]

carpeta: donde están x-*.csv, z-26.csv, z-34.csv, z-42.csv y los de la regla afinada (z-26-afinada.csv
y los demás); si no se dice, medidas/.
"""

import csv
import json
import os
import sys

AQUI = os.path.dirname(os.path.abspath(__file__))
# Configuraciones, como las escribe medirg.cpp en los CSV
RED = "g:r/qg.bin:1200"
RED_SOLA = "g:r/qg.bin:0"
REGLA = "regla:.6:8:256"
PRESA = "g:r/qg.bin:400"
LIMITE = 600  # turnos: dos minutos

csv.field_size_limit(1 << 30)  # las trazas son largas


def lee_partidas(fichero):
    """Las filas de un examen. La red examinada se llamaba r/qg.bin y ahora es final-pagina.bin: se
    le deja siempre el primer nombre."""
    filas = list(csv.DictReader(open(fichero)))
    for fila in filas:
        for quien in ("cazadoras", "presa"):
            fila[quien] = fila[quien].replace(":final-pagina.bin", ":r/qg.bin")
            fila[quien] = fila[quien].replace(":pesos/d-20.bin", ":r/d-20.bin")
    return filas


def cuenta(fichero, cazadoras):
    """Cuántas partidas caza a tiempo contra la presa del titular, y de cuántas."""
    turnos = [
        int(fila["turnos"])
        for fila in lee_partidas(fichero)
        if fila["cazadoras"] == cazadoras and fila["presa"] == PRESA
    ]
    return sum(0 < t <= LIMITE for t in turnos), len(turnos)


def main():
    carpeta = sys.argv[1] if len(sys.argv) > 1 else os.path.join(AQUI, "medidas")

    def en(nombre):
        return os.path.join(carpeta, nombre)

    # mundos medianos, 34 x 20; pequeños, 26 x 16; mayores, 42 x 26
    red_34, n_34 = cuenta(en("z-34.csv"), RED)
    regla_34, _ = cuenta(en("z-34-afinada.csv"), REGLA)
    red_26, n_26 = cuenta(en("z-26.csv"), RED)
    regla_26, _ = cuenta(en("z-26-afinada.csv"), REGLA)
    red_42, _ = cuenta(en("z-42.csv"), RED)
    regla_42, _ = cuenta(en("z-42-afinada.csv"), REGLA)
    sola = [cuenta(en(f"x-{semilla}.csv"), RED_SOLA) for semilla in (424301, 424302, 424303)]
    caza_sola, n_sola = (sum(numeros) for numeros in zip(*sola))
    print(
        f"34x20 {red_34} {regla_34} {n_34} | 26x16 {red_26} {regla_26} {n_26}"
        f" | 42x26 {red_42} {regla_42} | sin imaginar {caza_sola} {n_sola}"
    )
    ficha = dict(
        aprendio=(
            "Desde cero, jugando contra sí misma: unas 83.000 partidas. La misma red mueve a las"
            " seis y a la presa. Empezó en mundos pequeños y acabó en los de este tamaño. Le damos"
            " ya calculado qué sitios alcanza antes la presa, por dónde se le puede escapar y lo"
            " lejos que está cada una."
        ),
        falla=[
            f"Cuanto mayor es el mundo, más se le escapa: de {n_34} partidas caza {red_26} en"
            f" mundos de 26 por 16 casillas, {red_34} en los de 34 por 20 y {red_42} en los de 42"
            f" por 26. La regla, {regla_26}, {regla_34} y {regla_42}: en los más"
            " grandes gana ella, y en los otros dos la diferencia puede ser azar.",
            f"Sin imaginar, la red sola caza {caza_sola} de {n_sola}.",
            "La red se ha entrenado una sola vez: no sabemos cuánto cambiaría al repetirlo.",
            "No sabemos cuántas de las que se le escapan se podían cazar: haría falta la solución"
            " exacta.",
        ],
        coste=(
            "Unas cuatro horas de cuatro núcleos de servidor, sin tarjeta gráfica. Son 79.378"
            " números; con el motor, unos 280 kB."
        ),
    )
    with open(os.path.join(AQUI, "ficha.json"), "w") as salida:
        json.dump(ficha, salida, ensure_ascii=False, indent=1)


if __name__ == "__main__":
    main()
