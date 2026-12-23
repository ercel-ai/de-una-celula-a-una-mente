#!/usr/bin/env bash
# Entrena la red de «decide» desde números al azar, en cinco fases (unos 34 minutos en 4 núcleos).
# Las tres primeras aprenden la red entera y se cortan por tiempo antes de que se estropee
# (ver docs/LO-QUE-SALIO-MAL.md). Las dos últimas afinan solo las salidas de la red.
#   ./desde-cero.sh [carpeta de salida]
set -euo pipefail
cd "$(dirname "$0")"
D=${1:-nueva}
mkdir -p "$D"
g++ -O3 -march=native -ffast-math -fopenmp -std=c++20 entrena.cpp -o "$D/entrena"

fase() { # nombre, segundos, argumentos de entrena...
  local nombre=$1 segundos=$2
  shift 2
  echo "== $nombre, $segundos s"
  timeout "$segundos" "$D/entrena" "$D/$nombre.bin" "$@" >"$D/$nombre.log" 2>&1 || [ $? -eq 124 ]
  tail -1 "$D/$nombre.log"
}

#    nombre corte  tope(min) entrada         futuros ritmo
fase a      400    600       -               126     3e-3
python3 a-cero.py "$D/a.bin" "$D/a0.bin"
fase b      255    84        "$D/a0.bin"     126     1.5e-3
python3 a-cero.py "$D/b.bin" "$D/b0.bin"
fase c      135    75        "$D/b0.bin"     126     1e-3
python3 a-cero.py "$D/c.bin" "$D/c0.bin"
export MEJ=1.0
SOLO=1 fase s 700  10        "$D/c0.bin"     210     1.5e-3
python3 a-cero.py "$D/s.bin" "$D/s0.bin"
SOLO=2 fase t 760  11        "$D/s0.bin"     250     1.5e-3
cp "$D/t.bin" "$D/pesos.bin"
