#!/usr/bin/env bash
# Entrena la red de «decide» desde números al azar, en cinco fases (unos 34 minutos en 4 núcleos).
# Las tres primeras aprenden la red entera y se cortan por tiempo antes de que se estropee
# (ver docs/LO-QUE-SALIO-MAL.md). Las dos últimas afinan solo las salidas de la red.
#   ./desde-cero.sh [carpeta de salida]
#   SEMILLA=2 ./desde-cero.sh otra      con otro azar
set -euo pipefail
cd "$(dirname "$0")"
carpeta=${1:-nueva}
mkdir -p "$carpeta"
g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp -std=c++20 entrena.cpp -o "$carpeta/entrena"

fase() { # nombre, segundos, argumentos de entrena...
  local nombre=$1 segundos=$2
  shift 2
  echo "== $nombre, $segundos s"
  # 124 es que se le acabó el tiempo, que es lo que se busca
  timeout "$segundos" "$carpeta/entrena" "$carpeta/$nombre.bin" "$@" \
    >"$carpeta/$nombre.log" 2>&1 || [ $? -eq 124 ]
  tail -1 "$carpeta/$nombre.log"
}

#    nombre corte  tope(min) entrada               futuros ritmo
fase a      400    600       -                     126     3e-3
python3 a-cero.py "$carpeta/a.bin" "$carpeta/a0.bin"
fase b      255    84        "$carpeta/a0.bin"     126     1.5e-3
python3 a-cero.py "$carpeta/b.bin" "$carpeta/b0.bin"
fase c      135    75        "$carpeta/b0.bin"     126     1e-3
python3 a-cero.py "$carpeta/c.bin" "$carpeta/c0.bin"
export MEJ=1.0
SOLO=1 fase s 700  10        "$carpeta/c0.bin"     210     1.5e-3
python3 a-cero.py "$carpeta/s.bin" "$carpeta/s0.bin"
SOLO=2 fase t 760  11        "$carpeta/s0.bin"     250     1.5e-3
cp "$carpeta/t.bin" "$carpeta/pesos.bin"
