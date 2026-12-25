"""Cuándo le empezó a hacer falta ese número: la red de la página, a medio entrenar, con él y sin él.

    python3 poco_a_poco.py [poco-a-poco.json]

Con las reglas del examen, semilla 1 y 64 veces cada letra. En esos momentos la red aún no había
visto las letras de la marca y se escriben E, R, C y L. Se midió después del examen, para entenderlo.
"""

import json
import sys

from comun import AQUI, BASTA_UNO, Apaga
from frenos import REDES, VUELTAS


def main():
    momentos = []
    for vuelta in VUELTAS:
        red, letras = REDES[f"La de la página, en la vuelta {vuelta}"]
        apaga = Apaga(red, formas=letras)
        momentos.append(dict(vuelta=vuelta, con=apaga.resumen([]), sin=apaga.resumen([BASTA_UNO])))
        apaga.acaba()
        print(momentos[-1], flush=True)
    salida = sys.argv[1] if len(sys.argv) > 1 else AQUI / "poco-a-poco.json"
    with open(salida, "w", encoding="utf8") as fichero:
        json.dump(momentos, fichero, ensure_ascii=False, indent=1)
        fichero.write("\n")


if __name__ == "__main__":
    main()
