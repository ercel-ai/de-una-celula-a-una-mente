"""El umbral que más duele perder, en cada red y a lo largo del entrenamiento.

    python3 frenos.py [frenos.json]

Apaga uno a uno los 128 umbrales de cada red, con la semilla 7 y ocho veces cada letra, y se queda
con el peor. En las redes que no aprendieron las letras de la marca se escriben E, R, C y L. Dice a
qué neurona pertenece, cuánto escucha la luz de su célula, si es lo que más escucha, y cuánta luz le
pone o le quita. La página enseña las tres primeras.
"""

import json
import sys

import numpy as np

from comun import AQUI, BASTA_UNO, ENTRENAMIENTO, RED, UMBRALES, Apaga
from mira import carga_pesos

OTRA_VEZ = ENTRENAMIENTO.parent / "resultados" / "desde-cero"
VUELTAS = (200, 600, 1400, 3000, 5000, 8000, 17000, 30000)
REDES = {
    "La de la página": (RED, "ercl"),
    "Otra, desde cero": (OTRA_VEZ / "escribe-1" / "pesos.bin", "ERCL"),
    "Otra más, desde cero": (OTRA_VEZ / "escribe-2" / "pesos.bin", "ERCL"),
    "Solo practicó crecer": (RED.with_name("sin.bin"), "ercl"),
    "Con memoria larga y sin averías": (ENTRENAMIENTO / "memoria-sin-averias-30000.bin", "ERCL"),
}
for vuelta in VUELTAS:
    guardada = ENTRENAMIENTO / "momentos" / f"h{vuelta}.bin"
    REDES[f"La de la página, en la vuelta {vuelta}"] = (guardada, "ERCL")


def busca_el_freno(red, formas):
    apaga = Apaga(red, formas=formas, veces=8, semilla=7)
    entera = apaga.sin([])
    sin_cada_uno = np.array([apaga.sin([umbral]) for umbral in UMBRALES])
    apaga.acaba()
    parecidos = sin_cada_uno[:, :, 0].mean(1)
    peor = int(parecidos.argmin())
    pesos = carga_pesos(red)
    return dict(
        neurona=peor + 1,
        umbral=round(float(pesos.sesgo[peor]), 2),
        luz=round(float(pesos.entrada[0, peor]), 2),
        quita=round(float(pesos.salida[peor, 0]), 2),
        blanco=int(sin_cada_uno[peor, :, 2].sum()),
        de=apaga.veces * len(formas),
        # y lo que no sale en la página
        es_lo_que_mas_escucha=int(np.abs(pesos.entrada[:, peor]).argmax()) == 0,
        entera=round(float(entera[:, 0].mean()), 3),
        sin_el=round(float(parecidos[peor]), 3),
        sin_el_segundo=round(float(np.sort(parecidos)[1]), 3),
        # sin el que deja en blanco a la de la página, el 6.204, esté donde esté el peor de esta
        sin_el_de_la_pagina=round(float(parecidos[UMBRALES.index(BASTA_UNO)]), 3),
    )


def main():
    frenos = []
    for que, (red, formas) in REDES.items():
        frenos.append(dict(que=que, **busca_el_freno(red, formas)))
        print(frenos[-1], flush=True)
    salida = sys.argv[1] if len(sys.argv) > 1 else AQUI / "frenos.json"
    with open(salida, "w", encoding="utf8") as fichero:
        json.dump(frenos, fichero, ensure_ascii=False, indent=1)
        fichero.write("\n")


if __name__ == "__main__":
    main()
