#!/bin/bash
# Del último punto de guardado a pesos.js y a la página montada. uso: cierra.sh n3-fin.bin
# Con EXAMEN=1 escribe también lo que acertó en el examen, que lee de junta.npz (junta.py).
# Es el guion de aquella noche: las rutas (trabajo/…) son las de esa máquina.
cd trabajo/ && ULTIMA=$1 python3 - "$1" <<'P'
import os
import sys

sys.path[:0] = ["trabajo/motor2", "trabajo/", "trabajo/datosweb2"]
os.chdir("trabajo/motor2")
import exporta
import numpy as np
from tren import todo

JUNTA = "trabajo/datosweb2/junta.npz"  # R, el puesto de la cosa buena por dibujo y parte vista

etapas = todo()
vistos = sum(etapa["dibujos"] for etapa in etapas)
suyos = sum(etapa["suyos"] for etapa in etapas)
horas, minutos = divmod(round(sum(etapa["min"] for etapa in etapas)), 60)
millones = lambda x: f"{x / 1e6:.1f}".replace(".", ",") + " millones"
porciento = lambda x: f"{100 * x:.1f}".replace(".", ",")

info = dict(
    numeros=4427020,
    vistos=int(vistos),
    suyos=round(suyos, -3),
    fichas=int(sum(etapa["fichas"] for etapa in etapas)),
)
info["historia"] = (
    f"Entrenada desde cero para esta página, en {horas} horas y {minutos} minutos, con cuatro "
    "núcleos y sin tarjeta gráfica, y con un programa de entrenamiento escrito a propósito. "
    f"Vio {millones(vistos - suyos)} de garabatos de gente real y después practicó: terminó "
    "comienzos más de un millón de veces, otra red les puso nota y aprendió cuáles eran los "
    "buenos. No cuenta el tiempo de poner notas ni de preparar la práctica. Conoce 256 cosas. "
    "Todo ocurre en tu navegador: no hay servidor."
)
if os.environ.get("EXAMEN") and os.path.exists(JUNTA):
    puestos = np.load(JUNTA)["R"]
    a_medias, entero = puestos[:, 2], puestos[:, 4]
    info["nota"] = (
        "<p>Examen con 25.600 dibujos que nunca había visto, 100 de cada cosa. Con medio dibujo "
        f"adivina a la primera qué es el {porciento((a_medias < 1).mean())} % de las veces, y el "
        f"{100 * (a_medias < 3).mean():.0f} % si le dejas decir tres. Con el dibujo entero, el "
        f"{100 * (entero < 1).mean():.0f} %. Al azar sería el 0,4 %.</p>"
    )
pesos = exporta.carga("trabajo/corre/" + sys.argv[1])
print(exporta.escribe("trabajo/pieza2/pesos.js", pesos, info), info)
P
cd pieza2 && python3 monta.py real && node --check dibujo.js && echo montada
