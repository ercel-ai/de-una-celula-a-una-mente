"""Cuenta las partidas cazadas de un examen de medirg.cpp: de cada pareja de cazadoras y presa,
cuántas se han jugado, cuántas acaban en uno y en dos minutos, y las de dos minutos mundo a mundo.

    python3 cuenta.py medidas/esc.csv [otro.csv...]
"""

import collections
import csv
import sys

UN_MINUTO = 300  # en pasos de la presa: da cinco por segundo
DOS_MINUTOS = 600


def cazadas(turnos, limite):
    """Cuántas de esas partidas acaban a tiempo. 0 turnos: se escapa."""
    return sum(0 < t <= limite for t in turnos)


for fichero in sys.argv[1:]:
    # {(cazadoras, presa): {mundo: [turnos de cada partida]}}
    por_mundo = collections.defaultdict(lambda: collections.defaultdict(list))
    for fila in csv.DictReader(open(fichero)):
        pareja = (fila["cazadoras"], fila["presa"])
        por_mundo[pareja][int(fila["mundo"])].append(int(fila["turnos"]))
    for pareja, mundos in por_mundo.items():
        turnos = sum(mundos.values(), [])
        mundo_a_mundo = " ".join(str(cazadas(mundos[m], DOS_MINUTOS)) for m in sorted(mundos))
        print(
            f"{fichero} {pareja} {len(turnos)} en 1 min {cazadas(turnos, UN_MINUTO)}"
            f" en 2 {cazadas(turnos, DOS_MINUTOS)} | por mundo {mundo_a_mundo}"
        )
