#!/usr/bin/env bash
# Las letras de la marca (e, r, c, l), primer paso: practican solo esas cuatro y solo se mueven los
# 128 números de cada una. Los 8.320 comunes no se tocan. De la vuelta 30.000 a la 39.000.
#
#   ./corre.sh
#
# Deja aquí con.bin (la que se rompe, se cura y se duerme) y sin.bin (solo practica crecer), cada
# una con su registro. Después va ../junta/corre.sh.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"

programas=$(mktemp -d)
trap 'rm -rf "$programas"' EXIT
g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp ../../nca.cpp -o "$programas/nca"

entrena() {
  "$programas/nca" "$@" --hasta-vuelta 39000 --semilla 2411 \
    --formas .. --practica peso.bin --solo-genes \
    --ritmo 0.005 --baja-ritmo 33000 36000 --lote 16 --pasos 40 66
}

export OMP_NUM_THREADS=4
entrena con.bin --desde ../../red-ercel-30000.bin --dormir > con.log 2>&1
entrena sin.bin --desde ../../sin-averias-30000.bin --sin-averias --sin-memoria > sin.log 2>&1
