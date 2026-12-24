"""Lo que ha visto la red en cada etapa del entrenamiento.

    python3 tren.py        lo escribe
    from tren import todo  la lista de etapas

Sale de los puntos guardados y de los registros, en trabajo/corre/. ULTIMA (variable de entorno): el
punto guardado de la tercera etapa; si no está, se cuentan las dos primeras.
"""

import os
import re
import struct

CORRE = "trabajo/corre/"
ULTIMA = os.environ.get("ULTIMA", "n3-fin.bin")

# De cada etapa: el punto guardado, el registro y qué parte de los dibujos eran suyos. Esa parte no
# es la de lotes: los suyos son algo más largos y caben menos por lote (35 y 40 de cada 100 lotes,
# 31 y 38 de cada 100 dibujos)
ETAPAS = [("n1-fin.bin", "n1.log", 0.0), ("n2-fin.bin", "n2.log", 0.314)]
if os.path.exists(CORRE + ULTIMA):
    ETAPAS.append((ULTIMA, "n3.log", 0.379))


def cabecera(fichero):
    """Dibujos vistos, fichas, segundos y pasos."""
    with open(fichero, "rb") as abierto:
        return struct.unpack_from("<4di", abierto.read(48), 4)[:4]


def etapa(guardado, registro, parte_suya):
    vistos, fichas, segundos, pasos = cabecera(CORRE + guardado)
    texto = open(CORRE + registro).read()
    final = re.findall(r"FIN VAL.*?acierta ([\d.]+)", texto) or [None]
    return dict(
        dibujos=vistos,
        suyos=vistos * parte_suya,
        fichas=fichas,
        min=segundos / 60,
        pasos=pasos,
        # los aciertos, de 0 a 1: cada cinco minutos y al acabar
        val=[float(acierta) for acierta in re.findall(r"   VAL.*?acierta ([\d.]+)", texto)],
        fin=final[0],
    )


def todo():
    return [etapa(*cual) for cual in ETAPAS]


def main():
    etapas = todo()
    for una in etapas:
        print({clave: round(v, 1) if isinstance(v, float) else v for clave, v in una.items()})
    suma = {
        clave: sum(una[clave] for una in etapas) for clave in ("dibujos", "suyos", "min", "pasos")
    }
    print(
        "total: %.2f M vistos, de ellos %.2f M suyos; %.0f min; %d pasos"
        % (suma["dibujos"] / 1e6, suma["suyos"] / 1e6, suma["min"], suma["pasos"])
    )


if __name__ == "__main__":
    main()
