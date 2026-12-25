"""Aparta los comienzos de esta prueba: los de desarrollo, los de la prueba y los de las tres flojas.

    python3 comienzos_nuevos.py       deja comienzos.json

Salen como los de resultados/primer-intento/ (su comienzos.py dice cómo y qué lleva el fichero), del
último millar de dibujos de cada cosa, que no se ha usado nunca para aprender. Se quitan los 100 del
examen y también los 2.544 que gastó aquella prueba. Hacen falta los npz que deja
dibujo/fuente/datos/prep.py. Con la misma semilla sale el mismo fichero, byte a byte: su huella está en
PROTOCOLO.md.
"""

import gzip
import json

from aqui import PRIMER_INTENTO, importa

SEMILLA = 25122026

de_antes = importa(PRIMER_INTENTO / "programas" / "comienzos.py")


def ya_gastados():
    """Por cada cosa, los puestos del último millar que no se pueden usar."""
    gastados = de_antes.puestos_del_examen()
    with gzip.open(PRIMER_INTENTO / "comienzos.json.gz", "rt", encoding="utf8") as fichero:
        for comienzos in json.load(fichero).values():
            for comienzo in comienzos:
                gastados[comienzo["c"]].add(comienzo["i"] % 1000)
    return gastados


if __name__ == "__main__":
    comienzos = de_antes.aparta(SEMILLA, ya_gastados())
    with open("comienzos.json", "w", encoding="utf8") as fichero:
        json.dump(comienzos, fichero, ensure_ascii=False)
    print({grupo: len(lista) for grupo, lista in comienzos.items()})
