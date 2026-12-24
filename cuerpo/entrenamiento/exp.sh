#!/bin/bash
# Escribe red.js, los números de los momentos que se ven en la página, a partir de RED.json.
#   ./exp.sh
# Los pesos los lee y los encoge exporta.mjs, que está con las fuentes de la pieza; ahí deja red.js.
cd "$(dirname "$0")"
fuentes=../fuentes
if [ -d motor ]; then # en la carpeta donde se trabaja
  cd motor
  fuentes=../cuerpo
fi
python3 - "$fuentes" <<'P'
import json, subprocess, sys

fuentes = sys.argv[1]
with open("RED.json") as f:
    red = json.load(f)
sin_bin = lambda ficheros: ",".join(fichero.removesuffix(".bin") for fichero in ficheros)
orden = ["node", f"{fuentes}/exporta.mjs", f"{fuentes}/red.js"]
orden += ["primera=" + sin_bin(red["pelicula"])]  # a cada pieza se le decía hacia dónde ir
orden += ["segunda=" + sin_bin([red["final"]])]  # solo al centro, y se hablan
orden += ["cruz=" + sin_bin(red["peliculaCruz"])]  # practicando con las rodillas cruzadas
subprocess.run(orden, check=True)
P
