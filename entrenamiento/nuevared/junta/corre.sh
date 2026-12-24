#!/usr/bin/env bash
# Las letras de la marca, segundo paso: practican las 36 formas a la vez, a pasos cortos, y se
# mueven todos los números. Las cuatro de la marca salen más a menudo. De la vuelta 39.000 a la
# 51.000.
#
#   ./corre.sh        después de ../tren/corre.sh
#
# Deja aquí con.bin (la que se rompe, se cura y se duerme) y sin.bin (solo practica crecer), cada
# una con su registro. Después va ../todo.sh.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

programas=$(mktemp -d)
trap 'rm -rf "$programas"' EXIT
g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp ../../nca.cpp -o "$programas/nca"

entrena() {
  "$programas/nca" "$@" --hasta-vuelta 51000 --semilla 2412 \
    --formas .. --practica peso.bin \
    --ritmo 0.0006 --baja-ritmo 44000 48000 --lote 10 --pasos 40 66
}

export OMP_NUM_THREADS=4
entrena con.bin --desde ../tren/con.bin --dormir > con.log 2>&1
entrena sin.bin --desde ../tren/sin.bin --sin-averias --sin-memoria > sin.log 2>&1
