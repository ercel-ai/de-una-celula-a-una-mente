"""El examen de ANTES_DE_MEDIR.md: qué escribe la red entera, sin los números de sobran.txt y sin uno.

    python3 examina.py [examen.json]

Con la semilla 1, 64 veces cada forma. Al lado, lo mismo sin otros tantos de cada parte, elegidos al
azar: 64 sorteos, 16 veces cada letra. Escribe examen.json, que es lo que enseña la página.
"""

import json
import sys

import numpy as np

from comun import AQUI, BASTA_UNO, CAMBIA, ESCUCHA, GENES_ERCL, SIGUE_ESCRIBIENDO, UMBRALES, Apaga

SORTEOS = 64
PARTES = [ESCUCHA, UMBRALES, CAMBIA, GENES_ERCL]


def lee_sobran(fichero=AQUI / "sobran.txt"):
    return np.loadtxt(fichero, dtype=int)


def al_azar(sobran):
    """Apagando la misma cantidad de cada parte, sin elegir."""
    por_partes = [int(np.isin(sobran, parte).sum()) for parte in PARTES]
    azar = np.random.default_rng(1)
    apaga = Apaga(veces=16)
    salen = []
    for _ in range(SORTEOS):
        elegidos = [
            azar.choice(np.array(parte), cuantos, False)
            for parte, cuantos in zip(PARTES, por_partes)
        ]
        salen.append(apaga.resumen(np.concatenate(elegidos)))
    apaga.acaba()
    parecidos = [queda["parecido"] for queda in salen]
    return dict(
        por_partes=por_partes,
        sorteos=SORTEOS,
        parecido=round(float(np.mean(parecidos)), 4),
        mejor=max(parecidos),
        se_leen=sum(queda["se_leen"] for queda in salen),
        de=sum(queda["de"] for queda in salen),
        escriben=sum(parecido >= SIGUE_ESCRIBIENDO for parecido in parecidos),
    )


def main():
    sobran = lee_sobran()
    todas, ercl = Apaga(formas="todas"), Apaga()
    examen = dict(
        entera_36=todas.resumen([]),
        sin_uno_36=todas.resumen([BASTA_UNO]),
        entera_ercl=ercl.resumen([]),
        sin_sobrantes_ercl=ercl.resumen(sobran),
        sin_uno_ercl=ercl.resumen([BASTA_UNO]),
        al_azar=al_azar(sobran),
    )
    todas.acaba()
    ercl.acaba()
    for nombre, queda in examen.items():
        print(nombre, queda)
    salida = sys.argv[1] if len(sys.argv) > 1 else AQUI / "examen.json"
    with open(salida, "w", encoding="utf8") as fichero:
        json.dump(examen, fichero, indent=1)
        fichero.write("\n")


if __name__ == "__main__":
    main()
