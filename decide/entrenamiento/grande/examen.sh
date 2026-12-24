#!/bin/bash
# El examen de criterio.txt: la red contra las reglas, con las mismas semillas, mundos y partidas
# que se pasaron. Unas dos horas en cuatro núcleos.
#   bash examen.sh carpeta [red.bin]
#   carpeta: donde deja los CSV, uno por examen, y los mundos. red.bin: final-pagina.bin, si no se
#   dice. Las rutas, desde la carpeta de este guion.
# Variables de entorno, opcionales:
#   MUNDOS, PARTIDAS  cuántos mundos y cuántas partidas en cada uno, para pasar solo las primeras
#   ANTERIOR          la red que mueve a la presa en una parte de los y-*.csv: pesos/d-20.bin, una
#                     foto de la red d. Vacía, esa parte se salta
# Tienen que salir los mismos turnos que en medidas/, donde final-pagina.bin se llama r/qg.bin y
# pesos/d-20.bin, r/d-20.bin.
set -euo pipefail
if [ $# -lt 1 ]; then
  echo "uso: bash examen.sh carpeta [red.bin]" >&2
  exit 1
fi
cd "$(dirname "$0")"
carpeta=$1
red=${2:-final-pagina.bin}
mkdir -p "$carpeta"
if [ ! -x medirg ]; then
  g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 medirg.cpp -o medirg
fi

export VEL=3 # pasos de la presa por cada uno de ellas
examina() { # fichero mundos partidas semilla ancho alto cazadoras presas
  ./medirg "$carpeta/$1" "${MUNDOS:-$2}" "${PARTIDAS:-$3}" "$4" "$5" "$6" 6 600 "$7" "$8"
}

regla=regla:.3:8:16
titular=g:$red:1200,$regla
otras=regla:.6,mano:1200:1:.6,u2:$red:1,g:$red:0
presas=mano:400:.15:0
anterior=${ANTERIOR-pesos/d-20.bin}
if [ -n "$anterior" ]; then presas=g:$anterior:400,$presas; fi

# x, contra la misma red; y, contra otras presas. Con trazas: datosg.py e igualweb.mjs las necesitan
for semilla in 424301 424302 424303; do
  TRAZA=1 examina "x-$semilla.csv" 20 4 "$semilla" 30 18 "$titular,$otras" "g:$red:400"
  TRAZA=1 examina "y-$semilla.csv" 20 4 "$semilla" 30 18 "$titular" "$presas"
done
# z, en mundos de otros tamaños
examina z-34.csv 16 2 790 34 20 "$titular" "g:$red:400"
examina z-26.csv 16 2 791 26 16 "$titular" "g:$red:400"
examina z-42.csv 16 2 792 42 26 "$titular" "g:$red:400"

# La regla que se afinó después (afina.sh), en las mismas salidas
afinada=regla:.6:8:256
for semilla in 424301 424302 424303; do
  TRAZA=1 examina "x-afinada-$semilla.csv" 20 4 "$semilla" 30 18 "$afinada" "g:$red:400"
  TRAZA=1 examina "y-afinada-$semilla.csv" 20 4 "$semilla" 30 18 "$afinada" "$presas"
done
examina z-34-afinada.csv 16 2 790 34 20 "$afinada" "g:$red:400"
examina z-26-afinada.csv 16 2 791 26 16 "$afinada" "g:$red:400"
examina z-42-afinada.csv 16 2 792 42 26 "$afinada" "g:$red:400"
