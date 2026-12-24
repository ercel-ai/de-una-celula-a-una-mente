#!/bin/bash
# Es el guion de aquella noche: las rutas (trabajo/…) son las de esa máquina
# Del último punto de guardado a pesos.js y a la pieza montada. uso: cierra.sh n3-fin.bin
cd trabajo/ && ULTIMA=$1 python3 - "$1" <<'P'
import sys,json,os; sys.path[:0]=["trabajo/motor2","trabajo/","trabajo/datosweb2"]; os.chdir("trabajo/motor2")
import exporta; from tren import todo; import numpy as np
f="trabajo/corre/"+sys.argv[1]; e=exporta.carga(f); E=todo(); V=sum(x["dibujos"] for x in E); S=sum(x["suyos"] for x in E); m=round(sum(x["min"] for x in E)); mill=lambda x:f"{x/1e6:.1f}".replace(".",",")+" millones"
info=dict(numeros=4427020,vistos=int(V),suyos=round(S,-3),fichas=int(sum(x["fichas"] for x in E)))
info["historia"]=f"Entrenada desde cero para esta página, en {m//60} horas y {m%60} minutos, con cuatro núcleos y sin tarjeta gráfica, y con un programa de entrenamiento escrito a propósito. Vio {mill(V-S)} de garabatos de gente real y después practicó: terminó comienzos más de un millón de veces, otra red les puso nota y aprendió cuáles eran los buenos. No cuenta el tiempo de poner notas ni de preparar la práctica. Conoce 256 cosas. Todo ocurre en tu navegador: no hay servidor."
r="trabajo/datosweb2/junta.npz"
if os.environ.get("EXAMEN") and os.path.exists(r):
    R=np.load(r)["R"]; c=lambda x:f"{100*x:.1f}".replace(".",","); info["nota"]=f"<p>Examen con 25.600 dibujos que nunca había visto, 100 de cada cosa. Con medio dibujo adivina a la primera qué es el {c((R[:,2]<1).mean())} % de las veces, y el {100*(R[:,2]<3).mean():.0f} % si le dejas decir tres. Con el dibujo entero, el {100*(R[:,4]<1).mean():.0f} %. Al azar sería el 0,4 %.</p>"
print(exporta.escribe("trabajo/pieza2/pesos.js",e,info),info)
P
cd pieza2 && python3 monta.py real && node --check dibujo.js && echo montada
