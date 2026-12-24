#!/usr/bin/env bash
# La tercera red del ensayo: con memoria larga (las hojas viven más de una vuelta) y sin averías.
# Sigue desde la misma vuelta 5.000 y con la misma semilla que las dos de corre46.sh, que va antes.
#
#   ./corre_m.sh          si aquella se lanzó sin número
#   ./corre_m.sh 222      si se lanzó con ./corre46.sh 222
#
# Deja aquí m.bin y m.log.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
serie=${1:-122}
if [[ ! -f p.bin || ! -f p.log ]]; then
  echo "faltan p.bin y p.log: primero ./corre46.sh" >&2
  exit 1
fi

programas=$(mktemp -d)
trap 'rm -rf "$programas"' EXIT
g++ -O3 -march=native -ffast-math -fno-finite-math-only -fopenmp nca.cpp -o "$programas/nca"

cp p.log m.log
OMP_NUM_THREADS=2 "$programas/nca" m.bin --desde p.bin --hasta-vuelta 30000 \
  --semilla "${serie}4" --sin-averias \
  --ritmo 0.002 --baja-ritmo 12000 25000 --lote 10 --pasos 40 66 >> m.log 2>&1
